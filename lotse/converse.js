// The conversation agent. The traveller says what happened, by voice or text; Lotse works out
// the facts, runs the tools, and answers with cards. Money only ever comes from rules.js.
// With XAI_API_KEY Grok drives the tools under prompts/rules.md; without it, a rules-based
// version does the same job for the common cases.
const fs = require('fs');
const path = require('path');
const { present } = require('./env');
const rules = require('./rules');
const lookups = require('./lookups');
const events = require('./events');
const watch = require('./watch');

const RULEBOOK = fs.readFileSync(path.join(__dirname, 'prompts', 'rules.md'), 'utf8');

// ---------- Shared tool layer (both brains use it) ----------
function km(a, b) {
  const R = 6371, t = x => x * Math.PI / 180;
  const h = Math.sin(t(b.lat - a.lat) / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(t(b.lon - a.lon) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
async function distance(from, to) {
  const [a, b] = await Promise.all([lookups.geocode(from), lookups.geocode(to)]);
  return a && b ? { km: km(a, b), from: a.name, to: b.name } : null;
}
const euro = n => (n == null ? null : `€${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`);

function makeTools(ctx) {
  const step = (label, detail, source, live) => events.emit(ctx.id, 'step', { label, detail: detail || '', source: source || '', live: !!live });
  const card = c => { ctx.cards.push(c); return c; };
  const owedCard = (title, r, extra = []) => {
    const items = [...(r.items || []), ...extra];
    ctx.lastRights = { mode: r.mode, title, items, owedEur: r.owedEur, source: r.source };
    ctx.state.lastRights = ctx.lastRights;
    return card({ type: 'owed', title, total: r.owedEur ? euro(r.owedEur) : null, estimate: !!r.estimate, items, source: r.source });
  };

  return {
    async remember(a) {
      const s = ctx.state;
      if (a.contact_name) s.contact = { ...(s.contact || {}), name: String(a.contact_name).slice(0, 40) };
      if (a.contact_phone) s.contact = { ...(s.contact || {}), phone: String(a.contact_phone).replace(/[^+\d ]/g, '').slice(0, 20) };
      if (a.traveller_name) s.name = String(a.traveller_name).slice(0, 40);
      if (Array.isArray(a.legs) && a.legs.length) {
        s.trip = { legs: [...(s.trip?.legs || []), ...a.legs.slice(0, 6).map(l => ({ mode: l.mode, from: l.from || null, to: l.to || null, date: l.date || null, time: l.time || null, number: l.number || null }))].slice(-10) };
      }
      step('Noted that', [a.contact_name && `tell ${a.contact_name}`, a.legs?.length && `${a.legs.length} trip part(s)`].filter(Boolean).join(', '));
      return { ok: true, state: { contact: s.contact || null, legs: s.trip?.legs?.length || 0 } };
    },

    async find_trains({ from, to, after }) {
      step(`Looking for trains from ${from} to ${to}`);
      try {
        const r = await lookups.trainsBetween(from, to, after);
        if (r.error) { step('Couldn’t find that place', r.error); return { error: r.error }; }
        const routes = (r.routes || []).slice(0, 4);
        ctx.chosen = routes.slice().sort((x, y) => new Date(x.arrivalIso) - new Date(y.arrivalIso))[0] || null;
        if (ctx.chosen) ctx.state.chosen = { name: ctx.chosen.name, departure: ctx.chosen.departure, arrival: ctx.chosen.arrival, to: ctx.chosen.to };
        step(`Found ${routes.length} train${routes.length === 1 ? '' : 's'}`, ctx.chosen ? `Earliest arrival: ${ctx.chosen.departure} ${ctx.chosen.name}, arrives ${ctx.chosen.arrival}` : '', routes.some(x => x.source === 'live') ? 'live' : 'timetable', routes.some(x => x.source === 'live'));
        card({ type: 'routes', from: r.from, to: r.to, routes, best: ctx.chosen?.id || null, source: r.source });
        return { from: r.from, to: r.to, routes: routes.map(x => ({ id: x.id, name: x.name, departure: x.departure, arrival: x.arrival, transfers: x.transfers, source: x.source })) };
      } catch (e) { step('Train search failed', e.message); return { error: 'Train search unavailable: ' + e.message }; }
    },

    async find_stays({ near }) {
      let where = null;
      if (!near || /^(me|here|my location|current location)$/i.test(String(near).trim())) where = ctx.where;
      else { const g = await lookups.geocode(near).catch(() => null); if (g) where = { lat: g.lat, lon: g.lon }; }
      if (!where) { card({ type: 'location' }); step('Need your location to find a bed'); return { needs_location: true }; }
      step('Looking for places to sleep nearby');
      const r = await lookups.stays(where.lat, where.lon);
      if (!r.places?.length) { step('No places found', r.error || ''); return { error: r.error || 'No places to sleep found within 2 km.' }; }
      step(`Found ${r.places.length} places to sleep`, `Closest: ${r.places[0].name}, ${r.places[0].walkMin} min walk`, 'OpenStreetMap');
      card({ type: 'stays', places: r.places.slice(0, 5), source: r.source });
      return { places: r.places.slice(0, 5).map(p => ({ name: p.name, walkMin: p.walkMin, phone: !!p.phone })) };
    },

    async flight_rights({ from, to, cancelled, arrival_delay_min, reroute_arrival_delay_min, notice_days, cause, night_needed }) {
      let km_ = null;
      if (from && to) { const d = await distance(from, to).catch(() => null); if (d) { km_ = d.km; step('Measured the flight', `${d.from} to ${d.to}: about ${d.km} km`); } }
      if (km_ == null) return { error: 'Need where the flight was from and to, to work out the distance band.' };
      const night = night_needed != null ? !!night_needed : !!(ctx.chosen && ctx.chosen.arrival > '22:00');
      const r = rules.airCompensation({ distanceKm: km_, cancelled: !!cancelled, arrivalDelayMin: arrival_delay_min == null ? undefined : Number(arrival_delay_min), noticeDays: notice_days ?? 0, rerouteArrivalDelayMin: reroute_arrival_delay_min ?? null, extraordinary: cause === 'extraordinary' ? true : cause === 'airline' ? false : null });
      const hotel = rules.hotelDuty({ mode: 'air', nightNeeded: night });
      step(r.owedEur ? `The airline owes you about €${r.owedEur}` : 'Checked compensation', r.rule, 'EU 261, worked out in code');
      const items = [{ label: 'Compensation from the airline', value: r.owedEur ? euro(r.owedEur) : '€0', rule: r.rule + (cancelled && r.owedEur && r.bandEur ? ` Halved if the airline’s new route gets you there within ${r.bandEur === 250 ? 2 : r.bandEur === 400 ? 3 : 4} hours of the original time.` : '') }];
      if (cancelled) items.push({ label: 'A new route or your money back', value: 'your choice', rule: 'The airline must reroute you or refund the ticket (Art. 8). If you buy a train yourself, keep the receipt and claim it.' });
      if (cancelled || arrival_delay_min >= 120) items.push({ label: 'Meals and two calls while you wait', value: 'owed', rule: 'From the airline (Art. 9).' });
      items.push({ label: 'A hotel tonight', value: hotel.hotelNeeded ? 'owed' : 'not needed', rule: hotel.rule });
      owedCard('What the airline owes you', { mode: 'flight', items: [], owedEur: r.owedEur, estimate: r.estimate, source: r.source || 'Regulation (EC) 261/2004' }, items);
      ctx.lastRights.estimate = r.estimate;
      return { owed_eur: r.owedEur, estimate: r.estimate, rule: r.rule, hotel_needed: hotel.hotelNeeded, distance_km: km_ };
    },

    async train_rights({ delay_min, price_eur, night_needed, operator, train_types, ticket_kind, travel_class, cause, refunded, missed_connection, through_ticket }) {
      const r = rules.railCompensation({ delayMin: Number(delay_min) || 0, priceEur: price_eur, operator, trainTypes: train_types || [], ticketKind: ticket_kind, travelClass: travel_class, cause, refunded: !!refunded, missedConnection: !!missed_connection, throughTicket: through_ticket !== false });
      const items = [{ label: 'Compensation', value: r.needsPrice ? 'need the fare' : r.batchedEur ? `${euro(r.batchedEur)}, paid from €4` : euro(r.owedEur), rule: r.rule }];
      if (Number(delay_min) >= 60) items.unshift({ label: 'Carry on later, reroute or refund', value: 'your choice', rule: 'Expected 60+ minutes late: you may choose (Art. 18).' });
      if (Number(delay_min) >= 60) items.push({ label: 'Meals and drinks', value: 'owed', rule: 'In reasonable relation to the wait (Art. 20).' });
      if (night_needed) items.push({ label: 'A hotel tonight', value: 'owed', rule: 'When a night is needed and it’s physically possible (Art. 20).' });
      step(r.owedEur ? `The railway owes you ${euro(r.owedEur)}` : 'Checked train compensation', r.rule, 'Rail rights 2021/782, worked out in code');
      owedCard('What the railway owes you', { mode: 'train', items: [], owedEur: r.owedEur, source: 'Regulation (EU) 2021/782. Delay counts at your final stop.' }, items);
      return { owed_eur: r.owedEur, needs_price: !!r.needsPrice, rule: r.rule, rule_id: r.ruleId, state: r.state, batched_eur: r.batchedEur ?? null, source: r.source };
    },

    async ferry_rights(a) {
      const r = rules.ferryRights({ cancelled: !!a.cancelled, departureDelayMin: a.departure_delay_min, arrivalDelayMin: a.arrival_delay_min, crossingMin: a.crossing_min, priceEur: a.price_eur, weather: !!a.weather, nightNeeded: !!a.night_needed });
      step('Checked ferry passenger rights', r.items.map(i => `${i.label}: ${i.value}`).join(' · '), 'Ferry rights 1177/2010, worked out in code');
      owedCard('What the ferry line owes you', r);
      return { owed_eur: r.owedEur, items: r.items.map(i => `${i.label}: ${i.value}`) };
    },

    async bus_rights(a) {
      let dist = a.distance_km;
      if (dist == null && a.from && a.to) { const d = await distance(a.from, a.to).catch(() => null); if (d) { dist = d.km; step('Measured the trip', `${d.from} to ${d.to}: about ${d.km} km`); } }
      if (dist == null) return { error: 'Need the trip length (or from and to) to know if EU bus rights apply.' };
      const r = rules.busRights({ distanceKm: dist, cancelled: !!a.cancelled, departureDelayMin: a.departure_delay_min, choiceOffered: a.choice_offered === false ? false : true, tripOver3h: !!a.trip_over_3h, nightNeeded: !!a.night_needed, priceEur: a.price_eur, severeWeather: !!a.severe_weather });
      step('Checked bus passenger rights', r.items.map(i => `${i.label}: ${i.value}`).join(' · '), 'Bus rights 181/2011, worked out in code');
      owedCard('What the bus company owes you', r);
      return { owed_eur: r.owedEur, items: r.items.map(i => `${i.label}: ${i.value}`) };
    },

    async bag_deadline({ kind, date }) {
      const r = rules.bagDeadline({ kind: kind === 'damaged' ? 'damaged' : 'delayed', date: date || new Date().toISOString().slice(0, 10) });
      if (r.error) return r;
      step(`Claim deadline: ${r.deadline}`, kind === 'damaged' ? '7 days for damage' : '21 days for a delayed bag', 'Montreal Convention, Art. 31');
      owedCard('Your bag: what to do', r);
      return { deadline: r.deadline };
    },

    async flight_status({ number, date }) {
      const r = await lookups.flightStatus(number, date || new Date().toISOString().slice(0, 10));
      step('Checked the flight', r.live ? `${number}: ${r.status}` : (r.note || r.error || 'Not checked live'), r.live ? 'AeroDataBox, live' : '', r.live);
      return r;
    },

    async prepare_claim({ addressee }) {
      const L = ctx.lastRights || ctx.state.lastRights;
      if (!L) return { error: 'Work out what is owed first, with a rights tool.' };
      const owed = L.items.filter(i => !/not owed|do not apply|not needed|^€0$/.test(i.value));
      if (!owed.length) return { error: 'Nothing is owed, so there is no claim to write.' };
      const name = ctx.state.name || '';
      const to = addressee || { flight: 'the airline', train: 'the railway', ferry: 'the ferry line', bus: 'the bus company', bag: 'the airline' }[L.mode] || 'the operator';
      const text = `To ${to},\n\n${L.mode === 'bag' ? 'My checked bag did not arrive with me.' : `My ${L.mode} journey was disrupted.`} Under ${String(L.source).split(/[,.]/)[0]}, I ask for:\n\n${owed.map(i => `- ${i.label}: ${i.value}`).join('\n')}\n\nMy booking and receipts are attached. Please reply within 30 days.\n\nKind regards${name ? ',\n' + name : ''}`;
      step('Wrote your claim', 'Ready for you to check. I never send it for you.');
      card({ type: 'claim', to, text });
      return { ok: true, prepared: true, submitted: false };
    },

    async watch_train({ train, from, to, time, price_eur, demo }) {
      if (ctx.watched) return ctx.watched; // one watch (and one call) per turn
      step(demo ? 'Looking for a real late train to show you' : `Finding ${train || 'your train'}`, demo ? 'On live data, across big German and Dutch stations' : `${from || '?'} to ${to || '?'}${time ? `, ${time}` : ''}`);
      const args = { train, from, to, time, contact: ctx.state.contact, priceEur: price_eur ?? ctx.state.fare, name: ctx.state.name };
      const r = demo ? await watch.startDemo(args) : await watch.start(args);
      if (r.error) { step('Couldn’t start watching', r.error); return { error: r.error }; }
      const w = r.watch;
      const now = w.last || (w.replay ? watch.replayState() : null); // a replay's disruption arrives a moment later
      ctx.state.watch = { id: r.id, label: w.label, from: w.from, to: w.to };
      if (price_eur) ctx.state.fare = price_eur;
      card({ type: 'watch', id: r.id, label: w.label, from: w.from, to: w.to, phase: w.phase, last: w.last, replay: w.replay ? w.capturedAt : null, demo: w.demo || null });
      step(`Watching ${w.label}`, now ? (now.cancelled ? 'It’s cancelled.' : now.arrDelay >= 1 ? `${now.arrDelay} min late right now.` : 'On time right now.') : '', w.replay ? 'Replay of real data' : w.last?.live ? 'live' : 'timetable', !w.replay && !!w.last?.live);
      ctx.watched = { watching: true, train: w.label, from: w.from, to: w.to, late_min: now?.arrDelay ?? null, cancelled: !!now?.cancelled, live: !!w.last?.live, calling_now: w.phase === 'calling' || w.phase === 'rescuing' || !!w.replay, replay: !!w.replay, ...(w.replay ? { note: `Replay of real data captured ${w.capturedAt}: say so. Lotse is calling the traveller in the app now.` } : {}) };
      return ctx.watched;
    },

    async offer_call({ message }) {
      const c = ctx.state.contact;
      if (!c?.name) return { needs_contact: true, note: 'Ask who to tell (name and phone), then call remember.' };
      const msg = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 400);
      if (!msg) return { error: 'Say what the call should tell them.' };
      card({ type: 'call', who: c.name, message: msg });
      step(`Ready to call ${c.name}`, 'Waiting for your tap. I only call after you say yes.');
      return { status: 'needs_confirmation', note: 'The traveller sees a Call button. Do not call again.' };
    },
  };
}

const TOOL_DEFS = [
  ['remember', 'Save facts the traveller told you: who to tell (name, phone), their name, trip parts. Never invent.', { contact_name: { type: 'string' }, contact_phone: { type: 'string' }, traveller_name: { type: 'string' }, legs: { type: 'array', items: { type: 'object', properties: { mode: { type: 'string', enum: ['flight', 'train', 'ferry', 'bus', 'stay'] }, from: { type: 'string' }, to: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' }, number: { type: 'string' } } } } }],
  ['find_trains', 'Real trains between two places (station or city names), live where operators share it.', { from: { type: 'string' }, to: { type: 'string' }, after: { type: 'string', description: 'ISO time, optional' } }, ['from', 'to']],
  ['find_stays', 'Places to sleep near the traveller ("me") or near a named place.', { near: { type: 'string' } }],
  ['flight_rights', 'EU 261 money and care for a cancelled or delayed flight. Distance is measured in code.', { from: { type: 'string' }, to: { type: 'string' }, cancelled: { type: 'boolean' }, arrival_delay_min: { type: 'number' }, reroute_arrival_delay_min: { type: 'number' }, notice_days: { type: 'number' }, cause: { type: 'string', enum: ['unknown', 'extraordinary', 'airline'] }, night_needed: { type: 'boolean' } }, ['from', 'to']],
  ['train_rights', 'Rail compensation (2021/782, with Deutsche Bahn and ÖBB rules). Delay at the final stop. Pass only what the traveller said or the ticket shows; leave the rest out.', { delay_min: { type: 'number' }, price_eur: { type: 'number' }, night_needed: { type: 'boolean' }, operator: { type: 'string', enum: ['db', 'oebb', 'other'] }, train_types: { type: 'array', items: { type: 'string' }, description: 'e.g. ["ICE"], ["REX"], ["RJ","S"]' }, ticket_kind: { type: 'string', enum: ['single', 'deutschlandticket', 'season_local', 'season_long', 'bahncard100', 'klimaticket'] }, travel_class: { type: 'number', enum: [1, 2] }, cause: { type: 'string', enum: ['unknown', 'weather', 'natural_disaster', 'trespass', 'strike', 'operator'] }, refunded: { type: 'boolean' }, missed_connection: { type: 'boolean' }, through_ticket: { type: 'boolean' } }, ['delay_min']],
  ['ferry_rights', 'Ferry passenger rights (1177/2010).', { cancelled: { type: 'boolean' }, departure_delay_min: { type: 'number' }, arrival_delay_min: { type: 'number' }, crossing_min: { type: 'number' }, price_eur: { type: 'number' }, weather: { type: 'boolean' }, night_needed: { type: 'boolean' } }],
  ['bus_rights', 'Bus and coach rights (181/2011). Give distance_km or from and to.', { from: { type: 'string' }, to: { type: 'string' }, distance_km: { type: 'number' }, cancelled: { type: 'boolean' }, departure_delay_min: { type: 'number' }, choice_offered: { type: 'boolean' }, trip_over_3h: { type: 'boolean' }, night_needed: { type: 'boolean' }, price_eur: { type: 'number' }, severe_weather: { type: 'boolean' } }],
  ['bag_deadline', 'Deadline and steps for a delayed or damaged checked bag (Montreal Convention).', { kind: { type: 'string', enum: ['delayed', 'damaged'] }, date: { type: 'string', description: 'YYYY-MM-DD the bag reached them, or today' } }],
  ['flight_status', 'Live status of a flight by number and date, if switched on.', { number: { type: 'string' }, date: { type: 'string' } }, ['number']],
  ['prepare_claim', 'Write the claim from the last rights result. Never sends it.', { addressee: { type: 'string' } }],
  ['watch_train', 'Watch the traveller’s train on live operator data. If it runs 20+ min late, is cancelled or a connection breaks, Lotse finds a faster way and calls the traveller in the app to ask. Give the train number (e.g. ICE 126) with from and to, or from, to and departure time. demo=true picks a real train that is late right now, for showing the rescue.', { train: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, time: { type: 'string', description: 'HH:MM departure, local' }, price_eur: { type: 'number' }, demo: { type: 'boolean' } }],
  ['offer_call', 'Offer to call the saved contact with this message. Shows a Call button; the traveller must tap it.', { message: { type: 'string' } }, ['message']],
].map(([name, description, properties, required = []]) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } }));

const CONVERSE = `## This conversation
You are talking with the traveller in the Lotse app, by voice or text. They describe what happened in their own words.
- Work out the facts from what they say and from earlier messages. Never ask for something they already told you.
- Use tools for anything factual: trains, places to sleep, rights and money, the claim, the call.
- If one fact you need is missing, ask ONE short question and stop. Offer 2 to 4 quick answers when they fit.
- When the traveller tells you a train they're on or about to take, start watch_train straight away: that is how you catch problems before they notice. If it's already late, the rescue call starts on its own; say so briefly.
- When something has gone wrong, carry it through: alternatives, what's owed, a bed if needed, the claim, then offer to tell their contact (ask who if you don't know).
- The app shows your tool results as cards. Don't repeat card details; say what to do next in 1 to 3 short sentences.
- Reply with JSON only: {"reply":"...","quick":["optional short answers"]}`;

async function grokTurn(ctx, history, text) {
  const tools = makeTools(ctx);
  const base = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
  const known = JSON.stringify({ contact: ctx.state.contact || null, name: ctx.state.name || null, trip: ctx.state.trip?.legs || [], lastRights: ctx.state.lastRights ? ctx.state.lastRights.title : null, hasLocation: !!ctx.where, today: new Date().toISOString().slice(0, 16) });
  const messages = [
    { role: 'system', content: RULEBOOK + '\n\n' + CONVERSE + '\n\nWhat you already know: ' + known },
    ...history.slice(-12).map(m => ({ role: m.role === 'lotse' ? 'assistant' : 'user', content: String(m.text || '').slice(0, 1500) })),
    { role: 'user', content: text },
  ];
  const failures = {};
  const results = []; // what the tools really returned this turn: the only source of money and "live"
  let corrected = 0;
  for (let i = 0; i < 10; i++) {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.XAI_API_KEY },
      body: JSON.stringify({ model: process.env.MODEL || 'grok-4.20-0309-non-reasoning', messages, tools: TOOL_DEFS, tool_choice: 'auto' }),
      signal: AbortSignal.timeout(45000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Grok HTTP ' + r.status);
    const msg = j.choices?.[0]?.message;
    if (!msg) throw new Error('Grok sent no message');
    messages.push(msg);
    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        const name = tc.function?.name;
        let result;
        try {
          const args = JSON.parse(tc.function.arguments || '{}');
          result = !tools[name] ? { error: 'Unknown tool' } : (failures[name] || 0) >= 2 ? { error: 'This tool failed twice and is off for this turn.' } : await tools[name](args);
        } catch (e) { result = { error: 'Tool failed: ' + e.message }; }
        if (result?.error) failures[name] = (failures[name] || 0) + 1;
        results.push(JSON.stringify(result || {}));
        messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(result).slice(0, 6000) });
      }
      continue;
    }
    const raw = msg.content || '';
    const m = raw.match(/\{[\s\S]*\}/);
    let out;
    try { const o = JSON.parse(m ? m[0] : raw); out = { reply: String(o.reply || '').slice(0, 1500), quick: (o.quick || []).slice(0, 4).map(String) }; }
    catch { out = { reply: raw.slice(0, 1500), quick: [] }; }
    const wrong = unsupported(out.reply, results);
    if (wrong && corrected < 2) { // send it back once or twice, never to the traveller
      corrected++;
      messages.push({ role: 'user', content: `System check, not from the traveller: your reply ${wrong}. Rewrite it using only what the tools returned. Same JSON format.` });
      continue;
    }
    if (wrong) out.reply = 'I can’t say an amount or a live status for that yet. Tell me the fare, or the train number, and I’ll check it.';
    return out;
  }
  return { reply: 'I took too many steps on that. Tell me again in one sentence and I’ll pick it up.', quick: [] };
}

