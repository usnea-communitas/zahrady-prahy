/**
 * The camera of the painted map, without any graphics: the static page places
 * the gardens with it before a script runs, the live map draws with it.
 *
 * The painting is a flat plane. Its unit is a hundred of its own pixels, the
 * origin the upper left corner; the sky goes on above it, so that a tall stage
 * is filled too. A view is the point in the middle of the stage and its scale
 * in pixels per unit.
 */
import { paintedGardens, type Point } from './places.ts';

export type { Point } from './places.ts';
export type View = { x: number; y: number; s: number };

export const PLANE = {
  left: 0,
  right: 16.72,
  top: -5.95,
  bottom: 9.41,
} as const;
export const PLANE_WIDTH = PLANE.right - PLANE.left;
export const PLANE_HEIGHT = PLANE.bottom - PLANE.top;
/** The middle of the gardens. */
export const HOME = { x: 8.45, y: 4.4 } as const;
/** The part in which all thirteen gardens stand. */
const GARDENS_WIDTH = 13;
const GARDENS_HEIGHT = 9;
export const MAX_SCALE = 300;

/** All gardens, and never past the edge of the painting. */
export const homeScale = (width: number, height: number) =>
  Math.max(
    width / PLANE_WIDTH,
    height / PLANE_HEIGHT,
    Math.min(width / GARDENS_WIDTH, height / GARDENS_HEIGHT),
  );

const share = (size: number) => (100 / size).toFixed(4);
/** The same for the static page, where the stage is a size container: the
 * scale, and where the upper left corner of the plane lies. */
export const homeCss = {
  '--s': `max(${share(PLANE_WIDTH)}cqw, ${share(PLANE_HEIGHT)}cqh, min(${share(
    GARDENS_WIDTH,
  )}cqw, ${share(GARDENS_HEIGHT)}cqh))`,
  '--left': `clamp(100cqw - ${PLANE_WIDTH.toFixed(2)} * var(--s), 50cqw - ${(
    HOME.x - PLANE.left
  ).toFixed(2)} * var(--s), 0px)`,
  '--top': `clamp(100cqh - ${PLANE_HEIGHT.toFixed(2)} * var(--s), 50cqh - ${(
    HOME.y - PLANE.top
  ).toFixed(2)} * var(--s), 0px)`,
};

const clamp = (value: number, min: number, max: number) =>
  min > max ? (min + max) / 2 : Math.min(max, Math.max(min, value));

/** Keeps the view on the painting. */
export function bounded(view: View, width: number, height: number): View {
  const s = clamp(view.s, homeScale(width, height), MAX_SCALE);
  const [w, h] = [width / 2 / s, height / 2 / s];
  return {
    s,
    x: clamp(view.x, PLANE.left + w, PLANE.right - w),
    y: clamp(view.y, PLANE.top + h, PLANE.bottom - h),
  };
}
export const homeView = (width: number, height: number): View =>
  bounded({ ...HOME, s: homeScale(width, height) }, width, height);

/** The medallions of the gardens grow slower than the map: how wide one is on
 * the screen at a scale, in pixels. */
export const gardenWidth = (s: number) =>
  Math.min(20 + 0.42 * s, 50.8 + 0.14 * s);
/** On a small map the outermost gardens keep off its edge and neighbours off
 * each other: pixels for every pixel the scale is under 90, 50 at most. */
export const NUDGES: Readonly<Record<string, Point>> = {
  liboza: { x: 0.23, y: 0 },
  prales: { x: -0.23, y: 0 },
  metrofarm: { x: -0.08, y: 0.06 },
  'velky-haj': { x: 0, y: -0.42 },
  prokopka: { x: 0.06, y: -0.26 },
  vidimova: { x: -0.45, y: -0.12 },
};
export function gardenPlace(id: string, s: number): Point {
  const { x, y } = paintedGardens[id];
  const by = NUDGES[id];
  const t = clamp(90 - s, 0, 50) / s;
  return by ? { x: x + by.x * t, y: y + by.y * t } : { x, y };
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const flightTime = (from: View, to: View) =>
  Math.min(
    1700,
    450 +
      260 * Math.sqrt(Math.hypot(to.x - from.x, to.y - from.y)) +
      240 * Math.abs(Math.log(to.s / from.s)),
  );
/** The view `t` (0 to 1) of the way; between two far places it rises. */
export function flight(from: View, to: View, t: number, stage: number): View {
  if (t >= 1) return to;
  const k = ease(Math.max(0, t));
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const least = Math.min(from.s, to.s);
  const rise =
    Math.max(0, Math.log((far * least) / (stage * 0.8))) *
    Math.sin(Math.PI * k);
  const s = Math.exp(
    Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * k - rise,
  );
  // seen from the screen, the ground and the scale move together
  const same = Math.abs(1 / to.s - 1 / from.s) < 1e-6 || rise > 0;
  const ahead = same ? k : (1 / s - 1 / from.s) / (1 / to.s - 1 / from.s);
  return {
    x: from.x + (to.x - from.x) * ahead,
    y: from.y + (to.y - from.y) * ahead,
    s,
  };
}
