// Public-data lookups the app uses directly. Each says where its answer came from.
const { present } = require('./env');
const trains = require('./trains');

const UA = 'Lotse/0.2 (hackathon demo)';

const places = new Map(); // station names don't move: ask once per server run
async function geocode(text) {
  const k = String(text).trim().toLowerCase();
  if (places.has(k)) return places.get(k);
  const g = await geocodeLive(text);
  if (g) places.set(k, g);
  return g;
}
async function geocodeLive(text) {
  const url = new URL('https://api.transitous.org/api/v1/geocode');
  url.searchParams.set('text', String(text).slice(0, 120));
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('Transitous geocode HTTP ' + r.status);
  const j = await r.json();
  const list = Array.isArray(j) ? j : j.matches || [];
  const stops = list.filter(x => x.type === 'STOP');
  // "Amsterdam" should mean the main station, not the first stop that matches
  const main = /centra|hbf|hauptbahnhof|central|station/i.test(text) ? null : stops.slice(0, 8).find(x => /centraal|centrale?|hbf|hauptbahnhof|central/i.test(x.name));
  const best = main || stops[0] || list[0];
  if (!best) return null;
  return { name: best.name, lat: best.lat, lon: best.lon, id: best.id || null };
}

async function trainsBetween(from, to, after) {
  const [a, b] = await Promise.all([geocode(from), geocode(to)]);
  if (!a || !b) return { error: `Couldn't find ${!a ? from : to}. Try a station name.` };
  const routes = await trains.findTrains(a.lat, a.lon, b.lat, b.lon, after || undefined);
  return { from: a.name, to: b.name, routes, source: 'Transitous (public timetables, live where operators share it)' };
}

function km(a, b, c, d) {
  const R = 6371, t = x => x * Math.PI / 180;
  const h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function stays(lat, lon) {
  lat = Number(lat); lon = Number(lon);
  if (!isFinite(lat) || !isFinite(lon)) return { error: 'Need a location.' };
  const q = `[out:json][timeout:20];nwr(around:2000,${lat},${lon})["tourism"~"^(hotel|hostel|guest_house|motel|apartment)$"]["name"];out center 40;`;
  // The main Overpass server is often busy: try two public mirrors after it.
  const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  let j = null, last = '';
  for (const url of servers) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(20000),
      });
      if (r.ok) { j = await r.json(); break; }
      last = 'HTTP ' + r.status;
    } catch (e) { last = e.message; }
  }
  if (!j) return photonStays(lat, lon, last);
  const places = (j.elements || []).map(e => {
    const t = e.tags || {};
    const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
    const dist = km(lat, lon, la, lo);
    return {
      name: t.name, kind: (t.tourism || '').replace('_', ' '), lat: la, lon: lo,
      walkMin: Math.max(1, Math.round(dist / 0.075)), // about 4.5 km/h
      phone: t.phone || t['contact:phone'] || null,
      website: t.website || t['contact:website'] || null,
      stepFree: t.wheelchair === 'yes' ? 'yes' : t.wheelchair === 'no' ? 'no' : 'unknown',
      open24h: t.opening_hours === '24/7',
    };
  }).filter(p => p.name && p.lat != null).sort((a, b) => a.walkMin - b.walkMin).slice(0, 8);
  return { places, source: 'OpenStreetMap. Prices and free rooms are not in the map: ask the place.' };
}

// Fallback when Overpass is busy: Photon (OpenStreetMap search by komoot). No phone numbers.
async function photonStays(lat, lon, why) {
  const seen = new Set(), places = [];
  for (const q of ['hotel', 'hostel', 'guest house']) {
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lon}&limit=20&osm_tag=tourism`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue;
      for (const f of (await r.json()).features || []) {
        const p = f.properties || {}, [lo, la] = f.geometry?.coordinates || [];
        if (!p.name || !['hotel', 'hostel', 'guest_house', 'motel', 'apartment'].includes(p.osm_value) || seen.has(p.osm_id)) continue;
        const dist = km(lat, lon, la, lo);
        if (dist > 3) continue;
        seen.add(p.osm_id);
        places.push({ name: p.name, kind: p.osm_value.replace('_', ' '), lat: la, lon: lo, walkMin: Math.max(1, Math.round(dist / 0.075)), phone: null, website: null, stepFree: 'unknown', open24h: false });
      }
    } catch { /* try the next word */ }
  }
  if (!places.length) return { places: [], error: 'The map servers are busy (' + why + '). Try again in a minute.' };
  places.sort((a, b) => a.walkMin - b.walkMin);
  return { places: places.slice(0, 8), source: 'OpenStreetMap via Photon (main map server busy). Prices and free rooms are not in the map: ask the place.' };
}

async function flightStatus(number, date) {
  if (!present('AERODATABOX_KEY')) return { status: 'unknown', live: false, note: 'Live flight status turns on with AERODATABOX_KEY.' };
  const n = String(number).replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{2}\d{1,4}$/.test(n) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { error: 'Flight number like LH1234 and date YYYY-MM-DD.' };
  const r = await fetch(`https://aerodatabox.p.rapidapi.com/flights/number/${n}/${date}`, {
    headers: { 'X-RapidAPI-Key': process.env.AERODATABOX_KEY, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' },
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 204) return { status: 'not found', live: true };
  if (!r.ok) return { status: 'unknown', live: false, note: 'AeroDataBox HTTP ' + r.status };
  const j = await r.json();
  const f = Array.isArray(j) ? j[0] : j;
  return { status: f?.status || 'unknown', live: true, source: 'AeroDataBox', checkedAt: new Date().toISOString() };
}

