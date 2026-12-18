// Saves a real disrupted train, right now, as the labelled stage fallback (fixtures/replay.json).
// The app plays it back only as "Replay of real data, captured <time>". Run it on the day,
// close to the demo: node tools/capture-replay.js
const fs = require('fs');
const path = require('path');
const watch = require('../watch');
const trains = require('../trains');

(async () => {
  const c = await watch.findLateTrain();
  if (!c) { console.log('No long-distance train is 25+ min late or cancelled right now. Try again in a few minutes.'); process.exit(1); }
  const f = await watch.findTrain({ train: c.name, from: c.from, to: c.to, time: c.dep });
  if (f.error) { console.log(f.error); process.exit(1); }
  const state = await watch.journeyState({ legs: f.legs, plannedArr: null });
  const a = f.legs[0].fromLL, b = f.legs[f.legs.length - 1].toLL;
  const alternatives = await trains.findTrains(a.lat, a.lon, b.lat, b.lon, new Date().toISOString());
  const out = { capturedAt: new Date().toISOString(), source: 'Transitous (operator real-time feeds)', legs: f.legs, state, alternatives };
  fs.mkdirSync(path.join(__dirname, '..', 'fixtures'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'fixtures', 'replay.json'), JSON.stringify(out, null, 1));
  const faster = alternatives.filter(r => state.cancelled || state.missed || (state.arr && new Date(r.arrivalIso) < new Date(state.arr) - 5 * 60e3));
  console.log(`Saved: ${state.name} ${state.from} → ${state.to}, ${state.cancelled ? 'cancelled' : state.arrDelay + ' min late'} (${state.live ? 'live' : 'timetable'}). ${faster.length} other way(s) for the rescue.`);
})().catch(e => { console.log('Failed:', e.message); process.exit(1); });
