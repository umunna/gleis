// Speech to text for every browser: the app records audio (webm on Chrome/Firefox, mp4 on
// Safari/iOS) and the server sends it to xAI. Docs: docs.grok.com, REST voice reference.
const { present } = require('./env');

async function transcribe(buf, mime, language) {
  if (!present('XAI_API_KEY')) return { error: 'off', note: 'Server voice needs XAI_API_KEY.' };
  const base = (process.env.XAI_STT_BASE || 'https://api.grok.com/v1').replace(/\/$/, '');
  const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : 'webm';
  const form = new FormData();
  form.append('model', process.env.STT_MODEL || 'grok-voice-transcribe-2.0');
  if (language && /^[a-z]{2}(-[A-Za-z]{2})?$/.test(language)) form.append('language', language.slice(0, 2));
  form.append('file', new Blob([buf], { type: mime || 'audio/webm' }), 'speech.' + ext); // must be last
  const r = await fetch(base + '/stt', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.XAI_API_KEY }, body: form, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { error: 'xAI speech-to-text HTTP ' + r.status };
  return { text: String(j.text || '').trim(), language: j.language || null };
}

module.exports = { transcribe };
