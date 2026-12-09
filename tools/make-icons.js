'use strict';

/* DOWNFALL CITY app icons (no dependencies) */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function writePng(file, w, h, rgba) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(file, png);
}

function draw(S) {
  const px = Buffer.alloc(S * S * 4);
  const put = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  };
  const rect = (x, y, w, h, r, g, b) => {
    for (let yy = Math.round(y * S); yy < Math.round((y + h) * S); yy++)
      for (let xx = Math.round(x * S); xx < Math.round((x + w) * S); xx++) put(xx, yy, r, g, b);
  };

  // sky gradient
  for (let y = 0; y < S; y++) {
    const t = y / S;
    const r = Math.round(14 + t * 16);
    const g = Math.round(20 + t * 17);
    const b = Math.round(30 + t * 22);
    for (let x = 0; x < S; x++) put(x, y, r, g, b);
  }

  // sun
  const cx = S * 0.7, cy = S * 0.3, rad = S * 0.125;
  for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
    for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= rad) put(x, y, 255, 212, 71);
    }

  // far skyline
  const far = [[0.02, 0.20, 0.46], [0.24, 0.14, 0.52], [0.40, 0.26, 0.44], [0.68, 0.18, 0.50], [0.88, 0.10, 0.56]];
  for (const [x, w, top] of far) rect(x, top, w, 0.62 - top, 34, 42, 56);

  // near buildings + windows
  const near = [[0.00, 0.16, 0.52], [0.17, 0.13, 0.60], [0.31, 0.20, 0.48], [0.52, 0.15, 0.58], [0.78, 0.22, 0.50]];
  for (const [x, w, top] of near) rect(x, top, w, 0.82 - top, 9, 12, 16);
  const win = 0.022;
  for (const [x, w, top] of near) {
    for (let yy = top + 0.05; yy < 0.78; yy += 0.05)
      for (let xx = x + 0.025; xx < x + w - 0.03; xx += 0.045)
        rect(xx, yy, win, win, 255, 205, 79);
  }

  // road
  rect(0, 0.82, 1, 0.18, 42, 47, 52);
  rect(0, 0.815, 1, 0.012, 226, 168, 196); // pink sidewalk line
  for (let x = 0.04; x < 0.96; x += 0.12) rect(x, 0.895, 0.07, 0.03, 255, 212, 71); // lane dashes

  // thin gold border
  const bw = Math.max(2, Math.round(S * 0.012));
  for (let x = 0; x < S; x++) for (let i = 0; i < bw; i++) {
    put(x, i, 255, 212, 71); put(x, S - 1 - i, 255, 212, 71);
  }
  for (let y = 0; y < S; y++) for (let i = 0; i < bw; i++) {
    put(i, y, 255, 212, 71); put(S - 1 - i, y, 255, 212, 71);
  }
  return px;
}

// maskable icon: scene ko beech me chhota karke safe zone ke andar rakho
function maskable(src, S, keep) {
  const out = Buffer.alloc(S * S * 4);
  const inner = Math.round(S * keep);
  const off = Math.round((S - inner) / 2);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const inX = x - off, inY = y - off;
      if (inX < 0 || inY < 0 || inX >= inner || inY >= inner) {
        out[i] = 0x12; out[i + 1] = 0x16; out[i + 2] = 0x1a; out[i + 3] = 255;
        continue;
      }
      const sx = Math.floor(inX / inner * S);
      const sy = Math.floor(inY / inner * S);
      const si = (sy * S + sx) * 4;
      out[i] = src[si]; out[i + 1] = src[si + 1]; out[i + 2] = src[si + 2]; out[i + 3] = 255;
    }
  }
  return out;
}

const out = path.join(__dirname, '..', 'assets');
for (const size of [192, 512]) {
  const art = draw(size);
  writePng(path.join(out, `icon-${size}.png`), size, size, art);
  console.log('wrote', `assets/icon-${size}.png`);
  if (size === 512) {
    // 0.8 = maskable ka safe zone (edge crop se bachne ke liye padding)
    writePng(path.join(out, 'icon-512-maskable.png'), size, size, maskable(art, size, 0.8));
    console.log('wrote assets/icon-512-maskable.png');
  }
}
