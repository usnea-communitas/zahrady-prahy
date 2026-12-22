/**
 * Names written over the model, so a visitor finds their bearings: a few from
 * afar, more as the camera comes closer. The same names answer the search.
 * Places are approximate middles read from OpenStreetMap data (© OpenStreetMap
 * contributors, ODbL, via Overture Maps).
 */
import { normalizeSearch } from '../garden-search.ts';
import type { Localized } from '../i18n.ts';
import { toModel } from './geo.ts';

export type LabelKind = 'landmark' | 'district' | 'green' | 'water';
export type ModelLabel = {
  id: string;
  kind: LabelKind;
  name: Localized;
  x: number;
  z: number;
  /** Kilometres above the ground, over a tower. */
  lift: number;
  /** Shown while the camera is closer than this many kilometres. */
  from: number;
  /** The distance from which the camera shows the place. */
  view: number;
};

type Row = readonly [
  id: string,
  lat: number,
  lon: number,
  name: string | Localized,
  from: number,
  lift?: number,
];
const both = (name: string | Localized): Localized =>
  typeof name === 'string' ? { en: name, cs: name } : name;
const rows = (kind: LabelKind, view: number, list: readonly Row[]) =>
  list.map(([id, lat, lon, name, from, lift = 0.05]): ModelLabel => ({
    id,
    kind,
    name: both(name),
    ...toModel({ lat, lon }),
    lift,
    from,
    view,
  }));

