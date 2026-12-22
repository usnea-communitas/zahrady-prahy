'use client';
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- The model is a keyboard-operated widget with a separate accessible list. */

import {
  useCallback,
  useEffect,
  useImperativeHandle,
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
  Minus,
  Plane,
  Plus,
  RotateCcwSquare,
  RotateCwSquare,
  Scan,
  X,
} from 'lucide-react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { LightDock, type Light } from '@/components/light';
import { MotionToggle } from '@/components/motion';
import { gardens } from '@/lib/gardens';
import { screenUnitCss } from '@/lib/model/camera';
import { modelLabels, type ModelLabel } from '@/lib/model/labels';
import { skyAt } from '@/lib/model/sky';
import { MODEL_STILLS } from '@/lib/model/still';
import { sunPosition } from '@/lib/model/sun';
import { tourOrder } from '@/lib/model/tour';
import { STILL_LIGHT, StageController, type StageState } from './controller';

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

/** What the page may ask of either map. */
export type StageHandle = {
  /** Flies to a named place. */
  goTo: (place: ModelLabel) => void;
};
type Props = {
  ref?: Ref<StageHandle>;
  selectedId: string;
  motionPaused: boolean;
  onMotionPausedChange: (paused: boolean) => void;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
  light: Light | null;
  onStateChange: (state: StageState) => void;
  markers: () => Record<string, HTMLElement | null>;
  children: ReactNode;
};

/** Prague as a model: the live 3D scene, its still picture and its controls. */
export function ModelStage({
  ref,
  selectedId,
  motionPaused,
  onMotionPausedChange,
  reducedMotion,
  onSelect,
  light,
  onStateChange,
  markers,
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

  useEffect(() => {
    if (light) controllerRef.current?.setLight(light.moment, light.season);
  }, [light, attempt]);
  useEffect(() => {
    controllerRef.current?.setMotion(motionPaused, reducedMotion);
  }, [motionPaused, reducedMotion, attempt]);
  useEffect(() => {
    controllerRef.current?.select(selectedId);
  }, [selectedId, attempt]);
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
    if (selectedId) onSelect('');
    setStop((current) => (current < 0 ? 0 : current));
    setTouring(true);
  }, [onSelect, selectedId]);
  useImperativeHandle(
    ref,
    () => ({
      goTo(place) {
        endTour();
        setStop(-1);
        controllerRef.current?.goTo(place);
      },
    }),
    [endTour],
  );
  useEffect(() => onStateChange(state), [state, onStateChange]);
  const leaveTour = useCallback(() => {
    endTour();
    setStop(-1);
    controllerRef.current?.goHome();
  }, [endTour]);
  const showsStop = stop >= 0 && !selectedId;
  const stopId = showsStop ? tourOrder[stop] : '';
  const m = t.model;
  const stopGarden = gardens.find((garden) => garden.id === stopId);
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

  const sky =
    light && state === 'live'
      ? skyAt(sunPosition(light.moment).altitude)
      : stillSky;
  const live = state === 'live';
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
          className="stage-ground"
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
          {/* the live scene takes over from the picture it started with */}
          {(['wide', 'tall'] as const).map((layout) => {
            const still = MODEL_STILLS[layout];
            return (
              <img
                key={layout}
                className={`model-still is-${layout}`}
                src={still.src}
                alt={m.alt}
                width={still.pixels}
                height={Math.round((still.pixels * still.height) / still.width)}
                loading="lazy"
                draggable={false}
              />
            );
          })}
          <canvas
            key={attempt}
            ref={canvasRef}
            className="model-canvas"
            aria-hidden="true"
          />
          <div className="stage-names" aria-hidden="true">
            {modelLabels.map(({ id, kind, name }) => (
              <span
                key={id}
                className={`is-${kind}`}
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

      <fieldset className="stage-nav">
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
              aria-label={t.map.overview}
              title={t.map.overview}
            >
              <Scan />
            </button>
            <MotionToggle
              paused={motionPaused}
              onChange={onMotionPausedChange}
              reduced={reducedMotion}
            />
          </>
        )}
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
              {m.tourStop(stop + 1, steps)}, {stopGarden.district}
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
        live &&
        light && (
          <div className="stage-dock">
            <LightDock light={light} />
            <button type="button" className="model-fly" onClick={startTour}>
              <Plane aria-hidden="true" /> <span>{m.tourStart}</span>
            </button>
          </div>
        )
      )}

      {state === 'loading' && (
        <output className="model-note is-loading">
          <Box aria-hidden="true" /> {m.loading}
        </output>
      )}
      {state === 'unavailable' && !noteClosed && (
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
