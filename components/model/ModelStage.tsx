'use client';
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- The model is a keyboard-operated widget with a separate accessible list. */

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flower2,
  Home as HomeIcon,
  Leaf,
  Maximize2,
  Minimize2,
  Minus,
  Paintbrush,
  Pause,
  Play,
  Plane,
  Plus,
  RotateCcwSquare,
  RotateCwSquare,
  Snowflake,
  Sun,
  SunMoon,
  X,
} from 'lucide-react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { gardens } from '@/lib/gardens';
import { screenUnitCss } from '@/lib/model/camera';
import { landmarkLabels } from '@/lib/model/labels';
import { dayStrip, skyAt } from '@/lib/model/sky';
import { MODEL_STILLS, TALL_STAGE } from '@/lib/model/still';
import {
  clockText,
  pragueClock,
  pragueMoment,
  seasonDay,
  seasonOf,
  seasons,
  sunPosition,
  sunTimes,
  type SeasonId,
} from '@/lib/model/sun';
import { tourOrder } from '@/lib/model/tour';
import { STILL_LIGHT, StageController, type StageState } from './controller';

const seasonIcons = {
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
  winter: Snowflake,
} satisfies Record<SeasonId, typeof Sun>;

/** Set when a visitor asks for the live model on a computer that would draw
 * it without a graphics card. */
const ALWAYS_KEY = 'zahrady.model';
/** How long the guided flight stays over one garden. */
const STAY = 6500;

const stillSky = skyAt(sunPosition(STILL_LIGHT.moment).altitude);

/** What may load by itself: nothing on a metered line, less on a phone. */
function deviceQuality() {
  const { connection, deviceMemory } = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  if (connection?.saveData) return null;
  const small =
    window.matchMedia('(pointer: coarse), (max-width: 720px)').matches ||
    (deviceMemory ?? 8) < 4;
  return small ? ('light' as const) : ('full' as const);
}

export type ModelStageHandle = { startTour: () => void };
type Props = {
  ref?: Ref<ModelStageHandle>;
  selectedId: string;
  listOpen: boolean;
  revealRequest: number;
  motionPaused: boolean;
  onMotionPausedChange: (paused: boolean) => void;
  reducedMotion: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSelect: (id: string) => void;
  onDrawing: () => void;
  markers: () => Record<string, HTMLElement | null>;
  legend: ReactNode;
  children: ReactNode;
};

