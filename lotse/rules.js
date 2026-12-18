// Passenger-rights maths. Plain code, never the model.

function airCompensation({ distanceKm, cancelled, noticeDays, rerouteArrivalDelayMin, extraordinary }) {
  if (!cancelled) {
    // Long delays pay like cancellations (Sturgeon, C-402/07): 3+ hours late at the destination.
    const late = Number(arguments[0].arrivalDelayMin);
    if (!(late >= 180)) {
      return { owedEur: 0, estimate: false, rule: isFinite(late) && late > 0 ? 'Under 3 hours late at your destination: no EU 261 compensation. Meals can still be owed after 2 hours.' : 'Tell me how late you arrive. EU 261 pays from 3 hours late.' };
    }
    let band = distanceKm <= 1500 ? 250 : distanceKm <= 3500 ? 400 : 600;
    let owed = band === 600 && late < 240 ? 300 : band;
    if (extraordinary === true) return { owedEur: 0, estimate: false, bandEur: band, rule: 'Airline proved extraordinary circumstances: no compensation. Care can still be owed.' };
    return { owedEur: owed, estimate: extraordinary !== false, bandEur: band, rule: `EU 261: ${extraordinary === false ? '' : 'estimated '}€${owed} for arriving ${Math.floor(late / 60)} h ${late % 60} min late${extraordinary === false ? '' : ', unless the airline proves extraordinary circumstances'}.`, source: 'Regulation (EC) 261/2004 and the Sturgeon ruling (C-402/07)' };
  }
  if (noticeDays != null && noticeDays >= 14) {
    return { owedEur: 0, estimate: false, rule: 'Told 14 or more days ahead: no cancellation compensation.' };
  }
  let band = 600;
  if (distanceKm <= 1500) band = 250;
  else if (distanceKm <= 3500) band = 400;
  let owed = band;
  if (rerouteArrivalDelayMin != null) {
    const window = band === 250 ? 120 : band === 400 ? 180 : 240;
    if (rerouteArrivalDelayMin < window) owed = Math.round(band / 2);
  }
  if (extraordinary === true) {
    return {
      owedEur: 0,
      estimate: false,
      rule: 'Airline proved extraordinary circumstances: no compensation. Care can still be owed.',
      bandEur: band,
    };
  }
  return {
    owedEur: owed,
    estimate: extraordinary !== false,
    rule: extraordinary === false
      ? `EU 261: €${owed} for this cancellation band.`
      : `EU 261: estimated €${owed} unless the airline proves extraordinary circumstances.`,
    bandEur: band,
    source: 'Regulation (EC) 261/2004, as it applies before 23 Oct 2027',
  };
}

function hotelDuty({ mode, nightNeeded }) {
  if (!nightNeeded) {
    return { hotelNeeded: false, rule: 'No night stay is needed on this plan. Meals and two calls can still be owed.' };
  }
  if (mode === 'air') {
    return { hotelNeeded: true, capEur: null, rule: 'Air: hotel and transport when a night is needed. No cap in the text. Ask the airline first, keep receipts.' };
  }
  if (mode === 'rail') {
    return { hotelNeeded: true, capEur: null, rule: 'Rail: hotel when a night is needed. Ask the railway first, keep receipts.' };
  }
  return { hotelNeeded: true, capEur: 80, rule: 'Ask the operator first, keep receipts.' };
}

// Rail: Regulation (EU) 2021/782, with Deutsche Bahn and ÖBB specifics. Merged from the
// teammate's rules engine (Project X, researched 2026-12-18). Code decides; no model computes money.
const RAIL = {
  eu: 'https://eur-lex.europa.eu/EN/legal-content/summary/eu-rail-passengers-rights.html',
  db: 'https://int.bahn.de/en/booking-information/passenger-rights/legal-regulations',
  oebb: 'https://www.oebb.at/de/reiseplanung-services/nach-ihrer-reise/fahrgastrechte/zugverspaetungen',
  oebbRegional: ['S', 'R', 'REX', 'CJX'], // not compensated on their own
  oebbLongDistance: 'RJ, RJX, IC, EC, ICE, D, NJ or EN',
  dbNotRail: ['U-BAHN', 'U', 'TRAM', 'STR', 'BUS', 'TAXI'],
  forceMajeure: ['weather', 'natural_disaster', 'trespass'], // a staff strike is not
  // DB season tickets: a flat amount per 60+ minute delay, paid once the total reaches €4
  season: { deutschlandticket: [1.5, 2.25], season_local: [1.5, 2.25], season_long: [5, 7.5], bahncard100: [10, 15] },
};

// Operator ('db' | 'oebb' | other) from an operator or agency name.
function railOperator(name) {
  const n = String(name || '');
  if (/ÖBB|OEBB|Österreichische Bundesbahnen/i.test(n)) return 'oebb';
  if (/\bDB\b|Deutsche Bahn|DB Fernverkehr|DB Regio/i.test(n)) return 'db';
  return '';
}
// Train types from names like "ICE 2311", "RJX 62", "S 3".
const trainTypes = names => names.map(n => String(n || '').trim().split(/[\s\d]/)[0].toUpperCase()).filter(Boolean);

