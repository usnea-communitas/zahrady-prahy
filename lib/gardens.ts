/**
 * The garden catalogue and the shared search/filter logic.
 *
 * Names, districts and street addresses are proper nouns and stay in Czech.
 * Everything else a visitor reads is bilingual (`{ cs, en }`). `lat`/`lon`
 * are public-source coordinates used for the real-map link; `artPositions`
 * are editorial placements on the illustration and are never used for
 * navigation.
 */
import type {
  Garden as CatalogueGarden,
  GardenCategory,
} from './garden-catalogue.ts';
import {
  factAnswer,
  gardenMatches,
  searchAnswer,
  type Answer,
} from './garden-search.ts';
import {
  gardenVisits,
  type GardenVisit,
  type VisitFactKey,
} from './garden-visits.ts';
import type { Locale, Localized } from './i18n.ts';

export {
  categoryLabels,
  tagLabels,
  type GardenCategory,
  type GardenTag,
} from './garden-catalogue.ts';
export { normalizeSearch, type Answer } from './garden-search.ts';

export type Garden = CatalogueGarden & { visit: GardenVisit };

const prague = (number: string | number): Localized => ({
  cs: `Praha ${number}`,
  en: `Prague ${number}`,
});

const gardenRecords: Omit<Garden, 'artPosition' | 'visit'>[] = [
  {
    id: 'metrofarm',
    name: 'MetroFarm Císařský ostrov',
    gloss: 'MetroFarm on Císařský Island',
    district: 'Císařský ostrov',
    area: prague(7),
    description: {
      cs: 'Komunitní zahrada a městská farma s vlastními záhonky, společným políčkem, kompostem i zvířaty.',
      en: 'A community garden and urban farm with individual beds, a shared field, compost and animals.',
    },
    tags: ['beds', 'volunteering', 'animals', 'compost'],
    lat: 50.1121511,
    lon: 14.4147114,
    sourceUrl: 'https://www.metrofarm.cz/metrofarm/',
    illustration: '/gardens/metrofarm-illustrated.webp',
    category: 'urban-farm',
  },
  {
    id: 'prales',
    name: 'Komunitní zahrada Prales',
    gloss: 'Prales Community Garden',
    district: 'Kbely',
    area: prague(19),
    description: {
      cs: 'Bezbariérová zahrada ekocentra s vyvýšenými záhony, foliovníkem, dešťovou vodou a kompostem.',
      en: 'A wheelchair-accessible eco-centre garden with raised beds, a polytunnel, rainwater and compost.',
    },
    tags: ['accessible', 'compost', 'eco-centre'],
    lat: 50.1336044,
    lon: 14.5607443,
    sourceUrl:
      'https://lesypraha.cz/vzdelavani/ekocentrum-prales/komunitni-zahrada/',
    illustration: '/gardens/prales-illustrated.webp',
    category: 'education',
  },
  {
    id: 'kotlaska',
    name: 'Komunitní centrum a zahrada Kotlaska',
    gloss: 'Kotlaska Community Centre and Garden',
    district: 'Libeň',
    area: prague(8),
    description: {
      cs: 'Rozlehlá zahrada se starým sadem, komunitními záhonky, programem pro děti a kulturními akcemi.',
      en: 'A spacious garden with an old orchard, community beds, a programme for children and cultural events.',
    },
    tags: ['orchard', 'children', 'events'],
    lat: 50.1071472,
    lon: 14.476603,
    sourceUrl: 'https://www.kckotlaska.cz/',
    illustration: '/gardens/kotlaska-illustrated.webp',
    category: 'community',
  },
  {
    id: 'troja',
    name: 'Komunitní zahrada Troja',
    gloss: 'Troja Community Garden',
    district: 'Podhoří',
    area: { cs: 'Praha-Troja', en: 'Prague-Troja' },
    description: {
      cs: 'Místo pro sousedy a rodiny, které spojuje pěstování, veřejný kompostér, knihobudku a týpí.',
      en: 'A place for neighbours and families that brings together growing, a public composter, a book exchange box and a tipi.',
    },
    tags: ['families', 'compost', 'book-box'],
    lat: 50.1267793,
    lon: 14.4078329,
    sourceUrl: 'https://www.komunitnizahrada.cz/',
    illustration: '/gardens/troja-illustrated.webp',
    category: 'community',
  },
  {
    id: 'mecislavka',
    name: 'Vnitroblok Mečislavka',
    gloss: 'Mečislavka Courtyard',
    district: 'Nusle',
    area: prague(4),
    description: {
      cs: 'Veřejně přístupná zahrada s vyvýšenými záhony, kompostérem, ohništěm a grilem.',
      en: 'A publicly accessible garden with raised beds, a composter, a fire pit and a grill.',
    },
    tags: ['public', 'compost', 'beds'],
    lat: 50.0649253,
    lon: 14.4442846,
    sourceUrl: 'https://www.vnitrobloky.cz/mecislavka',
    illustration: '/gardens/mecislavka-illustrated.webp',
    category: 'courtyard',
  },
  {
    id: 'vidimova',
    name: 'Komunitní zahrada Vidimova',
    gloss: 'Vidimova Community Garden',
    district: 'Chodov',
    area: prague(11),
    description: {
      cs: 'Sousedská zahrada mezi domy, která vrací pěstování a společná setkání do sídliště.',
      en: 'A neighbourhood garden between apartment blocks that brings growing and shared gatherings back to the housing estate.',
    },
    tags: ['housing-estate', 'neighbourhood', 'beds'],
    lat: 50.0254095,
    lon: 14.5248575,
    sourceUrl: 'https://www.kokoza.cz/projekty/komunitni-zahrada-vidimova/',
    illustration: '/gardens/vidimova-illustrated.webp',
    category: 'community',
  },
  {
    id: 'prokopka',
    name: 'Zahrada Prokopka',
    gloss: 'Prokopka Garden',
    district: 'Velká Ohrada',
    area: prague(13),
    description: {
      cs: 'Komunitní zahrada na školním pozemku, kde spolek Pro kořínky pořádá pěstební i sousedské akce.',
      en: 'A community garden on school grounds where the association Pro kořínky holds growing and neighbourhood events.',
    },
    tags: ['school', 'workshops', 'neighbourhood'],
    lat: 50.0398094,
    lon: 14.3437361,
    sourceUrl: 'https://www.zahradaprokopka.cz/',
    illustration: '/gardens/prokopka-illustrated.webp',
    category: 'education',
  },
  {
    id: 'velky-haj',
    name: 'Komunitní zahrada Velký háj',
    gloss: 'Velký háj Community Garden',
    district: 'Krč',
    area: prague(4),
    description: {
      cs: 'Pětihektarová zahrada u lesa se záhony, pergolou, včelími úly a výběhem pro koně; přibýt má i květnatá louka.',
      en: 'A five-hectare garden by the forest with beds, a pergola, beehives and a horse paddock; a flower meadow is to follow.',
    },
    tags: ['new-place', 'orchard', 'beds'],
    lat: 50.0327,
    lon: 14.4446,
    locationStatus: { cs: 'orientační poloha', en: 'approximate location' },
    sourceUrl:
      'https://tucnak.praha4.cz/06-2026/pestujte-ovoce-a-zeleninu-v-nove-komunitni-zahrade',
    illustration: '/gardens/velky-haj-illustrated.webp',
    category: 'nature',
  },
  {
    id: 'liboza',
    name: 'Komunitní zahrada LIBÓZA',
    gloss: 'LIBÓZA Community Garden',
    district: 'Liboc',
    area: prague(6),
    description: {
      cs: 'Sousedská zahrada u obory Hvězda s vyvýšenými záhony, jedlými keři, kompostem a dřevěným altánem.',
      en: 'A neighbourhood garden by the Hvězda game reserve with raised beds, edible shrubs, compost and a wooden gazebo.',
    },
    tags: ['beds', 'compost', 'events'],
    lat: 50.086202,
    lon: 14.328564,
    sourceUrl: 'https://www.napadprosestku.cz/napady/komunitni-zahrada-liboza/',
    illustration: '/gardens/liboza-illustrated.webp',
    category: 'community',
  },
  {
    id: 'prazelenina',
    name: 'Prazelenina',
    district: 'Holešovice',
    area: prague(7),
    description: {
      cs: 'Pěstitelský klub u Vltavy se společnými i vlastními záhony, nářadím a komunitní maringotkou.',
      en: 'A growers’ club by the Vltava with shared and individual beds, tools and a community caravan.',
    },
    tags: ['beds', 'volunteering', 'neighbourhood'],
    lat: 50.106771,
    lon: 14.438531,
    sourceUrl: 'https://prazelenina.cz/',
    illustration: '/gardens/prazelenina-illustrated.webp',
    category: 'community',
  },
  {
    id: 'na-plani',
    name: 'Komunitní zahrada Na Pláni',
    gloss: 'Na Pláni Community Garden',
    district: 'Malvazinky',
    area: prague(5),
    description: {
      cs: 'Komunitní zahrada v obnoveném svažitém parku se zázemím pro sousedská setkání, cestami a výhledy.',
      en: 'A community garden in a restored hillside park with facilities for neighbourhood gatherings, paths and views.',
    },
    tags: ['public', 'events', 'neighbourhood'],
    lat: 50.0620561,
    lon: 14.3932811,
    locationStatus: { cs: 'orientační poloha', en: 'approximate location' },
    sourceUrl: 'https://www.praha5.cz/praha-5-otevrela-novy-park-na-plani/',
    illustration: '/gardens/na-plani-illustrated.webp',
    category: 'nature',
  },
  {
    id: 'zizkovska-zahradka',
    name: 'Žižkovská komunitní zahrádka',
    gloss: 'Žižkov Community Garden',
    district: 'Žižkov',
    area: prague(3),
    description: {
      cs: 'Permakulturní zahrada se záhonky, dýňovištěm, jahodami, ovocnými stromy, kompostem a prostorem pro akce.',
      en: 'A permaculture garden with beds, a pumpkin patch, strawberries, fruit trees, compost and space for events.',
    },
    tags: ['beds', 'compost', 'events'],
    lat: 50.085611,
    lon: 14.465931,
    sourceUrl: 'https://www.zizkovskazahradka.cz/',
    illustration: '/gardens/zizkovska-zahradka-illustrated.webp',
    category: 'community',
  },
  {
    id: 'na-polske',
    name: 'Komunitní zahrada Na Polské',
    gloss: 'Na Polské Community Garden',
    district: 'Čimice',
    area: prague(8),
    description: {
      cs: 'Přírodní zahrada s jurtou, ekologickým pěstováním a venkovním zázemím pro děti.',
      en: 'A natural garden with a yurt, ecological growing and outdoor facilities for children.',
    },
    tags: ['children', 'beds', 'ecology'],
    lat: 50.13762,
    lon: 14.4386,
    sourceUrl: 'https://napolske.eu/komunitni-zahrada/',
    illustration: '/gardens/na-polske-illustrated.webp',
    category: 'education',
  },
];