/** Prague as a model: the live 3D scene, its still picture and its controls. */
export function ModelStage({
  ref,
  selectedId,
  listOpen,
  revealRequest,
  motionPaused,
  onMotionPausedChange,
  reducedMotion,
  isFullscreen,
  onToggleFullscreen,
  onSelect,
  onDrawing,
  markers,
  legend,
  children,
}: Props) {
  const { locale, t } = useLocale();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<Record<string, HTMLElement | null>>({});
  const controllerRef = useRef<StageController | null>(null);
  const [state, setState] = useState<StageState>('still');
  /** Starts the scene again on a new canvas: a lost one cannot be reused. */
  const [attempt, setAttempt] = useState(0);
  const [noteClosed, setNoteClosed] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [season, setSeason] = useState<SeasonId | null>(null);
  const [lightOpen, setLightOpen] = useState(false);
  const [stop, setStop] = useState(-1);
  const [touring, setTouring] = useState(false);
  const markersRef = useRef(markers);
  useEffect(() => {
    markersRef.current = markers;
  }, [markers]);

  const endTour = useCallback(() => {
    setTouring(false);
    controllerRef.current?.circle(false);
  }, []);

  useEffect(() => {
    const [stage, canvas] = [stageRef.current, canvasRef.current];
    if (!stage || !canvas) return;
    const controller = new StageController({
      stage,
      canvas,
      markers: () => markersRef.current(),
      labels: () => labelRefs.current,
      onState: setState,
      onTaken: endTour,
    });
    controllerRef.current = controller;
    let always = false;
    try {
      always = localStorage.getItem(ALWAYS_KEY) === 'always';
    } catch {
      /* Storage can be unavailable. */
    }
    // The page and its still picture come first.
    const start = () => {
      const quality = deviceQuality() ?? (attempt ? 'light' : null);
      if (quality) void controller.start(quality, always || attempt > 0);
      else setState('unavailable');
    };
    let idle = 0;
    const whenIdle = () => {
      if ('requestIdleCallback' in window)
        idle = window.requestIdleCallback(start, { timeout: 1500 });
      else idle = setTimeout(start, 200) as unknown as number;
    };
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });
    return () => {
      window.removeEventListener('load', whenIdle);
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [attempt, endTour]);

  // The clock in Prague, once the page runs in a browser.
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);

  const light = useMemo(() => {
    if (!now) return null;
    const today = pragueClock(now);
    const shownSeason = season ?? seasonOf(today.month);
    const day = seasonDay(shownSeason, today);
    const at = minutes ?? today.minutes;
    const moment = pragueMoment(day, at);
    return {
      season: shownSeason,
      minutes: at,
      moment,
      sky: skyAt(sunPosition(moment).altitude),
      strip: dayStrip(day),
      ...sunTimes(day),
    };
  }, [now, minutes, season]);

  useEffect(() => {
    if (light) controllerRef.current?.setLight(light.moment, light.season);
  }, [light, attempt]);
  useEffect(() => {
    controllerRef.current?.setMotion(motionPaused, reducedMotion);
  }, [motionPaused, reducedMotion, attempt]);
  useEffect(() => {
    controllerRef.current?.select(selectedId);
  }, [selectedId, attempt]);
  useEffect(() => {
    if (revealRequest) controllerRef.current?.reveal();
  }, [revealRequest]);
  const listWas = useRef(listOpen);
  useEffect(() => {
    if (listWas.current === listOpen) return;
    listWas.current = listOpen;
    controllerRef.current?.makeRoom();
  }, [listOpen]);

  // The guided flight: on to the next garden after a while, unless motion is
  // off; then the visitor steps through it.
  const steps = tourOrder.length;
  const auto = touring && !motionPaused && !reducedMotion;
  useEffect(() => {
    if (!touring || stop < 0) return;
    const controller = controllerRef.current;
    controller?.visit(tourOrder[stop]);
    if (!auto) return;
    const circle = setTimeout(() => controller?.circle(true), 3400);
    const next = setTimeout(() => {
      if (stop + 1 < steps) setStop(stop + 1);
      else {
        setStop(-1);
        endTour();
        controller?.goHome();
      }
    }, STAY + 3000);
    return () => {
      clearTimeout(circle);
      clearTimeout(next);
      controller?.circle(false);
    };
  }, [touring, stop, auto, steps, endTour]);

  const startTour = useCallback(() => {
    onSelect('');
    setLightOpen(false);
    setStop((current) => (current < 0 ? 0 : current));
    setTouring(true);
  }, [onSelect]);
  useImperativeHandle(ref, () => ({ startTour }), [startTour]);
  const leaveTour = useCallback(() => {
    endTour();
    setStop(-1);
    controllerRef.current?.goHome();
  }, [endTour]);
  const showsStop = stop >= 0 && !selectedId;
  const stopGarden = showsStop
    ? gardens.find((garden) => garden.id === tourOrder[stop])
    : undefined;
  useEffect(() => {
    if (!showsStop) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') leaveTour();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showsStop, leaveTour]);
  const step = (by: number) => {
    setTouring(true);
    setStop((stop + by + steps) % steps);
  };

  function runAnyway() {
    try {
      localStorage.setItem(ALWAYS_KEY, 'always');
    } catch {
      /* It then holds for this visit only. */
    }
    setAttempt((count) => count + 1);
  }

  const sky = light && state === 'live' ? light.sky : stillSky;
  const live = state === 'live';
  const m = t.model;

  return (
    <>
      <div
        ref={stageRef}
        className={`model-stage is-${state}${sky.dark ? ' is-dark' : ''}`}
        style={
          {
            '--sky-top': sky.top,
            '--sky-horizon': sky.horizon,
            '--sky-table': sky.table,
            '--stars': sky.stars,
            '--unit-wide': screenUnitCss('wide'),
            '--unit-tall': screenUnitCss('tall'),
          } as CSSProperties
        }
      >
        <div className="model-stars" aria-hidden="true" />
        <div
          className="model-ground"
          role="application"
          aria-roledescription={t.map.planeRole}
          aria-label={m.planeLabel}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (controllerRef.current?.key(event)) event.preventDefault();
          }}
        >
          <picture>
            <source
              media={TALL_STAGE}
              srcSet={MODEL_STILLS.tall.src}
              width={MODEL_STILLS.tall.pixels}
              height={MODEL_STILLS.tall.pixels}
            />
            <img
              className="model-still"
              src={MODEL_STILLS.wide.src}
              alt={m.alt}
              width={MODEL_STILLS.wide.pixels}
              height={Math.round(
                (MODEL_STILLS.wide.pixels * MODEL_STILLS.wide.height) /
                  MODEL_STILLS.wide.width,
              )}
              fetchPriority="high"
              draggable={false}
            />
          </picture>
          <canvas
            key={attempt}
            ref={canvasRef}
            className="model-canvas"
            aria-hidden="true"
          />
          <div className="model-labels" aria-hidden="true">
            {landmarkLabels.map(({ id, name }) => (
              <span
                key={id}
                ref={(node) => {
                  labelRefs.current[id] = node;
                }}
              >
                {name[locale]}
              </span>
            ))}
          </div>
          {children}
        </div>
      </div>

      {legend}

      <fieldset className="model-nav">
        <legend className="sr-only">{t.map.zoomLegend}</legend>
        {live && (
          <>
            <button
              type="button"
              onClick={() => controllerRef.current?.zoomBy(0.55)}
              aria-label={t.map.zoomIn}
              title={t.map.zoomIn}
            >
              <Plus />
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.zoomBy(1 / 0.55)}
              aria-label={t.map.zoomOut}
              title={t.map.zoomOut}
            >
              <Minus />
            </button>
            <button
              type="button"
              className="model-turn"
              onClick={() => controllerRef.current?.turnBy(-2)}
              aria-label={m.turnLeft}
              title={m.turnLeft}
            >
              <RotateCcwSquare />
            </button>
            <button
              type="button"
              className="model-turn"
              onClick={() => controllerRef.current?.turnBy(2)}
              aria-label={m.turnRight}
              title={m.turnRight}
            >
              <RotateCwSquare />
            </button>
            <button
              type="button"
              onClick={() => {
                endTour();
                setStop(-1);
                controllerRef.current?.goHome();
              }}
              aria-label={m.overview}
              title={m.overviewTitle}
            >
              <HomeIcon />
            </button>
            <button
              className="motion-toggle"
              type="button"
              onClick={() => onMotionPausedChange(!motionPaused)}
              disabled={reducedMotion}
              aria-pressed={reducedMotion ? undefined : motionPaused}
              aria-label={
                reducedMotion ? t.footer.motionSystem : t.footer.motionPause
              }
              title={
                reducedMotion
                  ? t.footer.motionSystemTitle
                  : motionPaused
                    ? t.footer.motionResume
                    : t.footer.motionPause
              }
            >
              {motionPaused || reducedMotion ? <Play /> : <Pause />}
            </button>
          </>
        )}
        <button
          className="model-fullscreen"
          type="button"
          onClick={onToggleFullscreen}
          aria-label={
            isFullscreen ? t.map.fullscreenExit : t.map.fullscreenEnter
          }
          title={isFullscreen ? t.map.fullscreenExit : t.map.fullscreenEnter}
        >
          {isFullscreen ? <Minimize2 /> : <Maximize2 />}
        </button>
      </fieldset>

      {stopGarden ? (
        <section className="model-tour" aria-label={m.tour}>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label={m.tourBack}
            title={m.tourBack}
          >
            <ChevronLeft />
          </button>
          <div aria-live="polite">
            <small>
              {m.tourStop(stop + 1, steps)} · {stopGarden.district}
            </small>
            <strong lang="cs">{stopGarden.name}</strong>
            <p>{stopGarden.description[locale]}</p>
          </div>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label={m.tourNext}
            title={m.tourNext}
          >
            <ChevronRight />
          </button>
          <div className="model-tour-actions">
            <button type="button" onClick={() => onSelect(stopGarden.id)}>
              {m.tourOpen}
            </button>
            <button type="button" onClick={leaveTour}>
              <X /> {m.tourEnd}
            </button>
          </div>
        </section>
      ) : (
        <div className="model-dock">
          {live && light && (
            <>
              <button
                type="button"
                className="model-light-toggle"
                aria-expanded={lightOpen}
                aria-controls="model-light"
                onClick={() => setLightOpen((open) => !open)}
              >
                <SunMoon /> <span>{clockText(light.minutes)}</span>
                <span className="sr-only">{m.light}</span>
              </button>
              <fieldset
                className={`model-light${lightOpen ? ' is-open' : ''}`}
                id="model-light"
              >
                <legend className="sr-only">{m.light}</legend>
                <div className="model-time">
                  <button
                    type="button"
                    onClick={() => {
                      setMinutes(null);
                      setSeason(null);
                    }}
                    aria-pressed={minutes === null && season === null}
                    title={m.nowTitle}
                  >
                    <Clock3 /> {m.now}
                  </button>
                  <div className="model-day">
                    <input
                      type="range"
                      min={0}
                      max={1435}
                      step={5}
                      value={light.minutes}
                      onChange={(event) =>
                        setMinutes(Number(event.target.value))
                      }
                      aria-label={m.time}
                      aria-valuetext={clockText(light.minutes)}
                      style={{ background: light.strip }}
                    />
                    <span
                      aria-hidden="true"
                      style={{ left: `${(light.sunrise / 1440) * 100}%` }}
                    >
                      ↑ {clockText(light.sunrise)}
                    </span>
                    <span
                      aria-hidden="true"
                      style={{ left: `${(light.sunset / 1440) * 100}%` }}
                    >
                      ↓ {clockText(light.sunset)}
                    </span>
                  </div>
                  <output aria-hidden="true">{clockText(light.minutes)}</output>
                </div>
                <div className="model-seasons">
                  {seasons.map((id) => {
                    const Icon = seasonIcons[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={light.season === id}
                        aria-label={m.seasons[id]}
                        title={m.seasons[id]}
                        onClick={() => setSeason(id)}
                      >
                        <Icon />
                      </button>
                    );
                  })}
                </div>
                <p>{m.lightNote}</p>
              </fieldset>
              <button type="button" className="model-fly" onClick={startTour}>
                <Plane /> <span>{m.tourStart}</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="model-to-drawing"
            onClick={onDrawing}
            aria-label={m.toDrawing}
            title={m.toDrawing}
          >
            <Paintbrush /> <span>{m.drawing}</span>
          </button>
        </div>
      )}

      {state === 'loading' && (
        <output className="model-note is-loading">
          <Box aria-hidden="true" /> {m.loading}
        </output>
      )}
      {state === 'unavailable' && !noteClosed && !selectedId && (
        <div className="model-note">
          <output>{m.still}</output>
          <button type="button" onClick={runAnyway}>
            {m.runAnyway}
          </button>
          <button
            type="button"
            className="model-note-close"
            onClick={() => setNoteClosed(true)}
            aria-label={t.dialog.close}
          >
            <X />
          </button>
        </div>
      )}
    </>
  );
}
