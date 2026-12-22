'use client';

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import Image from '@/components/ui/image';
import {
  OpeningNote,
  OpenToday,
  openWords,
  PastSeasonNote,
  TodayBoard,
  usePragueClock,
} from '@/components/today';
import {
  ArrowRight,
  Bookmark,
  Box,
  List,
  Info,
  Navigation,
  Share2,
  Flower2,
  Leaf,
  LoaderCircle,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  MoveDiagonal2,
  Music2,
  Pause,
  Play,
  Printer,
  Search,
  SlidersHorizontal,
  Sprout,
  School,
  Tractor,
  Trees,
  House,
  Check,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MapArt } from '@/components/map/MapArt';
import { MapMotionLayer } from '@/components/map/MapMotionLayer';
import { MapViewport } from '@/components/map/MapViewport';
import {
  ModelStage,
  type ModelStageHandle,
} from '@/components/model/ModelStage';
import { placesMatching } from '@/lib/model/labels';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { registerGardenSearch } from '@/lib/webmcp';
import { pageTitle } from '@/lib/page-meta';
import { isPlainClick, parseRoutePath, routePath } from '@/lib/routes';
import {
  emptyNavigation,
  readAtlasUrl,
  writeAtlasUrl,
  gardenShareUrl,
  type AtlasNavigation,
} from '@/lib/atlas-navigation';
import {
  categoryLabels,
  gardens,
  filterOptions,
  filterGardenCatalogue,
  ILLUSTRATION_SIZES,
  illustrationSrcSet,
  mapyUrl,
  navigationUrl,
  nearestGardens,
  resultAnswer,
  tagLabels,
  thumbnailUrl,
  walkUrl,
  type Garden,
  type GardenCategory,
  type FilterId,
} from '@/lib/gardens';
import {
  type GardenVisit,
  type VisitFact,
  type VisitFactKey,
  visitCheckedAt,
  visitFacts,
} from '@/lib/garden-visits';
import { formatDate } from '@/lib/i18n';
import {
  formatDay,
  formatHours,
  nextOpening,
  schedules,
  type Clock,
} from '@/lib/today';
import {
  gardenCamera,
  gardenPoint,
  homeCamera,
  markerLift,
  project,
  type CameraState,
  type Layout,
} from '@/lib/model/camera';
import {
  countMarks,
  MY_GARDENS_KEY,
  parseMyGardens,
  toggleMark,
  type GardenMark,
  type MyGardens,
} from '@/lib/my-gardens';

const gardenCategoryIcons = {
  community: Sprout,
  'urban-farm': Tractor,
  education: School,
  courtyard: House,
  nature: Trees,
} satisfies Record<GardenCategory, typeof Sprout>;

const gardenCategoryOrder: GardenCategory[] = [
  'community',
  'urban-farm',
  'education',
  'courtyard',
  'nature',
];

/** Where the markers lie on the illustration (percent), for the phone overview. */
const gardenBounds = {
  left: Math.min(...gardens.map((garden) => garden.artPosition.x)),
  right: Math.max(...gardens.map((garden) => garden.artPosition.x)),
  top: Math.min(...gardens.map((garden) => garden.artPosition.y)),
  bottom: Math.max(...gardens.map((garden) => garden.artPosition.y)),
};

/** Where the markers stand on the still picture of the model, in screen units
 * from the middle of the stage: on a wide one and on a tall one. */
const placesFrom = (camera: (layout: Layout) => CameraState, lift?: number) =>
  Object.fromEntries(
    gardens.map(({ id }) => {
      const [wide, tall] = (['wide', 'tall'] as const).map((layout) =>
        project(camera(layout), gardenPoint(id, lift)),
      );
      return [
        id,
        {
          '--wx': wide.x.toFixed(4),
          '--wy': wide.y.toFixed(4),
          '--tx': tall.x.toFixed(4),
          '--ty': tall.y.toFixed(4),
          zIndex: Math.round(500 + wide.y * 400),
        } as CSSProperties,
      ];
    }),
  );
const overviewPlaces = placesFrom(homeCamera);
/** The same on the picture of one garden, where its pin hangs lower. */
const closePlaces = (id: string) =>
  placesFrom((layout) => gardenCamera(id, layout), markerLift(2.4));

/** The 3D model or the painted map: the visitor's choice, kept in the browser. */
type AtlasView = 'model' | 'drawing';
const VIEW_KEY = 'zahrady.view';

type SoundState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
type IntroInteractionMode = 'move' | 'resize';
type IntroGeometry = {
  left: number;
  top: number;
  width: number;
  height: number;
};
type IntroInteraction = {
  mode: IntroInteractionMode;
  pointerId: number;
  startX: number;
  startY: number;
  geometry: IntroGeometry;
};

const AUDIO_TARGET_VOLUME = 0.38;
const INTRO_VIEWPORT_MARGIN = 12;
const INTRO_MIN_WIDTH = 180;
const INTRO_MIN_HEIGHT = 120;
const INTRO_MINIMIZED_WIDTH = 104;
const INTRO_MINIMIZED_HEIGHT = 56;
const INTRO_DEFAULT_WIDTH = 396;
const INTRO_DEFAULT_HEIGHT = 346;
/** v4: earlier versions also stored automatic folding, which then stuck. */
const INTRO_STORAGE_KEY = 'prague-atlas-panel-v4';
/** A desktop window too low for the full postcard above the map. */
const LOW_WINDOW =
  '(max-height: 800px) and (min-height: 501px) and (min-width: 721px)';

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function uniqueVisitSources(visit: GardenVisit) {
  return visitFacts(visit)
    .flatMap(({ fact }) => fact.sources)
    .filter(
      (source, index, sources) =>
        sources.findIndex((candidate) => candidate.url === source.url) ===
        index,
    );
}

/** A link text whose arrow never wraps onto a line of its own: the last
 * word and the arrow stay together. */
function ArrowAfterLastWord({ text }: { text: string }) {
  const cut = text.lastIndexOf(' ') + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="link-tail">
        {text.slice(cut)} <ArrowRight />
      </span>
    </>
  );
}

/** The label each visiting fact has in the detail panel. */
const visitFactLabels = {
  special: 'special',
  hours: 'when',
  access: 'access',
  entrance: 'where',
  transport: 'transport',
  accessibility: 'accessibility',
  participation: 'participation',
} as const satisfies Record<VisitFactKey, string>;

/** Three questions whose missing answer needs no words of its own. */
const plainGaps = new Set<VisitFactKey>([
  'hours',
  'transport',
  'accessibility',
]);
const isPlainGap = (key: VisitFactKey, fact: VisitFact) =>
  fact.state === 'not-found' && plainGaps.has(key);

/** What the sources leave out, in one line instead of three. */
function UnpublishedFacts({ visit }: { visit: GardenVisit }) {
  const { t } = useLocale();
  const missing = visitFacts(visit).filter(({ key, fact }) =>
    isPlainGap(key, fact),
  );
  if (!missing.length) return null;
  const what = missing
    .map(({ key }) => t.preview[visitFactLabels[key]])
    .map((label, i) => (i ? label.toLowerCase() : label))
    .join(', ');
  return (
    <div className="visit-fact">
      <dt>{t.preview.notPublished}</dt>
      <dd data-state="not-found">{t.preview.notPublishedText(what)}</dd>
    </div>
  );
}

