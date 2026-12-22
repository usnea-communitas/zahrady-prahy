'use client';

import { Info, Maximize2, Minimize2 } from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { AboutDialog } from '@/components/about';
import { BrandMark } from '@/components/brand';
import { GardenDetail } from '@/components/garden-detail';
import { GardenList } from '@/components/garden-list';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { useLight, type View } from '@/components/light';
import { GardenMarkers } from '@/components/markers';
import type { StageHandle } from '@/components/model/ModelStage';
import { PictureStage } from '@/components/picture/PictureStage';
import { Sound } from '@/components/sound';
import { usePragueClock } from '@/components/today';
import {
  emptyNavigation,
  readAtlasUrl,
  writeAtlasUrl,
  type AtlasNavigation,
} from '@/lib/atlas-navigation';
import { filterGardenCatalogue, gardens, shortestWalk } from '@/lib/gardens';
import { placesMatching, type ModelLabel } from '@/lib/model/labels';
import {
  MY_GARDENS_KEY,
  parseMyGardens,
  toggleMark,
  type GardenMark,
  type MyGardens,
} from '@/lib/my-gardens';
import { pageTitle } from '@/lib/page-meta';
import { NARROW } from '@/lib/picture/still';
import { isPlainClick, parseRoutePath, routePath } from '@/lib/routes';
import { openState } from '@/lib/today';
import { registerGardenSearch } from '@/lib/webmcp';

// The 3D model and everything it needs come only when it is asked for.
const ModelStage = lazy(() =>
  import('@/components/model/ModelStage').then((module) => ({
    default: module.ModelStage,
  })),
);

/** The visitor's own choice of the map, kept in the browser. */
const VIEW_KEY = 'zahrady.view';
const gardenIds = gardens.map(({ id }) => id);
const find = ({ query, filters, category }: AtlasNavigation) =>
  filterGardenCatalogue(query, filters, category);
const isFound = (navigation: AtlasNavigation) =>
  find(navigation).some(({ id }) => id === navigation.selectedId);

/** What scrolls beside or under the map: the page on a phone held upright, the
 * column on a wider screen. */
const scroller = () =>
  window.matchMedia(NARROW).matches
    ? document.scrollingElement!
    : document.getElementById('garden-list')!;

/** The atlas. `initialGardenId` is the garden of the page being built or
 * hydrated (`/zahrada/<id>/`), so its detail is already in the static HTML. */
