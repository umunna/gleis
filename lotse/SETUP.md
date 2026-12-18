# On-site setup for Lotse

Paste credits here when they are handed out. Nothing else in the agent needs to change.

## Before credits

```bash
cd lotse
cp .env.example .env
npm run credits
npm run demo
npm run demo:call
```

`npm run demo` uses the offline brain, live trains from Transitous when the network works, and a labelled fallback if it does not. The contact call waits for confirmation.

`npm run demo:call` is the same chain with the call confirmed. Without Mazed keys the call is simulated and labelled.

The JSON API is `npm start`. There is no phone UI until a design direction is approved.

## When Grok credits arrive

1. Open `.env`.
2. Paste the key after `XAI_API_KEY=`.
3. Leave `MODEL=grok-4.7` unless the organisers name another model.
4. If they give a different API host, put it in `XAI_BASE_URL`.
5. Run `npm run credits`, then `npm run demo:grok`.

If Grok fails, Lotse falls back to the offline brain and says so.

## When Grok Bot is ready

Grok Bot connects two ways. Use either or both.

**Grok Bot wakes on our trip events (webhook trigger).**
1. On site, ask the Bot for a routine with a webhook trigger.
2. Open the routine. Paste its URL into `GROK_BOT_WEBHOOK_URL` and its key into `GROK_BOT_WEBHOOK_KEY`.
3. Run `npm run credits`. Each demo now POSTs the trip event to the routine. A 200 means a run started, not that it finished.

**Grok Bot uses Lotse as a tool (MCP).** Grok Bot runs in the cloud, so it needs a public address for this laptop.
1. Put any long random string in `LOTSE_MCP_TOKEN`.
2. Start `npm start`, open a tunnel to port 3000 (for example `cloudflared tunnel --url http://localhost:3000`), and put the public address in `PUBLIC_URL`.
3. In Grok Bot, add an MCP server: URL `<PUBLIC_URL>/mcp`, header `Authorization: Bearer <LOTSE_MCP_TOKEN>`.
4. Grok Bot then sees three tools: `lotse_start_case`, `lotse_get_session`, `lotse_check_trains`. None of them can place a call.

Limits from the Grok Bot docs: 200 runs an hour per routine, scheduled runs at least 5 minutes apart.

## When the call service is ready ("Mazed")

mazed.io is a consumer maze app with no public API, so check the exact product with the organisers. Then:

1. Paste the call endpoint into `MAZED_API_URL` and the key into `MAZED_API_KEY`. If the key goes in another header, name it in `MAZED_AUTH_HEADER`.
2. Put the demo phone number in `CONTACT_PHONE` (a teammate's phone).
3. For live status and transcript, set `LOTSE_HOOK_SECRET` and `PUBLIC_URL`. Lotse sends the service a callback URL `<PUBLIC_URL>/hooks/call/<session>?key=<secret>`; each update shows up on `GET /events/<session>` as a `call` event.
4. If the service expects other field names, change only `body()` in `mazed.js`.

Until step 1 is done the call is simulated and labelled. Either way Lotse calls only after the traveller confirms in the app, says it is an AI first, and records nothing.

## When voice is ready

Voice comes on with `XAI_API_KEY`. The phone asks `POST /voice/token` for a 5-minute token and connects to xAI's realtime voice directly, so the key never leaves the laptop. Without the key, the app falls back to typing.

## Following the agent live

`POST /demo` answers at once with a session id. `GET /events/<id>` streams `start`, one `step` per tool, `call` updates and the `summary`. The call and listening animations on the design board (A1, A2) follow these events.

## What stays in code

Euro amounts, the hotel duty, and the confirmation gate are in `rules.js` and `mazed.js`. The model is not allowed to invent them.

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

**Voice on every browser.** With `XAI_API_KEY`, the app records audio (webm on Chrome, Edge and Firefox; mp4 on Safari and iPhone) and the server transcribes it with xAI (`POST https://api.grok.com/v1/stt`, model `grok-voice-transcribe-2.0`). Without the key it falls back to the browser's own speech recognition (Chrome, Edge, Safari; not Firefox). Replies to spoken questions are read aloud.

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
