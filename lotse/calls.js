// Places a call the traveller has just confirmed, and reports progress as events.
// Real calls are spoken by Mazed's Percept-1 and only go to CONTACT_PHONE (set by the team),
// so a public deploy cannot be used to ring arbitrary numbers. Simulated calls say so in
// every event. A message counts as delivered only when the call itself confirms it.
const mazed = require('./mazed');
const events = require('./events');

const wait = ms => new Promise(r => setTimeout(r, ms));

async function place({ sessionId, contact, message, onDelivered, onFailed }) {
  const text = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  const who = String(contact || 'your contact').slice(0, 40);
  if (!text) return { status: 'failed', error: 'Nothing to say.' };
  const simulated = mazed.mode() !== 'mazed';
  events.emit(sessionId, 'call', { status: 'dialing', who, simulated });
  const onEvent = e => {
    if (e.event === 'answered') events.emit(sessionId, 'call', { status: 'connected', who, simulated: false });
    else if (e.event === 'said' && e.speaker === 'Lotse') events.emit(sessionId, 'call', { status: 'speaking', speaker: 'Lotse', text: e.text, simulated: false });
    else if (e.event === 'delivered') { events.emit(sessionId, 'call', { status: 'delivered', who, simulated: false }); onDelivered?.(); }
    else if (e.event === 'ended') events.emit(sessionId, 'call', { status: 'ended', who, simulated: false, note: 'Call ended. Nothing was recorded.' });
    else if (e.event === 'failed') { events.emit(sessionId, 'call', { status: 'failed', who, error: e.error }); onFailed?.(e.error); }
  };
  const res = await mazed.callContact({ contact: who, message: text, confirmed: true, sessionId, onEvent });
  if (res.status === 'simulated') {
    (async () => {
      await wait(1500);
      events.emit(sessionId, 'call', { status: 'connected', who, simulated: true });
      for (const line of res.spoken.split(/(?<=[.?!])\s+/)) {
        await wait(1800);
        events.emit(sessionId, 'call', { status: 'speaking', speaker: 'Lotse', text: line, simulated: true });
      }
      await wait(1500);
      events.emit(sessionId, 'call', { status: 'ended', who, simulated: true, note: 'Simulated: nobody was dialled. ' + (res.note || '') });
    })();
  } else if (res.status !== 'placed') {
    events.emit(sessionId, 'call', { status: 'failed', who, error: res.error || 'Call failed' });
  }
  return res;
}

module.exports = { place };
