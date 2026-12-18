// Draws the Lotse app icons (the Clay circle with rising waves) and writes PNGs and a
// favicon.ico, with no image library. Run: node tools/make-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'web', 'icons');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const CLAY = hex('#d9825b'), INK = hex('#2b1a14');
const BANDS = ['#6b3420', '#a85a38', '#f0c3a8', '#fbf3ec'].map(hex); // top to bottom under the ink

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(w, h, rgba) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// One sample of the icon at (x, y) in a unit square. Returns [r, g, b, a].
function sample(x, y, o) {
  // background: full bleed, or a rounded square for "any" icons
  if (o.rounded) {
    const r = 0.225, dx = Math.max(0, Math.abs(x - 0.5) - (0.5 - r)), dy = Math.max(0, Math.abs(y - 0.5) - (0.5 - r));
    if (dx * dx + dy * dy > r * r) return [0, 0, 0, 0];
  }
  let col = CLAY.slice();
  const cx = 0.5, cy = 0.5, R = o.radius;
  const d = Math.hypot(x - cx, y - cy);
  // soft shadow under the circle
  const sh = Math.max(0, 1 - Math.hypot(x - cx, (y - cy - R * 0.12) * 1.1) / (R * 1.18));
  col = col.map((c, i) => c * (1 - 0.22 * sh * sh) + INK[i] * 0.22 * sh * sh);
  if (d <= R) {
    // waves inside, rising from the bottom
    let inner = INK.slice();
    const u = (x - cx) / R, v = (y - cy) / R;
    const tops = [-0.18, 0.12, 0.38, 0.62].slice(0, o.bands);
    for (let k = 0; k < tops.length; k++) {
      const edge = tops[k] + 0.09 * Math.sin(u * 3.1 + k * 1.7) + 0.035 * Math.sin(u * 7.3 - k);
      if (v > edge) inner = BANDS[k].slice();
    }
    // glass: highlight up top, depth at the bottom, a fine light rim
    const hl = Math.max(0, 1 - Math.hypot((x - (cx - R * 0.36)) / (R * 0.95), (y - (cy - R * 0.62)) / (R * 0.62)));
    inner = inner.map(c => c + (255 - c) * 0.3 * hl * hl);
    const depth = Math.max(0, (v - 0.2) / 0.8);
    inner = inner.map((c, i) => c * (1 - 0.18 * depth * depth) + INK[i] * 0.18 * depth * depth);
    if (d > R * 0.965) inner = inner.map(c => c + (255 - c) * 0.12);
    col = inner;
  }
  return [...col, 255];
}

function render(size, o) {
  const buf = Buffer.alloc(size * size * 4), S = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const c = sample((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size, o);
      acc[0] += c[0] * c[3]; acc[1] += c[1] * c[3]; acc[2] += c[2] * c[3]; acc[3] += c[3];
    }
    const i = (py * size + px) * 4, a = acc[3];
    buf[i] = a ? Math.round(acc[0] / a) : 0; buf[i + 1] = a ? Math.round(acc[1] / a) : 0; buf[i + 2] = a ? Math.round(acc[2] / a) : 0; buf[i + 3] = Math.round(a / (S * S));
  }
  return png(size, size, buf);
}

const files = [
  ['icon-192.png', 192, { rounded: true, radius: 0.34, bands: 4 }],
  ['icon-512.png', 512, { rounded: true, radius: 0.34, bands: 4 }],
  ['maskable-512.png', 512, { rounded: false, radius: 0.27, bands: 4 }], // inside the 80% safe zone
  ['maskable-192.png', 192, { rounded: false, radius: 0.27, bands: 4 }],
  ['apple-touch-icon.png', 180, { rounded: false, radius: 0.33, bands: 4 }], // iOS rounds the corners itself
  ['favicon-32.png', 32, { rounded: true, radius: 0.4, bands: 3 }],
  ['favicon-16.png', 16, { rounded: true, radius: 0.42, bands: 2 }],
];
fs.mkdirSync(OUT, { recursive: true });
const made = {};
for (const [name, size, o] of files) { made[name] = render(size, o); fs.writeFileSync(path.join(OUT, name), made[name]); }

// favicon.ico holding the 16 and 32 px PNGs
const imgs = [[16, made['favicon-16.png']], [32, made['favicon-32.png']]];
const head = Buffer.alloc(6 + 16 * imgs.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach(([s, b], i) => { const e = 6 + i * 16; head[e] = s; head[e + 1] = s; head[e + 2] = 0; head[e + 3] = 0; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(off, e + 12); off += b.length; });
fs.writeFileSync(path.join(OUT, '..', 'favicon.ico'), Buffer.concat([head, ...imgs.map(x => x[1])]));
console.log('Icons written:', files.map(f => f[0]).join(', '), '+ favicon.ico');
