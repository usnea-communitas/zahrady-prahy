/**
 * The camera of the 3D model, without any graphics library: the static page
 * places the markers with it before a script runs, the scene draws with it.
 *
 * Screen units: everything scales with one length U, the "screen unit", which
 * depends only on the size of the stage. The overview is therefore the same
 * picture at every size, only larger or smaller, and a still of it
 * (public/model/overview-*.webp) can stand in for the live scene exactly.
 */
import { gardenGround } from './places.generated.ts';
import { modelHeight } from './geo.ts';

export type Vec3 = readonly [number, number, number];
export type CameraState = {
  /** The point looked at: kilometres east, up and south of the origin. */
  x: number;
  y: number;
  z: number;
  /** Kilometres from that point. */
  distance: number;
  /** Turn around it, 0 looks north; and height above the horizon. Radians. */
  yaw: number;
  pitch: number;
  /** Where that point is on the stage, in pixels from its centre. */
  offsetX: number;
  offsetY: number;
};

/** Focal length in screen units: a long lens, so the city looks like a model. */
export const FOCAL = 2.35;

export type Layout = 'wide' | 'tall';
/** A stage nearly as high as wide sees the city more from above, so that the
 * gardens keep apart; app/styles/stage.css asks the same of its container. */
export const layoutOf = (width: number, height: number): Layout =>
  width >= height * 1.2 ? 'wide' : 'tall';

/** U in CSS and in numbers: `min(a × height, b × width)`. */
const UNIT = {
  wide: { height: 1, width: 0.66 },
  tall: { height: 0.94, width: 1.3 },
} as const;
export function screenUnit(width: number, height: number) {
  const unit = UNIT[layoutOf(width, height)];
  return Math.min(unit.height * height, unit.width * width);
}
/** The same for the static page, where the stage is a size container. */
export const screenUnitCss = (layout: Layout) =>
  `min(${UNIT[layout].height * 100}cqh, ${UNIT[layout].width * 100}cqw)`;

const degrees = (value: number) => (value * Math.PI) / 180;
const homes: Record<Layout, CameraState> = {
  wide: {
    x: -0.5,
    y: 0.9,
    z: 0.35,
    distance: 34.5,
    yaw: degrees(-7),
    pitch: degrees(37),
    offsetX: 0,
    offsetY: 0,
  },
  tall: {
    x: -0.2,
    y: 0,
    z: 0.2,
    distance: 55,
    yaw: 0,
    pitch: degrees(64),
    offsetX: 0,
    offsetY: 0,
  },
};
export const homeCamera = (layout: Layout): CameraState => ({
  ...homes[layout],
});

export function cameraAxes({ yaw, pitch }: Pick<CameraState, 'yaw' | 'pitch'>) {
  const [sy, cy, sp, cp] = [
    Math.sin(yaw),
    Math.cos(yaw),
    Math.sin(pitch),
    Math.cos(pitch),
  ];
  return {
    right: [cy, 0, -sy] as Vec3,
    up: [-sy * sp, cp, -cy * sp] as Vec3,
    /** From the point looked at towards the camera. */
    back: [sy * cp, sp, cy * cp] as Vec3,
  };
}
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A point of the model on the stage: screen units right of and below the
 * looked-at point, and its distance from the camera in kilometres. */
export function project(camera: CameraState, point: Vec3) {
  const { right, up, back } = cameraAxes(camera);
  const from: Vec3 = [
    point[0] - camera.x,
    point[1] - camera.y,
    point[2] - camera.z,
  ];
  const depth = camera.distance - dot(from, back);
  const scale = FOCAL / Math.max(depth, 0.01);
  return {
    x: dot(from, right) * scale,
    y: -dot(from, up) * scale,
    depth,
  };
}

/** Kilometres on level ground under a shift of one pixel on the stage. */
export function groundShift(
  camera: CameraState,
  dx: number,
  dy: number,
  unit: number,
) {
  const perPixel = camera.distance / (FOCAL * unit);
  const across = -dx * perPixel;
  const along = (-dy * perPixel) / Math.max(0.35, Math.sin(camera.pitch));
  const [sin, cos] = [Math.sin(camera.yaw), Math.cos(camera.yaw)];
  return { x: across * cos + along * sin, z: -across * sin + along * cos };
}

/** Radius of a garden's miniature and the height at which its marker floats. */
export const MINIATURE_RADIUS = 0.25;
const MARKER_LIFT = 0.42;
/** Close to a garden its pin comes down, so both fit on the stage. */
export const markerLift = (distance: number) =>
  Math.min(MARKER_LIFT, 0.12 + distance * 0.055);
export function gardenPoint(id: string, lift = MARKER_LIFT): Vec3 {
  const [x, metres, z] = gardenGround[id];
  return [x, modelHeight(metres) + lift, z];
}

/** The camera that shows a garden's miniature in its real surroundings. */
export function gardenCamera(id: string, layout: Layout): CameraState {
  const [x, y, z] = gardenPoint(id, 0.05);
  return {
    x,
    y,
    z,
    distance: layout === 'wide' ? 2.1 : 2.7,
    yaw: degrees(-24),
    pitch: degrees(33),
    offsetX: 0,
    offsetY: 0,
  };
}

/** How the camera leans by its distance: over the city it looks down on the
 * plan, near the ground it looks across the roofs. */
export function basePitch(distance: number, layout: Layout) {
  const home = homes[layout];
  const near = degrees(33);
  const t = Math.min(
    1,
    Math.max(0, Math.log(distance / 2.4) / Math.log(home.distance / 2.4)),
  );
  return near + (home.pitch - near) * t * t;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** How long a flight takes, in milliseconds: the farther, the longer. */
export function flightTime(from: CameraState, to: CameraState) {
  const ground = Math.hypot(to.x - from.x, to.z - from.z);
  const climb = Math.abs(Math.log(to.distance / from.distance));
  return Math.min(3200, 700 + 190 * Math.sqrt(ground) * 2 + 520 * climb);
}

/**
 * The camera `t` (0–1) of the way. It rises in the middle when both ends are
 * low and far apart, so the visitor sees where the flight leads.
 */
export function flight(
  from: CameraState,
  to: CameraState,
  t: number,
): CameraState {
  if (t >= 1) return to;
  const s = ease(Math.max(0, t));
  const ground = Math.hypot(to.x - from.x, to.z - from.z);
  const higher = Math.max(from.distance, to.distance);
  const arc =
    Math.max(0, Math.log((ground * 1.5) / higher)) * Math.sin(Math.PI * s);
  const distance =
    Math.exp(mix(Math.log(from.distance), Math.log(to.distance), s)) *
    Math.exp(arc);
  // Coming down, the ground is covered while the camera is still high.
  const fall = from.distance - to.distance;
  const ahead =
    Math.abs(fall) > 1e-3 && arc === 0
      ? mix((from.distance - distance) / fall, s, 0.35)
      : s;
  return {
    x: mix(from.x, to.x, ahead),
    y: mix(from.y, to.y, ahead),
    z: mix(from.z, to.z, ahead),
    distance,
    yaw: mix(from.yaw, to.yaw, s),
    pitch: mix(from.pitch, to.pitch, s),
    offsetX: mix(from.offsetX, to.offsetX, s),
    offsetY: mix(from.offsetY, to.offsetY, s),
  };
}
