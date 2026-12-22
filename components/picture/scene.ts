/**
 * Moves the painting: the river, the trees, the clouds and their shadows, the
 * hour and the season (shaders.ts), and the few things that travel over it.
 * It knows nothing of the page; engine.ts tells it what to show.
 */
import { sunPosition, type SeasonId } from '@/lib/model/sun';
import {
  PLANE,
  PLANE_HEIGHT,
  PLANE_WIDTH,
  type View,
} from '@/lib/picture/camera';
import { riverCourse, type Point } from '@/lib/picture/places';
import { PAINTING } from '@/lib/picture/still';
import {
  moverFragment,
  moverVertex,
  paintingFragment,
  paintingVertex,
} from './shaders';

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

/** A place on a path, by its length from the beginning. */
class Path {
  private readonly until: number[] = [0];
  constructor(private readonly points: readonly Point[]) {
    for (let i = 1; i < points.length; i++)
      this.until.push(
        this.until[i - 1] +
          Math.hypot(
            points[i].x - points[i - 1].x,
            points[i].y - points[i - 1].y,
          ),
      );
  }
  get length() {
    return this.until.at(-1)!;
  }
  at(distance: number): Point {
    const d = clamp(distance, 0, this.length - 1e-6);
    let i = 1;
    while (this.until[i] < d) i++;
    const [a, b] = [this.points[i - 1], this.points[i]];
    const t = (d - this.until[i - 1]) / (this.until[i] - this.until[i - 1]);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
}
const river = new Path(riverCourse);

/** Things far away are painted smaller. */
const depth = (y: number) => 0.42 + 0.58 * clamp((y - 1) / 7.5);

/** Boats: which of the two, where on the river they start, which way they go
 * and how fast. They keep to the right and slip under the bridges. */
const boats = [
  { which: 0, start: 0.12, way: 1, speed: 0.052 },
  { which: 1, start: 0.4, way: -1, speed: 0.044 },
  { which: 0, start: 0.62, way: 1, speed: 0.04 },
  { which: 1, start: 0.88, way: -1, speed: 0.05 },
] as const;
/** Flocks fly wide slow loops: the middle, the reach, the time of a loop. */
const flocks = [
  { x: 6.2, y: 1.7, rx: 5.6, ry: 1.3, time: 96, from: 0.2, birds: 6 },
  { x: 11.4, y: 4.2, rx: 4.2, ry: 2.3, time: 118, from: 0.65, birds: 5 },
  { x: 4.6, y: 6.6, rx: 3.6, ry: 1.7, time: 104, from: 0.05, birds: 4 },
] as const;
const chimneys: readonly Point[] = [
  { x: 5.38, y: 3.95 },
  { x: 11.62, y: 4.32 },
  { x: 14.93, y: 4.6 },
  { x: 11.45, y: 7.42 },
  { x: 2.6, y: 4.86 },
  { x: 15.2, y: 7.5 },
];

async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export class PictureScene {
  time = 0;
  private readonly gl: WebGL2RenderingContext;
  private readonly painting: WebGLProgram;
  private readonly mover: WebGLProgram;
  private readonly spots = new Map<
    WebGLProgram,
    Record<string, WebGLUniformLocation | null>
  >();
  private size = { width: 1, height: 1, ratio: 1 };
  private large: 'no' | 'coming' | 'here' = 'no';
  private closed = false;
  private night = 0;
  private tint = [1, 1, 1];
  private season = [0, 1, 0, 0];
  private wantedNight = 0;
  private wantedTint = [1, 1, 1];
  private wantedSeason = [0, 1, 0, 0];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Called when a sharper painting has arrived. */
    private readonly onSharper: () => void = () => {},
  ) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.painting = this.program(paintingVertex, paintingFragment);
    this.mover = this.program(moverVertex, moverFragment);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    // both programs have their one attribute at 0
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private program(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'corner');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? 'program');
    this.spots.set(program, {});
    return program;
  }
  private spot(program: WebGLProgram, name: string) {
    const known = this.spots.get(program)!;
    return (known[name] ??= this.gl.getUniformLocation(program, name));
  }
  private texture(unit: number, image: HTMLImageElement, clear = false) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, clear);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }

  async load() {
    const [painting, guide, course, boat] = await Promise.all([
      picture(`${PAINTING.small.name}.avif`).catch(() =>
        picture(`${PAINTING.small.name}.webp`),
      ),
      picture('/picture/guide.webp'),
      picture('/picture/course.webp'),
      picture('/picture/boats.webp'),
    ]);
    if (this.closed) return;
    this.texture(0, painting);
    this.texture(1, guide);
    this.texture(2, course);
    this.texture(3, boat, true);
  }
  /** The large painting comes once the small one would look soft. */
  private async sharpen() {
    this.large = 'coming';
    try {
      const { name, width } = PAINTING.large;
      if (this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) < width) return;
      const image = await picture(`${name}.avif`).catch(() =>
        picture(`${name}.webp`),
      );
      if (this.closed) return;
      this.texture(0, image);
      this.large = 'here';
      this.onSharper();
    } catch {
      /* The small painting stays; without a signal it is all there is. */
    }
  }

  resize(width: number, height: number, ratio: number) {
    this.size = { width, height, ratio };
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  setLight(moment: Date, season: SeasonId, at: boolean) {
    const { altitude } = sunPosition(moment);
    this.wantedNight = clamp((-altitude + 1) / 7);
    // a warm hour when the sun is low, before the blue one
    const low = clamp(1 - Math.abs(altitude - 3) / 9) * (altitude > -4 ? 1 : 0);
    this.wantedTint = [1 + 0.08 * low, 1 - 0.13 * low, 1 - 0.32 * low];
    this.wantedSeason = ['spring', 'summer', 'autumn', 'winter'].map((id) =>
      id === season ? 1 : 0,
    );
    if (at) this.step(100);
  }
  /** Moves the light towards the wanted one; false when it is there. */
  step(seconds: number) {
    const k = 1 - Math.exp(-seconds * 3.2);
    const near = (from: number, to: number) =>
      Math.abs(to - from) < 0.004 ? to : from + (to - from) * k;
    const before = [this.night, ...this.tint, ...this.season].join();
    this.night = near(this.night, this.wantedNight);
    this.tint = this.tint.map((v, i) => near(v, this.wantedTint[i]));
    this.season = this.season.map((v, i) => near(v, this.wantedSeason[i]));
    return [this.night, ...this.tint, ...this.season].join() !== before;
  }
  get isDark() {
    return this.wantedNight > 0.5;
  }

  private prepare(program: WebGLProgram, view: View) {
    const { gl } = this;
    const at = (name: string) => this.spot(program, name);
    gl.useProgram(program);
    gl.uniform2f(at('centre'), view.x, view.y);
    gl.uniform2f(
      at('half_'),
      this.size.width / 2 / view.s,
      this.size.height / 2 / view.s,
    );
    gl.uniform4f(at('plane'), PLANE.left, PLANE.top, PLANE_WIDTH, PLANE_HEIGHT);
    gl.uniform1f(at('time'), this.time);
    gl.uniform1f(at('night'), this.night);
    gl.uniform3fv(at('tint'), this.tint);
    gl.uniform4fv(at('season'), this.season);
    return at;
  }

  draw(view: View) {
    const { gl } = this;
    if (this.large === 'no' && (view.s * this.size.ratio) / 100 > 1.15)
      void this.sharpen();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    let at = this.prepare(this.painting, view);
    gl.uniform1i(at('painting'), 0);
    gl.uniform1i(at('guide'), 1);
    gl.uniform1i(at('course'), 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    at = this.prepare(this.mover, view);
    gl.uniform1i(at('guide'), 1);
    gl.uniform1i(at('boats'), 3);
    const card = (
      kind: number,
      place: Point,
      size: Point,
      angle: number,
      which: number,
      beat: number,
      alpha: number,
    ) => {
      gl.uniform1i(at('kind'), kind);
      gl.uniform2f(at('place'), place.x, place.y);
      gl.uniform2f(at('size'), size.x, size.y);
      gl.uniform1f(at('angle'), angle);
      gl.uniform1f(at('which'), which);
      gl.uniform1f(at('beat'), beat);
      gl.uniform1f(at('alpha'), alpha);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    this.sail(card);
    chimneys.forEach((place, i) => {
      const k = depth(place.y);
      const size = { x: 0.24 * k, y: 0.42 * k };
      card(2, { x: place.x, y: place.y - size.y }, size, 0, i * 0.17, 0, 0.42);
    });
    this.fly(card);
  }
  private sail(card: Card) {
    for (const { which, start, way, speed } of boats) {
      const part = (start + (this.time * speed) / river.length) % 1;
      const along = (way > 0 ? part : 1 - part) * river.length;
      const [here, next] = [river.at(along), river.at(along + 0.25)];
      const back = river.at(along - 0.25);
      const [dx, dy] = [(next.x - back.x) * way, (next.y - back.y) * way];
      const long = Math.hypot(dx, dy) || 1;
      const k = depth(here.y);
      // the card is taller than the boat: its wake follows behind
      const size = { x: 0.24 * k, y: 0.56 * k };
      const place = {
        x: here.x - (dy / long) * 0.15 * k - (dx / long) * size.y * 0.55,
        y: here.y + (dx / long) * 0.15 * k - (dy / long) * size.y * 0.55,
      };
      const shown = clamp(part * 25) * clamp((1 - part) * 25);
      card(0, place, size, Math.atan2(dx, -dy), which, 0, shown);
    }
  }
  private fly(card: Card) {
    for (const { x, y, rx, ry, time, from, birds } of flocks) {
      const at = (moment: number): Point => {
        const turn = (moment / time + from) * Math.PI * 2;
        return {
          x: x + Math.cos(turn) * rx,
          y: y + Math.sin(turn) * ry + Math.sin(turn * 2) * ry * 0.3,
        };
      };
      for (let i = 0; i < birds; i++) {
        // a loose wedge; every bird has its own rhythm
        const row = Math.ceil(i / 2) * 0.62;
        const here = at(this.time - row);
        const k = depth(here.y);
        const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12 * k;
        const own = this.time * (5.2 + (i % 3) * 0.5) + i * 1.9;
        const rests = Math.sin(this.time * 0.4 + i * 1.3 + from * 9) > 0.35;
        const beat = rests ? 0.22 : Math.sin(own);
        const size = 0.085 * k;
        card(
          1,
          {
            x: here.x + side * 0.4,
            y: here.y + side + 0.03 * Math.sin(own / 5),
          },
          { x: size, y: size },
          Math.sin(own / 7) * 0.2,
          0,
          beat,
          0.85,
        );
      }
    }
  }

  dispose() {
    this.closed = true;
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
type Card = (
  kind: number,
  place: Point,
  size: Point,
  angle: number,
  which: number,
  beat: number,
  alpha: number,
) => void;
