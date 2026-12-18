const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'data', 'sessions');

function save(session) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, session.id + '.json');
  fs.writeFileSync(file, JSON.stringify(session, null, 2));
  return file;
}

function load(id) {
  const file = path.join(dir, id + '.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

module.exports = { save, load };
