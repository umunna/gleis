const { present } = require('./env');

let n = 0;
function call(name, args, why) {
  return {
    role: 'assistant',
    content: why,
    tool_calls: [{ id: 'mock_' + (++n), type: 'function', function: { name, arguments: JSON.stringify(args) } }],
  };
}

function resultsOf(messages) {
  const out = {};
  for (const m of messages) {
    if (m.role !== 'tool') continue;
    const prev = messages.find(x => x.tool_calls && x.tool_calls.some(t => t.id === m.tool_call_id));
    if (!prev) continue;
    const name = prev.tool_calls.find(t => t.id === m.tool_call_id).function.name;
    out[name] = JSON.parse(m.content);
  }
  return out;
}

function mockBrain(messages, ctx) {
  const r = resultsOf(messages);
  if (!r.check_flight) return call('check_flight', { tripId: ctx.trip.id }, 'Checking the flight.');
  if (!r.find_trains) return call('find_trains', { after: '2026-12-18T09:00:00Z' }, 'Looking up trains to Amsterdam.');
  const routes = r.find_trains.routes || [];
  const best = routes.find(x => x.transfers === 0) || routes[0];
  if (!r.choose_train) return call('choose_train', { route_id: best.id, reason: 'Earliest useful arrival.' }, 'Choosing the train.');
  const chosen = r.choose_train.chosen;
  const delay = chosen && chosen.arrivalIso
    ? Math.max(0, Math.round((new Date(chosen.arrivalIso) - new Date(ctx.trip.flight.scheduledArr)) / 60000))
    : 400;
  if (!r.air_compensation) {
    return call('air_compensation', { distance_km: ctx.trip.flight.distanceKm, reroute_delay_min: delay }, 'Pricing the cancellation in code.');
  }
  const night = chosen && chosen.arrival && chosen.arrival > ctx.trip.needNightIfArrivalAfter;
  if (!r.hotel_duty) return call('hotel_duty', { night_needed: Boolean(night) }, 'Checking the hotel duty.');
  if (!r.prepare_claim) {
    return call('prepare_claim', { amount_eur: r.air_compensation.owedEur, rule: r.air_compensation.rule }, 'Preparing the claim. Not sending it.');
  }
  if (!r.call_contact) {
    return call('call_contact', {
      contact: ctx.trip.contact,
      message: `${ctx.trip.traveller}'s flight was cancelled. New plan: ${chosen.name} arriving ${chosen.arrival}.`,
      confirmed: Boolean(ctx.confirmCall),
    }, ctx.confirmCall ? 'Calling the contact after confirmation.' : 'Waiting for confirmation before any call.');
  }
  const air = r.air_compensation;
  const hotel = r.hotel_duty;
  const callResult = r.call_contact;
  return {
    role: 'assistant',
    content: [
      `Take ${chosen.name} from ${chosen.from} at ${chosen.departure}, arrive ${chosen.to} at ${chosen.arrival}. Source: ${chosen.source}.`,
      air.rule,
      hotel.rule,
      callResult.status === 'needs_confirmation'
        ? 'The contact has not been called. Confirm the call to continue.'
        : `Contact call: ${callResult.status}.`,
      'The claim is prepared. You send it.',
    ].join(' '),
  };
}

async function grokBrain(messages) {
  const base = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.XAI_API_KEY,
    },
    body: JSON.stringify({
      model: process.env.MODEL || 'grok-4.7',
      messages,
      tools: require('./tools').definitions,
      tool_choice: 'auto',
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Grok HTTP ' + r.status + ': ' + JSON.stringify(j).slice(0, 240));
  return j.choices[0].message;
}

async function think(messages, ctx) {
  if (present('XAI_API_KEY') && ctx.useGrok !== false) return grokBrain(messages);
  return mockBrain(messages, ctx);
}

module.exports = { think, mockBrain };
