// The watcher: Lotse follows a traveller's train on live operator data and, when it goes
// wrong, starts the rescue on its own: it finds faster trains, works out what is owed, calls
// the traveller to ask, and on their yes switches the plan, tells their contact and drafts the
// claim. Then it keeps watching until arrival and re-checks the claim against the real arrival.
//
// Honesty rules, enforced here:
// - Every status says where it came from and when it was checked. No live data: "stale", never "live".
// - A replay of captured data says so in every event, with the capture time.
// - Nothing is bought or submitted. A message is "delivered" only when the call service says so.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { present } = require('./env');
const rules = require('./rules');
const lookups = require('./lookups');
const trains = require('./trains');
const events = require('./events');
const calls = require('./calls');
const phone = require('./phone');

const TX = 'https://api.transitous.org/api/v1';
const UA = { 'User-Agent': 'Lotse/0.3 (hackathon demo)' };
const SOURCE = 'Transitous (operator real-time feeds)';
const REPLAY_FILE = process.env.LOTSE_REPLAY_FILE || path.join(__dirname, 'fixtures', 'replay.json');
const THRESHOLD = Number(process.env.WATCH_THRESHOLD_MIN || 20); // minutes late before Lotse acts
const EVERY = Math.max(20, Number(process.env.WATCH_INTERVAL_SEC || 60)) * 1000;
const watches = new Map();