/** What somebody on the way needs first: is it open, where is the way in. */
function GardenPractical({
  garden,
  clock,
  planned,
}: {
  garden: Garden;
  clock: Clock | null;
  planned: string | null;
}) {
  const { locale, t } = useLocale();
  const open = openWords(garden.id, clock, planned, t);
  const next = clock && nextOpening(garden.id, clock);
  const what = next && schedules[garden.id].what?.[locale];
  const { entrance } = garden.visit;
  if (!open && !next && !entrance) return null;
  return (
    <ul className="preview-practical">
      {(open || next) && (
        <li data-open={open?.state}>
          <i aria-hidden="true" />
          <span>
            {open && <strong>{open.words}</strong>}
            {open && next && ' · '}
            {next &&
              `${next.date === clock.date ? '' : `${formatDay(next.date, locale)}, `}${formatHours(next)}${what ? ` (${what})` : ''}`}
          </span>
        </li>
      )}
      {entrance && (
        <li>
          <MapPin aria-hidden="true" />
          <span>{entrance.text[locale]}</span>
        </li>
      )}
    </ul>
  );
}

/** The atlas. `initialGardenId` is the garden of the page being built or
 * hydrated (`/zahrada/<id>/`), so its detail is already in the static HTML. */

// "Why 13 gardens?" and "About" load when a dialog is wanted: a pointer or the focus on a
// button that opens one starts the download, so a first visit does without them and
// without Base UI's dialog code (components/atlas-dialogs.tsx).
const loadAtlasDialogs = () => import('@/components/atlas-dialogs');
const AtlasDialogs = lazy(loadAtlasDialogs);
const warmDialogs = () => {
  void loadAtlasDialogs();
};

