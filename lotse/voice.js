// The traveller talking to Lotse in the browser. The server mints a short-lived token so the
// xAI key never reaches the phone. Docs: docs.grok.com, "ephemeral tokens" and realtime voice.
const { present } = require('./env');

const REALTIME_BASE = () => (process.env.XAI_REALTIME_BASE || 'https://api.grok.com/v1').replace(/\/$/, '');

async function token() {
  if (!present('XAI_API_KEY')) {
    return { status: 'off', note: 'Paste XAI_API_KEY into .env to turn on voice. Until then the app falls back to typing.' };
  }
  const r = await fetch(REALTIME_BASE() + '/realtime/client_secrets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.XAI_API_KEY },
    body: JSON.stringify({ expires_after: { seconds: 300 } }),
    signal: AbortSignal.timeout(10000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { status: 'failed', error: 'xAI HTTP ' + r.status };
  // The response field names are not shown in the docs: pass the secret through without logging it.
  const secret = j.value || j.client_secret?.value || j.secret || j.token || null;
  return {
    status: secret ? 'ok' : 'failed',
    secret,
    websocket: (process.env.XAI_REALTIME_WS || 'wss://api.grok.com/v1/realtime') + '?model=' + (process.env.VOICE_MODEL || 'grok-voice-latest'),
    subprotocolPrefix: 'xai-client-secret.',
    instructions: 'You are Lotse, an AI travel assistant. Say you are an AI. Listen to what went wrong with the trip and who to tell. Never call anyone without the traveller saying yes.',
  };
}

module.exports = { token };
