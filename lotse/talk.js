// Talking with Lotse in the app: Mazed's Percept-1 speaks and listens in a LiveKit room,
// and every question goes to Lotse's Grok agent (converse.run, with all its tools).
// The answers, with their cards, also stream to the app as ordinary 'reply' events.
const crypto = require('crypto');
const phone = require('./phone');
const converse = require('./converse');
const events = require('./events');

const talks = new Map();

const INSTRUCTIONS = [
  'You are Lotse, an AI travel assistant, on a voice call in the Lotse app with the traveller you work for. English only.',
  'Your voice is soft, warm and unhurried, like a calm friend: someone whose trip just went wrong should feel looked after. Keep every reply short and natural.',
  'Open with exactly: "Hi, it’s Lotse, your AI travel assistant. This call isn’t recorded. What’s happening on your trip?" Then stop and listen.',
  '- Whatever they say or ask about their trip (trains, flights, delays, money, claims, hotels, telling someone, watching a train): call ask_lotse with their words, then say its answer naturally. Never answer from your own knowledge, never add facts, numbers or promises to the answer.',
  '- While ask_lotse runs, you may say "One moment, let me check."',
  '- Never say anything was booked, bought, paid, sent or submitted unless ask_lotse said so.',
  '- When they say goodbye or that they are done, say a short goodbye.',
].join('\n');

function start({ history = [], state = {}, where = null } = {}) {
  if (phone.mode() === 'simulated') throw new Error('Live voice needs the Mazed and LiveKit keys on the server.');
  const id = 'stalk' + crypto.randomBytes(6).toString('hex'); // event ids start with s
  const t = { id, room: `lotse-${id}`, history: history.slice(-12), state, where, turn: 0 };
  talks.set(id, t);
  t.call = phone.call({
    id, kind: 'talk', who: 'Traveller', via: 'app', room: t.room, peer: 'traveller',
    instructions: INSTRUCTIONS, keyterms: ['Lotse', 'ICE', 'Railjet', 'Nightjet', 'EU 261'],
    onAsk: q => ask(t, q),
    onEvent: e => {
      if (e.event === 'said') events.emit(id, 'voice', { speaker: e.speaker, text: e.text });
      else if (['answered', 'connected', 'failed', 'ended'].includes(e.event)) {
        events.emit(id, 'phonecall', { status: e.event, error: e.error, live: true });
        if (e.event === 'failed' || e.event === 'ended') setTimeout(() => talks.delete(id), 60_000);
      }
    },
  });
  return t;
}

// One question from the call: run the full agent turn and hand its words back to Percept-1.
async function ask(t, question) {
  const q = String(question || '').trim().slice(0, 1000);
  if (!q) return 'Ask them what is happening on their trip.';
  t.turn += 1;
  events.emit(t.id, 'heard', { text: q, turn: t.turn });
  const reply = await converse.run({ id: t.id, text: q, history: t.history, state: t.state, where: t.where });
  t.history.push({ role: 'me', text: q }, { role: 'lotse', text: reply.text });
  t.history = t.history.slice(-12);
  t.state = reply.state || t.state;
  return reply.text || 'I couldn’t work that out. Say you’ll show it in the app.';
}

async function join(id) {
  const t = talks.get(id);
  if (!t) throw new Error('That talk has ended.');
  return phone.joinToken(t.room, 'traveller');
}

function end(id) {
  const t = talks.get(id);
  if (t?.call?.hangUp) t.call.hangUp();
  talks.delete(id);
}

module.exports = { start, join, end };