export default function Home({
  initialGardenId = '',
}: { initialGardenId?: string } = {}) {
  useEffect(registerGardenSearch, []);
  const { locale, t } = useLocale();
  const localeRef = useRef(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const markerRefs = useRef<Record<string, HTMLElement | null>>({});
  const markers = useCallback(() => markerRefs.current, []);
  const stageRef = useRef<StageHandle>(null);
  const aboutRef = useRef<HTMLDialogElement>(null);
  /** Where the focus and the list return when a garden closes. */
  const returnRef = useRef<{ focus: HTMLElement | null; scroll: number }>({
    focus: null,
    scroll: 0,
  });
  const [navigation, setNavigation] = useState<AtlasNavigation>(() => ({
    ...emptyNavigation,
    selectedId: initialGardenId,
  }));
  const navigationRef = useRef(navigation);
  const [view, setView] = useState<View>('drawing');
  const [modelLive, setModelLive] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const [marks, setMarks] = useState<MyGardens>({});
  const [motionPaused, setMotionPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const light = useLight();
  const planned = light?.planned ?? null;
  const clock = usePragueClock(planned);

  const found = useMemo(() => find(navigation), [navigation]);
  const shown = useMemo(() => found.map(({ id }) => id), [found]);
  const selected = found.find(({ id }) => id === navigation.selectedId) ?? null;
  const open = useMemo(
    () => (clock ? gardenIds.filter((id) => openState(id, clock)) : []),
    [clock],
  );
  const wanted = useMemo(
    () => gardenIds.filter((id) => marks[id] === 'want'),
    [marks],
  );
  const walk = useMemo(
    () =>
      wanted.length > 1
        ? shortestWalk(gardens.filter(({ id }) => wanted.includes(id))).map(
            ({ id }) => id,
          )
        : [],
    [wanted],
  );
  const places = useMemo(
    () =>
      view === 'drawing' || modelLive ? placesMatching(navigation.query) : [],
    [view, modelLive, navigation.query],
  );

  // The static page carries the title of its garden; keep it in step.
  useEffect(() => {
    document.title = pageTitle(locale, selected);
  }, [locale, selected]);

  /* oxlint-disable react/react-compiler -- Browser-only preferences and URL state must be restored after SSR hydration. */
  useEffect(() => {
    const restoreLink = () => {
      const url = new URL(window.location.href);
      const next = readAtlasUrl(url, gardenIds);
      if (next.selectedId && !isFound(next)) next.selectedId = '';
      navigationRef.current = next;
      setNavigation(next);
      // The address's own language: back and forward may cross a switch.
      const { locale: routeLocale } = parseRoutePath(url.pathname, gardenIds);
      const clean = writeAtlasUrl(url, next, routeLocale);
      if (clean.href !== url.href)
        window.history.replaceState(window.history.state, '', clean);
    };
    restoreLink();
    window.addEventListener('popstate', restoreLink);
    try {
      if (localStorage.getItem(VIEW_KEY) === 'model') setView('model');
    } catch {
      /* Preferences are optional, including in private browsing. */
    }
    return () => window.removeEventListener('popstate', restoreLink);
  }, []);
  /* oxlint-enable react/react-compiler */

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReducedMotion(preference.matches);
    read();
    preference.addEventListener('change', read);
    return () => preference.removeEventListener('change', read);
  }, []);

  // The visitor's own marks, also when they change in another tab.
  useEffect(() => {
    const read = () => {
      try {
        setMarks(
          parseMyGardens(localStorage.getItem(MY_GARDENS_KEY), gardenIds),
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

  function chooseView(next: View) {
    setView(next);
    setModelLive(false);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* Storage can be unavailable; the choice then lasts for this visit. */
    }
  }

  const updateNavigation = useCallback(
    (patch: Partial<AtlasNavigation>, mode: 'push' | 'replace' = 'replace') => {
      const next = { ...navigationRef.current, ...patch };
      if (next.selectedId && !isFound(next)) next.selectedId = '';
      navigationRef.current = next;
      setNavigation(next);
      const url = writeAtlasUrl(
        new URL(window.location.href),
        next,
        localeRef.current,
      );
      if (url.href === window.location.href) return;
      if (mode === 'push')
        window.history.pushState(window.history.state, '', url);
      else window.history.replaceState(window.history.state, '', url);
    },
    [],
  );

  const openGarden = useCallback(
    (id: string) => {
      const active = document.activeElement;
      // from one garden to the next, the way back stays the first one
      if (!navigationRef.current.selectedId)
        returnRef.current = {
          focus: active instanceof HTMLElement ? active : null,
          scroll: scroller().scrollTop,
        };
      // a neighbour may be hidden by the search: show the whole atlas again
      const hidden = !isFound({ ...navigationRef.current, selectedId: id });
      updateNavigation(
        { ...(hidden && emptyNavigation), selectedId: id },
        'push',
      );
      requestAnimationFrame(() => {
        scroller().scrollTop = 0;
        document
          .querySelector<HTMLButtonElement>('.preview-close')
          ?.focus({ preventScroll: true });
      });
    },
    [updateNavigation],
  );

  const closeGarden = useCallback(() => {
    const closing = navigationRef.current.selectedId;
    const { focus, scroll } = returnRef.current;
    updateNavigation({ selectedId: '' }, 'push');
    requestAnimationFrame(() => {
      scroller().scrollTop = scroll;
      // links of the list were drawn again: the same address is the same link
      const again =
        focus instanceof HTMLAnchorElement
          ? document.querySelector<HTMLElement>(
              `#garden-list a[href="${focus.getAttribute('href')}"]`,
            )
          : focus?.isConnected && focus !== document.body
            ? focus
            : null;
      (again ?? markerRefs.current[closing])?.focus({ preventScroll: true });
    });
  }, [updateNavigation]);

  const isSelected = Boolean(selected);
  useEffect(() => {
    if (!isSelected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !aboutRef.current?.open) closeGarden();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSelected, closeGarden]);

  function markGarden(id: string, mark: GardenMark) {
    const next = toggleMark(marks, id, mark);
    setMarks(next);
    try {
      localStorage.setItem(MY_GARDENS_KEY, JSON.stringify(next));
    } catch {
      /* Storage can be unavailable; the marks then last for this visit. */
    }
  }

  function showPlace(place: ModelLabel) {
    if (window.matchMedia(NARROW).matches) window.scrollTo({ top: 0 });
    stageRef.current?.goTo(place);
  }

  const stage = {
    ref: stageRef,
    selectedId: selected?.id ?? '',
    motionPaused,
    onMotionPausedChange: setMotionPaused,
    reducedMotion,
    light,
    markers,
    children: (
      <GardenMarkers
        gardens={found}
        view={view}
        selectedId={selected?.id ?? ''}
        clock={clock}
        planned={planned}
        marks={marks}
        refs={markerRefs}
        onSelect={openGarden}
      />
    ),
  };

  return (
    <main className={`atlas${enlarged ? ' is-enlarged' : ''}`}>
      <a className="skip-link" href="#garden-list">
        {t.skipLink}
      </a>

      <header className="atlas-header">
        <a
          className="brand"
          href={routePath({ locale, gardenId: '' })}
          aria-label={t.header.home}
          onClick={(event) => {
            // the atlas itself: close an open garden and go to the top
            if (!isPlainClick(event)) return;
            event.preventDefault();
            if (navigationRef.current.selectedId) closeGarden();
            else scroller().scrollTop = 0;
          }}
        >
          <BrandMark />
        </a>
        <h1 lang="cs">Zahrady Prahy</h1>
        <div className="header-actions">
          <LanguageSwitcher gardenId={navigation.selectedId} />
          <Sound />
          <button
            className="round-button header-about"
            type="button"
            onClick={() => aboutRef.current?.showModal()}
            aria-label={t.header.about}
            title={t.header.about}
          >
            <Info />
          </button>
        </div>
        <p>{t.header.subtitle}</p>
      </header>

      <section
        className="atlas-stage"
        aria-label={view === 'model' ? t.model.canvasLabel : t.map.canvasLabel}
      >
        {view === 'model' ? (
          <Suspense fallback={<div className="stage-wait" />}>
            <ModelStage
              {...stage}
              onStateChange={(state) => setModelLive(state === 'live')}
              onSelect={(id) => (id ? openGarden(id) : closeGarden())}
            />
          </Suspense>
        ) : (
          <PictureStage {...stage} open={open} shown={shown} walk={walk} />
        )}
        <fieldset className="view-switch">
          <legend className="sr-only">{t.map.views}</legend>
          {(['drawing', 'model'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => chooseView(option)}
            >
              {t.map[option]}
            </button>
          ))}
        </fieldset>
        <button
          className="stage-enlarge"
          type="button"
          onClick={() => {
            setEnlarged(!enlarged);
            window.scrollTo({ top: 0 });
          }}
          aria-label={enlarged ? t.map.shrink : t.map.enlarge}
          aria-pressed={enlarged}
        >
          {enlarged ? <Minimize2 /> : <Maximize2 />}
        </button>
        <p className="map-credit">
          <span>{t.footer.scale}</span>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            {t.footer.osm}
          </a>
        </p>
      </section>

      <div
        className="atlas-panel"
        id="garden-list"

        tabIndex={-1}
      >
        {selected ? (
          <GardenDetail
            key={selected.id}
            garden={selected}
            clock={clock}
            planned={planned}
            mark={marks[selected.id]}
            onMark={(mark) => markGarden(selected.id, mark)}
            onClose={closeGarden}
            onNearby={openGarden}
          />
        ) : (
          <GardenList
            navigation={navigation}
            onNavigate={updateNavigation}
            found={found}
            places={places}
            onPlace={showPlace}
            clock={clock}
            planned={planned}
            marks={marks}
            wanted={wanted}
            onSelect={openGarden}
          />
        )}
      </div>

      <AboutDialog ref={aboutRef} />
    </main>
  );
}
