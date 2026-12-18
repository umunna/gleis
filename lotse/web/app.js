// Lotse web app. Plain modules, no build step. Every money figure comes from the server's rules.
import { mount } from './heatwave.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const view = $('#view');
const API = String(window.LOTSE_API || '').replace(/\/$/, ''); // backend address (Vercel), or same origin

// ---------- Saved on this device ----------
const store = {
  get() { try { return JSON.parse(localStorage.getItem('lotse') || '{}'); } catch { return {}; } },
  set(patch) { const s = { ...store.get(), ...patch }; localStorage.setItem('lotse', JSON.stringify(s)); return s; },
};
const trip = () => store.get().trip || { legs: [] };
const contact = () => store.get().contact || null;

let config = { calls: 'simulated', grok: false, sampleTrip: { contact: 'Sam', traveller: 'Anna', from: 'Berlin', to: 'Amsterdam' } };

async function api(path, { method = 'GET', body } = {}) {
  const key = store.get().key;
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { 'x-lotse-key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.error === 'key') {
    const k = await askKey();
    if (k) { store.set({ key: k }); return api(path, { method, body }); }
    throw new Error('This Lotse needs the team key.');
  }
  if (!r.ok) throw new Error(j.error || 'Something went wrong (' + r.status + ')');
  return j;
}
function askKey() {
  const d = $('#keyDialog');
  return new Promise(res => {
    d.addEventListener('close', () => res(d.returnValue === 'ok' ? $('#keyInput').value.trim() : null), { once: true });
    d.showModal();
  });
}

