// LIVE train data: real departures, delays, cancellations and alternative routes from the DB journey planner
// (it covers German and Austrian trains, including ÖBB Railjets). Needs "npm install" once (package: db-vendo-client).
// Every function throws on failure; tools.js then falls back to sample data so the demo never breaks.
let clientPromise = null;
function client() {
  if (!clientPromise) clientPromise = (async () => {
    const { createClient } = await import('db-vendo-client');
    const { profile } = await import('db-vendo-client/p/dbnav/index.js');
    return createClient(profile, process.env.USER_AGENT || 'delay-rescue-hackathon-vienna');
  })().catch(e => { clientPromise = null; throw e; });
  return clientPromise;
}

const stations = new Map();
async function station(name) {
  const key = String(name).toLowerCase().trim();
  if (stations.has(key)) return stations.get(key);
  const c = await client();
  const found = await c.locations(name, { results: 1, stops: true, addresses: false, poi: false });
  if (!found || !found.length) throw new Error('Station not found: ' + name);
  stations.set(key, found[0]);
  return found[0];
}

function todayAt(hhmm) {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  const d = new Date();
  if (!isNaN(h)) d.setHours(h, isNaN(m) ? 0 : m, 0, 0);
  return d;
}
const hm = iso => iso ? new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' }) : null;
const rides = j => j.legs.filter(l => !l.walking && l.line);
const point = s => {
  const loc = s && (s.location || s);
  return loc && loc.latitude != null ? { name: s.name, lat: loc.latitude, lon: loc.longitude } : null;
};

async function journeys(from, to, when, results) {
  const c = await client();
  const [a, b] = await Promise.all([station(from), station(to)]);
  const r = await c.journeys(a.id, b.id, { departure: when, results });
  return (r && r.journeys) || [];
}

function summarize(j) {
  const legs = rides(j);
  const first = legs[0], last = legs[legs.length - 1];
  const delay = last.arrivalDelay;
  return {
    name: legs.map(l => l.line.name).join(' + '),
    first_train: first.line.name,
    departure: hm(first.departure || first.plannedDeparture),
    planned_departure: hm(first.plannedDeparture),
    planned_departure_iso: first.plannedDeparture,
    arrival: hm(last.arrival || last.plannedArrival),
    planned_arrival: hm(last.plannedArrival),
    planned_arrival_iso: last.plannedArrival,
    arrival_iso: last.arrival || last.plannedArrival,
    changes: Math.max(0, legs.length - 1),
    change_stations: legs.slice(0, -1).map(l => l.destination && l.destination.name).filter(Boolean),
    arrival_delay_minutes: delay == null ? 0 : Math.round(delay / 60),
    has_realtime: delay != null,
    cancelled: legs.some(l => l.cancelled),
    points: [point(first.origin), ...legs.map(l => point(l.destination))].filter(Boolean),
    notes: [...new Set(legs.flatMap(l => (l.remarks || []).filter(r => r.type === 'warning' || r.type === 'status').map(r => r.summary || r.text)).filter(Boolean))].slice(0, 3)
  };
}

// The traveller's train: same train name if given, otherwise the closest planned departure.
async function checkTrain(from, to, departure, trainName) {
  const target = todayAt(departure);
  const list = await journeys(from, to, new Date(target.getTime() - 10 * 60000), 5);
  if (!list.length) throw new Error('No journeys found');
  const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  const named = trainName ? list.filter(j => norm(rides(j)[0].line.name) === norm(trainName)) : [];
  const pool = named.length ? named : list;
  const pick = pool.reduce((best, j) => {
    const d = Math.abs(new Date(rides(j)[0].plannedDeparture) - target);
    return !best || d < best.d ? { j, d } : best;
  }, null).j;
  const s = summarize(pick);
  let delay = s.arrival_delay_minutes;
  let reason = s.notes.join('; ') || (s.has_realtime ? 'Live data from the railway' : 'No live data for this train yet');
  if (s.cancelled) {
    // Cancelled: the real delay is how much later the next train gets there.
    const next = (await journeys(from, to, new Date(), 4)).map(summarize).filter(x => !x.cancelled)
      .sort((a, b) => new Date(a.arrival_iso) - new Date(b.arrival_iso))[0];
    delay = next ? Math.max(0, Math.round((new Date(next.arrival_iso) - new Date(s.planned_arrival_iso)) / 60000)) : null;
    reason = 'Train cancelled' + (s.notes.length ? ': ' + s.notes.join('; ') : '');
  }
  return {
    train: s.name, status: s.cancelled ? 'cancelled' : delay > 0 ? 'delayed' : 'on time',
    delay_minutes: delay, reason, planned_departure: s.planned_departure, expected_departure: s.departure,
    planned_arrival: s.planned_arrival, expected_arrival: s.arrival, changes: s.changes,
    has_realtime: s.has_realtime, points: s.points
  };
}

async function findRoutes(from, to, after) {
  const t = todayAt(after);
  const when = t < new Date() ? new Date() : t;
  const list = await journeys(from, to, when, 6);
  return list.map(summarize).filter(r => !r.cancelled).slice(0, 5).map((r, i) => ({
    id: String.fromCharCode(65 + i), name: r.name, departure: r.departure, arrival: r.arrival,
    changes: r.changes, change_stations: r.change_stations, live_delay_minutes: r.arrival_delay_minutes, points: r.points
  }));
}

// Live departure board: every real train leaving a station in the next hour, with delays.
async function departures(stationName) {
  const c = await client();
  const st = await station(stationName);
  const r = await c.departures(st.id, { when: new Date(), duration: 60, results: 40 });
  const list = Array.isArray(r) ? r : (r && r.departures) || [];
  const long = /^(RJX|RJ|ICE|IC|EC|EN|NJ|WB|D|RE|REX|IRE|FLX|TGV)\b/i;
  return {
    station: st.name, point: point(st),
    departures: list.filter(d => d.line && d.line.name).map(d => ({
      train: d.line.name,
      to: (d.destination && d.destination.name) || d.direction,
      planned: hm(d.plannedWhen), expected: hm(d.when || d.plannedWhen),
      delay_minutes: d.delay == null ? null : Math.round(d.delay / 60),
      cancelled: !!d.cancelled, platform: d.platform || d.plannedPlatform || null,
      long_distance: long.test(d.line.name)
    })).sort((a, b) => (b.long_distance - a.long_distance) || String(a.planned).localeCompare(String(b.planned))).slice(0, 25)
  };
}

module.exports = { checkTrain, findRoutes, departures };
