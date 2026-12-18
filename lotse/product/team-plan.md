> Outdated: this is the trains-only Gleo plan. The current plan is the shared doc "Lotse: team plan for 18 December"; this file will be replaced with its text.

# Gleo: team plan for Friday 18 December

## What Gleo is

Gleo is an agent for train travellers across the EU. You drop in your train tickets, and it handles the rest on its own:

- **Trips still to come: Gleo watches them.** It checks live train times every one or two minutes. If a train is late, cancelled, or a connection will break, it tells you what to do: "Get off at Hengelo, take the 14:12, arrive 15:40", or "Stay on, nothing is faster, you'll arrive 40 minutes late." It also tells you whether your ticket protects the connection.
- **Trips already made: Gleo finds the money.** It reads each ticket, checks how late you actually arrived, applies that railway's rules, and says "You're owed €X" or "€0, because…". It then prepares the claim: pre-filled text, the railway's link and the deadline. You send it.
- A watched trip that ends late moves straight into the claim.

The name: Gleo, from "Gleis" (German for the track) and "go". Say it "GLEE-oh". Not yet checked for trademarks.

## The demo, about 3 minutes

1. Drop in 6 or 7 sample tickets. A live panel shows each step. Result: "You're owed €X across 4 trips", plus three refusals with reasons.
2. One ticket is today's Berlin to Amsterdam trip. Gleo starts watching it: a real train, with a labelled replay of a real delay if it happens to be on time.
3. The connection alert fires: a new route, or "stay on".
4. On arrival the trip moves into the claim flow.
5. Only if Mazed turns out to do voice: Gleo phones with the result, saying it's an AI.

## Who does what

Two people work in parallel. They meet at the contract below, so neither waits for the other.

### Person A: agent, rules and data (server)

1. **First hour: a fake event stream.** Serve the contract below with made-up events, so Person B can build against it right away.
2. **Agent loop on Grok:** Grok decides, the server runs the tool, Grok continues, up to a fixed number of rounds. Keep an offline mode that needs no key. The old Delay Rescue `server.js` shows the pattern.
3. **Tools:**
   - `read_ticket`: Grok vision reads a PDF, screenshot or email into a trip (trains, stations, times, price, operator, through ticket or separate tickets).
   - `get_live_trip`: live times from Transitous. Every delay carries a label: `live`, `replay`, `user` (the traveller's proof) or `none`.
   - `check_connection`: will the late arrival still make the next train?
   - `find_alternatives`: routes from where the traveller will be, compared with staying on.
   - `compensation`: the rules engine. Plain code, never the AI. Each answer names its rule and links the source.
   - `prepare_claim`: pre-filled text, the railway's link, the deadline. Never submits.
4. **Watcher:** checks watched trips every 60 to 120 seconds and pushes an alert event when something breaks. It checks stored trains, which is cheap, and searches routes only when something breaks (Transitous asks you to get in touch above 720 route searches a day).
5. **Rules engine with tests.** DB and NS first, then ÖBB, SNCF and Trenitalia from the research. Test the boundary cases: 59, 60, 119 and 120 minutes, the €4 minimum, and a blank price.
6. **Replay recorder:** save a real delayed train's data as JSON, so the demo works even if nothing is late.

### Person B: screens, demo and extras (browser)

1. **Upload:** PDFs, images, or pasted booking emails.
2. **Live step panel:** shows each event from the stream as it arrives ("checked ICE 141, +78 min, source: live").
3. **Results:** the total owed, one card per trip (amount, rule, source link) and refusals with their reason. Claim cards have copy text, the link and the deadline.
4. **Watch view:** the trip on a line, with the alert (new route, stay on, cancelled).
5. **Replay control**, always labelled "replay" on screen.
6. **Sample tickets:** 6 or 7, clearly marked as samples, covering a payout, a Dutch 30-minute payout, DB's weather refusal, an Austrian regional train (€0), a separate-ticket connection, and an amount under €4.
7. **Extras, only once the core works:** Langfuse traces (no names or contacts in them), and the Mazed voice call.
8. **Demo:** script, backup video, rehearsal.

The look: the "travel slip" design from our design board. The final screens still need sign-off.

## The contract between A and B

- `POST /api/tickets`: files or pasted text. Returns `{ sessionId }`.
- `GET /api/events?session=…`: a stream of server-sent events, one JSON object each:
  - `step`: `{ id, tool, label, status: "running" | "done" | "failed" }`
  - `trip`: `{ tripId, operator, from, to, date, price, ticketType: "through" | "separate", legs: [{ train, from, to, plannedDep, plannedArr }] }`
  - `delay`: `{ tripId, legIndex, minutes, source: "live" | "replay" | "user" | "none" }`
  - `verdict`: `{ tripId, owedEur, percent, ruleId, reason, sourceUrl }` (owedEur can be 0, with the reason)
  - `claim`: `{ tripId, operator, text, link, deadline }`
  - `alert`: `{ tripId, kind: "reroute" | "stay" | "cancelled", message, option: { legs, arrive } }`
  - `done`: `{ totalOwedEur }`
- `POST /api/watch`: `{ tripId }` starts watching a trip.
- `POST /api/replay`: `{ tripId, scenario }` plays a recorded delay.

## Data we use

- **Transitous** (api.transitous.org): keyless, live data for Germany, the Netherlands and most of the EU, but not Austria. Allowed for non-commercial open-source use; name it on screen. Tested: Berlin to Amsterdam works.
- **DB API Marketplace:** live lift status (FaSta) and departure boards, free with a key. **Someone has to register today.**
- **Past trips:** the traveller's proof, or a labelled replay. No free source has past delays.
- **Not used:** scraping bahn.de. It blocked us on the first request, and it clashes with being trustworthy.

## Rules that must be right

- The delay counts at the destination on the ticket. If rerouting keeps it under 60 minutes, nothing is owed (EU 2021/782, Art. 19).
- EU minimum: 25% from 60 minutes, 50% from 120 minutes, nothing at €4 or less.
- NS pays more than the minimum, mostly from 30 minutes. So do SNCF, Renfe and Trenitalia's Frecce.
- DB refuses for severe weather. ÖBB, Trenitalia, Renfe and SNCB pay anyway.
- Ten countries pay nothing for regional trains, Austria among them.
- A missed connection counts only on a through ticket, meaning one purchase from a railway. Separate tickets get the next train but no money.
- Still to confirm: whether small amounts can be added up across separate tickets. Until then, don't promise it.

## Guardrails

- Gleo says it's an AI, in chat and on any call (required since August 2026).
- It prepares claims and never submits them, because filing for people may need a licence.
- It never shows "live" or "rebooked" unless that's true, and never shows a train without live data as "on time".
- It asks before sending names or contacts to any outside service (Langfuse, voice).
- Never commit `.env` or keys.

## Timeline

| Time | Goal |
|---|---|
| First hour | Contract agreed, fake event stream running |
| 15:00 | Ticket-to-claim flow working end to end |
| 16:00 | Watching and the connection alert working |
| 16:45 | Feature freeze |
| 17:30 | Backup video recorded |
| 18:00 | Rehearsed |

**If we fall behind, cut in this order:** the voice call, Langfuse, the lift check, live watching (keep the replay). Never cut the ticket-to-claim flow or the alert.

## Ask the organisers on site

- What Mazed does, and whether it can make voice calls.
- Whether Grok Bot can run the watcher.
- The full sponsor list and the judging criteria.

## Background

The research is in `product/research/` (01 to 10); facts and decisions are in `product/sources.md`.
