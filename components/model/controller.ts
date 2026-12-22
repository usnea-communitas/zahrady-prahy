/**
 * Moves the camera of the 3D model and everything that follows it: the live
 * canvas, the gardens' markers and the names of places. React only tells it
 * what is chosen; frames never pass through React.
 */
import {
  basePitch,
  flight,
  flightTime,
  FOCAL,
  gardenCamera,
  gardenPoint,
  groundShift,
  homeCamera,
  layoutOf,
  markerLift,
  MINIATURE_RADIUS,
  project,
  screenUnit,
  type CameraState,
  type Vec3,
} from '@/lib/model/camera';
import { MODEL_SIZE } from '@/lib/model/geo';
import { declutter, type Box } from '@/lib/model/declutter';
import { modelLabels } from '@/lib/model/labels';
import type { SeasonId } from '@/lib/model/sun';
import type { ModelScene, Quality } from './scene/scene';

export type StageState = 'still' | 'loading' | 'live' | 'unavailable';
type Elements = Record<string, HTMLElement | null>;
type Options = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  markers: () => Elements;
  labels: () => Elements;
  onState: (state: StageState) => void;
  /** The visitor took the camera: a guided flight ends. */
  onTaken: () => void;
};
type Flight = {
  from: CameraState;
  to: CameraState;
  start: number;
  time: number;
};

const NEAREST = 1.15;
const TURN = Math.PI / 12;
/** A frame slower than this many milliseconds is too slow to animate. */
const SLOW_FRAME = 260;
/** Pixels drawn for each on the page where there is no graphics card. */
const PROCESSOR_RATIO = 0.6;
/** After a minute without a touch the river rests, to spare the battery. */
const REST_AFTER = 60_000;
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Names under which browsers draw WebGL on the processor. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** What draws WebGL 2 here: a graphics card, only the processor, or nothing. */
function drawnBy() {
  if (!('DecompressionStream' in window)) return null;
  const probe = (failIfMajorPerformanceCaveat: boolean) => {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat });
    if (!gl) return null;
    // some browsers let the processor pass for a card; its name tells
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
      gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return SOFTWARE.test(name) ? 'processor' : 'card';
  };
  return probe(true) ?? (probe(false) && 'processor');
}

export class StageController {
  private scene: ModelScene | null = null;
  private view: CameraState;
  private flight: Flight | null = null;
  private selected = '';
  private before: CameraState | null = null;
  private width = 0;
  private height = 0;
  private ratio = 1;
  private frame = 0;
  private last = 0;
  private lastDrawn = 0;
  private costs: number[] = [];
  private slow = false;
  private calm = false;
  private reduced = false;
  private visible = true;
  private circling = false;
  private lighting = false;
  private glide: { x: number; z: number } | null = null;
  private wanted: { moment: Date; season: SeasonId } | null = null;
  private closed = false;
  private readonly watcher: ResizeObserver;
  private readonly sight: IntersectionObserver;
  private readonly off: (() => void)[] = [];

