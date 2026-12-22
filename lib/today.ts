/**
 * What the sources say about today: the few regular schedules they publish,
 * in a form the atlas can compare with the clock in Prague.
 *
 * Only a schedule that `lib/garden-visits.ts` states with a source belongs
 * here, with the same days and hours; a garden without one is left out, and
 * the atlas never says that it is closed. On public holidays and between
 * 24 December and 1 January nothing is promised, because the sources mostly
 * do not say what happens then.
 */
import { dictionaries, type Locale, type Localized } from './i18n.ts';

/** 1 = Monday … 7 = Sunday; times as `HH:MM`. */
type Slot = { days: readonly number[]; from: string; to: string };
type Season = {
  /** `MM-DD` for a season that returns every year, `YYYY-MM-DD` for one that
   * does not; both ends included. A yearly season may cross the New Year. */
  from: string;
  to: string;
  slots: readonly Slot[];
};
export type Schedule = {
  /** What the hours belong to, when it is not simply the garden. */
  what?: Localized;
  seasons: readonly Season[];
};

export const schedules: Readonly<Record<string, Schedule>> = {
  // `hours`: the winter timetable; from March the contact page gives none yet
  kotlaska: {
    seasons: [
      {
        from: '2026-12-01',
        to: '2027-02-28',
        slots: [{ days: [2], from: '10:00', to: '16:00' }],
      },
    ],
  },
  // `hours`: the lower, fenced part of the eco-centre
  prales: {
    what: { cs: 'dolní část areálu', en: 'lower part of the site' },
    seasons: [
      {
        from: '10-10',
        to: '03-31',
        slots: [{ days: [1, 2, 3, 4, 5], from: '07:00', to: '15:30' }],
      },
      {
        from: '04-01',
        to: '10-09',
        slots: [
          { days: [1, 2, 3, 4, 5], from: '07:00', to: '17:00' },
          { days: [6], from: '09:00', to: '17:00' },
        ],
      },
    ],
  },
  // `participation`: work parties on the community field, open to newcomers
  metrofarm: {
    what: { cs: 'pracovní brigáda', en: 'work party' },
    seasons: [
      {
        from: '04-01',
        to: '10-31',
        slots: [{ days: [2, 7], from: '16:00', to: '19:00' }],
      },
      {
        from: '11-01',
        to: '03-31',
        slots: [{ days: [7], from: '14:00', to: '16:00' }],
      },
    ],
  },
};

/** Places a source calls freely open, without naming hours (`access`). */
export const freelyOpen: Readonly<Record<string, Localized | null>> = {
  mecislavka: null,
  prales: { cs: 'horní část areálu', en: 'upper part of the site' },
};

export type Clock = { date: string; weekday: number; time: string };

/** The date, the weekday and the time in Prague, wherever the visitor is. */
export function pragueClock(now: Date): Clock {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Prague',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    date,
    weekday: weekdayOf(date),
    time: `${parts.hour}:${parts.minute}`,
  };
}

function weekdayOf(date: string) {
  return new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
}
export function addDays(date: string, days: number) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** Easter Sunday of the Gregorian calendar (the anonymous algorithm). */
export function easterSunday(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h =
    (19 * a +
      b -
      Math.floor(b / 4) -
      Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) +
      15) %
    30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${year}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`;
}

const fixedHolidays = new Set([
  '01-01',
  '05-01',
  '05-08',
  '07-05',
  '07-06',
  '09-28',
  '10-28',
  '11-17',
  '12-24',
  '12-25',
  '12-26',
]);

/** A Czech public holiday, or the days between Christmas and the New Year. */
export function isUncertainDay(date: string) {
  const day = date.slice(5);
  if (fixedHolidays.has(day) || day > '12-26') return true;
  const easter = easterSunday(Number(date.slice(0, 4)));
  return date === addDays(easter, -2) || date === addDays(easter, 1);
}

function inSeason({ from, to }: Season, date: string) {
  const day = from.length === 5 ? date.slice(5) : date;
  return from <= to ? from <= day && day <= to : from <= day || day <= to;
}

/** The hours a garden's source gives for one day; null when it gives none. */
export function hoursOn(gardenId: string, date: string) {
  const weekday = weekdayOf(date);
  const season = schedules[gardenId]?.seasons.find((item) =>
    inSeason(item, date),
  );
  const slot = season?.slots.find(({ days }) => days.includes(weekday));
  return slot ? { from: slot.from, to: slot.to } : null;
}

export type Opening = {
  gardenId: string;
  date: string;
  from: string;
  to: string;
  /** Going on right now. */
  now: boolean;
  /** An earlier day of the schedule left out because of public holidays. */
  skipped?: string;
};

/** The nearest opening that is not over yet, at most three weeks ahead. */
export function nextOpening(gardenId: string, clock: Clock): Opening | null {
  let skipped: string | undefined;
  for (let ahead = 0; ahead <= 21; ahead++) {
    const date = addDays(clock.date, ahead);
    const hours = hoursOn(gardenId, date);
    if (!hours || (ahead === 0 && hours.to <= clock.time)) continue;
    if (isUncertainDay(date)) {
      skipped ??= date;
      continue;
    }
    return {
      gardenId,
      date,
      ...hours,
      now: ahead === 0 && hours.from <= clock.time,
      ...(skipped ? { skipped } : {}),
    };
  }
  return null;
}

/** Open by a schedule at this moment, freely open all year, or unknown. */
export function openState(gardenId: string, clock: Clock) {
  if (nextOpening(gardenId, clock)?.now) return 'now' as const;
  return gardenId in freelyOpen ? ('free' as const) : null;
}

/** The first day with something still open, and everything open on it. */
export function nextOpenDay(clock: Clock): Opening[] {
  const openings = Object.keys(schedules)
    .flatMap((id) => nextOpening(id, clock) ?? [])
    .sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from));
  return openings.filter(({ date }) => date === openings[0].date);
}

/** `út 22. 12.` in Czech, `Tue 22 December` in English. */
export function formatDay(date: string, locale: Locale) {
  const t = dictionaries[locale].today;
  return t.day(
    t.weekdays[weekdayOf(date) - 1],
    Number(date.slice(8)),
    Number(date.slice(5, 7)),
  );
}
/** `07:00` as people write it: `7:00`. */
export const shortTime = (time: string) => time.replace(/^0/, '');
/** `7:00–15:30` */
export function formatHours({ from, to }: { from: string; to: string }) {
  return `${shortTime(from)}–${shortTime(to)}`;
}
