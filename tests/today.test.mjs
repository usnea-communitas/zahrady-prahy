import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gardens } from '../lib/gardens.ts';
import { gardenVisits } from '../lib/garden-visits.ts';
import { countMarks, parseMyGardens, toggleMark } from '../lib/my-gardens.ts';
import {
  easterSunday,
  formatDay,
  formatHours,
  freelyOpen,
  hoursOn,
  isUncertainDay,
  nextOpenDay,
  nextOpening,
  openState,
  pragueClock,
  schedules,
} from '../lib/today.ts';

const at = (iso) => pragueClock(new Date(iso));

await test('the clock is the one in Prague, in winter and in summer', () => {
  assert.deepEqual(at('2026-12-21T23:30:00Z'), {
    date: '2026-12-22',
    weekday: 2,
    time: '00:30',
  });
  assert.equal(at('2027-07-04T10:00:00Z').time, '12:00');
  assert.equal(at('2027-07-04T10:00:00Z').weekday, 7);
});

await test('every schedule repeats the hours its sourced fact states', () => {
  for (const [id, schedule] of Object.entries(schedules)) {
    const visit = gardenVisits[id];
    const text = `${visit.hours.text.en} ${visit.participation.text.en}`;
    for (const { slots } of schedule.seasons)
      for (const slot of slots)
        assert.ok(
          text.includes(formatHours(slot)),
          `${id}: ${formatHours(slot)}`,
        );
  }
  for (const id of [...Object.keys(schedules), ...Object.keys(freelyOpen)])
    assert.ok(gardens.some((garden) => garden.id === id));
});

await test('Kotlaska keeps its winter hours and promises nothing after them', () => {
  assert.deepEqual(hoursOn('kotlaska', '2026-12-22'), {
    from: '10:00',
    to: '16:00',
  });
  assert.equal(hoursOn('kotlaska', '2026-12-24'), null);
  assert.equal(hoursOn('kotlaska', '2027-03-02'), null);
  assert.equal(nextOpening('kotlaska', at('2027-03-01T10:00:00Z')), null);
});

await test('seasons change on the day the source names', () => {
  assert.equal(formatHours(hoursOn('prales', '2027-03-31')), '7:00–15:30');
  assert.equal(formatHours(hoursOn('prales', '2027-04-01')), '7:00–17:00');
  assert.equal(formatHours(hoursOn('prales', '2027-04-03')), '9:00–17:00');
  assert.equal(formatHours(hoursOn('prales', '2027-10-08')), '7:00–17:00');
  assert.equal(formatHours(hoursOn('prales', '2027-10-11')), '7:00–15:30');
  assert.equal(formatHours(hoursOn('metrofarm', '2027-01-10')), '14:00–16:00');
  assert.equal(hoursOn('metrofarm', '2027-01-12'), null);
  assert.equal(formatHours(hoursOn('metrofarm', '2027-04-06')), '16:00–19:00');
});

await test('nothing is promised on public holidays and between the years', () => {
  assert.equal(easterSunday(2026), '2026-04-05');
  assert.equal(easterSunday(2027), '2027-03-28');
  assert.equal(easterSunday(2038), '2038-04-25');
  for (const day of ['2027-03-26', '2027-03-29', '2026-12-29', '2027-01-01'])
    assert.ok(isUncertainDay(day), day);
  for (const day of ['2026-12-23', '2027-01-02', '2027-03-28'])
    assert.ok(!isUncertainDay(day), day);
  // Christmas Eve is a Thursday: the next day Prales can be promised is Monday 4 January
  assert.equal(
    nextOpening('prales', at('2026-12-24T08:00:00Z')).date,
    '2027-01-04',
  );
});

await test('the board shows today, or the nearest day with something open', () => {
  const evening = nextOpenDay(at('2026-12-21T20:00:00Z'));
  assert.deepEqual(
    evening.map(({ gardenId, date, now }) => [gardenId, date, now]),
    [
      ['prales', '2026-12-22', false],
      ['kotlaska', '2026-12-22', false],
    ],
  );
  const noon = nextOpenDay(at('2026-12-22T11:00:00Z'));
  assert.ok(noon.every(({ now }) => now));
  assert.equal(formatDay('2026-12-22', 'cs'), 'út 22. 12.');
  assert.equal(formatDay('2026-12-22', 'en'), 'Tue 22 December');
});

await test("the visitor's marks toggle, and stored nonsense is dropped", () => {
  const ids = ['troja', 'prales'];
  let marks = toggleMark({}, 'troja', 'want');
  marks = toggleMark(marks, 'prales', 'been');
  assert.deepEqual(countMarks(marks), { want: 1, been: 1 });
  marks = toggleMark(marks, 'troja', 'been');
  assert.deepEqual(marks, { prales: 'been', troja: 'been' });
  assert.deepEqual(toggleMark(marks, 'troja', 'been'), { prales: 'been' });
  assert.deepEqual(
    parseMyGardens('{"troja":"been","x":"been","prales":"<b>"}', ids),
    { troja: 'been' },
  );
  for (const text of [null, '', 'x', '[]', 'null', '3'])
    assert.deepEqual(parseMyGardens(text, ids), {});
});

await test('a garden is open by its schedule, freely open, or unknown', () => {
  const noon = at('2026-12-22T11:00:00Z');
  assert.equal(openState('kotlaska', noon), 'now');
  assert.equal(openState('prales', noon), 'now');
  assert.equal(openState('mecislavka', noon), 'free');
  assert.equal(openState('troja', noon), null);
  // the lower part is closed in the evening, the upper is always open
  assert.equal(openState('prales', { ...noon, time: '20:00' }), 'free');
  // another hour of the same day, as the slider of the model asks
  assert.equal(openState('kotlaska', { ...noon, time: '09:00' }), null);
});

await test('a day left out because of holidays is named', () => {
  const metrofarm = nextOpening('metrofarm', at('2026-12-22T11:00:00Z'));
  assert.equal(metrofarm.date, '2027-01-03');
  assert.equal(metrofarm.skipped, '2026-12-27');
  assert.equal(
    nextOpening('kotlaska', at('2026-12-22T11:00:00Z')).skipped,
    undefined,
  );
});
