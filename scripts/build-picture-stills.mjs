/**
 * Draws the still pictures of the drawn map (public/picture/prague-*.avif and
 * .webp) with the live map itself, so the two match, and the share picture of
 * the atlas (public/zahrady-prahy-og.jpg). Run it by hand after a change to the
 * drawings, the inks or the overview (lib/picture/camera.ts):
 *
 *   node scripts/build-picture-stills.mjs
 *
 * CHROMIUM_PATH points to a browser when Playwright has none of its own.
 */
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const server = await createServer({
  server: { port: 5198, host: '127.0.0.1' },
  logLevel: 'warn',
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.route('**/still', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto('http://127.0.0.1:5198/still');
  const { stills, share } = await page.evaluate(async () => {
    const at = (path) => import(/* @vite-ignore */ path);
    const { PictureScene } = await at('/components/picture/scene.ts');
    const { HOME, PLANE } = await at('/lib/picture/camera.ts');
    const { DAYLIGHT, PICTURE_STILLS } = await at('/lib/picture/still.ts');
    const canvas = document.createElement('canvas');
    const scene = new PictureScene(canvas);
    await scene.load();
    scene.grown = 1;
    scene.setLight(DAYLIGHT, 'summer', true);
    const draw = (width, height, ratio, view) => {
      scene.resize(width, height, ratio);
      scene.draw(view);
      return canvas.toDataURL('image/png');
    };
    const stills = Object.values(PICTURE_STILLS).map(
      ({ name, scale, ratio }) => {
        const data = draw(
          (PLANE.right - PLANE.left) * scale,
          (PLANE.bottom - PLANE.top) * scale,
          ratio,
          { ...HOME, s: scale },
        );
        return { name, data };
      },
    );
    // the middle of the city, beside the name of the atlas
    const share = draw(780, 630, 1.5, { x: 0.4, y: -2.2, s: 58 });
    return { stills, share };
  });
  for (const { name, data } of stills) {
    const image = sharp(
      Buffer.from(data.split(',')[1], 'base64'),
    ).removeAlpha();
    const { width, height, size } = await image
      .clone()
      .avif({ quality: 46, effort: 7 })
      .toFile(`public${name}.avif`);
    const webp = await image
      .clone()
      .webp({ quality: 58, effort: 6 })
      .toFile(`public${name}.webp`);
    console.log(
      `${name}: ${width} × ${height}, AVIF ${size}, WebP ${webp.size} bytes`,
    );
  }

  const sign = await readFile('public/favicon.svg', 'utf8');
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.route('**/share', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta charset="utf-8">
        <link rel="stylesheet" href="/src/fonts.css?direct">
        <style>
          body { margin: 0; display: grid; grid-template-columns: 420px 780px;
            height: 630px; background: #ffc531; color: #1e2a78 }
          div { display: grid; align-content: center; justify-items: start;
            padding: 0 24px 0 52px }
          svg { width: 150px; margin-left: -14px }
          h1 { margin: 10px 0 0; font: 800 82px/0.92 Eczar }
          p { margin: 22px 0 0; font: 400 30px/1.3 'Atkinson Hyperlegible Next' }
          img { width: 780px; height: 630px }
        </style>
        <div>${sign}<h1>Zahrady Prahy</h1>
        <p>13 community gardens<br>13 komunitních zahrad</p></div>
        <img src="${share}">`,
    }),
  );
  await page.goto('http://127.0.0.1:5198/share');
  await page.evaluate(() => document.fonts.ready);
  const { size } = await sharp(await page.screenshot())
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile('public/zahrady-prahy-og.jpg');
  console.log(`zahrady-prahy-og.jpg: ${size} bytes`);
} finally {
  await browser.close();
  await server.close();
}
