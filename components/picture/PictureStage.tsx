'use client';
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- The map is a keyboard-operated widget with a separate accessible list. */

import { Minus, Plus, Scan } from 'lucide-react';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { LightDock, type Light } from '@/components/light';
import { MotionToggle } from '@/components/motion';
import type { StageHandle } from '@/components/model/ModelStage';
import { modelLabels } from '@/lib/model/labels';
import { homeScaleCss, PLANE } from '@/lib/picture/camera';
import { NARROW, PICTURE_STILLS } from '@/lib/picture/still';
import { PictureEngine, type PictureState } from './engine';

/** Tests and the curious run the live map without a graphics card. */
const ALWAYS_KEY = 'zahrady.model';
const width = PLANE.right - PLANE.left;
const height = PLANE.bottom - PLANE.top;

type Props = {
  ref?: Ref<StageHandle>;
  selectedId: string;
  motionPaused: boolean;
  onMotionPausedChange: (paused: boolean) => void;
  reducedMotion: boolean;
  light: Light | null;
  /** Gardens open at the hour shown, those a search leaves, and a walk. */
  open: readonly string[];
  shown: readonly string[];
  walk: readonly string[];
  markers: () => Record<string, HTMLElement | null>;
  children: ReactNode;
};

/** Prague as a drawn map: its still picture, the live drawing, the controls. */
export function PictureStage({
  ref,
  selectedId,
  motionPaused,
  onMotionPausedChange,
  reducedMotion,
  light,
  open,
  shown,
  walk,
  markers,
  children,
}: Props) {
  const { locale, t } = useLocale();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLDivElement>(null);
  const walkRef = useRef<SVGSVGElement>(null);
  const labelRefs = useRef<Record<string, HTMLElement | null>>({});
  const engineRef = useRef<PictureEngine | null>(null);
  const [state, setState] = useState<PictureState>('still');
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const engine = new PictureEngine({
      stage: stageRef.current!,
      canvas: canvasRef.current!,
      still: stillRef.current!,
      walk: walkRef.current!.querySelectorAll('polyline'),
      markers,
      labels: () => labelRefs.current,
      onState: setState,
      onDark: setDark,
    });
    engineRef.current = engine;
    let always = false;
    try {
      always = localStorage.getItem(ALWAYS_KEY) === 'always';
    } catch {
      /* Storage can be unavailable. */
    }
    const { connection } = navigator as Navigator & {
      connection?: { saveData?: boolean };
    };
    // the page and its still picture come first; a metered line keeps them
    const start = () => {
      if (!connection?.saveData) void engine.start(always);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      engine.dispose();
      engineRef.current = null;
    };
  }, [markers]);

  useEffect(() => {
    if (light) engineRef.current?.setLight(light.moment, light.season);
  }, [light]);
  useEffect(() => {
    engineRef.current?.setMotion(motionPaused, reducedMotion);
  }, [motionPaused, reducedMotion]);
  useEffect(() => {
    engineRef.current?.select(selectedId);
  }, [selectedId]);
  useEffect(() => {
    engineRef.current?.setGardens(open, shown, walk);
  }, [open, shown, walk]);
  useImperativeHandle(
    ref,
    () => ({
      goTo: (place) => engineRef.current?.goTo(place),
    }),
    [],
  );

  const { wide, tall } = PICTURE_STILLS;
  return (
    <>
      <div
        ref={stageRef}
        className={`picture-stage is-${state}${dark ? ' is-dark' : ''}`}
        style={{ '--s': homeScaleCss } as CSSProperties}
      >
        <div
          className="stage-ground"
          role="application"
          aria-roledescription={t.map.planeRole}
          aria-label={t.map.planeLabel}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (engineRef.current?.key(event)) event.preventDefault();
          }}
        >
          <div
            ref={stillRef}
            className="picture-still"
            style={{
              width: `calc(${width.toFixed(2)} * var(--s))`,
              aspectRatio: `${width} / ${height}`,
            }}
          >
            <picture>
              <source
                media={NARROW}
                type="image/avif"
                srcSet={`${tall.name}.avif`}
              />
              <source media={NARROW} srcSet={`${tall.name}.webp`} />
              <source type="image/avif" srcSet={`${wide.name}.avif`} />
              <img
                src={`${wide.name}.webp`}
                alt={t.map.artAlt}
                width={Math.round(width * wide.scale * wide.ratio)}
                height={Math.round(height * wide.scale * wide.ratio)}
                fetchPriority="high"
                draggable={false}
              />
            </picture>
          </div>
          <canvas
            ref={canvasRef}
            className="picture-canvas"
            aria-hidden="true"
          />
          <svg ref={walkRef} className="picture-walk" aria-hidden="true">
            <polyline />
            <polyline />
          </svg>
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
        <button
          type="button"
          onClick={() => engineRef.current?.zoomBy(1.7)}
          aria-label={t.map.zoomIn}
          title={t.map.zoomIn}
        >
          <Plus />
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.zoomBy(1 / 1.7)}
          aria-label={t.map.zoomOut}
          title={t.map.zoomOut}
        >
          <Minus />
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.goHome()}
          aria-label={t.map.overview}
          title={t.map.overview}
        >
          <Scan />
        </button>
        {state === 'live' && (
          <MotionToggle
            paused={motionPaused}
            onChange={onMotionPausedChange}
            reduced={reducedMotion}
          />
        )}
      </fieldset>
      {light && state === 'live' && (
        <div className="stage-dock">
          <LightDock light={light} />
        </div>
      )}
    </>
  );
}
