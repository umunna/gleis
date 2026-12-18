// The judges' view: one watch, every event live, and the outcome in one place.
const API = String(window.LOTSE_API || '').replace(/\/$/, '');
const id = new URLSearchParams(location.search).get('id') || '';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tm = (iso, tz = 'Europe/Vienna', sec) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', ...(sec ? { second: '2-digit' } : {}), timeZone: tz }) : '–');
const MSG = { simulated: 'Simulated, not sent', calling: 'Call placed, waiting for confirmation', delivered: 'Delivered (confirmed)', failed: 'Failed', none: 'Nobody to tell' };
let lastSource = '', first = true;

function row(at, html) {
  const tl = $('#tl');
  if (first) { tl.innerHTML = ''; first = false; }
  tl.insertAdjacentHTML('beforeend', `<li><time>${tm(at, 'Europe/Vienna', true)}</time><div class="what">${html}</div></li>`);
}
const chip = (t, live) => (t ? ` <span class="src${live ? ' live' : ''}"><span>${esc(t)}</span></span>` : '');

async function facts() {
  const r = await fetch(API + '/watch/' + id).catch(() => null);
  if (!r?.ok) { $('#facts').innerHTML = '<dt>Status</dt><dd>Not watching this trip (finished, or the server restarted).</dd>'; return; }
  const w = await r.json(), o = w.original || {}, s = w.last || {}, R = w.rescue;
  if (w.replay) $('#banner').innerHTML = `<div class="banner">Replay of real data, captured ${esc(new Date(w.capturedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' }))}. Same agent, same steps; the train data is from then.</div>`;
  else if (w.demo) $('#banner').innerHTML = `<div class="banner">${esc(w.demo)}</div>`;
  const phase = { watching: 'Watching', rescuing: 'Finding a way', calling: 'Waiting for the traveller’s answer', switched: 'Switched trains, still watching', kept: 'Stayed on, still watching', no_answer: 'No answer, nothing changed', arrived: 'Arrived', stopped: 'Stopped' }[w.phase] || w.phase;
  const items = [
    ['Train', `${esc(o.name || w.label)}<small>${esc(o.from)} ${tm(o.schedDep, o.tz)} → ${esc(o.to)} ${tm(o.schedArr, o.tz)} planned</small>`],
    ['Disruption', R ? (R.cancelled ? 'Cancelled' : R.missed ? `Missed change at ${esc(R.missed.at)}` : `${R.keepDelay} min late at ${esc(R.state.to)}`) + `<small>Expected ${tm(R.state.arr, R.state.tz)}, found ${tm(R.at)}</small>` : s.name ? (s.cancelled ? 'Cancelled' : s.arrDelay >= 1 ? `${s.arrDelay} min late, under the ${20} min trigger` : 'None: on time') : '–'],
    ['Source', esc(lastSource || '–') + `<small>Checked ${w.checks} time${w.checks === 1 ? '' : 's'}${s.checkedAt ? `, last ${tm(s.checkedAt, 'Europe/Vienna', true)}` : ''}</small>`],
    ['Alternative', R?.best ? `${esc(R.best.departure)} ${esc(R.best.name)} → ${esc(R.best.arrival)}<small>${R.best.transfers ? `${R.best.transfers} change(s)` : 'Direct'}, ${R.best.source === 'live' ? 'live' : 'timetable'}; ${R.options.length} option(s) ranked by arrival</small>` : R ? 'None faster: staying on is quickest' : '–'],
    ['Time saved', R?.saved > 0 ? `${R.saved} min<small>Expected arrival of the late train minus the new train’s arrival</small>` : '–'],
    ['Status', esc(phase)],
    ['Message', w.message ? `${esc(MSG[w.message.status] || w.message.status)}${w.message.to ? `<small>To ${esc(w.message.to)}</small>` : ''}` : '–'],
    ['Claim', w.claim ? `${esc(w.claim.status)}<small>${w.claim.delay != null ? `${w.claim.delay} min late` : 'Cancelled'}${w.claim.owedEur ? `, €${w.claim.owedEur} owed` : ''}. Not submitted.</small>` : '–'],
  ];
  $('#facts').innerHTML = items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

let pending = 0;
const refresh = () => { clearTimeout(pending); pending = setTimeout(facts, 300); };

if (!id) $('#tl').innerHTML = '<li class="empty"><time></time><span>Open this page from a watch card in the app.</span></li>';
else {
  facts();
  const es = new EventSource(API + '/events/' + id);
  es.onopen = () => { $('#conn').textContent = 'Live'; $('#conn').classList.remove('off'); };
  es.onerror = () => { $('#conn').textContent = 'Reconnecting'; $('#conn').classList.add('off'); };
  es.addEventListener('step', e => { const d = JSON.parse(e.data); row(d.at, `<strong>${esc(d.label)}</strong>${d.detail ? `<span class="fine">${esc(d.detail)}</span>` : ''}${d.source ? `<span>${chip(d.source, d.live)}</span>` : ''}`); refresh(); });
  es.addEventListener('watch', e => { const d = JSON.parse(e.data); lastSource = d.source || lastSource; refresh(); });
  es.addEventListener('incoming', e => { const d = JSON.parse(e.data); row(d.at, `<strong>Called the traveller</strong>${d.lines.map(l => `<span class="said"><q>${esc(l)}</q></span>`).join('')}`); refresh(); });
  es.addEventListener('voice', e => { const d = JSON.parse(e.data); row(d.at, `<span class="said${d.speaker === 'You' ? ' you' : ''}"><strong>${d.speaker === 'You' ? 'Traveller' : 'Lotse'}:</strong> <q>${esc(d.text)}</q></span>`); });
  es.addEventListener('call', e => { const d = JSON.parse(e.data); if (d.status === 'speaking') row(d.at, `<span class="said"><strong>To ${esc(d.who || 'contact')}:</strong> <q>${esc(d.text)}</q>${d.simulated ? chip('Simulated') : ''}</span>`); else if (d.status === 'ended' || d.status === 'failed') { row(d.at, `<strong>Call to ${esc(d.who)} ${d.status}</strong><span class="fine">${esc(d.note || d.error || '')}</span>`); refresh(); } });
  es.addEventListener('itinerary', e => { const d = JSON.parse(e.data); row(d.at, `<strong>Itinerary changed</strong><span class="fine">${esc(d.before.name)} ${esc(d.before.dep)} → ${esc(d.before.arr)} &nbsp;⟶&nbsp; ${esc(d.after.name)} ${esc(d.after.dep)} → ${esc(d.after.arr)}</span>`); refresh(); });
  es.addEventListener('phonecall', e => { const d = JSON.parse(e.data); row(d.at, `<strong>Phone call ${esc(d.status)}</strong>${d.error ? `<span class="fine">${esc(d.error)}</span>` : ''}${chip('Mazed Percept-1', d.status !== 'failed')}`); refresh(); });
  es.addEventListener('claim', refresh);
  es.addEventListener('message', refresh);
  es.addEventListener('done', refresh);
}