// ---------- Words and pictures for each kind of trip ----------
const ICON = {
  flight: '<path d="M10.5 13.5 4 11l1.5-1.5 7 1 4-4c1-1 2.5-1 3 0s0 2-1 3l-4 4 1 7L14 22l-2.5-6.5-3 3V21l-1.5 1-1-3-3-1 1-1.5h2.5z"/>',
  train: '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/>',
  ferry: '<path d="M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0"/><path d="M5 14l1-5h12l1 5"/><path d="M9 9V5h6v4"/>',
  bus: '<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 10h16M7 20v-3M17 20v-3"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>',
  stay: '<path d="M3 18V7M3 13h18v5M21 18v-3"/><path d="M7 13v-2a2 2 0 0 1 2-2h8a3 3 0 0 1 3 3v1"/><circle cx="6.5" cy="10.5" r="1.5"/>',
  bag: '<rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v6M15 11v6"/>',
};
const icon = (m, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[m] || ICON.flight}</svg>`;
const MODES = {
  flight: { name: 'Flight', what: 'Cancelled, late or overbooked' },
  train: { name: 'Train', what: 'Late, cancelled or a missed connection' },
  ferry: { name: 'Ferry', what: 'A sailing cancelled or late' },
  bus: { name: 'Bus', what: 'A coach late or cancelled' },
  stay: { name: 'Stay', what: 'No room, or you can’t get in' },
  bag: { name: 'Bag', what: 'Lost, late or damaged' },
};
const BEFORE = {
  flight: 'Be at the airport about 2 hours before an international flight.',
  train: 'Be on the platform 10 minutes before. Platforms can change late.',
  ferry: 'Check-in usually closes 45 to 60 minutes before sailing.',
  bus: 'Be at the stop 15 minutes before.',
  stay: 'Check-in time is on your booking. Tell them if you’ll arrive late.',
};
const tag = m => `<span class="tag">${icon(m)}<span>${esc(MODES[m]?.name || m)}</span></span>`;
const src = (text, live) => `<span class="src${live ? ' live' : ''}"><span>${esc(text)}</span></span>`;
const plural = (n, one, many) => `${n} ${new Intl.PluralRules('en').select(n) === 'one' ? one : many}`;

function detectMode(q) {
  if (/bag|luggage|suitcase/i.test(q) && /lost|missing|didn.?t|damaged|broken|late/i.test(q)) return 'bag';
  if (/ferry|boat|sailing/i.test(q)) return 'ferry';
  if (/\bbus\b|coach/i.test(q)) return 'bus';
  if (/hotel|room|hostel|check.?in|stay|bed/i.test(q)) return 'stay';
  if (/train|ice\b|railjet|platform|connection/i.test(q)) return 'train';
  return 'flight';
}

// ---------- Dates ----------
function legDate(l) {
  if (!l.date) return null;
  let d = null;
  const iso = String(l.date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const eu = String(l.date).match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/);
  if (iso) d = new Date(+iso[1], +iso[2] - 1, +iso[3]);
  else if (eu) d = new Date(eu[3] ? (+eu[3] < 100 ? 2000 + +eu[3] : +eu[3]) : new Date().getFullYear(), +eu[2] - 1, +eu[1]);
  if (!d || isNaN(d)) return null;
  const t = String(l.time || '').match(/(\d{1,2}):(\d{2})/);
  if (t) d.setHours(+t[1], +t[2]);
  return d;
}
const fmtDay = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
function until(d) {
  const min = Math.round((d - Date.now()) / 60000);
  if (min < 0) return null;
  if (min < 60) return `in ${plural(min, 'minute', 'minutes')}`;
  const h = Math.floor(min / 60);
  if (h < 48) return `in ${h} h ${String(min % 60).padStart(2, '0')} min`;
  return `in ${plural(Math.round(h / 24), 'day', 'days')}`;
}
const sortedLegs = () => [...trip().legs].sort((a, b) => (legDate(a)?.getTime() ?? Infinity) - (legDate(b)?.getTime() ?? Infinity));
const legTitle = l => l.mode === 'stay' ? (l.name || `Stay${l.to ? ' in ' + l.to : ''}`) : [l.number, l.from && l.to ? `${l.from} to ${l.to}` : (l.to ? `to ${l.to}` : l.from)].filter(Boolean).join(' · ') || MODES[l.mode]?.name;

// ---------- Circles ----------
let orbs = [];
function orb({ state = 'calm', size, say = '' } = {}) {
  return `<div class="orb" data-orb data-state="${state}" ${size ? `style="--size:${size}"` : ''}>
    <div class="ring"></div><div class="ring"></div><div class="ring"></div>
    <div class="disc"><canvas aria-hidden="true"></canvas></div>
    ${say ? `<div class="say"><b><span>${esc(say)}</span></b></div>` : ''}</div>`;
}
function mountOrbs(root) {
  for (const el of $$('[data-orb]', root)) {
    const hw = mount($('canvas', el), { state: el.dataset.state });
    el._hw = hw;
    orbs.push(hw);
  }
}
function setOrb(el, state, say) {
  if (!el) return;
  el.dataset.state = state;
  el._hw?.set(state);
  if (say !== undefined) {
    let s = $('.say', el);
    if (!say) { s?.remove(); return; }
    if (!s) { s = document.createElement('div'); s.className = 'say'; el.append(s); }
    s.innerHTML = `<b><span>${esc(say)}</span></b>`;
  }
}

// ---------- Rendering and routing ----------
let cleanup = [];
function render(html, after) {
  orbs.forEach(o => o.destroy()); orbs = [];
  cleanup.forEach(f => f()); cleanup = [];
  view.innerHTML = html;
  mountOrbs(view);
  if (!reduced.matches) view.animate([{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  after && after(view);
}
function setTab(name) { $$('.tabs a').forEach(a => (a.dataset.tab === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); }
function toast(title, text, onClick) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
  t.onclick = () => { t.remove(); onClick && onClick(); };
  document.body.append(t);
  setTimeout(() => t.remove(), 7000);
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = o), 1600); } }
  catch { toast('Couldn’t copy', 'Select the text and copy it yourself.'); }
}

const routes = {
  '': () => (!store.get().seen && !trip().legs.length ? welcome() : today()),
  ask: () => ask(),
  trip: () => tripView(),
  add: () => addTrip(),
  contact: () => contactView(),
  help: () => help(),
  case: id => caseView(id),
  rights: mode => rightsView(mode),
  stay: () => stayView(),
};
function route() {
  const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  const fn = routes[name] || routes[''];
  setTab({ '': 'today', ask: 'ask', trip: 'trip', add: 'trip', contact: 'trip', help: 'help', case: 'help', rights: 'help', stay: 'help' }[name] ?? 'today');
  fn(arg && decodeURIComponent(arg));
  window.scrollTo({ top: 0, behavior: 'instant' });
}
const go = h => { if (location.hash === h) route(); else location.hash = h; };

// ---------- Welcome ----------
function welcome() {
  render(`<section class="welcome">
    ${orb({ state: 'calm', size: 'min(62vw, 34vh, 320px)' })}
    <h1>Your guide for the whole trip.</h1>
    <p class="lede">Flights, trains, ferries, buses and where you sleep. I keep an eye on all of it, answer your questions on the way, and sort things out when they go wrong.</p>
    <div class="actions">
      <a class="btn wide" href="#/add">Add my trip</a>
      <a class="btn ghost wide" href="#/help">Something’s wrong right now</a>
      <button class="link" data-look>Just look around</button>
    </div>
    <p class="fine muted">I’m an AI. I ask before I call, send or book anything. No account: your trip is saved on this device.</p>
  </section>`, v => { $('[data-look]', v).onclick = () => { store.set({ seen: true }); go('#/'); }; });
}

// ---------- Today ----------
function today() {
  const legs = sortedLegs();
  const now = Date.now();
  const next = legs.find(l => { const d = legDate(l); return d && d.getTime() > now - 3 * 3600e3; }) || legs[0];
  const rest = legs.filter(l => l !== next);
  const d = next && legDate(next);
  render(`<div class="split">
    <div class="stack">
      <p class="eyebrow">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      ${next ? `<h1>${d && until(d) ? 'Next up' : 'Your trip'}</h1>
      <article class="slip next">
        <div class="row">${tag(next.mode)} <span data-status>${src('Not checked live')}</span></div>
        <h2>${esc(legTitle(next))}</h2>
        <div class="row" style="justify-content:space-between;align-items:end">
          <span class="time">${esc(next.time || '--:--')}</span>
          <span class="num" style="text-align:right">${d ? `${esc(fmtDay(d))}<br><strong>${esc(until(d) || 'started')}</strong>` : esc(next.date || 'Date not set')}</span>
        </div>
        ${BEFORE[next.mode] ? `<p class="fine">${esc(BEFORE[next.mode])}</p>` : ''}
      </article>` : `<h1>Nothing to watch yet.</h1>
      <article class="slip"><h2>Add your trip</h2><p>Paste a booking email, snap a ticket, or type it in. I’ll watch every part and tell you when something changes.</p><a class="btn" href="#/add">Add my trip</a></article>`}
      <a class="slip" href="#/ask" style="text-decoration:none;flex-direction:row;align-items:center;gap:16px">
        ${orb({ state: 'calm', size: '92px' })}
        <span><h3>Ask me anything</h3><span class="fine">How to get somewhere, a bed nearby, what you’re owed.</span></span>
      </a>
      <div class="chips">
        ${['How do I get from the airport to the city?', 'Trains from Amsterdam to Hoek van Holland', 'Where can I sleep near here?'].map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}
      </div>
    </div>
    <aside class="rail stack">
      ${rest.length ? `<article class="slip"><h3>The rest of your trip</h3><ul class="list">${rest.map(legRow).join('')}</ul><a class="link" href="#/trip">Edit trip</a></article>` : ''}
      <article class="slip flat">
        <h3>Try it</h3>
        <p class="fine">See what happens when a flight is cancelled. This uses a sample trip from ${esc(config.sampleTrip.from)} to ${esc(config.sampleTrip.to)}.</p>
        <button class="btn soft" data-demo>Pretend my flight was cancelled</button>
      </article>
    </aside>
  </div>`, v => {
    $$('[data-q]', v).forEach(b => (b.onclick = () => { sessionStorage.setItem('lotse-q', b.dataset.q); go('#/ask'); }));
    $('[data-demo]', v).onclick = () => {
      toast('Lotse · now', `Your 07:00 flight ${config.sampleTrip.from} to ${config.sampleTrip.to} is cancelled. I’m finding another way. Tap to watch.`, () => startCase('My flight was cancelled.'));
    };
    if (next?.mode === 'flight' && next.number && next.date && config.flightStatus) {
      api(`/flight-status?number=${encodeURIComponent(next.number)}&date=${encodeURIComponent(next.date)}`).then(s => {
        const el = $('[data-status]', v); if (el && s.live) el.innerHTML = src(`${s.status} · live`, true);
      }).catch(() => {});
    }
  });
}
function legRow(l, extra = '') {
  const d = legDate(l);
  return `<li class="leg">${icon(l.mode)}<span><strong>${esc(legTitle(l))}</strong><br><span class="fine muted">${esc(MODES[l.mode]?.name || '')}</span>${extra}</span><span class="when num">${esc(l.time || '')}<br><span class="fine">${d ? esc(fmtDay(d)) : esc(l.date || '')}</span></span></li>`;
}

// ---------- Ask ----------
const thread = { get() { try { return JSON.parse(sessionStorage.getItem('lotse-thread') || '[]'); } catch { return []; } }, set(t) { sessionStorage.setItem('lotse-thread', JSON.stringify(t.slice(-30))); } };
let where = null;
function ask() {
  const t = thread.get();
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  render(`<div class="stack">
    <div class="stack" style="align-items:center;text-align:center">
      ${orb({ state: 'calm', size: t.length ? 'min(40vw, 22vh, 180px)' : 'min(60vw, 32vh, 280px)' })}
      <h1 data-title>${t.length ? 'Ask me anything' : 'What do you need?'}</h1>
      <p class="muted" data-hint>${Rec ? 'Tap the microphone and talk, or type.' : 'Type your question. Voice works in Chrome and Safari.'}</p>
    </div>
    <div class="thread" data-thread aria-live="polite">${t.map(bubble).join('')}</div>
    ${t.length ? '' : `<div class="chips">${['What do I do if my train is late?', 'Trains from Berlin to Amsterdam', 'Where can I sleep near here?', 'My bag didn’t arrive'].map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`}
    <form class="composer" data-form>
      <label class="skip" for="q">Your question</label>
      <textarea id="q" name="q" rows="1" placeholder="Ask about your trip" enterkeyhint="send"></textarea>
      ${Rec ? `<button type="button" class="btn icon-btn" data-mic aria-pressed="false" aria-label="Talk"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>` : ''}
      <button class="btn icon-btn" aria-label="Send"><svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z"/></svg></button>
    </form>
  </div>`, v => {
    const orbEl = $('[data-orb]', v), form = $('[data-form]', v), box = $('#q', v);
    const send = async text => {
      text = text.trim(); if (!text) return;
      box.value = '';
      const list = thread.get(); list.push({ who: 'me', text }); thread.set(list);
      $('[data-thread]', v).insertAdjacentHTML('beforeend', bubble({ who: 'me', text }));
      $$('.chips', v).forEach(c => c.remove());
      setOrb(orbEl, 'working');
      try {
        const a = await api('/ask', { method: 'POST', body: { question: text, trip: trip(), where } });
        const msg = { who: 'lotse', text: a.answer, source: a.source, handoff: a.handoff, needsLocation: a.needsLocation, q: text, note: a.note };
        const l2 = thread.get(); l2.push(msg); thread.set(l2);
        $('[data-thread]', v).insertAdjacentHTML('beforeend', bubble(msg));
      } catch (e) {
        $('[data-thread]', v).insertAdjacentHTML('beforeend', bubble({ who: 'lotse', text: e.message }));
      }
      setOrb(orbEl, 'calm');
      wire(v);
      $('[data-thread] > :last-child', v)?.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'end' });
    };
    form.onsubmit = e => { e.preventDefault(); send(box.value); };
    box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(box.value); } };
    $$('[data-q]', v).forEach(b => (b.onclick = () => send(b.dataset.q)));
    wire(v);
    const pre = sessionStorage.getItem('lotse-q'); if (pre) { sessionStorage.removeItem('lotse-q'); send(pre); }
    if (Rec) voiceInput(v, Rec, orbEl, box, send);
  });
}
function bubble(m) {
  if (m.who === 'me') return `<div class="bubble me"><span class="who">You</span>${esc(m.text)}</div>`;
  return `<div class="bubble lotse"><span class="who">Lotse</span>${esc(m.text)}
    ${m.source ? `<div style="margin-top:6px">${src(m.source)}</div>` : ''}
    ${m.note ? `<div class="fine muted" style="margin-top:6px">${esc(m.note)}</div>` : ''}
    ${m.handoff ? `<div style="margin-top:10px"><button class="btn" data-handoff="${esc(m.handoff)}" data-text="${esc(m.q || '')}">Sort out the ${esc((MODES[m.handoff]?.name || '').toLowerCase())} problem</button></div>` : ''}
    ${m.needsLocation ? `<div style="margin-top:10px"><button class="btn soft" data-locate data-text="${esc(m.q || '')}">Share my location</button></div>` : ''}</div>`;
}
function wire(v) {
  $$('[data-handoff]', v).forEach(b => (b.onclick = () => handoff(b.dataset.handoff, b.dataset.text)));
  $$('[data-locate]', v).forEach(b => (b.onclick = () => locate().then(() => { sessionStorage.setItem('lotse-q', b.dataset.text); route(); }).catch(e => toast('No location', e.message))));
}
function locate() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('This browser can’t share location.'));
    navigator.geolocation.getCurrentPosition(p => { where = { lat: p.coords.latitude, lon: p.coords.longitude }; res(where); }, () => rej(new Error('Location was not shared.')), { timeout: 12000, maximumAge: 300000 });
  });
}
function voiceInput(v, Rec, orbEl, box, send) {
  const mic = $('[data-mic]', v);
  let rec = null, stream = null, ac = null, raf = 0;
  const stop = () => {
    rec?.stop(); rec = null;
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    ac?.close(); ac = null; cancelAnimationFrame(raf);
    mic.setAttribute('aria-pressed', 'false'); mic.setAttribute('aria-label', 'Talk');
    setOrb(orbEl, 'calm', ''); orbEl._hw?.level(0);
    $('[data-title]', v).textContent = 'Ask me anything';
  };
  cleanup.push(stop);
  mic.onclick = async () => {
    if (rec) { const text = box.value; stop(); send(text); return; }
    rec = new Rec(); rec.lang = navigator.language || 'en-GB'; rec.interimResults = true; rec.continuous = false;
    rec.onresult = e => { box.value = [...e.results].map(r => r[0].transcript).join(' '); };
    rec.onend = () => { if (rec) { const text = box.value; stop(); send(text); } };
    rec.onerror = e => { stop(); toast('Voice stopped', e.error === 'not-allowed' ? 'Allow the microphone to talk to me.' : 'Try again, or type.'); };
    mic.setAttribute('aria-pressed', 'true'); mic.setAttribute('aria-label', 'Stop and send');
    setOrb(orbEl, 'listening', 'Listening');
    $('[data-title]', v).textContent = 'I’m listening';
    rec.start();
    try { // let the waves follow the voice
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += ((b - 128) / 128) ** 2; orbEl._hw?.level(Math.min(1, Math.sqrt(s / buf.length) * 6)); raf = requestAnimationFrame(tick); };
      tick();
    } catch { /* waves stay gentle without the level */ }
  };
}

function handoff(mode, text) {
  if (mode === 'flight') return startCase(text || 'My flight was cancelled.');
  if (mode === 'stay') return go('#/stay');
  go('#/rights/' + mode);
}

// ---------- Something's wrong ----------
function help() {
  render(`<div class="stack">
    <h1>What went wrong?</h1>
    <p class="lede">Pick one. I’ll work out what to do next and what you’re owed.</p>
    <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="mode" data-mode="${k}">${icon(k)}<b>${esc(m.name)}</b><span>${esc(m.what)}</span></button>`).join('')}</div>
    <form class="slip" data-form>
      <label for="what">Or tell me in your own words</label>
      <textarea id="what" placeholder="My 09:40 flight to Amsterdam was cancelled and my bag is still checked in."></textarea>
      <button class="btn">Sort it out</button>
    </form>
  </div>`, v => {
    $$('[data-mode]', v).forEach(b => (b.onclick = () => handoff(b.dataset.mode, '')));
    $('[data-form]', v).onsubmit = e => { e.preventDefault(); const t = $('#what', v).value.trim(); if (t) handoff(detectMode(t), t); };
  });
}

