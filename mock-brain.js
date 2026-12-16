// Offline stand-in for Grok, used only when there is no API key.
// It follows the same steps the system prompt asks Grok to follow, so the whole app can be tested for free.
let n = 0;
const call = (name, args, why) => ({
  role: 'assistant', content: why,
  tool_calls: [{ id: 'mock_' + (++n), type: 'function', function: { name, arguments: JSON.stringify(args) } }]
});

module.exports = function mockBrain(messages) {
  const trip = JSON.parse(messages[1].content.split('\n')[1]);
  const results = {};
  for (const m of messages) if (m.role === 'tool') {
    const prev = messages.find(x => x.tool_calls && x.tool_calls.some(t => t.id === m.tool_call_id));
    const name = prev.tool_calls.find(t => t.id === m.tool_call_id).function.name;
    results[name] = JSON.parse(m.content);
  }
  const t = results.check_train;
  if (!t) return call('check_train', { from: trip.from, to: trip.to, departure: trip.departure }, 'Checking the train first.');
  if (t.status !== 'cancelled' && (t.delay_minutes || 0) < 20) {
    if (!results.notify_contact) return call('notify_contact', { name: trip.contact, message: t.delay_minutes ? `${trip.traveller}'s train is running ${t.delay_minutes} minutes late. Nothing else changes.` : `${trip.traveller}'s train is on time.` }, 'Small delay, so I only send a short update.');
    return { role: 'assistant', content: `${t.delay_minutes ? `The train is only ${t.delay_minutes} minutes late` : 'The train is on time'}, so ${trip.traveller} keeps the same plan. I let ${trip.contact} know.` };
  }
  if (!results.find_routes) return call('find_routes', { from: trip.from, to: trip.to, after: trip.departure }, `The train is ${t.delay_minutes} minutes late, so I'm looking for alternatives.`);
  const routes = results.find_routes.routes;
  if (trip.needs_step_free && !results.check_lifts) {
    const st = [...new Set(routes.flatMap(r => r.change_stations))];
    return call('check_lifts', { stations: st }, `${trip.traveller} needs step-free access, so I'm checking the lifts at every change station.`);
  }
  const broken = new Set(((results.check_lifts || {}).stations || []).filter(s => s.lift_ok === false).map(s => s.station));
  const ok = routes.filter(r => !r.change_stations.some(s => broken.has(s))).sort((a, b) => a.arrival.localeCompare(b.arrival) || a.changes - b.changes);
  const best = ok[0];
  if (!results.choose_route) return call('choose_route', { route_id: best.id, reason: `Earliest arrival (${best.arrival})${broken.size ? ' that avoids the broken lift' : ''}.` }, 'Picking the best route.');
  if (!results.official_rules) return call('official_rules', { operator: /wien|salzburg|linz|graz|innsbruck/i.test(trip.from) ? 'OBB' : 'DB' }, `Best option: ${best.name}, arriving ${best.arrival}. Checking the official refund rules.`);
  if (!results.calc_refund) return call('calc_refund', { delay_minutes: t.delay_minutes, ticket_price: trip.ticket_price_eur }, 'Calculating the refund with the official rules.');
  const ref = results.calc_refund.refund_eur;
  if (ref > 0 && !results.draft_claim) return call('draft_claim', { name: trip.traveller, journey: `${trip.from} to ${trip.to}`, delay_minutes: t.delay_minutes, refund_eur: ref, new_route: `${best.name}, ${best.departure}` }, `A refund of EUR ${ref.toFixed(2)} is owed, so I'm preparing the claim.`);
  const first = (trip.contact || '').split(' ')[0];
  const unknownLift = best.change_stations.some(st => ((results.check_lifts || {}).stations || []).some(s => s.station === st && s.lift_ok === null));
  const what = t.status === 'cancelled' ? 'has been cancelled' : `is ${t.delay_minutes} minutes late`;
  if (!results.call_traveller) return call('call_traveller', { message: `Hi ${trip.traveller}, your train to ${trip.to.replace(' Hbf', '')} ${what}. Please take the ${best.name} at ${best.departure} instead.${trip.needs_step_free ? (unknownLift ?' I could not confirm the lifts at the change, so please ask staff for help there.' : ' It is step-free, and the lifts are working.') : ''}${ref ? ` Your ${ref.toFixed(2)} euro refund is ready to confirm.` : ''} I've told ${first} you'll arrive at ${best.arrival}.` }, `Calling ${trip.traveller} with clear instructions.`);
  if (!results.notify_contact) return call('notify_contact', { name: trip.contact, message: `${trip.traveller}'s train is delayed. ${trip.traveller} is now on the ${best.name} and arrives at ${best.arrival}.` }, `Letting ${first} know.`);
  return { role: 'assistant', content: `${trip.traveller} is rebooked onto the ${best.name}, arriving ${best.arrival}. ${ref ? `A EUR ${ref.toFixed(2)} refund claim is ready to confirm` : 'No refund is owed for this delay'}, and ${first} has been told.` };
};
