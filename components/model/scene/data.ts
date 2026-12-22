/** Reads the prepared data of the model (scripts/prague-model). */
import { MODEL_SIZE, modelHeight } from '@/lib/model/geo';

const BASE = '/model/prague-base.zpm';
const DETAIL = '/model/prague-detail.zpm';

async function unpack(address: string, signal: AbortSignal) {
  const response = await fetch(address, { signal });
  if (!response.ok || !response.body)
    throw new Error(`${address}: ${response.status}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

class Reader {
  private offset = 0;
  private bytes: Uint8Array;
  constructor(buffer: ArrayBuffer) {
    this.bytes = new Uint8Array(buffer);
  }
  header(count: number) {
    const view = new DataView(this.bytes.buffer, this.offset, count * 4);
    this.offset += count * 4;
    return Array.from({ length: count }, (_, i) => view.getUint32(i * 4, true));
  }
  take(count: number) {
    return this.bytes.subarray(this.offset, (this.offset += count));
  }
  /** Low bytes first, then high bytes: packed that way they shrink better. */
  wide(count: number) {
    const [low, high] = [this.take(count), this.take(count)];
    return Uint16Array.from(low, (value, i) => value | (high[i] << 8));
  }
}

export type Houses = {
  count: number;
  x: Uint16Array;
  z: Uint16Array;
  length: Uint8Array;
  width: Uint8Array;
  turn: Uint8Array;
  height: Uint8Array;
};
const readHouses = (reader: Reader, count: number): Houses => ({
  count,
  x: reader.wide(count),
  z: reader.wide(count),
  length: reader.take(count),
  width: reader.take(count),
  turn: reader.take(count),
  height: reader.take(count),
});

/** A 16-bit coordinate to kilometres. */
export const kilometres = (value: number, size: number) =>
  (value / 65535 - 0.5) * size;

export class Terrain {
  /** Metres above sea level, row by row from the north-west. */
  readonly metres: Float32Array;
  constructor(
    readonly columns: number,
    readonly rows: number,
    packed: Uint16Array,
    /** Woods in the low four bits, orchards and allotments in the high. */
    readonly plants: Uint8Array,
  ) {
    this.metres = new Float32Array(columns * rows);
    let first = 0;
    for (let row = 0; row < rows; row++) {
      let value = 0;
      for (let column = 0; column < columns; column++) {
        const i = row * columns + column;
        const delta = (packed[i] >>> 1) ^ -(packed[i] & 1);
        value = column ? value + delta : (first += delta);
        this.metres[i] = value / 20;
      }
    }
  }
  /** Height of the ground in the model at a place, in kilometres. */
  readonly at = (x: number, z: number) => {
    const u = Math.min(
      this.columns - 1.001,
      Math.max(0, (x / MODEL_SIZE.x + 0.5) * (this.columns - 1)),
    );
    const v = Math.min(
      this.rows - 1.001,
      Math.max(0, (z / MODEL_SIZE.z + 0.5) * (this.rows - 1)),
    );
    const [column, row] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - column, v - row];
    const i = row * this.columns + column;
    const m = this.metres;
    const top = m[i] * (1 - fu) + m[i + 1] * fu;
    const low = m[i + this.columns] * (1 - fu) + m[i + this.columns + 1] * fu;
    return modelHeight(top * (1 - fv) + low * fv);
  };
}

export async function loadBase(signal: AbortSignal) {
  const reader = new Reader(await unpack(BASE, signal));
  const [version, columns, rows, trees, houses] = reader.header(5);
  if (version !== 1) throw new Error('unknown model data');
  const packed = reader.wide(columns * rows);
  const terrain = new Terrain(
    columns,
    rows,
    packed,
    reader.take(columns * rows),
  );
  return {
    terrain,
    trees: { count: trees, x: reader.wide(trees), z: reader.wide(trees) },
    houses: readHouses(reader, houses),
  };
}
export async function loadDetail(signal: AbortSignal) {
  const reader = new Reader(await unpack(DETAIL, signal));
  const [version, count] = reader.header(2);
  if (version !== 1) throw new Error('unknown model data');
  return readHouses(reader, count);
}
export async function loadPicture(address: string, signal: AbortSignal) {
  const response = await fetch(address, { signal });
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
}
