/**
 * Moves the picture map and what follows it: the live canvas, the still
 * picture under it, the gardens' buttons and the names of places. React only
 * tells it what is chosen; frames never pass through React.
 */
import {
  bounded,
  flight,
  flightTime,
  gardenWidth,
  HOME,
  homeScale,
  MAX_SCALE,
  nudge,
  onPlane,
  PLANE,
  type Point,
  type View,
} from '@/lib/picture/camera';
import { declutter, type Box } from '@/lib/model/declutter';
import { modelLabels, type ModelLabel } from '@/lib/model/labels';
import { gardenGround } from '@/lib/model/places.generated';
import type { SeasonId } from '@/lib/model/sun';
import { drawnBy } from '../gpu';
import type { PictureScene } from './scene';

export type PictureState = 'still' | 'live';
type Elements = Record<string, HTMLElement | null>;
type Options = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  still: HTMLElement;
  /** The walk is drawn twice: a pale line under a dashed one. */
  walk: Iterable<SVGPolylineElement>;
  markers: () => Elements;
  labels: () => Elements;
  onState: (state: PictureState) => void;
  onDark: (dark: boolean) => void;
};

/** How far the map comes to a chosen garden, for a stage 900 pixels wide. */
const CLOSE = 190;
/** The town grows once, when the live map first appears. */
const GROWING = 2.6;
const REST_AFTER = 240_000;
/** Pixels drawn for each on the page where there is no graphics card. */
const PROCESSOR_RATIO = 1;
/** The town grows once in a visit, not on every page. */
function first() {
  try {
    if (sessionStorage.getItem('zahrady.grown')) return false;
    sessionStorage.setItem('zahrady.grown', 'yes');
  } catch {
    /* Storage can be unavailable: then it grows again. */
  }
  return true;
}
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export class PictureEngine {
  private scene: PictureScene | null = null;
  private view: View;
  private flight: { from: View; to: View; start: number; time: number } | null =
    null;
  private width: number;
  private height: number;
  private ratio = 1;
  private selected = '';
  private before: View | null = null;
  private frame = 0;
  private last = 0;
  private drawn = 0;
  private costs: number[] = [];
  private paused = false;
  private reduced = false;
  private processor = false;
  private visible = true;
  private changing = false;
  private dirty = false;
  private woken = 0;
  private closed = false;
  private glide: Point | null = null;
  private held = false;
  private light: { moment: Date; season: SeasonId } | null = null;
  private open: ReadonlySet<string> = new Set();
  private shown: ReadonlySet<string> | null = null;
  private stops: readonly string[] = [];
  private readonly sizes = new Map<
    HTMLElement,
    { text: string; width: number; height: number }
  >();
  private readonly watcher: ResizeObserver;
  private readonly sight: IntersectionObserver;
  private readonly off: (() => void)[] = [];

  constructor(private readonly options: Options) {
    const { stage } = options;
    this.width = stage.clientWidth || 1;
    this.height = stage.clientHeight || 1;
    this.view = this.home();
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(stage);
    this.sight = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    });
    this.sight.observe(stage);
    void document.fonts.ready.then(() => {
      this.sizes.clear();
      this.wake(true);
    });
    const onVisibility = () => this.wake();
    document.addEventListener('visibilitychange', onVisibility);
    this.off.push(() =>
      document.removeEventListener('visibilitychange', onVisibility),
    );
    this.listen(stage);
    this.place();
    // from now on the gardens follow the camera
    stage.toggleAttribute('data-placed', true);
  }

  /** Loads the drawings; the still picture serves until the first frame. */
  async start(always: boolean) {
    const by = drawnBy();
    if (!by) return;
    this.processor = by === 'processor' && !always;
    const { canvas, onState } = this.options;
    let scene: PictureScene | null = null;
    try {
      const { PictureScene } = await import('./scene');
      if (this.closed) return;
      scene = new PictureScene(canvas);
      await scene.load();
      if (this.closed) return scene.dispose();
      this.ratio =
        by === 'card'
          ? Math.min(window.devicePixelRatio || 1, 2)
          : PROCESSOR_RATIO;
      scene.resize(this.width, this.height, this.ratio);
      const onLost = (event: Event) => {
        event.preventDefault();
        this.scene = null;
        onState('still');
        this.wake(true);
      };
      canvas.addEventListener('webglcontextlost', onLost);
      this.off.push(() =>
        canvas.removeEventListener('webglcontextlost', onLost),
      );
      this.scene = scene;
      Object.assign(scene, {
        open: this.open,
        selected: this.selected,
        shownGardens: this.shown,
      });
      if (this.light)
        scene.setLight(this.light.moment, this.light.season, true);
      this.options.onDark(scene.isDark);
      // a page of one garden, or a calm visitor, sees the grown town at once
      const grows = this.moving && !this.selected && this.isHome && first();
      scene.grown = grows ? 0 : 1;
      this.drawn = performance.now();
      this.draw();
      onState('live');
      this.wake(true);
    } catch (error) {
      scene?.dispose();
      console.info('The picture map stays a still picture:', error);
    }
  }

  private get moving() {
    return !this.paused && !this.reduced && !this.processor;
  }
  private home(): View {
    return bounded(
      { x: HOME.x, y: HOME.y, s: homeScale(this.width, this.height) },
      this.width,
      this.height,
    );
  }
  private get isHome() {
    return this.view.s < homeScale(this.width, this.height) * 1.03;
  }
  private keep(view: View) {
    return bounded(view, this.width, this.height);
  }
  private aim(id: string): View {
    const [x, , z] = gardenGround[id];
    const at = onPlane({ x, z });
    const s = clamp(
      CLOSE * (Math.min(this.width * 1.1, this.height) / 800),
      95,
      210,
    );
    return this.keep({ x: at.x, y: at.y - (gardenWidth(s) * 0.28) / s, s });
  }

  private resize() {
    const { stage } = this.options;
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    if (!width || !height || (width === this.width && height === this.height))
      return;
    const wasHome = this.isHome;
    this.width = width;
    this.height = height;
    this.flight = null;
    this.view = this.selected
      ? this.aim(this.selected)
      : wasHome
        ? this.home()
        : this.keep(this.view);
    this.scene?.resize(width, height, this.ratio);
    this.draw();
    this.wake();
  }

  private flyTo(to: View) {
    this.glide = null;
    if (this.reduced || this.processor) {
      this.flight = null;
      this.view = to;
      this.draw();
      return;
    }
    this.flight = {
      from: this.view,
      to,
      start: performance.now(),
      time: flightTime(this.view, to),
    };
    this.wake();
  }

  /** A garden was chosen, or let go. */
  select(id: string) {
    if (id === this.selected) return;
    if (id && !this.selected) this.before = this.flight?.to ?? this.view;
    this.selected = id;
    if (this.scene) this.scene.selected = id;
    if (id) this.flyTo(this.aim(id));
    else {
      const back = this.before;
      this.before = null;
      this.flyTo(back ? this.keep(back) : this.home());
    }
  }
  goHome() {
    this.flyTo(this.home());
  }
  goTo(place: ModelLabel) {
    const { x, y } = onPlane(place);
    this.flyTo(this.keep({ x, y, s: clamp(420 / place.view, 90, 180) }));
  }
  zoomBy(factor: number, at?: Point, smooth = true) {
    const from = this.flight?.to ?? this.view;
    const s = clamp(
      from.s * factor,
      homeScale(this.width, this.height),
      MAX_SCALE,
    );
    const [dx, dy] = at
      ? [at.x - this.width / 2, at.y - this.height / 2]
      : [0, 0];
    // the place under the pointer stays under it
    const next = this.keep({
      x: from.x + dx / from.s - dx / s,
      y: from.y + dy / from.s - dy / s,
      s,
    });
    if (smooth) this.flyTo(next);
    else {
      this.flight = null;
      this.view = next;
      this.wake(true);
    }
  }
  private panBy(dx: number, dy: number) {
    this.flight = null;
    const { x, y, s } = this.view;
    this.view = this.keep({ x: x - dx / s, y: y - dy / s, s });
    this.wake(true);
  }

  setLight(moment: Date, season: SeasonId) {
    this.light = { moment, season };
    if (!this.scene) return;
    this.scene.setLight(moment, season, !this.moving);
    this.options.onDark(this.scene.isDark);
    this.changing = true;
    this.wake(true);
  }
  setMotion(paused: boolean, reduced: boolean) {
    this.paused = paused;
    this.reduced = reduced;
    if (!this.moving && this.scene) this.scene.grown = 1;
    this.wake(true);
  }
  /** Flags over the open gardens, the others of a search aside, and the walk. */
  setGardens(
    open: readonly string[],
    shown: readonly string[],
    walk: readonly string[],
  ) {
    this.open = new Set(open);
    this.shown = new Set(shown);
    this.stops = walk;
    if (this.scene) {
      this.scene.open = this.open;
      this.scene.shownGardens = this.shown;
    }
    this.wake(true);
  }

  private wake(dirty = false) {
    this.dirty ||= dirty;
    this.woken = performance.now();
    if (this.frame || this.closed || !this.visible || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.closed || !this.visible || document.hidden) return;
    const seconds = clamp((now - this.last) / 1000, 0, 0.1);
    this.last = now;
    if (this.flight) {
      const { from, to, start, time } = this.flight;
      const t = Math.max(0, now - start) / time;
      this.view = flight(from, to, t, Math.min(this.width, this.height));
      if (t >= 1) this.flight = null;
      this.dirty = true;
    } else if (this.glide) {
      const slower = Math.exp(-seconds * 4.5);
      const { x, y, s } = this.view;
      this.view = this.keep({
        x: x - (this.glide.x * seconds) / s,
        y: y - (this.glide.y * seconds) / s,
        s,
      });
      this.glide = { x: this.glide.x * slower, y: this.glide.y * slower };
      if (Math.hypot(this.glide.x, this.glide.y) < 12) this.glide = null;
      this.dirty = true;
    }
    const { scene } = this;
    const alive =
      Boolean(scene) && this.moving && now - this.woken < REST_AFTER;
    const busy = Boolean(this.flight || this.glide || this.held);
    const growing = alive && scene!.grown < 1;
    // the river and the trees alone need no more than thirty frames a second
    if (
      this.dirty ||
      busy ||
      growing ||
      this.changing ||
      (alive && now - this.drawn > 31)
    ) {
      const real = clamp((now - this.drawn) / 1000, 0, 1);
      const passed = Math.min(real, 0.1);
      this.drawn = now;
      if (scene) {
        if (alive) scene.time += passed;
        // by the clock, however slow the frames; whoever moves on need not wait
        if (growing)
          scene.grown = Math.min(
            1,
            scene.grown + real / (busy ? GROWING / 5 : GROWING),
          );
        if (this.changing) this.changing = scene.step(passed);
      }
      this.draw();
      if (busy || growing) this.measure(passed * 1000);
    }
    this.dirty = false;
    if (alive || busy || this.changing) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };
  /** A slower machine gets fewer pixels, so that movement stays smooth. */
  private measure(cost: number) {
    if (cost >= 100) return; // a page held back, not a slow drawing
    this.costs.push(cost);
    if (this.costs.length < 20) return;
    const middle = [...this.costs].sort((a, b) => a - b)[10];
    this.costs = [];
    if (middle > 25 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio * 0.75);
      this.scene?.resize(this.width, this.height, this.ratio);
      // a resized canvas is empty, so it is drawn before anyone sees it
      this.draw();
    }
  }

  private draw() {
    this.scene?.draw(this.view);
    this.place();
  }
  private at(point: Point): Point {
    return {
      x: this.width / 2 + (point.x - this.view.x) * this.view.s,
      y: this.height / 2 + (point.y - this.view.y) * this.view.s,
    };
  }
  /** Puts the buttons, the names and the still picture where the map is. */
  private place() {
    const { still, stage, walk } = this.options;
    const { s } = this.view;
    if (!this.scene) {
      const corner = this.at({ x: PLANE.left, y: PLANE.top });
      still.style.left = '0';
      still.style.top = '0';
      still.style.width = `${((PLANE.right - PLANE.left) * s).toFixed(1)}px`;
      still.style.transform = `translate(${corner.x.toFixed(1)}px, ${corner.y.toFixed(1)}px)`;
    }
    const size = gardenWidth(s);
    stage.style.setProperty('--garden', `${size.toFixed(1)}px`);
    stage.toggleAttribute('data-near', s > 36);
    const markers = this.options.markers();
    const pins: Box[] = [];
    const feet: Record<string, Point> = {};
    for (const [id, [x, , z]] of Object.entries(gardenGround)) {
      const plane = onPlane({ x, z });
      const by = nudge(id, s);
      const p = this.at({ x: plane.x + by.x, y: plane.y + by.y });
      feet[id] = p;
      const marker = markers[id];
      if (!marker) continue;
      marker.style.setProperty('--mx', `${p.x.toFixed(1)}px`);
      marker.style.setProperty('--my', `${p.y.toFixed(1)}px`);
      const off =
        p.x < -size / 2 ||
        p.x > this.width + size / 2 ||
        p.y < -size * 0.3 ||
        p.y > this.height + size;
      marker.toggleAttribute('data-off', off);
      if (!off)
        pins.push({
          x: p.x,
          y: p.y - size * 0.25,
          width: size * 0.95,
          height: size * 1.2,
        });
    }
    const points = this.stops
      .map((id) => `${feet[id].x.toFixed(1)},${feet[id].y.toFixed(1)}`)
      .join(' ');
    for (const line of walk) line.setAttribute('points', points);
    this.name(pins);
  }
  private name(pins: readonly Box[]) {
    const labels = this.options.labels();
    const { s } = this.view;
    const elements = modelLabels.map(({ id }) => labels[id]);
    const boxes = modelLabels.map(({ x, z, from, kind }, i): Box | null => {
      const element = elements[i];
      // from afar the drawings speak for themselves
      if (!element || s < (kind === 'water' ? 40 : 78)) return null;
      if (2100 / s > from * 1.4) return null;
      const p = this.at(onPlane({ x, z }));
      if (kind === 'landmark') p.y += 9;
      if (p.x < 20 || p.x > this.width - 20 || p.y < 12) return null;
      if (p.y > this.height - 8) return null;
      let size = this.sizes.get(element);
      const text = element.textContent ?? '';
      if (size?.text !== text) {
        size = {
          text,
          width: element.offsetWidth,
          height: element.offsetHeight,
        };
        this.sizes.set(element, size);
      }
      element.style.setProperty('--mx', `${p.x.toFixed(1)}px`);
      element.style.setProperty('--my', `${p.y.toFixed(1)}px`);
      return { ...p, width: size.width, height: size.height };
    });
    const room = declutter(
      boxes,
      pins,
      elements.map((element) => element?.hasAttribute('data-on') ?? false),
    );
    room.forEach((on, i) => elements[i]?.toggleAttribute('data-on', on));
  }

  private listen(stage: HTMLElement) {
    const fingers = new Map<number, Point>();
    let moved = 0;
    let swallow = false;
    let trail: (Point & { time: number })[] = [];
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
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!fingers.size) {
        moved = 0;
        swallow = false;
        trail = [];
      }
      fingers.set(event.pointerId, position(event));
      this.glide = null;
      if (fingers.size > 1) swallow = true;
    });
    on('pointermove', (event) => {
      const before = fingers.get(event.pointerId);
      if (!before) return;
      const now = position(event);
      const [dx, dy] = [now.x - before.x, now.y - before.y];
      moved += Math.hypot(dx, dy);
      if (moved < 5 && fingers.size === 1) return;
      if (!this.held) {
        this.held = true;
        for (const id of fingers.keys()) {
          try {
            stage.setPointerCapture(id);
          } catch {
            /* a finger that has just left */
          }
        }
      }
      if (fingers.size === 2) {
        const other = [...fingers].find(([id]) => id !== event.pointerId)![1];
        const was = Math.hypot(before.x - other.x, before.y - other.y) || 1;
        const is = Math.hypot(now.x - other.x, now.y - other.y) || 1;
        this.panBy(dx / 2, dy / 2);
        this.zoomBy(
          is / was,
          { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 },
          false,
        );
      } else {
        this.panBy(dx, dy);
        const time = performance.now();
        trail.push({ x: dx, y: dy, time });
        trail = trail.filter((step) => time - step.time < 90);
      }
      fingers.set(event.pointerId, now);
    });
    const end = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId) || fingers.size) return;
      if (this.held) swallow = true;
      this.held = false;
      // the click that belongs to this movement comes at once
      setTimeout(() => (swallow = false), 60);
      const time = performance.now();
      trail = trail.filter((step) => time - step.time < 90);
      if (trail.length > 1 && this.moving) {
        const span = Math.max(0.016, (time - trail[0].time) / 1000);
        this.glide = {
          x: trail.reduce((sum, step) => sum + step.x, 0) / span,
          y: trail.reduce((sum, step) => sum + step.y, 0) / span,
        };
      }
      this.wake(true);
    };
    on('pointerup', end);
    on('pointercancel', end);
    // the end of a drag must not open the garden under it
    on(
      'click',
      (event) => {
        if (!swallow) return;
        swallow = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true },
    );
    on('dblclick', (event) => {
      if ((event.target as Element).closest('button, a')) return;
      this.zoomBy(2, position(event));
    });
    on(
      'wheel',
      (event) => {
        event.preventDefault();
        const lines = event.deltaMode === 1 ? 18 : 1;
        // a trackpad sends a pinch as a wheel with Ctrl held
        const strength = event.ctrlKey ? 0.01 : 0.0018;
        this.glide = null;
        this.zoomBy(
          Math.exp(-clamp(event.deltaY * lines, -240, 240) * strength),
          position(event),
          false,
        );
      },
      { passive: false },
    );
    on('focusin', (event) => {
      // a garden reached with the keyboard comes into view
      const marker = (event.target as Element).closest<HTMLElement>(
        '.garden-marker',
      );
      const id = marker?.dataset.garden;
      if (!id || !marker.matches(':focus-visible')) return;
      if (!marker.hasAttribute('data-off')) return;
      const [x, , z] = gardenGround[id];
      this.flyTo(this.keep({ ...onPlane({ x, z }), s: this.view.s }));
    });
  }
  /** Arrows, plus, minus and 0 on the map; true when the key was used. */
  key(event: { key: string }) {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-90, 0],
      ArrowRight: [90, 0],
      ArrowUp: [0, -90],
      ArrowDown: [0, 90],
    };
    const step = steps[event.key];
    if (step) {
      const from = this.flight?.to ?? this.view;
      this.flyTo(
        this.keep({
          x: from.x + step[0] / from.s,
          y: from.y + step[1] / from.s,
          s: from.s,
        }),
      );
    } else if (event.key === '+' || event.key === '=') this.zoomBy(1.6);
    else if (event.key === '-') this.zoomBy(1 / 1.6);
    else if (event.key === '0') this.goHome();
    else return false;
    return true;
  }

  dispose() {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.sight.disconnect();
    this.off.forEach((stop) => stop());
    this.scene?.dispose();
    this.scene = null;
  }
}
