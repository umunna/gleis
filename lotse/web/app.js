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
const saved = db.get();
const lastChat = { thread: saved.thread || [], state: saved.state || {} };
let thread = [];
let state = { contact: lastChat.state.contact, name: lastChat.state.name, seen: lastChat.state.seen };
let where = null;
let config = { stt: false, calls: 'simulated', grok: false };
let busy = false;
let spokenInput = false;
let talking = false; // a spoken back-and-forth: listen again after each spoken answer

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
const STARTERS = ['Watch my train', 'My flight was cancelled', 'My train is running late', 'My ferry was cancelled', 'My bag didn’t arrive', 'I need a bed tonight'];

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
    <header><h3>Call ${esc(c.who)}?</h3>${config.calls !== 'mazed' ? src('Simulated') : ''}</header>
    <p class="opening">“Hello, this is Lotse, an AI assistant calling for the traveller.”</p>
    <label for="cm-${id}-${k}">Then I’ll say</label>
    <textarea id="cm-${id}-${k}" data-callmsg="${id}-${k}">${esc(c.message)}</textarea>
    <button class="btn wide" data-call="${id}" data-who="${esc(c.who)}" data-k="${k}">Call ${esc(c.who)}</button>
    <p class="fine muted">The call isn’t recorded.${config.calls !== 'mazed' ? ' Calls are simulated until the call service is connected: nobody is dialled.' : ''}</p></section>`;
  if (c.type === 'stays') return `<section class="card">
    <header><h3>Beds nearby</h3>${src('OpenStreetMap')}</header>
    <ul class="list">${(c.places || []).map(p => `<li><div class="kv"><strong>${esc(p.name)}</strong><span class="val num fine">${esc(p.walkMin)} min walk</span></div>
      <p class="fine muted">${esc(p.kind)}${p.stepFree === 'yes' ? ' · step-free' : ''}${p.open24h ? ' · open 24 h' : ''}</p>
      <div class="actions" style="margin-top:8px">${p.phone ? `<a class="btn" href="tel:${esc(String(p.phone).replace(/[^+\d]/g, ''))}">Call</a>` : ''}<a class="btn ghost" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${Number(p.lat)}&mlon=${Number(p.lon)}#map=18/${Number(p.lat)}/${Number(p.lon)}">Map</a></div></li>`).join('')}</ul>
    <p class="fine muted">Prices and free rooms aren’t on the map. Call them; closest first.</p></section>`;
  if (c.type === 'watch') return `<section class="card watch" data-watch="${esc(c.id)}">${watchInner(c.id, c)}</section>`;
  if (c.type === 'plan') return planHTML(c);
  if (c.type === 'location') return `<section class="card"><h3>Where are you?</h3><p class="fine">Share your location once and I’ll look near you.</p><button class="btn" data-locate>Share my location</button></section>`;
  return '';
}

// ---------- Watching a train ----------
const watchSnap = {}, following = {}, lastIncoming = {};
const tm = (iso, tz) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'Europe/Berlin' }) : '–');
const MSG = { simulated: 'Simulated, not sent', calling: 'Calling…', delivered: 'Delivered', failed: 'Couldn’t reach them', none: '' };
function watchInner(id, c) {
  const w = { ...c, ...(watchSnap[id] || {}) };
  const s = w.last || null, active = !['stopped', 'arrived', 'gone'].includes(w.phase);
  const pill = !s ? '<span class="pill ok">Checking</span>' : s.cancelled ? '<span class="pill bad">Cancelled</span>' : s.arrDelay >= 20 ? `<span class="pill bad">+${s.arrDelay} min</span>` : s.arrDelay >= 1 ? `<span class="pill late">+${s.arrDelay} min</span>` : '<span class="pill ok">On time</span>';
  const said = {
    watching: 'I’ll call you here if it runs 20+ min late, is cancelled or a connection breaks.',
    rescuing: 'Something’s wrong. I’m finding you a way.',
    calling: 'I’m calling you about this.',
    switched: 'You switched trains. I’m watching the new one until you arrive.',
    kept: 'You’re staying on. I’m still watching.',
    no_answer: 'You didn’t answer, so I changed nothing. Still watching.',
    arrived: 'You’ve arrived. I re-checked your claim.',
    stopped: 'Not watching any more.',
    gone: 'Not watching any more: the server restarted. Tell me the train again.',
  }[w.phase] || '';
  const src = w.replay ? `<span class="replay-tag">Replay of real data, captured ${esc(new Date(w.replay).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span>`
    : s ? `<span class="checked">${s.live ? `Live from the operator · checked ${tm(s.checkedAt, 'Europe/Vienna')}` : 'Timetable only: no live data for this train'}</span>` : '';
  return `<div class="row1"><h3>${w.phase === 'switched' ? 'Watching your new train' : `Watching ${esc(w.label || 'your train')}`}</h3>${pill}</div>
    ${s ? `<div class="route-line">${esc(s.from)} ${tm(s.schedDep, s.tz)} → ${esc(s.to)} ${s.arrDelay >= 1 && !s.cancelled ? `<span class="was">${tm(s.schedArr, s.tz)}</span> ${tm(s.arr, s.tz)}` : tm(s.schedArr, s.tz)}</div>` : `<div class="route-line">${esc(w.from || '')} → ${esc(w.to || '')}</div>`}
    ${s?.alert ? `<p class="fine">${esc(s.alert)}</p>` : ''}
    <p class="fine">${said}</p>${src}
    ${w.demo ? `<p class="fine muted">${esc(w.demo)}</p>` : ''}
    <div class="actions">${w.phase === 'calling' && lastIncoming[id] ? `<button class="btn" data-pickup="${esc(id)}">Answer Lotse</button>` : ''}<a class="btn ghost" href="/log.html?id=${encodeURIComponent(id)}">Action log</a>${active ? `<button class="btn soft" data-stopwatch="${esc(id)}">Stop</button>` : ''}</div>`;
}
function planHTML(c) {
  const m = c.message;
  return `<section class="card"><header><h3>${c.after ? 'Your new plan' : 'Who I told'}</h3>${c.saved > 0 ? `<span class="saved">${c.saved} min sooner</span>` : ''}</header>
    ${c.after ? `<div class="plan"><span class="lbl">Was</span><span class="was">${esc(c.before.dep)} ${esc(c.before.name)} → ${esc(c.before.arr)}</span><span class="lbl">Now</span><strong>${esc(c.after.dep)} ${esc(c.after.name)} → ${esc(c.after.arr)}</strong></div>
    <p class="fine muted">From ${esc(c.after.from)}, ${c.after.transfers ? `${c.after.transfers} change${c.after.transfers > 1 ? 's' : ''}` : 'direct'}. I didn’t buy a ticket.</p>` : ''}
    ${m?.to ? `<div class="kv"><span>Told ${esc(m.to)}</span><span class="val fine">${MSG[m.status] || esc(m.status)}</span></div>` : ''}</section>`;
}
function refreshWatch(id) { for (const el of $$(`[data-watch="${CSS.escape(id)}"]`)) { el.innerHTML = watchInner(id, { id }); wire(el); } }

function follow(id) {
  if (following[id]) return;
  const es = new EventSource(API + '/events/' + id);
  following[id] = es;
  const seen = () => state.seen?.[id] || '';
  const fresh = d => { if (d.at <= seen()) return false; state.seen = { ...(state.seen || {}), [id]: d.at }; save(); return true; };
  es.addEventListener('watch', e => { const d = JSON.parse(e.data); watchSnap[id] = { ...(watchSnap[id] || {}), phase: d.phase, last: d.state, replay: d.replay }; refreshWatch(id); });
  es.addEventListener('incoming', e => { const d = JSON.parse(e.data); lastIncoming[id] = d; watchSnap[id] = { ...(watchSnap[id] || {}), phase: 'calling' }; refreshWatch(id); if (fresh(d)) ring(id, d); });
  es.addEventListener('voice', e => { const d = JSON.parse(e.data); if (fresh(d)) callLine(id, d); });
  es.addEventListener('phonecall', e => {
    const d = JSON.parse(e.data);
    if (!fresh(d)) return;
    if (d.status === 'answered' && !d.live && call?.id === id && !call.answered) { const t = $('#call .glowtxt'); if (t) t.textContent = 'You picked up. Lotse is talking with you on the phone.'; }
    if (d.status === 'answered' && d.live && call?.id === id) liveNote('Lotse is listening. Just talk.');
    if (d.status === 'failed' && !d.live) toast('Your phone didn’t ring', `${d.error || ''} Answer here instead.`);
    if (d.status === 'failed' && d.live && call?.id === id && call.live) liveFallback(id, d.error);
  });
  es.addEventListener('message', e => {
    const d = JSON.parse(e.data);
    for (const m of thread) for (const c of m.cards || []) if (c.type === 'plan' && c.message && c.message.at === d.at) c.message = d;
    save(); draw();
  });
  es.addEventListener('done', e => {
    const d = JSON.parse(e.data);
    watchSnap[id] = { ...(watchSnap[id] || {}), phase: d.phase };
    refreshWatch(id);
    if (!fresh(d)) return;
    callDone(id, d);
    const text = { switched: `You’re on the new train${d.outcome?.savedMin > 0 ? `, ${d.outcome.savedMin} minutes sooner` : ''}. I’m watching it until you arrive.`, kept: 'You’re staying on your train. I’m still watching.', arrived: `You’ve arrived${d.outcome?.actualDelay > 0 ? `, ${d.outcome.actualDelay} min after your original plan` : ''}. I re-checked your claim against the real arrival.`, no_answer: 'You didn’t answer, so I changed nothing. I’m still watching your train.' }[d.phase];
    if (text) { thread.push({ role: 'lotse', id: 'w' + Date.now().toString(36), text, cards: d.cards || [] }); save(); draw(); scrollEnd(); }
  });
}

// ---------- Lotse calls you ----------
let call = null, ringTimer = 0, ringCtx = null;
const speakQ = { p: Promise.resolve() };
// One calm female voice everywhere. Best natural ones first, then any female voice in the language.
const SOFT = /Ava|Emma|Jenny|Aria|Libby|Sonia|Natasha|Samantha|Serena|Karen|Moira|Tessa|Fiona|Victoria|Allison|Susan|Zira|Hazel|Katja|Amala|Seraphina|Anna|Petra|Helena|Hedda|Ingrid|Colette|Denise|Elvira|Isabella|Elsa|Fenna|Google UK English Female|Google US English|female/i;
const HARD = /Daniel|Guy|Ryan|Thomas|Alex|Fred|Arthur|Oliver|David|Mark|George|Conrad|Killian|Stefan|Henri|Male/i;
function softVoice() {
  const all = speechSynthesis.getVoices(), two = lang.slice(0, 2);
  const mine = all.filter(v => v.lang === lang), near = all.filter(v => v.lang?.startsWith(two));
  const ok = v => SOFT.test(v.name) && !HARD.test(v.name), good = v => /Natural|Neural|Premium|Enhanced|Online/i.test(v.name);
  return mine.find(v => ok(v) && good(v)) || near.find(v => ok(v) && good(v)) || mine.find(ok) || near.find(ok)
    || mine.find(v => !HARD.test(v.name)) || near.find(v => !HARD.test(v.name)) || null;
}
try { speechSynthesis.onvoiceschanged = () => {}; speechSynthesis.getVoices(); } catch {}

// The device's own voice is only the offline fallback: with Mazed set up, Percept-1 is Lotse's only voice.
const deviceVoice = () => config.calls === 'simulated';
function sayAloud(text) {
  if (!deviceVoice()) return speakQ.p;
  speakQ.p = speakQ.p.then(() => new Promise(res => {
    const fallback = setTimeout(res, 900 + text.length * 65);
    try {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text.replace(/€(\d+)/g, '$1 euros').replace(/\bmin\b/g, 'minutes'));
      u.lang = lang; u.rate = 0.96; u.pitch = 1.05;
      const v = softVoice();
      if (v) u.voice = v;
      u.onend = u.onerror = () => { clearTimeout(fallback); setTimeout(res, 250); };
      speechSynthesis.speak(u);
    } catch {}
  }));
  return speakQ.p;
}
function ringtone(on) {
  clearInterval(ringTimer);
  try { navigator.vibrate?.(on ? [500, 250, 500, 250, 500] : 0); } catch {}
  if (!on) return;
  const burst = () => {
    try {
      ringCtx = ringCtx || new (window.AudioContext || window.webkitAudioContext)();
      ringCtx.resume?.();
      for (const [f, t0] of [[880, 0], [660, 0.18], [880, 0.5], [660, 0.68]]) {
        const o = ringCtx.createOscillator(), g = ringCtx.createGain(), t = ringCtx.currentTime + t0;
        o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.16);
        o.connect(g).connect(ringCtx.destination); o.start(t); o.stop(t + 0.18);
      }
      navigator.vibrate?.([500, 250, 500]);
    } catch {}
  };
  burst(); ringTimer = setInterval(burst, 2600);
}

// ---------- talking with Lotse: Percept-1's voice, Grok's answers ----------
let talk = null;
const liveVoice = () => config.grok && config.calls !== 'simulated';
const talkOrListen = () => (liveVoice() ? talkLive() : listen());
function talkNote(text) { const n = talk && $('[data-livenote]', talk.ov); if (n) n.textContent = text; }
function talkLine(who, text) {
  const box = talk && $('[data-lines]', talk.ov);
  if (!box) return;
  box.insertAdjacentHTML('beforeend', `<li class="msg ${who === 'You' ? 'me' : 'lotse'}"><div class="bubble">${esc(text)}</div></li>`);
  box.scrollTop = box.scrollHeight;
}
async function talkLive() {
  if (talk || call) return;
  talking = false;
  try { speechSynthesis.cancel(); } catch {}
  const ov = $('#call');
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet center calling" role="dialog" aria-modal="true" aria-labelledby="tlt">
    ${orbHTML('listening', 'min(34vw, 18vh, 150px)')}
    <h2 id="tlt">Talking with Lotse</h2>
    <p class="fine"><span class="glowtxt" data-livenote>Connecting…</span></p>
    <ol class="thread" data-lines aria-live="polite"></ol>
    <button class="btn answer" data-hang>Hang up</button>
  </div>`;
  wake(ov);
  talk = { ov, steps: [] };
  $('[data-hang]', ov).onclick = talkEnd;
  const mine = talk;
  try {
    const LK = await loadLiveKit();
    const history = thread.slice(-12).map(m => ({ role: m.role, text: m.text || '' }));
    const j = await api('/talk', { method: 'POST', body: { history, state, where } });
    if (talk !== mine) { api(`/talk/${j.id}/end`, { method: 'POST' }).catch(() => {}); return; }
    mine.id = j.id;
    const es = mine.es = new EventSource(API + '/events/' + j.id);
    const seen = new Set(), once = d => (seen.has(d.at + d.type) ? false : (seen.add(d.at + d.type), true)); // a reconnect replays history
    es.addEventListener('heard', e => { const d = JSON.parse(e.data); if (!once(d)) return; mine.steps = []; thread.push({ role: 'me', text: d.text, voice: true }); save(); draw(); scrollEnd(); talkLine('You', d.text); });
    es.addEventListener('step', e => { const d = JSON.parse(e.data); if (once(d)) mine.steps.push(d); });
    es.addEventListener('reply', e => {
      const r = JSON.parse(e.data);
      if (!once(r)) return;
      state = r.state || state;
      thread.push({ role: 'lotse', id: j.id + 'r' + thread.length, text: r.text, cards: r.cards, quick: r.quick, steps: mine.steps });
      for (const c of r.cards || []) if (c.type === 'watch') { watchSnap[c.id] = { ...c }; follow(c.id); }
      save(); draw(); scrollEnd();
    });
    es.addEventListener('voice', e => { const d = JSON.parse(e.data); if (once(d) && d.speaker === 'Lotse') { talkLine('Lotse', d.text); talkNote('Lotse is listening. Just talk. Nothing is recorded.'); } });
    es.addEventListener('phonecall', e => {
      const d = JSON.parse(e.data);
      if (d.status === 'connected') talkNote('Lotse is listening. Just talk. Nothing is recorded.');
      if (d.status === 'failed') talkNote('Live voice didn’t start: ' + (d.error || 'unknown error') + ' Type your question instead.');
      if (d.status === 'ended' && talk === mine) talkEnd();
    });
    const room = mine.room = new LK.Room({ adaptiveStream: true });
    room.on(LK.RoomEvent.TrackSubscribed, track => {
      if (track.kind !== 'audio') return;
      const el = track.attach(); el.dataset.lotseAudio = '1'; el.hidden = true; document.body.appendChild(el);
    });
    await room.connect(j.url, j.token);
    await room.startAudio?.();
    await room.localParticipant.setMicrophoneEnabled(true);
    if (talk === mine && !$('[data-lines] li', mine.ov)) talkNote('Connected. Lotse is about to speak.');
  } catch (e) {
    if (talk === mine) talkNote('Live voice didn’t start: ' + e.message + ' Type your question instead.');
  }
}
function talkEnd() {
  const t = talk;
  if (!t) return;
  talk = null;
  try { t.room?.disconnect(); } catch {}
  t.es?.close();
  dropAudio();
  if (t.id) api(`/talk/${t.id}/end`, { method: 'POST' }).catch(() => {});
  sleep(t.ov); t.ov.hidden = true; t.ov.innerHTML = '';
}

function ring(id, d) {
  talkEnd(); // a rescue call takes over the line
  talking = false;
  const ov = $('#call');
  const label = watchSnap[id]?.label || $('[data-watch] h3')?.textContent?.replace('Watching ', '') || 'your train';
  call = { id, d, answered: false };
  ov.hidden = false;
  ov.innerHTML = `<div class="sheet center calling ringing" role="dialog" aria-modal="true" aria-labelledby="clt">
    ${orbHTML('calling', 'min(48vw, 26vh, 220px)')}
    <h2 id="clt">Lotse is calling</h2>
    <p class="fine"><span class="glowtxt">About ${esc(label)}</span></p>
    ${d.replay ? '<span class="replay-tag">Replay of real data</span>' : ''}
    <div class="answers"><button class="btn ghost" data-later>Later</button><button class="btn answer" data-answer>Answer</button></div>
  </div>`;
  wake(ov);
  if (d.phone) {
    $('#clt', ov).textContent = 'Lotse is calling your phone';
    $('.glowtxt', ov).textContent = `About ${label}. Pick up your phone, or answer here.`;
    $('[data-answer]', ov).textContent = 'Answer here';
    $('[data-later]', ov).textContent = 'Close';
  } else ringtone(true);
  document.title = 'Lotse is calling';
  $('[data-answer]', ov).onclick = () => answerCall(id, d);
  $('[data-answer]', ov).focus();
  $('[data-later]', ov).onclick = closeCall;
}
// ---------- live voice: Mazed Percept-1 in a LiveKit room ----------
function loadLiveKit() {
  if (window.LivekitClient) return Promise.resolve(window.LivekitClient);
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = '/vendor/livekit-client.umd.js';
    sc.onload = () => (window.LivekitClient ? res(window.LivekitClient) : rej(new Error('Voice library didn’t load.')));
    sc.onerror = () => rej(new Error('Voice library didn’t load.'));
    document.head.appendChild(sc);
  });
}
function liveNote(text) { const n = $('#call [data-livenote]'); if (n) n.textContent = text; }
function dropAudio() { for (const a of $$('audio[data-lotse-audio]')) a.parentNode?.removeChild(a); }
async function liveConnect(id) {
  const LK = await loadLiveKit();
  const j = await api(`/watch/${id}/live`, { method: 'POST' });
  const room = new LK.Room({ adaptiveStream: true });
  room.on(LK.RoomEvent.TrackSubscribed, track => {
    if (track.kind !== 'audio') return;
    const el = track.attach(); el.dataset.lotseAudio = '1'; el.hidden = true; document.body.appendChild(el);
  });
  room.on(LK.RoomEvent.Disconnected, () => { dropAudio(); if (call?.room === room) call.room = null; });
  await room.connect(j.url, j.token);
  await room.startAudio?.();
  await room.localParticipant.setMicrophoneEnabled(true);
  return room;
}
function liveEnd() { const r = call?.room; if (r) { call.room = null; try { r.disconnect(); } catch {} } dropAudio(); }
async function liveFallback(id, why) {
  if (!call || call.id !== id) return;
  liveEnd(); call.live = false;
  liveNote('Live voice didn’t start' + (why ? ': ' + why : '.') + ' Here’s what Lotse wanted to say.');
  for (const line of call.d.lines) addLine('Lotse', line);
  const opts = $('#call [data-opts]'); if (opts) opts.hidden = false;
  const v = $('#call [data-voice]'); if (v) v.hidden = false;
}