// A reply may only name euro amounts a tool worked out, and may only say "live" when a tool
// returned live data. Grok writes the words; the numbers and the live status come from code.
function unsupported(reply, results) {
  const facts = results.join(' ');
  const known = new Set();
  for (const n of facts.match(/\d+(?:\.\d+)?/g) || []) { const v = Number(n); known.add(String(v)); known.add(v.toFixed(2)); }
  const said = [...reply.matchAll(/€\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:€|EUR\b|euros?\b)/gi)].map(x => Number((x[1] || x[2]).replace(',', '.')));
  const bad = said.filter(v => !known.has(String(v)) && !known.has(v.toFixed(2)));
  if (bad.length) return `names €${bad.join(', €')}, which no tool worked out`;
  if (/\blive\b/i.test(reply) && !/"live":true|"source":"live"/.test(facts)) return 'says "live", but no tool returned live data';
  return null;
}

// ---------- Offline brain: reads facts from plain language ----------
const WORDNUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5 };
const STOP = '(?=\\s+(?:was|is|are|has|have|got|at|on|in|and|but|because|cancel|delay|late|today|tomorrow|tonight|this|it|the|which|that|just)\\b|[,.!?;]|$)';
const titled = s => s.trim().replace(/\s+/g, ' ').replace(/\b([a-zà-ÿ])/g, c => c.toUpperCase()).replace(/\b(Van|Der|De|Den|Am|An|La|Le|Del|Upon|On)\b/g, w => w.toLowerCase());

