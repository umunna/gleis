const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadEnv, present } = require('./env');
loadEnv();
const { status } = require('./credits');
const { runDemo, newId, trip } = require('./agent');
const sessionStore = require('./session');
const events = require('./events');
const voice = require('./voice');
const mcp = require('./mcp');
const mazed = require('./mazed');
const calls = require('./calls');
const rules = require('./rules');
const lookups = require('./lookups');
const guide = require('./guide');
const converse = require('./converse');
const stt = require('./voice-stt');
const watch = require('./watch');

const port = Number(process.env.PORT || 3000);
const WEB = path.join(__dirname, 'web');
const okId = id => /^s[a-z0-9]+$/.test(id);

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(new Error('Too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}
function readBody(req, limit = 1e6) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > limit) { reject(new Error('Too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(new Error('Bad JSON')); } });
    req.on('error', reject);
  });
}

// On a public deploy, set LOTSE_APP_KEY: the app asks for it once, so strangers can't spend
// the Grok credits or trigger calls. Without it (laptop), everything is open.
function keyOk(req) {
  const key = process.env.LOTSE_APP_KEY || '';
  return !key || req.headers['x-lotse-key'] === key;
}
// Simple per-address limit on the routes that cost credits.
const hits = new Map();
function limited(req, max = 40, windowMs = 10 * 60e3) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}
const guarded = fn => async (req, res, url, m) => {
  if (!keyOk(req)) return json(res, 401, { error: 'key', message: 'This Lotse needs the team key.' });
  if (limited(req)) return json(res, 429, { error: 'Slow down: too many requests. Try again in a few minutes.' });
  return fn(req, res, url, m);
};

const num = v => (v === '' || v == null ? null : Number(v));