// ---------- The agent at work (flight) ----------
async function startCase(text) {
  try {
    const { sessionId } = await api('/case', { method: 'POST', body: { text } });
    go('#/case/' + sessionId);
  } catch (e) { toast('Couldn’t start', e.message); }
}
const STEP = {
  check_flight: r => ({ t: 'Checked your flight', d: r.status ? `${r.fromCity || r.from} to ${r.toCity || r.to}: ${r.status}` : '', s: r.source }),
  find_trains: r => ({ t: `Found ${plural((r.routes || []).length, 'train', 'trains')}`, d: (r.routes || []).slice(0, 3).map(x => `${x.departure} ${x.name}`).join(' · '), s: r.source, live: r.source === 'live' }),
  choose_train: r => ({ t: r.chosen ? `Picked the ${r.chosen.departure} ${r.chosen.name}` : 'Picked a train', d: r.chosen ? `Arrives ${r.chosen.to} at ${r.chosen.arrival}. ${r.reason || ''}` : '', s: r.chosen?.source, live: r.chosen?.source === 'live' }),
  air_compensation: r => ({ t: r.owedEur ? `The airline owes you €${r.owedEur}` : 'Checked compensation', d: r.rule, s: 'EU 261, worked out in code' }),
  hotel_duty: r => ({ t: r.hotelNeeded ? 'You need a bed tonight' : 'No hotel needed', d: r.rule, s: 'EU 261, Art. 9' }),
  prepare_claim: r => ({ t: r.error ? 'Claim not ready' : 'Wrote your claim', d: r.error || 'Ready for you to check. I never send it for you.' }),
  call_contact: r => ({ t: r.status === 'needs_confirmation' ? 'Waiting for your OK to call' : `Call: ${r.status}`, d: 'I only call after you say yes.', wait: r.status === 'needs_confirmation' }),
};
function caseView(id) {
  if (!/^s[a-z0-9]+$/.test(id || '')) return go('#/help');
  render(`<div class="stack">
    <div class="row">${tag('flight')}</div>
    <h1 data-title>On it.</h1>
    <div class="banner">${icon('flight')}<span>Sample trip: ${esc(config.sampleTrip.traveller)}’s flight ${esc(config.sampleTrip.from)} to ${esc(config.sampleTrip.to)} is cancelled. Reading your real bookings comes next.</span></div>
    <div class="split">
      <div class="stack" data-plan>${orb({ state: 'working', size: 'min(50vw, 26vh, 220px)', say: 'Working' })}</div>
      <aside class="rail slip"><h3>What I did</h3><ol class="steps" data-steps></ol><p class="fine muted" data-brain></p></aside>
    </div>
  </div>`, v => {
    const es = new EventSource(API + '/events/' + id);
    cleanup.push(() => es.close());
    const steps = $('[data-steps]', v);
    es.addEventListener('start', e => { const d = JSON.parse(e.data); $('[data-brain]', v).textContent = d.brain === 'grok' ? 'Thinking with Grok.' : 'Running offline: Grok key not added yet.'; });
    es.addEventListener('step', e => {
      const d = JSON.parse(e.data); const f = STEP[d.tool]; if (!f) return;
      const s = f(d.result || {});
      steps.insertAdjacentHTML('beforeend', `<li class="${s.wait ? 'wait' : ''}"><strong>${esc(s.t)}</strong>${s.d ? `<br><span class="fine">${esc(s.d)}</span>` : ''}${s.s ? `<div style="margin-top:4px">${src(s.s, s.live)}</div>` : ''}</li>`);
    });
    es.addEventListener('summary', e => { const d = JSON.parse(e.data); es.close(); plan(v, id, d); });
    es.addEventListener('error', e => { if (e.data) { $('[data-title]', v).textContent = 'Something broke.'; $('[data-plan]', v).innerHTML = `<p>${esc(JSON.parse(e.data).error)}</p>`; es.close(); } });
  });
}
function plan(v, id, { summary, ctx = {} }) {
  const c = ctx.chosen, air = ctx.air, hotel = ctx.hotel, claim = ctx.claim;
  const who = contact()?.name || config.sampleTrip.contact;
  const msg = c ? `${config.sampleTrip.traveller}’s flight to ${config.sampleTrip.to} was cancelled. They’re taking the ${c.departure} ${c.name} and arrive at ${c.to} at ${c.arrival}.` : `${config.sampleTrip.traveller}’s flight was cancelled. I’ll send the new plan soon.`;
  $('[data-title]', v).textContent = c ? 'Here’s your new plan.' : 'Here’s where it stands.';
  orbs.forEach(o => o.destroy()); orbs = [];
  $('[data-plan]', v).innerHTML = `
    ${c ? `<article class="slip">
      <div class="row">${tag('train')} ${src(c.source, c.source === 'live')}</div>
      <h2>${esc(c.name)} to ${esc(c.to)}</h2>
      <div class="kv num"><span><span class="eyebrow">Leaves</span><br><strong class="next"><span class="time" style="font-size:2.2rem">${esc(c.departure)}</span></strong><br>${esc(c.from)}</span>
      <span style="text-align:right"><span class="eyebrow">Arrives</span><br><strong class="next"><span class="time" style="font-size:2.2rem">${esc(c.arrival)}</span></strong><br>${esc(c.to)}</span></div>
      <p class="fine">${c.transfers ? esc(plural(c.transfers, 'change', 'changes')) : 'Direct, no changes'} · ${Math.floor(c.durationMin / 60)} h ${c.durationMin % 60} min. Ask the airline to put you on it (rerouting is your right), or buy it and claim it back.</p>
      <a class="btn ghost" href="https://www.bahn.com/en" target="_blank" rel="noopener">Open the railway’s site</a>
    </article>` : ''}
    ${air ? `<article class="slip">
      <h3>What you’re owed</h3>
      <div class="big-money">€${esc(air.owedEur)}</div>
      <p class="fine">${esc(air.rule)}</p>
      <ul class="list">
        <li class="kv"><span><strong>Meals and two calls</strong><br><span class="fine">While you wait, from the airline (Art. 9)</span></span><strong>owed</strong></li>
        <li class="kv"><span><strong>A hotel tonight</strong><br><span class="fine">${esc(hotel?.rule || '')}</span></span><strong>${hotel?.hotelNeeded ? 'owed' : 'not needed'}</strong></li>
      </ul>
    </article>` : ''}
    ${claim && !claim.error ? `<article class="slip">
      <h3>Your claim is ready</h3>
      <p class="fine">You send it to the airline. I never file anything for you.</p>
      <pre class="claim">${esc(claim.text)}</pre>
      <button class="btn soft" data-copy>Copy the claim</button>
    </article>` : ''}
    <article class="slip">
      <h3>Tell ${esc(who)}?</h3>
      <p class="fine">I’ll call and say I’m an AI. The call isn’t recorded. Edit what I say:</p>
      <textarea data-msg>${esc(msg)}</textarea>
      <button class="btn" data-call>Call ${esc(who)} now</button>
      ${config.calls === 'simulated' ? '<p class="fine muted">Calls are simulated until the call service is connected. Nobody is dialled.</p>' : ''}
    </article>
    <article class="slip flat">
      <h3>Handed back to you</h3>
      <ul class="list">
        ${c ? '<li>Book or confirm the train.</li>' : ''}${claim && !claim.error ? '<li>Check and send the claim.</li>' : ''}<li>Keep every receipt: food, train, hotel.</li>
      </ul>
      ${summary ? `<details><summary class="fine">My notes</summary><p class="fine" style="margin-top:6px">${esc(summary)}</p></details>` : ''}
    </article>`;
  const cp = $('[data-copy]', v); if (cp) cp.onclick = () => copy(claim.text, cp);
  $('[data-call]', v).onclick = () => callSheet(id, who, $('[data-msg]', v).value);
}

