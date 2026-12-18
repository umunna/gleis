# On-site setup for Lotse

Paste keys into `lotse/.env` (never commit it). Nothing else in the agent needs to change.

```bash
cd lotse
cp .env.example .env
npm install
npm start    # http://localhost:3000
npm test
```

**Grok:** paste `XAI_API_KEY`. Leave `MODEL=grok-4.7` unless the organisers name another model; a different API host goes in `XAI_BASE_URL`. Without the key, Lotse uses its offline brain and says so.

## When Grok Bot is ready

Grok Bot connects two ways. Use either or both.

**Grok Bot wakes on our trip events (webhook trigger).**
1. On site, ask the Bot for a routine with a webhook trigger.
2. Open the routine. Paste its URL into `GROK_BOT_WEBHOOK_URL` and its key into `GROK_BOT_WEBHOOK_KEY`.
3. Each agent run now POSTs the trip event to the routine. A 200 means a run started, not that it finished.

**Grok Bot uses Lotse as a tool (MCP).** Grok Bot runs in the cloud, so it needs a public address for this laptop.
1. Put any long random string in `LOTSE_MCP_TOKEN`.
2. Start `npm start`, open a tunnel to port 3000 (for example `cloudflared tunnel --url http://localhost:3000`), and put the public address in `PUBLIC_URL`.
3. In Grok Bot, add an MCP server: URL `<PUBLIC_URL>/mcp`, header `Authorization: Bearer <LOTSE_MCP_TOKEN>`.
4. Grok Bot then sees three tools: `lotse_start_case`, `lotse_get_session`, `lotse_check_trains`. None of them can place a call.

Limits from the Grok Bot docs: 200 runs an hour per routine, scheduled runs at least 5 minutes apart.

## What stays in code

Euro amounts, the hotel duty, and the confirmation gate are in `rules.js`, `calls.js` and `mazed.js`. The model is not allowed to invent them.

## Deploying: Vercel for the site, Render for the agent

The site (`web/`) is static and goes on Vercel. The agent server streams live steps and calls, so it needs to stay running: it goes on Render (free plan is fine for the demo).