const routes = [
  ['GET', /^\/healthz$/, (req, res) => json(res, 200, { ok: true })],
  ['GET', /^\/credits$/, (req, res) => json(res, 200, status())],

  // What the app can do right now, so it never promises what isn't switched on.
  ['GET', /^\/config$/, (req, res) => json(res, 200, {
    grok: present('XAI_API_KEY'),
    voice: present('XAI_API_KEY') ? 'xai' : 'browser',
    stt: present('XAI_API_KEY'),
    calls: mazed.mode(),
    flightStatus: present('AERODATABOX_KEY'),
    needsKey: Boolean(process.env.LOTSE_APP_KEY),
    sampleTrip: { label: trip.label, traveller: trip.traveller, contact: trip.contact, from: trip.flight.fromCity, to: trip.flight.toCity },
  })],

  // The deep agent run (flight cancelled). Answers at once; steps arrive on /events/:id.
  ['POST', /^\/case$/, guarded(async (req, res) => {
    const b = await readBody(req);
    const id = newId();
    runDemo({ confirmCall: false, id, userMessage: String(b.text || '').slice(0, 1000) || undefined })
      .catch(e => events.emit(id, 'error', { error: String(e.message || e) }));
    return json(res, 202, { sessionId: id });
  })],
  ['POST', /^\/demo$/, guarded(async (req, res, url) => {
    const confirmCall = url.searchParams.get('confirmCall') === '1';
    if (url.searchParams.get('wait') === '1') return json(res, 200, await runDemo({ confirmCall }));
    const id = newId();
    runDemo({ confirmCall, id }).catch(e => events.emit(id, 'error', { error: String(e.message || e) }));
    return json(res, 202, { sessionId: id, events: `/events/${id}` });
  })],

  ['GET', /^\/events\/(s[a-z0-9]+)$/, (req, res, url, m) => events.stream(m[1], res)],
  ['GET', /^\/session\/([^/]+)$/, (req, res, url, m) => {
    if (!okId(m[1])) return json(res, 400, { error: 'Bad session id' });
    const s = sessionStore.load(m[1]);
    if (!s) return json(res, 404, { error: 'No session' });
    const { messages, ...pub } = s; // the model transcript stays on the server
    return json(res, 200, pub);
  }],

  // The traveller pressed "Call" after reading what Lotse will say: that press is the yes.
  ['POST', /^\/session\/(s[a-z0-9]+)\/call$/, guarded(async (req, res, url, m) => {
    const b = await readBody(req);
    return json(res, 200, await calls.place({ sessionId: m[1], contact: b.contact, message: b.message }));
  })],

  ['POST', /^\/rights$/, async (req, res) => {
    const b = await readBody(req);
    if (b.mode === 'ferry') return json(res, 200, rules.ferryRights({ cancelled: !!b.cancelled, departureDelayMin: num(b.departureDelayMin), arrivalDelayMin: num(b.arrivalDelayMin), crossingMin: num(b.crossingMin), priceEur: num(b.priceEur), weather: !!b.weather, nightNeeded: !!b.nightNeeded }));
    if (b.mode === 'bus') return json(res, 200, rules.busRights({ distanceKm: num(b.distanceKm), cancelled: !!b.cancelled, departureDelayMin: num(b.departureDelayMin), choiceOffered: b.choiceOffered === false || b.choiceOffered === 'no' ? false : true, tripOver3h: !!b.tripOver3h, nightNeeded: !!b.nightNeeded, priceEur: num(b.priceEur), severeWeather: !!b.severeWeather }));
    if (b.mode === 'bag') return json(res, 200, rules.bagDeadline({ kind: b.kind === 'damaged' ? 'damaged' : 'delayed', date: String(b.date || '') }));
    if (b.mode === 'train') {
      const r = rules.railCompensation({ delayMin: num(b.delayMin) || 0, priceEur: num(b.priceEur) });
      const items = [{ label: 'Compensation', value: r.needsPrice ? 'add the fare' : `€${r.owedEur.toFixed(2)}`, owedEur: r.owedEur, rule: r.rule }];
      if (num(b.delayMin) >= 60) items.unshift({ label: 'Carry on later, reroute or refund', value: 'your choice', rule: 'Expected 60+ minutes late: you may choose (Art. 18).' });
      if (b.nightNeeded) items.push({ label: 'A hotel tonight', value: 'yes', rule: 'When a night is needed and it’s physically possible (Art. 20).' });
      return json(res, 200, { mode: 'train', items, owedEur: r.owedEur, source: 'Regulation (EU) 2021/782, rail passenger rights. Delay counts at your destination.' });
    }
    return json(res, 400, { error: 'mode must be ferry, bus, train or bag' });
  }],

  // One turn of the conversation. Answers at once with an id; steps and the reply stream on /events/:id.
  ['POST', /^\/chat$/, guarded(async (req, res) => {
    const b = await readBody(req, 3e5);
    const text = String(b.text || '').trim().slice(0, 2000);
    if (!text) return json(res, 400, { error: 'Say something first.' });
    const where = b.where && isFinite(b.where.lat) && isFinite(b.where.lon) ? { lat: Number(b.where.lat), lon: Number(b.where.lon) } : null;
    const history = Array.isArray(b.history) ? b.history.slice(-12).map(m => ({ role: m.role === 'lotse' ? 'lotse' : 'me', text: String(m.text || '').slice(0, 1500) })) : [];
    const state = b.state && typeof b.state === 'object' ? b.state : {};
    const id = newId();
    converse.run({ id, text, history, state, where }).catch(e => events.emit(id, 'error', { error: String(e.message || e) }));
    return json(res, 202, { id });
  })],

  // Watching a train: start, read, answer the rescue call, check now, stop.
  ['POST', /^\/watch$/, guarded(async (req, res) => {
    const b = await readBody(req, 2e4);
    const contact = b.contact && typeof b.contact === 'object' ? { name: String(b.contact.name || '').slice(0, 40), phone: String(b.contact.phone || '').slice(0, 20) } : null;
    const args = { train: b.train ? String(b.train).slice(0, 20) : null, from: String(b.from || '').slice(0, 80), to: String(b.to || '').slice(0, 80), time: b.time || null, contact, priceEur: num(b.price), name: b.name ? String(b.name).slice(0, 40) : null };
    const r = b.demo === 'replay' ? await watch.startReplay(args) : b.demo ? await watch.startDemo(args) : await watch.start(args);
    return json(res, r.error ? 422 : 200, r);
  })],
  ['GET', /^\/watch\/(s[a-z0-9]+)$/, (req, res, url, m) => { const w = watch.getWatch(m[1]); return w ? json(res, 200, w) : json(res, 404, { error: 'Not watching that trip.' }); }],
  ['POST', /^\/watch\/(s[a-z0-9]+)\/answer$/, guarded(async (req, res, url, m) => { const b = await readBody(req, 2e4); return json(res, 200, await watch.answer(m[1], b.text)); })],
  ['POST', /^\/watch\/(s[a-z0-9]+)\/check$/, guarded(async (req, res, url, m) => json(res, 200, await watch.checkNow(m[1])))],
  ['POST', /^\/watch\/(s[a-z0-9]+)\/stop$/, guarded(async (req, res, url, m) => json(res, 200, watch.stop(m[1])))],

  ['POST', /^\/voice\/stt$/, guarded(async (req, res, url) => {
    const mime = String(req.headers['content-type'] || 'audio/webm').split(';')[0];
    if (!/^audio\/|^video\/(mp4|webm)/.test(mime)) return json(res, 415, { error: 'Send audio.' });
    const buf = await readRaw(req, 15e6);
    if (buf.length < 800) return json(res, 400, { error: 'I didn’t catch that. Hold on a little longer.' });
    return json(res, 200, await stt.transcribe(buf, mime, url.searchParams.get('lang') || ''));
  })],

  ['POST', /^\/ask$/, guarded(async (req, res) => {
    const b = await readBody(req, 2e5);
    const where = b.where && isFinite(b.where.lat) && isFinite(b.where.lon) ? { lat: Number(b.where.lat), lon: Number(b.where.lon) } : null;
    return json(res, 200, await guide.ask({ question: b.question, trip: b.trip, where }));
  })],
  ['POST', /^\/trip\/read$/, guarded(async (req, res) => {
    const b = await readBody(req, 6e6);
    const image = typeof b.image === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(b.image) ? b.image : null;
    return json(res, 200, await lookups.readTrip({ text: b.text || '', image }));
  })],
  ['GET', /^\/trains$/, async (req, res, url) => {
    const from = url.searchParams.get('from'), to = url.searchParams.get('to');
    if (!from || !to) return json(res, 400, { error: 'from and to are needed' });
    return json(res, 200, await lookups.trainsBetween(from, to, url.searchParams.get('after')));
  }],
  ['GET', /^\/stays$/, async (req, res, url) => json(res, 200, await lookups.stays(url.searchParams.get('lat'), url.searchParams.get('lon')))],
  ['GET', /^\/flight-status$/, async (req, res, url) => json(res, 200, await lookups.flightStatus(url.searchParams.get('number') || '', url.searchParams.get('date') || ''))],

  ['POST', /^\/voice\/token$/, guarded(async (req, res) => json(res, 200, await voice.token()))],

  ['POST', /^\/hooks\/call\/(s[a-z0-9]+)$/, async (req, res, url, m) => {
    const secret = process.env.LOTSE_HOOK_SECRET || '';
    if (!secret || url.searchParams.get('key') !== secret) return json(res, 401, { error: 'Bad key' });
    const b = await readBody(req);
    if (watch.hook(m[1], b)) return json(res, 200, { ok: true });
    events.emit(m[1], 'call', { status: b.status || b.event || b.type || 'update', text: b.transcript || b.text || null, speaker: b.speaker || null, simulated: false });
    return json(res, 200, { ok: true });
  }],

  ['POST', /^\/mcp$/, async (req, res) => {
    const token = process.env.LOTSE_MCP_TOKEN || '';
    if (!token) return json(res, 404, { error: 'MCP is off. Set LOTSE_MCP_TOKEN in .env.' });
    if ((req.headers.authorization || '') !== 'Bearer ' + token) return json(res, 401, { error: 'Bad token' });
    const msg = await readBody(req);
    const batch = Array.isArray(msg);
    const out = (await Promise.all((batch ? msg : [msg]).map(mcp.handle))).filter(Boolean);
    if (!out.length) { res.writeHead(202); return res.end(); }
    return json(res, 200, batch ? out : out[0]);
  }],
];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = path.normalize(path.join(WEB, rel));
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'microphone=(self), geolocation=(self), camera=(self)',
  });
  fs.createReadStream(file).pipe(res);
  return true;
}

// The Vercel site calls this server from another address. Only the addresses listed in
// LOTSE_ALLOWED_ORIGINS (comma-separated) may do so.
function cors(req, res) {
  const origin = req.headers.origin;
  const allowed = String(process.env.LOTSE_ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-lotse-key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  try {
    for (const [method, re, fn] of routes) {
      const m = url.pathname.match(re);
      if (m && req.method === method) return await fn(req, res, url, m);
    }
    if (req.method === 'GET' && serveStatic(req, res, url.pathname)) return;
    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    if (!res.headersSent) return json(res, e.message === 'Too large' ? 413 : 500, { error: String(e.message || e) });
  }
});

server.listen(port, () => {
  console.log('Lotse on http://localhost:' + port);
});
