const { present } = require('./env');

function status() {
  const grok = present('XAI_API_KEY');
  const grokBot = present('GROK_BOT_WEBHOOK_URL') && present('GROK_BOT_WEBHOOK_KEY');
  const mazed = present('MAZED_API_KEY') && present('MAZED_API_URL');
  const mcp = present('LOTSE_MCP_TOKEN');
  return {
    grok: {
      on: grok,
      role: 'Agent brain',
      next: grok ? 'Ready. Demo uses Grok.' : 'Paste XAI_API_KEY into .env',
    },
    grokBot: {
      on: grokBot,
      role: 'Watcher routine',
      next: grokBot
        ? 'Ready. Lotse can wake the Grok Bot webhook.'
        : 'On site: create a Grok Bot routine with a webhook, then paste URL and key',
    },
    mazed: {
      on: mazed,
      role: 'Call to the contact',
      next: mazed
        ? 'Ready. Calls still need the traveller to confirm.'
        : 'On site: paste MAZED_API_URL and MAZED_API_KEY (and CONTACT_PHONE). Until then the call is simulated and labelled.',
    },
    voice: {
      on: grok,
      role: 'Traveller talks to Lotse',
      next: grok ? 'Ready. POST /voice/token gives the browser a 5-minute token.' : 'Comes on with XAI_API_KEY. Until then, typing.',
    },
    grokBotTools: {
      on: mcp,
      role: 'Grok Bot uses Lotse as a tool (MCP)',
      next: mcp ? 'Ready at PUBLIC_URL/mcp with the Bearer token.' : 'Set LOTSE_MCP_TOKEN and a public PUBLIC_URL, then add the MCP server in Grok Bot.',
    },
    offlineDemo: {
      on: true,
      role: 'Works with no credits',
      next: 'Run npm run demo',
    },
  };
}

function report() {
  const s = status();
  const lines = [
    'Lotse credits',
    '',
    `Grok brain:     ${s.grok.on ? 'ON ' : 'OFF'}  ${s.grok.next}`,
    `Grok Bot watch: ${s.grokBot.on ? 'ON ' : 'OFF'}  ${s.grokBot.next}`,
    `Mazed call:     ${s.mazed.on ? 'ON ' : 'OFF'}  ${s.mazed.next}`,
    `Voice:          ${s.voice.on ? 'ON ' : 'OFF'}  ${s.voice.next}`,
    `Grok Bot tools: ${s.grokBotTools.on ? 'ON ' : 'OFF'}  ${s.grokBotTools.next}`,
    `Offline demo:   ON   ${s.offlineDemo.next}`,
    '',
    'Keys are never printed.',
  ];
  return { status: s, text: lines.join('\n') };
}

module.exports = { status, report };
