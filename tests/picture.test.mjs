// The painted map: its camera, and where things stand on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { gardens } from '../lib/gardens.ts';
import {
  bounded,
  flight,
  gardenPlace,
  gardenWidth,
  homeView,
  MAX_SCALE,
  homeScale,
  NUDGES,
  PLANE,
} from '../lib/picture/camera.ts';
import { modelLabels } from '../lib/model/labels.ts';
import { isPainted, paintedGardens } from '../lib/picture/places.ts';
import { PAINTING } from '../lib/picture/still.ts';

const stages = [
  [1452, 1080],
  [972, 900],
  [854, 720],
  [814, 820],
  [1024, 656],
  [768, 491],
  [390, 390],
  [320, 273],
  [430, 390],
];

await test('the painting covers the stage and shows every garden', () => {
  for (const [width, height] of stages) {
    const { x: middle, y: level, s } = homeView(width, height);
    assert.ok((PLANE.right - PLANE.left) * s >= width - 0.01);
    assert.ok((PLANE.bottom - PLANE.top) * s >= height - 0.01);
    for (const { id } of gardens) {
      const at = gardenPlace(id, s);
      const x = width / 2 + (at.x - middle) * s;
      const y = height / 2 + (at.y - level) * s;
      const half = gardenWidth(s) / 2;
      const what = `${id} at ${width}×${height}: ${x}, ${y}`;
      assert.ok(x > half * 0.4 && x < width - half * 0.4, what);
      assert.ok(y > half * 0.7 && y < height - 4, what);
    }
  }
});

await test('every garden has its place on the painting and leaves it only from afar', () => {
  assert.deepEqual(
    Object.keys(paintedGardens).toSorted(),
    gardens.map(({ id }) => id).toSorted(),
  );
  for (const { id } of gardens)
    assert.deepEqual(gardenPlace(id, 190), paintedGardens[id]);
  for (const [id, by] of Object.entries(NUDGES))
    assert.ok(Math.hypot(by.x, by.y) < 0.5, id);
});

await test('only landmarks one can see in the painting are found on it', () => {
  const known = modelLabels.filter(isPainted);
  assert.equal(known.length, 7);
  assert.ok(!isPainted({ id: 'nowhere' }));
});

await test('the view never leaves the map', () => {
  for (const [width, height] of stages)
    for (const view of [
      { x: 99, y: -99, s: 1 },
      { x: -99, y: 99, s: 9999 },
    ]) {
      const { x, y, s } = bounded(view, width, height);
      assert.ok(s >= homeScale(width, height) - 1e-9 && s <= MAX_SCALE);
      assert.ok(x - width / 2 / s >= PLANE.left - 1e-6);
      assert.ok(x + width / 2 / s <= PLANE.right + 1e-6);
      assert.ok(y - height / 2 / s >= PLANE.top - 1e-6);
      assert.ok(y + height / 2 / s <= PLANE.bottom + 1e-6);
    }
});

await test('a flight starts and ends where it should and never jumps', () => {
  const from = { x: -6, y: 3, s: 40 };
  const to = { x: 5, y: -4, s: 190 };
  assert.deepEqual(flight(from, to, 1, 800), to);
  let last = flight(from, to, 0, 800);
  assert.ok(Math.hypot(last.x - from.x, last.y - from.y) < 1e-6);
  for (let t = 0.01; t <= 1; t += 0.01) {
    const next = flight(from, to, t, 800);
    assert.ok(next.s > 0 && Number.isFinite(next.x + next.y));
    assert.ok(Math.hypot(next.x - last.x, next.y - last.y) < 1.2);
    last = next;
  }
});

await test('the painting exists in both sizes, smaller in AVIF than in WebP', async () => {
  for (const { name, width, height } of Object.values(PAINTING)) {
    const [avif, webp] = ['avif', 'webp'].map((type) => {
      const file = new URL(`../public${name}.${type}`, import.meta.url);
      assert.ok(existsSync(file), 'run scripts/painted-map/prepare.py');
      return file;
    });
    assert.ok(readFileSync(avif).length < readFileSync(webp).length, name);
    const size = await sharp(readFileSync(webp)).metadata();
    assert.deepEqual([size.width, size.height], [width, height]);
  }
  const first = new URL('../public/picture/prague.avif', import.meta.url);
  assert.ok(readFileSync(first).length < 260_000);
});
