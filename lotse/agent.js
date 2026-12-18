const fs = require('fs');
const path = require('path');
const { loadEnv, present } = require('./env');
const tools = require('./tools');
const brain = require('./brain');
const sessionStore = require('./session');
const memory = require('./memory');
const grokbot = require('./grokbot');

loadEnv();

const trip = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'demo-trip.json'), 'utf8'));
const system = fs.readFileSync(path.join(__dirname, 'prompts', 'system.md'), 'utf8');

function newId() {
  return 's' + Date.now().toString(36);
}

async function runDemo({ confirmCall = false, useGrok = true, userMessage } = {}) {
  const ctx = {
    trip,
    confirmCall,
    useGrok: useGrok && present('XAI_API_KEY'),
    routes: [],
  };
  const session = {
    id: newId(),
    tripId: trip.id,
    startedAt: new Date().toISOString(),
    brain: ctx.useGrok ? 'grok' : 'offline',
    confirmCall,
    steps: [],
    messages: [],
    summary: null,
    watch: null,
  };

  session.watch = await grokbot.wake({
    type: 'trip_problem',
    tripId: trip.id,
    sessionId: session.id,
    flight: trip.flight.status,
  });

  const remembered = memory.read(trip.traveller);
  const messages = [
    { role: 'system', content: system + (remembered ? '\n\nTraveller memory:\n' + remembered : '') },
    {
      role: 'user',
      content: userMessage || `${trip.traveller}'s flight ${trip.flight.from} to ${trip.flight.to} is cancelled. Get them to Amsterdam, say what is owed, check the hotel duty, and tell ${trip.contact} only if I confirm the call. confirmCall=${confirmCall}`,
    },
  ];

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
        const args = JSON.parse(tc.function.arguments || '{}');
        const result = await tools.run(tc.function.name, args, ctx);
        session.steps.push({ tool: tc.function.name, args, result, why: msg.content || '' });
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
    memory.append(trip.traveller, `Session ${session.id}: ${session.summary.slice(0, 180)}`);
    sessionStore.save({ ...session, ctx: publicCtx(ctx) });
    return session;
  }
  session.summary = 'Stopped after too many steps.';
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

module.exports = { runDemo, trip };