/** Editorial placement on storybook-v6, not a geographic projection.
 * Coordinates for navigation remain untouched. Outlying districts are compressed
 * into the atlas; every marker and detail explicitly identify this convention. */
export const artPositions: Record<string, { x: number; y: number }> = {
  metrofarm: { x: 53.5, y: 13.5 },
  troja: { x: 61, y: 12 },
  'na-polske': { x: 70, y: 10 },
  prales: { x: 86, y: 17 },
  kotlaska: { x: 76, y: 29 },
  prazelenina: { x: 62, y: 24 },
  liboza: { x: 15, y: 35 },
  'na-plani': { x: 27, y: 64 },
  prokopka: { x: 18, y: 82 },
  'zizkovska-zahradka': { x: 77, y: 46 },
  mecislavka: { x: 64, y: 68 },
  'velky-haj': { x: 58, y: 86 },
  vidimova: { x: 81, y: 80 },
};
export const gardens: Garden[] = gardenRecords.map((garden) => ({
  ...garden,
  artPosition: artPositions[garden.id],
  visit: gardenVisits[garden.id as keyof typeof gardenVisits],
}));
export type FilterId =
  | 'beds'
  | 'help'
  | 'children'
  | 'accessible'
  | 'compost'
  | 'events';
type FilterOption = {
  id: FilterId;
  label: Localized;
  /** The gardens it finds, each with the place in the facts that says so. */
  gardens: Readonly<Record<string, VisitFactKey | 'description'>>;
  /** What to look for there, to show the very sentence. */
  words: Localized<RegExp>;
};
/** Every answer stands on a sentence of the catalogue, shown with the result;
 * `tests/gardens.test.mjs` checks that the sentence is there. */