// ---------- Calling ----------
async function callSheet(id, who, message) {
  const ov = $('#overlay');
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="callTitle">
    <span class="badge-sim" data-sim hidden><span>Simulated</span></span>
    ${orb({ state: 'calling', size: 'min(56vw, 30vh, 240px)', say: 'Dialling' })}
    <h2 id="callTitle" style="text-align:center">Calling ${esc(who)}</h2>
    <p class="fine" style="text-align:center" data-status>Not recorded. I say I’m an AI first.</p>
    <div class="thread" data-lines aria-live="polite"></div>
    <button class="btn ghost" data-close>Close</button>
  </div>`;
  mountOrbs(ov);
  const o = $('[data-orb]', ov);
  const es = new EventSource(API + '/events/' + id);
  const started = Date.now(); let timer = 0;
  const close = () => { es.close(); clearInterval(timer); o._hw?.destroy(); ov.hidden = true; ov.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  $('[data-close]', ov).onclick = close;
  $('[data-close]', ov).focus();
  const seen = new Set();
  es.addEventListener('call', e => {
    if (seen.has(e.data)) return; seen.add(e.data);
    const d = JSON.parse(e.data);
    if (new Date(d.at).getTime() < started - 2000) return; // earlier calls in this session
    if (d.simulated) $('[data-sim]', ov).hidden = false;
    if (d.status === 'connected' || d.status === 'ringing') {
      const t0 = Date.now();
      clearInterval(timer);
      timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); setOrb(o, 'calling', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }, 1000);
      $('[data-status]', ov).textContent = d.simulated ? 'Simulated call. Nobody was dialled.' : d.status === 'ringing' ? 'Ringing…' : 'Connected. Not recorded.';
    }
    if (d.text) $('[data-lines]', ov).insertAdjacentHTML('beforeend', `<div class="bubble ${d.speaker === 'Lotse' ? 'lotse' : 'me'}"><span class="who">${esc(d.speaker || who)}</span>${esc(d.text)}</div>`);
    if (d.status === 'ended' || d.status === 'failed') {
      clearInterval(timer);
      setOrb(o, 'calm', d.status === 'ended' ? 'Done' : 'Failed');
      $('[data-status]', ov).textContent = d.note || d.error || 'Call ended.';
      es.close();
    }
  });
  try { await api(`/session/${id}/call`, { method: 'POST', body: { contact: who, message } }); }
  catch (e) { $('[data-status]', ov).textContent = e.message; setOrb(o, 'calm', 'Failed'); }
}

// ---------- Rights for ferry, bus, train, bag ----------
const RIGHTS = {
  ferry: { title: 'Your ferry', lede: 'Tell me what happened. I’ll work out what the ferry line owes you.', fields: [
    ['cancelled', 'check', 'The sailing was cancelled'],
    ['weather', 'check', 'Because of weather'],
    ['departureDelayMin', 'number', 'Late leaving (minutes)'],
    ['arrivalDelayMin', 'number', 'Late arriving (minutes)'],
    ['crossingMin', 'number', 'Normal crossing time (minutes)', 400],
    ['priceEur', 'number', 'Ticket price (€)'],
    ['nightNeeded', 'check', 'I’m stuck overnight'],
  ] },
  bus: { title: 'Your bus', lede: 'Tell me what happened. I’ll work out what the bus company owes you.', fields: [
    ['distanceKm', 'number', 'Trip length (km)', 300],
    ['cancelled', 'check', 'The bus was cancelled'],
    ['departureDelayMin', 'number', 'Late leaving (minutes)'],
    ['choiceOffered', 'select', 'Did they offer the next bus or a refund?', ['yes', 'no']],
    ['tripOver3h', 'check', 'The trip is over 3 hours'],
    ['nightNeeded', 'check', 'I’m stuck overnight'],
    ['priceEur', 'number', 'Ticket price (€)'],
  ] },
  train: { title: 'Your train', lede: 'Tell me how late you’ll get there. Delay counts at your final stop.', fields: [
    ['delayMin', 'number', 'Late at your destination (minutes)'],
    ['priceEur', 'number', 'Ticket price (€)'],
    ['nightNeeded', 'check', 'I’m stuck overnight'],
  ] },
  bag: { title: 'Your bag', lede: 'Lost, late or damaged. The deadlines are strict, so let’s get them right.', fields: [
    ['kind', 'select', 'What happened?', ['delayed', 'damaged']],
    ['date', 'date', 'When the bag reached you (or today)'],
    ['fileRef', 'text', 'File reference from the airline desk'],
  ] },
};
function rightsView(mode) {
  const R = RIGHTS[mode]; if (!R) return go('#/help');
  const field = ([k, type, label, def]) => type === 'check'
    ? `<label class="check"><input type="checkbox" name="${k}"> ${esc(label)}</label>`
    : type === 'select'
      ? `<div class="field"><label for="f-${k}">${esc(label)}</label><select id="f-${k}" name="${k}">${def.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>`
      : `<div class="field"><label for="f-${k}">${esc(label)}</label><input id="f-${k}" name="${k}" type="${type}" ${type === 'number' ? 'inputmode="numeric" min="0"' : ''} value="${type === 'date' ? new Date().toISOString().slice(0, 10) : esc(def ?? '')}"></div>`;
  render(`<div class="stack">
    <div class="row">${tag(mode)}</div>
    <h1>${esc(R.title)}</h1>
    <p class="lede">${esc(R.lede)}</p>
    <div class="split">
      <form class="slip" data-form>${R.fields.map(field).join('')}</form>
      <aside class="rail stack">
        <article class="slip" aria-live="polite" data-result><p class="muted">Fill in what you know. I’ll update this as you go.</p></article>
        <article class="slip flat" data-letter hidden>
          <h3>Your message, ready to send</h3>
          <p class="fine">Prepared, not sent. You send it to the ${mode === 'bag' ? 'airline' : 'operator'}.</p>
          <pre class="claim" data-text></pre>
          <button class="btn soft" data-copy>Copy</button>
        </article>
        ${mode === 'bag' ? `<article class="slip" data-receipts><h3>Receipts</h3><ul class="list" data-rlist></ul><div class="grid2"><input placeholder="What" data-rwhat aria-label="What you bought"><input placeholder="€" inputmode="decimal" data-ramt aria-label="Amount in euros"></div><button class="btn soft" type="button" data-radd>Add a receipt</button></article>` : ''}
      </aside>
    </div>
    ${mode === 'train' ? trainFinder() : ''}
  </div>`, v => {
    const form = $('[data-form]', v);
    let tmr = 0;
    const update = async () => {
      const body = { mode };
      for (const el of form.elements) if (el.name) body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      if (mode === 'bus') body.choiceOffered = body.choiceOffered !== 'no';
      try {
        const r = await api('/rights', { method: 'POST', body });
        if (r.error) { $('[data-result]', v).innerHTML = `<p>${esc(r.error)}</p>`; return; }
        $('[data-result]', v).innerHTML = `<h3>What you’re owed</h3>
          ${r.owedEur ? `<div class="big-money">€${esc(Number(r.owedEur).toFixed(2))}</div>` : ''}
          <ul class="list">${r.items.map(i => `<li class="kv"><span><strong>${esc(i.label)}</strong><br><span class="fine">${esc(i.rule)}</span></span><strong class="num">${esc(i.value)}</strong></li>`).join('')}</ul>
          ${src(r.source)}`;
        const letter = writeLetter(mode, body, r);
        $('[data-letter]', v).hidden = !letter;
        $('[data-text]', v).textContent = letter;
      } catch (e) { $('[data-result]', v).innerHTML = `<p>${esc(e.message)}</p>`; }
    };
    form.oninput = () => { clearTimeout(tmr); tmr = setTimeout(update, 220); };
    form.onsubmit = e => e.preventDefault();
    $('[data-copy]', v).onclick = e => copy($('[data-text]', v).textContent, e.currentTarget);
    update();
    if (mode === 'train') wireTrainFinder(v);
    if (mode === 'bag') wireReceipts(v);
  });
}
function writeLetter(mode, b, r) {
  const owed = r.items.filter(i => !/not owed|do not apply|€0$/.test(i.value));
  if (!owed.length) return '';
  const law = r.source.split(',')[0];
  const lines = owed.map(i => `- ${i.label}: ${i.value}`).join('\n');
  if (mode === 'bag') return `To the airline,\n\nMy checked bag ${b.kind === 'damaged' ? 'arrived damaged' : 'was delayed'}${b.fileRef ? ` (file reference ${b.fileRef})` : ''}. I claim the reasonable costs this caused, with receipts attached, under the Montreal Convention, Art. 31.\n\n${lines}\n\nPlease confirm receipt and tell me when you will pay.\n\nKind regards`;
  return `Hello,\n\nMy ${mode} journey was disrupted${b.cancelled ? ': it was cancelled' : b.departureDelayMin ? `: it left ${b.departureDelayMin} minutes late` : b.delayMin ? `: I arrived ${b.delayMin} minutes late` : ''}. Under ${law}, I ask for:\n\n${lines}\n\nMy ticket is attached. Please reply within 30 days.\n\nKind regards`;
}
function wireReceipts(v) {
  const s = () => store.get().receipts || [];
  const draw = () => {
    const list = s();
    const total = list.reduce((a, r) => a + (Number(r.amt) || 0), 0);
    $('[data-rlist]', v).innerHTML = list.map((r, i) => `<li class="kv"><span>${esc(r.what)}</span><span class="num"><strong>€${esc(Number(r.amt).toFixed(2))}</strong> <button class="link" data-rdel="${i}" aria-label="Remove ${esc(r.what)}">Remove</button></span></li>`).join('') + (list.length ? `<li class="kv"><strong>Total</strong><strong class="num">€${total.toFixed(2)}</strong></li>` : '<li class="fine muted">Nothing yet. Add what you had to buy.</li>');
    $$('[data-rdel]', v).forEach(b => (b.onclick = () => { const l = s(); l.splice(+b.dataset.rdel, 1); store.set({ receipts: l }); draw(); }));
  };
  $('[data-radd]', v).onclick = () => {
    const what = $('[data-rwhat]', v).value.trim(), amt = parseFloat($('[data-ramt]', v).value.replace(',', '.'));
    if (!what || !(amt > 0)) return toast('Receipt', 'Add what you bought and the amount.');
    store.set({ receipts: [...s(), { what, amt }] }); $('[data-rwhat]', v).value = ''; $('[data-ramt]', v).value = ''; draw();
  };
  draw();
}
function trainFinder() {
  return `<article class="slip"><h3>Find another train</h3>
    <form class="grid2" data-tf><div class="field"><label for="tf-from">From</label><input id="tf-from" name="from" placeholder="Berlin Hbf" required></div><div class="field"><label for="tf-to">To</label><input id="tf-to" name="to" placeholder="Amsterdam Centraal" required></div><button class="btn" style="grid-column:1/-1">Search trains</button></form>
    <ul class="list" data-tlist aria-live="polite"></ul></article>`;
}
function wireTrainFinder(v) {
  $('[data-tf]', v).onsubmit = async e => {
    e.preventDefault();
    const f = e.currentTarget, list = $('[data-tlist]', v);
    list.innerHTML = '<li class="muted">Looking…</li>';
    try {
      const r = await api(`/trains?from=${encodeURIComponent(f.from.value)}&to=${encodeURIComponent(f.to.value)}`);
      if (r.error) { list.innerHTML = `<li>${esc(r.error)}</li>`; return; }
      list.innerHTML = (r.routes || []).map(x => `<li class="kv num"><span><strong>${esc(x.departure)} → ${esc(x.arrival)}</strong> ${esc(x.name)}<br><span class="fine">${x.transfers ? esc(plural(x.transfers, 'change', 'changes')) : 'Direct'} · ${Math.floor(x.durationMin / 60)} h ${x.durationMin % 60} min</span></span>${src(x.source, x.source === 'live')}</li>`).join('') || '<li>No trains found.</li>';
      list.insertAdjacentHTML('beforeend', `<li class="fine muted">${esc(r.source)}</li>`);
    } catch (err) { list.innerHTML = `<li>${esc(err.message)}</li>`; }
  };
}

// ---------- A bed for tonight ----------
function stayView() {
  render(`<div class="stack">
    <div class="row">${tag('stay')}</div>
    <h1>A bed for tonight</h1>
    <p class="lede">I’ll find places to sleep near you, closest first. If your booking wasn’t honoured, I’ll write to the booking site too.</p>
    <div class="split">
      <div class="stack"><button class="btn" data-find>Find places near me</button><ul class="list slip" data-list aria-live="polite" hidden></ul></div>
      <aside class="rail stack">
        <article class="slip flat"><h3>No room when you arrived?</h3><p class="fine">No EU law covers this, but booking sites usually have to find you a similar room or pay the difference. Here’s a message to send them.</p>
        <pre class="claim" data-text>Hello,\n\nI arrived at my booked hotel tonight and they had no room for me. Please find me a comparable room nearby or cover the difference in price, and refund this booking.\n\nBooking reference: \n\nKind regards</pre>
        <button class="btn soft" data-copy>Copy</button></article>
      </aside>
    </div>
  </div>`, v => {
    $('[data-copy]', v).onclick = e => copy($('[data-text]', v).textContent, e.currentTarget);
    $('[data-find]', v).onclick = async e => {
      const b = e.currentTarget, list = $('[data-list]', v);
      b.disabled = true; b.textContent = 'Finding you…';
      try {
        const p = await locate();
        b.textContent = 'Looking at the map…';
        const r = await api(`/stays?lat=${p.lat}&lon=${p.lon}`);
        list.hidden = false;
        list.innerHTML = (r.places || []).map(x => `<li class="stack" style="gap:6px"><div class="kv"><strong>${esc(x.name)}</strong><span class="num fine">${esc(x.walkMin)} min walk</span></div>
          <span class="fine">${esc(x.kind)} · step-free: ${esc(x.stepFree)}${x.open24h ? ' · open 24 h' : ''}</span>
          <div class="row">${x.phone ? `<a class="btn" href="tel:${esc(x.phone.replace(/[^+\d]/g, ''))}">Call</a>` : ''}<a class="btn ghost" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=18/${x.lat}/${x.lon}">Map</a>${x.website ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(x.website)}">Website</a>` : ''}</div></li>`).join('') || '<li>No places to sleep within 2 km.</li>';
        list.insertAdjacentHTML('beforeend', `<li class="fine muted">${esc(r.source || r.error || '')}</li>`);
        b.textContent = 'Search again';
      } catch (err) { toast('Couldn’t search', err.message); b.textContent = 'Find places near me'; }
      b.disabled = false;
    };
  });
}

