/**
 * Draws the picture map: real Prague generalised by scripts/picture-map, with
 * drawn houses, trees and gardens standing on it, and the few things that
 * move. It knows nothing of the page; engine.ts tells it what to show.
 */
import { gardenWidth, nudge, onPlane, type View } from '@/lib/picture/camera';
import {
  GARDEN_SHEET,
  gardenSprites,
  TOWN_SHEET,
  townSprites,
} from '@/lib/picture/sprites.generated';
import { MODEL_SIZE } from '@/lib/model/geo';
import {
  bridges,
  gardenGround,
  riverCourse,
} from '@/lib/model/places.generated';
import { landmarks } from '@/lib/picture/landmarks';
import { sunPosition, type SeasonId } from '@/lib/model/sun';
import {
  drawingFragment,
  drawingVertex,
  groundFragment,
  groundVertex,
} from './shaders';

type Sprite = keyof typeof townSprites;
/** What a drawing is, for the season and the night (shaders.ts). */
const TREE = 1;
const EVERGREEN = 2;
const FRUIT = 3;
const HOUSE = 4;
const GARDEN = 5;
const MOVER = 6;

/** The kinds in public/picture/town.zpm: drawing, height in km, what it is, sway. */
const KINDS: readonly [Sprite, number, number, number][] = [
  ['old-white', 0.3, HOUSE, 0],
  ['old-yellow', 0.3, HOUSE, 0],
  ['old-pink', 0.29, HOUSE, 0],
  ['old-row', 0.3, HOUSE, 0],
  ['villa', 0.21, HOUSE, 0],
  ['house', 0.2, HOUSE, 0],
  ['panel', 0.32, HOUSE, 0],
  ['tower', 0.42, HOUSE, 0],
  ['hall', 0.24, HOUSE, 0],
  ['leaf', 0.23, TREE, 0.035],
  ['poplar', 0.27, TREE, 0.05],
  ['spruce', 0.26, EVERGREEN, 0.025],
  ['fruit', 0.2, FRUIT, 0.035],
  ['grove', 0.26, TREE, 0.022],
  ['spruces', 0.29, EVERGREEN, 0.018],
];

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));
/** A landmark gives way where it would stand in front of a garden's drawing:
 * 1 when it is clear of them all, 0 when it covers one. */
function clear(
  mark: { x: number; y: number },
  width: number,
  height: number,
  size: number,
  s: number,
) {
  let covers = 0;
  for (const id of Object.keys(gardenSprites)) {
    const [x, , z] = gardenGround[id];
    const [at, by] = [onPlane({ x, z }), nudge(id, s)];
    const foot = (mark.y - at.y - by.y) * s - size * 0.2;
    const aside = Math.abs(mark.x - at.x - by.x) * s;
    if (foot < -size * 0.1) continue; // it stands behind
    covers = Math.max(
      covers,
      Math.min(
        clamp((size * 0.45 + width / 2 - aside) / width),
        clamp((height - foot) / height),
      ),
    );
  }
  return clamp((0.5 - covers) / 0.25);
}
const FLOATS = 16;
const MOST = 6000;

const riverPath = riverCourse.map(([x, z]) => onPlane({ x, z }));
/** A place on a path, by kilometres from its beginning. */
class Path {
  private readonly until: number[] = [0];
  constructor(private readonly points: readonly { x: number; y: number }[]) {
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
  at(distance: number) {
    const d = clamp(distance, 0, this.length - 1e-6);
    let i = 1;
    while (this.until[i] < d) i++;
    const [a, b] = [this.points[i - 1], this.points[i]];
    const t = (d - this.until[i - 1]) / (this.until[i] - this.until[i - 1]);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      east: b.x > a.x,
    };
  }
}

