// "Ask Lotse anything" during the trip. With Grok: a travel guide that knows the trip.
// Without Grok: routes the questions it can answer from public data and says what it can't.
const { present } = require('./env');
const lookups = require('./lookups');

const fs = require('fs');
const path = require('path');
const RULEBOOK = fs.readFileSync(path.join(__dirname, 'prompts', 'rules.md'), 'utf8');

const SYSTEM = RULEBOOK + `\n\n## This conversation\nThe traveller is asking you something during their trip.
Answer briefly and practically, in the traveller's language. Use the trip below when it helps.
Say you are an AI if asked. Never claim live status unless the trip data says it is live. Never book, pay or call: offer to prepare it and ask first.
If something has gone wrong with a leg (cancelled, delayed, missed, lost bag, no room), say so and set "handoff" to that mode.
Reply with JSON only: {"answer":"...","handoff":null|"flight"|"train"|"ferry"|"bus"|"stay"|"bag"}`;

function tripText(trip) {
  const legs = Array.isArray(trip?.legs) ? trip.legs.slice(0, 10) : [];
  if (!legs.length) return 'No trip added yet.';
  return legs.map(l => `- ${l.mode}: ${l.from || ''} ${l.to ? 'to ' + l.to : ''} ${l.name || ''} ${l.date || ''} ${l.time || ''} ${l.number || ''}`.replace(/\s+/g, ' ')).join('\n');
}

function problemMode(q) {
  if (/bag|luggage|suitcase|koffer/i.test(q) && /lost|missing|didn.?t|did not|not (?:come|arrive|here)|hasn.?t|damaged|broken/i.test(q)) return 'bag';
  if (!/cancel|delay|late|missed|strike|no room|overbook|stuck|stranded/i.test(q)) return null;
  if (/ferry|boat|sailing/i.test(q)) return 'ferry';
  if (/\bbus\b|coach/i.test(q)) return 'bus';
  if (/hotel|room|hostel|stay/i.test(q)) return 'stay';
  if (/train|ice\b|railjet|connection/i.test(q)) return 'train';
  return 'flight';
}

async function offline(q, trip, where) {
  const mode = problemMode(q);
  if (mode) return { answer: 'That sounds like something went wrong. I’ll work out what to do and what you’re owed.', handoff: mode, brain: 'offline' };
  const route = q.match(/(?:from\s+)(.+?)\s+to\s+(.+?)[?.!]*$/i) || q.match(/train[s]?\s+(?:to)\s+(.+?)[?.!]*$/i);
  if (route && route.length === 3) {
    const t = await lookups.trainsBetween(route[1], route[2]);
    if (t.error) return { answer: t.error, brain: 'offline' };
    const r = t.routes.slice(0, 3).map(x => `${x.departure} ${x.name}, arrives ${x.arrival}${x.transfers ? `, ${x.transfers} change${x.transfers > 1 ? 's' : ''}` : ''} (${x.source})`).join('; ');
    return { answer: `From ${t.from} to ${t.to}: ${r || 'no connections found'}.`, source: t.source, brain: 'offline' };
  }
  if (/hotel|hostel|bed|sleep|stay|room/i.test(q)) {
    if (!where) return { answer: 'I can look for beds near you. Allow location, then ask again.', needsLocation: true, brain: 'offline' };
    const s = await lookups.stays(where.lat, where.lon);
    const list = (s.places || []).slice(0, 3).map(p => `${p.name} (${p.walkMin} min walk)`).join(', ');
    return { answer: list ? `Closest places to sleep: ${list}. Prices aren’t in the map, so ask them.` : 'I found no places to sleep within 2 km.', source: s.source, brain: 'offline' };
  }
  return { answer: 'Right now I can find trains (“trains from Berlin to Amsterdam”), places to sleep near you, and what you’re owed when something goes wrong. Open questions come on once the Grok key is added.', brain: 'offline' };
}

async function ask({ question, trip, where }) {
  const q = String(question || '').trim().slice(0, 1000);
  if (!q) return { answer: 'Ask me anything about your trip.' };
  if (!present('XAI_API_KEY')) return offline(q, trip, where);
  const base = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
  try {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.XAI_API_KEY },
      body: JSON.stringify({
        model: process.env.MODEL || 'grok-4.7',
        messages: [
          { role: 'system', content: SYSTEM + '\n\nTrip:\n' + tripText(trip) + (where ? `\nTraveller is near ${where.lat.toFixed(3)}, ${where.lon.toFixed(3)}.` : '') + `\nNow: ${new Date().toISOString()}` },
          { role: 'user', content: q },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Grok HTTP ' + r.status);
    const text = j.choices?.[0]?.message?.content || '';
    const m = text.match(/\{[\s\S]*\}/);
    let out = { answer: text, handoff: null };
    try { if (m) out = JSON.parse(m[0]); } catch {}
    const modes = ['flight', 'train', 'ferry', 'bus', 'stay', 'bag'];
    return { answer: String(out.answer || text).slice(0, 2000), handoff: modes.includes(out.handoff) ? out.handoff : null, brain: 'grok' };
  } catch (e) {
    const o = await offline(q, trip, where);
    return { ...o, note: 'Grok did not answer (' + e.message + '), so this is the offline answer.' };
  }
}

module.exports = { ask, problemMode };
