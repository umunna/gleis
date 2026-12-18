const { loadEnv } = require('./env');
const { report } = require('./credits');

loadEnv();
const { text, status } = report();
console.log(text);
const ready = status.offlineDemo.on;
process.exit(ready ? 0 : 1);
