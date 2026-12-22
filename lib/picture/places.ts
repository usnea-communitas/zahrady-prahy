/**
 * Where things stand on the painted map, in hundredths of its 1672 × 941
 * pixels. The painting is an artist's view, not a projection: Prague is
 * painted as one remembers it, and outlying districts are brought closer. The
 * gardens were placed on it by hand, each on its side of the river and among
 * the right neighbours; the real coordinates are in lib/gardens.ts and lead to
 * real maps and to the 3D model.
 */
export type Point = { x: number; y: number };

export const paintedGardens: Readonly<Record<string, Point>> = {
  metrofarm: { x: 8.95, y: 1.27 },
  troja: { x: 10.2, y: 1.13 },
  'na-polske': { x: 11.7, y: 0.94 },
  prales: { x: 14.38, y: 1.6 },
  kotlaska: { x: 12.71, y: 2.73 },
  prazelenina: { x: 10.37, y: 2.26 },
  liboza: { x: 2.51, y: 3.29 },
  'na-plani': { x: 4.51, y: 6.02 },
  prokopka: { x: 3.01, y: 7.72 },
  'zizkovska-zahradka': { x: 12.87, y: 4.33 },
  mecislavka: { x: 10.7, y: 6.4 },
  'velky-haj': { x: 9.7, y: 8.09 },
  vidimova: { x: 13.54, y: 7.53 },
};

/** The landmarks one can find in the painting, by their ids in
 * lib/model/labels.ts: the foot of each, where its name is written. */
export const paintedPlaces: Readonly<Record<string, Point>> = {
  castle: { x: 3.95, y: 3.08 },
  vysehrad: { x: 8.25, y: 6.62 },
  'zizkov-tower': { x: 12.62, y: 5.34 },
  petrin: { x: 3.63, y: 5.36 },
  'charles-bridge': { x: 7.75, y: 4.74 },
  'old-town-square': { x: 10.27, y: 3.36 },
  vltava: { x: 6.75, y: 7.25 },
};
export const isPainted = ({ id }: { id: string }) => id in paintedPlaces;

/** The river from the north to the south, along its middle. */
export const riverCourse: readonly Point[] = [
  { x: 7.9, y: 1.17 },
  { x: 8.18, y: 1.34 },
  { x: 8.38, y: 1.58 },
  { x: 8.35, y: 1.92 },
  { x: 8.01, y: 2.22 },
  { x: 7.75, y: 2.42 },
  { x: 7.61, y: 2.63 },
  { x: 7.63, y: 2.87 },
  { x: 7.74, y: 3.11 },
  { x: 7.74, y: 3.36 },
  { x: 7.6, y: 3.59 },
  { x: 7.5, y: 3.86 },
  { x: 7.53, y: 4.13 },
  { x: 7.57, y: 4.4 },
  { x: 7.62, y: 4.66 },
  { x: 7.62, y: 4.96 },
  { x: 7.39, y: 5.28 },
  { x: 7.08, y: 5.59 },
  { x: 6.85, y: 5.92 },
  { x: 6.71, y: 6.28 },
  { x: 6.68, y: 6.63 },
  { x: 6.81, y: 6.93 },
  { x: 6.97, y: 7.24 },
  { x: 6.97, y: 7.57 },
  { x: 6.79, y: 7.89 },
  { x: 6.46, y: 8.2 },
  { x: 6.15, y: 8.48 },
  { x: 5.98, y: 8.76 },
  { x: 5.88, y: 9.05 },
  { x: 5.82, y: 9.25 },
  { x: 5.75, y: 9.41 },
];