/** The more important first: where two would touch, the first one stays. */
export const modelLabels: readonly ModelLabel[] = [
  ...rows('landmark', 2.4, [
    [
      'castle',
      50.0905,
      14.4005,
      { en: 'Prague Castle', cs: 'Pražský hrad' },
      99,
      0.24,
    ],
    ['vysehrad', 50.0645, 14.4178, 'Vyšehrad', 99, 0.17],
    [
      'zizkov-tower',
      50.081,
      14.4513,
      { en: 'Žižkov Tower', cs: 'Žižkovský vysílač' },
      26,
      0.46,
    ],
    ['petrin', 50.0835, 14.3951, 'Petřín', 26, 0.21],
    [
      'charles-bridge',
      50.0865,
      14.4114,
      { en: 'Charles Bridge', cs: 'Karlův most' },
      9,
      0.09,
    ],
    [
      'old-town-square',
      50.0876,
      14.4212,
      { en: 'Old Town Square', cs: 'Staroměstské náměstí' },
      6,
      0.17,
    ],
    [
      'national-theatre',
      50.0812,
      14.4136,
      { en: 'National Theatre', cs: 'Národní divadlo' },
      5,
      0.1,
    ],
    [
      'national-museum',
      50.0789,
      14.4308,
      { en: 'National Museum', cs: 'Národní muzeum' },
      5,
      0.1,
    ],
  ]),
  ...rows('water', 5, [
    ['vltava', 50.0195, 14.3985, 'Vltava', 99, 0],
    ['vltava-north', 50.1055, 14.4555, 'Vltava', 14, 0],
    [
      'hostivar-dam',
      50.0385,
      14.5385,
      { en: 'Hostivař reservoir', cs: 'Hostivařská přehrada' },
      12,
      0,
    ],
  ]),
  ...rows('district', 4.5, [
    ['holesovice', 50.1029, 14.4403, 'Holešovice', 40],
    ['zizkov', 50.0856, 14.4716, 'Žižkov', 40],
    ['smichov', 50.0725, 14.4025, 'Smíchov', 40],
    ['dejvice', 50.1035, 14.3896, 'Dejvice', 40],
    ['chodov', 50.0318, 14.5036, 'Chodov', 40],
    ['kbely', 50.1307, 14.5464, 'Kbely', 40],
    ['bohnice', 50.1341, 14.416, 'Bohnice', 40],
    ['stodulky', 50.0483, 14.3124, 'Stodůlky', 40],
    ['liben', 50.1085, 14.4749, 'Libeň', 22],
    ['vinohrady', 50.0758, 14.4479, 'Vinohrady', 22],
    ['nusle', 50.0608, 14.438, 'Nusle', 22],
    ['krc', 50.0357, 14.4458, 'Krč', 22],
    ['liboc', 50.0932, 14.3199, 'Liboc', 22],
    ['troja', 50.119, 14.4223, 'Troja', 22],
    ['brevnov', 50.0845, 14.3615, 'Břevnov', 22],
    ['vysocany', 50.1088, 14.5023, 'Vysočany', 22],
    ['modrany', 50.0098, 14.407, 'Modřany', 22],
    ['hostivar', 50.0523, 14.5293, 'Hostivař', 22],
    [
      'stare-mesto',
      50.0858,
      14.4188,
      { en: 'Old Town', cs: 'Staré Město' },
      14,
    ],
    ['nove-mesto', 50.0768, 14.4233, { en: 'New Town', cs: 'Nové Město' }, 14],
    ['mala-strana', 50.0872, 14.4048, 'Malá Strana', 9],
    ['karlin', 50.0932, 14.4499, 'Karlín', 14],
    ['vrsovice', 50.0688, 14.4604, 'Vršovice', 16],
    ['michle', 50.0506, 14.4598, 'Michle', 16],
    ['strasnice', 50.0698, 14.493, 'Strašnice', 18],
    ['zabehlice', 50.0573, 14.4963, 'Záběhlice', 16],
    ['malesice', 50.083, 14.5121, 'Malešice', 16],
    ['prosek', 50.1206, 14.4979, 'Prosek', 18],
    ['letnany', 50.137, 14.5149, 'Letňany', 18],
    ['kobylisy', 50.1264, 14.4537, 'Kobylisy', 18],
    ['cimice', 50.1406, 14.4301, 'Čimice', 14],
    ['dablice', 50.1452, 14.4822, 'Ďáblice', 18],
    ['bubenec', 50.1032, 14.4041, 'Bubeneč', 14],
    ['suchdol', 50.1387, 14.3771, 'Suchdol', 18],
    ['radlice', 50.0584, 14.3886, 'Radlice', 14],
    ['kosire', 50.0691, 14.3721, 'Košíře', 16],
    ['jinonice', 50.0541, 14.3635, 'Jinonice', 16],
    ['velka-ohrada', 50.0402, 14.3482, 'Velká Ohrada', 12],
    ['malvazinky', 50.0641, 14.3925, 'Malvazinky', 7],
    ['repy', 50.0693, 14.3055, 'Řepy', 18],
    ['ruzyne', 50.0855, 14.3028, 'Ruzyně', 18],
    ['podoli', 50.0546, 14.4215, 'Podolí', 14],
    ['branik', 50.0338, 14.4191, 'Braník', 16],
    ['haje', 50.0325, 14.5317, 'Háje', 16],
    ['kunratice', 50.0133, 14.4836, 'Kunratice', 18],
    ['uhrineves', 50.0344, 14.5912, 'Uhříněves', 24],
    ['cerny-most', 50.1047, 14.577, 'Černý Most', 18],
    ['dolni-pocernice', 50.0859, 14.5757, 'Dolní Počernice', 20],
    ['kyje', 50.0955, 14.5528, 'Kyje', 16],
    ['podhori', 50.1245, 14.4012, 'Podhoří', 7],
  ]),
  ...rows('green', 3.6, [
    ['sarka', 50.0985, 14.3276, 'Divoká Šárka', 24],
    [
      'stromovka',
      50.1065,
      14.4207,
      { en: 'Stromovka Park', cs: 'Stromovka' },
      16,
    ],
    ['letna', 50.0957, 14.4195, 'Letná', 11],
    ['vitkov', 50.0885, 14.4501, 'Vítkov', 11],
    [
      'hvezda',
      50.0823,
      14.3295,
      { en: 'Hvězda reserve', cs: 'Obora Hvězda' },
      16,
    ],
    [
      'prokop-valley',
      50.0406,
      14.3757,
      { en: 'Prokop Valley', cs: 'Prokopské údolí' },
      20,
    ],
    [
      'kunratice-forest',
      50.0244,
      14.4709,
      { en: 'Kunratice Forest', cs: 'Kunratický les' },
      20,
    ],
    ['krc-forest', 50.0275, 14.4535, { en: 'Krč Forest', cs: 'Krčský les' }, 9],
    ['cisarsky', 50.1128, 14.4075, 'Císařský ostrov', 9],
    ['zoo', 50.1174, 14.4058, { en: 'Prague Zoo', cs: 'Zoo Praha' }, 8],
    [
      'botanic-garden',
      50.1216,
      14.4142,
      { en: 'Botanic Garden', cs: 'Botanická zahrada' },
      8,
    ],
    [
      'olsany',
      50.0802,
      14.4731,
      { en: 'Olšany Cemeteries', cs: 'Olšanské hřbitovy' },
      9,
    ],
    ['parukarka', 50.0851, 14.4611, 'Parukářka', 6],
  ]),
];

/** The names a search means: whole words from their beginning, two at most.
 * `known` leaves out what the map in sight does not show. */
export function placesMatching(
  query: string,
  known: (label: ModelLabel) => boolean = () => true,
): ModelLabel[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length || words.join('').length < 3) return [];
  const seen = new Set<string>();
  return modelLabels
    .filter(known)
    .filter(({ name }) =>
      Object.values(name).some((text) => {
        const parts = normalizeSearch(text).split(' ');
        return words.every((word) =>
          parts.some((part) => part.startsWith(word)),
        );
      }),
    )
    .filter(({ name }) => !seen.has(name.cs) && seen.add(name.cs))
    .slice(0, 2);
}
