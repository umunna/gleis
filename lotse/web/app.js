// Lotse web app: one conversation. You say what's happening; the agent does the work on the
// server and answers with cards. No build step.
import { mount } from './heatwave.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const API = String(window.LOTSE_API || '').replace(/\/$/, '');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const lang = (navigator.language || 'en-GB');

// ---------- Saved on this device ----------
const KEY = 'lotse-v2';
const db = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } },
  set(p) { const s = { ...db.get(), ...p }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} return s; },
};
let thread = db.get().thread || [];
let state = db.get().state || {};
let where = null;
let config = { stt: false, calls: 'simulated', grok: false };
let busy = false;
let spokenInput = false;

async function api(path, { method = 'GET', body, raw, type } = {}) {
  const key = db.get().key;
  const headers = { ...(key ? { 'x-lotse-key': key } : {}) };
  headers['Content-Type'] = raw ? type : 'application/json';
  const r = await fetch(API + path, { method, headers, body: raw || (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.error === 'key') {
    const k = await askKey();
    if (k) { db.set({ key: k }); return api(path, { method, body, raw, type }); }
    throw new Error('This Lotse needs the team key.');
  }
  if (!r.ok) throw new Error(j.error || `Something went wrong (${r.status}).`);
  return j;
}
function askKey() {
  const d = $('#keyDialog');
  return new Promise(res => { d.addEventListener('close', () => res(d.returnValue === 'ok' ? $('#keyInput').value.trim() : null), { once: true }); d.showModal(); });
}
function toast(title, text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
  t.onclick = () => t.remove();
  document.body.append(t);
  setTimeout(() => t.remove(), 6000);
}

// ---------- The circle ----------
function orbHTML(s = 'calm', size, say = '') {
  return `<div class="orb" data-orb data-state="${s}"${size ? ` style="--size:${size}"` : ''}><div class="ring"></div><div class="ring"></div><div class="ring"></div><div class="disc"><canvas aria-hidden="true"></canvas></div>${say ? `<div class="say"><b><span>${esc(say)}</span></b></div>` : ''}</div>`;
}
function wake(root) { for (const el of $$('[data-orb]', root)) if (!el._hw) el._hw = mount($('canvas', el), { state: el.dataset.state }); }
function setOrb(el, s, say) {
  if (!el) return;
  el.dataset.state = s; el._hw?.set(s);
  if (say === undefined) return;
  let b = $('.say', el);
  if (!say) return b?.remove();
  if (!b) { b = document.createElement('div'); b.className = 'say'; el.append(b); }
  b.innerHTML = `<b><span>${esc(say)}</span></b>`;
}
function sleep(root) { for (const el of $$('[data-orb]', root)) { el._hw?.destroy(); el._hw = null; } }

// ---------- Rendering the conversation ----------
const threadEl = $('#thread'), hero = $('#hero');
const STARTERS = ['My flight was cancelled', 'My train is running late', 'My ferry was cancelled', 'My bag didn’t arrive', 'I need a bed tonight'];

function save() { db.set({ thread: thread.slice(-40), state }); }
function draw() {
  hero.hidden = thread.length > 0;
  threadEl.innerHTML = thread.map((m, i) => msgHTML(m, i === thread.length - 1)).join('');
  wire(threadEl);
}
function msgHTML(m, last) {
  if (m.role === 'me') return `<li class="msg me"><div class="bubble">${m.voice ? '<span class="voice">Said aloud</span><br>' : ''}${esc(m.text)}</div></li>`;
  return `<li class="msg lotse">
    ${m.steps?.length ? `<details class="did"><summary>What I did · ${m.steps.length}</summary><ol class="steps">${m.steps.map(s => `<li><strong>${esc(s.label)}</strong>${s.detail ? `<br><span class="fine">${esc(s.detail)}</span>` : ''}${s.source ? ` <span class="src${s.live ? ' live' : ''}"><span>${esc(s.source)}</span></span>` : ''}</li>`).join('')}</ol></details>` : ''}
    ${(m.cards || []).map((c, k) => cardHTML(c, m.id, k)).join('')}
    ${m.text ? `<div class="bubble">${esc(m.text)}</div>` : ''}
    ${last && m.quick?.length ? `<div class="chips">${m.quick.map(q => `<button class="chip" data-say="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
  </li>`;
}
const src = (t, live) => t ? `<span class="src${live ? ' live' : ''}"><span>${esc(t)}</span></span>` : '';
const shortSrc = s => String(s || '').split(/[.(]/)[0].trim();

function cardHTML(c, id, k) {
  if (c.type === 'routes') {
    const live = c.routes?.some(r => r.source === 'live');
    return `<section class="card">
    <header><h3>Trains to ${esc(c.to)}</h3>${src(live ? 'Live' : 'Timetable', live)}</header>
    <ul class="list">${(c.routes || []).map(r => `<li class="route${r.id === c.best ? ' best' : ''}">
      <span class="t">${esc(r.departure)} → ${esc(r.arrival)}</span>${r.id === c.best ? '<span class="tag"><span>First there</span></span>' : '<span></span>'}
      <span class="fine">${esc(r.name)} · ${r.transfers ? `${r.transfers} change${r.transfers > 1 ? 's' : ''}` : 'direct'} · ${Math.floor(r.durationMin / 60)} h ${String(r.durationMin % 60).padStart(2, '0')}</span><span class="fine">${esc(r.source)}</span></li>`).join('')}</ul>
    <p class="fine muted">From ${esc(c.from)}. ${esc(shortSrc(c.source))}.</p></section>`;
  }
  if (c.type === 'owed') return `<section class="card">
    <header><h3>${esc(c.title)}</h3>${src(shortSrc(c.source))}</header>
    ${c.total ? `<div><div class="big">${esc(c.total)}</div>${c.estimate ? '<p class="fine muted">An estimate until the airline gives the cause.</p>' : ''}</div>` : ''}
    <ul class="list">${(c.items || []).map(i => `<li><div class="kv"><strong>${esc(i.label)}</strong><span class="val num">${esc(i.value)}</span></div><p class="fine muted">${esc(i.rule)}</p></li>`).join('')}</ul></section>`;
  if (c.type === 'claim') return `<section class="card">
    <header><h3>Your claim</h3><span class="fine">to ${esc(c.to)}</span></header>
    <pre class="claim">${esc(c.text)}</pre>
    <div class="actions"><button class="btn" data-copy="${id}-${k}">Copy</button>${navigator.share ? `<button class="btn ghost" data-share="${id}-${k}">Share</button>` : ''}</div>
    <p class="fine muted">You send it. I never file anything for you.</p></section>`;
  if (c.type === 'call') return `<section class="card">
    <header><h3>Call ${esc(c.who)}?</h3>${config.calls === 'simulated' ? src('Simulated') : ''}</header>
    <p class="opening">“Hello, this is Lotse, an AI assistant calling for the traveller.”</p>
    <label for="cm-${id}-${k}">Then I’ll say</label>
    <textarea id="cm-${id}-${k}" data-callmsg="${id}-${k}">${esc(c.message)}</textarea>
    <button class="btn wide" data-call="${id}" data-who="${esc(c.who)}" data-k="${k}">Call ${esc(c.who)}</button>
    <p class="fine muted">The call isn’t recorded.${config.calls === 'simulated' ? ' Calls are simulated until the call service is connected: nobody is dialled.' : ''}</p></section>`;
  if (c.type === 'stays') return `<section class="card">
    <header><h3>Beds nearby</h3>${src('OpenStreetMap')}</header>
    <ul class="list">${(c.places || []).map(p => `<li><div class="kv"><strong>${esc(p.name)}</strong><span class="val num fine">${esc(p.walkMin)} min walk</span></div>
      <p class="fine muted">${esc(p.kind)}${p.stepFree === 'yes' ? ' · step-free' : ''}${p.open24h ? ' · open 24 h' : ''}</p>
      <div class="actions" style="margin-top:8px">${p.phone ? `<a class="btn" href="tel:${esc(String(p.phone).replace(/[^+\d]/g, ''))}">Call</a>` : ''}<a class="btn ghost" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${Number(p.lat)}&mlon=${Number(p.lon)}#map=18/${Number(p.lat)}/${Number(p.lon)}">Map</a></div></li>`).join('')}</ul>
    <p class="fine muted">Prices and free rooms aren’t on the map. Call them; closest first.</p></section>`;
  if (c.type === 'location') return `<section class="card"><h3>Where are you?</h3><p class="fine">Share your location once and I’ll look near you.</p><button class="btn" data-locate>Share my location</button></section>`;
  return '';
}

function findCard(ref) { const [id, k] = ref.split('-'); return thread.find(m => m.id === id)?.cards?.[+k]; }
function wire(root) {
  $$('[data-say]', root).forEach(b => (b.onclick = () => send(b.dataset.say)));
  $$('[data-copy]', root).forEach(b => (b.onclick = async () => { try { await navigator.clipboard.writeText(findCard(b.dataset.copy).text); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1600); } catch { toast('Couldn’t copy', 'Select the text and copy it yourself.'); } }));
  $$('[data-share]', root).forEach(b => (b.onclick = () => navigator.share({ title: 'My claim', text: findCard(b.dataset.share).text }).catch(() => {})));
  $$('[data-locate]', root).forEach(b => (b.onclick = async () => {
    try { await locate(); const lastMe = [...thread].reverse().find(m => m.role === 'me'); send(lastMe ? lastMe.text : 'Find me a bed nearby'); }
    catch (e) { toast('No location', e.message); }
  }));
  $$('[data-call]', root).forEach(b => (b.onclick = () => callSheet(b.dataset.call, b.dataset.who, $(`[data-callmsg="${b.dataset.call}-${b.dataset.k}"]`, root).value)));
}
function locate() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('This browser can’t share location.'));
    navigator.geolocation.getCurrentPosition(p => { where = { lat: p.coords.latitude, lon: p.coords.longitude }; res(where); }, () => rej(new Error('Location was not shared.')), { timeout: 12000, maximumAge: 300000 });
  });
}
const scrollEnd = () => requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: reduced.matches ? 'auto' : 'smooth' }));

// ---------- One turn ----------
async function send(text, { voice = false } = {}) {
  text = String(text || '').trim();
  if (!text || busy) return;
  busy = true; spokenInput = voice;
  try { speechSynthesis.cancel(); } catch {}
  thread.push({ role: 'me', text, voice });
  draw(); save();
  const work = document.createElement('li');
  work.className = 'msg lotse';
  work.innerHTML = `<div class="working">${orbHTML('working', '46px')}<p class="now" aria-live="polite">On it<span>Reading what you said</span></p></div>`;
  threadEl.append(work); wake(work); scrollEnd();
  const steps = [];
  try {
    const history = thread.slice(-13, -1).map(m => ({ role: m.role, text: m.text || '' }));
    const { id } = await api('/chat', { method: 'POST', body: { text, history, state, where } });
    const reply = await new Promise((resolve, reject) => {
      const es = new EventSource(API + '/events/' + id);
      const t = setTimeout(() => { es.close(); reject(new Error('That took too long. Try again.')); }, 90000);
      es.addEventListener('step', e => {
        const s = JSON.parse(e.data); steps.push(s);
        const now = $('.now', work); if (now) now.innerHTML = `${esc(s.label)}<span>${esc(s.detail || '')}</span>`;
      });
      es.addEventListener('reply', e => { clearTimeout(t); es.close(); resolve(JSON.parse(e.data)); });
      es.addEventListener('error', e => { if (e.data) { clearTimeout(t); es.close(); reject(new Error(JSON.parse(e.data).error)); } });
    });
    state = reply.state || state;
    thread.push({ role: 'lotse', id, text: reply.text, cards: reply.cards, quick: reply.quick, steps });
    if (spokenInput && reply.text) speak(reply.text);
  } catch (e) {
    thread.push({ role: 'lotse', id: 'e' + Date.now(), text: e.message, steps });
  }
  sleep(work); busy = false;
  draw(); save(); scrollEnd();
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/€(\d+)/g, '$1 euros'));
  u.lang = lang; u.rate = 1.02;
  const voices = speechSynthesis.getVoices();
  const v = voices.find(v => v.lang === lang && /Samantha|Daniel|Google|Natural|Premium|Enhanced/i.test(v.name)) || voices.find(v => v.lang?.startsWith(lang.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// ---------- Voice: every modern browser ----------
// With the Grok key: record with MediaRecorder (webm on Chrome/Firefox, mp4 on Safari and
// iPhone) and transcribe on the server. Without it: the browser's own speech recognition.
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
function pickMime() {
  for (const t of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/aac']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  return '';
}
async function listen() {
  if (busy) return;
  try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} // iOS: unlock speaking later
  const server = config.stt && navigator.mediaDevices?.getUserMedia && window.MediaRecorder;
  if (!server && !Rec) return toast('Voice isn’t available here', 'This browser can’t listen yet. Type instead, or try Chrome or Safari.');
  const ov = $('#sheet');
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet center" role="dialog" aria-modal="true" aria-labelledby="lt">
    ${orbHTML('listening', 'min(64vw, 38vh, 300px)')}
    <h2 id="lt">I’m listening</h2>
    <p class="live-text" data-live>Tell me what’s happening.</p>
    <span class="timer" data-timer>0:00</span>
    <div class="row"><button class="btn ghost" data-cancel>Cancel</button><button class="btn" data-done>Done</button></div>
  </div>`;
  wake(ov);
  const orb = $('[data-orb]', ov), live = $('[data-live]', ov), timerEl = $('[data-timer]', ov);
  let stream, rec, recog, ac, raf, chunks = [], finished = false, heard = '';
  const t0 = Date.now();
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); timerEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= 60) done(); }, 250);
  const close = () => { clearInterval(tick); cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); ac?.close().catch(() => {}); sleep(ov); ov.hidden = true; ov.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const cancel = () => { finished = true; try { rec?.stop(); recog?.abort(); } catch {} close(); };
  const onKey = e => { if (e.key === 'Escape') cancel(); };
  document.addEventListener('keydown', onKey);
  async function done() {
    if (finished) return; finished = true;
    clearInterval(tick);
    if (server && rec) {
      setOrb(orb, 'working', 'Writing it down'); live.textContent = 'One moment…';
      rec.onstop = async () => {
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        close();
        try {
          const r = await api(`/voice/stt?lang=${encodeURIComponent(lang)}`, { method: 'POST', raw: blob, type: (blob.type || 'audio/webm').split(';')[0] });
          if (r.text) send(r.text, { voice: true }); else toast('I didn’t catch that', r.note || 'Try again, a little closer.');
        } catch (e) { toast('Voice failed', e.message); }
      };
      rec.stop();
    } else {
      try { recog?.stop(); } catch {}
      setTimeout(() => { close(); if (heard.trim()) send(heard, { voice: true }); else toast('I didn’t catch that', 'Try again, or type.'); }, 400);
    }
  }
  $('[data-done]', ov).onclick = done;
  $('canvas', ov).addEventListener('click', done);
  $('[data-cancel]', ov).onclick = cancel;
  try {
    if (server) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mime = pickMime();
      rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.start(250);
      try { // the waves follow the voice
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += ((b - 128) / 128) ** 2; orb._hw?.level(Math.min(1, Math.sqrt(s / buf.length) * 6)); raf = requestAnimationFrame(loop); };
        loop();
      } catch {}
      live.textContent = 'Speak, then tap Done.';
    } else {
      recog = new Rec(); recog.lang = lang; recog.interimResults = true; recog.continuous = true;
      recog.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(' '); live.textContent = heard; orb._hw?.level(0.6); setTimeout(() => orb._hw?.level(0.15), 180); };
      recog.onerror = e => { if (finished) return; finished = true; close(); toast('Voice stopped', e.error === 'not-allowed' ? 'Allow the microphone to talk to me.' : 'Try again, or type.'); };
      recog.onend = () => { if (!finished) done(); };
      recog.start();
    }
  } catch (e) {
    finished = true; close();
    toast('Microphone blocked', /denied|allowed|permission/i.test(String(e.message) + e.name) ? 'Allow the microphone in your browser settings, then try again.' : e.message);
  }
}

