/** Buildings everyone finds their way by, drawn large on the picture map. The
 * same places keep the houses away in scripts/picture-map/landmarks.json. */
import { placeOf, type Point } from './camera.ts';

type Row = readonly [
  id: LandmarkId,
  lat: number,
  lon: number,
  /** Height of the drawing in kilometres of the map. */
  height: number,
  /** Room around it: it shows once that is wide enough on the screen. */
  room: number,
];
export type LandmarkId =
  | 'castle'
  | 'tyn'
  | 'petrin'
  | 'zizkov-tower'
  | 'vysehrad'
  | 'national-theatre'
  | 'bridge-tower'
  | 'national-museum'
  | 'dancing-house'
  | 'hvezda'
  | 'troja-chateau'
  | 'station';

const rows: readonly Row[] = [
  ['castle', 50.0905, 14.4005, 0.95, 9],
  ['zizkov-tower', 50.081, 14.4513, 1.05, 9],
  ['vysehrad', 50.0645, 14.4178, 0.8, 9],
  ['petrin', 50.0835, 14.3951, 0.72, 1.6],
  ['tyn', 50.0876, 14.4225, 0.62, 1.1],
  ['national-museum', 50.0789, 14.4308, 0.46, 1.1],
  ['national-theatre', 50.0812, 14.4136, 0.42, 0.72],
  ['bridge-tower', 50.0862, 14.4136, 0.4, 0.5],
  ['dancing-house', 50.0755, 14.4141, 0.38, 0.62],
  ['hvezda', 50.0832, 14.3263, 0.42, 0.8],
  ['troja-chateau', 50.1165, 14.4128, 0.36, 0.5],
  ['station', 50.083, 14.436, 0.3, 0.6],
];
export const landmarks: readonly (Point & {
  id: LandmarkId;
  height: number;
  room: number;
})[] = rows.map(([id, lat, lon, height, room]) => ({
  id,
  ...placeOf({ lat, lon }),
  height,
  room,
}));
