import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  gardens,
  artPositions,
  categoryLabels,
  matchesSearch,
  normalizeSearch,
  filterGardenCatalogue,
  filterOptions,
  resultAnswer,
  shortestWalk,
  walkUrl,
  navigationUrl,
  mapyUrl,
  distanceKm,
  nearestGardens,
  tagLabels,
  thumbnailUrl,
  illustrationSrcSet,
} from '../lib/gardens.ts';
import {
  MAP_ART_FULL,
  MAP_ART_FULL_AVIF,
  MAP_ART_STRIPS,
} from '../lib/map/art.ts';
import {
  GARDEN_VISIT_CHECKED_AT,
  visitCheckedAt,
  visitFactKeys,
  visitFacts,
} from '../lib/garden-visits.ts';
import { locales } from '../lib/i18n.ts';

const isBilingual = (value) =>
  value &&
  typeof value === 'object' &&
  locales.every(
    (locale) => typeof value[locale] === 'string' && value[locale].length > 0,
  );

await test('all 13 gardens have unique IDs, real coordinates and existing illustrations', () => {
  assert.equal(gardens.length, 13);
  assert.equal(
    new Set(gardens.map((garden) => garden.id)).size,
    gardens.length,
  );
  for (const garden of gardens) {
    assert.ok(garden.lat > 49.9 && garden.lat < 50.3);
    assert.ok(garden.lon > 14.1 && garden.lon < 14.8);
    assert.ok(
      existsSync(new URL('../public' + garden.illustration, import.meta.url)),
    );
    assert.equal(new URL(garden.sourceUrl).protocol, 'https:');
    assert.ok(garden.artPosition.x > 5 && garden.artPosition.x < 95);
    assert.ok(garden.artPosition.y > 5 && garden.artPosition.y < 95);
  }
  assert.equal(Object.keys(artPositions).length, gardens.length);
});
await test('every garden has a small list thumbnail', () => {
  for (const garden of gardens) {
    const file = new URL('../public' + thumbnailUrl(garden), import.meta.url);
    assert.ok(
      existsSync(file),
      `${garden.id}: run scripts/build-thumbnails.mjs`,
    );
    assert.ok(readFileSync(file).length < 20_000, garden.id);
  }
});
await test('every garden illustration comes in three widths, each smaller than the next', () => {
  for (const garden of gardens) {
    const files = illustrationSrcSet(garden)
      .split(', ')
      .map((candidate) => candidate.split(' ')[0]);
    assert.equal(files.length, 3, garden.id);
    const sizes = files.map((file) => {
      const url = new URL('../public' + file, import.meta.url);
      assert.ok(
        existsSync(url),
        `${file}: run scripts/build-illustration-sizes.mjs`,
      );
      return readFileSync(url).length;
    });
    assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2], garden.id);
  }
});
await test('the map comes in AVIF too, smaller than each WebP', () => {
  const pairs = [
    [MAP_ART_FULL_AVIF, MAP_ART_FULL],
    ...MAP_ART_STRIPS.map((strip) => [strip.avif, strip.src]),
  ];
  for (const [avif, webp] of pairs) {
    const size = (file) =>
      readFileSync(new URL('../public' + file, import.meta.url)).length;
    assert.ok(
      size(avif) < size(webp),
      `${avif}: run scripts/build-map-variants.mjs`,
    );
  }
});
await test('every reader-facing catalogue field exists in both languages', () => {
  for (const garden of gardens) {
    assert.ok(isBilingual(garden.description), garden.id);
    assert.ok(isBilingual(garden.area), garden.id);
    if (garden.locationStatus) assert.ok(isBilingual(garden.locationStatus));
    for (const tag of garden.tags) assert.ok(isBilingual(tagLabels[tag]), tag);
    assert.ok(isBilingual(categoryLabels[garden.category]));
  }
  for (const option of filterOptions) assert.ok(isBilingual(option.label));
});
await test('every garden has sourced visit facts and explicit gaps', () => {
  assert.match(GARDEN_VISIT_CHECKED_AT, /^\d{4}-\d{2}-\d{2}$/);
  for (const garden of gardens) {
    assert.ok(garden.visit);
    assert.equal(visitCheckedAt(garden.visit), GARDEN_VISIT_CHECKED_AT);
    for (const { fact } of visitFacts(garden.visit)) {
      assert.match(fact.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(isBilingual(fact.text), garden.id);
      for (const locale of locales) assert.ok(fact.text[locale].length > 10);
      if (fact.appliesTo) assert.ok(isBilingual(fact.appliesTo), garden.id);
      assert.ok(['published', 'not-found', 'not-checked'].includes(fact.state));
      assert.ok(fact.sources.length > 0);
      for (const source of fact.sources) {
        assert.equal(new URL(source.url).protocol, 'https:');
        assert.ok(isBilingual(source.label), source.url);
      }
    }
  }
});
await test('every garden answers the same questions, in the same order', () => {
  // What makes it special, when, access, getting there, accessibility and how
  // to join in: answered with a source or as an admitted gap. Only the
  // entrance may be missing, when no source names a way in.
  const required = visitFactKeys.filter((key) => key !== 'entrance');
  for (const garden of gardens) {
    for (const key of required)
      assert.ok(garden.visit[key], `${garden.id}.${key}`);
    assert.deepEqual(
      visitFacts(garden.visit).map(({ key }) => key),
      visitFactKeys.filter((key) => garden.visit[key]),
    );
    assert.deepEqual(
      Object.keys(garden.visit).sort(),
      visitFacts(garden.visit)
        .map(({ key }) => key)
        .sort(),
      `${garden.id} has a fact the panel does not show`,
    );
  }
});
await test('an admitted gap in one language is never filled in the other', () => {
  // A `not-found` fact says "we did not find" in both languages, so a
  // translation can never turn an honest gap into an invented schedule, stop
  // or step-free entrance.
  let gaps = 0;
  for (const garden of gardens) {
    for (const { key, fact } of visitFacts(garden.visit)) {
      if (fact.state !== 'not-found') continue;
      gaps += 1;
      assert.match(fact.text.cs, /nenašli/, `${garden.id}.${key}`);
      assert.match(fact.text.en, /did not find/, `${garden.id}.${key}`);
    }
  }
  assert.ok(gaps > 0);
});
await test('a stop or a step-free claim always comes from a source, never a guess', () => {
  // Published transport and accessibility facts name what their source says;
  // the gaps admit it. No garden is called step-free without a source saying so.
  for (const garden of gardens) {
    for (const key of ['transport', 'accessibility']) {
      const fact = garden.visit[key];
      assert.ok(['published', 'not-found'].includes(fact.state), garden.id);
      assert.ok(fact.sources.length > 0, `${garden.id}.${key}`);
    }
    const stepFree = /bezbariérov/.test(garden.visit.accessibility.text.cs);
    const gap = garden.visit.accessibility.state === 'not-found';
    if (garden.tags.includes('accessible')) {
      assert.ok(stepFree && !gap, `${garden.id} is tagged accessible`);
    }
  }
});
await test('search is accent-insensitive, case-insensitive and matches words in any order', () => {
  assert.equal(normalizeSearch('  LIBÓZA ŽIŽKOV  '), 'liboza zizkov');
  assert.equal(
    gardens.filter((garden) => matchesSearch(garden, 'liboza'))[0]?.id,
    'liboza',
  );
  assert.equal(
    gardens.filter((garden) => matchesSearch(garden, '13 prokopka'))[0]?.id,
    'prokopka',
  );
  assert.equal(
    gardens.filter((garden) => matchesSearch(garden, '   ')).length,
    13,
  );
  assert.equal(
    gardens.filter((garden) => matchesSearch(garden, 'neexistujici misto'))
      .length,
    0,
  );
});
await test('search understands Czech and English words alike', () => {
  const ids = (query) =>
    gardens.filter((garden) => matchesSearch(garden, query)).map((g) => g.id);
  assert.deepEqual(ids('bezbariérové'), ['prales', 'mecislavka']);
  assert.deepEqual(ids('wheelchair'), ['prales', 'mecislavka']);
  assert.deepEqual(ids('Prague 7').sort(), ['metrofarm', 'prazelenina']);
  assert.deepEqual(ids('praha 7').sort(), ['metrofarm', 'prazelenina']);
  // A number is a whole number: Praha 3 is not Praha 13.
  assert.deepEqual(ids('praha 3'), ['zizkovska-zahradka']);
  assert.deepEqual(ids('praha 13'), ['prokopka']);
  assert.ok(ids('urban farm').includes('metrofarm'));
  assert.ok(ids('mestska farma').includes('metrofarm'));
});
await test('search also finds what the descriptions mention, in both languages', () => {
  const ids = (query) =>
    gardens.filter((garden) => matchesSearch(garden, query)).map((g) => g.id);
  // no source names the pizza oven an earlier description had
  assert.deepEqual(ids('pizza'), []);
  assert.deepEqual(ids('beehives'), ['velky-haj']);
  assert.deepEqual(ids('včelí'), ['velky-haj']);
  assert.deepEqual(ids('yurt'), ['na-polske']);
  assert.deepEqual(ids('typí'), ['troja']);
});
await test('search finds what the sources say about a place, never an admitted gap', () => {
  const ids = (query) =>
    gardens.filter((garden) => matchesSearch(garden, query)).map((g) => g.id);
  assert.deepEqual(ids('slepice'), ['metrofarm']);
  assert.deepEqual(ids('hens'), ['metrofarm']);
  assert.deepEqual(ids('Kobylisy'), ['troja']);
  assert.deepEqual(ids('malesicka'), ['zizkovska-zahradka']);
  // the two that a source calls step-free, not the many where none does
  assert.deepEqual(ids('step-free'), ['prales', 'mecislavka']);
});
await test('search looks for words from their beginning and knows their relatives', () => {
  const ids = (query) =>
    gardens.filter((garden) => matchesSearch(garden, query)).map((g) => g.id);
  // "current" is no "rent"
  assert.deepEqual(ids('rent'), ['troja', 'mecislavka']);
  assert.deepEqual(ids('pronájem'), ids('rent'));
  assert.deepEqual(ids('dog'), ['mecislavka', 'prokopka', 'prazelenina']);
  assert.deepEqual(ids('pes'), ids('dog'));
  assert.deepEqual(ids('hřiště'), ['mecislavka']);
  assert.deepEqual(ids('playground'), ids('hřiště'));
  // Czech bends its words
  assert.deepEqual(ids('jurta'), ['na-polske']);
  assert.deepEqual(ids('koza'), ['metrofarm']);
  assert.deepEqual(ids('záhonky'), ids('záhon'));
});
await test('every result says why it is there', () => {
  const garden = (id) => gardens.find((item) => item.id === id);
  // the name and the place are in the row already
  assert.equal(resultAnswer(garden('troja'), 'troja', [], 'en'), null);
  const dogs = resultAnswer(garden('prokopka'), 'dog', [], 'cs');
  assert.equal(dogs.found, 'psi');
  assert.match(dogs.before + dogs.found + dogs.after, /psi .* nesmějí/);
  for (const { id, gardens: found } of filterOptions) {
    for (const gardenId in found) {
      for (const locale of locales)
        assert.ok(
          resultAnswer(garden(gardenId), '', [id], locale)?.found,
          `${id}, ${gardenId}, ${locale}`,
        );
    }
  }
});
await test('filters agree with what the garden pages say', () => {
  const found = (id) =>
    Object.keys(filterOptions.find((option) => option.id === id).gardens);
  // a published fact on step-free access, and the filter for it
  assert.deepEqual(
    found('accessible').sort(),
    gardens
      .filter((garden) => garden.visit.accessibility.state === 'published')
      .map((garden) => garden.id)
      .sort(),
  );
  for (const [tag, id] of [
    ['children', 'children'],
    ['families', 'children'],
    ['accessible', 'accessible'],
    ['compost', 'compost'],
    ['events', 'events'],
    ['workshops', 'events'],
  ])
    for (const garden of gardens)
      if (garden.tags.includes(tag))
        assert.ok(found(id).includes(garden.id), `${garden.id} is ${tag}`);
  // nobody is sent for a bed to a garden that does not say how to get one
  for (const id of found('beds'))
    assert.equal(
      gardens.find((garden) => garden.id === id).visit.participation.state,
      'published',
    );
});
await test('the nearest gardens come from real coordinates, and an approximate place says so', () => {
  const garden = (id) => gardens.find((item) => item.id === id);
  assert.deepEqual(
    nearestGardens(garden('metrofarm')).map((item) => item.garden.id),
    ['troja', 'prazelenina', 'na-polske'],
  );
  // Troja and MetroFarm: 0.0146° of latitude and 0.0069° of longitude apart
  const km = distanceKm(garden('troja'), garden('metrofarm'));
  assert.ok(km > 1.65 && km < 1.75, String(km));
  for (const from of gardens) {
    for (const { garden: other, approximate } of nearestGardens(from, 12)) {
      assert.notEqual(other.id, from.id);
      assert.equal(
        approximate,
        Boolean(from.locationStatus) || Boolean(other.locationStatus),
      );
    }
  }
});
await test('compost includes MetroFarm and courtyard does not include Vidimova', () => {
  const metrofarm = gardens.find((garden) => garden.id === 'metrofarm');
  assert.ok(filterGardenCatalogue('', ['compost'], null).includes(metrofarm));
  assert.equal(
    gardens.find((garden) => garden.id === 'vidimova').category,
    'community',
  );
});
await test('navigation uses geographic coordinates, never the artistic marker position', () => {
  for (const garden of gardens) {
    const link = new URL(navigationUrl(garden));
    assert.equal(link.searchParams.get('query'), `${garden.lat},${garden.lon}`);
    // Mapy.com takes the longitude first
    const mapy = new URL(mapyUrl(garden));
    assert.equal(mapy.host, 'mapy.com');
    assert.equal(
      mapy.searchParams.get('center'),
      `${garden.lon},${garden.lat}`,
    );
  }
});
await test('western and eastern places stay on their respective sides of the illustrated river', () => {
  for (const id of ['liboza', 'na-plani', 'prokopka'])
    assert.ok(artPositions[id].x < 35);
  for (const id of ['kotlaska', 'mecislavka', 'vidimova', 'zizkovska-zahradka'])
    assert.ok(artPositions[id].x > 55);
});
await test('no fake submission confirmation or personal-data collection remains', () => {
  // the page and its dialogs, which load when one is wanted
  const page = ['../app/page.tsx', '../components/atlas-dialogs.tsx']
    .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
    .join('\n');
  const dictionary = readFileSync(
    new URL('../lib/i18n.ts', import.meta.url),
    'utf8',
  );
  assert.ok(!page.includes('Tip jsme přijali'));
  assert.ok(!dictionary.includes('Tip jsme přijali'));
  assert.ok(!page.includes('name="gardenEmail"'));
  assert.ok(page.includes('t.scopeDialog.title'));
  assert.ok(dictionary.includes('Proč 13 zahrad?'));
  assert.ok(dictionary.includes('Why 13 gardens?'));
});
await test('the atlas makes no undated promise ("soon", "being prepared")', () => {
  const dictionary = readFileSync(
    new URL('../lib/i18n.ts', import.meta.url),
    'utf8',
  );
  for (const promise of [
    '· soon',
    '· brzy',
    'being prepared',
    'připravujeme',
    'gradually',
    'postupně',
  ])
    assert.ok(!dictionary.includes(promise), promise);
});
await test('boat corridor uses a stroked luminance mask rather than stroke inside clipPath', () => {
  const layer = readFileSync(
    new URL('../components/map/MapMotionLayer.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(layer.includes('<mask'));
  assert.ok(layer.includes('stroke="white"'));
  assert.ok(!layer.includes('<clipPath'));
});

await test('a walk through chosen gardens goes the short way round', () => {
  assert.equal(walkUrl([]), null);
  assert.equal(walkUrl(['troja']), null);
  const pick = (ids) => gardens.filter((garden) => ids.includes(garden.id));
  const walk = shortestWalk(pick(['kotlaska', 'metrofarm', 'troja']));
  const order = walk.map((garden) => garden.id);
  assert.equal(order[1], 'metrofarm');
  const url = new URL(walkUrl(['kotlaska', 'metrofarm', 'troja']));
  assert.equal(url.origin + url.pathname, 'https://mapy.com/fnc/v1/route');
  // the longitude first, as Mapy.com documents it
  assert.equal(url.searchParams.get('waypoints'), '14.4147114,50.1121511');
  assert.equal(url.searchParams.get('routeType'), 'foot_fast');
  assert.ok(gardens.length - 2 <= 15, 'Mapy.com takes fifteen stops');
});
