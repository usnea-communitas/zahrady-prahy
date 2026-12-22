/** How the atlas shows a garden: a short name for the plate on the map and the
 * ink its picture is printed on. The full name stands everywhere else. */
type Cover = 'yolk' | 'sky' | 'rose' | 'peach' | 'ice';

const looks: Readonly<Record<string, readonly [short: string, cover: Cover]>> =
  {
    metrofarm: ['MetroFarm', 'yolk'],
    prales: ['Prales', 'rose'],
    kotlaska: ['Kotlaska', 'sky'],
    troja: ['Troja', 'peach'],
    mecislavka: ['Mečislavka', 'ice'],
    vidimova: ['Vidimova', 'yolk'],
    prokopka: ['Prokopka', 'sky'],
    'velky-haj': ['Velký háj', 'peach'],
    liboza: ['LIBÓZA', 'rose'],
    prazelenina: ['Prazelenina', 'ice'],
    'na-plani': ['Na Pláni', 'yolk'],
    'zizkovska-zahradka': ['Žižkovská', 'sky'],
    'na-polske': ['Na Polské', 'rose'],
  };

export const shortName = (id: string) => looks[id][0];
export const cover = (id: string) => looks[id][1];
/** The drawing of a garden, 960 pixels wide, and a small one for lists. */
export const drawing = (id: string) => `/gardens/${id}.webp`;
export const smallDrawing = (id: string) => `/gardens/${id}-small.webp`;
