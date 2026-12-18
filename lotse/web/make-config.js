// Vercel build step: point the site at the backend. Set LOTSE_API_URL in the Vercel project,
// for example https://lotse.onrender.com
const fs = require('fs');
const url = String(process.env.LOTSE_API_URL || '').trim().replace(/\/$/, '');
if (url && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)) { console.error('LOTSE_API_URL must be an https origin, got: ' + url); process.exit(1); }
fs.writeFileSync(__dirname + '/config.js', `window.LOTSE_API = ${JSON.stringify(url)};\n`);
console.log('Lotse API: ' + (url || 'same origin'));
