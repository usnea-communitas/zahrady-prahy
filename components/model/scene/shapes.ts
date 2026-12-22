import { IcosahedronGeometry } from 'three';

export { seeded } from './builder';
/** The crown of a tree: twenty triangles are enough from this far. */
export const balls20 = () => {
  const shape = new IcosahedronGeometry(1, 0);
  shape.deleteAttribute('uv');
  return shape;
};