function railCompensation({ delayMin, priceEur, operator = '', trainTypes: types = [], ticketKind = 'single', travelClass = 2, refunded = false, cause = null, informedBeforePurchase = false, missedConnection = false, throughTicket = true }) {
  const op = String(operator || '').toLowerCase();
  const kinds = types.map(t => String(t).toUpperCase());
  const kind = String(ticketKind || 'single').toLowerCase();
  const source = op === 'oebb' ? RAIL.oebb : op === 'db' ? RAIL.db : RAIL.eu;
  const no = (ruleId, rule, extra = {}) => ({ owedEur: 0, percent: 0, rule, ruleId, source: extra.source || source, eligible: false, state: extra.state || 'ineligible', ...extra });
  const d = Number(delayMin) || 0;

  if (refunded) return no('EU-2021-782-REFUND', 'You took a refund, so there’s no delay compensation as well.', { source: RAIL.eu, state: 'refunded' });
  if (op === 'oebb' && kind === 'klimaticket') return no('AT-KLIMATICKET', 'Klimaticket and annual passes aren’t covered by this claim.');
  if (op === 'oebb' && kinds.length && kinds.every(k => RAIL.oebbRegional.includes(k))) return no('AT-REGIONAL', `An ÖBB regional ticket (${kinds.join(', ')}) gets no compensation: it needs at least one long-distance train (${RAIL.oebbLongDistance}).`);
  const notRail = kinds.find(k => RAIL.dbNotRail.includes(k));
  if (op === 'db' && notRail) return no('DE-NOT-RAIL', `${notRail} isn’t covered by Deutsche Bahn’s rail compensation.`);
  if (informedBeforePurchase) return no('EU-2021-782-BEFORE-PURCHASE', 'No compensation when the delay was announced before you bought the ticket.', { source: RAIL.eu });
  if (missedConnection && !throughTicket) return no('EU-2021-782-THROUGH', 'A missed connection is covered only on a single through-ticket.', { source: RAIL.eu });
  if (RAIL.forceMajeure.includes(String(cause || '').toLowerCase())) return no('EU-2021-782-FORCE-MAJEURE', `Excluded as force majeure (${String(cause).replace('_', ' ')}). A staff strike would still count.`, { source: RAIL.eu });
  if (d < 60) return no('EU-2021-782-UNDER-60', 'Under 60 minutes late at the destination: no rail compensation.', { state: 'on_time' });

  const flat = op === 'db' ? RAIL.season[kind] : null;
  if (flat) {
    const amount = flat[Number(travelClass) === 1 ? 1 : 0];
    if (amount < 4) return { owedEur: 0, percent: 0, batchedEur: amount, rule: `Season ticket: €${amount.toFixed(2)} for this delay, paid once your delays add up to €4.`, ruleId: 'DE-SEASON', source: RAIL.db, eligible: false, state: 'below_minimum_batched' };
    return { owedEur: amount, percent: 0, rule: `Season ticket: a flat €${amount.toFixed(2)} for a 60+ minute delay.`, ruleId: 'DE-SEASON', source: RAIL.db, eligible: true, state: 'claimable' };
  }
  if (!(Number(priceEur) > 0)) return { owedEur: 0, percent: 0, rule: 'Fare unknown: ask the traveller for the ticket price before estimating.', needsPrice: true, ruleId: 'EU-2021-782-MISSING-FARE', source, eligible: false, state: 'needs_proof' };

  const pct = d >= 120 ? 50 : 25;
  const amount = Math.floor(Math.round(Number(priceEur) * 100) * pct / 100) / 100; // whole cents, rounded down
  let rule = d >= 120 ? '120+ minutes late: 50% of the fare' : '60-119 minutes late: 25% of the fare';
  if (amount < 4) return { owedEur: 0, percent: 0, rule: rule + ', but under the EUR 4 minimum, so nothing is paid', ruleId: 'EU-2021-782-MIN-4', source, eligible: false, state: 'ineligible' };
  return { owedEur: amount, percent: pct, rule, ruleId: `EU-2021-782-${pct}`, source, eligible: true, state: 'claimable' };
}

