// Calls to the traveller's contact, spoken by Mazed's Percept-1 (see phone.js and agent/call.py).
// Two modes, chosen by the settings alone:
//   simulated  keys missing: nothing is dialled, every result says so
//   mazed      MAZED_API_KEY + LiveKit keys + outbound line set: a real phone call
// The traveller's confirmation is checked here and in tools.js, never taken from the model.
const phone = require('./phone');

function opening(message) {
  return `Hello, this is Lotse, an AI assistant calling for the traveller. ${message} This call is not recorded.`;
}
const mode = () => phone.mode();

function contactInstructions(who, message) {
  return [
    `You are Lotse, an AI assistant, phoning ${who} on behalf of a traveller. This is a short phone call: keep it brief and warm.`,
    `Start with exactly: "Hello, this is Lotse, an AI assistant calling for the traveller. This call isn't recorded."`,
    `Then give this message clearly, in your own words but with every time and train exactly as written: "${message}"`,
    'If they ask something, answer only from that message. If it is not in the message, say the traveller will be in touch.',
    'Once they have heard the message, call message_delivered, then say goodbye.',
    'Never claim anything was booked, paid or promised.',
  ].join('\n');
}

// onEvent receives the call's progress (dialing, answered, said, delivered, ended, failed).
async function callContact({ contact, message, confirmed, sessionId, onEvent }) {
  if (!confirmed) return { status: 'needs_confirmation', simulated: true, message: 'Lotse will not call until the traveller confirms.' };
  const script = opening(message);
  if (mode() !== 'mazed') return { status: 'simulated', simulated: true, to: contact, spoken: script, note: 'Not connected yet: ' + phone.missing().join(', ') + '. Nothing was dialled.' };
  const to = process.env.CONTACT_PHONE;
  if (!to) return { status: 'failed', simulated: false, error: 'Set CONTACT_PHONE: the number Lotse may call for the contact.' };
  phone.call({ id: sessionId, kind: 'contact', to, who: contact, instructions: contactInstructions(contact, message), keyterms: [contact], onEvent: onEvent || (() => {}) });
  return { status: 'placed', simulated: false, to: contact, spoken: script };
}

module.exports = { callContact, mode, opening };
