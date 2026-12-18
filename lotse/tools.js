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
  tool('air_compensation', 'Price the flight cancellation in code from the trip and the chosen train. Always use this instead of calculating.', {}),
  tool('hotel_duty', 'Say whether a hotel is needed tonight and what the airline owes, from the chosen train.', {}),
  tool('prepare_claim', 'Prepare the claim text from the priced cancellation. Never submits.', {}),
  tool('call_contact', 'Call the contact. The code places the call only if the traveller confirmed. Says it is an AI.', {
    contact: str('Contact name'),
    message: str('What to say after the AI disclosure'),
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
      // Distance and delay come from the trip and the chosen train, never from the model.
      const result = rules.airCompensation({
        distanceKm: Number(ctx.trip.flight.distanceKm),
        cancelled: ctx.trip.flight.status === 'cancelled',
        noticeDays: ctx.trip.flight.noticeDays,
        rerouteArrivalDelayMin: rerouteDelayMin(ctx),
        extraordinary: ctx.trip.flight.cause === 'unknown' ? null : ctx.trip.flight.cause === 'extraordinary',
      });
      ctx.air = result;
      return result;
    }
    case 'hotel_duty': {
      const arrival = ctx.chosen && ctx.chosen.arrival;
      const result = rules.hotelDuty({ mode: 'air', nightNeeded: !arrival || arrival > ctx.trip.needNightIfArrivalAfter });
      ctx.hotel = result;
      return result;
    }
    case 'prepare_claim': {
      if (!ctx.air) return { error: 'Call air_compensation first.' };
      ctx.claim = {
        submitted: false,
        status: 'ready_for_traveller',
        amountEur: ctx.air.owedEur,
        text: `Claim for cancelled flight ${ctx.trip.flight.from}-${ctx.trip.flight.to}. ${ctx.air.rule} Amount: €${ctx.air.owedEur}. The traveller sends this. Lotse does not file.`,
      };
      return ctx.claim;
    }
    case 'call_contact':
      // The traveller's confirmation comes from the app, never from the model's arguments.
      ctx.call = await mazed.callContact({ contact: args.contact, message: args.message, confirmed: ctx.confirmCall === true, sessionId: ctx.sessionId });
      return ctx.call;
    default:
      return { error: 'Unknown tool ' + name };
  }
}

function rerouteDelayMin(ctx) {
  const arr = ctx.chosen && ctx.chosen.arrivalIso;
  if (!arr) return null;
  return Math.max(0, Math.round((new Date(arr) - new Date(ctx.trip.flight.scheduledArr)) / 60000));
}

module.exports = { definitions, run };