  constructor(private readonly options: Options) {
    const { stage } = options;
    this.width = stage.clientWidth;
    this.height = stage.clientHeight;
    this.view = homeCamera(layoutOf(this.width, this.height));
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(stage);
    this.sight = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    });
    this.sight.observe(stage);
    // names are measured again in their own typeface
    void document.fonts.ready.then(() => this.nameSizes.clear());
    const onVisibility = () => this.wake();
    document.addEventListener('visibilitychange', onVisibility);
    this.off.push(() =>
      document.removeEventListener('visibilitychange', onVisibility),
    );
    this.listen(stage);
  }

  /** Loads the live model; the still picture stays until its first frame. */
  async start(wanted: Quality, always: boolean) {
    const { canvas, onState } = this.options;
    const by = drawnBy();
    if (!by || (by === 'processor' && !always)) {
      this.fail();
      return;
    }
    // the processor alone gets fewer pixels, trees and houses
    const quality = by === 'card' ? wanted : 'light';
    onState('loading');
    try {
      const { ModelScene } = await import('./scene/scene');
      if (this.closed) return;
      const scene = new ModelScene(canvas, quality, always);
      this.scene = scene;
      const onLost = (event: Event) => {
        event.preventDefault();
        this.fail();
      };
      canvas.addEventListener('webglcontextlost', onLost);
      this.off.push(() =>
        canvas.removeEventListener('webglcontextlost', onLost),
      );
      await scene.load();
      if (this.closed) return;
      this.ratio =
        by === 'card'
          ? Math.min(window.devicePixelRatio || 1, 2)
          : PROCESSOR_RATIO;
      scene.resize(this.width, this.height, this.ratio);
      // the light of the still picture first, then it drifts to the present
      scene.setLight(STILL_LIGHT.moment, STILL_LIGHT.season, true);
      await scene.warm();
      if (this.closed) return;
      // a page of one garden opens with that garden, as its picture does
      if (this.selected) this.view = this.aim(this.selected);
      scene.draw(this.view);
      this.place();
      onState('live');
      if (this.wanted) this.setLight(this.wanted.moment, this.wanted.season);
      this.wake();
      if (quality === 'full') {
        // without it (offline, say) the suburbs are only a little emptier
        await scene.loadDetail().catch(() => {});
        this.wake(true);
      }
    } catch (error) {
      if (!this.closed) this.fail(error);
    }
  }
  private fail(error?: unknown) {
    if (error) console.info('The 3D model stays a still picture:', error);
    this.scene?.dispose();
    this.scene = null;
    this.flight = null;
    this.selected = '';
    this.view = homeCamera(this.layout);
    this.clearPlaces();
    this.options.onState('unavailable');
  }

  private get layout() {
    return layoutOf(this.width, this.height);
  }
  private get unit() {
    return screenUnit(this.width, this.height);
  }
  get live() {
    return Boolean(this.scene);
  }

  private resize() {
    const { stage } = this.options;
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    if (!width || !height || (width === this.width && height === this.height))
      return;
    const turned = layoutOf(width, height) !== this.layout;
    this.width = width;
    this.height = height;
    if (!this.scene) {
      this.view = homeCamera(this.layout);
      return;
    }
    this.scene.resize(width, height, this.ratio);
    if (this.selected || turned || this.isHome) {
      this.flight = null;
      this.view = this.selected ? this.aim(this.selected) : this.home();
    }
    this.draw();
    this.wake();
  }

  /** The part of the stage that no panel covers, as offsets from its centre. */
  private free() {
    const { stage } = this.options;
    const frame = stage.getBoundingClientRect();
    const root = stage.closest('.map-canvas') ?? document;
    const box = { left: 0, right: this.width, top: 0, bottom: this.height };
    const header = root
      .querySelector('.map-header')
      ?.getBoundingClientRect().bottom;
    if (header) box.top = header - frame.top;
    for (const selector of [
      '.garden-preview',
      '.garden-directory',
      '.model-tour',
    ]) {
      const panel = root.querySelector<HTMLElement>(selector);
      if (!panel?.offsetWidth) continue;
      // where the panel ends up, without the movement it arrives with
      const wide = panel.offsetWidth > this.width * 0.8;
      if (wide) box.bottom = this.height - panel.offsetHeight;
      else if (selector === '.model-tour') box.bottom -= panel.offsetHeight;
      else if (selector === '.garden-preview')
        box.right = this.width - panel.offsetWidth - 20;
      else box.left = panel.offsetWidth + 20;
    }
    return {
      width: Math.max(120, box.right - box.left),
      height: Math.max(120, box.bottom - box.top),
      x: (box.left + box.right - this.width) / 2,
      y: (box.top + box.bottom - this.height) / 2,
      covered:
        box.left > 0 || box.right < this.width || box.bottom < this.height,
    };
  }
  private home(): CameraState {
    const home = homeCamera(this.layout);
    const free = this.free();
    if (!free.covered) return home;
    const room = Math.min(
      free.width / this.width,
      Math.max(0.62, free.height / (this.height * 0.86)),
    );
    return {
      ...home,
      offsetX: free.x,
      offsetY: free.y,
      distance: home.distance / clamp(room, 0.62, 1),
    };
  }
  private aim(id: string): CameraState {
    const camera = gardenCamera(id, this.layout);
    const free = this.free();
    const room = Math.min(free.width * 0.8, free.height * 1.25);
    const across = MINIATURE_RADIUS * 2.3 * FOCAL * this.unit;
    return {
      ...camera,
      distance: Math.max(camera.distance, across / room),
      offsetX: free.x,
      offsetY: free.y + Math.min(24, free.height * 0.05),
    };
  }
  private get isHome() {
    const home = homeCamera(this.layout);
    return this.view.distance > home.distance * 0.97;
  }

  private flyTo(to: CameraState, cut = this.reduced || this.slow) {
    this.glide = null;
    // the shorter way round
    const turns = Math.round((this.view.yaw - to.yaw) / (Math.PI * 2));
    const target = { ...to, yaw: to.yaw + turns * Math.PI * 2 };
    if (!this.scene) return;
    if (cut) {
      this.flight = null;
      this.view = target;
      this.draw();
      return;
    }
    this.flight = {
      from: this.view,
      to: target,
      start: performance.now(),
      time: flightTime(this.view, target),
    };
    this.wake();
  }

  /** A garden was chosen, or let go. */
  select(id: string) {
    if (id === this.selected) return;
    if (id && !this.selected) this.before = this.flight?.to ?? this.view;
    this.selected = id;
    this.showSelected();
  }
  private showSelected(measured = true) {
    // the panel is measured once it stands on the page
    if (measured) {
      requestAnimationFrame(() => {
        if (!this.closed) this.showSelected(false);
      });
      return;
    }
    if (this.selected) this.flyTo(this.aim(this.selected));
    else {
      const back = this.before;
      this.before = null;
      const home = this.home();
      this.flyTo(
        back && back.distance < home.distance * 0.95
          ? { ...back, offsetX: home.offsetX, offsetY: home.offsetY }
          : home,
      );
    }
  }
  reveal() {
    if (this.selected) this.showSelected();
  }
  /** The list opened or closed: the overview makes room for it. */
  makeRoom() {
    if (!this.selected && this.isHome)
      requestAnimationFrame(() => {
        if (!this.closed) this.flyTo(this.home());
      });
  }
  goHome() {
    this.flyTo(this.home());
  }
  /** Flies to a place that is not a garden: a bridge, a park, a district. */
  goTo({ x, z, view }: { x: number; z: number; view: number }) {
    requestAnimationFrame(() => {
      if (this.closed || !this.scene) return;
      const free = this.free();
      this.flyTo({
        x,
        z,
        y: this.scene.groundAt(x, z),
        distance: view * (this.layout === 'wide' ? 1 : 1.3),
        yaw: -0.25,
        pitch: basePitch(view, this.layout),
        offsetX: free.x,
        offsetY: free.y,
      });
    });
  }
  /** The stage as it is now, without the markers: null without the scene. */
  picture() {
    if (!this.scene) return null;
    this.scene.draw(this.view);
    return this.options.canvas;
  }
  /** One stop of the guided flight. */
  visit(id: string) {
    this.circling = false;
    requestAnimationFrame(() => {
      if (!this.closed) this.flyTo(this.aim(id));
    });
  }
  circle(on: boolean) {
    this.circling = on && !this.reduced && !this.slow;
    this.wake();
  }

  zoomBy(factor: number, at?: { x: number; y: number }, smooth = true) {
    if (!this.scene) return;
    const from = this.flight?.to ?? this.view;
    const home = homeCamera(this.layout);
    const distance = clamp(
      from.distance * factor,
      NEAREST,
      this.home().distance,
    );
    const applied = distance / from.distance;
    const lean =
      basePitch(distance, this.layout) - basePitch(from.distance, this.layout);
    let next: CameraState = {
      ...from,
      distance,
      pitch: clamp(from.pitch + lean, 0.24, 1.45),
    };
    if (at) {
      // the place under the pointer stays under it
      const shift = groundShift(
        from,
        -(at.x - this.width / 2 - from.offsetX) * (1 - applied),
        -(at.y - this.height / 2 - from.offsetY) * (1 - applied),
        this.unit,
      );
      next = { ...next, x: from.x + shift.x, z: from.z + shift.z };
    }
    // far out the whole model comes back to the middle
    const out = clamp((distance / home.distance - 0.45) / 0.55, 0, 1);
    if (applied > 1) {
      next.x += (home.x - next.x) * out;
      next.z += (home.z - next.z) * out;
    }
    next = this.bounded(next);
    if (smooth) this.flyTo(next);
    else {
      this.flight = null;
      this.view = next;
      this.wake(true);
    }
  }
  turnBy(steps: number) {
    const from = this.flight?.to ?? this.view;
    this.flyTo({ ...from, yaw: from.yaw + steps * TURN });
  }
  private panBy(dx: number, dy: number) {
    const shift = groundShift(this.view, dx, dy, this.unit);
    this.flight = null;
    this.view = this.bounded({
      ...this.view,
      x: this.view.x + shift.x,
      z: this.view.z + shift.z,
    });
    this.wake(true);
    return shift;
  }
  private bounded(view: CameraState): CameraState {
    const [x, z] = [
      clamp(view.x, -MODEL_SIZE.x / 2 + 0.6, MODEL_SIZE.x / 2 - 0.6),
      clamp(view.z, -MODEL_SIZE.z / 2 + 0.6, MODEL_SIZE.z / 2 - 0.6),
    ];
    // near the ground the camera follows its height
    const near = clamp((14 - view.distance) / 10, 0, 1);
    const ground = this.scene ? this.scene.groundAt(x, z) : 0;
    return {
      ...view,
      x,
      z,
      y: ground * near + homeCamera(this.layout).y * (1 - near),
    };
  }

  setLight(moment: Date, season: SeasonId) {
    this.wanted = { moment, season };
    if (!this.scene) return;
    this.scene.setLight(moment, season, this.reduced || this.slow);
    this.lighting = true;
    this.wake(true);
  }
  setMotion(calm: boolean, reduced: boolean) {
    this.calm = calm;
    this.reduced = reduced;
    if (reduced) this.circling = false;
    this.wake();
  }

  private dirty = true;
  private woken = 0;
  private wake(dirty = false) {
    this.dirty ||= dirty;
    this.woken = performance.now();
    if (this.frame || this.closed || !this.scene) return;
    if (!this.visible || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.closed || !this.scene || !this.visible || document.hidden) return;
    const seconds = Math.min(0.1, Math.max(0, now - this.last) / 1000);
    this.last = now;
    if (this.flight) {
      const { from, to, start, time } = this.flight;
      const t = (now - start) / time;
      this.view = flight(from, to, t);
      if (t >= 1) this.flight = null;
      this.dirty = true;
    } else if (this.glide) {
      const slower = Math.exp(-seconds * 5);
      this.view = this.bounded({
        ...this.view,
        x: this.view.x + this.glide.x * seconds,
        z: this.view.z + this.glide.z * seconds,
      });
      this.glide = { x: this.glide.x * slower, z: this.glide.z * slower };
      if (Math.hypot(this.glide.x, this.glide.z) < this.view.distance * 0.01)
        this.glide = null;
      this.dirty = true;
    } else if (this.circling) {
      this.view = { ...this.view, yaw: this.view.yaw + seconds * 0.055 };
      this.dirty = true;
    }
    const alive =
      !this.calm &&
      !this.reduced &&
      !this.slow &&
      now - this.woken < REST_AFTER;
    const steady = !this.flight && !this.glide && !this.circling && !this.held;
    // the river alone needs no more than thirty frames a second
    if (this.dirty || this.lighting || (alive && now - this.lastDrawn > 30)) {
      const passed = Math.min(0.1, (now - this.lastDrawn) / 1000);
      this.lastDrawn = now;
      this.lighting = this.scene.step(
        this.lighting && steady ? Math.max(passed, 0.016) : passed,
        alive,
      );
      this.draw();
      this.measure(performance.now());
    }
    this.dirty = false;
    if (alive || !steady || this.lighting) {
      this.last = now;
      this.frame = requestAnimationFrame(this.tick);
    }
  };
  /** Keeps the movement smooth: a slower machine gets fewer pixels, and one
   * that still cannot keep up gets still pictures and cuts. */
  private lastMeasured = 0;
  private measure(now: number) {
    const cost = now - this.lastMeasured;
    this.lastMeasured = now;
    // the river alone is drawn less often on purpose: only movement counts
    const moving =
      this.flight || this.held || this.glide || this.circling || this.lighting;
    if (cost > 2000 || (!moving && cost < SLOW_FRAME)) {
      this.costs = [];
      return;
    }
    this.costs.push(cost);
    const slow =
      this.costs.length >= 3 && this.costs.every((c) => c > SLOW_FRAME);
    if (slow) {
      this.slow = true;
      this.circling = false;
      if (this.flight) {
        this.view = this.flight.to;
        this.flight = null;
        this.dirty = true;
      }
      if (this.wanted)
        this.scene?.setLight(this.wanted.moment, this.wanted.season, true);
    }
    if (this.costs.length < 16) return;
    const middle = [...this.costs].sort((a, b) => a - b)[8];
    this.costs = [];
    if (middle > 26 && this.ratio > 0.75) {
      this.ratio = Math.max(0.75, this.ratio * 0.75);
      this.scene?.resize(this.width, this.height, this.ratio);
      this.dirty = true;
    }
  }

  private draw() {
    this.scene?.draw(this.view);
    this.place();
  }
  /** Puts the markers and names where the camera sees their places. */
  private place() {
    if (!this.scene) return;
    const { view, unit } = this;
    const at = (point: Vec3) => {
      const p = project(view, point);
      return {
        x: this.width / 2 + view.offsetX + p.x * unit,
        y: this.height / 2 + view.offsetY + p.y * unit,
        depth: p.depth,
      };
    };
    const markers = this.options.markers();
    const pins: Box[] = [];
    const near = clamp((9 - view.distance) / 5, 0, 1);
    for (const id in markers) {
      const element = markers[id];
      if (!element) continue;
      const p = at(gardenPoint(id, markerLift(view.distance)));
      const off =
        p.depth < 0.2 ||
        p.x < -60 ||
        p.x > this.width + 60 ||
        p.y < -60 ||
        p.y > this.height + 60;
      const { style } = element;
      style.setProperty('--mx', `${p.x.toFixed(1)}px`);
      style.setProperty('--my', `${p.y.toFixed(1)}px`);
      // the stem reaches down to the garden
      const foot = off ? p : at(gardenPoint(id, 0.05));
      style.setProperty('--stem', `${Math.max(0, foot.y - p.y).toFixed(1)}px`);
      style.zIndex = String(
        id === this.selected ? 900 : 800 - Math.round(p.depth * 10),
      );
      element.toggleAttribute('data-off', off);
      if (!off) pins.push({ x: p.x, y: p.y, width: 38, height: 38 });
    }
    this.name(at, pins);
    const { stage } = this.options;
    stage.style.setProperty('--near', near.toFixed(2));
    // the title over the sky steps aside once the camera comes closer
    stage
      .closest('main')
      ?.toggleAttribute(
        'data-close',
        view.distance < homeCamera(this.layout).distance * 0.72,
      );
  }
  /** The names of places: as many as have room beside the gardens' pins. */
  private readonly nameSizes = new Map<
    HTMLElement,
    { text: string; width: number; height: number }
  >();
  private name(
    at: (point: Vec3) => { x: number; y: number; depth: number },
    pins: readonly Box[],
  ) {
    const labels = this.options.labels();
    const { distance } = this.view;
    const { width, height } = this;
    const elements = modelLabels.map(({ id }) => labels[id]);
    const boxes = modelLabels.map(({ x, z, lift, from }, i): Box | null => {
      const element = elements[i];
      if (!element || distance > from) return null;
      const p = at([x, this.scene!.groundAt(x, z) + lift, z]);
      if (p.depth < 0.3 || p.x < 0 || p.x > width) return null;
      if (p.y < 70 || p.y > height) return null;
      let size = this.nameSizes.get(element);
      const text = element.textContent ?? '';
      if (size?.text !== text) {
        size = {
          text,
          width: element.offsetWidth,
          height: element.offsetHeight,
        };
        this.nameSizes.set(element, size);
      }
      element.style.setProperty('--mx', `${p.x.toFixed(1)}px`);
      element.style.setProperty('--my', `${p.y.toFixed(1)}px`);
      return {
        x: p.x,
        y: p.y - size.height / 2,
        width: size.width,
        height: size.height,
      };
    });
    const room = declutter(
      boxes,
      pins,
      elements.map((element) => element?.hasAttribute('data-on') ?? false),
    );
    room.forEach((on, i) => elements[i]?.toggleAttribute('data-on', on));
  }
  private clearPlaces() {
    for (const element of Object.values(this.options.markers())) {
      if (!element) continue;
      element.style.zIndex = '';
      element.removeAttribute('data-off');
    }
    for (const element of Object.values(this.options.labels()))
      element?.removeAttribute('data-on');
    this.options.stage.closest('main')?.removeAttribute('data-close');
  }

  private held = false;
  private listen(stage: HTMLElement) {
    const fingers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let turning = false;
    let twist = 0;
    let trail: { x: number; z: number; time: number }[] = [];
    let swallow = false;
    const position = (event: { clientX: number; clientY: number }) => {
      const frame = stage.getBoundingClientRect();
      return { x: event.clientX - frame.left, y: event.clientY - frame.top };
    };
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      listener: (event: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      stage.addEventListener(type, listener, options);
      this.off.push(() => stage.removeEventListener(type, listener, options));
    };
    on('pointerdown', (event) => {
      if (!this.scene) return;
      const onButton = (event.target as Element).closest('button, a');
      if (onButton && event.pointerType !== 'touch') return;
      if (!fingers.size) {
        moved = 0;
        trail = [];
        swallow = false;
      }
      fingers.set(event.pointerId, position(event));
      turning =
        event.pointerType === 'mouse' &&
        (event.button === 2 || event.button === 1 || event.shiftKey);
      twist = 0;
      if (!onButton || fingers.size > 1) {
        stage.setPointerCapture(event.pointerId);
        this.glide = null;
        this.held = true;
      }
      if (fingers.size > 1) swallow = true;
    });
    on('pointermove', (event) => {
      const before = fingers.get(event.pointerId);
      if (!before) return;
      const now = position(event);
      const [dx, dy] = [now.x - before.x, now.y - before.y];
      if (fingers.size === 2) {
        const other = [...fingers].find(([id]) => id !== event.pointerId)![1];
        const [a, b] = [
          { x: before.x - other.x, y: before.y - other.y },
          { x: now.x - other.x, y: now.y - other.y },
        ];
        const centre = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
        const wide = Math.hypot(b.x, b.y) || 1;
        this.panBy(dx / 2, dy / 2);
        this.zoomBy((Math.hypot(a.x, a.y) || 1) / wide, centre, false);
        let angle = Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x);
        if (angle > Math.PI) angle -= Math.PI * 2;
        if (angle < -Math.PI) angle += Math.PI * 2;
        twist += angle;
        // a small twist is only an unsteady hand
        if (Math.abs(twist) > 0.14)
          this.view = { ...this.view, yaw: this.view.yaw + angle };
        moved = 99;
      } else {
        moved += Math.hypot(dx, dy);
        if (!this.held || moved < 4) {
          if (this.held) fingers.set(event.pointerId, before);
          if (moved < 4) return;
        }
        if (turning) {
          this.flight = null;
          this.view = {
            ...this.view,
            yaw: this.view.yaw - dx * 0.006,
            pitch: clamp(this.view.pitch + dy * 0.004, 0.24, 1.45),
          };
          this.wake(true);
        } else {
          const shift = this.panBy(dx, dy);
          const time = performance.now();
          trail.push({ ...shift, time });
          trail = trail.filter((step) => time - step.time < 90);
        }
      }
      fingers.set(event.pointerId, now);
      if (moved >= 4) this.options.onTaken();
    });
    const end = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return;
      if (fingers.size) return;
      this.held = false;
      if (moved >= 4) swallow = true;
      // the click that belongs to this movement comes at once
      setTimeout(() => (swallow = false), 60);
      const time = performance.now();
      const recent = trail.filter((step) => time - step.time < 90);
      if (recent.length > 1 && !this.reduced && !this.slow) {
        const span = Math.max(0.016, (time - recent[0].time) / 1000);
        this.glide = {
          x: recent.reduce((sum, step) => sum + step.x, 0) / span,
          z: recent.reduce((sum, step) => sum + step.z, 0) / span,
        };
      }
      this.wake(true);
    };
    on('pointerup', end);
    on('pointercancel', end);
    on('contextmenu', (event) => {
      if (this.scene) event.preventDefault();
    });
    // the end of a drag must not open the marker under it
    on(
      'click',
      (event) => {
        if (swallow) {
          swallow = false;
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (!this.scene || (event.target as Element).closest('button, a'))
          return;
        // the miniature itself is as good as its marker
        const point = position(event);
        let best = '';
        let least = 1;
        for (const [id, element] of Object.entries(this.options.markers())) {
          if (!element) continue;
          const p = project(this.view, gardenPoint(id, 0.04));
          const radius =
            (MINIATURE_RADIUS * 1.1 * FOCAL * this.unit) /
            Math.max(p.depth, 0.1);
          const x = this.width / 2 + this.view.offsetX + p.x * this.unit;
          const y = this.height / 2 + this.view.offsetY + p.y * this.unit;
          const far = Math.hypot(
            (point.x - x) / radius,
            (point.y - y) / (radius * 0.8),
          );
          if (far < least) {
            least = far;
            best = id;
          }
        }
        if (best) this.options.markers()[best]?.click();
      },
      { capture: true },
    );
    on('dblclick', (event) => {
      if ((event.target as Element).closest('button, a')) return;
      this.options.onTaken();
      this.zoomBy(0.45, position(event));
    });
    on(
      'wheel',
      (event) => {
        if (!this.scene) return;
        event.preventDefault();
        this.options.onTaken();
        const lines = event.deltaMode === 1 ? 18 : 1;
        // a trackpad sends a pinch as a wheel with Ctrl held
        const strength = event.ctrlKey ? 0.01 : 0.0016;
        this.glide = null;
        this.zoomBy(
          Math.exp(clamp(event.deltaY * lines, -240, 240) * strength),
          position(event),
          false,
        );
      },
      { passive: false },
    );
    on('focusin', (event) => {
      // a marker reached with the keyboard comes into view
      const marker = (event.target as Element).closest<HTMLElement>(
        '.garden-marker',
      );
      if (!marker || !this.scene || !marker.matches(':focus-visible')) return;
      const id = marker.dataset.garden;
      if (!id || !marker.hasAttribute('data-off')) return;
      const [x, , z] = gardenPoint(id);
      this.flyTo(this.bounded({ ...this.view, x, z }));
    });
  }
  /** Arrows, plus, minus and 0 on the map; true when the key was used. */
  key(event: { key: string; shiftKey: boolean }) {
    if (!this.scene) return false;
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [90, 0],
      ArrowRight: [-90, 0],
      ArrowUp: [0, 90],
      ArrowDown: [0, -90],
    };
    const step = steps[event.key];
    if (step && event.shiftKey) {
      const from = this.flight?.to ?? this.view;
      this.flyTo({
        ...from,
        yaw: from.yaw - (step[0] / 90) * TURN,
        pitch: clamp(from.pitch - (step[1] / 90) * 0.12, 0.24, 1.45),
      });
    } else if (step) {
      const from = this.flight?.to ?? this.view;
      const shift = groundShift(from, step[0], step[1], this.unit);
      this.flyTo(
        this.bounded({ ...from, x: from.x + shift.x, z: from.z + shift.z }),
      );
    } else if (event.key === '+' || event.key === '=') this.zoomBy(0.62);
    else if (event.key === '-') this.zoomBy(1 / 0.62);
    else if (event.key === '0') this.goHome();
    else return false;
    this.options.onTaken();
    return true;
  }

  dispose() {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.sight.disconnect();
    this.off.forEach((stop) => stop());
    this.options.stage.closest('main')?.removeAttribute('data-close');
    this.scene?.dispose();
    this.scene = null;
  }
}

/** The light of the still pictures in public/model (scripts/build-model-stills.mjs). */
export const STILL_LIGHT = {
  moment: new Date('2026-06-20T08:00:00Z'),
  season: 'summer' as SeasonId,
};
