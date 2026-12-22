/**
 * The camera of the picture map, without any graphics: the static page places
 * the gardens with it before a script runs, the live map draws with it.
 *
 * The map is a flat plane seen a little from the south: x in kilometres east
 * and y in "map kilometres" south of MODEL_ORIGIN, squeezed by TILT. A view is
 * the point in the middle of the stage and its scale in pixels per kilometre.
 */
import { toModel } from '../model/geo.ts';

export const TILT = 0.92;
export type View = { x: number; y: number; s: number };
export type Point = { x: number; y: number };

export const onPlane = ({ x, z }: { x: number; z: number }): Point => ({
  x,
  y: z * TILT,
});
export const placeOf = (point: { lat: number; lon: number }) =>
  onPlane(toModel(point));

/** What the map shows from edge to edge; it is drawn a little past its data. */
export const PLANE = {
  left: -12.4,
  right: 12.4,
  top: -9.8,
  bottom: 8.4,
} as const;
const PLANE_WIDTH = PLANE.right - PLANE.left;
const PLANE_HEIGHT = PLANE.bottom - PLANE.top;
export const HOME = {
  x: (PLANE.left + PLANE.right) / 2,
  y: (PLANE.top + PLANE.bottom) / 2,
} as const;
/** The part in which all thirteen gardens stand. */
const GARDENS_WIDTH = 19.2;
const GARDENS_HEIGHT = 14.4;
export const MAX_SCALE = 300;

/** All gardens, and never past the edge of the map. */
export const homeScale = (width: number, height: number) =>
  Math.max(
    width / PLANE_WIDTH,
    height / PLANE_HEIGHT,
    Math.min(width / GARDENS_WIDTH, height / GARDENS_HEIGHT),
  );
/** The same for the static page, where the stage is a size container. */
export const homeScaleCss = `max(${(100 / PLANE_WIDTH).toFixed(3)}cqw, ${(
  100 / PLANE_HEIGHT
).toFixed(
  3,
)}cqh, min(${(100 / GARDENS_WIDTH).toFixed(3)}cqw, ${(100 / GARDENS_HEIGHT).toFixed(3)}cqh))`;

const clamp = (value: number, min: number, max: number) =>
  min > max ? (min + max) / 2 : Math.min(max, Math.max(min, value));

/** Keeps the view on the map. */
export function bounded(view: View, width: number, height: number): View {
  const s = clamp(view.s, homeScale(width, height), MAX_SCALE);
  const [w, h] = [width / 2 / s, height / 2 / s];
  return {
    s,
    x: clamp(view.x, PLANE.left + w, PLANE.right - w),
    y: clamp(view.y, PLANE.top + h, PLANE.bottom - h),
  };
}

/** Drawn things grow slower than the map, as on a picture map: how wide a
 * garden is on the screen at a scale, in pixels. */
export const gardenWidth = (s: number) => 66 * (s / 22) ** 0.6;
/** Gardens close together step aside while the map is seen from afar. */
export const NUDGES: Readonly<Record<string, Point>> = {
  troja: { x: -0.75, y: -0.1 },
  metrofarm: { x: -0.35, y: 0.35 },
  prazelenina: { x: 0.35, y: 0.35 },
};
export const nudge = (id: string, s: number): Point => {
  const by = NUDGES[id];
  const t = Math.min(1, Math.max(0, (150 - s) / 80));
  return by ? { x: by.x * t, y: by.y * t } : { x: 0, y: 0 };
};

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