export const filterOptions: readonly FilterOption[] = [
  {
    id: 'beds',
    label: { cs: 'Chci záhonek', en: 'Get a bed' },
    gardens: {
      metrofarm: 'participation',
      prales: 'participation',
      kotlaska: 'participation',
      troja: 'participation',
      mecislavka: 'participation',
      prokopka: 'participation',
      prazelenina: 'participation',
      'zizkovska-zahradka': 'participation',
      'na-polske': 'participation',
    },
    words: {
      cs: /vlastni zahradka|zahon\S* je poradnik|chce pestovat|k pronajmu|vyvysenych zahonu|pestebni plocha|o zahonek|se zahonkem|vyvyseny zahon/,
      en: /individual plot|waiting list|to grow here|for rent|raised beds around|growing area|ask for a bed|with a bed|raised bed/,
    },
  },
  {
    id: 'help',
    label: { cs: 'Přidat se bez záhonku', en: 'Join in without a bed' },
    gardens: {
      metrofarm: 'participation',
      prazelenina: 'participation',
      prokopka: 'participation',
      'zizkovska-zahradka': 'participation',
    },
    words: {
      cs: /pracovni brigad|dobrovolnici|tri kategorie|bez zahonku/,
      en: /work party|volunteers look|three membership|without one/,
    },
  },
  {
    id: 'children',
    label: { cs: 'Pro děti', en: 'For children' },
    gardens: {
      kotlaska: 'description',
      troja: 'description',
      mecislavka: 'special',
      'na-polske': 'description',
    },
    words: {
      cs: /pro deti|rodiny|piskoviste/,
      en: /for children|families|sandpit/,
    },
  },
  {
    id: 'accessible',
    label: { cs: 'Bezbariérové', en: 'Wheelchair accessible' },
    gardens: { prales: 'accessibility', mecislavka: 'accessibility' },
    words: {
      cs: /bezbarierovou|pro vozickare/,
      en: /step-free|wheelchair users/,
    },
  },
  {
    id: 'events',
    label: { cs: 'Akce', en: 'Events' },
    gardens: {
      kotlaska: 'description',
      troja: 'participation',
      vidimova: 'access',
      prokopka: 'description',
      liboza: 'access',
      'na-plani': 'description',
      'zizkovska-zahradka': 'description',
    },
    words: {
      cs: /akcemi|akcich|akce|setkani/,
      en: /events|gatherings/,
    },
  },
  {
    id: 'compost',
    label: { cs: 'Kompost', en: 'Compost' },
    gardens: {
      metrofarm: 'description',
      prales: 'description',
      troja: 'description',
      mecislavka: 'description',
      liboza: 'description',
      'zizkovska-zahradka': 'description',
    },
    words: { cs: /kompost/, en: /compost/ },
  },
];
const filterById = (id: FilterId) =>
  filterOptions.find((option) => option.id === id);

