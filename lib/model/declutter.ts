/** Which names may stand on the stage together without touching. */
export type Box = { x: number; y: number; width: number; height: number };

const apart = (a: Box, b: Box, gap: number) =>
  Math.abs(a.x - b.x) * 2 >= a.width + b.width + gap * 2 ||
  Math.abs(a.y - b.y) * 2 >= a.height + b.height + gap * 2;

/**
 * Walks through the names in order of importance and keeps each that has room
 * among `fixed` things and the names kept before it. A name that already
 * shows needs a little less room than a new one, so names do not flicker.
 * Boxes are given by their middle.
 */
export function declutter(
  names: readonly (Box | null)[],
  fixed: readonly Box[],
  shown: readonly boolean[],
) {
  const kept: Box[] = [];
  return names.map((name, i) => {
    if (!name) return false;
    const gap = shown[i] ? 1 : 7;
    const free = [...fixed, ...kept].every((other) => apart(name, other, gap));
    if (free) kept.push(name);
    return free;
  });
}
