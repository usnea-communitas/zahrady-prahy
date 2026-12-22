/** The sky behind the model, by the height of the sun, as CSS colours. */
import { pragueMoment, sunPosition, type PragueDay } from './sun.ts';

type Rgb = readonly [number, number, number];
/** Sun's height in degrees; colours high above, at the horizon and under the model. */
const keys: readonly [number, Rgb, Rgb, Rgb][] = [
  [-10, [13, 20, 46], [34, 46, 88], [20, 26, 52]],
  [-4, [52, 62, 110], [150, 122, 152], [70, 64, 98]],
  [1.5, [128, 148, 194], [246, 190, 148], [208, 174, 152]],
  [9, [166, 193, 221], [245, 224, 196], [232, 217, 193]],
  [24, [178, 206, 228], [236, 233, 220], [237, 229, 212]],
  [55, [176, 209, 232], [230, 236, 230], [240, 233, 218]],
];
const css = (color: Rgb) =>
  `rgb(${color.map((value) => Math.round(value)).join(' ')})`;

export function skyAt(altitude: number) {
  let index = keys.findIndex(([height]) => altitude < height);
  if (index < 0) index = keys.length;
  const low = keys[Math.max(0, index - 1)];
  const high = keys[Math.min(keys.length - 1, index)];
  const t = low === high ? 0 : (altitude - low[0]) / (high[0] - low[0]);
  const mix = (part: 1 | 2 | 3) =>
    css(
      low[part].map(
        (value, i) => value + (high[part][i] - value) * t,
      ) as unknown as Rgb,
    );
  return {
    top: mix(1),
    horizon: mix(2),
    table: mix(3),
    /** The page's own words over the sky turn light. */
    dark: altitude < -1,
    /** 0 by day to 1 at night. */
    stars: Math.min(1, Math.max(0, (-altitude - 5) / 6)),
  };
}

/** The whole day as one strip of sky, for the time slider. */
export function dayStrip(day: PragueDay) {
  const stops = Array.from({ length: 49 }, (_, i) => {
    const { altitude } = sunPosition(pragueMoment(day, Math.min(1439, i * 30)));
    return `${skyAt(altitude).horizon} ${((i / 48) * 100).toFixed(1)}%`;
  });
  return `linear-gradient(to right, ${stops.join(', ')})`;
}
