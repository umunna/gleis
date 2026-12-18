# Lotse

Lotse takes a traveller's trip problem through to an outcome: a new route, the compensation owed with the claim prepared, a stay if needed, and the people waiting told.

On-site credit setup: see `SETUP.md`. Until Grok, Grok Bot and Mazed keys are pasted into `.env`, run `npm run credits` and `npm run demo`. There is no phone UI until a design direction is approved.

The older Delay Rescue prototype is still in this folder. Start it with `npm run delay-rescue`.

---

# Delay Rescue (mini version)

An AI agent built on Grok. When a train is late it checks the train, finds new routes, checks lifts for step-free travellers, calculates the EU refund, prepares the claim, "calls" the traveller and texts the family. You can watch every step live.

## Start it (5 minutes, no coding)

1. Install Node.js from nodejs.org (the LTS button).
2. Unzip this folder and open a terminal in it:
   - Mac: right-click the folder, then Services, then "New Terminal at Folder".
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
3. Type `node server.js` and press Enter.
4. Open http://localhost:3000 in your browser and press "Start the trip".

It works straight away in offline test mode. That mode costs nothing and doesn't use Grok.

## Rescue ANY real train (live)

1. Run `npm install` once in this folder.
2. Start the app, type a station (e.g. Wien Hbf, Berlin Hbf, München Hbf) under "1. Pick a real train" and click **Live departures**.
3. Click any train. The trip fills in by itself. Then click **Rescue now**, or **Watch this train** to wait for a real delay.
4. The map shows the original journey (grey, dashed) and the new route the agent chose (red).
5. Tick **Use Grok** only when you want the real AI (about 5–10 cents per rescue). Unticked, it uses the free test brain, which is good for practising.

## Turn on LIVE trains (real delays, real alternatives)

1. In the terminal, inside this folder, run once: `npm install`
2. Test it: `node test-live.js "Wien Hbf" "Salzburg Hbf"`. You should see your train and its alternatives, then "✅ Live data works".
3. Start the app (`node server.js`). Under "Train data", pick one of these:
   - **LIVE: my real train right now**: uses real delays and real alternatives.
   - **LIVE train + simulated 72 min delay**: a real train and real alternatives, with a fake disruption. Use this on stage, because your train might be on time.
4. **Watch my real train** checks your train every minute and starts the rescue by itself if it's 20+ minutes late or cancelled.

Live data comes from the DB journey planner (it covers ÖBB trains too) through the free package db-vendo-client, limited to about 60 requests a minute. If live data fails, the app switches to sample data so the demo keeps working. Live lift status exists only for Vienna (Wiener Linien, LIVE_LIFTS=1). Elsewhere the agent says it couldn't confirm the lift and tells the traveller to ask staff.

## Turn on the real Grok brain

1. Go to console.x.ai, then API Keys, then create a key. Under Billing, set a spending limit of $10.
2. Rename `.env.example` to `.env`, then paste the key after `XAI_API_KEY=`.
3. Stop the app (Ctrl+C) and run `node server.js` again. The top of the page now says "Brain: Grok".

Never share the `.env` file or post the key in a chat.

## Sponsors built in (each turns on when its key is in .env)

| Sponsor | What it does in Delay Rescue | Status |
|---|---|---|
| SpaceXSI: Grok | The agent's brain: decides which tool to use next | Built in |
| SpaceXSI: Grok Build | The coding agent your team uses on Friday to add features fast | Use on the day |
| Langfuse | Records every decision and tool step as one trace; show it to judges | Built in |
| Apify | Reads the official ÖBB/DB refund page live, so the agent uses the real source | Built in |
| Grok Voice | Turns the call text into a real voice call (browser voice for now) | Add on Friday |
| Daytona | Safe sandbox for a browser agent that fills in the real refund form | Optional, Friday |
| Olostep | Alternative web scraper if Apify is slow | Optional backup |
| Mazed, Imploa AI | Unknown yet: ask the hosts what they do | Ask on Friday |

If a sponsor's service fails, the agent falls back and keeps going, so the demo never breaks.

## What's in the folder

- `server.js`: the agent loop. Grok decides, the code runs the tool, Grok continues.
- `tools.js`: the 7 tools Grok can use. The refund rules are plain code, never AI.
- `prompts/system.md`: Grok's instructions. Edit this file to change how it behaves.
- `data/replay.json`: the recorded demo scenario (sample data).
- `sponsors/langfuse.js` and `sponsors/apify.js`: the sponsor connections.
- `mock-brain.js`: the free offline stand-in for Grok, used only when there's no key.
- `public/index.html`: the page.

## If something goes wrong

- "node is not recognized": install Node.js and open a new terminal.
- An error appears in the log: copy it into Cursor or Grok Build and write "fix this".
- "Model not found": change `MODEL=` in `.env` to a model listed in the xAI console.