function closeCall() { liveEnd(); ringtone(false); document.title = 'Lotse'; try { speechSynthesis.cancel(); } catch {} speakQ.p = Promise.resolve(); const ov = $('#call'); sleep(ov); ov.hidden = true; ov.innerHTML = ''; call = null; }
async function answerCall(id, d) {
  ringtone(false); document.title = 'Lotse';
  try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} // iOS: speaking needs this tap
  const ov = $('#call');
  call = { id, d, answered: true, live: !!d.live };
  ov.innerHTML = `<div class="sheet center calling" role="dialog" aria-modal="true" aria-labelledby="clt">
    ${orbHTML('calling', 'min(34vw, 18vh, 150px)', '0:00')}
    <h2 id="clt">Lotse</h2>
    ${d.replay ? '<span class="replay-tag">Replay of real data</span>' : ''}
    ${d.live ? '<p class="fine"><span class="glowtxt" data-livenote>Connecting you to Lotse…</span></p>' : ''}
    <ol class="thread" data-lines aria-live="polite"></ol>
    <div class="answers" data-opts hidden>${d.options.map(o => `<button class="btn${/^no/i.test(o) ? ' ghost' : ''}" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}<button class="round ghost" data-voice aria-label="Answer by voice"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg></button></div>
    <button class="link" data-hang style="color:#fff">Hang up</button>
  </div>`;
  wake(ov);
  const orb = $('[data-orb]', ov), t0 = Date.now();
  call.timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); setOrb(orb, 'calling', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }, 1000);
  $('[data-hang]', ov).onclick = () => { clearInterval(call?.timer); closeCall(); };
  const post = async text => {
    $$('[data-opt]', ov).forEach(b => (b.disabled = true));
    try { await api(`/watch/${id}/answer`, { method: 'POST', body: { text } }); } catch (e) { toast('Couldn’t answer', e.message); }
    $$('[data-opt]', ov).forEach(b => (b.disabled = false));
  };
  $$('[data-opt]', ov).forEach(b => (b.onclick = () => post(b.dataset.opt)));
  $('[data-voice]', ov).onclick = () => listen(t => post(t));
  if (d.live) {
    // Percept-1 speaks and listens; the buttons stay as a quiet backup.
    $('[data-voice]', ov).hidden = true;
    $('[data-opts]', ov).hidden = false;
    try {
      const room = await liveConnect(id);
      if (!call?.answered || call.id !== id) { room.disconnect(); return; }
      call.room = room;
      liveNote('Connected. Lotse is about to speak. Nothing is recorded.');
    } catch (e) { liveFallback(id, e.message); }
    return;
  }
  for (const line of d.lines) { if (!call?.answered) return; addLine('Lotse', line); await sayAloud(line); }
  if (!call?.answered) return;
  const opts = $('[data-opts]', ov); if (opts) opts.hidden = false;
}
function addLine(who, text) {
  const box = $('#call [data-lines]');
  if (!box) return;
  box.insertAdjacentHTML('beforeend', `<li class="msg ${who === 'You' ? 'me' : 'lotse'}"><div class="bubble">${esc(text)}</div></li>`);
  box.scrollTop = box.scrollHeight;
}
function callLine(id, d) {
  if (!call || call.id !== id || !call.answered) return;
  addLine(d.speaker, d.text); // Percept-1 is already saying it, in the app or on the phone
}
async function callDone(id, d) {
  if (!call || call.id !== id) return;
  await speakQ.p;
  if (!call || call.id !== id) return; // hung up meanwhile
  if (call.live) setTimeout(liveEnd, 9000); // let Percept-1 finish its last sentence
  const ov = $('#call'), o = d.outcome || {};
  const opts = $('[data-opts]', ov); if (opts) opts.remove();
  const hang = $('[data-hang]', ov); if (hang) hang.remove();
  clearInterval(call.timer);
  setOrb($('[data-orb]', ov), 'calm', 'Done');
  $('.sheet', ov).insertAdjacentHTML('beforeend', `<ul class="done-list">
    ${d.phase === 'switched' ? `<li><span>Your plan</span><strong>Updated${o.savedMin > 0 ? `, ${o.savedMin} min sooner` : ''}</strong></li>` : `<li><span>Your plan</span><strong>Unchanged</strong></li>`}
    <li><span>Message</span><strong>${MSG[o.message] ?? esc(o.message || '')}</strong></li>
    <li><span>Claim</span><strong>${esc(o.claim === 'none' ? 'Nothing owed yet' : o.claim || '')}</strong></li>
  </ul><button class="btn wide" data-close>Done</button>`);
  $('[data-close]', ov).onclick = closeCall;
  $('[data-close]', ov).focus();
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
  $$('[data-stopwatch]', root).forEach(b => (b.onclick = async () => { try { await api(`/watch/${b.dataset.stopwatch}/stop`, { method: 'POST' }); } catch (e) { toast('Couldn’t stop', e.message); } }));
  $$('[data-pickup]', root).forEach(b => (b.onclick = () => lastIncoming[b.dataset.pickup] && ring(b.dataset.pickup, lastIncoming[b.dataset.pickup])));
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
  if (!voice) talking = false;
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
    for (const c of reply.cards || []) if (c.type === 'watch') { watchSnap[c.id] = { ...c }; follow(c.id); }
    if (spokenInput && reply.text && deviceVoice()) sayAloud(reply.text).then(() => { if (talking && !busy && !call && document.visibilityState === 'visible') listen(); });
  } catch (e) {
    thread.push({ role: 'lotse', id: 'e' + Date.now(), text: e.message, steps });
    talking = false;
  }
  sleep(work); busy = false;
  draw(); save(); scrollEnd();
}

// ---------- Voice: every modern browser ----------
// With the Grok key: record with MediaRecorder (webm on Chrome/Firefox, mp4 on Safari and
// iPhone) and transcribe on the server. Without it: the browser's own speech recognition.
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
function pickMime() {
  for (const t of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/aac']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  return '';
}
async function listen(onText) {
  const deliver = onText || (t => send(t, { voice: true }));
  if (busy && !onText) return;
  if (!onText) talking = true;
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
    <div class="row"><button class="btn ghost" data-cancel>${onText ? 'Cancel' : 'Stop talking'}</button><button class="btn" data-done>Done</button></div>
  </div>`;
  wake(ov);
  const orb = $('[data-orb]', ov), live = $('[data-live]', ov), timerEl = $('[data-timer]', ov);
  let stream, rec, recog, ac, raf, chunks = [], finished = false, heard = '', spoke = false, loudAt = 0, quiet = 0;
  const t0 = Date.now();
  const silent = () => { if (!spoke && !finished) { talking = false; cancel(); toast('Stopped listening', 'Tap the mic to talk again.'); } };
  const hush = setTimeout(silent, 9000); // nothing said: end the conversation
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); timerEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= 60) done(); }, 250);
  const close = () => { clearInterval(tick); clearTimeout(hush); clearTimeout(quiet); cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); ac?.close().catch(() => {}); sleep(ov); ov.hidden = true; ov.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const cancel = () => { finished = true; talking = false; try { rec?.stop(); recog?.abort(); } catch {} close(); };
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
          if (r.text) deliver(r.text); else { talking = false; toast('I didn’t catch that', r.note || 'Try again, a little closer.'); }
        } catch (e) { toast('Voice failed', e.message); }
      };
      rec.stop();
    } else {
      try { recog?.stop(); } catch {}
      setTimeout(() => { close(); if (heard.trim()) deliver(heard); else { talking = false; toast('I didn’t catch that', 'Try again, or type.'); } }, 400);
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
        const loop = () => {
          an.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += ((b - 128) / 128) ** 2;
          const v = Math.min(1, Math.sqrt(s / buf.length) * 6); orb._hw?.level(v);
          const now = Date.now();
          if (v > 0.15) { spoke = true; loudAt = now; }
          if (spoke && now - loudAt > 1300 && now - t0 > 1500) return done(); // a pause: your turn is over
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch {}
      live.textContent = 'Talk. I answer when you pause.';
    } else {
      recog = new Rec(); recog.lang = lang; recog.interimResults = true; recog.continuous = true;
      recog.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(' '); spoke = true; live.textContent = heard; orb._hw?.level(0.6); setTimeout(() => orb._hw?.level(0.15), 180); clearTimeout(quiet); quiet = setTimeout(done, 1500); };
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
    <section class="card">
      <h3>See a rescue</h3>
      <p class="fine">I find a real train that’s late or cancelled right now, watch it, and call you here as if you were on it.</p>
      <button class="btn" data-demo>Show a live rescue</button>
      ${state.watch?.id ? `<a class="btn ghost" href="/log.html?id=${encodeURIComponent(state.watch.id)}">Action log</a>` : ''}
    </section>
    <div class="row"><button class="btn ghost" data-new>New conversation</button><button class="btn ghost" data-wipe>Delete everything</button></div>
    <button class="btn wide" data-close>Done</button>
  </div>`;
  const close = () => { ov.hidden = true; ov.innerHTML = ''; ov.onclick = null; };
  ov.onclick = e => { if (e.target === ov) close(); };
  $('[data-close]', ov).onclick = close;
  $('[data-contact]', ov).onsubmit = e => { e.preventDefault(); const f = e.currentTarget; state.contact = { name: f.name.value.trim(), phone: f.phone.value.trim() }; save(); toast('Saved', state.contact.name ? `I’ll tell ${state.contact.name} when you ask me to.` : 'Nobody to tell for now.'); close(); };
  $('[data-demo]', ov).onclick = () => { close(); send('Show me a live rescue on a real late train'); };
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
mic.onclick = () => talkOrListen();
const attach = $('#attachBtn'), fileIn = $('#fileIn');
attach.onclick = () => fileIn.click();
fileIn.onchange = async () => {
  const f = fileIn.files[0]; fileIn.value = '';
  if (!f) return;
  try {
    const image = await shrink(f);
    toast('Reading your ticket', 'One moment…');
    const r = await api('/trip/read', { method: 'POST', body: { image } });
    if (r.error) return toast('Couldn’t read it', r.error);
    const legs = r.legs || [];
    const t = legs.find(l => l.mode === 'train' && l.from && l.to);
    const msg = t ? `Watch my ${t.number || 'train'} from ${t.from} to ${t.to}${t.time ? ` at ${t.time}` : ''}`
      : legs.length ? 'Here’s my trip: ' + legs.map(l => [l.mode, l.number, l.from && `from ${l.from}`, l.to && `to ${l.to}`, l.date, l.time].filter(Boolean).join(' ')).join('; ') : null;
    if (!msg) return toast('Couldn’t read it', 'I found no trip on that photo. Type it instead.');
    send(msg);
  } catch (e) { toast('Couldn’t read it', e.message); }
};
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.85)); };
    img.onerror = () => rej(new Error('That file isn’t a photo I can read.'));
    img.src = URL.createObjectURL(file);
  });
}
$('#menuBtn').onclick = menu;
$('#heroOrb canvas').addEventListener('click', () => setTimeout(() => talkOrListen(), 250)); // tap the circle to talk (after its ripple)

$('#starters').innerHTML = STARTERS.map(q => `<button class="chip" data-say="${esc(q)}">${esc(q)}</button>`).join('');
if (lastChat.thread.length) {
  const back = document.createElement('button');
  back.className = 'link resume'; back.textContent = 'Continue last chat';
  back.onclick = () => { thread = lastChat.thread; state = { ...lastChat.state, ...state }; save(); draw(); scrollEnd(); resumeWatch(); };
  $('#starters').after(back);
  if (new URLSearchParams(location.search).has('resume')) { back.click(); history.replaceState(null, '', '/'); } // back from the action log
}
wake(hero);
wire(hero);
draw();
function resumeWatch() {
  if (!state.watch?.id) return;
  const id = state.watch.id;
  fetch(API + '/watch/' + id).then(r => (r.ok ? r.json() : null)).then(w => {
    watchSnap[id] = w ? { label: w.label, from: w.from, to: w.to, phase: w.phase, last: w.last, replay: w.replay ? w.capturedAt : null, demo: w.demo || null } : { phase: 'gone' };
    refreshWatch(id);
    if (w && !['stopped', 'arrived'].includes(w.phase)) follow(id);
  }).catch(() => {});
}

// Render's free server sleeps when idle: say so instead of looking frozen.
const waking = setTimeout(() => toast('Waking up Lotse', 'The server was asleep. The first answer takes about 30 seconds, then it’s quick.'), 2500);
api('/config').finally(() => clearTimeout(waking)).then(c => { config = { ...config, ...c }; draw(); attach.hidden = !config.grok; if (new URLSearchParams(location.search).get('talk') === '1') talkOrListen(); }).catch(() => {});
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {});
