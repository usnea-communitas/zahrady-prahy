/**
 * The ground of the 3D model: Prague in kilometres around MODEL_ORIGIN,
 * x to the east, z to the south, y up. The same flat projection is used by
 * scripts/prague-model, which prepares the data in public/model/.
 */
export const MODEL_ORIGIN = { lat: 50.08, lon: 14.445 } as const;
/** Size of the modelled piece of land in kilometres, west–east and north–south. */
export const MODEL_SIZE = { x: 22.9, z: 16.7 } as const;
const KM_PER_DEGREE_LAT = 111.195;
const KM_PER_DEGREE_LON = Math.cos((MODEL_ORIGIN.lat * Math.PI) / 180) * 111.32;

export function toModel(point: { lat: number; lon: number }) {
  return {
    x: (point.lon - MODEL_ORIGIN.lon) * KM_PER_DEGREE_LON,
    z: -(point.lat - MODEL_ORIGIN.lat) * KM_PER_DEGREE_LAT,
  };
}

/** Hills and valleys are drawn 2.6 times higher than they are (the note in
 * "About the map" says so): seen from this far they would look flat. */
export const HEIGHT_EXAGGERATION = 2.6;
const BASE_METRES = 175;
/** Metres above sea level to the height in the model. */
export const modelHeight = (metres: number) =>
  ((metres - BASE_METRES) / 1000) * HEIGHT_EXAGGERATION;
