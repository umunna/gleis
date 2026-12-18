// The phone call to the traveller's contact. One adapter, three modes, chosen by .env alone:
//   simulated  no call service keys yet: nothing is dialled, the result says so
//   mazed      MAZED_API_URL + MAZED_API_KEY set: POST to the sponsor's call API
// The traveller's confirmation is checked in tools.js, never taken from the model.
// Call status and transcript lines come back on POST /hooks/call/:sessionId (see server.js).
const { present } = require('./env');

function opening(message) {
  return `Hello, this is Lotse, an AI assistant calling for the traveller. ${message} This call is not recorded.`;
}

function mode() {
  return present('MAZED_API_URL') && present('MAZED_API_KEY') ? 'mazed' : 'simulated';
}

// Field names are not published yet. Change only this function when the sponsor's docs arrive.
function body({ to, from, script, sessionId, callbackUrl }) {
  return {
    agentId: process.env.MAZED_AGENT_ID || undefined,
    to,
    from: from || undefined,
    message: script,
    metadata: { sessionId },
    callbackUrl: callbackUrl || undefined,
  };
}

async function callContact({ contact, message, confirmed, sessionId }) {
  if (!confirmed) {
    return { status: 'needs_confirmation', simulated: true, message: 'Lotse will not call until the traveller confirms.' };
  }
  const script = opening(message);
  if (mode() === 'simulated') {
    return { status: 'simulated', simulated: true, to: contact, spoken: script, note: 'No call service keys in .env yet. Nothing was dialled.' };
  }
  const to = process.env.CONTACT_PHONE;
  if (!to) return { status: 'failed', simulated: false, error: 'Set CONTACT_PHONE in .env: the number to call in the demo.' };
  const header = process.env.MAZED_AUTH_HEADER || 'Authorization';
  const value = header.toLowerCase() === 'authorization' ? 'Bearer ' + process.env.MAZED_API_KEY : process.env.MAZED_API_KEY;
  const base = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const callbackUrl = base && sessionId ? `${base}/hooks/call/${sessionId}?key=${encodeURIComponent(process.env.LOTSE_HOOK_SECRET || '')}` : null;
  try {
    const r = await fetch(process.env.MAZED_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [header]: value },
      body: JSON.stringify(body({ to, from: process.env.MAZED_FROM_NUMBER, script, sessionId, callbackUrl })),
      signal: AbortSignal.timeout(15000),
    });
    const reply = await r.json().catch(() => ({}));
    if (!r.ok) return { status: 'failed', simulated: false, error: 'Call service HTTP ' + r.status, reply };
    return { status: 'placed', simulated: false, to: contact, spoken: script, reply };
  } catch (e) {
    return { status: 'failed', simulated: false, error: String(e.message || e) };
  }
}

// The rescue call to the traveller themself (TRAVELLER_PHONE): Lotse explains the disruption and
// asks. Their spoken answer comes back on the call webhook and decides what happens next.
async function callTraveller({ script, sessionId }) {
  if (mode() === 'simulated') return { status: 'simulated', simulated: true };
  const to = process.env.TRAVELLER_PHONE;
  if (!to) return { status: 'failed', simulated: false, error: 'Set TRAVELLER_PHONE: the presenter’s phone.' };
  const header = process.env.MAZED_AUTH_HEADER || 'Authorization';
  const value = header.toLowerCase() === 'authorization' ? 'Bearer ' + process.env.MAZED_API_KEY : process.env.MAZED_API_KEY;
  const base = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const callbackUrl = base ? `${base}/hooks/call/${sessionId}?key=${encodeURIComponent(process.env.LOTSE_HOOK_SECRET || '')}` : null;
  try {
    const r = await fetch(process.env.MAZED_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [header]: value },
      body: JSON.stringify(body({ to, from: process.env.MAZED_FROM_NUMBER, script, sessionId, callbackUrl })),
      signal: AbortSignal.timeout(15000),
    });
    const reply = await r.json().catch(() => ({}));
    if (!r.ok) return { status: 'failed', simulated: false, error: 'Call service HTTP ' + r.status, reply };
    return { status: 'placed', simulated: false, reply };
  } catch (e) {
    return { status: 'failed', simulated: false, error: String(e.message || e) };
  }
}

module.exports = { callContact, callTraveller, mode, opening };
