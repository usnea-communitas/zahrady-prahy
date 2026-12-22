/**
 * The icons of the atlas from public/favicon.svg: favicon.ico for browsers that
 * read no SVG, the home-screen icons (apple-touch-icon.png, and icon-192.png
 * and icon-512.png named in manifest.webmanifest) on a full square, so that a
 * phone may cut them to its own shape.
 *
 *   node scripts/build-icons.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';

import sharp from 'sharp';

const sign = await readFile('public/favicon.svg', 'utf8');
const square = sign
  .replace(' rx="14"', '')
  // a mask may cut a tenth from each side
  .replace('translate(3 4) scale(0.9)', 'translate(9.3 9.6) scale(0.71)');
if (square === sign) throw new Error('favicon.svg has lost its shape');
const draw = (svg, width) =>
  sharp(Buffer.from(svg), { density: 72 * (width / 64) })
    .resize(width, width)
    .png({ compressionLevel: 9 })
    .toBuffer();

for (const [name, width] of [
  ['apple-touch-icon', 180],
  ['icon-192', 192],
  ['icon-512', 512],
])
  await writeFile(`public/${name}.png`, await draw(square, width));

// An ICO file: a list of sizes, then the PNG pictures one after another.
const sizes = [16, 32, 48];
const pictures = await Promise.all(sizes.map((width) => draw(sign, width)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((width, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(width, at);
  header.writeUInt8(width, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(pictures[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += pictures[i].length;
});
await writeFile('public/favicon.ico', Buffer.concat([header, ...pictures]));
