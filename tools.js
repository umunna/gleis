// The agent's "hands": each tool is a small function Grok can ask us to run.
const fs = require('fs');
const path = require('path');
const { officialRules } = require('./sponsors/apify');
const live = require('./live');

const replay = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'replay.json'), 'utf8'));

// Tool descriptions Grok reads to decide what to use.
const definitions = [
  fn('check_train', 'Check the live status of the traveller\'s train: delay in minutes and the reason.', {
    from: str('Departure station'), to: str('Destination station'), departure: str('Planned departure time, HH:MM')
  }, ['from', 'to', 'departure']),
  fn('find_routes', 'Find alternative journeys from A to B after a given time. Returns 3-4 options with arrival time, number of changes and change stations.', {
    from: str('Departure station'), to: str('Destination station'), after: str('Earliest departure time, HH:MM')
  }, ['from', 'to', 'after']),
  fn('check_lifts', 'Check whether lifts are out of service at the given stations. Use for travellers who need step-free access.', {
    stations: { type: 'array', items: { type: 'string' }, description: 'Station names to check' }
  }, ['stations']),
  fn('official_rules', 'Read the railway\'s official passenger-rights page (OBB or DB) to confirm the refund rules and how to claim. Call once before calc_refund.', {
    operator: { type: 'string', enum: ['OBB', 'DB'], description: 'OBB for Austrian tickets, DB for German tickets' }
  }, ['operator']),
  fn('calc_refund', 'Calculate the EU rail refund owed for a delay. Always use this instead of calculating yourself.', {
    delay_minutes: { type: 'number', description: 'Delay at the destination in minutes' },
    ticket_price: { type: 'number', description: 'Ticket price in EUR' }
  }, ['delay_minutes', 'ticket_price']),
  fn('choose_route', 'Record the ONE route you recommend, by its id from find_routes, with a one-sentence reason. Shown on the map.', {
    route_id: str('The id of the chosen route, e.g. "A"'), reason: str('One sentence: why this route')
  }, ['route_id', 'reason']),
  fn('draft_claim', 'Prepare the refund claim for the traveller to confirm. Never submits anything.', {
    name: str('Traveller name'), journey: str('From and to'), delay_minutes: { type: 'number' },
    refund_eur: { type: 'number' }, new_route: str('The route the traveller is now taking')
  }, ['name', 'journey', 'delay_minutes', 'refund_eur']),
  fn('call_traveller', 'Phone the traveller and speak a short, calm message telling them what to do.', {
    message: str('The exact words to say, under 60 words')
  }, ['message']),
  fn('notify_contact', 'Send a short text message to the person waiting for the traveller.', {
    name: str('Contact name'), message: str('The text message')
  }, ['name', 'message'])
];

function fn(name, description, properties, required) {
  return { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } };
}
function str(description) { return { type: 'string', description }; }

// What each tool actually does.
async function run(name, args, ctx) {
  switch (name) {
    case 'check_train': {
      if (ctx.live) {
        try {
          const r = await live.checkTrain(args.from, args.to, args.departure, ctx.train);
          if (ctx.simulate) {
            r.delay_minutes = (r.delay_minutes || 0) + ctx.simulate;
            r.status = 'delayed';
            r.reason = 'SIMULATED disruption on this real train (+' + ctx.simulate + ' min) for the demo';
          }
          ctx.trainName = r.train;
          return { ...r, source: ctx.simulate ? 'live train + simulated delay' : 'live' };
        } catch (e) { ctx.liveError = String(e.message || e); }
      }
      const s = replay.scenarios[ctx.scenario] || replay.scenarios.signal;
      return { ...s, from: args.from, to: args.to, planned_departure: args.departure, points: replay.points, source: ctx.live ? 'replay (live failed: ' + ctx.liveError + ')' : 'replay' };
    }
    case 'find_routes': {
      if (ctx.live) {
        try {
          // Don't offer the disrupted train itself as an alternative.
          const routes = (await live.findRoutes(args.from, args.to, args.after)).filter(r => !ctx.trainName || r.name !== ctx.trainName);
          if (routes.length) { ctx.routes = routes; return { routes, source: 'live' }; }
        } catch (e) { ctx.liveError = String(e.message || e); }
      }
      ctx.routes = replay.routes;
      return { routes: replay.routes, source: ctx.live ? 'replay (live failed: ' + ctx.liveError + ')' : 'replay' };
    }
    case 'choose_route': {
      const r = (ctx.routes || []).find(x => String(x.id).toUpperCase() === String(args.route_id).trim().toUpperCase());
      if (!r) return { error: 'No route with id ' + args.route_id + '. Call find_routes first and use one of its ids.' };
      return { chosen: r, reason: args.reason };
    }
    case 'check_lifts':
      return await checkLifts(args.stations || [], ctx);
    case 'official_rules':
      return await officialRules(args.operator);
    case 'calc_refund':
      return calcRefund(Number(args.delay_minutes), Number(args.ticket_price));
    case 'draft_claim':
      return { status: 'ready_to_confirm', submitted: false, claim: args };
    case 'call_traveller':
      return { status: 'call_played', message: args.message };
    case 'notify_contact':
      return { status: 'sent', to: args.name, message: args.message };
    default:
      return { error: 'Unknown tool ' + name };
  }
}

// Plain code, no AI: the refund rules must never be guessed.
function calcRefund(delay, price) {
  let pct = 0, rule = 'Under 60 minutes late: no refund owed';
  if (delay >= 120) { pct = 50; rule = '120+ minutes late: 50% of the fare'; }
  else if (delay >= 60) { pct = 25; rule = '60-119 minutes late: 25% of the fare'; }
  let amount = Math.round(price * pct) / 100;
  if (pct && amount < 4) { rule += ', but under the EUR 4 minimum, so nothing is paid'; amount = 0; }
  return { refund_eur: amount, percent: amount ? pct : 0, rule };
}

// Lifts: live from Wiener Linien open data when LIVE_LIFTS=1 (Vienna stations only), otherwise replay.
async function checkLifts(stations, ctx = {}) {
  if (process.env.LIVE_LIFTS === '1') {
    try {
      const r = await fetch('https://www.wienerlinien.at/ogd_realtime/trafficInfoList?name=aufzugsinfo', { signal: AbortSignal.timeout(6000) });
      const j = await r.json();
      const infos = (j.data && j.data.trafficInfos) || [];
      const out = stations.map(st => {
        const hits = infos.filter(i => JSON.stringify(i).toLowerCase().includes(st.toLowerCase().replace(' hbf', '')));
        return { station: st, lift_ok: hits.length === 0, detail: hits.map(h => h.title || h.description).join('; ') || null };
      });
      return { stations: out, source: 'live Wiener Linien (Vienna only)' };
    } catch (e) { /* fall through */ }
  }
  // Real trips: never invent outages. Sample outages are only for the sample scenarios.
  if (ctx.live) {
    return { stations: stations.map(st => ({ station: st, lift_ok: null, detail: 'No live lift data for this station; ask staff or the ÖBB Mobilitätsservice' })), source: 'no live lift data' };
  }
  const out = stations.map(st => {
    const o = replay.lift_outages.find(x => x.station.toLowerCase() === String(st).toLowerCase());
    return { station: st, lift_ok: !o, detail: o ? o.detail : null };
  });
  return { stations: out, source: 'replay' };
}

module.exports = { definitions, run, calcRefund };
