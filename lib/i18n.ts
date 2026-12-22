/**
 * Lightweight localisation for the atlas: a typed dictionary, a locale
 * helper for bilingual content fields and the storage key the provider uses.
 *
 * Interface strings live here. Catalogue content (garden descriptions, visit
 * facts) is bilingual at the data level, see `lib/gardens.ts` and
 * `lib/garden-visits.ts`, and resolved with `pick()`.
 *
 * English is the default; Czech is selected with the switcher in the header,
 * by a `?lang=cs` link or by a stored preference (`zahrady.lang`), all in the
 * browser (no middleware: see AGENTS.md). No dependency is needed.
 */
export const locales = ['en', 'cs'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';
export const LOCALE_STORAGE_KEY = 'zahrady.lang';
/** `?lang=cs` opens the atlas in Czech; the switcher keeps it in the address. */
export const LOCALE_PARAM = 'lang';

/** A value written in both languages. */
export type Localized<T = string> = Readonly<Record<Locale, T>>;

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' && (locales as readonly string[]).includes(value)
  );
}

/** Resolve a bilingual field for a locale. */
export function pick<T>(value: Localized<T>, locale: Locale): T {
  return value[locale];
}

/** Czech counts need three plural forms; English needs two. */
export function plural(
  count: number,
  forms: { one: string; few: string; many: string },
): string {
  if (count === 1) return forms.one;
  if (count >= 2 && count <= 4) return forms.few;
  return forms.many;
}

const englishMonths = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Format an ISO date (YYYY-MM-DD) the way each language writes dates:
 * `6. 9. 2026` in Czech, `6 September 2026` in English. Deterministic on the
 * server and in the browser, so hydration never disagrees.
 */
export function formatDate(isoDate: string, locale: Locale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const monthIndex = Number(month) - 1;
  if (locale === 'cs') return `${Number(day)}. ${Number(month)}. ${year}`;
  return `${Number(day)} ${englishMonths[monthIndex] ?? month} ${year}`;
}

