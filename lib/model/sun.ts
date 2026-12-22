/**
 * Where the sun stands over Prague (the usual low-precision solar equations,
 * good to a fraction of a degree) and the clock that goes with it. The model
 * is lit by this, never by the weather, which the atlas does not know.
 */
import { MODEL_ORIGIN } from './geo.ts';

const RAD = Math.PI / 180;
const DAY = 86_400_000;

/** Azimuth clockwise from north and height above the horizon, in degrees. */
export function sunPosition(date: Date) {
  const days = date.getTime() / DAY - 10957.5; // since noon on 1 January 2000
  const mean = (357.529 + 0.98560028 * days) * RAD;
  const longitude =
    (280.459 +
      0.98564736 * days +
      1.915 * Math.sin(mean) +
      0.02 * Math.sin(2 * mean)) *
    RAD;
  const tilt = (23.439 - 0.00000036 * days) * RAD;
  const ascension = Math.atan2(
    Math.cos(tilt) * Math.sin(longitude),
    Math.cos(longitude),
  );
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const sidereal =
    (280.46061837 + 360.98564736629 * days + MODEL_ORIGIN.lon) * RAD;
  const hour = sidereal - ascension;
  const latitude = MODEL_ORIGIN.lat * RAD;
  const altitude = Math.asin(
    Math.sin(latitude) * Math.sin(declination) +
      Math.cos(latitude) * Math.cos(declination) * Math.cos(hour),
  );
  const azimuth = Math.atan2(
    -Math.sin(hour),
    Math.tan(declination) * Math.cos(latitude) -
      Math.sin(latitude) * Math.cos(hour),
  );
  return {
    azimuth: (azimuth / RAD + 360) % 360,
    altitude: altitude / RAD,
  };
}

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Prague',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export type PragueDay = { year: number; month: number; day: number };
/** The date in Prague and the minutes since its midnight. */
export function pragueClock(date: Date): PragueDay & { minutes: number } {
  const part = Object.fromEntries(
    clock.formatToParts(date).map(({ type, value }) => [type, Number(value)]),
  );
  return {
    year: part.year,
    month: part.month,
    day: part.day,
    minutes: part.hour * 60 + part.minute,
  };
}

/** The moment when clocks in Prague show `minutes` after midnight that day. */
export function pragueMoment({ year, month, day }: PragueDay, minutes: number) {
  const wall = Date.UTC(year, month - 1, day, 0, minutes);
  let moment = wall;
  // the offset from UTC on that very day (summer or winter time)
  for (let pass = 0; pass < 2; pass++) {
    const shown = pragueClock(new Date(moment));
    moment +=
      wall - Date.UTC(shown.year, shown.month - 1, shown.day, 0, shown.minutes);
  }
  return new Date(moment);
}

/** Sunrise and sunset on a day, in minutes after midnight in Prague. */
export function sunTimes(day: PragueDay) {
  const up = (minutes: number) =>
    // the upper edge of the disc, with the usual refraction
    sunPosition(pragueMoment(day, minutes)).altitude > -0.833;
  const edge = (from: number, to: number) => {
    const start = up(from);
    let [a, b] = [from, to];
    while (b - a > 1) {
      const middle = Math.round((a + b) / 2);
      if (up(middle) === start) a = middle;
      else b = middle;
    }
    return b;
  };
  return { sunrise: edge(60, 750), sunset: edge(750, 1410) };
}

export const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
export type SeasonId = (typeof seasons)[number];
/** The season by the calendar month, as meteorologists count it. */
export function seasonOf(month: number): SeasonId {
  return seasons[Math.floor(((month + 9) % 12) / 3)];
}
/** The day whose sun stands for a season other than the present one. */
export function seasonDay(season: SeasonId, today: PragueDay): PragueDay {
  if (seasonOf(today.month) === season) return today;
  const month = { spring: 4, summer: 7, autumn: 10, winter: 1 }[season];
  return { year: today.year, month, day: 15 };
}

export function clockText(minutes: number) {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
}