async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
async function unpack(address: string) {
  const response = await fetch(address);
  if (!response.ok || !response.body)
    throw new Error(`${address}: ${response.status}`);
  const bytes = new Uint8Array(
    await new Response(
      response.body.pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  );
  const [version, count] = new Uint32Array(bytes.buffer, 0, 2);
  if (version !== 2) throw new Error('town.zpm: another version');
  const wide = (from: number, size: number) =>
    Float32Array.from(
      { length: count },
      (_, i) =>
        ((bytes[from + i] | (bytes[from + count + i] << 8)) / 65535 - 0.5) *
        size,
    );
  const plane = (n: number) =>
    bytes.subarray(8 + n * count, 8 + (n + 1) * count);
  return {
    count,
    x: wide(8, MODEL_SIZE.x),
    z: wide(8 + 2 * count, MODEL_SIZE.z),
    kind: plane(4),
    size: plane(5),
    room: plane(6),
  };
}

type Thing = {
  sprite: Sprite;
  x: number;
  y: number;
  /** Height of the drawing in pixels. */
  height: number;
  flip?: boolean;
  lean?: number;
  sway?: number;
  /** Pixels above its place on the ground. */
  lift?: number;
  opacity?: number;
  is?: number;
};
type Standing = {
  y: number;
  put: (scene: PictureScene, s: number) => void;
};

export class PictureScene {
  private readonly gl: WebGL2RenderingContext;
  private readonly ground: WebGLProgram;
  private readonly drawing: WebGLProgram;
  private readonly spots = new Map<string, WebGLUniformLocation | null>();
  private readonly data = new Float32Array(MOST * FLOATS);
  private readonly instances: WebGLBuffer;
  private readonly array: WebGLVertexArrayObject;
  private readonly emptyArray: WebGLVertexArrayObject;
  private town: Awaited<ReturnType<typeof unpack>> | null = null;
  private delay = new Float32Array(0);
  /** For everything in the town: the garden it stands nearest to. */
  private beside = new Uint8Array(0);
  private filled = 0;
  private width = 1;
  private height = 1;
  private ratio = 1;
  private readonly river = new Path(riverPath);
  private readonly textures: WebGLTexture[] = [];

  /** Seconds of movement so far; stands still while motion is paused. */
  time = 0;
  /** From an empty meadow (0) to the whole town (1). */
  grown = 1;
  night = 0;
  private tint: readonly number[] = [1, 1, 1];
  private season = [0, 1, 0, 0];
  private wantedNight = 0;
  private wantedTint: readonly number[] = [1, 1, 1];
  private wantedSeason = [0, 1, 0, 0];
  open: ReadonlySet<string> = new Set();
  selected = '';
  shownGardens: ReadonlySet<string> | null = null;
  walk: readonly { x: number; y: number }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
    });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.ground = this.program(groundVertex, groundFragment(13));
    this.drawing = this.program(drawingVertex, drawingFragment);
    this.instances = gl.createBuffer();
    this.array = gl.createVertexArray();
    this.emptyArray = gl.createVertexArray();
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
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
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? 'program');
    return program;
  }
  private spot(program: WebGLProgram, name: string) {
    const key = `${program === this.ground ? 'g' : 'd'}.${name}`;
    if (!this.spots.has(key))
      this.spots.set(key, this.gl.getUniformLocation(program, name));
    return this.spots.get(key)!;
  }

  async load() {
    const [ground, town, lamps, yard, places] = await Promise.all([
      picture('/picture/ground.webp'),
      picture('/picture/town.webp'),
      picture('/picture/town-lit.webp'),
      picture('/picture/gardens.webp'),
      unpack('/picture/town.zpm'),
    ]);
    const { gl } = this;
    const texture = (
      unit: number,
      image: HTMLImageElement,
      grey: boolean,
      small: boolean,
    ) => {
      const made = gl.createTexture();
      this.textures.push(made);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !grey);
      if (grey)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
      else
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          image,
        );
      if (small) gl.generateMipmap(gl.TEXTURE_2D);
      const set = (name: number, value: number) =>
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      set(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      set(gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (small) set(gl.TEXTURE_MAX_LEVEL, 4);
    };
    texture(0, ground, true, false);
    texture(1, town, false, true);
    texture(2, yard, false, true);
    texture(3, lamps, true, true);
    this.town = places;
    // the town grows from the river outwards
    this.delay = Float32Array.from({ length: places.count }, (_, i) =>
      this.wait(places.x[i], onPlane({ x: 0, z: places.z[i] }).y),
    );
    this.beside = Uint8Array.from({ length: places.count }, (_, i) => {
      const y = onPlane({ x: 0, z: places.z[i] }).y;
      const far = this.yards.map((yard) => {
        const by = nudge(yard.id, 60);
        return Math.hypot(yard.x + by.x - places.x[i], yard.y + by.y - y);
      });
      return far.indexOf(Math.min(...far));
    });
  }
  private readonly yards = Object.entries(gardenGround).map(
    ([id, [x, , z]]) => ({
      id,
      ...onPlane({ x, z }),
    }),
  );
  private wait(x: number, y: number) {
    let least = Infinity;
    for (const point of riverPath)
      least = Math.min(least, Math.hypot(point.x - x, point.y - y));
    return clamp(least / 10);
  }
  /** How far something at `wait` has grown, a little over 1 when done. */
  private growth(wait: number) {
    return clamp((this.grown * 1.5 - wait) / 0.42);
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    const { canvas } = this.gl;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  setLight(moment: Date, season: SeasonId, at: boolean) {
    const { altitude } = sunPosition(moment);
    this.wantedNight = clamp((-altitude + 1) / 7);
    // a warm hour when the sun is low, before the blue one
    const low = clamp(1 - Math.abs(altitude - 3) / 9) * (altitude > -4 ? 1 : 0);
    this.wantedTint = [1 + 0.02 * low, 1 - 0.1 * low, 1 - 0.24 * low];
    this.wantedSeason = ['spring', 'summer', 'autumn', 'winter'].map((id) =>
      id === season ? 1 : 0,
    );
    if (at) this.step(100);
  }
  /** Moves the light on; true while it still changes. */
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

  /** Puts one drawing on the sheet that goes to the graphics card. */
  private put(
    box: readonly number[],
    sheet: number,
    x: number,
    y: number,
    height: number,
    is: number,
    sway: number,
    phase: number,
    growth: number,
    flip = false,
    lean = 0,
    opacity = 1,
  ) {
    if (this.filled >= MOST || growth <= 0) return;
    const { data } = this;
    let at = this.filled++ * FLOATS;
    data[at++] = x;
    data[at++] = y;
    data[at++] = (height * box[2]) / box[3];
    data[at++] = height;
    data[at++] = box[0];
    data[at++] = box[1];
    data[at++] = box[2];
    data[at++] = box[3];
    data[at++] = is;
    data[at++] = sway;
    data[at++] = phase;
    data[at++] = growth;
    data[at++] = sheet;
    data[at++] = flip ? 1 : 0;
    data[at++] = lean;
    data[at] = opacity;
  }
  private thing(t: Thing, s: number, growth = 1) {
    this.put(
      townSprites[t.sprite],
      0,
      t.x,
      t.y - (t.lift ?? 0) / s,
      t.height,
      t.is ?? MOVER,
      t.sway ?? 0,
      t.x * 3.1,
      growth,
      t.flip,
      t.lean,
      t.opacity,
    );
  }

  /** Everything that moves or stands out, by the place of its foot. */
  private standing(s: number): Standing[] {
    const list: Standing[] = [];
    const { time } = this;
    const add = (t: Thing, wait = 0) =>
      list.push({
        y: t.y,
        put: (scene) => scene.thing(t, s, scene.growth(wait)),
      });

    const size = gardenWidth(s);
    for (const mark of landmarks) {
      const height = mark.height * 0.92 * (s ** 3 + 46 ** 3) ** (1 / 3);
      const [, , w, h] = townSprites[mark.id];
      const room =
        clamp((mark.room * s - 30) / 14) *
        clear(mark, (height * w) / h, height, size, s);
      if (room <= 0) continue;
      list.push({
        y: mark.y,
        put: (scene) =>
          scene.put(
            townSprites[mark.id],
            0,
            mark.x,
            mark.y,
            height,
            HOUSE,
            0,
            mark.x,
            Math.min(room, scene.growth(0.25)),
          ),
      });
    }

    for (const [id, box] of Object.entries(gardenSprites)) {
      const [x, , z] = gardenGround[id];
      const by = nudge(id, s);
      const at = onPlane({ x, z });
      const height =
        ((size * box[3]) / box[2]) * (id === this.selected ? 1.08 : 1);
      const shown = !this.shownGardens || this.shownGardens.has(id);
      const y = at.y + by.y + (size * 0.2) / s;
      list.push({
        y: y - (size * 0.1) / s,
        put: (scene) => {
          const grown = scene.growth(0.5 + 0.03 * ((x * 7) % 5));
          scene.put(
            box,
            1,
            at.x + by.x,
            y,
            height,
            GARDEN,
            0,
            x,
            grown,
            false,
            0,
            shown ? 1 : 0.25,
          );
          if (scene.open.has(id) && shown)
            scene.thing(
              {
                sprite: 'flag',
                x: at.x + by.x + (size * 0.4) / s,
                y: y - (size * 0.52) / s,
                height: size * 0.34,
                sway: 0.03,
                is: GARDEN,
              },
              s,
              scene.growth(0.9),
            );
        },
      });
    }

    // boats: there and back along the middle of the river
    const deck = (0.34 * s + 13) * 0.9;
    const boat = (
      sprite: Sprite,
      from: number,
      to: number,
      speed: number,
      start: number,
      scale: number,
    ) => {
      const way = to - from;
      const turn = (((time * speed + start) % 2) + 2) % 2;
      const back = turn > 1;
      const at = this.river.at(
        (from + way * (back ? 2 - turn : turn)) * this.river.length,
      );
      const west = back ? at.east : !at.east;
      // drawn heading left
      add({
        sprite,
        x: at.x,
        y: at.y + 0.06,
        height: deck * scale,
        flip: !west,
        lift: Math.sin(time * 1.6 + start * 9) * 0.6,
        lean: Math.sin(time * 1.1 + start * 5) * 0.02,
      });
    };
    boat('steamer', 0.06, 0.4, 0.012, 0.86, 1.25);
    if (s > 34) {
      boat('pedal-boat', 0.4, 0.46, 0.02, 0.3, 0.85);
      boat('rowing-boat', 0.27, 0.33, 0.022, 1.2, 0.72);
      boat('swan', 0.43, 0.45, 0.012, 0.6, 0.45);
      boat('steamer', 0.55, 0.86, 0.011, 0.3, 1.1);
      boat('swan', 0.2, 0.22, 0.014, 0.1, 0.45);
    }
    // trams cross the bridges
    if (s > 46)
      for (const [i, line] of trams.entries()) {
        const turn = (((time * 0.045 + i * 0.7) % 2) + 2) % 2;
        const back = turn > 1;
        const at = line.at((back ? 2 - turn : turn) * line.length);
        add({
          sprite: 'tram',
          x: at.x,
          y: at.y + 0.02,
          height: deck * 0.82,
          flip: back ? !at.east : at.east,
          opacity: clamp(Math.min(turn % 1, 1 - (turn % 1)) * 14),
        });
      }
    // the walk through the gardens to visit: ink dots
    return list.sort((a, b) => a.y - b.y);
  }

  /** What flies, above everything. */
  private flying(s: number) {
    const { time } = this;
    const { x, y } = this.view;
    const [w, h] = [this.width / s, this.height / s];
    // a balloon crosses the whole land and comes back from the west
    const drift = ((time * 0.045 + 9.5) % 30) - 15;
    this.thing(
      {
        sprite: 'balloon',
        x: drift,
        y: 2.4 + Math.sin(drift * 0.5) * 1.1,
        height: 30 + 0.6 * s,
        lift: 26 + 0.4 * s + Math.sin(time * 0.5) * 5,
        lean: Math.sin(time * 0.6) * 0.03,
      },
      s,
      this.growth(0.9),
    );
    // a flock over whatever is on the stage, now and then
    const pass = (time * 0.06) % 1.7;
    if (pass < 1.15)
      for (let i = 0; i < 5; i++) {
        const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        const beat = Math.sin(time * 5.2 + i * 1.3);
        this.thing(
          {
            sprite: beat > 0 ? 'bird-up' : 'bird-down',
            x: x + w * (0.6 - pass * 1.15) + (Math.abs(row) * 26) / s,
            y: y - h * 0.16 + (row * 17) / s - (Math.sin(pass * 5) * 24) / s,
            height: 13 + Math.min(13, s * 0.1),
            lift: beat * 2.5,
          },
          s,
          this.growth(1),
        );
      }
    // near a garden: butterflies, and bees where the sources speak of beehives
    if (s > 95)
      for (const [id, [gx, , gz]] of Object.entries(gardenGround)) {
        const at = onPlane({ x: gx, z: gz });
        if (Math.abs(at.x - x) > w || Math.abs(at.y - y) > h) continue;
        const bees = id === 'velky-haj';
        const reach = gardenWidth(s) / s;
        for (let i = 0; i < 3; i++) {
          const t = time * (bees ? 1.1 : 0.55) + i * 2.1 + gx;
          const right = Math.cos(t * 0.9 + i) > 0;
          this.thing(
            {
              sprite: bees ? 'bee' : 'butterfly',
              x: at.x + Math.sin(t * 0.9 + i) * reach * 0.55,
              y: at.y - reach * (0.45 + 0.3 * Math.sin(t * 1.3 + i * 2)),
              height:
                (bees ? 11 : 13) *
                (1 + s / 400) *
                (bees ? 1 : 0.75 + 0.25 * Math.abs(Math.sin(time * 9 + i))),
              flip: right,
              lean: Math.sin(t * 3) * 0.08,
            },
            s,
            clamp((s - 95) / 30),
          );
        }
      }
  }

  private view: View = { x: 0, y: 0, s: 1 };
  draw(view: View) {
    const { gl, town } = this;
    if (!town) return;
    this.view = view;
    const { s } = view;
    this.filled = 0;
    // seen from afar the drawings are fewer and larger
    const [w, h] = [this.width / 2 / s, this.height / 2 / s];
    const slack = 60 / s;
    const standing = this.standing(s);
    let next = 0;
    // houses and trees keep out of the drawings of the gardens
    const reach = (gardenWidth(s) / s) * 0.56;
    const yards = this.yards.map(({ id, x, y }) => {
      const by = nudge(id, s);
      return { x: x + by.x, y: y + by.y - reach * 0.42 };
    });
    for (let i = 0; i < town.count; i++) {
      const y = town.z[i] * 0.92;
      while (next < standing.length && standing[next].y < y)
        standing[next++].put(this, s);
      const x = town.x[i];
      if (y < view.y - h - slack || y > view.y + h + slack * 2) continue;
      if (x < view.x - w - slack || x > view.x + w + slack) continue;
      const yard = yards[this.beside[i]];
      const [across, along] = [(x - yard.x) / reach, (y - yard.y) / reach];
      if (across * across + along * along * 0.9 < 1.05) continue;
      const [sprite, km, is, sway] = KINDS[town.kind[i]];
      const least = is === HOUSE ? 19 : 17;
      const height = ((km * s) ** 3 + (least * km * 3.8) ** 3) ** (1 / 3);
      const room = clamp(
        ((town.room[i] / 250) * s) / height / 0.2 - (is === HOUSE ? 4.7 : 5.2),
      );
      if (room <= 0) continue;
      this.put(
        townSprites[sprite],
        0,
        x,
        y,
        (height * town.size[i]) / 100,
        is,
        sway,
        i * 0.618,
        Math.min(room, this.growth(this.delay[i])),
        i % 3 === 0 && is !== HOUSE,
      );
    }
    while (next < standing.length) standing[next++].put(this, s);
    this.flying(s);

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    const common = (program: WebGLProgram) => {
      gl.useProgram(program);
      gl.uniform3f(this.spot(program, 'view'), view.x, view.y, s);
      gl.uniform2f(this.spot(program, 'stage'), this.width, this.height);
      gl.uniform1f(this.spot(program, 'time'), this.time);
      gl.uniform1f(this.spot(program, 'night'), this.night);
      gl.uniform3fv(this.spot(program, 'tint'), this.tint as number[]);
      gl.uniform4fv(this.spot(program, 'season'), this.season);
    };
    common(this.ground);
    gl.disable(gl.BLEND);
    gl.uniform1i(this.spot(this.ground, 'shapes'), 0);
    gl.uniform1f(this.spot(this.ground, 'ratio'), this.ratio);
    gl.uniform1f(this.spot(this.ground, 'grow'), clamp(this.grown * 2));
    const glow = gardenWidth(s) / s;
    gl.uniform3fv(
      this.spot(this.ground, 'gardens'),
      Object.entries(gardenGround).flatMap(([id, [x, , z]]) => {
        const at = onPlane({ x, z });
        const by = nudge(id, s);
        return [at.x + by.x, at.y + by.y - glow * 0.15, glow * 0.85];
      }),
    );
    gl.bindVertexArray(this.emptyArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    common(this.drawing);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(this.spot(this.drawing, 'town'), 1);
    gl.uniform1i(this.spot(this.drawing, 'yard'), 2);
    gl.uniform1i(this.spot(this.drawing, 'lamps'), 3);
    gl.uniform4f(
      this.spot(this.drawing, 'sheets'),
      TOWN_SHEET.width,
      TOWN_SHEET.height,
      GARDEN_SHEET.width,
      GARDEN_SHEET.height,
    );
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      0,
      this.data.subarray(0, this.filled * FLOATS),
    );
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.filled);
    gl.bindVertexArray(null);
  }

  /** Whether the page's words over the map should turn light. */
  get isDark() {
    return this.wantedNight > 0.5;
  }

  dispose() {
    const { gl } = this;
    this.textures.forEach((texture) => gl.deleteTexture(texture));
    gl.deleteBuffer(this.instances);
    gl.deleteProgram(this.ground);
    gl.deleteProgram(this.drawing);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** Trams go over three bridges and a little further on both sides. */
const trams = ['Jiráskův most', 'Libeňský most', 'Palackého most']
  .map((name) => bridges.find((bridge) => bridge.name === name))
  .filter((bridge) => bridge !== undefined)
  .map(({ points }) => {
    const ends = [points[0], points.at(-1)!].map(([x, z]) => onPlane({ x, z }));
    const [a, b] = ends;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    return new Path([
      { x: a.x - dx * 0.8, y: a.y - dy * 0.8 },
      a,
      b,
      { x: b.x + dx * 0.8, y: b.y + dy * 0.8 },
    ]);
  });
