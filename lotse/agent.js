const fs = require('fs');
const path = require('path');
const { loadEnv, present } = require('./env');
const tools = require('./tools');
const brain = require('./brain');
const sessionStore = require('./session');
const memory = require('./memory');
const grokbot = require('./grokbot');
const events = require('./events');

loadEnv();

const trip = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'demo-trip.json'), 'utf8'));
// The rulebook comes first, so it outranks the run instructions and anything a traveller pastes.
const rulebook = fs.readFileSync(path.join(__dirname, 'prompts', 'rules.md'), 'utf8');
const system = rulebook + '\n\n' + fs.readFileSync(path.join(__dirname, 'prompts', 'system.md'), 'utf8');

function newId() {
  // random, so session ids can't be guessed
  return 's' + require('crypto').randomBytes(9).toString('hex');
}

// Memory across sessions is off unless LOTSE_MEMORY=1: on a shared server every visitor
// would otherwise feed the same demo traveller's memory.
const memoryOn = () => process.env.LOTSE_MEMORY === '1';

async function runDemo({ confirmCall = false, useGrok = true, userMessage, id } = {}) {
  const ctx = {
    trip,
    confirmCall,
    useGrok: useGrok && present('XAI_API_KEY'),
    routes: [],
  };
  const session = {
    id: id || newId(),
    tripId: trip.id,
    startedAt: new Date().toISOString(),
    brain: ctx.useGrok ? 'grok' : 'offline',
    confirmCall,
    steps: [],
    messages: [],
    summary: null,
    watch: null,
  };

  ctx.sessionId = session.id;
  events.emit(session.id, 'start', { brain: session.brain, trip: trip.label });
  session.watch = await grokbot.wake({
    type: 'trip_problem',
    tripId: trip.id,
    sessionId: session.id,
    flight: trip.flight.status,
  });

  const remembered = memoryOn() ? memory.read(trip.traveller) : '';
  const messages = [
    { role: 'system', content: system + (remembered ? '\n\nTraveller memory:\n' + remembered : '') },
    {
      role: 'user',
      content: userMessage ? `${userMessage}\n\n(Sample trip on file: ${trip.traveller}, flight ${trip.flight.from} to ${trip.flight.to}, cancelled. Contact: ${trip.contact}. Do not call anyone: the app asks the traveller first.)` : `${trip.traveller}'s flight ${trip.flight.from} to ${trip.flight.to} is cancelled. Get them to Amsterdam, say what is owed, check the hotel duty, and tell ${trip.contact} only if I confirm the call. confirmCall=${confirmCall}`,
    },
  ];

  const failures = {}; // a tool that fails twice is cut off (rulebook 14, enforced here too)
  for (let i = 0; i < 12; i++) {
    let msg;
    try {
      msg = await brain.think(messages, ctx);
    } catch (e) {
      session.steps.push({ type: 'brain_fallback', error: String(e.message || e) });
      ctx.useGrok = false;
      session.brain = 'offline-after-grok-error';
      msg = await brain.think(messages, ctx);
    }
    messages.push(msg);
    if (msg.tool_calls && msg.tool_calls.length) {
      for (const tc of msg.tool_calls) {
        let args = {};
        let result;
        try {
          args = JSON.parse(tc.function.arguments || '{}');
          result = (failures[tc.function.name] || 0) >= 2
            ? { error: 'This tool failed twice and is now off for this run. Use a fallback or say it is unavailable.' }
            : await tools.run(tc.function.name, args, ctx);
        } catch (e) {
          result = { error: 'Tool failed: ' + String(e.message || e) };
        }
        if (result && result.error) failures[tc.function.name] = (failures[tc.function.name] || 0) + 1;
        session.steps.push({ tool: tc.function.name, args, result, why: msg.content || '' });
        events.emit(session.id, 'step', { tool: tc.function.name, why: msg.content || '', result });
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      sessionStore.save({ ...session, messages, ctx: publicCtx(ctx) });
      continue;
    }
    session.summary = msg.content || '';
    session.messages = messages;
    session.finishedAt = new Date().toISOString();
    if (memoryOn()) memory.append(trip.traveller, `Session ${session.id}: ${session.summary.slice(0, 180)}`);
    events.emit(session.id, 'summary', { summary: session.summary, ctx: publicCtx(ctx) });
    sessionStore.save({ ...session, ctx: publicCtx(ctx) });
    return session;
  }
  session.summary = 'Stopped after too many steps.';
  events.emit(session.id, 'summary', { summary: session.summary, ctx: publicCtx(ctx) });
  sessionStore.save(session);
  return session;
}

function publicCtx(ctx) {
  return {
    chosen: ctx.chosen || null,
    air: ctx.air || null,
    hotel: ctx.hotel || null,
    claim: ctx.claim || null,
    call: ctx.call || null,
  };
}

module.exports = { runDemo, trip, newId };
