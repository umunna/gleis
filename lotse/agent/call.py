"""One real phone call, spoken by Mazed's Percept-1.

The Lotse server starts this script for each call and writes one JSON line to its
stdin:
  {"id", "kind": "traveller" | "contact", "to": "+43...", "who", "instructions",
   "keyterms": [...], "voice": "sophie"}

What happens:
  1. this script joins a fresh LiveKit room;
  2. LiveKit dials the number through the outbound phone line (LIVEKIT_SIP_TRUNK_ID);
  3. when they pick up, Percept-1 joins the room and talks with them;
  4. Percept calls our tools to report the decision ("switch" / "keep") or that the
     message got through; this script prints each event as one JSON line on stdout.

Nothing is recorded. For calls to a contact, only Lotse's own words are printed.
Needs: MAZED_API_KEY, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_SIP_TRUNK_ID.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import threading
import uuid
from datetime import timedelta

from livekit import api, rtc
from livekit.agents import function_tool
from livekit.plugins import mazed

PHONE = "phone"  # the callee's identity in the room (a phone, or the Lotse app)
MAX_CALL = timedelta(minutes=6)


def out(**event) -> None:
    print(json.dumps(event, ensure_ascii=False), flush=True)


async def main() -> None:
    cfg = json.loads(sys.stdin.readline() or "{}")
    loop = asyncio.get_running_loop()
    pending: dict[int, asyncio.Future] = {}

    # later stdin lines are Grok's answers: {"rid": n, "answer": "..."}
    def read_answers() -> None:
        for line in sys.stdin:
            try:
                msg = json.loads(line)
            except ValueError:
                continue
            fut = pending.get(msg.get("rid"))
            if fut is not None:
                loop.call_soon_threadsafe(lambda f=fut, a=str(msg.get("answer") or ""): f.done() or f.set_result(a))

    threading.Thread(target=read_answers, daemon=True).start()  # never holds up the exit
    url, key, secret = (os.environ.get(k, "") for k in ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"))
    trunk = os.environ.get("LIVEKIT_SIP_TRUNK_ID", "")
    in_app = cfg.get("via") == "app"  # the traveller answers in the Lotse app instead of a phone
    needed = {"LIVEKIT_URL": url, "LIVEKIT_API_KEY": key, "LIVEKIT_API_SECRET": secret, "MAZED_API_KEY": os.environ.get("MAZED_API_KEY", "")}
    if not in_app:
        needed["LIVEKIT_SIP_TRUNK_ID"] = trunk
    missing = [k for k, v in needed.items() if not v]
    if missing or not (cfg.get("to") or in_app):
        out(event="failed", error="Missing: " + ", ".join(missing or ["phone number"]))
        return

    kind = cfg.get("kind", "traveller")
    room_name = cfg.get("room") or f"lotse-{cfg.get('id', 'call')}-{uuid.uuid4().hex[:6]}"
    peer = cfg.get("peer") or PHONE
    me = f"lotse-{uuid.uuid4().hex[:6]}"
    token = (api.AccessToken(key, secret).with_identity(me).with_name("Lotse")
             .with_grants(api.VideoGrants(room_join=True, room=room_name, room_create=True)).to_jwt())
    lk = api.LiveKitAPI(url, key, secret)
    room = rtc.Room()
    done = asyncio.Event()
    decided: dict = {}

    async def hang_up(after: float) -> None:
        await asyncio.sleep(after)
        try:
            await lk.room.remove_participant(api.RoomParticipantIdentity(room=room_name, identity=peer))
        except Exception:
            pass
        done.set()

    # ---- tools Percept-1 calls during the call ----
    @function_tool
    async def switch_train() -> str:
        """The traveller said yes: switch to the faster train (and tell their contact). Call this once, right after they agree."""
        if not decided:
            decided["choice"] = "switch"
            out(event="decision", choice="switch")
            asyncio.create_task(hang_up(14))
        return "Plan switched. Tell them briefly it's done, that you'll keep watching until they arrive, then say goodbye."

    @function_tool
    async def keep_train() -> str:
        """The traveller wants to stay on their train, or just acknowledged the news. Call this once."""
        if not decided:
            decided["choice"] = "keep"
            out(event="decision", choice="keep")
            asyncio.create_task(hang_up(12))
        return "Noted: nothing changes. Tell them you'll keep watching and draft the claim if they're owed anything, then say goodbye."

    @function_tool
    async def message_delivered() -> str:
        """The person you called has heard the whole message. Call this once, then say goodbye."""
        if not decided:
            decided["choice"] = "delivered"
            out(event="delivered")
            asyncio.create_task(hang_up(8))
        return "Thanks. Say a short goodbye now."

    @function_tool
    async def ask_lotse(question: str) -> str:
        """Ask Lotse's brain (Grok, with the trip's live data and the EU rules) anything the traveller asks:
        money, other trains, times, tickets, what happens next. Pass their question in their words.
        Say the answer it returns, in your own voice, without adding facts."""
        rid = len(pending) + 1
        fut = loop.create_future()
        pending[rid] = fut
        out(event="ask", rid=rid, question=question[:500])
        try:
            return await asyncio.wait_for(fut, 45 if kind == "talk" else 25)
        except asyncio.TimeoutError:
            return ("Lotse didn't answer in time. Say sorry, you couldn't check that just now, and ask them to try again."
                    if kind == "talk" else "Lotse didn't answer in time. Say you'll show it in the app, then ask again whether to switch.")
        finally:
            pending.pop(rid, None)

    tools = {"traveller": [switch_train, keep_train, ask_lotse], "talk": [ask_lotse]}.get(kind, [message_delivered])

    # ---- live captions on the Lotse screen (contact calls: only Lotse's own words) ----
    def on_caption(reader: rtc.TextStreamReader, sender: str) -> None:
        async def read() -> None:
            text = (await reader.read_all()).strip()
            attrs = reader.info.attributes or {}
            if not text or attrs.get("lk.transcription_final", "true") != "true":
                return
            track = attrs.get("lk.transcribed_track_id", "")
            phone = room.remote_participants.get(peer)
            from_phone = sender == peer or (phone is not None and track in phone.track_publications)
            if from_phone and kind not in ("traveller", "talk"):
                return
            out(event="said", speaker="You" if from_phone else "Lotse", text=text)
        asyncio.create_task(read())

    try:
        await room.connect(url, token)
        try:
            room.register_text_stream_handler("lk.transcription", on_caption)
        except Exception:
            pass
        if in_app:
            # wait for the traveller to tap Answer in the app (they join with identity `peer`)
            out(event="waiting", room=room_name)
            arrived = asyncio.get_running_loop().create_future()
            if peer in room.remote_participants:
                arrived.set_result(True)
            room.on("participant_connected", lambda p: p.identity == peer and not arrived.done() and arrived.set_result(True))
            try:
                await asyncio.wait_for(arrived, float(cfg.get("wait_s") or 600))
            except asyncio.TimeoutError:
                out(event="failed", error="Nobody answered in the app.")
                return
        else:
            out(event="dialing", room=room_name)
            try:
                await lk.sip.create_sip_participant(api.CreateSIPParticipantRequest(
                    sip_trunk_id=trunk, sip_call_to=cfg["to"], room_name=room_name,
                    participant_identity=peer, participant_name=cfg.get("who") or "Phone",
                    wait_until_answered=True, play_dialtone=False,
                ))
            except api.TwirpError as e:
                status = (e.metadata or {}).get("sip_status", "") if hasattr(e, "metadata") else ""
                out(event="failed", error=f"The call didn't connect: {e.message}" + (f" (SIP {status})" if status else ""))
                return
        out(event="answered")

        room.on("participant_disconnected", lambda p: p.identity == peer and done.set())
        percept = mazed.PerceptSession(
            instructions=cfg.get("instructions", ""), tools=tools, voice="sophie",
            greet=True, participant_identity=peer, keyterms=cfg.get("keyterms") or [],
        )
        await percept.start(room)
        out(event="connected", session=percept.session_id)

        closed = asyncio.create_task(percept.wait_closed())
        ended = asyncio.create_task(done.wait())
        await asyncio.wait({closed, ended}, timeout=MAX_CALL.total_seconds(), return_when=asyncio.FIRST_COMPLETED)
        await percept.aclose()
        out(event="ended", decided=decided.get("choice"))
    except mazed.PerceptError as e:
        out(event="failed", error=f"Percept-1 couldn't start: {e}")
    except Exception as e:  # report, never crash silently
        out(event="failed", error=f"{type(e).__name__}: {e}")
    finally:
        try:
            await lk.room.delete_room(api.DeleteRoomRequest(room=room_name))
        except Exception:
            pass
        await room.disconnect()
        await lk.aclose()


if __name__ == "__main__":
    asyncio.run(main())