/* The English dictionary defines the shape; Czech must provide every key. */
const en = {
  langName: 'English',
  langSwitch: {
    label: 'Language',
    announce: 'Language changed to English.',
  },
  meta: {
    title: 'Gardens of Prague — a living map of community gardens',
    siteName: 'Gardens of Prague',
    description:
      'Zahrady Prahy: discover community gardens, neighbourhood places and green oases on an illustrated map of Prague. Available in English and Czech.',
    shareTitle: 'Zahrady Prahy — Gardens of Prague',
    shareDescription:
      'Prague grows together. A living map of community gardens.',
    shareImageAlt: 'A painted map of Prague with its community gardens',
    gardenImageAlt: 'Illustration of {name}',
  },
  skipLink: 'Skip the map and show the list of gardens',
  map: {
    canvasLabel: 'Painted map of Prague',
    artAlt:
      'Prague painted from above: the Vltava winding between the Castle and the Old Town, terracotta roofs, parks and hills on the horizon',
    markersLegend: 'Gardens on the map',
    markerLabel: (name: string, district: string, category: string) =>
      `${name}, ${district}, ${category}, open details`,
    markWant: 'you want to visit',
    markBeen: 'visited',
    planeRole: 'interactive map',
    planeLabel:
      'Map: arrow keys move, plus and minus zoom, the 0 key shows the whole city',
    zoomLegend: 'Moving the map',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    overview: 'Show the whole city',
    enlarge: 'Enlarge the map',
    shrink: 'Make the map smaller',
    views: 'How to show Prague',
    drawing: 'Painted map',
    model: '3D model',
  },
  header: {
    home: 'Zahrady Prahy, home',
    subtitle: '13 community gardens and when to walk in',
    searchPlaceholder: 'Žižkov, dogs, compost…',
    searchLabel: 'Search gardens, districts and everything known about them',
    clearSearch: 'Clear search',
    about: 'About the atlas',
  },
  sound: {
    play: 'Play the soundscape Gardens above the Vltava',
    pause: 'Pause the soundscape Gardens above the Vltava',
    playShort: 'Play the soundscape',
    pauseShort: 'Pause the soundscape',
    loading: 'Loading the soundscape…',
    error: 'The sound could not be played.',
    playing: 'The soundscape is playing.',
  },
  filterTray: {
    title: 'What do you want from a garden?',
    kinds: 'Kind of garden',
    allKinds: 'Any kind of garden',
  },
  empty: {
    hint: 'Try another word: a district, dogs, compost, events…',
    reset: 'Clear search and filters',
  },
  preview: {
    close: 'All gardens',
    illustrationAlt: (name: string) =>
      `Artistic illustration of the garden ${name}, not an accurate plan`,
    tagsLabel: 'Garden features',
    visit: 'Visiting',
    sourcesChecked: (date: string) => `Sources checked ${date}`,
    special: 'What makes it special',
    when: 'When to come',
    access: 'Access',
    where: 'Where',
    transport: 'Getting there',
    accessibility: 'Accessibility',
    participation: 'How to join in',
    notPublished: 'Not published',
    notPublishedText: (what: string) =>
      `${what}: we did not find it in the listed sources. That does not mean closed or out of reach.`,
    disclaimer:
      'According to the listed sources. Check for changes before you go; the drawing is an illustration, not a plan',
    disclaimerAlsoApprox: '. The location is approximate',
    openInMap: 'Google Maps',
    openInMapLabel: 'Google Maps: open the real location',
    openInMapy: 'Mapy.com',
    openInMapyLabel: 'Mapy.com: open the real location',
    marksLabel: 'My gardens, kept only in this browser',
    want: 'Want to visit',
    been: 'Visited',
    nearby: 'Nearest gardens',
    nearbyNote: 'Distances are as the crow flies.',
    distance: (km: number, approximate: boolean) =>
      `${approximate ? 'about ' : ''}${km.toFixed(1)} km`,
    print: 'Print this garden for the road',
    pastSeason:
      'This season is over and the atlas has no newer information yet.',
    share: 'Copy a link to this garden',
    shareCopied: 'Link copied.',
    shareFallback: 'You can copy the link from the address bar.',
    sourceLink: 'Source and visiting information',
  },
  footer: {
    motionSystem: 'Motion reduced by your system',
    motionResume: 'Animate the map',
    motionPause: 'Pause motion',
    scale: 'Gardens larger than life',
    artist: 'Artist’s view, places approximate',
    osm: '© OpenStreetMap contributors',
  },
  directory: {
    title: (total: number) => `All ${total} gardens`,
    found: (shown: number) =>
      `${shown} ${shown === 1 ? 'garden' : 'gardens'} found`,
    places: 'Show on the map',
    route: (count: number) => `Walk through the ${count} you want to visit`,
    routeNote:
      'Opens a route in Mapy.com. Where a garden’s location is approximate, so is the route.',
    marks: (been: number, want: number, total: number) =>
      been === total
        ? `You have visited all ${total} gardens.`
        : [
            been ? `visited: ${been} of ${total}` : '',
            want ? `want to visit: ${want}` : '',
          ]
            .filter(Boolean)
            .join(', '),
  },
  /* What the sources' own schedules say about today (lib/today.ts). */
  today: {
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    day: (weekday: string, day: number, month: number) =>
      `${weekday} ${day} ${englishMonths[month - 1]}`,
    title: 'Open today',
    nextTitle: (day: string) => `Next open: ${day}`,
    now: 'now',
    at: (time: string) => `at ${time}`,
    isOpen: 'open now',
    isOpenAt: (time: string) => `open at ${time}`,
    isFree: 'freely open',
    skipped: (day: string) =>
      `The schedule would give ${day} too, but around public holidays ask the garden first.`,
    openToday: 'Today',
    openNext: 'Next time',
    holiday:
      'On public holidays and between Christmas and New Year, check with the garden first.',
    freely: 'Freely open all year:',
    note: 'By the schedules the sources publish. No schedule does not mean closed.',
  },
  about: {
    title: 'About the atlas',
    lead: 'Thirteen Prague community gardens, each with a painting of its own and with facts for a visit: when to come, how to get in and how to join.',
    why: 'Why 13 gardens?',
    whyText:
      'It is a selection, not a full list. Every fact is checked against public sources and carries a date, so we keep the number small and the facts precise. Prague has more community gardens than these.',
    maps: 'Two maps of one city',
    drawingText:
      'The first map is a painting: Prague as one remembers it, not as a surveyor measures it. Landmarks are larger, the outskirts closer, and the gardens stand only roughly where they belong. For the way there use the link to a real map with each garden; the 3D model keeps their true places.',
    close: 'Back to the map',
  },
  /* The 3D model (components/model/ModelStage.tsx). */
  model: {
    canvasLabel: '3D model of Prague',
    alt: 'Prague seen from above as a model: hills, the Vltava, woods, houses and thirteen small gardens',
    planeLabel:
      'Model: arrow keys move, Shift with arrows turns and tilts, plus and minus zoom, the 0 key shows the whole city',
    loading: 'Bringing the model to life…',
    still:
      'The live 3D model does not run here, so you see a still picture. All gardens open as usual.',
    runAnyway: 'Try the live model',
    turnLeft: 'Turn the model left',
    turnRight: 'Turn the model right',
    light: 'Light and season',
    now: 'Now',
    nowTitle: 'The light over Prague at this moment',
    time: 'Time of day',
    seasons: {
      spring: 'Spring',
      summer: 'Summer',
      autumn: 'Autumn',
      winter: 'Winter',
    },
    lightNote:
      'Choose an hour of today to see its light and what is open then. A season means its colours, not today’s weather.',
    tour: 'Flight over the gardens',
    tourStart: 'Fly over the gardens',
    tourStop: (stop: number, total: number) => `${stop} of ${total}`,
    tourBack: 'Previous garden',
    tourNext: 'Next garden',
    tourOpen: 'Open the garden',
    tourEnd: 'End the flight',
    about:
      'The model is built from open data: terrain (heights drawn 2.6 times higher), the river, woods, roads and 80,000 simplified buildings. Only the thirteen gardens are illustrations, enlarged so that you can see them.',
    credits:
      'Map data © OpenStreetMap contributors (ODbL), buildings also from Microsoft, via the Overture Maps Foundation. Terrain: produced using Copernicus data and information funded by the European Union, EU-DEM layers.',
  },
  offline: {
    title: 'The atlas in your pocket',
    text: 'Save the whole atlas in this browser and it opens without a signal too, on the way to a garden. About 4 MB; the music stays online.',
    save: 'Save for offline use',
    saving: 'Saving…',
    saved: 'Saved. The atlas now opens without a signal.',
    remove: 'Delete the saved copy',
    failed: 'The atlas could not be saved. Please try again.',
  },
  dialog: {
    close: 'Close',
  },
};