// ---- Reading a trip from an email, a sentence or a photo ----
const MODES = [
  ['ferry', /ferry|fähre|sailing|crossing|stena|dfds|p&o|\bship\b|\bboat\b/i],
  ['bus', /\bbus\b|coach|flixbus|blablabus/i],
  ['stay', /hotel|hostel|check-?in|airbnb|apartment|guesthouse|\bnights?\b|booking\.com/i],
  ['train', /train|\bice\b|\bic\b|railjet|\brjx?\b|\bdb\b|öbb|eurostar|eurocity|\bec\s?\d|platform|gleis/i],
  ['flight', /flight|boarding|\bgate\b|airline|airport|\b[A-Z]{3}\s*(?:to|->|→|–|-)\s*[A-Z]{3}\b|\b[A-Z]{2}\s?\d{3,4}\b/],
];

function guess(text) {
  const parts = String(text).slice(0, 6000).split(/\n+|(?<=[.;])\s+/).map(s => s.trim()).filter(Boolean);
  const legs = [];
  for (const part of parts) {
    const m = MODES.find(([, re]) => re.test(part));
    if (!m) continue;
    const PLACE = "[A-ZÄÖÜ][\\wÄÖÜäöüß.'-]*(?:\\s(?:(?:van|der|de|den|am|an|la|le|del|sur|upon|on)\\s)?[A-ZÄÖÜ][\\wÄÖÜäöüß.'-]*)*";
    const route = part.replace(/^(?:flight|train|ferry|bus|coach|sailing|from)\s+/i, '').replace(/\b(?:flight|train|ferry|bus|coach)\s+(?=[A-Z])/g, '')
      .match(new RegExp(`(?:from\\s+)?(${PLACE})\\s*(?:to|→|->|–|nach)\\s*(${PLACE})`));
    const time = part.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
    const date = part.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s\d{1,2}\s[a-z]{3,9})?)\b/i);
    const num = part.match(/\b([A-Z]{2}\s?\d{3,4}|ICE\s?\d+|IC\s?\d+|EC\s?\d+|RJX?\s?\d+)\b/);
    legs.push({
      mode: m[0],
      from: route ? route[1] : null,
      to: route ? route[2] : null,
      name: m[0] === 'stay' ? (part.match(/(hotel|hostel|guesthouse)[^,.;]*/i) || [part.slice(0, 60)])[0] : null,
      date: date ? date[1] : null,
      time: time ? time[0] : null,
      number: num ? num[1].replace(/\s+/g, ' ') : null,
    });
  }
  return { legs: legs.slice(0, 8), source: 'Read by simple rules on this server. Check each part.', guessed: true };
}

async function grokRead({ text, image }) {
  const base = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
  const ask = 'Read this travel booking. Reply with JSON only: {"legs":[{"mode":"flight|train|ferry|bus|stay","from":"","to":"","name":"","date":"YYYY-MM-DD or as written","time":"HH:MM","number":""}]}. Use null for anything not shown. Do not invent.';
  const content = image
    ? [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }]
    : ask + '\n\n' + String(text).slice(0, 6000);
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.XAI_API_KEY },
    body: JSON.stringify({ model: process.env.VISION_MODEL || 'grok-4.7', messages: [{ role: 'user', content }] }),
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Grok HTTP ' + r.status);
  const out = (j.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/);
  const legs = out ? (JSON.parse(out[0]).legs || []) : [];
  return { legs: legs.slice(0, 8).map(l => ({ mode: l.mode, from: l.from || null, to: l.to || null, name: l.name || null, date: l.date || null, time: l.time || null, number: l.number || null })), source: 'Read by Grok. Check each part.', guessed: true };
}

async function readTrip({ text, image }) {
  if (present('XAI_API_KEY')) {
    try { return await grokRead({ text, image }); } catch (e) { if (image) return { legs: [], error: 'Couldn’t read the photo (' + e.message + '). Type it instead.' }; }
  }
  if (image) return { legs: [], error: 'Reading photos needs XAI_API_KEY. Type the trip or paste the email instead.' };
  return guess(text);
}

module.exports = { geocode, trainsBetween, stays, flightStatus, readTrip, guess };