export function matchesSearch(garden: Garden, query: string) {
  return gardenMatches(garden, query, gardens);
}
/** The sentence that says why a garden is among the results: the one a filter
 * stands on, or the one that holds the words searched for. */
export function resultAnswer(
  garden: Garden,
  query: string,
  filters: readonly FilterId[],
  locale: Locale,
): Answer | null {
  if (query.trim()) {
    const answer = searchAnswer(garden, query, locale, gardens);
    if (answer) return answer;
  }
  const option = filters.length ? filterById(filters.at(-1)!) : undefined;
  const key = option?.gardens[garden.id];
  return option && key ? factAnswer(garden, key, option.words, locale) : null;
}
/** Small square list thumbnail, made by `scripts/build-thumbnails.mjs`. */
export function thumbnailUrl(garden: Pick<Garden, 'id'>) {
  return `/gardens/thumbnails/${garden.id}.webp`;
}
/**
 * The illustration in three widths for the garden panel (Z-13): the 1000 px
 * original and the 640 and 800 px copies made by
 * `scripts/build-illustration-sizes.mjs`. The panel shows it at most about
 * 440 px wide, full width on a phone and 386 px in the panel beside the map.
 */
export function illustrationSrcSet(garden: Pick<Garden, 'illustration'>) {
  const copy = (width: number) =>
    garden.illustration.replace(/\.webp$/, `-${width}.webp`);
  return `${copy(640)} 640w, ${copy(800)} 800w, ${garden.illustration} 1000w`;
}
export const ILLUSTRATION_SIZES =
  '(max-width: 720px) calc(100vw + 13px), 386px';
