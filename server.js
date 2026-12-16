// Delay Rescue: a Grok agent with tools. Start: node server.js   then open http://localhost:3000
// Live trains need "npm install" once. Everything else works with no installs.
const http = require('http');
const fs = require('fs');
const path = require('path');
const tools = require('./tools');
const mockBrain = require('./mock-brain');
const langfuse = require('./sponsors/langfuse');

loadEnv();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.MODEL || 'grok-4.7';
const KEY = (process.env.XAI_API_KEY || '').trim();
const MAX_ROUNDS = 12;
const SYSTEM = fs.readFileSync(path.join(__dirname, 'prompts', 'system.md'), 'utf8');

// One call to Grok, or to the free offline brain when Grok is switched off.
async function think(messages, useGrok) {
  if (!useGrok) return { message: mockBrain(messages), usage: null };
  const r = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
    body: JSON.stringify({ model: MODEL, messages, tools: tools.definitions, tool_choice: 'auto', max_tokens: 600 })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Grok error ' + r.status + ': ' + ((j.error && (j.error.message || j.error)) || JSON.stringify(j).slice(0, 200)));
  return { message: j.choices[0].message, usage: j.usage };
}

// Grok doesn't need map coordinates: leaving them out saves tokens (= money).
const forGrok = result => JSON.stringify(result, (k, v) => (k === 'points' ? undefined : v));

// The agent loop: Grok decides, we run the tool, Grok continues, until it is done.
async function rescue(trip, send) {
  const sc = trip.scenario || 'signal';
  const ctx = { scenario: sc, live: sc.startsWith('live'), simulate: sc === 'live-sim' ? 72 : 0, train: trip.train || '' };
  const useGrok = !!KEY && trip.grok === 'true';
  const messages = [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: 'Watch this trip and rescue the traveller if needed:\n' + JSON.stringify({
      traveller: trip.name, from: trip.from, to: trip.to, departure: trip.departure, train: trip.train || undefined,
      ticket_price_eur: Number(String(trip.price).replace(',', '.')), needs_step_free: trip.stepFree === 'true', contact: trip.contact
    }) }
  ];
  let tokens = 0;
  const trace = langfuse.startTrace('delay-rescue', messages[1].content);
  send('mode', {
    brain: useGrok ? 'Grok (' + MODEL + ')' : 'Free test brain' + (KEY ? '' : ' (no API key)'),
    data: ctx.live ? (ctx.simulate ? 'live trains + simulated delay' : 'LIVE trains') : 'sample data',
    sponsors: { grok: useGrok, langfuse: trace.on, apify: !!process.env.APIFY_TOKEN }
  });
  const finish = async summary => {
    send('done', { summary, tokens, cost_usd: estimate(tokens) });
    const r = await trace.end(summary);
    if (trace.on) send('trace', { ok: r.ok, url: trace.url });
  };
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const t0 = new Date().toISOString();
    const { message, usage } = await think(messages, useGrok);
    trace.generation(useGrok ? MODEL : 'free-test-brain', messages.slice(-3), message, usage, t0);
    if (usage) { tokens += usage.total_tokens || 0; send('tokens', { total: tokens, cost_usd: estimate(tokens) }); }
    messages.push(message);
    if (message.content) send('thought', { text: message.content });
    const calls = message.tool_calls || [];
    if (!calls.length) { await finish(message.content || 'Done.'); return; }
    for (const c of calls) {
      let args = {};
      try { args = JSON.parse(c.function.arguments || '{}'); } catch (e) {}
      send('tool', { name: c.function.name, args });
      const s0 = new Date().toISOString();
      const result = await tools.run(c.function.name, args, ctx);
      trace.span(c.function.name, args, result, s0);
      send('result', { name: c.function.name, result });
      messages.push({ role: 'tool', tool_call_id: c.id, content: forGrok(result) });
    }
  }
  await finish('Stopped after ' + MAX_ROUNDS + ' rounds.');
}

// Rough cost: grok-4.7 is $2 per million input and $6 per million output tokens; most tokens here are input.
function estimate(tokens) { return Math.round(tokens * 2.5 / 1e6 * 1000) / 1000; }

const json = (res, data) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = Object.fromEntries(url.searchParams);
  if (url.pathname === '/rescue') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const send = (type, data) => res.write('data: ' + JSON.stringify({ type, ...data }) + '\n\n');
    try { await rescue(p, send); }
    catch (e) { send('error', { message: String(e.message || e) }); }
    res.end();
    return;
  }
  // Live departure board: real trains leaving a station now.
  if (url.pathname === '/departures') {
    try { json(res, { ok: true, ...(await require('./live').departures(p.station)) }); }
    catch (e) { json(res, { ok: false, error: String(e.message || e) }); }
    return;
  }
  // Watch mode: the page asks every minute how the real train is doing.
  if (url.pathname === '/status') {
    try { json(res, { ok: true, ...(await require('./live').checkTrain(p.from, p.to, p.departure, p.train)) }); }
    catch (e) { json(res, { ok: false, error: String(e.message || e) }); }
    return;
  }
  if (url.pathname === '/info') return json(res, { grokAvailable: !!KEY, model: MODEL });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'public', 'index.html')).pipe(res);
}).listen(PORT, () => {
  console.log('\nDelay Rescue is running: open http://localhost:' + PORT);
  console.log(KEY ? 'Grok key found. Grok is used only when you tick "Use Grok" on the page.' : 'No Grok key: free test brain only. Add XAI_API_KEY to .env.');
});

// Reads .env without any extra package.
function loadEnv() {
  const f = path.join(__dirname, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
