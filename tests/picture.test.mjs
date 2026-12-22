// The drawn map: its camera, and where things stand on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gardens } from '../lib/gardens.ts';
import { gardenGround } from '../lib/model/places.generated.ts';
import {
  bounded,
  flight,
  gardenWidth,
  HOME,
  homeScale,
  MAX_SCALE,
  nudge,
  NUDGES,
  onPlane,
  PLANE,
  placeOf,
} from '../lib/picture/camera.ts';
import { PICTURE_STILLS } from '../lib/picture/still.ts';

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

await test('the whole map covers the stage and shows every garden', () => {
  for (const [width, height] of stages) {
    const s = homeScale(width, height);
    assert.ok((PLANE.right - PLANE.left) * s >= width - 0.01);
    assert.ok((PLANE.bottom - PLANE.top) * s >= height - 0.01);
    for (const garden of gardens) {
      const at = placeOf(garden);
      const by = nudge(garden.id, s);
      const x = width / 2 + (at.x + by.x - HOME.x) * s;
      const y = height / 2 + (at.y + by.y - HOME.y) * s;
      const half = gardenWidth(s) / 2;
      const what = `${garden.id} at ${width}×${height}: ${x}, ${y}`;
      assert.ok(x > half * 0.4 && x < width - half * 0.4, what);
      assert.ok(y > half * 0.7 && y < height - 4, what);
    }
  }
});

await test('a garden stands at its real coordinates; close neighbours step aside only from afar', () => {
  for (const garden of gardens) {
    const at = placeOf(garden);
    const [x, , z] = gardenGround[garden.id];
    const ground = onPlane({ x, z });
    assert.ok(Math.hypot(at.x - ground.x, at.y - ground.y) < 0.01, garden.id);
    const near = nudge(garden.id, 190);
    assert.ok(near.x === 0 && near.y === 0, garden.id);
  }
  for (const [id, by] of Object.entries(NUDGES))
    assert.ok(Math.hypot(by.x, by.y) < 0.8, id);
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

await test('the still pictures exist, smaller in AVIF than in WebP', () => {
  for (const { name } of Object.values(PICTURE_STILLS)) {
    const size = (type) => {
      const file = new URL(`../public${name}.${type}`, import.meta.url);
      assert.ok(existsSync(file), 'run scripts/build-picture-stills.mjs');
      return readFileSync(file).length;
    };
    assert.ok(size('avif') < size('webp'), name);
    assert.ok(size('avif') < 260_000, name);
  }
});