export function navigationUrl(garden: Garden) {
  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(garden.lat + ',' + garden.lon)
  );
}

/** The same point in Mapy.com, the map most people in Czechia walk with
 * (documented addresses: developer.mapy.com; longitude comes first). */
export function mapyUrl(garden: Garden) {
  return `https://mapy.com/fnc/v1/showmap?mapset=outdoor&center=${garden.lon},${garden.lat}&zoom=17&marker=true`;
}

/**
 * A walk through several gardens in Mapy.com, in the shortest order as the
 * crow flies (documented address, at most fifteen stops on the way).
 */
export function walkUrl(ids: readonly string[]) {
  const stops = gardens.filter((garden) => ids.includes(garden.id));
  const [first, ...rest] = shortestWalk(stops);
  const at = (garden: Garden) => `${garden.lon},${garden.lat}`;
  const last = rest.pop();
  if (!first || !last) return null;
  const between = rest.length ? `&waypoints=${rest.map(at).join(';')}` : '';
  return `https://mapy.com/fnc/v1/route?mapset=outdoor&start=${at(first)}&end=${at(last)}&routeType=foot_fast${between}`;
}
/** From every garden always on to the nearest one left; the best of them. */
export function shortestWalk(stops: readonly Garden[]) {
  let best: Garden[] = [];
  let least = Infinity;
  for (const start of stops) {
    const walk = [start];
    const left = stops.filter((garden) => garden !== start);
    let length = 0;
    while (left.length) {
      const here = walk.at(-1)!;
      left.sort((a, b) => distanceKm(here, a) - distanceKm(here, b));
      length += distanceKm(here, left[0]);
      walk.push(left.shift()!);
    }
    if (length < least) [best, least] = [walk, length];
  }
  return best;
}

/** Distance as the crow flies between two gardens, in kilometres. */
export function distanceKm(
  a: Pick<Garden, 'lat' | 'lon'>,
  b: Pick<Garden, 'lat' | 'lon'>,
) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The nearest other gardens by their real coordinates, never by the drawing. */
export function nearestGardens(garden: Garden, count = 3) {
  return gardens
    .filter((other) => other.id !== garden.id)
    .map((other) => ({
      garden: other,
      km: distanceKm(garden, other),
      approximate: Boolean(garden.locationStatus ?? other.locationStatus),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}

export function filterGardenCatalogue(
  query: string,
  activeFilters: readonly FilterId[],
  category: GardenCategory | null,
) {
  return gardens.filter(
    (garden) =>
      matchesSearch(garden, query) &&
      (!category || garden.category === category) &&
      activeFilters.every((id) => garden.id in (filterById(id)?.gardens ?? {})),
  );
}