// ---------- Calling ----------
async function callSheet(id, who, message) {
  const ov = $('#sheet');
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet center" role="dialog" aria-modal="true" aria-labelledby="ct">
    <span class="badge-sim" data-sim hidden><span>Simulated</span></span>
    ${orbHTML('calling', 'min(56vw, 30vh, 240px)', 'Dialling')}
    <h2 id="ct">Calling ${esc(who)}</h2>
    <p class="fine" data-status>I say I’m an AI first. Nothing is recorded.</p>
    <ol class="thread" data-lines aria-live="polite"></ol>
    <button class="btn ghost wide" data-close>Close</button>
  </div>`;
  wake(ov);
  const orb = $('[data-orb]', ov);
  const es = new EventSource(API + '/events/' + id);
  const started = Date.now(); let timer = 0;
  const close = () => { es.close(); clearInterval(timer); sleep(ov); ov.hidden = true; ov.innerHTML = ''; };
  $('[data-close]', ov).onclick = close; $('[data-close]', ov).focus();
  const seen = new Set();
  es.addEventListener('call', e => {
    if (seen.has(e.data)) return; seen.add(e.data);
    const d = JSON.parse(e.data);
    if (new Date(d.at).getTime() < started - 2000) return;
    if (d.simulated) $('[data-sim]', ov).hidden = false;
    if (d.status === 'connected' || d.status === 'ringing') {
      const t0 = Date.now(); clearInterval(timer);
      timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); setOrb(orb, 'calling', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }, 1000);
      $('[data-status]', ov).textContent = d.simulated ? 'Simulated: nobody was dialled.' : d.status === 'ringing' ? 'Ringing…' : 'Connected. Not recorded.';
    }
    if (d.text) $('[data-lines]', ov).insertAdjacentHTML('beforeend', `<li class="msg ${d.speaker === 'Lotse' ? 'lotse' : 'me'}"><div class="bubble">${esc(d.text)}</div></li>`);
    if (d.status === 'ended' || d.status === 'failed') {
      clearInterval(timer); setOrb(orb, 'calm', d.status === 'ended' ? 'Done' : 'Failed');
      $('[data-status]', ov).textContent = d.note || d.error || 'Call ended.';
      es.close();
    }
  });
  try { await api(`/session/${id}/call`, { method: 'POST', body: { contact: who, message } }); }
  catch (e) { $('[data-status]', ov).textContent = e.message; setOrb(orb, 'calm', 'Failed'); }
}

// ---------- What Lotse knows ----------
function menu() {
  const ov = $('#sheet');
  const c = state.contact || {};
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt">
    <h2 id="mt">What I know</h2>
    <form class="card" data-contact>
      <h3>Who I tell</h3>
      <label for="cn">Name</label><input id="cn" name="name" value="${esc(c.name || '')}" autocomplete="off">
      <label for="cp">Phone</label><input id="cp" name="phone" type="tel" value="${esc(c.phone || '')}" autocomplete="off" placeholder="+49 …">
      <button class="btn">Save</button>
    </form>
    ${state.trip?.legs?.length ? `<section class="card"><h3>Your trip</h3><ul class="list">${state.trip.legs.map(l => `<li class="kv"><span>${esc(l.mode)}: ${esc([l.from, l.to].filter(Boolean).join(' to ') || l.number || '')}</span><span class="val fine">${esc([l.date, l.time].filter(Boolean).join(' '))}</span></li>`).join('')}</ul></section>` : ''}
    <section class="card">
      <h3>How I work</h3>
      <p class="fine">I’m an AI. I find routes, work out what you’re owed under EU rules and write your claims. I ask before I call, send or book anything, and calls are never recorded.</p>
      <p class="fine muted">${config.grok ? 'Thinking with Grok.' : 'Offline mode: I handle common trip problems. Open questions come on with the Grok key.'} Voice: ${config.stt ? 'works in every browser.' : (Rec ? 'uses this browser’s speech recognition.' : 'not available in this browser yet.')}</p>
    </section>
    <div class="row"><button class="btn ghost" data-new>New conversation</button><button class="btn ghost" data-wipe>Delete everything</button></div>
    <button class="btn wide" data-close>Done</button>
  </div>`;
  const close = () => { ov.hidden = true; ov.innerHTML = ''; ov.onclick = null; };
  ov.onclick = e => { if (e.target === ov) close(); };
  $('[data-close]', ov).onclick = close;
  $('[data-contact]', ov).onsubmit = e => { e.preventDefault(); const f = e.currentTarget; state.contact = { name: f.name.value.trim(), phone: f.phone.value.trim() }; save(); toast('Saved', state.contact.name ? `I’ll tell ${state.contact.name} when you ask me to.` : 'Nobody to tell for now.'); close(); };
  $('[data-new]', ov).onclick = () => { thread = []; state = { contact: state.contact, name: state.name, trip: state.trip }; save(); draw(); close(); };
  $('[data-wipe]', ov).onclick = () => { if (confirm('Delete the conversation, your trip and your contact from this device?')) { localStorage.removeItem(KEY); thread = []; state = {}; draw(); close(); } };
}

// ---------- Composer ----------
const form = $('#composer'), input = $('#input'), mic = $('#micBtn'), sendBtn = $('#sendBtn');
const sync = () => {
  const has = input.value.trim().length > 0;
  mic.hidden = has; sendBtn.hidden = !has;
  input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px';
};
input.addEventListener('input', sync);
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
form.onsubmit = e => { e.preventDefault(); const t = input.value; input.value = ''; sync(); send(t); };
mic.onclick = listen;
$('#menuBtn').onclick = menu;
$('#heroOrb canvas').addEventListener('click', () => setTimeout(listen, 250)); // tap the circle to talk (after its ripple)

$('#starters').innerHTML = STARTERS.map(q => `<button class="chip" data-say="${esc(q)}">${esc(q)}</button>`).join('');
wake(hero);
wire(hero);
draw();
if (thread.length) scrollEnd();

api('/config').then(c => { config = { ...config, ...c }; draw(); if (new URLSearchParams(location.search).get('talk') === '1') listen(); }).catch(() => {});
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {});
