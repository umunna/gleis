// One event stream per session, so a phone screen or the demo view can follow the agent live.
const { EventEmitter } = require('events');
const bus = new EventEmitter();
bus.setMaxListeners(100);
const history = new Map(); // sessionId -> events so far, so a late listener can catch up

function emit(sessionId, type, data = {}) {
  const ev = { type, at: new Date().toISOString(), ...data };
  if (!history.has(sessionId)) {
    history.set(sessionId, []);
    setTimeout(() => history.delete(sessionId), 2 * 3600e3).unref(); // forget after 2 hours
  }
  history.get(sessionId).push(ev);
  bus.emit(sessionId, ev);
  return ev;
}

function stream(sessionId, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const ping = setInterval(() => res.write(': ping\n\n'), 20000); // keeps proxies from closing the stream
  res.on('close', () => clearInterval(ping));
  const send = ev => res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  (history.get(sessionId) || []).forEach(send);
  bus.on(sessionId, send);
  res.on('close', () => bus.off(sessionId, send));
}

module.exports = { emit, stream, history };
