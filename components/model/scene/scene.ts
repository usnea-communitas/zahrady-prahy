/**
 * The live 3D model: Prague's ground, river, woods and houses, and the
 * gardens' miniatures. It draws only when something changes, or gently thirty
 * times a second while the river moves.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DepthTexture,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Sphere,
  Texture,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  DoubleSide,
  FrontSide,
  RGBAFormat,
  DataTexture,
  type IUniform,
} from 'three';

import {
  cameraAxes,
  FOCAL,
  MINIATURE_RADIUS,
  screenUnit,
  type CameraState,
} from '@/lib/model/camera';
import { MODEL_SIZE, modelHeight } from '@/lib/model/geo';
import type { SeasonId } from '@/lib/model/sun';
import { gardenGround, riverCourse } from '@/lib/model/places.generated';
import {
  kilometres,
  loadBase,
  loadDetail,
  loadPicture,
  type Houses,
  type Terrain,
} from './data';
import { balls20, seeded } from './shapes';
import { lightAt, type LightState } from './light';
import { buildBoat, buildLandmarks } from './landmarks';
import { buildMiniature, miniatureIds, PLOT } from './miniatures';
import * as shader from './shaders';

export type Quality = 'full' | 'light';
const HOUSE_GROWTH = 1.9;
const BOTTOM = -0.95;

/** Lets the browser breathe between the heavier steps of the preparation. */
const pause = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