export type Dictionary = typeof en;

const cs: Dictionary = {
  langName: 'Čeština',
  langSwitch: {
    label: 'Jazyk',
    announce: 'Jazyk přepnut na češtinu.',
  },
  meta: {
    title: 'Zahrady Prahy — živá mapa komunitních zahrad',
    siteName: 'Zahrady Prahy',
    description:
      'Zahrady Prahy: objevte komunitní zahrady, sousedská místa a zelené oázy na ilustrované mapě Prahy. Česky i anglicky.',
    shareTitle: 'Zahrady Prahy — Gardens of Prague',
    shareDescription: 'Praha roste společně. Živá mapa komunitních zahrad.',
    shareImageAlt: 'Malovaná mapa Prahy s komunitními zahradami',
    gardenImageAlt: 'Ilustrace: {name}',
  },
  skipLink: 'Přeskočit mapu a zobrazit seznam zahrad',
  map: {
    canvasLabel: 'Malovaná mapa Prahy',
    artAlt:
      'Praha namalovaná z výšky: Vltava mezi Hradem a Starým Městem, červené střechy, parky a kopce na obzoru',
    markersLegend: 'Zahrady na mapě',
    markerLabel: (name: string, district: string, category: string) =>
      `${name}, ${district}, ${category}, otevřít detail`,
    markWant: 'chcete navštívit',
    markBeen: 'navštíveno',
    planeRole: 'interaktivní mapa',
    planeLabel:
      'Mapa: šipkami posun, plus a minus přiblížení, klávesou 0 celé město',
    zoomLegend: 'Pohyb po mapě',
    zoomOut: 'Oddálit',
    zoomIn: 'Přiblížit',
    overview: 'Zobrazit celé město',
    enlarge: 'Zvětšit mapu',
    shrink: 'Zmenšit mapu',
    views: 'Jak ukázat Prahu',
    drawing: 'Malovaná mapa',
    model: '3D model',
  },
  header: {
    home: 'Zahrady Prahy, domů',
    subtitle: '13 komunitních zahrad a kdy do nich můžete přijít',
    searchPlaceholder: 'Žižkov, pes, kompost…',
    searchLabel: 'Hledat v zahradách, čtvrtích a ve všem, co o nich víme',
    clearSearch: 'Vymazat hledání',
    about: 'O atlasu',
  },
  sound: {
    play: 'Přehrát zvukovou krajinu Zahrady nad Vltavou',
    pause: 'Pozastavit zvukovou krajinu Zahrady nad Vltavou',
    playShort: 'Přehrát zvukovou krajinu',
    pauseShort: 'Pozastavit zvukovou krajinu',
    loading: 'Načítám zvukovou krajinu…',
    error: 'Zvuk se nepodařilo přehrát.',
    playing: 'Zvuková krajina hraje.',
  },
  filterTray: {
    title: 'Co od zahrady chcete?',
    kinds: 'Druh zahrady',
    allKinds: 'Všechny druhy zahrad',
  },
  empty: {
    hint: 'Zkuste jiné slovo: čtvrť, pes, kompost, akce…',
    reset: 'Zrušit hledání a filtry',
  },
  preview: {
    close: 'Všechny zahrady',
    illustrationAlt: (name: string) =>
      `Umělecká ilustrace zahrady ${name}, nikoli přesný plán`,
    tagsLabel: 'Vlastnosti zahrady',
    visit: 'Návštěva',
    sourcesChecked: (date: string) => `Zdroje zkontrolovány ${date}`,
    special: 'Čím je zvláštní',
    when: 'Kdy přijít',
    access: 'Vstup',
    where: 'Kde',
    transport: 'Jak se tam dostat',
    accessibility: 'Přístupnost',
    participation: 'Jak se zapojit',
    notPublished: 'Co zdroje neuvádějí',
    notPublishedText: (what: string) =>
      `${what}: v uvedených zdrojích jsme to nenašli. Neznamená to zavřeno ani nedostupné.`,
    disclaimer:
      'Podle uvedených zdrojů. Před cestou ověřte případné změny; kresba je ilustrace, ne plánek',
    disclaimerAlsoApprox: '. Poloha je orientační',
    openInMap: 'Google Mapy',
    openInMapLabel: 'Google Mapy: otevřít skutečnou polohu',
    openInMapy: 'Mapy.com',
    openInMapyLabel: 'Mapy.com: otevřít skutečnou polohu',
    marksLabel: 'Moje zahrady, uložené jen v tomto prohlížeči',
    want: 'Chci navštívit',
    been: 'Navštíveno',
    nearby: 'Nejbližší zahrady',
    nearbyNote: 'Vzdálenosti jsou vzdušnou čarou.',
    distance: (km: number, approximate: boolean) =>
      `${approximate ? 'asi ' : ''}${km.toFixed(1).replace('.', ',')} km`,
    print: 'Vytisknout zahradu na cestu',
    pastSeason: 'Tato sezona už skončila a novější údaj atlas zatím nemá.',
    share: 'Zkopírovat odkaz na zahradu',
    shareCopied: 'Odkaz zkopírován.',
    shareFallback: 'Odkaz můžete zkopírovat z adresního řádku.',
    sourceLink: 'Zdroj a informace o návštěvě',
  },
  footer: {
    motionSystem: 'Pohyb omezen systémem',
    motionResume: 'Rozpohybovat mapu',
    motionPause: 'Pozastavit pohyb',
    scale: 'Zahrady jsou zvětšené',
    artist: 'Umělecký pohled, místa přibližně',
    osm: '© Přispěvatelé OpenStreetMap',
  },
  directory: {
    title: (total: number) => `Všech ${total} zahrad`,
    found: (shown: number) =>
      `${plural(shown, { one: 'Nalezena', few: 'Nalezeny', many: 'Nalezeno' })} ${shown} ${plural(shown, { one: 'zahrada', few: 'zahrady', many: 'zahrad' })}`,
    places: 'Ukázat na mapě',
    route: (count: number) =>
      `Projít pěšky ${count} ${plural(count, { one: 'zahradu', few: 'zahrady', many: 'zahrad' })}, které chci navštívit`,
    routeNote:
      'Otevře trasu na Mapy.com. Kde je poloha zahrady orientační, je i trasa.',
    marks: (been: number, want: number, total: number) =>
      been === total
        ? `Navštívili jste všech ${total} zahrad.`
        : [
            been ? `navštíveno: ${been} z ${total}` : '',
            want ? `chci navštívit: ${want}` : '',
          ]
            .filter(Boolean)
            .join(', '),
  },
  today: {
    weekdays: ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'],
    day: (weekday: string, day: number, month: number) =>
      `${weekday} ${day}. ${month}.`,
    title: 'Dnes otevřeno',
    nextTitle: (day: string) => `Nejbližší otevřeno: ${day}`,
    now: 'právě teď',
    at: (time: string) => `v ${time}`,
    isOpen: 'teď otevřeno',
    isOpenAt: (time: string) => `otevřeno v ${time}`,
    isFree: 'volně přístupné',
    skipped: (day: string) =>
      `Podle rozvrhu by vyšlo i ${day}, ale kolem svátků se předem zeptejte v zahradě.`,
    openToday: 'Dnes',
    openNext: 'Nejblíže',
    holiday:
      'O svátcích a mezi Vánoci a Novým rokem se předem zeptejte v zahradě.',
    freely: 'Volně přístupné po celý rok:',
    note: 'Podle rozvrhů, které uvádějí zdroje. Kde rozvrh chybí, neznamená to zavřeno.',
  },
  about: {
    title: 'O atlasu',
    lead: 'Třináct pražských komunitních zahrad, každá s vlastní malbou a s údaji pro návštěvu: kdy přijít, kudy dovnitř a jak se zapojit.',
    why: 'Proč 13 zahrad?',
    whyText:
      'Je to výběr, ne úplný seznam. Každý údaj ověřujeme ve veřejných zdrojích a uvádíme u něj datum, proto jich je méně a raději přesně. Komunitních zahrad je v Praze víc.',
    maps: 'Dvě mapy jednoho města',
    drawingText:
      'První mapa je malba: Praha, jak si ji člověk pamatuje, ne jak ji měří zeměměřič. Památky jsou větší, okraje města blíž a zahrady stojí jen zhruba tam, kam patří. Na cestu použijte odkaz na skutečnou mapu u každé zahrady; přesná místa drží 3D model.',
    close: 'Zpět na mapu',
  },
  model: {
    canvasLabel: '3D model Prahy',
    alt: 'Praha shora jako model: kopce, Vltava, lesy, domy a třináct malých zahrad',
    planeLabel:
      'Model: šipkami posun, se Shiftem otočení a náklon, plus a minus přiblížení, klávesou 0 celé město',
    loading: 'Oživuji model…',
    still:
      'Živý 3D model tady neběží, vidíte proto jeho obrázek. Všechny zahrady se otevírají jako vždy.',
    runAnyway: 'Zkusit živý model',
    turnLeft: 'Otočit model doleva',
    turnRight: 'Otočit model doprava',
    light: 'Světlo a roční období',
    now: 'Teď',
    nowTitle: 'Světlo nad Prahou právě v tuto chvíli',
    time: 'Denní doba',
    seasons: {
      spring: 'Jaro',
      summer: 'Léto',
      autumn: 'Podzim',
      winter: 'Zima',
    },
    lightNote:
      'Vyberte hodinu dneška a uvidíte její světlo i to, co je v ní otevřené. Období znamená barvy, ne dnešní počasí.',
    tour: 'Let nad zahradami',
    tourStart: 'Proletět zahrady',
    tourStop: (stop: number, total: number) => `${stop} z ${total}`,
    tourBack: 'Předchozí zahrada',
    tourNext: 'Další zahrada',
    tourOpen: 'Otevřít zahradu',
    tourEnd: 'Ukončit let',
    about:
      'Model je postavený z otevřených dat: terén (výšky kreslíme 2,6krát vyšší), řeka, lesy, silnice a 80 tisíc zjednodušených budov. Jen třináct zahrad jsou ilustrace, zvětšené, aby byly vidět.',
    credits:
      'Mapová data © přispěvatelé OpenStreetMap (ODbL), budovy také od Microsoftu, přes Overture Maps Foundation. Terén: vytvořeno s využitím dat a informací Copernicus financovaných Evropskou unií, vrstvy EU-DEM.',
  },
  offline: {
    title: 'Atlas do kapsy',
    text: 'Uložte si celý atlas do tohoto prohlížeče a otevře se i bez signálu, cestou do zahrady. Asi 4 MB; hudba zůstává na internetu.',
    save: 'Uložit pro použití bez signálu',
    saving: 'Ukládám…',
    saved: 'Uloženo. Atlas se teď otevře i bez signálu.',
    remove: 'Smazat uloženou kopii',
    failed: 'Atlas se nepodařilo uložit. Zkuste to prosím znovu.',
  },
  dialog: {
    close: 'Zavřít',
  },
};

export const dictionaries: Record<Locale, Dictionary> = { en, cs };

/** Read the stored preference; `null` when nothing valid is stored. */
export function readStoredLocale(
  storage: Pick<Storage, 'getItem'>,
): Locale | null {
  try {
    const value = storage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}
