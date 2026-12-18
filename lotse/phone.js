// Real phone calls: LiveKit dials the number and Mazed's Percept-1 does the talking.
// Each call runs agent/call.py (Mazed's LiveKit add-on is Python only) and streams its
// events back as JSON lines. Without the keys, calls stay simulated and say so.
// Numbers come only from the server's own settings (TRAVELLER_PHONE, CONTACT_PHONE),
// so nobody can use a deployed Lotse to ring arbitrary numbers.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { present } = require('./env');

const APP = ['MAZED_API_KEY', 'LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']; // Percept-1 talks in the app
const NEEDS = [...APP, 'LIVEKIT_SIP_TRUNK_ID']; // ...and dials real phones
const PY = process.env.LOTSE_PYTHON || path.join(__dirname, 'agent', '.venv', 'bin', 'python');
const SCRIPT = path.join(__dirname, 'agent', 'call.py');

function missing(keys = NEEDS) {
  const m = keys.filter(k => !present(k));
  if (!fs.existsSync(PY)) m.push('the Python agent (python3 -m venv agent/.venv, then install agent/requirements.txt)');
  return m;
}
// 'mazed': real phone calls. 'app': Percept-1 talks live inside the Lotse app (no phone line yet).
const mode = () => (!missing().length ? 'mazed' : !missing(APP).length ? 'app' : 'simulated');

// A browser's ticket into a call room, so the traveller can talk with Percept-1 in the app.
async function joinToken(room, identity) {
  const { AccessToken } = require('livekit-server-sdk');
  const at = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { identity, name: 'Traveller', ttl: '15m' });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
  return { url: process.env.LIVEKIT_URL, token: await at.toJwt(), room };
}

// Starts one call. onEvent gets {event: dialing|answered|connected|said|decision|delivered|ended|failed, ...}.
// via: 'app' waits in room `room` for the traveller (identity `peer`) to join from the app.
function call({ id, kind, to, who, instructions, keyterms, onEvent, onAsk, via, room, peer }) {
  const send = e => { try { onEvent(e); } catch (err) { console.error('phone event handler:', err.message); } };
  const inApp = via === 'app';
  const gap = missing(inApp ? APP : NEEDS);
  if (gap.length) { send({ event: 'failed', error: 'Missing: ' + gap.join(', ') }); return null; }
  if (!to && !inApp) { send({ event: 'failed', error: kind === 'traveller' ? 'Set TRAVELLER_PHONE.' : 'Set CONTACT_PHONE.' }); return null; }
  const child = spawn(PY, [SCRIPT], { env: process.env, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '', ended = false, errTail = '';
  child.stdout.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('{')) continue;
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.event === 'ended' || e.event === 'failed') ended = true;
      if (e.event === 'ask' && onAsk) { // Percept-1 asks; Grok answers; Percept-1 says it
        Promise.resolve().then(() => onAsk(e.question)).catch(err => 'I couldn’t check that just now (' + err.message + ').')
          .then(answer => { try { child.stdin.write(JSON.stringify({ rid: e.rid, answer: String(answer || '') }) + '\n'); } catch {} });
      }
      send(e);
    }
  });
  child.stderr.on('data', d => { errTail = (errTail + d).slice(-600); });
  child.on('error', e => { if (!ended) { ended = true; send({ event: 'failed', error: 'Couldn’t start the call agent: ' + e.message }); } });
  child.on('exit', code => { if (!ended) send({ event: code ? 'failed' : 'ended', error: code ? `Call agent stopped (${code}). ${errTail.split('\n').filter(Boolean).pop() || ''}` : undefined }); });
  child.stdin.on('error', () => {});
  child.on('exit', () => { try { child.stdin.end(); } catch {} });
  child.stdin.write(JSON.stringify({ id, kind, to, who, via, room, peer, instructions, keyterms: keyterms || [], voice: process.env.MAZED_VOICE || 'sophie' }) + '\n');
  return { hangUp: () => child.kill('SIGTERM') };
}

module.exports = { call, mode, missing, joinToken };