// Ferries: Regulation (EU) 1177/2010.
function ferryRights({ cancelled, departureDelayMin, arrivalDelayMin, crossingMin, priceEur, weather, nightNeeded }) {
  const items = [];
  const disrupted = cancelled || Number(departureDelayMin) > 90;
  if (disrupted) {
    items.push({ label: 'Another sailing, or your money back', value: 'your choice', rule: 'Cancelled or more than 90 minutes late leaving: rerouting at no extra cost or a full refund (Art. 18).' });
    items.push({ label: 'Snacks and meals while you wait', value: 'yes', rule: 'In reasonable relation to the wait, if available (Art. 17).' });
    if (nightNeeded) {
      items.push(weather
        ? { label: 'A hotel tonight', value: 'not owed', rule: 'Not owed when weather stops a safe sailing (Art. 20).' }
        : { label: 'A hotel tonight', value: 'up to €80 a night', rule: 'Up to 3 nights; the line may cap each night at €80 (Art. 17).' });
    }
  }
  let pct = 0;
  const d = Number(arrivalDelayMin) || 0;
  const len = Number(crossingMin) || 0;
  const step = len <= 240 ? 60 : len <= 480 ? 120 : len <= 1440 ? 180 : 360;
  if (d >= step * 2) pct = 50; else if (d >= step) pct = 25;
  let comp;
  if (weather) comp = { label: 'Compensation', value: '€0', owedEur: 0, rule: 'Not paid when weather or extraordinary circumstances stop the sailing (Art. 20).' };
  else if (!pct) comp = { label: 'Compensation', value: '€0', owedEur: 0, rule: `Under ${step / 60} h late on a crossing of this length: no compensation (Art. 19).` };
  else if (!(Number(priceEur) > 0)) comp = { label: 'Compensation', value: `${pct}% of the fare`, owedEur: null, needsPrice: true, rule: 'Add the ticket price to get the amount (Art. 19).' };
  else {
    const eur = Math.round(priceEur * pct) / 100;
    comp = eur <= 6
      ? { label: 'Compensation', value: `€${eur.toFixed(2)}`, owedEur: eur, rule: `${pct}% of the fare. The line may refuse payments of €6 or less (Art. 19).` }
      : { label: 'Compensation', value: `€${eur.toFixed(2)}`, owedEur: eur, rule: `${pct}% of the fare for arriving ${Math.floor(d / 60)} h ${d % 60} min late (Art. 19).` };
  }
  items.push(comp);
  return { mode: 'ferry', items, owedEur: comp.owedEur, source: 'Regulation (EU) 1177/2010, ferry and sea passenger rights' };
}

// Buses and coaches: Regulation (EU) 181/2011, regular services of 250 km or more.
function busRights({ distanceKm, cancelled, departureDelayMin, choiceOffered, tripOver3h, nightNeeded, priceEur, severeWeather }) {
  if (!(Number(distanceKm) >= 250)) {
    return { mode: 'bus', items: [{ label: 'EU bus rights', value: 'do not apply', rule: 'They cover regular services of 250 km or more. Check the bus company’s own terms.' }], owedEur: 0, source: 'Regulation (EU) 181/2011' };
  }
  const items = [];
  const disrupted = cancelled || Number(departureDelayMin) > 120;
  let owed = 0;
  if (disrupted) {
    items.push({ label: 'The next bus, or your money back', value: 'your choice', rule: 'Cancelled or more than 120 minutes late leaving: continue at no extra cost or a full refund (Art. 19).' });
    if (choiceOffered === false) {
      const half = Number(priceEur) > 0 ? Math.round(priceEur * 50) / 100 : null;
      owed = half;
      items.push({ label: 'They didn’t offer that choice', value: half == null ? 'refund + 50%' : `refund + €${half.toFixed(2)}`, owedEur: half, needsPrice: half == null, rule: 'Then you get the refund plus 50% of the ticket price (Art. 19).' });
    }
  }
  if (tripOver3h && (cancelled || Number(departureDelayMin) > 90)) {
    items.push({ label: 'Snacks and meals', value: 'yes', rule: 'Trips over 3 hours, more than 90 minutes late or cancelled (Art. 21).' });
    if (nightNeeded) {
      items.push(severeWeather
        ? { label: 'A hotel tonight', value: 'not owed', rule: 'Not owed for severe weather or natural disasters (Art. 23).' }
        : { label: 'A hotel tonight', value: 'up to €80 a night', rule: 'Up to 2 nights; the company may cap each night at €80 (Art. 21).' });
    }
  }
  if (!items.length) items.push({ label: 'Nothing owed yet', value: '€0', rule: 'Under 120 minutes late leaving: no EU bus rights yet. Ask again if it gets worse.' });
  return { mode: 'bus', items, owedEur: owed, source: 'Regulation (EU) 181/2011, bus and coach passenger rights' };
}

// Bags on flights: Montreal Convention Art. 31. Dates are YYYY-MM-DD.
function bagDeadline({ kind, date }) {
  const days = kind === 'damaged' ? 7 : 21;
  const start = new Date(date + 'T12:00:00Z');
  if (isNaN(start)) return { error: 'Give the date as YYYY-MM-DD.' };
  const end = new Date(start.getTime() + days * 864e5).toISOString().slice(0, 10);
  return {
    mode: 'bag',
    deadline: end,
    items: kind === 'damaged'
      ? [{ label: 'Complain in writing', value: `by ${end}`, rule: 'Within 7 days of getting the bag (Montreal Convention Art. 31).' }]
      : [
          { label: 'Report it before leaving the airport', value: 'now', rule: 'Get a file reference from the airline desk.' },
          { label: 'Buy what you need, keep receipts', value: 'receipts', rule: 'Reasonable essentials are claimable.' },
          { label: 'Claim the costs in writing', value: `by ${end}`, rule: 'Within 21 days of the bag reaching you (Montreal Convention Art. 31).' },
        ],
    source: 'Montreal Convention 1999, Art. 31',
  };
}

module.exports = { airCompensation, hotelDuty, railCompensation, railOperator, trainTypes, RAIL, ferryRights, busRights, bagDeadline };