**1. The agent server on Render**
1. render.com > New > Blueprint > pick this GitHub repo. It reads `render.yaml` (root folder `lotse`).
2. Fill in the secrets it asks for (`XAI_API_KEY` and so on; leave the ones you don't have yet empty). `LOTSE_APP_KEY` is generated: copy it from the Render dashboard and give it to the team.
3. When it's live, open `https://<your-service>.onrender.com/healthz`. It should say `{"ok":true}`.

**2. The site on Vercel**
1. vercel.com > Add New > Project > import this repo. Set **Root Directory** to `lotse/web`. Framework: Other.
2. Add the setting `LOTSE_API_URL` = your Render address, for example `https://lotse.onrender.com`.
3. Deploy. Vercel runs `node make-config.js`, which points the site at the server.

**3. Connect them**
On Render, set `LOTSE_ALLOWED_ORIGINS` to the Vercel address (for example `https://lotse.vercel.app`). Add more addresses separated by commas.

The first time someone opens the site it asks for the team key (`LOTSE_APP_KEY`) and remembers it on that device. Render's free plan sleeps after 15 idle minutes, so open the site a minute before the demo.

Everything also runs from one place: Render alone serves the site too (`/`), and `npm start` on a laptop serves both at http://localhost:3000.

## What Grok is told

`prompts/rules.md` is the rulebook. It loads ahead of every other instruction, in the agent run and in "Ask". It packs the persistent-agent principles (`product/principles/persistent-agents.md`): a measurable goal, truth about live data, money only from the rules code, prepare but never send, booking text treated as data, stop a failing tool, hand back with one summary. The rules that matter most are also enforced in code: amounts come from `rules.js`, calls need the traveller's tap (`POST /session/:id/call`), runs stop after 12 steps, and a tool that fails twice is cut off.

## How the app works now (one conversation)

The traveller only talks to Lotse, by voice or text. There are no forms. `POST /chat` takes what they said plus what Lotse already knows (kept on their device), and `converse.js` does the rest on the server: it reads the facts, runs the tools (trains, beds, rights for every mode, the claim, the call offer), asks at most one short question when something is missing, and streams each step to `GET /events/<id>`. Answers come back as cards: trains, what you're owed, your claim, a call waiting for your tap, beds nearby.

- With `XAI_API_KEY`: Grok drives the tools under `prompts/rules.md`.
- Without it: a rules-based version handles flights, trains, ferries, buses, bags and beds.

**Voice on every browser.** With `XAI_API_KEY`, the app records audio (webm on Chrome, Edge and Firefox; mp4 on Safari and iPhone) and the server transcribes it with xAI (`POST https://api.grok.com/v1/stt`, model `grok-voice-transcribe-2.0`). Without the key it falls back to the browser's own speech recognition (Chrome, Edge, Safari; not Firefox). With `XAI_API_KEY` plus the Mazed and LiveKit keys, the mic and the circle open a live talk instead: Percept-1 speaks and listens in a call room, and every question goes to Lotse's Grok agent (`POST /talk`, `talk.js`). Only without Mazed are replies read aloud by the browser's own voice.

**Home screen.** The site is an installable web app: manifest, icons (192, 512, maskable, Apple touch icon), favicon and an offline app shell (`sw.js`). On iPhone: Share > Add to Home Screen. On Android: the install prompt or menu > Install app. Microphone and install both need HTTPS, which Vercel and Render give you. Icons are drawn by `node tools/make-icons.js`.

## Lotse watches your train and calls you (the stage demo)

Tell Lotse your train ("Watch my ICE 126 from Köln to Amsterdam", or a photo of the ticket) and it follows it on live operator data (Transitous: German and Dutch trains are live; Austrian ones are timetable only). When the train is 20+ min late at your destination, cancelled, or a connection breaks, it starts on its own:

1. finds faster trains from where you are (live), ranked by arrival;
2. works out what's owed for staying on and for switching (2021/782, in code) and whether your ticket is valid on another train;
3. calls you: in the app (it rings, you tap Answer and it speaks), or on `TRAVELLER_PHONE` once the call service is connected. Ask it anything ("what about compensation?"); say yes or no;
4. on yes: updates your plan, tells your contact, drafts the claim, and keeps watching until you arrive, then re-checks the claim against the real arrival.

Nothing is bought or submitted. A message counts as delivered only when the call service confirms; without it, the app says "Simulated, not sent".

**For the stage:** in the app, open the person icon > **Show a live rescue**. Lotse finds a real long-distance train that is late or cancelled right now (it prefers one with a faster option) and runs the rescue on it. Open **Action log** on the watch card for the judges' screen: every step with its source and time, the disruption, the alternative, time saved, message and claim status.

**Fallback:** `node tools/capture-replay.js` saves a real disrupted train as `fixtures/replay.json`. If live data fails on stage, Lotse replays it, labelled "Replay of real data, captured <time>" everywhere. Re-run it shortly before judging.

Settings: `WATCH_THRESHOLD_MIN` (default 20), `WATCH_INTERVAL_SEC` (default 60), `TRAVELLER_PHONE`.

## Real phone calls with Mazed (your phone rings)

**Without a phone line** (only `MAZED_API_KEY` and the three LiveKit keys): Percept-1 still talks live, inside the app. When Lotse calls, tap Answer: the app joins the call room, turns on your microphone, and you talk with Percept-1. The yes/no buttons stay as a backup. Calls to the contact stay simulated until the phone line is added.

Mazed's Percept-1 is the voice. It talks inside a LiveKit call room, and LiveKit dials the phone through an outbound phone line. Per call, the server runs `agent/call.py`: it opens a room, LiveKit rings the number, and when you pick up Percept-1 explains the disruption, answers questions and reports your yes or no back to the rescue. Contacts get the same kind of call; their message counts as delivered only when Percept-1 confirms they heard it. Nothing is recorded.

1. **Mazed key:** `MAZED_API_KEY=` in `.env` (from the organisers).
2. **LiveKit Cloud** (free): cloud.livekit.io > new project > Settings > Keys: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
3. **Outbound phone line:** LiveKit can only dial out through a phone-line provider (Twilio, Telnyx, Plivo…). With a Twilio trial: verify your mobile, buy a number, create an Elastic SIP Trunk with credentials, then in LiveKit > Telephony > SIP trunks add an **outbound** trunk with that address, number and credentials. Put its ID (`ST_…`) in `LIVEKIT_SIP_TRUNK_ID`.
4. **Who may be called:** `TRAVELLER_PHONE=+43…` (the presenter) and `CONTACT_PHONE=+…` (the contact). Lotse never calls any other number.
5. **Python agent** (once): `python3 -m venv agent/.venv && agent/.venv/bin/pip install -r agent/requirements.txt`. The Docker image does this itself.
6. **Test:** `node tools/test-call.js` rings `TRAVELLER_PHONE`; `node tools/test-call.js contact` rings `CONTACT_PHONE`.

Render now builds from the Dockerfile (Node and Python together). Paste the same keys there.
