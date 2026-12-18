const http = require('http');
const { loadEnv } = require('./env');
const { status } = require('./credits');
const { runDemo } = require('./agent');
const sessionStore = require('./session');

loadEnv();

const port = Number(process.env.PORT || 3000);

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body, null, 2));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && url.pathname === '/credits') {
      return json(res, 200, status());
    }
    if (req.method === 'POST' && url.pathname === '/demo') {
      const confirmCall = url.searchParams.get('confirmCall') === '1';
      const session = await runDemo({ confirmCall });
      return json(res, 200, session);
    }
    if (req.method === 'GET' && url.pathname.startsWith('/session/')) {
      const id = url.pathname.slice('/session/'.length);
      const session = sessionStore.load(id);
      if (!session) return json(res, 404, { error: 'No session' });
      return json(res, 200, session);
    }
    return json(res, 404, {
      error: 'No UI yet. Design is not approved.',
      endpoints: ['GET /credits', 'POST /demo', 'POST /demo?confirmCall=1', 'GET /session/:id'],
    });
  } catch (e) {
    return json(res, 500, { error: String(e.message || e) });
  }
});

server.listen(port, () => {
  console.log('Lotse JSON API on http://localhost:' + port);
  console.log('No phone UI until a design direction is approved.');
});
