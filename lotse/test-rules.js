// Checks the money rules and the confirmation gate. Run: npm test
const assert = require('assert');
const r = require('./rules');
const rules = r;
const eq = (a, b, m) => assert.deepStrictEqual(a, b, m);
const tools = require('./tools');
const { trip } = require('./agent');

const air = o => r.airCompensation({ cancelled: true, noticeDays: 0, extraordinary: null, ...o });
assert.equal(air({ distanceKm: 577, rerouteArrivalDelayMin: 463 }).owedEur, 250);
assert.equal(air({ distanceKm: 577, rerouteArrivalDelayMin: 90 }).owedEur, 125);
assert.equal(air({ distanceKm: 2000, rerouteArrivalDelayMin: null }).owedEur, 400);
assert.equal(air({ distanceKm: 4000, rerouteArrivalDelayMin: null }).owedEur, 600);
assert.equal(air({ distanceKm: 577, noticeDays: 14 }).owedEur, 0);
assert.equal(air({ distanceKm: 577, extraordinary: true }).owedEur, 0);

const rail = (d, p) => r.railCompensation({ delayMin: d, priceEur: p }).owedEur;
assert.equal(rail(59, 60), 0);
assert.equal(rail(60, 60), 15);
assert.equal(rail(119, 60), 15);
assert.equal(rail(120, 60), 30);
assert.equal(rail(72, 12), 0); // €3 is under the €4 minimum
assert.equal(rail(90, ''), 0); // unknown fare: no guess

(async () => {
  const ctx = { trip, confirmCall: false };
  const call = await tools.run('call_contact', { contact: 'Sam', message: 'x', confirmed: true }, ctx);
  assert.equal(call.status, 'needs_confirmation'); // the model cannot confirm for the traveller
  const claim = await tools.run('prepare_claim', { amount_eur: 9999 }, ctx);
  assert.ok(claim.error); // no claim before the amount is priced in code
  
// Flight delays
eq(r.airCompensation({ cancelled: false, distanceKm: 577, arrivalDelayMin: 200 }).owedEur, 250, 'delay 3h20 short flight');
eq(r.airCompensation({ cancelled: false, distanceKm: 577, arrivalDelayMin: 150 }).owedEur, 0, 'delay 2h30 nothing');
eq(r.airCompensation({ cancelled: false, distanceKm: 4000, arrivalDelayMin: 200 }).owedEur, 300, 'long haul 3-4h half');

  // Ferry
  {
  const f = rules.ferryRights;
  const val = r => r.items.find(x => x.label === 'Compensation');
  eq(val(f({ cancelled: true, arrivalDelayMin: 500, crossingMin: 400, priceEur: 100, weather: true })).owedEur, 0, 'ferry weather pays 0');
  eq(val(f({ arrivalDelayMin: 130, crossingMin: 400, priceEur: 100 })).owedEur, 25, 'ferry 2h10 on 6h40 crossing 25%');
  eq(val(f({ arrivalDelayMin: 250, crossingMin: 400, priceEur: 100 })).owedEur, 50, 'ferry 4h10 on 6h40 crossing 50%');
  eq(val(f({ arrivalDelayMin: 70, crossingMin: 120, priceEur: 40 })).owedEur, 10, 'ferry 70 min on short crossing 25%');
  eq(val(f({ arrivalDelayMin: 100, crossingMin: 400, priceEur: 100 })).owedEur, 0, 'ferry under step pays 0');
  eq(f({ cancelled: true, weather: true, nightNeeded: true, crossingMin: 400 }).items.some(x => x.value === 'not owed'), true, 'ferry weather no hotel');
}
// Bus
{
  const b = rules.busRights;
  eq(b({ distanceKm: 200, cancelled: true }).items[0].value, 'do not apply', 'bus under 250 km');
  eq(b({ distanceKm: 300, departureDelayMin: 160, choiceOffered: false, priceEur: 40 }).owedEur, 20, 'bus no choice refund + 50%');
  eq(b({ distanceKm: 300, departureDelayMin: 100 }).owedEur, 0, 'bus 100 min nothing');
  eq(b({ distanceKm: 300, departureDelayMin: 160, tripOver3h: true, nightNeeded: true }).items.some(x => x.value === 'up to €80 a night'), true, 'bus hotel cap');
}
// Bag
eq(rules.bagDeadline({ kind: 'delayed', date: '2026-12-18' }).deadline, '2027-01-08', 'bag delay 21 days');
eq(rules.bagDeadline({ kind: 'damaged', date: '2026-12-18' }).deadline, '2026-12-25', 'bag damage 7 days');
console.log('All rule and gate checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
