import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gardens } from '../lib/gardens.ts';
import {
  ease,
  flight,
  gardenCamera,
  gardenPoint,
  groundShift,
  homeCamera,
  project,
  screenUnit,
} from '../lib/model/camera.ts';
import { declutter } from '../lib/model/declutter.ts';
import { MODEL_SIZE, toModel } from '../lib/model/geo.ts';
import { modelLabels, placesMatching } from '../lib/model/labels.ts';
import {
  bridges,
  gardenGround,
  riverCourse,
} from '../lib/model/places.generated.ts';
import { skyAt } from '../lib/model/sky.ts';
import {
  pragueClock,
  pragueMoment,
  seasonDay,
  seasonOf,
  sunPosition,
  sunTimes,
} from '../lib/model/sun.ts';
import { tourOrder } from '../lib/model/tour.ts';

const near = (actual, expected, within, what) =>
  assert.ok(
    Math.abs(actual - expected) <= within,
    `${what}: ${actual}, expected ${expected} ± ${within}`,
  );

await test('every garden stands in the model at its real coordinates', () => {
  assert.equal(Object.keys(gardenGround).length, gardens.length);
  for (const garden of gardens) {
    const [x, metres, z] = gardenGround[garden.id];
    const real = toModel(garden);
    near(x, real.x, 0.002, `${garden.id} east`);
    near(z, real.z, 0.002, `${garden.id} south`);
    assert.ok(metres > 170 && metres < 400, `${garden.id}: ${metres} m`);
    assert.ok(Math.abs(x) < MODEL_SIZE.x / 2 && Math.abs(z) < MODEL_SIZE.z / 2);
  }
});

await test('the river and the bridges stay on the modelled piece of land', () => {
  for (const [x, z] of [
    ...riverCourse,
    ...bridges.flatMap(({ points }) => points),
  ])
    assert.ok(
      Math.abs(x) <= MODEL_SIZE.x / 2 && Math.abs(z) <= MODEL_SIZE.z / 2,
    );
  assert.ok(bridges.some(({ name }) => name === 'Karlův most'));
});

await test('the sun over Prague rises, peaks and sets when it should', () => {
  // published times for Prague, to the minute
  for (const [month, day, sunrise, sunset] of [
    [6, 21, 4 * 60 + 52, 21 * 60 + 16],
    [12, 21, 7 * 60 + 59, 16 * 60 + 2],
  ]) {
    const times = sunTimes({ year: 2026, month, day });
    near(times.sunrise, sunrise, 3, `sunrise ${day}. ${month}.`);
    near(times.sunset, sunset, 3, `sunset ${day}. ${month}.`);
  }
  const noon = sunPosition(
    pragueMoment({ year: 2026, month: 6, day: 21 }, 13 * 60 + 4),
  );
  near(noon.altitude, 90 - 50.08 + 23.44, 0.1, 'height at noon in June');
  near(noon.azimuth, 180, 1.5, 'due south at noon');
});

await test('the clock is the one in Prague, in summer and in winter', () => {
  assert.equal(
    pragueMoment({ year: 2026, month: 7, day: 1 }, 600).toISOString(),
    '2026-07-01T08:00:00.000Z',
  );
  assert.equal(
    pragueMoment({ year: 2026, month: 12, day: 1 }, 600).toISOString(),
    '2026-12-01T09:00:00.000Z',
  );
  assert.deepEqual(pragueClock(new Date('2026-12-31T23:30:00Z')), {
    year: 2027,
    month: 1,
    day: 1,
    minutes: 30,
  });
  assert.deepEqual(
    [1, 3, 6, 9, 12].map((month) => seasonOf(month)),
    ['winter', 'spring', 'summer', 'autumn', 'winter'],
  );
  const today = { year: 2026, month: 12, day: 22 };
  assert.deepEqual(seasonDay('winter', today), today);
  assert.equal(seasonDay('summer', today).month, 7);
});

await test('the first view shows every garden, on wide and tall screens', () => {
  for (const [layout, width, height] of [
    ['wide', 1440, 900],
    ['wide', 1100, 800],
    ['tall', 390, 844],
    ['tall', 768, 1024],
  ]) {
    const unit = screenUnit(width, height);
    for (const garden of gardens) {
      const { x, y } = project(homeCamera(layout), gardenPoint(garden.id));
      assert.ok(
        Math.abs(x * unit) < width / 2 - 14 &&
          Math.abs(y * unit) < height / 2 - 60,
        `${garden.id} at ${width}×${height}`,
      );
    }
  }
});

await test('a flight starts and ends exactly, and never dives under its ends', () => {
  const home = homeCamera('wide');
  for (const [from, to] of [
    [home, gardenCamera('prales', 'wide')],
    [gardenCamera('prales', 'wide'), gardenCamera('prokopka', 'wide')],
  ]) {
    assert.deepEqual(flight(from, to, 1), to);
    const start = flight(from, to, 0);
    near(start.x, from.x, 1e-9, 'start');
    near(start.distance, from.distance, 1e-9, 'start height');
    const lowest = Math.min(from.distance, to.distance);
    for (let t = 0; t <= 1; t += 0.05)
      assert.ok(flight(from, to, t).distance >= lowest - 1e-9);
  }
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
});

await test('dragging moves the ground under the finger', () => {
  const camera = { ...homeCamera('wide'), yaw: 0 };
  const shift = groundShift(camera, 100, 0, 800);
  assert.ok(shift.x < 0, 'pull east, look west');
  near(shift.z, 0, 1e-9, 'no drift');
});

await test('the guided flight visits each garden once', () => {
  assert.deepEqual([...tourOrder].sort(), gardens.map(({ id }) => id).sort());
});

await test('the sky is dark at night only', () => {
  assert.equal(skyAt(-20).dark, true);
  assert.equal(skyAt(-20).stars, 1);
  assert.equal(skyAt(40).dark, false);
  assert.equal(skyAt(40).stars, 0);
});

await test('every name on the model has a place on it and both languages', () => {
  assert.equal(
    new Set(modelLabels.map(({ id }) => id)).size,
    modelLabels.length,
  );
  for (const { id, x, z, name, from, view } of modelLabels) {
    assert.ok(Math.abs(x) < MODEL_SIZE.x / 2, id);
    assert.ok(Math.abs(z) < MODEL_SIZE.z / 2, id);
    assert.ok(name.cs && name.en, id);
    assert.ok(from > view, `${id} hides its name when one flies there`);
  }
});

await test('a search finds named places too, in either language', () => {
  const ids = (query) => placesMatching(query).map(({ id }) => id);
  assert.deepEqual(ids('vitkov'), ['vitkov']);
  assert.deepEqual(ids('Karlův most'), ['charles-bridge']);
  assert.deepEqual(ids('castle'), ['castle']);
  assert.deepEqual(ids('Vltava'), ['vltava']);
  assert.deepEqual(ids('pr'), []);
  assert.deepEqual(ids(''), []);
});

await test('names give way to pins and to more important names', () => {
  const box = (x, width = 40) => ({ x, y: 0, width, height: 14 });
  const none = [false, false, false];
  assert.deepEqual(declutter([box(0), box(20), box(100)], [], none), [
    true,
    false,
    true,
  ]);
  assert.deepEqual(declutter([box(0), null], [box(10)], none), [false, false]);
  // a name on the stage stays a little longer than it needs to appear
  assert.deepEqual(declutter([box(0), box(45)], [], none), [true, false]);
  assert.deepEqual(declutter([box(0), box(45)], [], [true, true]), [
    true,
    true,
  ]);
});