function readFacts(text, asked) {
  const t = ' ' + text + ' ';
  const f = {};
  const low = t.toLowerCase();
  if (/bag|luggage|suitcase/.test(low) && /lost|missing|didn.?t|did not|not (?:come|arrive)|hasn.?t|damaged|broken|delayed|late/.test(low)) f.mode = 'bag';
  else if (/ferry|sailing|\bboat\b|crossing/.test(low)) f.mode = 'ferry';
  else if (/\bbus\b|coach|flixbus/.test(low)) f.mode = 'bus';
  else if (/flight|plane|airline|airport|boarding|\bfly\b|flying/.test(low)) f.mode = 'flight';
  else if (/train|\bice\b|railjet|platform|railway|connection|\bdb\b|öbb/.test(low)) f.mode = 'train';
  else if (/hotel|room|hostel|bed\b|sleep|place to stay|overbook/.test(low)) f.mode = 'stay';
  const route = t.match(new RegExp(`\\bfrom\\s+([a-zà-ÿ][a-zà-ÿ' .-]*?)\\s+to\\s+([a-zà-ÿ][a-zà-ÿ' .-]*?)${STOP}`, 'i'));
  const bareRoute = asked === 'route' && text.trim().match(/^([a-zà-ÿ][a-zà-ÿ' .-]*?)\s+(?:to|→|-)\s+([a-zà-ÿ][a-zà-ÿ' .-]*?)[.!?]*$/i);
  if (route) { f.from = titled(route[1]); f.to = titled(route[2]); }
  else if (bareRoute) { f.from = titled(bareRoute[1]); f.to = titled(bareRoute[2]); }
  else if (asked === 'route' && /^[a-zà-ÿ' .-]{2,40}$/i.test(text.trim())) { f.place = titled(text.replace(/[.!?]/g, '')); }
  else {
    const to = t.match(new RegExp(`\\b(?:to|for)\\s+([A-ZÀ-Ý][a-zà-ÿ'.-]+(?:\\s(?:van|der|de|am|an|la|le)?\\s?[A-ZÀ-Ý][a-zà-ÿ'.-]+)*)${STOP}`));
    if (to) f.to = to[1].trim();
    const fr = t.match(new RegExp(`\\bfrom\\s+([A-ZÀ-Ý][a-zà-ÿ'.-]+(?:\\s[A-ZÀ-Ý][a-zà-ÿ'.-]+)*)${STOP}`));
    if (fr) f.from = fr[1].trim();
  }
  const tn = t.match(/\b(ICE|ECE|EC|IC|RJX|RJ|NJ|EN|TGV|THA|EST|FLX|IR|RE|RB)\s?(\d{1,5})\b/i);
  if (tn) { f.trainNo = `${tn[1].toUpperCase()} ${tn[2]}`; f.mode = 'train'; }
  const clock = t.match(/\b([01]?\d|2[0-3])[:.h]([0-5]\d)\b/);
  if (clock) f.time = `${clock[1].padStart(2, '0')}:${clock[2]}`;
  if (/\b(watch|keep an eye|monitor|track|follow)\b|\bi'?m (?:on|taking|catching|in)\b|\bi(?:'ll| will)? take\b|\bmy train leaves\b/.test(low)) f.watch = true;
  if (/\bdemo\b|show me a rescue|real late train|watch a late train|late train for me/.test(low)) f.demo = true;
  if (/cancel/.test(low)) f.cancelled = true;
  let mins = null;
  const h = low.match(/(\d+(?:[.,]\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)\s*(?:and a half\s*)?(?:h|hr|hrs|hours?|stunden?)\b/);
  const m = low.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  if (/half an hour/.test(low)) mins = 30;
  if (h) { const n = WORDNUM[h[1]] ?? parseFloat(h[1].replace(',', '.')); mins = Math.round(n * 60 + (/and a half/.test(h[0]) ? 30 : 0)); }
  if (m) mins = (mins || 0) + Number(m[1]);
  if (mins != null && /late|delay|behind|wait/.test(low)) f.delayMin = mins;
  else if (mins != null && asked === 'delay') f.delayMin = mins;
  const price = t.match(/(?:€|eur(?:o|os)?\s?)(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:€|eur\b|euros?\b)/i);
  if (price) f.priceEur = parseFloat((price[1] || price[2]).replace(',', '.'));
  if (/storm|weather|wind|fog|snow|ice\b|waves/.test(low)) f.weather = true;
  if (/overnight|tonight|stuck|stranded|no more (?:trains|connections|buses|ferries)|nowhere to sleep|need a (?:bed|hotel|room)/.test(low)) f.nightNeeded = true;
  if (f.mode === 'bag') f.bagKind = /damaged|broken|ripped|cracked/.test(low) ? 'damaged' : 'delayed';
  const who = t.match(/\b(?:[Cc]all|[Tt]ell|[Tt]ext|[Ii]nform|[Rr]ing|[Ll]et)\s+(?:my\s+(?:wife|husband|partner|mum|mom|dad|friend|boss)\s+)?([A-Z][a-zà-ÿ]+)\b/);
  if (who && !/^(Me|Him|Her|Them|Lotse|The|My)$/.test(who[1])) f.contactName = who[1];
  const phone = t.match(/\+?\d[\d\s-]{7,}\d/);
  if (phone) f.contactPhone = phone[0].replace(/[\s-]+/g, ' ').trim();
  // names come in any case ("poli +380…", "tell anna"); skip words that aren't names
  const NOTNAME = /^(me|him|her|them|my|the|someone|somebody|everyone|lotse|you|us|it|its|it's|a|an|and|or|is|at|on|to|of|number|phone|name|names|call|tell|text|ring|inform|let|know|please|yes|yeah|yep|ok|okay|sure|no|nope|thanks|thank|friend|wife|husband|partner|mum|mom|dad|boss|his|their|that|this|just|did|i|i'm|im|already|told|gave|said|here|there|whatsapp|mobile|cell|on|via)$/i;
  const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  if (!f.contactName) {
    const m2 = t.match(/\b(?:call|tell|text|inform|ring)\s+(?:my\s+[a-z]+\s+)?([a-zà-ÿ][a-zà-ÿ'-]+)\b/i);
    if (m2 && !NOTNAME.test(m2[1])) f.contactName = cap(m2[1]);
  }
  if (!f.contactName && (phone || asked === 'tell' || asked === 'name') && !/^\s*(no|nope|nah|not really|nein)\b|\?|^\s*(how|what|why|when|where|which|who|can|could|is|are|do|does|will|should|my|i)\b/i.test(text)) {
    const rest = text.replace(phone ? phone[0] : '', ' ').replace(/[,.;:!?()]/g, ' ').split(/\s+/).filter(w => w && !NOTNAME.test(w) && /^[a-zà-ÿ][a-zà-ÿ'-]*$/i.test(w));
    if (rest.length >= 1 && rest.length <= 2) f.contactName = rest.map(cap).join(' ');
  }
  if (/\b(call|tell|text|inform|let .* know)\b/i.test(low)) f.wantsCall = true;
  if (/^\s*(yes|yeah|yep|sure|ok|okay|please do|do it|ja)\b/i.test(text)) f.yes = true;
  if (/^\s*(no|nope|nah|not really|nein)\b/i.test(text)) f.no = true;
  if (/don.?t know|not sure|no idea|skip/i.test(low)) f.unknown = true;
  const bare = text.trim().match(/^(\d+(?:[.,]\d+)?)$/);
  if (bare) f.bare = parseFloat(bare[1].replace(',', '.'));
  if (/\b(under|less than) 4/i.test(low)) f.crossingMin = 180; else if (/4\s*(?:to|-|–)\s*8/.test(low)) f.crossingMin = 360; else if (/8\s*(?:to|-|–)\s*24/.test(low)) f.crossingMin = 720;
  if (/they offered|offered (?:me )?(?:a|the) (?:next|another)|refund offered/i.test(low)) f.choiceOffered = true;
  if (/(didn.?t|did not|no one) offer|nothing offered|offered nothing/i.test(low)) f.choiceOffered = false;
  if (/longer than 250|over 250|more than 250/i.test(low)) f.long = true;
  if (/shorter than 250|under 250|less than 250/i.test(low)) f.long = false;
  return f;
}

async function offlineTurn(ctx, text) {
  const T = makeTools(ctx);
  const S = ctx.state;
  const c0 = S.case || {};
  const f = readFacts(text, c0.asked);
  const prevAsked = c0.asked;
  const ask = (slot, reply, quick = []) => { S.case.asked = slot; return { reply, quick }; };

  // contact details can arrive at any time
  if (f.contactName || f.contactPhone) await T.remember({ contact_name: f.contactName, contact_phone: f.contactPhone });

  // a train to watch (or the stage demo): live data finds the facts, so ask for nothing else
  if (f.demo) S.case = { mode: 'watch', demo: true };
  else if ((f.watch && (f.trainNo || f.time || !/late|delay|cancel|missed|stuck/i.test(text))) || (f.trainNo && (f.from || f.to || c0.mode !== 'watch'))) S.case = { mode: 'watch', trainNo: f.trainNo || null, time: f.time || null };
  if (S.case?.mode === 'watch' && S.case !== c0) {
    const c = S.case;
    for (const k of ['from', 'to', 'priceEur']) if (f[k] !== undefined) c[k] = f[k];
    return watchTurn(ctx, T, c);
  }
  if (c0.mode === 'watch' && !c0.done) {
    const c = S.case = { ...c0, asked: null };
    if (c0.asked === 'route' && f.place) { if (!c.from) c.from = f.place; else c.to = f.place; }
    for (const k of ['from', 'to', 'trainNo', 'time', 'priceEur']) if (f[k] !== undefined) c[k] = f[k];
    if (c.from || c.to || c.trainNo || c.time) return watchTurn(ctx, T, c);
  }

  // a new problem starts a new case
  const problem = f.mode && f.mode !== 'stay' && (f.mode === 'bag' || f.cancelled || f.delayMin != null || /late|delay|cancel|missed|lost|stuck|strike|stranded|overbook|denied/i.test(text));
  if (problem && f.mode !== c0.mode) S.case = { mode: f.mode };
  else if (f.mode === 'stay' && !c0.mode) S.case = { mode: 'stay' };
  else S.case = { ...c0 };
  const c = S.case;

  // answers to the last question
  if (c.asked === 'delay' && f.bare != null) f.delayMin = Math.round(f.bare < 15 ? f.bare * 60 : f.bare);
  if (c.asked === 'price' && f.bare != null) f.priceEur = f.bare;
  if (c.asked === 'price' && f.unknown) c.priceUnknown = true;
  if (c.asked === 'weather') { if (f.yes) f.weather = true; if (f.no) c.weather = false; }
  if (c.asked === 'offered') { if (f.yes || /offered/i.test(text) && !/didn|not|no one/i.test(text)) f.choiceOffered = true; if (f.no || /didn|not|no one/i.test(text)) f.choiceOffered = false; }
  if (c.asked === 'route' && f.place) { if (c.to && !c.from) f.from = f.place; else if (c.from && !c.to) f.to = f.place; else f.to = f.place; }
  if (c.asked === 'long') { if (f.yes) f.long = true; if (f.no) f.long = false; }
  if (c.asked === 'cancelled') { if (f.yes) f.cancelled = true; if (f.no) c.cancelled = false; }
  if (c.asked === 'tell' && f.no) { c.callDone = true; c.asked = null; return { reply: 'Okay, I won’t tell anyone. Ask me anything else about your trip.', quick: [] }; }
  for (const k of ['from', 'to', 'cancelled', 'delayMin', 'priceEur', 'weather', 'nightNeeded', 'bagKind', 'crossingMin', 'choiceOffered', 'long']) if (f[k] !== undefined) c[k] = f[k];
  c.asked = null;

  // follow-up: telling someone
  if (c.done && (f.wantsCall || f.contactName || ((prevAsked === 'tell' || prevAsked === 'name') && (f.yes || f.contactName || f.contactPhone)) || (f.yes && c.offeredTell))) return tellSomeone(ctx, T, c);
  if (/booking site|booking\.com|airbnb|the hotel has no|overbooked/i.test(text) && (c.mode === 'stay' || !c.mode)) return bookingLetter(ctx, c);

  if (!c.mode) return general(ctx, T, text, f);

  if (c.mode === 'flight') {
    if (!c.from || !c.to) return ask('route', 'Where was the flight from and to?', ['Berlin to Amsterdam', 'Vienna to London']);
    if (!c.cancelled && c.delayMin == null) return ask('cancelled', 'Was it cancelled, or how late will you arrive?', ['Cancelled', '3 hours late', '1 hour late']);
    if (c.cancelled) await T.find_trains({ from: c.from, to: c.to });
    await T.flight_rights({ from: c.from, to: c.to, cancelled: !!c.cancelled, arrival_delay_min: c.delayMin, night_needed: c.nightNeeded });
    await T.prepare_claim({});
    return finish(ctx, T, c, ctx.chosen ? `Take the ${ctx.chosen.departure} ${ctx.chosen.name}: it gets you to ${ctx.chosen.to} at ${ctx.chosen.arrival}. Ask the airline to cover it, or buy it and claim it back. Your claim is ready to check.` : 'I couldn’t find a train, but here’s what the airline owes you and your claim.');
  }
  if (c.mode === 'train') {
    if (c.delayMin == null) return ask('delay', 'How late will you get to your final stop?', ['30 min', '1 hour', '2 hours', 'Cancelled']);
    if (c.priceEur == null && !c.priceUnknown && c.delayMin >= 60) return ask('price', 'What did the ticket cost? Compensation is a share of the fare.', ['€30', '€80', 'I don’t know']);
    if (c.from && c.to) await T.find_trains({ from: c.from, to: c.to });
    await T.train_rights({ delay_min: c.delayMin, price_eur: c.priceEur, night_needed: c.nightNeeded });
    if (c.delayMin >= 60 && c.priceEur) await T.prepare_claim({});
    return finish(ctx, T, c, c.delayMin >= 60 ? (c.priceEur ? 'Here’s what the railway owes you, and your claim is ready to check.' : 'Send me the fare when you have it and I’ll work out the amount.') : 'Under an hour late pays nothing yet. If it gets worse, tell me.');
  }
  if (c.mode === 'ferry') {
    if (!c.cancelled && c.delayMin == null) return ask('cancelled', 'Was the sailing cancelled, or how late is it?', ['Cancelled', '2 hours late', '4 hours late']);
    if (c.weather === undefined) return ask('weather', 'Was it because of the weather?', ['Yes', 'No', 'Not sure']);
    if (!c.crossingMin) return ask('crossing', 'How long is the crossing normally?', ['Under 4 hours', '4 to 8 hours', '8 to 24 hours']);
    if (c.priceEur == null && !c.priceUnknown && !c.weather) return ask('price', 'What did the ticket cost?', ['€60', '€150', 'I don’t know']);
    await T.ferry_rights({ cancelled: !!c.cancelled, departure_delay_min: c.cancelled ? null : c.delayMin, arrival_delay_min: c.delayMin, crossing_min: c.crossingMin, price_eur: c.priceEur, weather: !!c.weather, night_needed: c.nightNeeded });
    await T.prepare_claim({});
    return finish(ctx, T, c, c.weather ? 'Weather means no compensation, but you still get another sailing or your money back, and meals while you wait.' : 'Here’s what the ferry line owes you. Your claim is ready to check.');
  }
  if (c.mode === 'bus') {
    if (!c.cancelled && c.delayMin == null) return ask('cancelled', 'Was the bus cancelled, or how late is it leaving?', ['Cancelled', '1 hour late', '3 hours late']);
    if (c.long === undefined && !(c.from && c.to)) return ask('long', 'Is the whole trip longer than 250 km? EU bus rights start there.', ['Yes', 'No', 'Not sure']);
    if (c.choiceOffered === undefined && (c.cancelled || c.delayMin > 120)) return ask('offered', 'Did they offer you the next bus or a refund?', ['They offered', 'They didn’t']);
    if (c.priceEur == null && !c.priceUnknown && c.choiceOffered === false) return ask('price', 'What did the ticket cost?', ['€25', '€60', 'I don’t know']);
    await T.bus_rights({ from: c.from, to: c.to, distance_km: c.from && c.to ? undefined : (c.long === false ? 100 : 300), cancelled: !!c.cancelled, departure_delay_min: c.delayMin, choice_offered: c.choiceOffered, trip_over_3h: true, night_needed: c.nightNeeded, price_eur: c.priceEur });
    await T.prepare_claim({});
    return finish(ctx, T, c, 'Here’s what the bus company has to do for you.');
  }
  if (c.mode === 'bag') {
    await T.bag_deadline({ kind: c.bagKind, date: new Date().toISOString().slice(0, 10) });
    await T.prepare_claim({ addressee: 'the airline' });
    return finish(ctx, T, c, c.bagKind === 'damaged' ? 'Complain in writing within 7 days. Your claim is ready to check.' : 'Report it at the airline desk before you leave the airport and get a file reference. Keep receipts for anything you buy.');
  }
  if (c.mode === 'stay') {
    const near = c.to || (ctx.where ? 'me' : null);
    const r = await T.find_stays({ near: near || 'me' });
    c.done = true;
    if (r.needs_location) return { reply: 'Share your location and I’ll find the closest places to sleep.', quick: [] };
    return { reply: 'Here are the closest places to sleep. Prices and free rooms aren’t on the map, so call them. Tap Call.', quick: ['Write to my booking site'] };
  }
  return general(ctx, T, text, f);
}

async function watchTurn(ctx, T, c) {
  if (!c.demo && (!c.from || !c.to)) { c.asked = 'route'; return { reply: `Which station do you leave from, and where are you going?`, quick: ['Köln to Amsterdam', 'Berlin to Hamburg', 'Frankfurt to Munich'] }; }
  if (!c.demo && !c.trainNo && !c.time) { c.asked = 'time'; return { reply: 'Which train is it? The number on your ticket, or when it leaves.', quick: ['ICE 126', '14:08'] }; }
  const r = await T.watch_train({ train: c.trainNo, from: c.from, to: c.to, time: c.time, price_eur: c.priceEur, demo: !!c.demo });
  c.done = true;
  if (r.error) { c.done = false; c.asked = 'route'; return { reply: r.error, quick: [] }; }
  const who = ctx.state.contact?.name;
  if (r.calling_now) return { reply: `${r.train} is already ${r.cancelled ? 'cancelled' : `${r.late_min} min late`}${r.replay ? ' in this replay' : ''}. I’m calling you now with what to do.`, quick: [] };
  return { reply: `I’m watching ${r.train} to ${r.to}. It’s ${r.late_min >= 1 ? `${r.late_min} min late` : 'on time'} right now${r.live ? ', on live data' : ', but there’s no live data for this train, only the timetable'}. If it runs ${watch.THRESHOLD}+ min late or is cancelled, I’ll call you here with a faster way${who ? ` and tell ${who}` : ''}.`, quick: who ? [] : ['Tell Sam, +49 151 0000 0000'] };
}

function bookingLetter(ctx, c) {
  c.done = true;
  ctx.cards.push({ type: 'claim', to: 'your booking site', text: `Hello,\n\nI arrived at my booked accommodation and they had no room for me. Please find me a comparable room nearby tonight or cover the difference in price, and refund this booking.\n\nBooking reference: \n\nKind regards${ctx.state.name ? ',\n' + ctx.state.name : ''}` });
  events.emit(ctx.id, 'step', { label: 'Wrote to your booking site', detail: 'No EU law covers this, but booking sites usually have to rehouse you.' });
  return { reply: 'Here’s a message for your booking site. Add your booking reference and send it. Want me to find a bed nearby meanwhile?', quick: ['Find me a bed'] };
}

async function finish(ctx, T, c, reply) {
  c.done = true;
  if (c.nightNeeded && ctx.where) await T.find_stays({ near: 'me' });
  if (ctx.state.contact?.name) {
    const msg = ctx.chosen ? `${ctx.state.name || 'The traveller'}’s ${c.mode} was disrupted. New plan: the ${ctx.chosen.departure} ${ctx.chosen.name}, arriving ${ctx.chosen.to} at ${ctx.chosen.arrival}.` : `${ctx.state.name || 'The traveller'}’s ${c.mode} was disrupted. They’re sorting it out and will be later than planned.`;
    await T.offer_call({ message: msg });
    return { reply, quick: [] };
  }
  if (c.mode === 'bag') return { reply, quick: [] };
  c.offeredTell = true;
  c.asked = 'tell';
  return { reply: reply + ' Should I tell someone you’ll be late?', quick: ['Tell Sam, +49 151 0000 0000', 'No thanks'] };
}

async function tellSomeone(ctx, T, c) {
  if (!ctx.state.contact?.name && ctx.state.contact?.phone) { c.asked = 'name'; return { reply: `Got the number, ${ctx.state.contact.phone}. What’s their name?`, quick: [] }; }
  if (!ctx.state.contact?.name) { c.asked = 'tell'; return { reply: 'Who should I tell? Give me a name and a phone number.', quick: [] }; }
  const msg = ctx.chosen ? `${ctx.state.name || 'The traveller'}’s ${c.mode} was disrupted. New plan: the ${ctx.chosen.departure} ${ctx.chosen.name}, arriving at ${ctx.chosen.arrival}.` : `${ctx.state.name || 'The traveller'}’s ${c.mode} was disrupted. They’ll be later than planned.`;
  await T.offer_call({ message: msg });
  c.offeredTell = false;
  return { reply: `Here’s what I’ll tell ${ctx.state.contact.name}. Change it if you like, then tap Call.`, quick: [] };
}

async function general(ctx, T, text, f) {
  if (f.from && f.to && /train|get (?:to|from)|how do i|route|connection/i.test(text)) {
    await T.find_trains({ from: f.from, to: f.to });
    return { reply: ctx.chosen ? `The ${ctx.chosen.departure} ${ctx.chosen.name} gets there first, at ${ctx.chosen.arrival}.` : 'Here are the trains I found.', quick: [] };
  }
  if (/sleep|hotel|hostel|bed|room|stay/i.test(text)) {
    const r = await T.find_stays({ near: f.to || 'me' });
    if (r.needs_location) return { reply: 'Share your location and I’ll find the closest places to sleep.', quick: [] };
    return { reply: 'Here are the closest places to sleep.', quick: [] };
  }
  return { reply: 'Tell me what happened, like “my flight from Berlin to Amsterdam was cancelled” or “my train is 2 hours late”. I can also find trains between two places or a bed near you. Open questions come on once the Grok key is added.', quick: ['My flight was cancelled', 'My train is late', 'I need a bed tonight'] };
}

// ---------- One turn ----------
async function run({ id, text, history = [], state = {}, where = null }) {
  const ctx = { id, state: JSON.parse(JSON.stringify(state || {})), where, cards: [], chosen: null, lastRights: null };
  ctx.chosen = ctx.state.chosen || null; // the plan from an earlier turn, for follow-ups like "tell Sam"
  const useGrok = present('XAI_API_KEY');
  events.emit(id, 'start', { brain: useGrok ? 'grok' : 'offline' });
  let out;
  try {
    out = useGrok ? await grokTurn(ctx, history, text) : await offlineTurn(ctx, text);
  } catch (e) {
    events.emit(id, 'step', { label: 'Grok didn’t answer, so I switched to offline mode', detail: e.message });
    ctx.cards = [];
    out = await offlineTurn(ctx, text);
  }
  const reply = { text: out.reply, quick: out.quick || [], cards: ctx.cards, state: ctx.state, brain: useGrok ? 'grok' : 'offline' };
  events.emit(id, 'reply', reply);
  return reply;
}

module.exports = { run };