// ---------- Trip ----------
function tripView() {
  const legs = sortedLegs(), c = contact();
  render(`<div class="split">
    <div class="stack">
      <h1>Your trip</h1>
      ${legs.length ? `<article class="slip"><ul class="list">${legs.map(l => legRow(l, `<br><button class="link" data-del="${trip().legs.indexOf(l)}" aria-label="Remove ${esc(legTitle(l))}">Remove</button>`)).join('')}</ul></article>` : '<p class="lede">Nothing added yet.</p>'}
      <a class="btn" href="#/add">Add to my trip</a>
    </div>
    <aside class="rail stack">
      <article class="slip"><h3>Who I tell</h3><p>${c ? `${esc(c.name)}${c.phone ? ' · ' + esc(c.phone) : ''}` : 'Nobody yet.'}</p><a class="btn ghost" href="#/contact">${c ? 'Change' : 'Add someone'}</a></article>
      <article class="slip flat"><h3>On this device</h3><p class="fine">Your trip, contact and receipts are saved in this browser. Questions you ask go to the Lotse server to be answered.</p><button class="link" data-clear>Delete everything on this device</button></article>
    </aside>
  </div>`, v => {
    $$('[data-del]', v).forEach(b => (b.onclick = () => { const t = trip(); t.legs.splice(+b.dataset.del, 1); store.set({ trip: t }); tripView(); }));
    $('[data-clear]', v).onclick = () => { if (confirm('Delete your trip, contact and receipts from this device?')) { localStorage.removeItem('lotse'); sessionStorage.clear(); go('#/'); } };
  });
}
function addTrip() {
  render(`<div class="stack">
    <h1>Add your trip</h1>
    <p class="lede">Any way you like. I’ll read it and show you what I found before saving.</p>
    <div class="split">
      <div class="stack">
        <label class="mode" style="min-height:0;flex-direction:row;align-items:center;gap:14px">${icon('bag')}<span><b>Photo of a ticket or pass</b><br><span>Boarding pass, rail ticket, booking screen</span></span><input type="file" accept="image/*" capture="environment" data-photo style="position:absolute;opacity:0;width:1px;height:1px"></label>
        <form class="slip" data-paste><label for="paste">Paste a booking email or describe it</label><textarea id="paste" placeholder="Flight BER to AMS on 2026-12-18 at 07:00, LH 1234. Hotel near Amsterdam Centraal, 2 nights. Ferry Hoek van Holland to Harwich on 20.12 at 14:15."></textarea><button class="btn">Read it</button></form>
        <details class="slip flat"><summary><strong>Or type one part</strong></summary>
          <form class="stack" data-manual style="margin-top:12px">
            <div class="field"><label for="m-mode">Kind</label><select id="m-mode" name="mode">${Object.entries(MODES).filter(([k]) => k !== 'bag').map(([k, m]) => `<option value="${k}">${esc(m.name)}</option>`).join('')}</select></div>
            <div class="grid2"><div class="field"><label for="m-from">From</label><input id="m-from" name="from"></div><div class="field"><label for="m-to">To (or hotel name)</label><input id="m-to" name="to"></div></div>
            <div class="grid2"><div class="field"><label for="m-date">Date</label><input id="m-date" name="date" type="date"></div><div class="field"><label for="m-time">Time</label><input id="m-time" name="time" type="time"></div></div>
            <div class="field"><label for="m-num">Flight, train or booking number</label><input id="m-num" name="number"></div>
            <button class="btn">Add</button>
          </form></details>
      </div>
      <aside class="rail"><article class="slip" data-found aria-live="polite"><h3>What I found</h3><p class="fine muted">Nothing yet.</p></article></aside>
    </div>
  </div>`, v => {
    const found = $('[data-found]', v);
    const show = r => {
      const legs = r.legs || [];
      if (!legs.length) { found.innerHTML = `<h3>What I found</h3><p>${esc(r.error || 'I couldn’t find a trip in that. Try adding a date, a time and where from and to.')}</p>`; return; }
      found.innerHTML = `<h3>I found ${plural(legs.length, 'part', 'parts')}</h3><p class="fine">Check each one. Untick anything wrong.</p>
        <ul class="list">${legs.map((l, i) => `<li><label class="check" style="align-items:flex-start"><input type="checkbox" checked data-i="${i}"><span>${icon(l.mode)} <strong>${esc(legTitle(l))}</strong><br><span class="fine">${esc([l.date, l.time].filter(Boolean).join(' at ') || 'No date found')}</span></span></label></li>`).join('')}</ul>
        ${src(r.source)}<button class="btn" data-save>Save to my trip</button>`;
      $('[data-save]', found).onclick = () => {
        const keep = $$('[data-i]', found).filter(x => x.checked).map(x => legs[+x.dataset.i]);
        const t = trip(); t.legs.push(...keep); store.set({ trip: t, seen: true });
        go(contact() ? '#/' : '#/contact');
      };
    };
    $('[data-paste]', v).onsubmit = async e => {
      e.preventDefault(); const text = $('#paste', v).value.trim(); if (!text) return;
      found.innerHTML = '<h3>Reading…</h3>';
      try { show(await api('/trip/read', { method: 'POST', body: { text } })); } catch (err) { show({ error: err.message }); }
    };
    $('[data-photo]', v).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      found.innerHTML = '<h3>Reading the photo…</h3>';
      try { show(await api('/trip/read', { method: 'POST', body: { image: await shrink(f) } })); } catch (err) { show({ error: err.message }); }
    };
    $('[data-manual]', v).onsubmit = e => {
      e.preventDefault(); const f = e.currentTarget;
      const l = { mode: f.mode.value, from: f.from.value || null, to: f.mode.value === 'stay' ? null : f.to.value || null, name: f.mode.value === 'stay' ? f.to.value || null : null, date: f.date.value || null, time: f.time.value || null, number: f.number.value || null };
      const t = trip(); t.legs.push(l); store.set({ trip: t, seen: true });
      toast('Added', legTitle(l)); f.reset();
    };
  });
}
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => rej(new Error('That file isn’t a picture I can read.'));
    img.src = URL.createObjectURL(file);
  });
}
function contactView() {
  const c = contact() || {};
  render(`<div class="stack" style="max-width:560px">
    <h1>Who should hear from me?</h1>
    <p class="lede">If your plans change, I can tell one person for you. Optional.</p>
    <form class="slip" data-form>
      <div class="field"><label for="c-name">Name</label><input id="c-name" name="name" value="${esc(c.name || '')}" autocomplete="off" required></div>
      <div class="field"><label for="c-phone">Phone</label><input id="c-phone" name="phone" type="tel" value="${esc(c.phone || '')}" autocomplete="off" placeholder="+49 …"></div>
      <ul class="list">
        <li class="kv"><span><strong>Ask before I call or send</strong><br><span class="fine">Every time. This can’t be turned off.</span></span><strong>Always</strong></li>
        <li class="kv"><span><strong>Calls say I’m an AI</strong><br><span class="fine">And nothing is recorded.</span></span><strong>Always</strong></li>
      </ul>
      <button class="btn">Save</button>
    </form>
    <button class="link" data-skip>Skip for now</button>
  </div>`, v => {
    $('[data-form]', v).onsubmit = e => { e.preventDefault(); const f = e.currentTarget; store.set({ contact: { name: f.name.value.trim(), phone: f.phone.value.trim() }, seen: true }); go('#/'); };
    $('[data-skip]', v).onclick = () => { store.set({ seen: true }); go('#/'); };
  });
}

// ---------- Start ----------
window.addEventListener('hashchange', route);
api('/config').then(c => { config = c; }).catch(() => {}).finally(route);
