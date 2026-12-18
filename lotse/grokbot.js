const { present } = require('./env');

async function wake(event) {
  if (!(present('GROK_BOT_WEBHOOK_URL') && present('GROK_BOT_WEBHOOK_KEY'))) {
    return { status: 'skipped', note: 'Grok Bot webhook is not in .env yet.' };
  }
  const r = await fetch(process.env.GROK_BOT_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.GROK_BOT_WEBHOOK_KEY,
    },
    body: JSON.stringify(event),
  });
  return { status: r.ok ? 'accepted' : 'failed', http: r.status };
}

module.exports = { wake };
