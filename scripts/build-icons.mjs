/**
 * The home-screen icon (public/apple-touch-icon.png, 180 x 180) is a square
 * detail of the postcard illustration: the lit greenhouse in the garden.
 * The browser-tab icon is public/favicon.svg and needs no build step. The
 * icons of the installed atlas (public/icon-192.png and icon-512.png, named in
 * manifest.webmanifest) are the same leaf on a full square, so that a phone may
 * cut them to its own shape.
 *
 *   node scripts/build-icons.mjs
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const postcard = path.resolve('public/zahrady-prahy-postcard.webp');
const target = path.resolve('public/apple-touch-icon.png');

const { size } = await sharp(postcard)
  .extract({ left: 400, top: 196, width: 224, height: 224 })
  .resize(180, 180)
  .png({ compressionLevel: 9, palette: true, quality: 90 })
  .toFile(target);

console.log(`${path.relative(process.cwd(), target)}  ${size} B`);

const seal = await readFile('public/favicon.svg', 'utf8');
const leaf = seal
  .replace(/<style>[\s\S]*<\/style>/, '')
  .replace(/<circle[^>]*>/, '<rect width="32" height="32" fill="#e7e5e4" />')
  .replace('<g', '<g stroke="#23291b"');
for (const width of [192, 512]) {
  const file = `public/icon-${width}.png`;
  const icon = await sharp(Buffer.from(leaf), { density: 72 * (width / 32) })
    .resize(width, width)
    .png({ compressionLevel: 9, palette: true })
    .toFile(file);
  console.log(`${file}  ${icon.size} B`);
}
