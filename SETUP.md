# On-site setup for Lotse

Paste credits here when they are handed out. Nothing else in the agent needs to change.

## Before credits

```bash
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

1. On site, create a Grok Bot routine with a webhook trigger.
2. Paste the webhook URL into `GROK_BOT_WEBHOOK_URL`.
3. Paste the Bearer key into `GROK_BOT_WEBHOOK_KEY`.
4. Run `npm run credits`. The next demo will POST the trip event to that webhook.

Until those two values are set, the watch step is skipped and labelled.

## When Mazed credits arrive

Mazed's public docs were not published before the event. On site, read the canvas or the booth notes, then fill:

- `MAZED_API_KEY`
- `MAZED_AGENT_ID`
- `MAZED_API_URL`
- `MAZED_FROM_NUMBER` if they give one
- `CONTACT_PHONE` for the demo call

If their request body uses different field names, change only `lotse/mazed.js`. The rest of the agent stays the same.

Calls still need the traveller to confirm. Lotse says it is an AI at the start of the call.

## What stays in code

Euro amounts, the hotel duty, and the confirmation gate are in `lotse/rules.js` and `lotse/mazed.js`. The model is not allowed to invent them.
