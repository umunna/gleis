const rules = require('./rules');
const trains = require('./trains');
const mazed = require('./mazed');

const BERLIN_HBF = { lat: 52.525, lon: 13.369 };
const AMS_C = { lat: 52.379, lon: 4.900 };

const definitions = [
  tool('check_flight', 'Read the demo or traveller flight status. Never invent a live cancellation.', {
    tripId: str('Trip id'),
  }),
  tool('find_trains', 'Find trains from Berlin Hbf to Amsterdam Centraal. Labels live or timetable.', {
    after: str('ISO time to search after'),
  }),
  tool('choose_train', 'Record the chosen train by id from find_trains.', {
    route_id: str('Route id'),
    reason: str('Why this train'),
  }),
  tool('air_compensation', 'Price the flight cancellation in code. Always use this instead of calculating.', {
    distance_km: num('Great-circle km'),
    reroute_delay_min: num('Arrival delay versus the original flight, minutes'),
  }),
  tool('hotel_duty', 'Say whether a hotel is needed and what the operator owes.', {
    night_needed: { type: 'boolean' },
  }),
  tool('prepare_claim', 'Prepare the claim text. Never submits.', {
    amount_eur: num('Estimated euro amount'),
    rule: str('Rule text'),
  }),
  tool('call_contact', 'Call the contact. Requires confirmed=true. Says it is an AI.', {
    contact: str('Contact name'),
    message: str('What to say after the AI disclosure'),
    confirmed: { type: 'boolean' },
  }),
];

function tool(name, description, properties) {
  return {
    type: 'function',
    function: { name, description, parameters: { type: 'object', properties, required: Object.keys(properties) } },
  };
}
function str(description) { return { type: 'string', description }; }
function num(description) { return { type: 'number', description }; }

async function run(name, args, ctx) {
  switch (name) {
    case 'check_flight':
      return { ...ctx.trip.flight, source: 'sample demo trip', label: ctx.trip.label };
    case 'find_trains': {
      try {
        const routes = await trains.findTrains(
          BERLIN_HBF.lat, BERLIN_HBF.lon, AMS_C.lat, AMS_C.lon, args.after,
        );
        if (!routes.length) throw new Error('no itineraries');
        ctx.routes = routes;
        return { routes, source: routes[0].source };
      } catch (e) {
        ctx.routes = [trains.FALLBACK];
        return { routes: ctx.routes, source: trains.FALLBACK.source, error: String(e.message || e) };
      }
    }
    case 'choose_train': {
      const r = (ctx.routes || []).find(x => x.id === String(args.route_id).toUpperCase()) || (ctx.routes || [])[0];
      if (!r) return { error: 'Call find_trains first.' };
      ctx.chosen = r;
      return { chosen: r, reason: args.reason };
    }
    case 'air_compensation': {
      const result = rules.airCompensation({
        distanceKm: Number(args.distance_km),
        cancelled: ctx.trip.flight.status === 'cancelled',
        noticeDays: ctx.trip.flight.noticeDays,
        rerouteArrivalDelayMin: Number(args.reroute_delay_min),
        extraordinary: ctx.trip.flight.cause === 'unknown' ? null : ctx.trip.flight.cause === 'extraordinary',
      });
      ctx.air = result;
      return result;
    }
    case 'hotel_duty': {
      const result = rules.hotelDuty({ mode: 'air', nightNeeded: Boolean(args.night_needed) });
      ctx.hotel = result;
      return result;
    }
    case 'prepare_claim': {
      ctx.claim = {
        submitted: false,
        status: 'ready_for_traveller',
        text: `Claim for cancelled flight ${ctx.trip.flight.from}-${ctx.trip.flight.to}. ${args.rule} Amount: €${args.amount_eur}. The traveller sends this. Lotse does not file.`,
      };
      return ctx.claim;
    }
    case 'call_contact':
      ctx.call = await mazed.callContact(args);
      return ctx.call;
    default:
      return { error: 'Unknown tool ' + name };
  }
}

module.exports = { definitions, run };
