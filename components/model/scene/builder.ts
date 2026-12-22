/**
 * A small kit for building things out of a few painted shapes. All shapes of
 * one thing end in one geometry, so a whole garden is a single draw call.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Matrix3,
  Matrix4,
  Vector3,
} from 'three';

/** What a surface is; the shader paints it by the season and the hour. */
export const Kind = {
  plain: 0,
  leaf: 1,
  grass: 2,
  crop: 3,
  lamp: 4,
  flower: 5,
  fruit: 6,
  glowing: 7,
  bare: 8,
} as const;
export type KindId = (typeof Kind)[keyof typeof Kind];
type P = readonly [number, number, number];

/** The same garden at every visit: a small seeded generator. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ballShape(detail: number) {
  const shape = new IcosahedronGeometry(1, detail);
  const points = shape.getAttribute('position').array as Float32Array;
  shape.dispose();
  return points;
}
const balls = [ballShape(0), ballShape(1)];
const colors = new Map<string, Color>();
function colorOf(hex: string) {
  let color = colors.get(hex);
  if (!color) colors.set(hex, (color = new Color(hex)));
  return color;
}

export class Builder {
  private positions: number[] = [];
  private normals: number[] = [];
  private tints: number[] = [];
  private kinds: number[] = [];
  private matrix = new Matrix4();
  private normalMatrix = new Matrix3();
  private stack: Matrix4[] = [];
  private point = new Vector3();
  private normal = new Vector3();

  /** Everything `draw` builds stands at a place, turned and scaled. */
  at(
    x: number,
    y: number,
    z: number,
    turn: number,
    draw: () => void,
    scale = 1,
  ) {
    this.stack.push(this.matrix.clone());
    this.matrix.multiply(
      new Matrix4()
        .makeRotationY(turn)
        .scale(new Vector3(scale, scale, scale))
        .setPosition(x, y, z),
    );
    this.normalMatrix.getNormalMatrix(this.matrix);
    draw();
    this.matrix = this.stack.pop()!;
    this.normalMatrix.getNormalMatrix(this.matrix);
  }

  private vertex(p: P, n: P, color: Color, kind: number) {
    this.point.set(...p).applyMatrix4(this.matrix);
    this.normal
      .set(...n)
      .applyMatrix3(this.normalMatrix)
      .normalize();
    this.positions.push(this.point.x, this.point.y, this.point.z);
    this.normals.push(this.normal.x, this.normal.y, this.normal.z);
    this.tints.push(color.r, color.g, color.b);
    this.kinds.push(kind);
  }

  triangle(a: P, b: P, c: P, hex: string, kind: KindId = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: P = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const color = colorOf(hex);
    for (const p of [a, b, c]) this.vertex(p, n, color, kind);
  }
  quad(a: P, b: P, c: P, d: P, hex: string, kind: KindId = 0) {
    this.triangle(a, b, c, hex, kind);
    this.triangle(a, c, d, hex, kind);
  }

  /** A box standing on `y`, `w` along x and `d` along z. */
  box(
    [x, y, z]: P,
    [w, h, d]: P,
    hex: string,
    kind: KindId = 0,
    turn = 0,
    top = hex,
  ) {
    this.at(x, y, z, turn, () => {
      const [a, b] = [w / 2, d / 2];
      this.quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b], hex, kind);
      this.quad([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b], hex, kind);
      this.quad([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b], hex, kind);
      this.quad([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b], hex, kind);
      this.quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b], top, kind);
    });
  }

  /** A gabled roof over `w` × `d`, its ridge along x. */
  roof([x, y, z]: P, [w, h, d]: P, hex: string, turn = 0, gable = hex) {
    this.at(x, y, z, turn, () => {
      const [a, b] = [w / 2, d / 2];
      this.quad([-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0], hex);
      this.quad([a, 0, -b], [-a, 0, -b], [-a, h, 0], [a, h, 0], hex);
      this.triangle([a, 0, b], [a, 0, -b], [a, h, 0], gable);
      this.triangle([-a, 0, -b], [-a, 0, b], [-a, h, 0], gable);
      this.quad([-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], gable);
    });
  }

  /** A cone, a cylinder or anything between; `sides` stripes when given. */
  cone(
    [x, y, z]: P,
    low: number,
    high: number,
    h: number,
    segments: number,
    hex: string | readonly string[],
    kind: KindId = 0,
    options: { cap?: string; flat?: boolean; from?: number; to?: number } = {},
  ) {
    const { cap, flat = false, from = 0, to = Math.PI * 2 } = options;
    const list = typeof hex === 'string' ? [hex] : hex;
    const slope = (low - high) / h;
    const around = (i: number) => {
      const angle = from + ((to - from) * i) / segments;
      return [Math.cos(angle), Math.sin(angle)];
    };
    for (let i = 0; i < segments; i++) {
      const color = colorOf(list[i % list.length]);
      const [c0, s0] = around(i + 1);
      const [c1, s1] = around(i);
      const middle = around(i + 0.5);
      const n0: P = flat ? [middle[0], slope, middle[1]] : [c0, slope, s0];
      const n1: P = flat ? [middle[0], slope, middle[1]] : [c1, slope, s1];
      const a: P = [x + c0 * low, y, z + s0 * low];
      const b: P = [x + c1 * low, y, z + s1 * low];
      const c: P = [x + c1 * high, y + h, z + s1 * high];
      const d: P = [x + c0 * high, y + h, z + s0 * high];
      this.vertex(a, n0, color, kind);
      this.vertex(b, n1, color, kind);
      this.vertex(c, n1, color, kind);
      if (high > 0) {
        this.vertex(a, n0, color, kind);
        this.vertex(c, n1, color, kind);
        this.vertex(d, n0, color, kind);
        const top = colorOf(cap ?? list[0]);
        const up: P = [0, 1, 0];
        this.vertex([x, y + h, z], up, top, kind);
        this.vertex(d, up, top, kind);
        this.vertex(c, up, top, kind);
      }
    }
  }

  /** A post or a rail between two points. */
  beam(from: P, to: P, r: number, hex: string, kind: KindId = 0) {
    const direction = new Vector3(
      to[0] - from[0],
      to[1] - from[1],
      to[2] - from[2],
    );
    const length = direction.length();
    direction.normalize();
    const side = new Vector3(0, 1, 0);
    if (Math.abs(direction.y) > 0.9) side.set(1, 0, 0);
    side.cross(direction).normalize().multiplyScalar(r);
    const other = direction.clone().cross(side);
    const corner = (i: number, end: number): P => {
      const s = i === 0 || i === 3 ? 1 : -1;
      const o = i < 2 ? 1 : -1;
      return [
        from[0] + direction.x * length * end + side.x * s + other.x * o,
        from[1] + direction.y * length * end + side.y * s + other.y * o,
        from[2] + direction.z * length * end + side.z * s + other.z * o,
      ];
    };
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(
        corner(i, 0),
        corner(j, 0),
        corner(j, 1),
        corner(i, 1),
        hex,
        kind,
      );
    }
  }

  ball(
    [x, y, z]: P,
    r: number,
    hex: string,
    kind: KindId = 0,
    {
      detail = 0,
      tall = 1,
      wide = 1,
    }: { detail?: 0 | 1; tall?: number; wide?: number } = {},
  ) {
    const shape = balls[detail];
    const color = colorOf(hex);
    for (let i = 0; i < shape.length; i += 3) {
      const [a, b, c] = [shape[i], shape[i + 1], shape[i + 2]];
      this.vertex(
        [x + a * r * wide, y + b * r * tall, z + c * r],
        [a / wide, b / tall, c],
        color,
        kind,
      );
    }
  }

  build() {
    const geometry = new BufferGeometry();
    const attribute = (values: number[], size: number) =>
      new BufferAttribute(new Float32Array(values), size);
    geometry.setAttribute('position', attribute(this.positions, 3));
    geometry.setAttribute('normal', attribute(this.normals, 3));
    geometry.setAttribute('tint', attribute(this.tints, 3));
    geometry.setAttribute('kind', attribute(this.kinds, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}
