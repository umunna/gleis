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

function railCompensation({ delayMin, priceEur }) {
  let pct = 0;
  let rule = 'Under 60 minutes late at the destination: no rail compensation.';
  if (delayMin >= 120) { pct = 50; rule = '120+ minutes late: 50% of the fare'; }
  else if (delayMin >= 60) { pct = 25; rule = '60-119 minutes late: 25% of the fare'; }
  if (!(Number(priceEur) > 0)) {
    return { owedEur: 0, percent: 0, rule: 'Fare unknown: ask the traveller for the ticket price before estimating.', needsPrice: true };
  }
  let amount = Math.round(priceEur * pct) / 100;
  if (pct && amount < 4) {
    rule += ', but under the EUR 4 minimum, so nothing is paid';
    amount = 0;
  }
  return { owedEur: amount, percent: amount ? pct : 0, rule };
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

module.exports = { airCompensation, hotelDuty, railCompensation, ferryRights, busRights, bagDeadline };
