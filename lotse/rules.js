// Passenger-rights maths. Plain code, never the model.

function airCompensation({ distanceKm, cancelled, noticeDays, rerouteArrivalDelayMin, extraordinary }) {
  if (!cancelled) {
    return { owedEur: 0, estimate: false, rule: 'This engine currently prices a cancellation.' };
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
  let amount = Math.round(priceEur * pct) / 100;
  if (pct && amount < 4) {
    rule += ', but under the EUR 4 minimum, so nothing is paid';
    amount = 0;
  }
  return { owedEur: amount, percent: amount ? pct : 0, rule };
}

module.exports = { airCompensation, hotelDuty, railCompensation };
