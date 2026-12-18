// A small MCP server over Streamable HTTP (JSON responses), so Grok Bot can use Lotse as a tool.
// Grok Bot is an MCP client; it cannot push events to an app. Turn on with LOTSE_MCP_TOKEN.
// Grok Bot settings: server URL = <PUBLIC_URL>/mcp, header Authorization: Bearer <LOTSE_MCP_TOKEN>.
const trains = require('./trains');
const sessionStore = require('./session');

const TOOLS = [
  { name: 'lotse_start_case', description: 'Run Lotse on the demo trip problem (cancelled flight Berlin to Amsterdam) and return the summary and session id. Never calls anyone.', inputSchema: { type: 'object', properties: { note: { type: 'string', description: 'What the traveller said, optional' } } } },
  { name: 'lotse_get_session', description: 'Read a finished Lotse session by id.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'lotse_check_trains', description: 'Live trains Berlin Hbf to Amsterdam Centraal from Transitous, labelled live or timetable.', inputSchema: { type: 'object', properties: { after: { type: 'string', description: 'ISO time, optional' } } } },
];

async function callTool(name, args) {
  if (name === 'lotse_start_case') {
    const { runDemo } = require('./agent');
    const s = await runDemo({ confirmCall: false, userMessage: args.note || undefined });
    return { sessionId: s.id, summary: s.summary };
  }
  if (name === 'lotse_get_session') {
    if (!/^s[a-z0-9]+$/.test(String(args.id))) throw new Error('Bad session id');
    return sessionStore.load(args.id) || { error: 'No session' };
  }
  if (name === 'lotse_check_trains') {
    return { routes: await trains.findTrains(52.525, 13.369, 52.379, 4.9, args.after) };
  }
  throw new Error('Unknown tool ' + name);
}

async function handle(msg) {
  const { id, method, params = {} } = msg;
  const ok = result => ({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    return ok({ protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'lotse', version: '1.0.0' } });
  }
  if (method && method.startsWith('notifications/')) return null; // no reply to notifications
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: TOOLS });
  if (method === 'tools/call') {
    try {
      const out = await callTool(params.name, params.arguments || {});
      return ok({ content: [{ type: 'text', text: JSON.stringify(out) }] });
    } catch (e) {
      return ok({ content: [{ type: 'text', text: String(e.message || e) }], isError: true });
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
}

module.exports = { handle, TOOLS };
