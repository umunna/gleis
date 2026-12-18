const { present } = require('./env');

async function callContact({ contact, message, confirmed }) {
  if (!confirmed) {
    return {
      status: 'needs_confirmation',
      simulated: true,
      message: 'Lotse will not call until the traveller confirms.',
    };
  }
  const opening = `Hello, this is Lotse, an AI assistant calling for the traveller. ${message} This call is not recorded.`;
  if (!(present('MAZED_API_KEY') && present('MAZED_AGENT_ID') && present('MAZED_API_URL'))) {
    return {
      status: 'simulated',
      simulated: true,
      to: contact,
      spoken: opening,
      note: 'Mazed credits are not in .env yet. Nothing was dialled.',
    };
  }
  const r = await fetch(process.env.MAZED_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.MAZED_API_KEY,
    },
    body: JSON.stringify({
      agentId: process.env.MAZED_AGENT_ID,
      to: process.env.CONTACT_PHONE || contact,
      from: process.env.MAZED_FROM_NUMBER || undefined,
      message: opening,
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    return { status: 'failed', simulated: false, error: 'Mazed HTTP ' + r.status, body };
  }
  return { status: 'placed', simulated: false, to: contact, spoken: opening, body };
}

module.exports = { callContact };
