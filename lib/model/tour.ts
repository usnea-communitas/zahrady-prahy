/** The order in which the guided flight visits the gardens: always on to the
 * nearest one not yet seen, starting in the west. */
import { gardenGround } from './places.generated.ts';

export const tourOrder: readonly string[] = (() => {
  const left = Object.keys(gardenGround);
  left.sort((a, b) => gardenGround[a][0] - gardenGround[b][0]);
  const order = [left.shift()!];
  while (left.length) {
    const [x, , z] = gardenGround[order[order.length - 1]];
    const far = (id: string) =>
      Math.hypot(gardenGround[id][0] - x, gardenGround[id][2] - z);
    left.sort((a, b) => far(a) - far(b));
    order.push(left.shift()!);
  }
  return order;
})();
