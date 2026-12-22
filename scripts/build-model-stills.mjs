/**
 * Draws the still pictures of the 3D model (public/model/overview-*.webp and
 * gardens/*.webp) with
 * the live scene itself, so the two match to the pixel. Run it by hand after a
 * change to the model, its colours or the overview camera:
 *
 *   node scripts/build-model-stills.mjs
 *
 * CHROMIUM_PATH points to a browser when Playwright has none of its own.
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const server = await createServer({
  server: { port: 5199, host: '127.0.0.1' },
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
  await page.goto('http://127.0.0.1:5199/still');
  const stills = await page.evaluate(async () => {
    const at = (path) => import(/* @vite-ignore */ path);
    const { ModelScene } = await at('/components/model/scene/scene.ts');
    const { gardenCamera, homeCamera } = await at('/lib/model/camera.ts');
    const { gardenGround } = await at('/lib/model/places.generated.ts');
    const { gardenStills, MODEL_STILLS } = await at('/lib/model/still.ts');
    const { STILL_LIGHT } = await at('/components/model/controller.ts');
    const canvas = document.createElement('canvas');
    const scene = new ModelScene(canvas, 'full');
    await scene.load();
    await scene.loadDetail();
    scene.setLight(STILL_LIGHT.moment, STILL_LIGHT.season, true);
    const result = [];
    const take = (stills, camera) => {
      for (const [layout, still] of Object.entries(stills)) {
        const unit = still.pixels / still.width;
        scene.resize(still.pixels, still.height * unit, 2);
        scene.draw(camera(layout), unit);
        result.push({ ...still, data: canvas.toDataURL('image/png') });
      }
    };
    take(MODEL_STILLS, homeCamera);
    for (const id in gardenGround)
      take(gardenStills(id), (layout) => gardenCamera(id, layout));
    return result;
  });
  await mkdir('public/model/gardens', { recursive: true });
  for (const { src, pixels, data } of stills) {
    const info = await sharp(Buffer.from(data.split(',')[1], 'base64'))
      .resize(pixels)
      .webp({
        quality: src.includes('gardens') ? 48 : 62,
        alphaQuality: 80,
        effort: 6,
        smartSubsample: true,
      })
      .toFile(`public${src}`);
    console.log(`${src}: ${info.width} × ${info.height}, ${info.size} bytes`);
  }
} finally {
  await browser.close();
  await server.close();
}
