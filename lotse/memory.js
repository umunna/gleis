const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'data', 'memory');

function fileFor(userId) {
  return path.join(dir, String(userId).replace(/[^a-z0-9_-]/gi, '_') + '.md');
}

function read(userId) {
  const file = fileFor(userId);
  if (!fs.existsSync(file)) return '';
  return fs.readFileSync(file, 'utf8');
}

function append(userId, line) {
  fs.mkdirSync(dir, { recursive: true });
  const file = fileFor(userId);
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : `# Memory for ${userId}\n\n`;
  fs.writeFileSync(file, prev + `- ${new Date().toISOString()} ${line}\n`);
}

module.exports = { read, append };
