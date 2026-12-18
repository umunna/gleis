const { loadEnv } = require('./env');
const { report } = require('./credits');
const { runDemo } = require('./agent');

loadEnv();

const confirmCall = process.argv.includes('--confirm-call');
const offline = process.argv.includes('--offline');

(async () => {
  console.log(report().text);
  console.log('');
  console.log(confirmCall ? 'Demo: traveller confirmed the contact call.' : 'Demo: contact call waits for confirmation.');
  console.log('');
  const session = await runDemo({ confirmCall, useGrok: !offline });
  console.log('Brain:', session.brain);
  console.log('Watch:', JSON.stringify(session.watch));
  console.log('');
  for (const step of session.steps) {
    if (step.type === 'brain_fallback') {
      console.log('Grok failed, using the offline brain:', step.error);
      continue;
    }
    console.log('-', step.tool);
    if (step.why) console.log('  ', step.why);
  }
  console.log('');
  console.log(session.summary);
  console.log('');
  console.log('Session saved:', session.id);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
