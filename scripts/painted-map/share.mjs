/**
 * The share picture of the atlas (public/zahrady-prahy-og.jpg): its name beside
 * the painting. Run it by hand after a change to either, after prepare.py:
 *
 *   node scripts/painted-map/share.mjs
 *
 * CHROMIUM_PATH points to a browser when Playwright has none of its own.
 */
import { readFile } from 'node:fs/promises';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

const inline = async (file, type) =>
  `data:${type};base64,${(await readFile(file)).toString('base64')}`;

const sign = await readFile('public/favicon.svg', 'utf8');
const painting = await inline('public/picture/prague-large.webp', 'image/webp');
let fonts = await readFile('src/fonts.css', 'utf8');
for (const [address, file] of fonts.matchAll(/url\('([^']+)'\)/g))
  fonts = fonts.replace(
    address,
    `url(${await inline(`public${file}`, 'font/woff2')})`,
  );

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>
      ${fonts}
      body { margin: 0; display: grid; grid-template-columns: 420px 780px;
        height: 630px; background: #0c2831; color: #f5ead6 }
      div { display: grid; align-content: center; justify-items: start;
        padding: 0 20px 0 48px }
      svg { width: 132px; margin-left: -16px }
      h1 { margin: 8px 0 0; font: 500 84px/0.98 'Brygada 1918' }
      p { margin: 22px 0 0; font: 400 30px/1.3 'Ysabeau Office'; color: #bccac5 }
      i { background: url(${painting}) -560px -568px / 1580px auto }
    </style>
    <div>${sign}<h1>Zahrady Prahy</h1>
    <p>13 community gardens<br>13 komunitních zahrad</p></div><i></i>`);
  await page.evaluate(() => document.fonts.ready);
  const { size } = await sharp(await page.screenshot())
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile('public/zahrady-prahy-og.jpg');
  console.log(`zahrady-prahy-og.jpg: ${size} bytes`);
} finally {
  await browser.close();
}
