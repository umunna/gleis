// Quick check that live train data works: node test-live.js
// Optional: node test-live.js "Wien Hbf" "Salzburg Hbf" 15:30
const live = require('./live');
const [from = 'Wien Hbf', to = 'Salzburg Hbf', dep] = process.argv.slice(2);
const now = new Date();
const departure = dep || String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

(async () => {
  console.log(`\nChecking ${from} → ${to} around ${departure}...\n`);
  try {
    console.log('YOUR TRAIN:', await live.checkTrain(from, to, departure));
    console.log('\nALTERNATIVES:');
    for (const r of await live.findRoutes(from, to, departure)) console.log(` ${r.id}. ${r.name}  ${r.departure} → ${r.arrival}  changes: ${r.changes}  delay: ${r.live_delay_minutes} min`);
    console.log('\n✅ Live data works.\n');
  } catch (e) {
    console.log('❌ Live data failed:', e.message);
    console.log('If it says "Cannot find package", run: npm install\n');
  }
})();