export default function Home({
  initialGardenId = '',
}: { initialGardenId?: string } = {}) {
  useEffect(registerGardenSearch, []);
  const { locale, t } = useLocale();
  const localeRef = useRef(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioFadeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const markerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const introCardRef = useRef<HTMLElement>(null);
  const mapCanvasRef = useRef<HTMLElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const introInteractionRef = useRef<IntroInteraction | null>(null);
  const introLiveGeometryRef = useRef<IntroGeometry | null>(null);
  const introTouchedRef = useRef(false);
  const [navigation, setNavigation] = useState<AtlasNavigation>(() => ({
    ...emptyNavigation,
    selectedId: initialGardenId,
  }));
  const navigationRef = useRef<AtlasNavigation>(navigation);
  const { query, selectedId, category: categoryFilter } = navigation;
  const activeFilters = useMemo(
    () => new Set(navigation.filters),
    [navigation.filters],
  );
  const [view, setView] = useState<AtlasView>('model');
  const isModel = view === 'model';
  const [listOpen, setListOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<'copied' | 'fallback' | ''>(
    '',
  );
  const [revealRequest, setRevealRequest] = useState(0);
  const [myGardens, setMyGardens] = useState<MyGardens>({});
  /** The garden whose detail text has been scrolled up to the close button. */
  const [scrolledPreview, setScrolledPreview] = useState<string | null>(null);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  // once a dialog has opened, its code stays mounted, so closing animates and returns focus
  const [dialogsMounted, setDialogsMounted] = useState(false);
  const openAbout = useCallback(() => {
    setDialogsMounted(true);
    setAboutOpen(true);
  }, []);
  const openScope = useCallback(() => {
    setDialogsMounted(true);
    setScopeOpen(true);
  }, []);
  const [soundState, setSoundState] = useState<SoundState>('idle');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [introMinimized, setIntroMinimized] = useState(false);
  const [introGeometry, setIntroGeometry] = useState<IntroGeometry | null>(
    null,
  );
  const [introInteractionMode, setIntroInteractionMode] =
    useState<IntroInteractionMode | null>(null);
  /** The hour on the slider of the model: what will be open then. */
  const [planned, setPlanned] = useState<string | null>(null);
  const clock = usePragueClock(isModel ? planned : null);
  const modelRef = useRef<ModelStageHandle>(null);
  const [modelLive, setModelLive] = useState(false);
  /** Without a signal a garden's own picture may be missing. */
  const [closeUps, setCloseUps] = useState(true);
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [postcardSlotHeight, setPostcardSlotHeight] = useState<number | null>(
    null,
  );
  const [fullscreenStatus, setFullscreenStatus] = useState<
    'on' | 'failed' | ''
  >('');

  const filteredGardens = useMemo(
    () => filterGardenCatalogue(query, navigation.filters, categoryFilter),
    [query, navigation.filters, categoryFilter],
  );

  // a district, a park or a tower the live model can fly to
  const places = useMemo(
    () => (isModel && modelLive ? placesMatching(query) : []),
    [isModel, modelLive, query],
  );
  const wanted = gardens
    .map((garden) => garden.id)
    .filter((id) => myGardens[id] === 'want');
  const walk = walkUrl(wanted);

  const selectedGarden =
    filteredGardens.find((garden) => garden.id === selectedId) ?? null;

  // The static page carries the title of its garden; keep it in step.
  useEffect(() => {
    document.title = pageTitle(locale, selectedGarden);
  }, [locale, selectedGarden]);
  const selectedVisit = selectedGarden?.visit ?? null;
  const isSoundPlaying = soundState === 'playing';
  const marks = countMarks(myGardens);
  const isMotionPaused = motionPaused || prefersReducedMotion;

  /* oxlint-disable react/react-compiler -- Browser-only preferences and URL state must be restored after SSR hydration. */
  useEffect(() => {
    const restoreLink = () => {
      const url = new URL(window.location.href);
      const next = readAtlasUrl(
        url,
        gardens.map((garden) => garden.id),
      );
      if (
        next.selectedId &&
        !filterGardenCatalogue(next.query, next.filters, next.category).some(
          (garden) => garden.id === next.selectedId,
        )
      )
        next.selectedId = '';
      navigationRef.current = next;
      setNavigation(next);
      setShareStatus('');
      if (next.query || next.filters.length || next.category) setListOpen(true);
      // The address's own language: back and forward may cross a switch.
      const routeLocale = parseRoutePath(
        url.pathname,
        gardens.map((garden) => garden.id),
      ).locale;
      const clean = writeAtlasUrl(url, next, routeLocale);
      if (clean.href !== url.href)
        window.history.replaceState(window.history.state, '', clean);
    };
    restoreLink();
    window.addEventListener('popstate', restoreLink);
    // A visitor's own choice is remembered; otherwise the postcard starts
    // folded in a low window, where the map needs the height.
    let minimized = window.matchMedia(LOW_WINDOW).matches;
    try {
      if (localStorage.getItem(VIEW_KEY) === 'drawing') setView('drawing');
      const saved = JSON.parse(
        localStorage.getItem(INTRO_STORAGE_KEY) ?? 'null',
      );
      if (typeof saved?.minimized === 'boolean') minimized = saved.minimized;
      if (
        saved?.geometry &&
        ['left', 'top', 'width', 'height'].every((key) =>
          Number.isFinite(saved.geometry[key]),
        )
      ) {
        const width = clamp(
          saved.geometry.width,
          INTRO_MIN_WIDTH,
          window.innerWidth - 24,
        );
        const height = clamp(
          saved.geometry.height,
          INTRO_MIN_HEIGHT,
          window.innerHeight - 24,
        );
        setIntroGeometry({
          width,
          height,
          left: clamp(saved.geometry.left, 12, window.innerWidth - width - 12),
          top: clamp(saved.geometry.top, 12, window.innerHeight - height - 12),
        });
      }
    } catch {
      /* Preferences are optional, including in private browsing. */
    }
    // oxlint-disable-next-line react/react-compiler -- Restore browser-only preferences after server hydration.
    setIntroMinimized(minimized);
    setPreferencesReady(true);
    return () => window.removeEventListener('popstate', restoreLink);
  }, []);
  /* oxlint-enable react/react-compiler */

  useEffect(() => {
    // Only what the visitor did is stored, never an automatic change.
    if (!preferencesReady || !introTouchedRef.current) return;
    try {
      localStorage.setItem(
        INTRO_STORAGE_KEY,
        JSON.stringify({ minimized: introMinimized, geometry: introGeometry }),
      );
    } catch {
      /* Storage can be unavailable. */
    }
  }, [introMinimized, introGeometry, preferencesReady]);

  const chooseView = useCallback((next: AtlasView) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* Storage can be unavailable; the choice then lasts for this visit. */
    }
    // the button that was pressed is gone; the focus goes to its counterpart
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          next === 'model' ? '.model-to-drawing' : '.to-model',
        )
        ?.focus({ preventScroll: true }),
    );
  }, []);

  const updateNavigation = useCallback(
    (patch: Partial<AtlasNavigation>, mode: 'push' | 'replace' = 'replace') => {
      const next = { ...navigationRef.current, ...patch };
      if (
        next.selectedId &&
        !filterGardenCatalogue(next.query, next.filters, next.category).some(
          (garden) => garden.id === next.selectedId,
        )
      )
        next.selectedId = '';
      navigationRef.current = next;
      setNavigation(next);
      setShareStatus('');
      const url = writeAtlasUrl(
        new URL(window.location.href),
        next,
        localeRef.current,
      );
      if (url.href !== window.location.href) {
        if (mode === 'push')
          window.history.pushState(window.history.state, '', url);
        else window.history.replaceState(window.history.state, '', url);
      }
    },
    [],
  );

  const selectGarden = useCallback(
    (id: string) => {
      if (id) {
        const activeElement = document.activeElement;
        if (activeElement instanceof HTMLElement)
          lastFocusRef.current = activeElement;
      }
      updateNavigation({ selectedId: id }, 'push');
      if (id)
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLButtonElement>('.preview-close')
            ?.focus({ preventScroll: true }),
        );
    },
    [updateNavigation],
  );

  // The visitor's own marks, also when they change in another tab.
  useEffect(() => {
    const read = () => {
      try {
        setMyGardens(
          parseMyGardens(
            localStorage.getItem(MY_GARDENS_KEY),
            gardens.map((garden) => garden.id),
          ),
        );
      } catch {
        /* Storage can be unavailable; the marks then last for this visit. */
      }
    };
    read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === MY_GARDENS_KEY || event.key === null) read();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function markGarden(mark: GardenMark) {
    if (!selectedGarden) return;
    const next = toggleMark(myGardens, selectedGarden.id, mark);
    setMyGardens(next);
    try {
      localStorage.setItem(MY_GARDENS_KEY, JSON.stringify(next));
    } catch {
      /* Storage can be unavailable; the marks then last for this visit. */
    }
  }

  async function shareGarden() {
    if (!selectedGarden) return;
    const url = gardenShareUrl(
      new URL(window.location.href),
      selectedGarden.id,
      locale,
    );
    // A phone has its own share sheet; elsewhere the link is copied.
    if (
      typeof navigator.share === 'function' &&
      window.matchMedia('(pointer: coarse)').matches
    ) {
      try {
        await navigator.share({ title: selectedGarden.name, url: url.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError')
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      setShareStatus('copied');
    } catch {
      setShareStatus('fallback');
    }
  }

  /** A neighbour may be hidden by the search or a filter: show the whole
   * atlas again, or its panel could not open. */
  function openNearby(id: string) {
    if (!filteredGardens.some((garden) => garden.id === id)) resetFilters();
    // the garden first opened stays the place the focus returns to
    const returnTarget = lastFocusRef.current;
    selectGarden(id);
    lastFocusRef.current = returnTarget;
  }

  function resetFilters() {
    updateNavigation({ query: '', filters: [], category: null });
  }

  const cancelAudioFade = useCallback(() => {
    if (audioFadeTimerRef.current !== null) {
      clearInterval(audioFadeTimerRef.current);
      audioFadeTimerRef.current = null;
    }
  }, []);

  const fadeAudio = useCallback(
    (
      audio: HTMLAudioElement,
      targetVolume: number,
      duration: number,
      onComplete?: () => void,
    ) => {
      cancelAudioFade();
      const startVolume = audio.volume;
      const startTime = performance.now();

      audioFadeTimerRef.current = setInterval(() => {
        const progress = Math.min(
          (performance.now() - startTime) / duration,
          1,
        );
        const eased = 1 - (1 - progress) ** 3;
        audio.volume = startVolume + (targetVolume - startVolume) * eased;

        if (progress >= 1) {
          cancelAudioFade();
          onComplete?.();
        }
      }, 16);
    },
    [cancelAudioFade],
  );

  const pauseSound = useCallback(
    (audio: HTMLAudioElement) => {
      setSoundState('paused');
      fadeAudio(audio, 0, 240, () => {
        audio.pause();
        audio.volume = AUDIO_TARGET_VOLUME;
      });
    },
    [fadeAudio],
  );

  useEffect(() => cancelAudioFade, [cancelAudioFade]);

  // The soundscape starts only when the visitor presses the sound button:
  // no autoplay and no start on the first click anywhere on the page.

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setPrefersReducedMotion(preference.matches);
    syncPreference();
    preference.addEventListener('change', syncPreference);
    return () => preference.removeEventListener('change', syncPreference);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const isFullscreen = document.fullscreenElement === mapCanvasRef.current;
      setMapFullscreen(isFullscreen);
      setFullscreenStatus(isFullscreen ? 'on' : '');
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    syncFullscreen();
    return () =>
      document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      const audio = audioRef.current;
      if (document.hidden && audio && !audio.paused) pauseSound(audio);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [pauseSound]);

  useEffect(() => {
    introLiveGeometryRef.current = introGeometry;
  }, [introGeometry]);

  useEffect(() => {
    const card = introCardRef.current;
    if (!card || introMinimized || introGeometry) return;
    const measure = () => {
      const height = Math.round(card.getBoundingClientRect().height);
      if (height > 0) setPostcardSlotHeight(height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [introMinimized, introGeometry]);

  const onModelState = useCallback(
    (state: string) => setModelLive(state === 'live'),
    [],
  );
  const getMarkers = useCallback(() => markerRefs.current, []);
  const showMap = useCallback(() => setMapLoaded(true), []);

  useEffect(() => {
    function keepIntroInViewport() {
      setIntroGeometry((current) => {
        if (!current) return current;

        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const width = introMinimized
          ? INTRO_MINIMIZED_WIDTH
          : clamp(
              current.width,
              Math.min(INTRO_MIN_WIDTH, viewportWidth - 24),
              viewportWidth - 24,
            );
        const height = introMinimized
          ? INTRO_MINIMIZED_HEIGHT
          : clamp(
              current.height,
              Math.min(INTRO_MIN_HEIGHT, viewportHeight - 24),
              viewportHeight - 24,
            );

        return {
          left: clamp(
            current.left,
            INTRO_VIEWPORT_MARGIN,
            viewportWidth - width - INTRO_VIEWPORT_MARGIN,
          ),
          top: clamp(
            current.top,
            INTRO_VIEWPORT_MARGIN,
            viewportHeight - height - INTRO_VIEWPORT_MARGIN,
          ),
          width: introMinimized ? current.width : width,
          height: introMinimized ? current.height : height,
        };
      });
    }

    keepIntroInViewport();
    window.addEventListener('resize', keepIntroInViewport);
    return () => window.removeEventListener('resize', keepIntroInViewport);
  }, [introMinimized]);

  function toggleFilter(filterId: FilterId) {
    const next = new Set(navigationRef.current.filters);
    if (next.has(filterId)) next.delete(filterId);
    else next.add(filterId);
    updateNavigation({ filters: [...next] });
  }

  async function toggleSound() {
    const audio = audioRef.current;
    if (!audio) return;

    if (soundState === 'loading' || !audio.paused) {
      pauseSound(audio);
      return;
    }

    cancelAudioFade();
    audio.volume = 0;
    setSoundState('loading');

    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setSoundState('error');
    }
  }

  const closePreview = useCallback(() => {
    const closingId = selectedId;
    const returnTarget = lastFocusRef.current;
    selectGarden('');
    requestAnimationFrame(() => {
      const focusTarget = returnTarget?.isConnected
        ? returnTarget
        : markerRefs.current[closingId];
      focusTarget?.focus({ preventScroll: true });
      lastFocusRef.current = null;
    });
  }, [selectedId, selectGarden]);

  useEffect(() => {
    if (!selectedGarden || scopeOpen || aboutOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePreview();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [selectedGarden, scopeOpen, aboutOpen, closePreview]);

  function readIntroGeometry() {
    const card = introCardRef.current;
    if (!card) return null;

    const rect = card.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: introMinimized
        ? (introGeometry?.width ?? INTRO_DEFAULT_WIDTH)
        : rect.width,
      height: introMinimized
        ? (introGeometry?.height ?? INTRO_DEFAULT_HEIGHT)
        : rect.height,
    };
  }

  function beginIntroInteraction(
    event: ReactPointerEvent<HTMLButtonElement>,
    mode: IntroInteractionMode,
  ) {
    if (mode === 'resize' && introMinimized) return;

    const geometry = readIntroGeometry();
    if (!geometry) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    introInteractionRef.current = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      geometry,
    };
    introLiveGeometryRef.current = geometry;
    setIntroGeometry(geometry);
    setIntroInteractionMode(mode);
  }

  function paintIntroGeometry(geometry: IntroGeometry) {
    const card = introCardRef.current;
    if (!card) return;

    introLiveGeometryRef.current = geometry;
    card.style.left = `${geometry.left}px`;
    card.style.top = `${geometry.top}px`;
    if (!introMinimized) {
      card.style.width = `${geometry.width}px`;
      card.style.height = `${geometry.height}px`;
    }
  }

  function updateIntroInteraction(event: ReactPointerEvent<HTMLButtonElement>) {
    const interaction = introInteractionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;

    event.preventDefault();
    const deltaX = event.clientX - interaction.startX;
    const deltaY = event.clientY - interaction.startY;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (interaction.mode === 'move') {
      const renderedWidth = introMinimized
        ? INTRO_MINIMIZED_WIDTH
        : interaction.geometry.width;
      const renderedHeight = introMinimized
        ? INTRO_MINIMIZED_HEIGHT
        : interaction.geometry.height;

      paintIntroGeometry({
        ...interaction.geometry,
        left: clamp(
          interaction.geometry.left + deltaX,
          INTRO_VIEWPORT_MARGIN,
          viewportWidth - renderedWidth - INTRO_VIEWPORT_MARGIN,
        ),
        top: clamp(
          interaction.geometry.top + deltaY,
          INTRO_VIEWPORT_MARGIN,
          viewportHeight - renderedHeight - INTRO_VIEWPORT_MARGIN,
        ),
      });
      return;
    }

    const maxWidth = Math.max(
      Math.min(INTRO_MIN_WIDTH, viewportWidth - 24),
      viewportWidth - interaction.geometry.left - INTRO_VIEWPORT_MARGIN,
    );
    const maxHeight = Math.max(
      Math.min(INTRO_MIN_HEIGHT, viewportHeight - 24),
      viewportHeight - interaction.geometry.top - INTRO_VIEWPORT_MARGIN,
    );

    paintIntroGeometry({
      ...interaction.geometry,
      width: clamp(
        interaction.geometry.width + deltaX,
        Math.min(INTRO_MIN_WIDTH, maxWidth),
        maxWidth,
      ),
      height: clamp(
        interaction.geometry.height + deltaY,
        Math.min(INTRO_MIN_HEIGHT, maxHeight),
        maxHeight,
      ),
    });
  }

  function endIntroInteraction(event: ReactPointerEvent<HTMLButtonElement>) {
    const interaction = introInteractionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (introLiveGeometryRef.current) {
      introTouchedRef.current = true;
      setIntroGeometry(introLiveGeometryRef.current);
    }
    introInteractionRef.current = null;
    setIntroInteractionMode(null);
  }

  function adjustIntroWithKeyboard(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    mode: IntroInteractionMode,
  ) {
    if (mode === 'resize' && introMinimized) return;

    const direction = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!direction) return;

    const geometry = readIntroGeometry();
    if (!geometry) return;

    event.preventDefault();
    introTouchedRef.current = true;
    const step = event.shiftKey ? 24 : 8;
    const [horizontal, vertical] = direction;

    if (mode === 'move') {
      const renderedWidth = introMinimized
        ? INTRO_MINIMIZED_WIDTH
        : geometry.width;
      const renderedHeight = introMinimized
        ? INTRO_MINIMIZED_HEIGHT
        : geometry.height;

      setIntroGeometry({
        ...geometry,
        left: clamp(
          geometry.left + horizontal * step,
          INTRO_VIEWPORT_MARGIN,
          window.innerWidth - renderedWidth - INTRO_VIEWPORT_MARGIN,
        ),
        top: clamp(
          geometry.top + vertical * step,
          INTRO_VIEWPORT_MARGIN,
          window.innerHeight - renderedHeight - INTRO_VIEWPORT_MARGIN,
        ),
      });
      return;
    }

    const maxWidth = window.innerWidth - geometry.left - INTRO_VIEWPORT_MARGIN;
    const maxHeight = window.innerHeight - geometry.top - INTRO_VIEWPORT_MARGIN;
    setIntroGeometry({
      ...geometry,
      width: clamp(
        geometry.width + horizontal * step,
        Math.min(INTRO_MIN_WIDTH, maxWidth),
        maxWidth,
      ),
      height: clamp(
        geometry.height + vertical * step,
        Math.min(INTRO_MIN_HEIGHT, maxHeight),
        maxHeight,
      ),
    });
  }

  const introStyle = introGeometry
    ? ({
        left: `${introGeometry.left}px`,
        top: `${introGeometry.top}px`,
        ...(!introMinimized && {
          width: `${introGeometry.width}px`,
          height: `${introGeometry.height}px`,
        }),
      } as CSSProperties)
    : undefined;

  async function toggleMapFullscreen() {
    const map = mapCanvasRef.current;
    if (!map) return;

    try {
      if (document.fullscreenElement === map) await document.exitFullscreen();
      else await map.requestFullscreen();
    } catch {
      setFullscreenStatus('failed');
    }
  }

  const categoryLegend = (
    <fieldset className="map-legend intro-legend">
      <legend className="sr-only">{t.intro.legendLabel}</legend>
      <div className="legend-heading">
        <Flower2 aria-hidden="true" />
        <strong>{t.intro.legendTitle}</strong>
      </div>
      <ul>
        {gardenCategoryOrder.map((categoryId) => {
          const CategoryIcon = gardenCategoryIcons[categoryId];
          const count = gardens.filter(
            (garden) => garden.category === categoryId,
          ).length;

          return (
            <li key={categoryId}>
              <button
                type="button"
                className="legend-filter"
                aria-pressed={categoryFilter === categoryId}
                // read as "Community garden, 6 places", not "garden6"
                aria-label={`${categoryLabels[categoryId][locale]}, ${t.header.placesCount(count)}`}
                onClick={() =>
                  updateNavigation({
                    category: categoryFilter === categoryId ? null : categoryId,
                  })
                }
              >
                <span
                  className={`legend-symbol marker-${categoryId}`}
                  aria-hidden="true"
                >
                  <CategoryIcon />
                </span>
                <span>{categoryLabels[categoryId][locale]}</span>{' '}
                <small>{count}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="atlas-note">
        {isModel ? t.model.legendNote : t.intro.note}
      </p>
    </fieldset>
  );

  const modelPlaces =
    selectedGarden && !modelLive && closeUps
      ? closePlaces(selectedGarden.id)
      : overviewPlaces;
  const gardenMarkers = (
    <fieldset className="garden-markers">
      <legend className="sr-only">{t.map.markersLegend}</legend>
      {filteredGardens.map((garden) => {
        const isSelected = selectedId === garden.id;
        const position = garden.artPosition;
        const mark = myGardens[garden.id];
        const CategoryIcon = gardenCategoryIcons[garden.category];
        const open = openWords(garden.id, clock, planned, t);

        return (
          <button
            key={garden.id}
            data-open={open?.state}
            ref={(node) => {
              markerRefs.current[garden.id] = node;
            }}
            type="button"
            data-garden={garden.id}
            className={`garden-marker marker-${garden.category}${
              isSelected ? ' is-selected' : ''
            }`}
            style={
              isModel
                ? modelPlaces[garden.id]
                : { left: `${position.x}%`, top: `${position.y}%` }
            }
            onClick={() => selectGarden(garden.id)}
            aria-label={`${t.map.markerLabel(
              garden.name,
              garden.district,
              categoryLabels[garden.category][locale],
            )}${open ? `, ${open.words}` : ''}${
              mark
                ? `, ${mark === 'been' ? t.map.markBeen : t.map.markWant}`
                : ''
            }`}
            aria-pressed={isSelected}
          >
            <span className="marker-aura" aria-hidden="true" />
            <span className="marker-core" aria-hidden="true">
              <CategoryIcon />
            </span>
            {mark && (
              <span className={`marker-mark is-${mark}`} aria-hidden="true">
                {mark === 'been' ? <Check /> : <Bookmark />}
              </span>
            )}
            <span className="marker-label">
              <strong>{garden.name}</strong>{' '}
              <small>
                {garden.district} · {categoryLabels[garden.category][locale]}
              </small>
            </span>
          </button>
        );
      })}
    </fieldset>
  );

  const introCard = (
    <aside
      className={`intro-card${introMinimized ? ' is-minimized' : ''}${
        introGeometry && (selectedGarden || filtersOpen || listOpen)
          ? ' is-quiet'
          : ''
      }${preferencesReady ? ' is-ready' : ''}${
        introGeometry ? ' is-positioned' : ''
      }${introInteractionMode ? ` is-${introInteractionMode}` : ''}`}
      ref={introCardRef}
      style={introStyle}
      aria-label={t.intro.label}
    >
      <span className="sr-only" id="intro-controls-help">
        {t.intro.controlsHelp}
      </span>
      <button
        className="intro-drag-handle"
        type="button"
        onPointerDown={(event) => beginIntroInteraction(event, 'move')}
        onPointerMove={updateIntroInteraction}
        onPointerUp={endIntroInteraction}
        onPointerCancel={endIntroInteraction}
        onLostPointerCapture={endIntroInteraction}
        onKeyDown={(event) => adjustIntroWithKeyboard(event, 'move')}
        aria-label={t.intro.move}
        aria-describedby="intro-controls-help"
        title={t.intro.moveShort}
      >
        <Move />
      </button>
      <button
        id="intro-postcard"
        className="intro-postcard"
        type="button"
        onClick={openAbout}
        onPointerEnter={warmDialogs}
        onFocus={warmDialogs}
        aria-label={t.intro.openStory}
        tabIndex={introMinimized ? -1 : 0}
      >
        <span className="intro-visual" aria-hidden="true">
          <Image src="/zahrady-prahy-postcard.webp" alt="" fill sizes="396px" />
        </span>
      </button>
      <button
        className="intro-minimize"
        type="button"
        onClick={() => {
          introTouchedRef.current = true;
          setIntroMinimized((minimized) => !minimized);
        }}
        aria-label={introMinimized ? t.intro.expand : t.intro.minimize}
        aria-expanded={!introMinimized}
        aria-controls="intro-postcard"
      >
        {introMinimized ? <Maximize2 /> : <Minimize2 />}
      </button>
      {!introMinimized && (
        <button
          className="intro-resize-handle"
          type="button"
          onPointerDown={(event) => beginIntroInteraction(event, 'resize')}
          onPointerMove={updateIntroInteraction}
          onPointerUp={endIntroInteraction}
          onPointerCancel={endIntroInteraction}
          onLostPointerCapture={endIntroInteraction}
          onKeyDown={(event) => adjustIntroWithKeyboard(event, 'resize')}
          aria-label={t.intro.resize}
          aria-describedby="intro-controls-help"
          title={t.intro.resizeShort}
        >
          <MoveDiagonal2 />
        </button>
      )}
      {!introMinimized && categoryLegend}
    </aside>
  );

  return (
    <main className={`map-experience${isModel ? ' is-model' : ''}`}>
      <a
        className="skip-link"
        href="#garden-list"
        onClick={() => {
          setListOpen(true);
          if (selectedGarden) setRevealRequest((request) => request + 1);
        }}
      >
        {t.skipLink}
      </a>

      <div className="gallery-caption" id="top">
        <div>
          <h1>{t.caption.title}</h1>
          <p>{t.caption.subtitle}</p>
          <OpenToday
            clock={clock}
            planned={planned}
            onOpen={() => {
              resetFilters();
              setListOpen(true);
            }}
          />
        </div>
        {!isModel && (
          <div
            className="gallery-postcard-slot"
            style={
              postcardSlotHeight ? { minHeight: postcardSlotHeight } : undefined
            }
          >
            {introCard}
          </div>
        )}
        <button
          className="gallery-seal"
          type="button"
          onClick={openAbout}
          onPointerEnter={warmDialogs}
          onFocus={warmDialogs}
          aria-label={t.caption.about}
        >
          <Leaf aria-hidden="true" />
        </button>
      </div>

      <section
        ref={mapCanvasRef}
        className={`map-canvas${selectedGarden ? ' has-selection' : ''}${
          filtersOpen ? ' filters-open' : ''
        }${mapFullscreen ? ' is-map-fullscreen' : ''}`}
        aria-label={isModel ? t.model.canvasLabel : t.map.canvasLabel}
      >
        <header className="map-header">
          <a
            className="brand"
            href={routePath({ locale, gardenId: '' })}
            aria-label={t.header.home}
            onClick={(event) => {
              // the atlas itself: close an open garden and go to the top
              if (!isPlainClick(event)) return;
              event.preventDefault();
              if (navigationRef.current.selectedId) selectGarden('');
              document.getElementById('top')?.scrollIntoView();
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <Leaf />
            </span>
            <span>
              <strong>{t.header.brand}</strong>
              <small>{t.header.brandSub}</small>
            </span>
          </a>

          <search className="search-shell">
            <Search aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => {
                updateNavigation({ query: event.target.value.slice(0, 200) });
                setListOpen(true);
                if (selectedGarden) setRevealRequest((request) => request + 1);
              }}
              placeholder={t.header.searchPlaceholder}
              aria-label={t.header.searchLabel}
            />
            {query ? (
              <button
                className="clear-search"
                type="button"
                onClick={() => updateNavigation({ query: '' })}
                aria-label={t.header.clearSearch}
              >
                <X />
              </button>
            ) : (
              <span className="search-count">
                {t.header.placesCount(filteredGardens.length)}
              </span>
            )}
          </search>

          <div className="header-actions">
            <LanguageSwitcher gardenId={selectedId} />
            <Button
              className="glass-button"
              variant="outline"
              size="lg"
              aria-expanded={listOpen}
              aria-controls="garden-list"
              aria-label={listOpen ? t.header.listClose : t.header.listOpen}
              onClick={() => {
                setListOpen((open) => !open);
                if (selectedGarden) setRevealRequest((request) => request + 1);
              }}
            >
              <List />
              <span>{t.header.list}</span>
            </Button>
            <button
              className={`header-sound is-${soundState}`}
              type="button"
              onClick={toggleSound}
              aria-label={isSoundPlaying ? t.sound.pause : t.sound.play}
              aria-pressed={isSoundPlaying}
              aria-busy={soundState === 'loading'}
              title={isSoundPlaying ? t.sound.pauseShort : t.sound.playShort}
            >
              <Music2 className="sound-note" aria-hidden="true" />
              <span className="sound-action" aria-hidden="true">
                {soundState === 'loading' ? (
                  <LoaderCircle className="sound-loader" />
                ) : isSoundPlaying ? (
                  <Pause />
                ) : (
                  <Play />
                )}
              </span>
            </button>
            {/* Phones hide the postcard and the seal, so "About the map" lives here there. */}
            <button
              className="header-about"
              type="button"
              onClick={openAbout}
              onPointerEnter={warmDialogs}
              onFocus={warmDialogs}
              aria-label={t.caption.about}
              title={t.caption.about}
            >
              <Info aria-hidden="true" />
            </button>
            {/* The instrumental soundscape contains no spoken word, so there is nothing to caption. */}
            {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
            <audio
              ref={audioRef}
              loop
              preload="none"
              onPlaying={() => {
                setSoundState('playing');
                const audio = audioRef.current;
                if (audio) fadeAudio(audio, AUDIO_TARGET_VOLUME, 720);
              }}
              onWaiting={() => {
                if (!audioRef.current?.paused) setSoundState('loading');
              }}
              onStalled={() => {
                if (!audioRef.current?.paused) setSoundState('loading');
              }}
              onPause={() =>
                setSoundState((state) => (state === 'error' ? state : 'paused'))
              }
              onError={() => setSoundState('error')}
            >
              <source src="/audio/zahrady-nad-vltavou.m4a" type="audio/mp4" />
              <source src="/audio/zahrady-nad-vltavou.mp3" type="audio/mpeg" />
            </audio>
            <output className="sr-only" aria-live="polite">
              {soundState === 'loading'
                ? t.sound.loading
                : soundState === 'error'
                  ? t.sound.error
                  : isSoundPlaying
                    ? t.sound.playing
                    : ''}
            </output>
            <Button
              className="glass-button"
              variant="outline"
              size="lg"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="garden-filters"
              aria-label={t.header.filtersLabel(activeFilters.size)}
            >
              <SlidersHorizontal />
              <span>{t.header.filters}</span>{' '}
              {activeFilters.size > 0 && (
                <span className="active-filter-count">
                  {activeFilters.size}
                </span>
              )}
            </Button>
            <Button
              className="scope-button"
              size="lg"
              onClick={openScope}
              onPointerEnter={warmDialogs}
              onFocus={warmDialogs}
              aria-label={t.header.scope}
              title={t.header.scopeLabel}
            >
              <Sprout />
              <span>{t.header.scope}</span>
            </Button>
          </div>
        </header>

        <div
          className={`filter-tray${filtersOpen ? ' is-open' : ''}`}
          id="garden-filters"
          aria-hidden={!filtersOpen}
        >
          <span className="filter-title">{t.filterTray.title}</span>
          {filterOptions.map((option) => {
            const isActive = activeFilters.has(option.id);
            return (
              <button
                key={option.id}
                type="button"
                className={isActive ? 'is-active' : undefined}
                onClick={() => toggleFilter(option.id)}
                aria-pressed={isActive}
                tabIndex={filtersOpen ? 0 : -1}
              >
                {isActive && <Check />}
                {option.label[locale]}
              </button>
            );
          })}
          {/* the legend of the model, where the window has no room for it */}
          <div className="filter-kinds">
            <span className="filter-title">{t.filterTray.kinds}</span>
            {gardenCategoryOrder.map((id) => {
              const CategoryIcon = gardenCategoryIcons[id];
              const isActive = categoryFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={isActive ? 'is-active' : undefined}
                  aria-pressed={isActive}
                  tabIndex={filtersOpen ? 0 : -1}
                  onClick={() =>
                    updateNavigation({ category: isActive ? null : id })
                  }
                >
                  <span className={`legend-symbol marker-${id}`}>
                    <CategoryIcon aria-hidden="true" />
                  </span>
                  {categoryLabels[id][locale]}
                </button>
              );
            })}
          </div>
          {(activeFilters.size > 0 || categoryFilter) && (
            <button
              className="clear-filters"
              type="button"
              onClick={() => updateNavigation({ filters: [], category: null })}
              tabIndex={filtersOpen ? 0 : -1}
            >
              {t.filterTray.clearAll}
            </button>
          )}
        </div>

        <section
          className="garden-directory"
          id="garden-list"
          aria-label={t.directory.label}
          hidden={!listOpen}
        >
          <div className="directory-heading">
            <div>
              <span className="directory-eyebrow">{t.directory.eyebrow}</span>
              <h2>{t.directory.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setListOpen(false)}
              aria-label={t.directory.close}
            >
              <X />
            </button>
          </div>
          <p className="directory-summary" aria-live="polite">
            {t.directory.summary(filteredGardens.length, gardens.length)}
            {categoryFilter
              ? ` · ${categoryLabels[categoryFilter][locale]}`
              : ''}
          </p>
          {(marks.been > 0 || marks.want > 0) && (
            <p className="directory-marks">
              {t.directory.marks(marks.been, marks.want, gardens.length)}
            </p>
          )}
          {walk && !query && (
            <p className="directory-route">
              <a href={walk} target="_blank" rel="noreferrer">
                <ArrowAfterLastWord text={t.directory.route(wanted.length)} />
              </a>
              <small>{t.directory.routeNote}</small>
            </p>
          )}
          {places.length > 0 && (
            <div className="directory-places">
              <strong>{t.directory.places}</strong>
              {places.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => {
                    if (selectedGarden) selectGarden('');
                    if (window.matchMedia('(max-width: 720px)').matches)
                      setListOpen(false);
                    modelRef.current?.goTo(place);
                  }}
                >
                  <MapPin aria-hidden="true" /> {place.name[locale]}
                </button>
              ))}
            </div>
          )}
          {listOpen && !query && !categoryFilter && !activeFilters.size && (
            <TodayBoard
              clock={clock}
              planned={planned}
              onSelect={selectGarden}
            />
          )}
          {(query || categoryFilter || activeFilters.size > 0) && (
            <button
              className="text-action"
              type="button"
              onClick={resetFilters}
            >
              {t.empty.reset}
            </button>
          )}
          <ul>
            {filteredGardens.map((garden) => {
              const open = openWords(garden.id, clock, planned, t);
              const answer = resultAnswer(
                garden,
                query,
                navigation.filters,
                locale,
              );
              return (
                <li key={garden.id}>
                  <a
                    href={routePath({ locale, gardenId: garden.id })}
                    aria-current={selectedId === garden.id ? 'page' : undefined}
                    onClick={(event) => {
                      if (!isPlainClick(event)) return;
                      event.preventDefault();
                      selectGarden(garden.id);
                    }}
                  >
                    <span className="directory-image">
                      <Image
                        src={thumbnailUrl(garden)}
                        alt=""
                        fill
                        sizes="56px"
                      />
                    </span>
                    <span>
                      <strong lang="cs">{garden.name}</strong>
                      <small>
                        {garden.district} · {garden.area[locale]}
                        {myGardens[garden.id] && (
                          <>
                            {' · '}
                            {myGardens[garden.id] === 'been'
                              ? t.map.markBeen
                              : t.map.markWant}
                          </>
                        )}
                      </small>
                      {open && (
                        <small
                          className="directory-open"
                          data-open={open.state}
                        >
                          <i aria-hidden="true" /> {open.words}
                        </small>
                      )}
                      {answer && (
                        <small className="directory-answer">
                          {answer.before}
                          {answer.found && <mark>{answer.found}</mark>}
                          {answer.after}
                        </small>
                      )}
                    </span>
                    <ArrowRight />
                  </a>
                </li>
              );
            })}
          </ul>
          {filteredGardens.length === 0 && places.length === 0 && (
            <p>{t.directory.noMatch}</p>
          )}
          <p className="directory-footnote">{t.directory.footnote}</p>
        </section>

        {isModel ? (
          <ModelStage
            ref={modelRef}
            onStateChange={onModelState}
            closeUps={closeUps}
            onCloseUpMissing={() => setCloseUps(false)}
            onTimeChange={setPlanned}
            selectedId={selectedGarden?.id ?? ''}
            listOpen={listOpen}
            revealRequest={revealRequest}
            motionPaused={motionPaused}
            onMotionPausedChange={setMotionPaused}
            reducedMotion={prefersReducedMotion}
            isFullscreen={mapFullscreen}
            onToggleFullscreen={toggleMapFullscreen}
            onSelect={selectGarden}
            onDrawing={() => chooseView('drawing')}
            markers={getMarkers}
            legend={
              <aside className="model-legend" aria-label={t.intro.legendLabel}>
                {categoryLegend}
              </aside>
            }
          >
            {gardenMarkers}
          </ModelStage>
        ) : (
          <MapViewport
            focusTarget={
              selectedGarden
                ? { id: selectedGarden.id, ...selectedGarden.artPosition }
                : undefined
            }
            gardenBounds={gardenBounds}
            revealRequest={revealRequest}
            isFullscreen={mapFullscreen}
            onToggleFullscreen={toggleMapFullscreen}
            controls={
              <>
                <button
                  className="motion-toggle"
                  type="button"
                  onClick={() => setMotionPaused((paused) => !paused)}
                  disabled={prefersReducedMotion}
                  aria-pressed={
                    prefersReducedMotion ? undefined : isMotionPaused
                  }
                  aria-label={
                    prefersReducedMotion
                      ? t.footer.motionSystem
                      : t.footer.motionPause
                  }
                  title={
                    prefersReducedMotion
                      ? t.footer.motionSystemTitle
                      : isMotionPaused
                        ? t.footer.motionResume
                        : t.footer.motionPause
                  }
                >
                  {isMotionPaused ? <Play /> : <Pause />}
                </button>
                <button
                  className="to-model"
                  type="button"
                  onClick={() => chooseView('model')}
                  aria-label={t.model.toModel}
                  title={t.model.toModel}
                >
                  <Box />
                </button>
              </>
            }
          >
            {!mapLoaded && (
              // a 1.5 kB placeholder while the map loads
              <img
                className="map-art-placeholder"
                src="/map/prague-storybook-vltava-v6-placeholder.webp"
                alt=""
                aria-hidden="true"
              />
            )}
            <MapArt alt={t.map.artAlt} onReady={showMap} />
            <div className="map-wash" aria-hidden="true" />
            <div className="paper-grain" aria-hidden="true" />
            <MapMotionLayer
              paused={isMotionPaused}
              quiet={Boolean(selectedGarden) || filtersOpen}
              ready={mapLoaded}
            />

            {gardenMarkers}
          </MapViewport>
        )}

        {!isModel && !mapLoaded && (
          <output className="map-loading">
            <LoaderCircle aria-hidden="true" /> {t.map.loading}
          </output>
        )}

        <output className="sr-only" aria-live="polite">
          {fullscreenStatus === 'on'
            ? t.map.fullscreenOn
            : fullscreenStatus === 'failed'
              ? t.map.fullscreenFailed
              : ''}
        </output>

        {filteredGardens.length === 0 && places.length === 0 && (
          <output className="empty-state" aria-live="polite">
            <Sprout aria-hidden="true" />
            <strong>{t.empty.title}</strong>
            <span>{t.empty.hint}</span>
            <button
              type="button"
              className="text-action"
              onClick={resetFilters}
            >
              {t.empty.reset}
            </button>
          </output>
        )}

        {selectedGarden && (
          <aside
            key={selectedGarden.id}
            className={`garden-preview${
              scrolledPreview === selectedGarden.id ? ' is-scrolled' : ''
            }`}
            aria-live="polite"
            aria-label={selectedGarden.name}
          >
            <button
              className="preview-close"
              type="button"
              onClick={closePreview}
              aria-label={t.preview.close}
            >
              <X />
            </button>
            <div
              className="preview-scroll"
              onScroll={(event) => {
                // Once the text reaches the close button, a bar fades in
                // behind the button so it never sits on top of the text.
                const picture = event.currentTarget.querySelector<HTMLElement>(
                  '.preview-illustration',
                );
                const reached =
                  event.currentTarget.scrollTop >
                  (picture?.offsetHeight ?? 0) - 68;
                setScrolledPreview(reached ? selectedGarden.id : null);
              }}
            >
              <div className="preview-bar" />
              <div className="preview-illustration">
                <Image
                  src={selectedGarden.illustration}
                  srcSet={illustrationSrcSet(selectedGarden)}
                  sizes={ILLUSTRATION_SIZES}
                  alt={t.preview.illustrationAlt(selectedGarden.name)}
                  fill
                />
                <span className="preview-glyph">
                  <Leaf />
                </span>
                <span className="illustration-caption">
                  {t.preview.illustrationCaption}
                </span>
              </div>
              <div className="preview-body">
                <div className="preview-meta">
                  <span>
                    <MapPin /> {selectedGarden.district}
                  </span>
                  <span className="verified-dot">
                    {selectedGarden.locationStatus?.[locale] ??
                      t.preview.publicSource}
                  </span>
                </div>
                <h2 lang="cs">{selectedGarden.name}</h2>
                {locale !== 'cs' && selectedGarden.gloss && (
                  <p className="preview-gloss">{selectedGarden.gloss}</p>
                )}
                <GardenPractical
                  garden={selectedGarden}
                  clock={clock}
                  planned={planned}
                />
                <button
                  type="button"
                  className="reveal-garden"
                  onClick={() => setRevealRequest((request) => request + 1)}
                >
                  <MapPin />{' '}
                  {isModel ? t.model.showOnModel : t.preview.showOnMap}
                </button>
                <p>{selectedGarden.description[locale]}</p>
                <ul className="tag-list" aria-label={t.preview.tagsLabel}>
                  {selectedGarden.tags.map((tag) => (
                    <li key={tag}>{tagLabels[tag][locale]}</li>
                  ))}
                </ul>
                <fieldset className="garden-marks">
                  <legend className="sr-only">{t.preview.marksLabel}</legend>
                  <button
                    type="button"
                    aria-pressed={myGardens[selectedGarden.id] === 'want'}
                    onClick={() => markGarden('want')}
                  >
                    <Bookmark /> {t.preview.want}
                  </button>
                  <button
                    type="button"
                    aria-pressed={myGardens[selectedGarden.id] === 'been'}
                    onClick={() => markGarden('been')}
                  >
                    <Check /> {t.preview.been}
                  </button>
                </fieldset>
                {selectedVisit && (
                  <div className="visit-note">
                    <div className="visit-note-heading">
                      <strong>{t.preview.visit}</strong>
                      <span>
                        {t.preview.sourcesChecked(
                          formatDate(visitCheckedAt(selectedVisit), locale),
                        )}
                      </span>
                    </div>
                    <dl className="visit-facts">
                      {visitFacts(selectedVisit)
                        .filter(({ key, fact }) => !isPlainGap(key, fact))
                        .map(({ key, fact }) => (
                          <div className="visit-fact" key={key}>
                            <dt>{t.preview[visitFactLabels[key]]}</dt>
                            <dd data-state={fact.state}>
                              {fact.text[locale]}
                              {fact.appliesTo && (
                                <small>{fact.appliesTo[locale]}</small>
                              )}
                              <PastSeasonNote fact={fact} />
                              {key === 'hours' && (
                                <OpeningNote gardenId={selectedGarden.id} />
                              )}
                            </dd>
                          </div>
                        ))}
                      <UnpublishedFacts visit={selectedVisit} />
                    </dl>
                    <p className="visit-disclaimer">
                      {isModel ? t.model.disclaimer : t.preview.disclaimer}
                      {selectedGarden.locationStatus
                        ? t.preview.disclaimerAlsoApprox
                        : ''}
                      .
                    </p>
                    <div className="visit-sources">
                      {uniqueVisitSources(selectedVisit).map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ArrowAfterLastWord text={source.label[locale]} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                <section className="nearby" aria-labelledby="nearby-title">
                  <h3 id="nearby-title">{t.preview.nearby}</h3>
                  <ul>
                    {nearestGardens(selectedGarden).map(
                      ({ garden, km, approximate }) => (
                        <li key={garden.id}>
                          <a
                            href={routePath({ locale, gardenId: garden.id })}
                            onClick={(event) => {
                              if (!isPlainClick(event)) return;
                              event.preventDefault();
                              openNearby(garden.id);
                            }}
                          >
                            <span lang="cs">{garden.name}</span>
                            <small>{t.preview.distance(km, approximate)}</small>
                          </a>
                        </li>
                      ),
                    )}
                  </ul>
                  <p>{t.preview.nearbyNote}</p>
                </section>
                <div className="preview-actions">
                  <a
                    className="preview-button"
                    href={navigationUrl(selectedGarden)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t.preview.openInMapLabel}
                  >
                    <Navigation /> {t.preview.openInMap}
                  </a>
                  <a
                    className="preview-button"
                    href={mapyUrl(selectedGarden)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t.preview.openInMapyLabel}
                  >
                    {t.preview.openInMapy}
                  </a>
                  <button
                    type="button"
                    className="share-button"
                    onClick={shareGarden}
                    aria-label={t.preview.share}
                  >
                    <Share2 />
                  </button>
                </div>
                <output className="share-feedback" aria-live="polite">
                  {shareStatus === 'copied'
                    ? t.preview.shareCopied
                    : shareStatus === 'fallback'
                      ? t.preview.shareFallback
                      : ''}
                </output>
                <a
                  className="source-link"
                  href={selectedGarden.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.preview.sourceLink} <ArrowRight />
                </a>
                <button
                  type="button"
                  className="source-link print-link"
                  onClick={() => window.print()}
                >
                  {t.preview.print} <Printer />
                </button>
              </div>
            </div>
          </aside>
        )}

        <footer className="map-footer">
          <output className="result-count">
            <i aria-hidden="true" />{' '}
            {t.footer.count(filteredGardens.length, gardens.length)}
          </output>
          <div className="footer-meta">
            <a
              className="prototype-note"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              <span className="osm-full">{t.footer.osm}</span>
              <span className="osm-short">{t.footer.osmShort}</span>
            </a>
          </div>
        </footer>
      </section>

      {dialogsMounted && (
        <Suspense fallback={null}>
          <AtlasDialogs
            t={t}
            scopeOpen={scopeOpen}
            onScopeOpenChange={setScopeOpen}
            aboutOpen={aboutOpen}
            onAboutOpenChange={setAboutOpen}
          />
        </Suspense>
      )}
    </main>
  );
}
