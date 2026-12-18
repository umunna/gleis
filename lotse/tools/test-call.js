// Rings TRAVELLER_PHONE (or CONTACT_PHONE with "contact") once, so you can hear Percept-1
// before the demo. Run: node tools/test-call.js   or   node tools/test-call.js contact
require('../env').loadEnv();
const phone = require('../phone');
const kind = process.argv[2] === 'contact' ? 'contact' : 'traveller';
const to = kind === 'contact' ? process.env.CONTACT_PHONE : process.env.TRAVELLER_PHONE;
if (phone.mode() !== 'mazed') { console.log('Not ready. Missing:', phone.missing().join(', ')); process.exit(1); }
if (!to) { console.log(`Set ${kind === 'contact' ? 'CONTACT_PHONE' : 'TRAVELLER_PHONE'} in .env first.`); process.exit(1); }
console.log(`Calling the ${kind} number…`);
phone.call({
  id: 'test', kind, to, who: 'Test',
  instructions: kind === 'contact'
    ? 'You are Lotse, an AI assistant, making a short test call. Say: "Hello, this is Lotse, an AI assistant. This is a test call and it isn\'t recorded. Your traveller is on the 14:09 ICE 929 and arrives at 17:49." Then call message_delivered and say goodbye.'
    : 'You are Lotse, an AI travel assistant, on a short test call with the traveller. Say: "Hi, it\'s Lotse, your AI travel assistant. This is a test call and it isn\'t recorded. Your ICE 2311 to Köln is cancelled. The 14:09 ICE 929 gets you there at 17:49. Shall I switch your plan?" If they agree, call switch_train; if not, call keep_train. Keep it short.',
  keyterms: ['Lotse', 'ICE'],
  onEvent: e => { console.log(JSON.stringify(e)); if (e.event === 'ended' || e.event === 'failed') setTimeout(() => process.exit(e.event === 'failed' ? 1 : 0), 300); },
});
