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
    tagline: 'Prague grows together.',
    siteName: 'Gardens of Prague',
    description:
      'Zahrady Prahy: discover community gardens, neighbourhood places and green oases on an illustrated map of Prague. Available in English and Czech.',
    shareTitle: 'Zahrady Prahy — Gardens of Prague',
    shareDescription:
      'Prague grows together. A living map of community gardens.',
    shareImageAlt: 'Illustrated Prague with a community garden lit up',
    gardenImageAlt: 'Illustration of {name}',
  },
  skipLink: 'Skip the map and show the list of gardens',
  map: {
    canvasLabel: 'Illustrated map of Prague',
    artAlt:
      'A wide storybook-style illustrated view of Prague with enlarged landmarks and the Vltava river',
    loading: 'Loading the map…',
    markersLegend: 'Gardens on the map',
    markerLabel: (name: string, district: string, category: string) =>
      `${name}, ${district}, ${category}, open details`,
    markWant: 'you want to visit',
    markBeen: 'visited',
    planeRole: 'interactive map',
    planeLabel:
      'Map: arrow keys pan, plus and minus zoom, the 0 key shows the whole map',
    zoomLegend: 'Map zoom',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    fullscreenEnter: 'Show the whole map in full screen',
    fullscreenExit: 'Return the map to its frame',
    resetView: 'Reset zoom and position to the default overview',
    resetViewTitle: 'Default overview (key 0)',
    fullscreenOn: 'The map is shown in full screen.',
    fullscreenFailed: 'Full screen could not be opened. Please try again.',
  },
  header: {
    home: 'Zahrady Prahy, home',
    brand: 'Zahrady',
    brandSub: 'Prahy',
    searchPlaceholder: 'Žižkov, dogs, compost…',
    searchLabel: 'Search gardens, districts and everything known about them',
    clearSearch: 'Clear search',
    placesCount: (count: number) =>
      `${count} ${count === 1 ? 'place' : 'places'}`,
    list: 'List',
    listOpen: 'Show the list of gardens',
    listClose: 'Close the list of gardens',
    filters: 'Filters',
    filtersLabel: (active: number) =>
      `Filters${active ? `, ${active} active` : ''}`,
    scope: 'Why 13 gardens?',
    scopeLabel: 'Why the atlas shows 13 gardens',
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
    title: 'I am looking for',
    kinds: 'Kind of place',
    clearAll: 'Clear all',
  },
  empty: {
    title: 'Nothing found.',
    hint: 'Try another word: a district, dogs, compost, events…',
    reset: 'Clear search and filters',
  },
  preview: {
    close: 'Close the garden details',
    illustrationAlt: (name: string) =>
      `Artistic illustration of the garden ${name}, not an accurate plan`,
    illustrationCaption: 'Artistic illustration',
    publicSource: 'public source',
    showOnMap: 'Show on the illustrated map',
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
      'According to the listed sources. Check for changes before you go; the position on the drawing is approximate',
    disclaimerAlsoApprox: ' (so is the location)',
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
    /* The whole atlas, or how many of it a search or filter leaves: never
     * "discovered", which a phone showing five markers would contradict. */
    count: (shown: number, total: number) =>
      shown === total
        ? `${total} ${total === 1 ? 'place' : 'places'} in the atlas`
        : `${shown} of ${total} places`,
    motionSystem: 'Motion reduced by your system',
    motionSystemTitle: 'Motion is off according to your system settings',
    motionResume: 'Animate the map',
    motionPause: 'Pause motion',
    osm: '© OpenStreetMap contributors',
    /** The shorter credit the OSMF also accepts, for narrow phones. */
    osmShort: '© OpenStreetMap',
  },
  directory: {
    label: 'List of gardens',
    eyebrow: 'Green places of Prague',
    title: 'Where to today?',
    close: 'Close the list',
    summary: (shown: number, total: number) => `${shown} of ${total} places`,
    noMatch: 'No place matches your selection. Try removing a filter.',
    footnote: 'Pick a place and plan your visit.',
    places: 'On the model',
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
            .join(' · '),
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
    /** The line under the title. */
    openNow: (count: number) =>
      `Open now: ${count} ${count === 1 ? 'garden' : 'gardens'}`,
    openAt: (time: string, count: number) =>
      `Open at ${time}: ${count} ${count === 1 ? 'garden' : 'gardens'}`,
    opens: (time: string) => `Opens today at ${time}`,
    freelyCount: (count: number) =>
      `Freely open all year: ${count} ${count === 1 ? 'garden' : 'gardens'}`,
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
  caption: {
    title: 'Zahrady Prahy',
    subtitle: 'Gardens of Prague · Prague grows together.',
    about: 'About the map Zahrady Prahy',
  },
  intro: {
    label: 'Zahrady Prahy postcard',
    controlsHelp:
      'Arrow keys nudge or resize the postcard. Hold Shift for larger steps.',
    move: 'Move the postcard around the map',
    moveShort: 'Move',
    openStory: 'Open the story of the map',
    expand: 'Expand the Zahrady Prahy postcard',
    minimize: 'Minimise the Zahrady Prahy postcard',
    resize: 'Resize the postcard',
    resizeShort: 'Resize',
    legendLabel: 'Legend of garden types',
    legendTitle: 'Character of the place',
    note: 'Illustrated atlas · positions on the drawing are approximate.',
  },
  scopeDialog: {
    eyebrow: 'A selection, not a full list',
    title: 'Why 13 gardens?',
    description:
      'The atlas is an illustrated selection of thirteen Prague community gardens, not a complete list. Each has its own illustration and visiting facts checked against public sources, so we keep the number small and the facts precise. Prague has more community gardens than these.',
    back: 'Back to exploring',
  },
  aboutDialog: {
    eyebrow: 'How the map works',
    titleStart: 'Every garden is',
    titleAccent: 'a small living world.',
    description:
      'The points on the map refer to real places in Prague. We pick them from public sources, listed with every garden. The drawing is an artistic atlas, not a navigation map. For the real location use the link in the details.',
    step1Title: 'Explore',
    step1Text: 'Search by name, district or features.',
    step2Title: 'Open a place',
    step2Text: 'See the illustration, the source and the real location.',
    step3Title: 'A selection of 13',
    step3Text: 'Not a full list: every fact has a source and a check date.',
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
    overview: 'Show the whole city',
    overviewTitle: 'The whole city (key 0)',
    drawing: 'Painted map',
    toDrawing: 'Painted map: switch to it',
    toModel: 'Switch to the 3D model',
    showOnModel: 'Show on the model',
    picture: 'Save this view as a postcard',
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
      'The sun stands where it really stands over Prague. A season means its colours, not today’s weather.',
    tour: 'Flight over the gardens',
    tourStart: 'Fly over the gardens',
    tourStop: (stop: number, total: number) => `${stop} of ${total}`,
    tourBack: 'Previous garden',
    tourNext: 'Next garden',
    tourOpen: 'Open the garden',
    tourEnd: 'End the flight',
    legendNote:
      'City, hills and river from real data. The gardens are enlarged illustrations, not plans.',
    disclaimer:
      'According to the listed sources. Check for changes before you go; the garden on the model is an enlarged illustration, not a plan',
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
    tagline: 'Praha roste společně.',
    siteName: 'Zahrady Prahy',
    description:
      'Zahrady Prahy: objevte komunitní zahrady, sousedská místa a zelené oázy na ilustrované mapě Prahy. Česky i anglicky.',
    shareTitle: 'Zahrady Prahy — Gardens of Prague',
    shareDescription: 'Praha roste společně. Živá mapa komunitních zahrad.',
    shareImageAlt: 'Ilustrovaná Praha s rozsvícenou komunitní zahradou',
    gardenImageAlt: 'Ilustrace: {name}',
  },
  skipLink: 'Přeskočit mapu a zobrazit seznam zahrad',
  map: {
    canvasLabel: 'Ilustrovaná mapa Prahy',
    artAlt:
      'Široký pohádkově ilustrovaný pohled na Prahu se zvětšenými památkami a Vltavou',
    loading: 'Načítám mapu…',
    markersLegend: 'Zahrady na mapě',
    markerLabel: (name: string, district: string, category: string) =>
      `${name}, ${district}, ${category}, otevřít detail`,
    markWant: 'chcete navštívit',
    markBeen: 'navštíveno',
    planeRole: 'interaktivní mapa',
    planeLabel:
      'Mapa: šipkami posun, plus a minus přiblížení, klávesou 0 celá mapa',
    zoomLegend: 'Přiblížení mapy',
    zoomOut: 'Oddálit mapu',
    zoomIn: 'Přiblížit mapu',
    fullscreenEnter: 'Zobrazit celou mapu přes celou obrazovku',
    fullscreenExit: 'Vrátit mapu do rámu',
    resetView: 'Vrátit přiblížení a posun na výchozí přehled',
    resetViewTitle: 'Výchozí přehled (klávesa 0)',
    fullscreenOn: 'Mapa je zobrazena přes celou obrazovku.',
    fullscreenFailed:
      'Celou obrazovku se nepodařilo otevřít. Zkuste to prosím znovu.',
  },
  header: {
    home: 'Zahrady Prahy, domů',
    brand: 'Zahrady',
    brandSub: 'Prahy',
    searchPlaceholder: 'Žižkov, pes, kompost…',
    searchLabel: 'Hledat v zahradách, čtvrtích a ve všem, co o nich víme',
    clearSearch: 'Vymazat hledání',
    placesCount: (count: number) =>
      `${count} ${plural(count, { one: 'místo', few: 'místa', many: 'míst' })}`,
    list: 'Seznam',
    listOpen: 'Zobrazit seznam zahrad',
    listClose: 'Zavřít seznam zahrad',
    filters: 'Filtry',
    filtersLabel: (active: number) =>
      active
        ? `Filtry, ${active} ${plural(active, { one: 'aktivní', few: 'aktivní', many: 'aktivních' })}`
        : 'Filtry',
    scope: 'Proč 13 zahrad?',
    scopeLabel: 'Proč atlas ukazuje 13 zahrad',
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
    title: 'Hledám',
    kinds: 'Druh místa',
    clearAll: 'Zrušit vše',
  },
  empty: {
    title: 'Nic jsme nenašli.',
    hint: 'Zkuste jiné slovo: čtvrť, pes, kompost, akce…',
    reset: 'Zrušit hledání a filtry',
  },
  preview: {
    close: 'Zavřít detail zahrady',
    illustrationAlt: (name: string) =>
      `Umělecká ilustrace zahrady ${name}, nikoli přesný plán`,
    illustrationCaption: 'Umělecká ilustrace',
    publicSource: 'veřejný zdroj',
    showOnMap: 'Ukázat na kreslené mapě',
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
      'Podle uvedených zdrojů. Před cestou ověřte případné změny; poloha na kresbě je orientační',
    disclaimerAlsoApprox: ' (také přibližná)',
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
    count: (shown: number, total: number) =>
      shown === total
        ? `${total} ${plural(total, { one: 'místo', few: 'místa', many: 'míst' })} v atlasu`
        : `${shown} z ${total} míst`,
    motionSystem: 'Pohyb omezen systémem',
    motionSystemTitle: 'Pohyb je vypnutý podle nastavení systému',
    motionResume: 'Rozpohybovat mapu',
    motionPause: 'Pozastavit pohyb',
    osm: '© Přispěvatelé OpenStreetMap',
    osmShort: '© OpenStreetMap',
  },
  directory: {
    label: 'Seznam zahrad',
    eyebrow: 'Zelená místa Prahy',
    title: 'Kam dnes?',
    close: 'Zavřít seznam',
    summary: (shown: number, total: number) => `${shown} z ${total} míst`,
    noMatch: 'Žádné místo neodpovídá výběru. Zkuste ubrat některý filtr.',
    footnote: 'Vyberte místo a naplánujte si návštěvu.',
    places: 'Na modelu',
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
            .join(' · '),
  },
  today: {
    weekdays: ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'],
    day: (weekday: string, day: number, month: number) =>
      `${weekday} ${day}. ${month}.`,
    title: 'Dnes otevřeno',
    nextTitle: (day: string) => `Nejbližší otevřeno: ${day}`,
    now: 'právě teď',
    at: (time: string) => `v ${time}`,
    openNow: (count: number) =>
      `Teď otevřeno: ${count} ${plural(count, { one: 'zahrada', few: 'zahrady', many: 'zahrad' })}`,
    openAt: (time: string, count: number) =>
      `V ${time} otevřeno: ${count} ${plural(count, { one: 'zahrada', few: 'zahrady', many: 'zahrad' })}`,
    opens: (time: string) => `Dnes otevírá v ${time}`,
    freelyCount: (count: number) =>
      `Volně přístupné po celý rok: ${count} ${plural(count, { one: 'zahrada', few: 'zahrady', many: 'zahrad' })}`,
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
  caption: {
    title: 'Zahrady Prahy',
    subtitle: 'Praha roste společně.',
    about: 'O mapě Zahrady Prahy',
  },
  intro: {
    label: 'Pohlednice Zahrady Prahy',
    controlsHelp:
      'Šipkami ovládáte jemný posun nebo změnu velikosti. S klávesou Shift se panel mění po větších krocích.',
    move: 'Přesunout pohlednici po mapě',
    moveShort: 'Přesunout',
    openStory: 'Otevřít příběh mapy',
    expand: 'Rozbalit pohlednici Zahrady Prahy',
    minimize: 'Minimalizovat pohlednici Zahrady Prahy',
    resize: 'Změnit velikost pohlednice',
    resizeShort: 'Změnit velikost',
    legendLabel: 'Legenda typů zahrad',
    legendTitle: 'Charakter místa',
    note: 'Ilustrovaný atlas · polohy na kresbě jsou orientační.',
  },
  scopeDialog: {
    eyebrow: 'Výběr, ne úplný seznam',
    title: 'Proč 13 zahrad?',
    description:
      'Atlas je ilustrovaný výběr třinácti pražských komunitních zahrad, ne úplný seznam. Každá má vlastní ilustraci a údaje o návštěvě ověřené ve veřejných zdrojích, proto jich je méně a raději přesně. Komunitních zahrad je v Praze víc.',
    back: 'Zpět k objevování',
  },
  aboutDialog: {
    eyebrow: 'Jak mapa funguje',
    titleStart: 'Každá zahrada je',
    titleAccent: 'malý živý svět.',
    description:
      'Body na mapě odkazují na skutečná pražská místa. Vybíráme je z veřejných zdrojů, které najdete u každé zahrady. Kresba je umělecký atlas, ne navigační mapa. Pro skutečnou polohu použijte odkaz v detailu.',
    step1Title: 'Objevujte',
    step1Text: 'Hledejte podle názvu, čtvrti nebo vlastností.',
    step2Title: 'Rozklikněte místo',
    step2Text: 'Prohlédněte si ilustraci, zdroj a skutečnou polohu.',
    step3Title: 'Výběr 13 zahrad',
    step3Text: 'Ne úplný seznam: každý údaj má zdroj a datum ověření.',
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
    overview: 'Zobrazit celé město',
    overviewTitle: 'Celé město (klávesa 0)',
    drawing: 'Malovaná mapa',
    toDrawing: 'Malovaná mapa: přepnout',
    toModel: 'Přepnout na 3D model',
    showOnModel: 'Ukázat na modelu',
    picture: 'Uložit tento pohled jako pohlednici',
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
      'Slunce stojí tam, kde nad Prahou opravdu je. Období znamená barvy, ne dnešní počasí.',
    tour: 'Let nad zahradami',
    tourStart: 'Proletět zahrady',
    tourStop: (stop: number, total: number) => `${stop} z ${total}`,
    tourBack: 'Předchozí zahrada',
    tourNext: 'Další zahrada',
    tourOpen: 'Otevřít zahradu',
    tourEnd: 'Ukončit let',
    legendNote:
      'Město, kopce a řeka ze skutečných dat. Zahrady jsou zvětšené ilustrace, ne plánky.',
    disclaimer:
      'Podle uvedených zdrojů. Před cestou ověřte změny; zahrada na modelu je zvětšená ilustrace, ne plánek',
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
