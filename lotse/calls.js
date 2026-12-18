// Places a call the traveller has just confirmed in the app, and reports progress as events.
// Real calls only go to CONTACT_PHONE (set by the team), so a public deploy cannot be used to
// ring arbitrary numbers. Simulated calls say so in every event.
const mazed = require('./mazed');
const events = require('./events');

const wait = ms => new Promise(r => setTimeout(r, ms));

async function place({ sessionId, contact, message }) {
  const text = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  const who = String(contact || 'your contact').slice(0, 40);
  if (!text) return { status: 'failed', error: 'Nothing to say.' };
  events.emit(sessionId, 'call', { status: 'dialing', who, simulated: mazed.mode() === 'simulated' });
  const res = await mazed.callContact({ contact: who, message: text, confirmed: true, sessionId });
  if (res.status === 'simulated') {
    (async () => {
      await wait(1500);
      events.emit(sessionId, 'call', { status: 'connected', who, simulated: true });
      for (const line of res.spoken.split(/(?<=[.?!])\s+/)) {
        await wait(1800);
        events.emit(sessionId, 'call', { status: 'speaking', speaker: 'Lotse', text: line, simulated: true });
      }
      await wait(1500);
      events.emit(sessionId, 'call', { status: 'ended', who, simulated: true, note: 'Simulated: nobody was dialled. Paste the call service keys to make real calls.' });
    })();
  } else if (res.status === 'placed') {
    events.emit(sessionId, 'call', { status: 'ringing', who, simulated: false });
  } else {
    events.emit(sessionId, 'call', { status: 'failed', who, error: res.error || 'Call failed' });
  }
  return res;
}

module.exports = { place };
