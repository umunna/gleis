const UA = 'Lotse/0.1 (hackathon demo; contact: lotse-hackathon)';

function hm(iso, zone) {
  return new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: zone,
  });
}

async function findTrains(fromLat, fromLon, toLat, toLon, timeIso) {
  const url = new URL('https://api.transitous.org/api/v1/plan');
  url.searchParams.set('fromPlace', `${fromLat},${fromLon}`);
  url.searchParams.set('toPlace', `${toLat},${toLon}`);
  url.searchParams.set('numItineraries', '4');
  if (timeIso) url.searchParams.set('time', timeIso);
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Transitous HTTP ' + r.status);
  const j = await r.json();
  return (j.itineraries || []).map((it, i) => {
    const rides = (it.legs || []).filter(l => l.mode !== 'WALK');
    const first = rides[0];
    const last = rides[rides.length - 1];
    const live = rides.some(l => l.realTime);
    return {
      id: String.fromCharCode(65 + i),
      name: first ? (first.routeShortName || first.displayName || first.mode) : 'route',
      from: first ? first.from.name : '',
      to: last ? last.to.name : '',
      departure: first ? hm(first.from.departure, first.from.tz || 'Europe/Berlin') : null,
      arrival: last ? hm(last.to.arrival, last.to.tz || 'Europe/Amsterdam') : null,
      departureIso: first ? first.from.departure : it.startTime,
      arrivalIso: last ? last.to.arrival : it.endTime,
      transfers: it.transfers,
      durationMin: Math.round(it.duration / 60),
      source: live ? 'live' : 'timetable',
      rides: rides.map(l => ({ tripId: l.tripId, name: l.routeShortName || l.displayName || l.mode, from: l.from.name, to: l.to.name, fromLL: { lat: l.from.lat, lon: l.from.lon }, toLL: { lat: l.to.lat, lon: l.to.lon }, tz: l.to.tz || 'Europe/Berlin' })),
    };
  });
}

const FALLBACK = {
  id: 'A',
  name: 'ICE 144',
  from: 'Berlin Hbf',
  to: 'Amsterdam Centraal',
  departure: '11:09',
  arrival: '17:58',
  departureIso: '2026-12-18T10:09:00Z',
  arrivalIso: '2026-12-18T16:58:00Z',
  transfers: 0,
  durationMin: 409,
  source: 'timetable saved earlier today, live lookup failed',
};

module.exports = { findTrains, FALLBACK, hm };
