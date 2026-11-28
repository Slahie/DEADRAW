'use strict';
// Draws the placeholder app icon (build/icon.png, 512x512): a bone-white crosshair ring with a blood-red center on
// near-black. Run `node tools/make-icon.cjs` again only if you change it; replace build/icon.png with real art later.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 512;
const px = Buffer.alloc(S * S * 4);
const ink = [10, 8, 6];
const bone = [239, 230, 210];
const blood = [194, 36, 27];

for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const dx = x - S / 2 + 0.5;
    const dy = y - S / 2 + 0.5;
    const r = Math.hypot(dx, dy);
    let c = ink;
    let a = 255;
    // rounded square backdrop
    const q = Math.max(Math.abs(dx), Math.abs(dy));
    const corner = Math.hypot(Math.max(Math.abs(dx) - 176, 0), Math.max(Math.abs(dy) - 176, 0));
    if (q > 256 || corner > 80) a = 0;
    if (r > 150 && r < 178) c = bone; // ring
    if ((Math.abs(dx) < 10 && r > 60 && r < 215) || (Math.abs(dy) < 10 && r > 60 && r < 215)) c = bone; // cross
    if (r < 40) c = blood; // center
    const i = (y * S + x) * 4;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = a;
  }

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const out = path.join(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log('wrote', out);