export class ModelScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera();
  private width = 1;
  private height = 1;
  private ratio = 1;
  private uniforms: Record<string, IUniform>;
  private shadowTarget: WebGLRenderTarget;
  private shadowCamera = new OrthographicCamera();
  private shadowKey = '';
  private depthMaterials = new Map<ShaderMaterial, ShaderMaterial>();
  private light: LightState | null = null;
  private lightTo: LightState | null = null;
  private boats: { mesh: Mesh; at: number; way: number; speed: number }[] = [];
  private river: { x: number; z: number; from: number }[] = [];
  private riverLength = 0;
  private terrain!: Terrain;
  private abort = new AbortController();
  private closed = false;
  private view: CameraState | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly quality: Quality,
    /** Also on a computer that would draw it without a graphics card. */
    always = true,
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
      failIfMajorPerformanceCaveat: !always,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = true;
    const size = quality === 'full' ? 4096 : 2048;
    const depth = new DepthTexture(size, size, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.shadowTarget = new WebGLRenderTarget(size, size, {
      depthTexture: depth,
      generateMipmaps: false,
    });
    this.uniforms = {
      uSun: { value: new Vector3(0, 1, 0) },
      uSunColor: { value: new Color() },
      uSky: { value: new Color() },
      uGround: { value: new Color() },
      uHaze: { value: new Color() },
      uNight: { value: 0 },
      uSeason: { value: new Vector4(0, 1, 0, 0) },
      uTime: { value: 0 },
      uHazeFrom: { value: 30 },
      uHazeTo: { value: 60 },
      uLod: { value: new Vector4(0, 0, 0, 0) },
      uTreeShare: { value: 1 },
      uTreeSize: { value: 1 },
      uShadow: { value: depth },
      uShadowMatrix: { value: new Matrix4() },
      uShadowTexel: { value: 1 / size },
      uShadowBias: { value: 0.0008 },
      uSize: { value: new Vector2(MODEL_SIZE.x, MODEL_SIZE.z) },
    };
  }

  /** Loads and builds everything the first picture needs. */
  async load() {
    const { signal } = this.abort;
    const [base, water, land, roads, built] = await Promise.all([
      loadBase(signal),
      ...['water', 'land', 'roads', 'built'].map((name) =>
        loadPicture(`/model/${name}.webp`, signal),
      ),
    ]);
    if (this.closed) return;
    this.terrain = base.terrain;
    this.addTerrain({ water, land, roads, built });
    await pause();
    if (this.closed) return;
    await this.addHouses(base.houses);
    await pause();
    if (this.closed) return;
    this.addTrees(base.trees);
    await pause();
    if (this.closed) return;
    await this.addProps();
  }
  /** The smaller houses, for computers: they fill in the suburbs. */
  async loadDetail() {
    const houses = await loadDetail(this.abort.signal);
    if (this.closed) return;
    await this.addHouses(houses);
    this.shadowKey = '';
  }
  /** Compiles the shaders without holding up the page. */
  async warm() {
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  private material(
    vertexShader: string,
    fragmentShader: string,
    extra: Record<string, IUniform> = {},
    side: typeof FrontSide | typeof DoubleSide = FrontSide,
  ) {
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader,
      fragmentShader,
      uniforms: { ...this.uniforms, ...extra },
      side,
    });
    this.depthMaterials.set(
      material,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader,
        fragmentShader: shader.depthFragment,
        uniforms: this.uniforms,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1.5,
        polygonOffsetUnits: 2,
      }),
    );
    return material;
  }

  private addTerrain(pictures: Record<string, ImageBitmap>) {
    const { columns, rows, metres } = this.terrain;
    const texture = (name: string, mipmaps = true) => {
      const map = new Texture(pictures[name]);
      map.flipY = false;
      map.generateMipmaps = mipmaps;
      map.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter;
      map.magFilter = LinearFilter;
      map.anisotropy = 4;
      map.needsUpdate = true;
      return { value: map };
    };
    // slopes for the light, from every measured point
    const slopes = new Uint8Array(columns * rows * 4);
    const step = [
      (MODEL_SIZE.x / (columns - 1)) * 2,
      (MODEL_SIZE.z / (rows - 1)) * 2,
    ];
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const i = row * columns + column;
        const value = (c: number, r: number) =>
          modelHeight(
            metres[
              Math.min(rows - 1, Math.max(0, r)) * columns +
                Math.min(columns - 1, Math.max(0, c))
            ],
          );
        const nx = -(value(column + 1, row) - value(column - 1, row)) / step[0];
        const nz = -(value(column, row + 1) - value(column, row - 1)) / step[1];
        slopes[i * 4] = Math.max(0, Math.min(255, (nx * 0.275 + 0.5) * 255));
        slopes[i * 4 + 1] = Math.max(
          0,
          Math.min(255, (nz * 0.275 + 0.5) * 255),
        );
        slopes[i * 4 + 3] = 255;
      }
    const normals = new DataTexture(slopes, columns, rows, RGBAFormat);
    normals.minFilter = normals.magFilter = LinearFilter;
    normals.needsUpdate = true;

    const every = this.quality === 'full' ? 1 : 2;
    const across = Math.floor((columns - 1) / every) + 1;
    const down = Math.floor((rows - 1) / every) + 1;
    const positions = new Float32Array(across * down * 3);
    const heights = new Float32Array(across * down);
    for (let row = 0; row < down; row++)
      for (let column = 0; column < across; column++) {
        const i = row * across + column;
        const c = column === across - 1 ? columns - 1 : column * every;
        const r = row === down - 1 ? rows - 1 : row * every;
        const height = metres[r * columns + c];
        positions[i * 3] = (c / (columns - 1) - 0.5) * MODEL_SIZE.x;
        positions[i * 3 + 1] = modelHeight(height);
        positions[i * 3 + 2] = (r / (rows - 1) - 0.5) * MODEL_SIZE.z;
        heights[i] = height;
      }
    const index = new Uint32Array((across - 1) * (down - 1) * 6);
    let k = 0;
    for (let row = 0; row < down - 1; row++)
      for (let column = 0; column < across - 1; column++) {
        const i = row * across + column;
        index[k++] = i;
        index[k++] = i + across;
        index[k++] = i + 1;
        index[k++] = i + 1;
        index[k++] = i + across;
        index[k++] = i + across + 1;
      }
    const ground = new BufferGeometry();
    ground.setAttribute('position', new BufferAttribute(positions, 3));
    ground.setAttribute('metres', new BufferAttribute(heights, 1));
    ground.setIndex(new BufferAttribute(index, 1));
    this.add(
      ground,
      this.material(shader.terrainVertex, shader.terrainFragment, {
        uWater: texture('water'),
        uLand: texture('land', false),
        uRoads: texture('roads'),
        uBuilt: texture('built'),
        uNormals: { value: normals },
      }),
    );

    // the four cut sides, from the edge of the ground down
    const side: number[] = [];
    const depth: number[] = [];
    const wall = (a: number, b: number) => {
      const p = (i: number, top: boolean) => {
        const y = positions[i * 3 + 1];
        side.push(positions[i * 3], top ? y : BOTTOM, positions[i * 3 + 2]);
        depth.push(top ? 0 : y - BOTTOM);
      };
      p(a, true);
      p(a, false);
      p(b, true);
      p(b, true);
      p(a, false);
      p(b, false);
    };
    for (let c = 0; c < across - 1; c++) {
      wall((down - 1) * across + c, (down - 1) * across + c + 1);
      wall(c + 1, c);
    }
    for (let r = 0; r < down - 1; r++) {
      wall(r * across, (r + 1) * across);
      wall((r + 1) * across + across - 1, r * across + across - 1);
    }
    const sides = new BufferGeometry();
    sides.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(side), 3),
    );
    sides.setAttribute(
      'metres',
      new BufferAttribute(new Float32Array(depth), 1),
    );
    this.add(
      sides,
      this.material(shader.terrainVertex, shader.sideFragment, {}, DoubleSide),
    );

    // its shadow on the table
    const table = new PlaneGeometry(60, 50).rotateX(-Math.PI / 2);
    table.translate(0, BOTTOM - 0.01, 0);
    table.setAttribute('metres', new BufferAttribute(new Float32Array(4), 1));
    const shade = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: shader.terrainVertex,
      fragmentShader: shader.tableFragment,
      uniforms: this.uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    const mesh = this.add(table, shade);
    mesh.renderOrder = -1;
    mesh.userData.noShadow = true;
  }

  private add(geometry: BufferGeometry, material: ShaderMaterial) {
    const mesh = new Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** Places where a miniature stands instead of houses and trees. */
  private taken(x: number, z: number, margin = 0) {
    for (const id in gardenGround) {
      const [gx, , gz] = gardenGround[id];
      if (Math.hypot(x - gx, z - gz) < MINIATURE_RADIUS + margin) return true;
    }
    return false;
  }

  /** What is drawn in full only from close by: see `sparing`. */
  private trees: Mesh[] = [];
  private houses: { mesh: Mesh; sizes: Float32Array }[] = [];

  private houseShape?: BufferGeometry;
  private houseMaterial?: ShaderMaterial;
  private async addHouses(houses: Houses) {
    this.houseShape ??= houseShape();
    this.houseMaterial ??= this.material(
      shader.houseVertex,
      shader.houseFragment,
    );
    const each = 2000;
    const random = seeded(houses.count);
    const sizeOf = (i: number) =>
      (houses.length[i] + houses.width[i]) * 0.0008 +
      (houses.height[i] / 2000) * HOUSE_GROWTH;
    for (let start = 0; start < houses.count; start += each) {
      if (start && start % (each * 6) === 0) await pause();
      if (this.closed) return;
      const end = Math.min(houses.count, start + each);
      // the largest first, so that from afar the small ones can be left out
      const order = Array.from({ length: end - start }, (_, k) => start + k);
      order.sort((a, b) => sizeOf(b) - sizeOf(a));
      const place = new Float32Array((end - start) * 3);
      const dims = new Float32Array((end - start) * 4);
      const more = new Float32Array((end - start) * 4);
      let n = 0;
      for (const i of order) {
        const x = kilometres(houses.x[i], MODEL_SIZE.x);
        const z = kilometres(houses.z[i], MODEL_SIZE.z);
        const length = houses.length[i] * 0.0008;
        const width = houses.width[i] * 0.0008;
        // a large hall must not cut into the garden beside it
        if (this.taken(x, z, Math.min(0.13, Math.hypot(length, width) * 0.42)))
          continue;
        const flat = houses.turn[i] >> 7;
        const angle = ((houses.turn[i] & 127) / 128) * Math.PI;
        const height = (houses.height[i] / 2000) * HOUSE_GROWTH;
        const roof = flat ? 0.0012 : Math.min(width * 0.42, 0.013);
        const wall = flat ? height : Math.max(0.005, height - roof * 0.45);
        place.set([x, this.terrain.at(x, z), z], n * 3);
        dims.set([length, width, wall, roof], n * 4);
        more.set([Math.cos(angle), Math.sin(angle), random(), flat], n * 4);
        n++;
      }
      if (!n) continue;
      const mesh = this.addInstances(this.houseShape, this.houseMaterial, n, {
        place: [place, 3],
        dims: [dims, 4],
        more: [more, 4],
      });
      const sizes = new Float32Array(n);
      for (let i = 0; i < n; i++)
        sizes[i] = dims[i * 4] + dims[i * 4 + 1] + dims[i * 4 + 2];
      this.houses.push({ mesh, sizes });
    }
  }

  private addTrees(trees: { count: number; x: Uint16Array; z: Uint16Array }) {
    const { columns, rows, plants } = this.terrain;
    const material = this.material(shader.treeVertex, shader.treeFragment);
    const shape = balls20();
    const random = seeded(42);
    const tile = 64;
    const perCell = this.quality === 'full' ? 1.55 : 0.72;
    const single = this.quality === 'full' ? 1 : 0.6;
    const crowns = new Map<number, number[]>();
    const plant = (x: number, z: number, size: number) => {
      if (this.taken(x, z, 0.012)) return;
      const key =
        Math.floor(((x / MODEL_SIZE.x + 0.5) * columns) / tile) * 100 +
        Math.floor(((z / MODEL_SIZE.z + 0.5) * rows) / tile);
      let list = crowns.get(key);
      if (!list) crowns.set(key, (list = []));
      list.push(x, z, size, random());
    };
    for (let row = 1; row < rows - 1; row++)
      for (let column = 1; column < columns - 1; column++) {
        const value = plants[row * columns + column];
        const wood = (value & 15) / 15;
        const orchard = (value >> 4) / 15;
        let expected = wood * perCell + (1 - wood) * orchard * 0.5 * perCell;
        while (expected > random()) {
          expected -= 1;
          plant(
            ((column + random() - 0.5) / (columns - 1) - 0.5) * MODEL_SIZE.x,
            ((row + random() - 0.5) / (rows - 1) - 0.5) * MODEL_SIZE.z,
            wood > orchard
              ? (this.quality === 'full' ? 0.021 : 0.03) + random() * 0.011
              : 0.011 + random() * 0.005,
          );
        }
      }
    for (let i = 0; i < trees.count; i++)
      if (random() < single)
        plant(
          kilometres(trees.x[i], MODEL_SIZE.x),
          kilometres(trees.z[i], MODEL_SIZE.z),
          0.009 + random() * 0.006,
        );
    for (const list of crowns.values()) {
      const count = list.length / 4;
      const place = new Float32Array(count * 3);
      const more = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const [x, z, size, chance] = list.slice(i * 4, i * 4 + 4);
        place.set([x, this.terrain.at(x, z), z], i * 3);
        // the crowns lie in a random order, so any first part is even
        more.set([size, chance, i / count], i * 3);
      }
      const mesh = this.addInstances(shape, material, count, {
        place: [place, 3],
        more: [more, 3],
      });
      mesh.onBeforeRender = (_, __, ___, ____, used) => {
        this.uniforms.uTreeShare.value = mesh.userData.share;
        (used as ShaderMaterial).uniformsNeedUpdate = true;
      };
      this.trees.push(mesh);
    }
  }

  private addInstances(
    shape: BufferGeometry,
    material: ShaderMaterial,
    count: number,
    attributes: Record<string, [Float32Array, number]>,
  ) {
    const geometry = new InstancedBufferGeometry();
    geometry.index = shape.index;
    for (const name in shape.attributes)
      geometry.setAttribute(name, shape.getAttribute(name));
    for (const [name, [values, size]] of Object.entries(attributes))
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(values.subarray(0, count * size), size),
      );
    geometry.instanceCount = count;
    const place = attributes.place[0];
    const centre = new Vector3();
    for (let i = 0; i < count; i++)
      centre.add({ x: place[i * 3], y: place[i * 3 + 1], z: place[i * 3 + 2] });
    centre.divideScalar(count);
    let radius = 0;
    for (let i = 0; i < count; i++)
      radius = Math.max(
        radius,
        Math.hypot(
          place[i * 3] - centre.x,
          place[i * 3 + 1] - centre.y,
          place[i * 3 + 2] - centre.z,
        ),
      );
    geometry.boundingSphere = new Sphere(centre, radius + 0.15);
    return this.add(geometry, material);
  }

  private async addProps() {
    const material = this.material(
      shader.propVertex,
      shader.propFragment,
      {},
      DoubleSide,
    );
    this.add(buildLandmarks(this.terrain.at), material);
    for (const id of miniatureIds) {
      await pause();
      if (this.closed) return;
      const [x, metres, z] = gardenGround[id];
      const mesh = this.add(buildMiniature(id), material);
      const size = MINIATURE_RADIUS / PLOT;
      mesh.matrix
        .makeScale(size, size, size)
        .setPosition(x, modelHeight(metres) + 0.006, z);
      mesh.updateMatrixWorld(true);
    }
    // boats follow the river's own course
    let from = 0;
    this.river = riverCourse.map(([x, z], i) => {
      if (i)
        from += Math.hypot(
          x - riverCourse[i - 1][0],
          z - riverCourse[i - 1][1],
        );
      return { x, z, from };
    });
    this.riverLength = from;
    ['#8c3b2a', '#2f5d6b', '#b8842f', '#6b3f5a'].forEach((hull, i) => {
      const mesh = this.add(buildBoat(hull), material);
      mesh.userData.noShadow = true;
      this.boats.push({
        mesh,
        at: this.riverLength * [0.27, 0.36, 0.47, 0.62][i],
        way: i % 2 ? -1 : 1,
        speed: 0.012 + i * 0.002,
      });
    });
    this.sail(0);
  }
  private sail(seconds: number) {
    for (const boat of this.boats) {
      boat.at += boat.way * boat.speed * seconds;
      if (
        boat.at < this.riverLength * 0.2 ||
        boat.at > this.riverLength * 0.75
      ) {
        boat.way *= -1;
        boat.at += boat.way * 0.02;
      }
      const point = (at: number) => {
        let i = this.river.findIndex((p) => p.from > at);
        if (i < 1) i = this.river.length - 1;
        const [a, b] = [this.river[i - 1], this.river[i]];
        const t = (at - a.from) / (b.from - a.from);
        return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t] as const;
      };
      // two boats keep to the right side when they meet
      const [x0, z0] = point(boat.at - 0.08);
      const [x1, z1] = point(boat.at + 0.08);
      const length = Math.hypot(x1 - x0, z1 - z0) || 1;
      const [dx, dz] = [
        ((x1 - x0) / length) * boat.way,
        ((z1 - z0) / length) * boat.way,
      ];
      const [x, z] = [(x0 + x1) / 2 - dz * 0.022, (z0 + z1) / 2 + dx * 0.022];
      boat.mesh.matrix
        .makeRotationY(-Math.atan2(dz, dx))
        .setPosition(x, this.terrain.at(x, z) - 0.001, z);
      boat.mesh.updateMatrixWorld(true);
    }
  }

  resize(width: number, height: number, ratio: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
  }

  /** Changes the light at once, or lets it drift there (see `step`). */
  setLight(moment: Date, season: SeasonId, instantly: boolean) {
    this.lightTo = lightAt(moment, season);
    if (instantly || !this.light) this.applyLight(this.lightTo);
  }
  private applyLight(light: LightState) {
    this.light = light;
    const u = this.uniforms;
    u.uSun.value.copy(light.direction);
    u.uSunColor.value.copy(light.sun);
    u.uSky.value.copy(light.sky);
    u.uGround.value.copy(light.ground);
    u.uHaze.value.copy(light.haze);
    u.uNight.value = light.night;
    u.uSeason.value.copy(light.season);
  }

  /**
   * Moves time on by some seconds: the river, the boats and a change of
   * light. Returns whether the light is still changing.
   */
  step(seconds: number, moving: boolean) {
    if (moving) {
      this.uniforms.uTime.value = (this.uniforms.uTime.value + seconds) % 1000;
      this.sail(seconds);
    }
    const [now, to] = [this.light, this.lightTo];
    if (!now || !to || now === to) return false;
    const t = 1 - Math.exp(-seconds * 5);
    const next: LightState = {
      direction: now.direction.clone().lerp(to.direction, t).normalize(),
      sun: now.sun.clone().lerp(to.sun, t),
      sky: now.sky.clone().lerp(to.sky, t),
      ground: now.ground.clone().lerp(to.ground, t),
      haze: now.haze.clone().lerp(to.haze, t),
      night: now.night + (to.night - now.night) * t,
      season: now.season.clone().lerp(to.season, t),
    };
    const left =
      next.direction.distanceTo(to.direction) +
      Math.abs(next.sun.r - to.sun.r) +
      Math.abs(next.night - to.night) +
      next.season.clone().sub(to.season).length();
    this.applyLight(left < 0.01 ? to : next);
    return left >= 0.01;
  }

  /**
   * Leaves out what would be smaller than a pixel: from afar most houses, and
   * a part of the trees, whose neighbours grow a little instead. The shaders
   * make the same cut softly, so nothing jumps. `pixel` is the width of a
   * pixel a kilometre from the eye, or, below zero, everywhere (a shadow).
   */
  private sparing(eye: Vector3, pixel: number) {
    (this.uniforms.uLod.value as Vector4).set(eye.x, eye.y, eye.z, pixel);
    for (const { mesh, sizes } of this.houses) {
      const { boundingSphere } = mesh.geometry;
      const near = Math.max(
        0,
        eye.distanceTo(boundingSphere!.center) - boundingSphere!.radius,
      );
      const least = shader.HOUSE_GONE * (pixel < 0 ? -pixel : pixel * near);
      let [low, high] = [0, sizes.length];
      while (low < high) {
        const middle = (low + high) >> 1;
        if (sizes[middle] > least) low = middle + 1;
        else high = middle;
      }
      (mesh.geometry as InstancedBufferGeometry).instanceCount = low;
      mesh.visible = low > 0;
    }
  }
  private shareTrees(eye: Vector3, pixel: number) {
    for (const mesh of this.trees) {
      const geometry = mesh.geometry as InstancedBufferGeometry;
      const { center, radius } = geometry.boundingSphere!;
      const near = Math.max(0.5, eye.distanceTo(center) - radius * 0.6);
      const share = Math.min(1, Math.max(0.2, 0.05 / (pixel * near) / 12));
      mesh.userData.share = share;
      geometry.instanceCount = Math.ceil(
        geometry.getAttribute('place').count * share,
      );
    }
  }

  /** One shadow map for what is on the stage, redrawn only when needed. */
  private drawShadow(view: CameraState) {
    const reach = Math.min(12.4, Math.max(1.5, view.distance * 0.62));
    const grid = reach / 5;
    const wide = reach > 12;
    const x = wide ? 0 : Math.round(view.x / grid) * grid;
    const z = wide ? 0 : Math.round(view.z / grid) * grid;
    // sizes in steps, so a flight redraws the map only a few times
    const size = wide
      ? 12.4
      : 1.5 * 1.35 ** Math.ceil(Math.log(reach / 1.5) / Math.log(1.35)) * 1.2;
    const sun = this.uniforms.uSun.value as Vector3;
    const key = [
      x,
      z,
      size,
      sun.x.toFixed(3),
      sun.y.toFixed(3),
      sun.z.toFixed(3),
      this.uniforms.uTreeSize.value.toFixed(1),
    ].join();
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const camera = this.shadowCamera;
    const y = this.terrain.at(x, z);
    camera.left = camera.bottom = -size;
    camera.right = camera.top = size;
    // seen from the sun, level ground is lower than it is wide
    const squeeze = Math.max(0.42, Math.min(1, sun.y + 0.24));
    camera.top = size * squeeze;
    camera.bottom = -size * squeeze;
    camera.near = 0.1;
    camera.far = 40;
    camera.position.set(x, y, z).addScaledVector(sun, 20);
    camera.up.set(0, 1, 0);
    camera.lookAt(x, y, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    (this.uniforms.uShadowMatrix.value as Matrix4)
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    this.uniforms.uShadowBias.value = 0.00006 + size * 0.00002;
    const swapped: [Mesh, ShaderMaterial][] = [];
    const hidden: Mesh[] = [];
    this.scene.traverseVisible((object) => {
      if (!(object instanceof Mesh)) return;
      const material = object.material as ShaderMaterial;
      const depth = this.depthMaterials.get(material);
      if (!depth || object.userData.noShadow) hidden.push(object);
      else {
        swapped.push([object, material]);
        object.material = depth;
      }
    });
    hidden.forEach((mesh) => (mesh.visible = false));
    this.sparing(camera.position, (-2 * size) / this.shadowTarget.width);
    this.uniforms.uShadow.value = null;
    this.renderer.setRenderTarget(this.shadowTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, camera);
    this.renderer.setRenderTarget(null);
    this.uniforms.uShadow.value = this.shadowTarget.depthTexture;
    swapped.forEach(([mesh, material]) => (mesh.material = material));
    hidden.forEach((mesh) => (mesh.visible = true));
  }

  /** `unit`: the screen unit, where it does not follow from the size. */
  draw(view: CameraState, unit = screenUnit(this.width, this.height)) {
    if (this.closed || !this.light) return;
    this.view = view;
    const { back } = cameraAxes(view);
    const camera = this.camera;
    camera.position.set(
      view.x + back[0] * view.distance,
      view.y + back[1] * view.distance,
      view.z + back[2] * view.distance,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(view.x, view.y, view.z);
    camera.updateMatrixWorld(true);
    const near = Math.max(0.05, view.distance * 0.12);
    const far = view.distance + 45;
    const p = camera.projectionMatrix;
    p.set(
      (2 * FOCAL * unit) / this.width,
      0,
      (-2 * view.offsetX) / this.width,
      0,
      0,
      (2 * FOCAL * unit) / this.height,
      (2 * view.offsetY) / this.height,
      0,
      0,
      0,
      -(far + near) / (far - near),
      (-2 * far * near) / (far - near),
      0,
      0,
      -1,
      0,
    );
    camera.projectionMatrixInverse.copy(p).invert();
    this.uniforms.uHazeFrom.value = view.distance * 0.95 + 2;
    this.uniforms.uHazeTo.value = view.distance * 1.35 + 16;
    // trees are drawn large, to be woods from afar; close by they shrink
    this.uniforms.uTreeSize.value =
      0.68 + 0.32 * Math.min(1, Math.max(0, (view.distance - 2.5) / 6));
    const pixel = 1 / (FOCAL * unit * this.ratio);
    this.shareTrees(camera.position, pixel);
    this.drawShadow(view);
    this.sparing(camera.position, pixel);
    this.renderer.render(this.scene, camera);
  }

  groundAt(x: number, z: number) {
    return this.terrain.at(x, z);
  }
  get lastView() {
    return this.view;
  }

  dispose() {
    this.closed = true;
    this.abort.abort();
    this.scene.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    for (const [material, depth] of this.depthMaterials) {
      material.dispose();
      depth.dispose();
    }
    this.shadowTarget.dispose();
    this.renderer.dispose();
  }
}

/** A house of unit size: walls, two roof slopes and two gables. `kind` tells
 * the shader which is which; y 2 is the ridge. */
function houseShape() {
  const positions: number[] = [];
  const normals: number[] = [];
  const kinds: number[] = [];
  type P = [number, number, number];
  const face = (points: P[], n: P, kind: number, side: number) => {
    for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      positions.push(...points[i]);
      normals.push(...n);
      kinds.push(kind, side, 0);
    }
  };
  const [a, b] = [0.5, 0.5];
  face(
    [
      [-a, 0, b],
      [a, 0, b],
      [a, 1, b],
      [-a, 1, b],
    ],
    [0, 0, 1],
    1,
    0,
  );
  face(
    [
      [a, 0, -b],
      [-a, 0, -b],
      [-a, 1, -b],
      [a, 1, -b],
    ],
    [0, 0, -1],
    1,
    0,
  );
  face(
    [
      [a, 0, b],
      [a, 0, -b],
      [a, 1, -b],
      [a, 1, b],
    ],
    [1, 0, 0],
    1,
    1,
  );
  face(
    [
      [-a, 0, -b],
      [-a, 0, b],
      [-a, 1, b],
      [-a, 1, -b],
    ],
    [-1, 0, 0],
    1,
    1,
  );
  face(
    [
      [-a, 1, b],
      [a, 1, b],
      [a, 2, 0],
      [-a, 2, 0],
    ],
    [0, 1, 1],
    2,
    0,
  );
  face(
    [
      [a, 1, -b],
      [-a, 1, -b],
      [-a, 2, 0],
      [a, 2, 0],
    ],
    [0, 1, -1],
    2,
    0,
  );
  face(
    [
      [a, 1, b],
      [a, 1, -b],
      [a, 2, 0],
    ],
    [1, 0, 0],
    3,
    1,
  );
  face(
    [
      [-a, 1, -b],
      [-a, 1, b],
      [-a, 2, 0],
    ],
    [-1, 0, 0],
    3,
    1,
  );
  const shape = new BufferGeometry();
  shape.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(positions), 3),
  );
  shape.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(normals), 3),
  );
  shape.setAttribute('kind', new BufferAttribute(new Float32Array(kinds), 3));
  return shape;
}