const newId = () => 's' + crypto.randomBytes(9).toString('hex');
const mins = (a, b) => Math.round((new Date(a) - new Date(b)) / 60000);
const hm = (iso, tz) => (iso ? trains.hm(iso, tz || 'Europe/Berlin') : '?');
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
const km = (a, b) => { const R = 6371, t = x => x * Math.PI / 180; const h = Math.sin(t(b.lat - a.lat) / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(t(b.lon - a.lon) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const euro = n => `€${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`;
const lateText = d => (d >= 60 ? `${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')} min` : `${d} minutes`);

async function get(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Transitous HTTP ' + r.status);
  return r.json();
}

// ---------- Live data ----------
// One train's live state between the traveller's two stops. Stops are matched by position,
// so "Köln Hbf" and "Köln Hauptbahnhof" are the same place.
async function trainState(leg) {
  const tj = await get(`${TX}/trip?tripId=${encodeURIComponent(leg.tripId)}`);
  const L = (tj.legs || [])[0];
  if (!L) throw new Error('Train not found in the live data');
  const stops = [L.from, ...(L.intermediateStops || []), L.to];
  const nearest = ll => stops.reduce((best, s, i) => { const d = km(ll, s); return d < best.d ? { d, i } : best; }, { d: Infinity, i: -1 });
  const a = leg.fromLL ? nearest(leg.fromLL) : { i: 0, d: 0 };
  const b = leg.toLL ? nearest(leg.toLL) : { i: stops.length - 1, d: 0 };
  const board = stops[a.i] || L.from, alight = stops[b.d < 3 ? b.i : stops.length - 1] || L.to;
  const dep = board.departure || board.arrival, sDep = board.scheduledDeparture || board.scheduledArrival;
  const arr = alight.arrival || alight.departure, sArr = alight.scheduledArrival || alight.scheduledDeparture;
  const alert = (L.alerts || []).concat(alight.alerts || []).map(x => x.headerText || x.descriptionText).find(Boolean) || null;
  return {
    tripId: leg.tripId, name: L.displayName || L.routeShortName || leg.name, operator: L.agencyName || '',
    from: board.name, to: alight.name, tz: alight.tz || 'Europe/Berlin',
    schedDep: sDep, dep, schedArr: sArr, arr,
    depDelay: dep && sDep ? mins(dep, sDep) : 0, arrDelay: arr && sArr ? mins(arr, sArr) : 0,
    cancelled: !!(L.cancelled || board.cancelled || alight.cancelled),
    live: !!L.realTime && alight.arrivalTimestampReason !== 'NO_RT_DATA',
    departed: dep ? new Date(dep) < Date.now() : false,
    next: stops.slice(a.i + 1, b.i).find(s => new Date(s.arrival || s.departure) > Date.now()) || null,
    alert: alert ? String(alert).slice(0, 200) : null,
    reaches: b.d < 3 && b.i > a.i,
  };
}

// Find the traveller's train: by its number at their station, or by route and time.
// "14:08" means today at 14:08 where the trains run.
function localTime(hhmm, tz = 'Europe/Berlin') {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const guess = new Date(`${day}T${String(hhmm).padStart(5, '0')}:00Z`);
  const off = new Date(guess.toLocaleString('en-US', { timeZone: tz })) - new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess - off).toISOString();
}

async function findTrain({ train, from, to, time }) {
  const [a, b] = await Promise.all([lookups.geocode(from), lookups.geocode(to)]);
  if (!a) return { error: `I couldn’t find the station “${from}”.` };
  if (!b) return { error: `I couldn’t find the station “${to}”.` };
  const when = time ? new Date(/^\d{1,2}:\d{2}$/.test(time) ? localTime(time) : time) : null;
  if (train) {
    const t = when && !isNaN(when) ? new Date(when - 30 * 60e3) : new Date(Date.now() - 90 * 60e3);
    const j = await get(`${TX}/stoptimes?stopId=${encodeURIComponent(a.id)}&n=200&time=${t.toISOString()}`);
    const want = norm(train), digits = (String(train).match(/\d+/) || [''])[0];
    const hits = (j.stopTimes || []).filter(x => {
      const names = [x.displayName, x.routeShortName, `${x.routeShortName}${x.tripShortName}`].map(norm);
      return names.includes(want) || (digits && x.tripShortName === digits && /rail|long|high|night/i.test(x.mode)) || names.some(n => n.endsWith(`(${digits})`));
    });
    // the same train can appear in two countries' feeds: prefer the one with live data that reaches the destination
    for (const x of hits.sort((p, q) => q.realTime - p.realTime)) {
      const leg = { tripId: x.tripId, name: x.displayName || x.routeShortName, fromLL: { lat: a.lat, lon: a.lon }, toLL: { lat: b.lat, lon: b.lon } };
      const s = await trainState(leg).catch(() => null);
      if (s?.reaches) return { legs: [leg], from: a, to: b, state: s };
    }
    return { error: `I couldn’t find ${train} leaving ${a.name}${when ? ' around then' : ' in the last hour or the next few'}. Check the number, or tell me the time.` };
  }
  const routes = await trains.findTrains(a.lat, a.lon, b.lat, b.lon, when && !isNaN(when) ? when.toISOString() : undefined);
  const pick = (when ? routes.find(r => Math.abs(mins(r.departureIso, when)) <= 10) : null) || routes[0];
  if (!pick) return { error: `No trains found from ${a.name} to ${b.name}.` };
  return { legs: pick.rides.map(r => ({ tripId: r.tripId, name: r.name, fromLL: r.fromLL, toLL: r.toLL })), from: a, to: b };
}

// The whole journey's state: every train, the final arrival, and connections that no longer work.
async function journeyState(w) {
  const parts = [];
  for (const leg of w.legs) parts.push(await trainState(leg));
  const last = parts[parts.length - 1];
  let missed = null;
  for (let i = 0; i + 1 < parts.length; i++) if (parts[i].arr && parts[i + 1].dep && mins(parts[i + 1].dep, parts[i].arr) < 2) missed = { at: parts[i].to, train: parts[i + 1].name };
  const arrDelay = w.plannedArr && last.arr ? mins(last.arr, w.plannedArr) : last.arrDelay;
  return {
    checkedAt: new Date().toISOString(), parts, name: parts.map(p => p.name).join(' + '),
    from: parts[0].from, to: last.to, tz: last.tz, dep: parts[0].dep, schedDep: parts[0].schedDep, arr: last.arr, schedArr: w.plannedArr || last.schedArr,
    arrDelay, cancelled: parts.some(p => p.cancelled), missed, live: parts.every(p => p.live), departed: parts[0].departed,
    arrived: last.arr ? new Date(last.arr) < Date.now() - 2 * 60e3 : false, alert: parts.map(p => p.alert).find(Boolean) || null,
  };
}

// ---------- Watch life cycle ----------
function pub(w) {
  const { timer, answerTimer, call, replayData, legs, ...rest } = w;
  return { ...rest, legs: legs.map(l => ({ name: l.name, tripId: l.tripId })) };
}
function emit(w, type, data) { return events.emit(w.id, type, { replay: w.replay ? w.capturedAt : null, ...data }); }
function step(w, label, detail, source, live) { w.log.push({ at: new Date().toISOString(), label, detail: detail || '' }); return emit(w, 'step', { label, detail: detail || '', source: source || '', live: !!live }); }
function srcLabel(w, s) { return w.replay ? `Replay of real data, captured ${new Date(w.capturedAt).toLocaleString('en-GB', { timeZone: 'Europe/Vienna', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : s.live ? `${SOURCE}, live, checked ${hm(s.checkedAt, 'Europe/Vienna')}` : `${SOURCE}, timetable only: no live data for this train`; }

async function start({ train, from, to, time, contact, priceEur, name, demo }) {
  if (!from || !to) return { error: 'I need the station you leave from and where you’re going.' };
  if (isReplayTrain(train, from, to)) return startReplay({ contact, priceEur }); // the demo ticket: its real data, replayed and labelled
  const found = await findTrain({ train, from, to, time }).catch(e => ({ error: 'Live train data unavailable: ' + e.message }));
  if (found.error) return found;
  const w = {
    id: newId(), created: new Date().toISOString(), replay: false, capturedAt: null,
    label: train ? String(train).toUpperCase().replace(/\s+/g, ' ') : null, from: found.from.name, to: found.to.name,
    legs: found.legs, original: null, plannedArr: null, phase: 'watching', checks: 0, last: null,
    contact: contact?.name ? { name: String(contact.name).slice(0, 40), phone: contact.phone || null } : null,
    priceEur: Number(priceEur) > 0 ? Number(priceEur) : null, traveller: name || null,
    rescue: null, message: null, claim: null, outcome: null, log: [],
  };
  watches.set(w.id, w);
  if (demo) { w.demo = demo; step(w, 'Demo: a real disrupted train', demo); }
  const s = await journeyState(w).catch(e => null);
  if (!s) { watches.delete(w.id); return { error: 'I found the train but couldn’t read its live state. Try again in a minute.' }; }
  w.plannedArr = s.schedArr; w.label = w.label || s.name; w.original = { name: s.name, schedArr: s.schedArr, schedDep: s.schedDep, to: s.to, from: s.from, tz: s.tz };
  step(w, `Watching ${s.name}`, `${s.from} ${hm(s.schedDep, s.tz)} → ${s.to} ${hm(s.schedArr, s.tz)}. I check every ${EVERY / 60000} min and act if it’s ${THRESHOLD}+ min late, cancelled or a connection breaks.`, srcLabel(w, { ...s }), s.live);
  await check(w, s);
  w.timer = setInterval(() => check(w).catch(e => emit(w, 'watch', { phase: w.phase, stale: true, error: e.message, checkedAt: new Date().toISOString() })), EVERY);
  w.timer.unref?.();
  return { id: w.id, watch: pub(w) };
}

// A real train that is late or cancelled right now, for the stage. Labelled as such.
// Only a train that is still late at its destination starts the call: a train late at one
// station can catch up on the way, and then there is no rescue to show.
async function startDemo({ contact, priceEur } = {}) {
  const candidates = await findLateTrains().catch(() => []);
  for (const found of candidates.slice(0, 3)) {
    const demo = `${found.name} from ${found.from} is really ${found.cancelled ? 'cancelled' : `${found.delay} min late`} right now. I picked it so you can watch a rescue on live data.`;
    const r = await start({ train: found.name, from: found.from, to: found.to, time: found.dep, contact, priceEur, demo });
    if (r.error) continue;
    const w = watches.get(r.id);
    if (w && w.phase !== 'watching') return r; // the rescue started: Lotse is calling
    if (w) { clearInterval(w.timer); watches.delete(w.id); } // caught up on the way: try the next one
  }
  return startReplay({ contact, priceEur });
}

// Looks across big stations for a long-distance train that is 20+ minutes late or cancelled.
async function findLateTrain() { return (await findLateTrains())[0] || null; }

// Candidates, best first: cancelled, or late with a faster train, then the rest.
async function findLateTrains() {
  const found = [];
  const stations = ['Köln Hbf', 'Frankfurt (Main) Hauptbahnhof', 'Hamburg Hbf', 'Hannover Hbf', 'Berlin Hauptbahnhof', 'München Hbf', 'Mannheim Hbf', 'Nürnberg Hbf', 'Amsterdam Centraal', 'Utrecht Centraal'];
  for (const q of stations) {
    const a = await lookups.geocode(q).catch(() => null);
    if (!a?.id) continue;
    const j = await get(`${TX}/stoptimes?stopId=${encodeURIComponent(a.id)}&n=120&time=${new Date(Date.now() + 5 * 60e3).toISOString()}`).catch(() => null);
    for (const x of j?.stopTimes || []) {
      if (!x.realTime || !/HIGHSPEED|LONG_DISTANCE/.test(x.mode) || !x.tripTo?.name) continue;
      const delay = mins(x.place.departure || x.place.arrival, x.place.scheduledDeparture || x.place.scheduledArrival);
      const cancelled = !!(x.place.cancelled || x.tripCancelled);
      if ((delay >= THRESHOLD + 5 && delay < 240) || cancelled) {
        if (km(a, x.tripTo) < 80) continue; // a trip worth rescuing
        found.push({ name: x.displayName || x.routeShortName, from: a.name, to: x.tripTo.name, dep: x.place.scheduledDeparture, delay, cancelled, fromLL: a, toLL: x.tripTo });
      }
    }
    if (found.length >= 6) break;
  }
  // best for the stage: one where a faster train really exists
  const scored = await Promise.all(found.slice(0, 6).map(async c => {
    const late = new Date(new Date(c.dep).getTime() + (c.delay || 0) * 60e3);
    const alts = await trains.findTrains(c.fromLL.lat, c.fromLL.lon, c.toLL.lat, c.toLL.lon, new Date().toISOString()).catch(() => []);
    return { c, faster: c.cancelled || alts.some(r => r.name !== c.name && new Date(r.departureIso) < late && r.transfers <= 2) };
  }));
  return [...scored.filter(x => x.faster), ...scored.filter(x => !x.faster)].map(x => x.c);
}

// The saved train's real state, for saying what happened before the replay plays it.
function replayState() { try { return JSON.parse(fs.readFileSync(REPLAY_FILE, 'utf8')).state; } catch { return null; } }

// The demo ticket is the saved train (fixtures/replay.json): same train number, same two cities.
function isReplayTrain(train, from, to) {
  if (!train || !fs.existsSync(REPLAY_FILE)) return false;
  const s = JSON.parse(fs.readFileSync(REPLAY_FILE, 'utf8')).state;
  const norm = x => String(x || '').toLowerCase().replace(/\s+/g, '');
  const city = x => String(x || '').toLowerCase().split(/[\s(,]/)[0].replace('cologne', 'köln');
  return norm(train) === norm(s.name) && city(from) === city(s.from) && city(to) === city(s.to);
}

// The labelled fallback: real data captured earlier, replayed through the same rescue.
async function startReplay({ contact, priceEur } = {}) {
  if (!fs.existsSync(REPLAY_FILE)) return { error: 'No live disrupted train right now and no replay saved. Run: node tools/capture-replay.js' };
  const R = JSON.parse(fs.readFileSync(REPLAY_FILE, 'utf8'));
  const s = R.state;
  const w = {
    id: newId(), created: new Date().toISOString(), replay: true, capturedAt: R.capturedAt,
    label: s.name, from: s.from, to: s.to, legs: R.legs, original: { name: s.name, schedArr: s.schedArr, schedDep: s.schedDep, to: s.to, from: s.from, tz: s.tz },
    plannedArr: s.schedArr, phase: 'watching', checks: 0, last: null,
    contact: contact?.name ? { name: String(contact.name).slice(0, 40), phone: contact.phone || null } : null,
    priceEur: Number(priceEur) > 0 ? Number(priceEur) : null, rescue: null, message: null, claim: null, outcome: null, log: [], replayData: R,
  };
  watches.set(w.id, w);
  step(w, `Watching ${s.name}`, `${s.from} ${hm(s.schedDep, s.tz)} → ${s.to} ${hm(s.schedArr, s.tz)}`, srcLabel(w, s));
  setTimeout(() => check(w, { ...s, checkedAt: R.capturedAt }).catch(() => {}), 2500);
  return { id: w.id, watch: pub(w) };
}

async function check(w, given) {
  if (['stopped', 'arrived'].includes(w.phase)) return;
  const s = given || await journeyState(w);
  w.checks++; w.last = s;
  emit(w, 'watch', { phase: w.phase, state: s, source: srcLabel(w, s), live: !w.replay && s.live });
  if (s.arrived && ['switched', 'kept', 'watching', 'no_answer'].includes(w.phase)) return arrived(w, s);
  const bad = s.cancelled || s.missed || s.arrDelay >= THRESHOLD;
  if (bad && ['watching'].includes(w.phase)) return rescue(w, s);
  if (s.cancelled && w.phase === 'kept' && !w.rescue?.cancelled) return rescue(w, s); // it got worse
}

// ---------- The rescue ----------
async function rescue(w, s) {
  w.phase = 'rescuing';
  const what = s.cancelled ? `${s.name} is cancelled` : s.missed ? `You’ll miss your change at ${s.missed.at}` : `${s.name} is now expected ${lateText(s.arrDelay)} late at ${s.to}`;
  step(w, what, `${s.alert ? s.alert + ' · ' : ''}${s.cancelled ? `Was due at ${s.to} at ${hm(s.schedArr, s.tz)}` : `Expected at ${hm(s.arr, s.tz)} instead of ${hm(s.schedArr, s.tz)}`}. Train ${s.parts.map(p => p.tripId).join(', ')}.`, srcLabel(w, s), !w.replay && s.live);

  // where to search from: the station if still there, otherwise the next stop on the train
  let alts = [];
  if (w.replay) alts = w.replayData.alternatives || [];
  else {
    const p0 = s.parts[0];
    const fromLL = !p0.departed ? w.legs[0].fromLL : p0.next ? { lat: p0.next.lat, lon: p0.next.lon } : null;
    const after = !p0.departed ? new Date().toISOString() : p0.next ? (p0.next.arrival || p0.next.departure) : null;
    const toLL = w.legs[w.legs.length - 1].toLL;
    if (fromLL && toLL) {
      step(w, 'Looking for faster trains', !p0.departed ? `From ${s.from}, leaving from now` : `From ${p0.next.name}, your train’s next stop`, SOURCE, true);
      alts = await trains.findTrains(fromLL.lat, fromLL.lon, toLL.lat, toLL.lon, after).catch(e => { step(w, 'Train search failed', e.message); return []; });
    }
  }
  const mine = new Set(w.legs.map(l => l.tripId));
  const better = alts
    .filter(r => !r.rides?.some(x => mine.has(x.tripId)))
    .filter(r => s.cancelled || s.missed || !s.arr || new Date(r.arrivalIso) < new Date(s.arr) - 5 * 60e3)
    .sort((a, b) => new Date(a.arrivalIso) - new Date(b.arrivalIso) || a.transfers - b.transfers);
  const best = better[0] || null;
  const saved = best && s.arr && !s.cancelled ? mins(s.arr, best.arrivalIso) : null;
  if (best) step(w, `Found ${s.cancelled || s.missed ? 'another' : 'a faster'} way: ${best.departure} ${best.name}`, `Arrives ${best.arrival}${saved ? `, ${saved} min sooner` : ''}, ${best.transfers ? `${best.transfers} change${best.transfers > 1 ? 's' : ''}` : 'direct'}. ${better.length - 1} other option${better.length === 2 ? '' : 's'} ranked by arrival.`, best.source === 'live' ? `${SOURCE}, live` : 'Timetable', best.source === 'live');
  else step(w, s.cancelled ? 'No other train found yet' : 'Staying on is still the fastest way', s.cancelled ? 'I’ll keep looking.' : `I checked ${alts.length} options; none arrives sooner.`);

  // what it means for money, worked out in code
  const keepDelay = s.cancelled ? null : s.arrDelay;
  const switchDelay = best ? mins(best.arrivalIso, w.plannedArr) : null;
  const valid = ticketRule(s, keepDelay);
  const comp = d => (d == null ? null : rules.railCompensation({ delayMin: d, ...railFacts(w, s) }));
  w.rescue = { at: new Date().toISOString(), cancelled: s.cancelled, missed: s.missed, state: s, best, options: better.slice(0, 4), saved, keepDelay, switchDelay, valid, keep: comp(keepDelay), switch: comp(switchDelay) };
  const k = w.rescue.keep, sw = w.rescue.switch;
  step(w, 'Worked out what you’re owed', [k && `Stay on: ${k.needsPrice ? 'need the fare' : euro(k.owedEur)} (${k.rule})`, sw && `Switch: ${sw.needsPrice ? 'need the fare' : euro(sw.owedEur)}, counted at your destination`].filter(Boolean).join(' · '), 'Rail rights 2021/782, worked out in code');
  step(w, 'Checked your ticket', valid);

  // ask the traveller
  w.phase = 'calling';
  const lines = script(w, s);
  w.rescue.lines = lines;
  const viaPhone = phone.mode() === 'mazed' && present('TRAVELLER_PHONE');
  const live = !viaPhone && phone.mode() !== 'simulated'; // Percept-1 talks in the app
  const phoneGap = phone.missing().concat(present('TRAVELLER_PHONE') ? [] : ['TRAVELLER_PHONE']).join(', ');
  step(w, viaPhone ? 'Calling your phone' : 'Calling you in the app',
    viaPhone ? 'Mazed Percept-1 speaks, through LiveKit. You can also answer here.'
      : live ? `Answer and Mazed Percept-1 talks with you live, through LiveKit. Your phone rings once these are set: ${phoneGap}.`
        : `Answer on this screen. Your phone rings once these are set: ${phoneGap}.`);
  w.liveRoom = live ? `lotse-${w.id}-${Date.now().toString(36)}` : null;
  emit(w, 'incoming', { lines, question: lines[lines.length - 1], options: best ? ['Yes, switch', 'No, keep my train'] : ['OK'], phone: viaPhone, live });
  if (viaPhone || live) ringTraveller(w, s, lines, live);
  clearTimeout(w.answerTimer);
  w.answerTimer = setTimeout(() => { if (w.phase === 'calling') { w.phase = 'no_answer'; step(w, 'No answer, so I changed nothing', 'I’m still watching your train.'); emit(w, 'done', { phase: w.phase }); } }, 10 * 60e3);
  w.answerTimer.unref?.();
}

// The real call: LiveKit rings TRAVELLER_PHONE and Percept-1 talks it through. The decision it
// reports is the same "yes"/"no" as a tap in the app.
function ringTraveller(w, s, lines, live) {
  const SRC = 'Mazed Percept-1 via LiveKit';
  w.call = phone.call({
    id: w.id, kind: 'traveller', to: process.env.TRAVELLER_PHONE, who: w.traveller || 'Traveller',
    ...(live ? { via: 'app', room: w.liveRoom, peer: 'traveller' } : {}),
    instructions: travellerInstructions(w, lines, live),
    onAsk: async q => {
      const a = await questionReply(w, String(q || '').slice(0, 500));
      step(w, 'Grok answered on the call', `“${String(q).slice(0, 120)}”`, 'Grok, with this trip’s data', true);
      return a;
    },
    keyterms: [s.name, w.rescue.best?.name, s.to, s.from, w.contact?.name, 'Lotse'].filter(Boolean),
    onEvent: e => {
      if (e.event === 'dialing') step(w, 'Your phone is ringing', 'Pick up: Lotse will explain and ask.', SRC, true);
      else if (e.event === 'answered') { step(w, live ? 'You answered in the app' : 'You picked up', 'Percept-1 is talking with you. Nothing is recorded.', SRC, true); emit(w, 'phonecall', { status: 'answered', live }); }
      else if (e.event === 'said') emit(w, 'voice', { speaker: e.speaker, text: e.text, phone: true });
      else if (e.event === 'decision') answer(w.id, e.choice === 'switch' ? 'yes' : 'no', { quiet: true, via: 'phone' });
      else if (e.event === 'failed') { step(w, live ? 'Live voice didn’t start' : 'Couldn’t ring your phone', `${e.error} You can still answer in the app.`, SRC); emit(w, 'phonecall', { status: 'failed', error: e.error, live }); }
      else if (e.event === 'ended') { w.liveRoom = null; emit(w, 'phonecall', { status: 'ended', live }); if (w.phase === 'calling') step(w, 'Call ended without a decision', 'Nothing changed. You can still answer in the app.'); }
    },
  });
}

function facts(w) {
  const r = w.rescue, s = r.state;
  return { train: s.name, from: s.from, to: s.to, planned_arrival: hm(s.schedArr, s.tz), late_min: r.keepDelay, cancelled: r.cancelled, expected_arrival: s.cancelled ? null : hm(s.arr, s.tz), data: w.replay ? 'a replay of real data captured earlier' : s.live ? `live operator data, checked ${hm(s.checkedAt, 'Europe/Vienna')}` : 'timetable only', faster_train: r.best && { name: r.best.name, from: r.best.from, departs: r.best.departure, arrives: r.best.arrival, changes: r.best.transfers, minutes_sooner: r.saved }, owed_if_stay: r.keep && (r.keep.needsPrice ? 'need the fare to say' : r.keep.owedEur ? euro(r.keep.owedEur) : 'nothing (under 60 minutes late)'), owed_if_switch: r.switch && (r.switch.needsPrice ? 'need the fare to say' : r.switch.owedEur ? euro(r.switch.owedEur) : 'nothing (under 60 minutes late at the destination)'), ticket: r.valid, contact_to_tell: w.contact?.name || null };
}

function travellerInstructions(w, lines, live) {
  const b = w.rescue.best;
  return [
    `You are Lotse, an AI travel assistant, on a ${live ? 'voice call in the Lotse app' : 'phone call'} with the traveller you work for. Keep every reply short and natural: this is a voice call. English only. Your voice is soft, warm and unhurried, like a calm friend: someone whose trip just went wrong should feel looked after.`,
    `Open with this, in a calm friendly voice, then stop and listen: "${lines.join(' ')}"`,
    'Facts you may use. Never invent trains, times or money. Never say anything was booked, bought, paid or submitted:',
    JSON.stringify(facts(w)),
    b ? `- If they agree to switch (yes, sure, do it, go ahead): call switch_train, then say in one sentence that their plan now uses the ${b.departure} ${b.name}${w.contact?.name ? ` and that you're telling ${w.contact.name}` : ''}.`
      : '- There is no faster train. When they acknowledge, call keep_train.',
    '- If they want to stay on their train: call keep_train.',
    '- If they ask ANY question (money, trains, times, tickets, what happens next): call ask_lotse with their question, then say its answer naturally in one or two sentences. Never answer a question yourself, never add facts to the answer.',
    '- While ask_lotse runs, you may say "One moment, let me check."',
  ].join('\n');
}

function ticketRule(s, delay) {
  const db = /DB |Deutsche Bahn|DB Fernverkehr|DB Regio/i.test(s.parts.map(p => p.operator).join(' '));
  if (s.cancelled || (delay != null && delay >= 60)) return 'Expected 60+ minutes late or cancelled: EU rail rules (2021/782, Art. 18) let you take another route to your destination. Keep your ticket and show the delay if asked.';
  if (db && delay >= 20) return 'Deutsche Bahn lifts the train binding when you’re expected 20+ minutes late at your destination, so your ticket should be valid on another train. Show the delay if asked.';
  return 'Under 60 minutes late, a fixed-train ticket may not be valid on another train. I didn’t buy anything: check with staff before you switch.';
}

function script(w, s) {
  const r = w.rescue, b = r.best, who = w.contact?.name;
  const L = ['Hi, it’s Lotse, your AI travel assistant. This call isn’t recorded.'];
  L.push(s.cancelled ? `Your ${s.name} to ${s.to} has been cancelled.` : s.missed ? `Your ${s.parts[0].name} is late, so you’ll miss your change at ${s.missed.at}.` : `Your ${s.name} to ${s.to} is now expected ${lateText(s.arrDelay)} late, at ${hm(s.arr, s.tz)}.`);
  L.push(w.replay ? 'This is a replay of real data captured earlier.' : s.live ? `That’s live data from the operator, checked at ${hm(s.checkedAt, 'Europe/Vienna')}.` : 'That comes from the timetable, not live data.');
  if (b) {
    L.push(`The ${b.departure} ${b.name} from ${b.from} gets you there at ${b.arrival}${r.saved ? `, ${r.saved} minutes sooner` : ''}${b.transfers ? `, with ${b.transfers} change${b.transfers > 1 ? 's' : ''}` : ''}.`);
    L.push(`Shall I switch your plan${who ? ` and tell ${who}` : ''}?`);
  } else {
    L.push(s.cancelled ? 'I haven’t found another train yet. I’m still looking.' : 'Staying on is still your fastest way.');
    L.push(r.keep?.owedEur ? `If it stays this late, you’re owed about ${euro(r.keep.owedEur)}. I’ll draft the claim.` : 'I’ll check your real arrival time and draft a claim if you’re owed anything.');
  }
  return L;
}

// What the traveller said, on the phone or in the app.
async function answer(id, text, opt = {}) {
  const w = watches.get(id);
  if (!w) return { error: 'Not watching that trip any more.' };
  const t = String(text || '').trim().slice(0, 500);
  if (!t) return { error: 'Say yes or no.' };
  if (!opt.quiet) emit(w, 'voice', { speaker: 'You', text: t });
  if (!opt.via && w.call && w.phase === 'calling') { const c = w.call; setTimeout(() => c.hangUp?.(), 4000).unref?.(); } // tapped instead of saying it
  if (opt.via === 'phone' && w.phase === 'calling') step(w, t === 'yes' ? 'You said yes on the phone' : 'You chose to stay on, on the phone', 'Percept-1 heard it and told me.', 'Mazed Percept-1', true);
  if (w.phase !== 'calling') return { ok: true, phase: w.phase };
  const yes = /^(yes|yeah|yep|ja|ok(ay)?|sure|please|do it|go ahead|switch|yes,? switch|sounds good|perfect)\b/i.test(t) || /\b(switch( it)?|do it|go ahead|book it|change it)\b/i.test(t);
  const no = /^(no|nope|nein|don'?t|keep|stay)\b/i.test(t) || /\b(keep my train|stay on|don'?t switch|no thanks)\b/i.test(t);
  if (!w.rescue.best && (yes || no || /^ok/i.test(t))) { w.phase = 'kept'; clearTimeout(w.answerTimer); return finishKeep(w); }
  if (yes && !no) { clearTimeout(w.answerTimer); return act(w); }
  if (no) { w.phase = 'kept'; clearTimeout(w.answerTimer); return finishKeep(w); }
  const reply = await questionReply(w, t);
  emit(w, 'voice', { speaker: 'Lotse', text: reply });
  return { ok: true, reply };
}

async function questionReply(w, t) {
  const r = w.rescue, s = r.state;
  const F = facts(w);
  if (present('XAI_API_KEY')) {
    try {
      const base = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
      const res = await fetch(base + '/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.XAI_API_KEY },
        body: JSON.stringify({ model: process.env.MODEL || 'grok-4.20-0309-non-reasoning', messages: [
          { role: 'system', content: 'You are Lotse, an AI travel assistant, on a short voice call with the traveller about a disrupted train. Answer their question in one or two short spoken sentences using ONLY these facts. Never promise money or claim anything was booked or sent. End by asking whether to switch, if a better train exists. Facts: ' + JSON.stringify(F) },
          { role: 'user', content: t }] }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await res.json();
      const out = j.choices?.[0]?.message?.content?.trim();
      if (out) return out.slice(0, 400);
    } catch {}
  }
  const ask = r.best ? ` Shall I switch${w.contact?.name ? ` and tell ${w.contact.name}` : ''}?` : '';
  if (/compens|money|refund|owed|claim|pay|euro/i.test(t)) {
    const k = r.keep, sw = r.switch;
    const say = d => (d == null ? '' : d.needsPrice ? 'I need your fare to say how much' : d.owedEur ? `about ${euro(d.owedEur)}` : 'nothing, because it’s under an hour');
    const stay = r.cancelled ? 'Your train is cancelled, so you can take another train to your destination or get your money back.' : `If you stay on, ${say(k)}.`;
    const go = !sw ? '' : r.switchDelay <= 0 ? ' If you switch, you’d still arrive on time, so there’s no compensation, but you get there.' : ` If you switch, you’d arrive ${r.switchDelay} minutes after your planned time, so ${say(sw)}.`;
    return `${stay}${go} I’ll check your real arrival and draft the claim.${ask}`;
  }
  if (/ticket|valid|allowed|pay again|buy/i.test(t)) return r.valid + ask;
  if (/when|arriv|time/i.test(t)) return `Your train is expected at ${hm(s.arr, s.tz)}.${r.best ? ` The ${r.best.name} gets you there at ${r.best.arrival}.` : ''}${ask}`;
  return `Sorry, I didn’t get that.${ask || ' Say OK and I’ll keep watching.'}`;
}

async function act(w) {
  const r = w.rescue, b = r.best, s = r.state;
  w.phase = 'switched';
  emit(w, 'voice', { speaker: 'Lotse', text: `Done. You’re on the ${b.departure} ${b.name}.${w.contact?.name ? ` I’m telling ${w.contact.name} now.` : ''} I’ll keep watching until you arrive.` });
  step(w, 'You said yes', 'Your answer on the call. Nothing happens without it.');
  const before = { name: s.name, from: s.from, to: s.to, dep: hm(s.schedDep, s.tz), arr: s.cancelled ? 'cancelled' : hm(s.arr || s.schedArr, s.tz), late: r.keepDelay, cancelled: s.cancelled };
  const after = { name: b.name, from: b.from, to: b.to, dep: b.departure, arr: b.arrival, transfers: b.transfers, source: b.source };
  w.legs = b.rides.map(x => ({ tripId: x.tripId, name: x.name, fromLL: x.fromLL, toLL: x.toLL }));
  w.itinerary = { before, after, saved: r.saved };
  emit(w, 'itinerary', w.itinerary);
  step(w, `Updated your plan: ${b.departure} ${b.name}`, `Was ${before.name}, ${before.cancelled ? 'cancelled' : `arriving ${before.arr}${before.late ? ` (${before.late} min late)` : ''}`}. Now arriving ${after.arr}${r.saved ? `, ${r.saved} min sooner` : ''}. I didn’t buy a ticket: ${r.valid}`);
  await notify(w, `${w.traveller || 'The traveller'}’s ${before.name} ${s.cancelled ? 'was cancelled' : `is running ${lateText(r.keepDelay)} late`}. They’ve switched to the ${b.departure} ${b.name} and now arrive at ${b.to} at ${b.arrival}.`);
  draftClaim(w, r.switchDelay, 'estimate');
  w.outcome = { savedMin: r.saved, newArrival: b.arrival, message: w.message?.status || 'none', claim: w.claim?.status || 'none' };
  emit(w, 'done', { phase: w.phase, outcome: w.outcome, cards: cards(w) });
  return { ok: true, phase: w.phase };
}

async function finishKeep(w) {
  const r = w.rescue, s = r.state;
  emit(w, 'voice', { speaker: 'Lotse', text: `OK, you stay on the ${s.name}.${w.contact?.name && r.keepDelay ? ` I’ll tell ${w.contact.name} you’re late.` : ''} I’ll keep watching.` });
  step(w, r.best ? 'You chose to stay on' : 'Staying on', 'Nothing changed in your plan.');
  if (w.contact?.name && (r.keepDelay || s.cancelled)) await notify(w, `${w.traveller || 'The traveller'}’s ${s.name} ${s.cancelled ? 'was cancelled' : `is running ${lateText(r.keepDelay)} late; new arrival ${hm(s.arr, s.tz)} at ${s.to}`}.`);
  if (r.keepDelay >= 60 || s.cancelled) draftClaim(w, r.keepDelay, 'estimate');
  w.outcome = { savedMin: 0, newArrival: hm(s.arr, s.tz), message: w.message?.status || 'none', claim: w.claim?.status || 'none' };
  emit(w, 'done', { phase: w.phase, outcome: w.outcome, cards: cards(w) });
  return { ok: true, phase: w.phase };
}

async function notify(w, message) {
  if (!w.contact?.name) { w.message = { status: 'none', note: 'No contact saved.' }; step(w, 'Nobody to tell', 'Add a contact in the app to have them told.'); return; }
  const res = await calls.place({
    sessionId: w.id, contact: w.contact.name, message,
    onDelivered: () => { if (w.message) { w.message.status = 'delivered'; emit(w, 'message', w.message); step(w, `${w.contact.name} got the message`, 'They heard it on the phone; Percept-1 confirmed.', 'Mazed Percept-1', true); } },
    onFailed: err => { if (w.message && w.message.status === 'calling') { w.message.status = 'failed'; w.message.error = err; emit(w, 'message', w.message); step(w, `Couldn’t reach ${w.contact.name}`, err); } },
  });
  const status = res.status === 'simulated' ? 'simulated' : res.status === 'placed' ? 'calling' : 'failed';
  w.message = { to: w.contact.name, text: message, status, at: new Date().toISOString(), error: res.error || null };
  step(w, status === 'simulated' ? `Message to ${w.contact.name}: simulated, not sent` : status === 'calling' ? `Calling ${w.contact.name}` : `Couldn’t reach ${w.contact.name}`, status === 'simulated' ? 'No call service connected, so nobody was called. Shown so you can see what would be said.' : status === 'calling' ? 'Marked delivered only when the call service confirms.' : res.error, status === 'calling' ? 'Call service' : '');
  emit(w, 'message', w.message);
}

// What the rail rules may see about this trip: the fare, who runs it, which train types.
function railFacts(w, s) {
  const parts = s?.parts || [];
  return { priceEur: w.priceEur, operator: parts.map(p => rules.railOperator(p.operator)).find(Boolean) || '', trainTypes: rules.trainTypes(parts.length ? parts.map(p => p.name) : [s?.name]) };
}

function draftClaim(w, delay, basis) {
  const o = w.original;
  const comp = delay == null ? null : rules.railCompensation({ delayMin: delay, ...railFacts(w, w.last || w.rescue?.state) });
  const late = delay != null ? `${delay} minutes late` : 'cancelled';
  const ask = comp?.needsPrice ? '25% of the fare for 60–119 minutes late, 50% from 120 minutes' : comp?.owedEur ? `${euro(comp.owedEur)} (${delay >= 120 ? '50%' : '25%'} of my ${euro(w.priceEur)} fare)` : null;
  const text = `To the railway,\n\nI travelled on ${o.name} from ${o.from} to ${o.to}, planned to arrive at ${hm(o.schedArr, o.tz)} on ${new Date(o.schedArr).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. I reached my destination ${late}${w.itinerary ? `, on the ${w.itinerary.after.name} after my train was disrupted` : ''}.\n\n${ask ? `Under Regulation (EU) 2021/782, Art. 19, I ask for compensation of ${ask}.` : 'I ask you to confirm the delay at my destination for my records.'}\n\nMy ticket is attached. Please reply within 30 days.\n\nKind regards${w.traveller ? ',\n' + w.traveller : ''}`;
  w.claim = { status: basis === 'final' ? (comp?.owedEur || comp?.needsPrice ? 'draft, ready to send' : 'not needed') : 'draft, re-checked at arrival', delay, owedEur: comp?.owedEur ?? null, text, submitted: false };
  step(w, basis === 'final' ? 'Re-checked your claim against the real arrival' : 'Drafted your claim', `${late} at your destination${basis === 'final' ? ' (actual)' : ' (expected)'}: ${comp?.needsPrice ? 'need your fare for the amount' : comp?.owedEur ? `${euro(comp.owedEur)} owed` : 'under 60 minutes, so no compensation'}. Not sent: you send it.`, 'Rail rights 2021/782, worked out in code');
  emit(w, 'claim', w.claim);
}

function arrived(w, s) {
  w.phase = 'arrived'; clearInterval(w.timer);
  const delay = mins(s.arr, w.plannedArr);
  step(w, `Arrived at ${s.to}`, `At ${hm(s.arr, s.tz)}, ${delay > 0 ? `${delay} min after your original plan` : 'on time'}.`, srcLabel(w, s), s.live);
  if (w.claim || delay >= 60) draftClaim(w, delay, 'final');
  emit(w, 'done', { phase: w.phase, outcome: { ...(w.outcome || {}), actualDelay: delay }, cards: cards(w) });
}

// Cards for the conversation, in the app's existing card format.
function cards(w) {
  const out = [];
  if (w.itinerary) out.push({ type: 'plan', ...w.itinerary, message: w.message || null });
  else if (w.message) out.push({ type: 'plan', before: null, after: null, message: w.message });
  const r = w.rescue;
  if (r) {
    const items = [];
    if (r.keep) items.push({ label: 'If you stay on', value: r.keep.needsPrice ? 'need the fare' : euro(r.keep.owedEur || 0), rule: r.keep.rule });
    if (r.switch) items.push({ label: 'After switching', value: r.switch.needsPrice ? 'need the fare' : euro(r.switch.owedEur || 0), rule: `Counted at your destination against your original arrival time. ${r.switch.rule}` });
    items.push({ label: 'Your ticket', value: '', rule: r.valid });
    out.push({ type: 'owed', title: 'What the railway owes you', total: null, items, source: 'Regulation (EU) 2021/782' });
  }
  if (w.claim && (w.claim.owedEur || w.claim.delay >= 60 || w.claim.delay == null)) out.push({ type: 'claim', to: 'the railway', text: w.claim.text });
  return out;
}

function stop(id) { const w = watches.get(id); if (!w) return { error: 'Not watching.' }; clearInterval(w.timer); clearTimeout(w.answerTimer); w.phase = 'stopped'; step(w, 'Stopped watching', 'You asked me to.'); emit(w, 'done', { phase: 'stopped' }); return { ok: true }; }
const getWatch = id => { const w = watches.get(id); return w ? pub(w) : null; };
async function checkNow(id) { const w = watches.get(id); if (!w) return { error: 'Not watching.' }; if (w.replay) return { ok: true, watch: pub(w) }; await check(w); return { ok: true, watch: pub(w) }; }

// A call-service update for a watch: the traveller's words decide, the contact's call confirms delivery.
// The browser's ticket into the live call room (only while Lotse is calling).
async function liveJoin(id) {
  const w = watches.get(id);
  if (!w?.liveRoom || w.phase !== 'calling') return null;
  return phone.joinToken(w.liveRoom, 'traveller');
}

module.exports = { replayState, liveJoin, start, startDemo, startReplay, answer, stop, getWatch, checkNow, findLateTrain, findTrain, journeyState, THRESHOLD };
