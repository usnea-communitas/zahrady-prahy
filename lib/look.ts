/** How the atlas shows a garden: a short name for the plate on the map, and
 * the painting of it. The full name stands everywhere else. */
const shortNames: Readonly<Record<string, string>> = {
  metrofarm: 'MetroFarm',
  prales: 'Prales',
  kotlaska: 'Kotlaska',
  troja: 'Troja',
  mecislavka: 'Mečislavka',
  vidimova: 'Vidimova',
  prokopka: 'Prokopka',
  'velky-haj': 'Velký háj',
  liboza: 'LIBÓZA',
  prazelenina: 'Prazelenina',
  'na-plani': 'Na Pláni',
  'zizkovska-zahradka': 'Žižkovská',
  'na-polske': 'Na Polské',
};

export const shortName = (id: string) => shortNames[id];
/** The painting of a garden, 1000 × 563, the same 640 wide, and a square cut
 * of what the garden is known for, 240 wide. */
export const painting = (id: string) => `/gardens/${id}-painting.webp`;
export const mediumPainting = (id: string) =>
  `/gardens/${id}-painting-640.webp`;
export const smallPicture = (id: string) => `/gardens/${id}-round.webp`;
