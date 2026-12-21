/**
 * The visitor's own marks in the atlas: which gardens they want to see and
 * which they have visited. They stay in this browser (`localStorage`); nothing
 * is sent anywhere.
 */
export const MY_GARDENS_KEY = 'zahrady.moje';

export type GardenMark = 'want' | 'been';
export type MyGardens = Readonly<Record<string, GardenMark>>;

/** Stored text is untrusted: unknown gardens and marks are dropped. */
export function parseMyGardens(
  text: string | null,
  gardenIds: readonly string[],
): MyGardens {
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, GardenMark] =>
          gardenIds.includes(entry[0]) &&
          (entry[1] === 'want' || entry[1] === 'been'),
      ),
    );
  } catch {
    return {};
  }
}

/** Sets a mark, or takes it away when the garden already carries it. */
export function toggleMark(
  marks: MyGardens,
  gardenId: string,
  mark: GardenMark,
): MyGardens {
  const { [gardenId]: current, ...rest } = marks;
  return current === mark ? rest : { ...rest, [gardenId]: mark };
}

export function countMarks(marks: MyGardens) {
  const all = Object.values(marks);
  return {
    want: all.filter((mark) => mark === 'want').length,
    been: all.filter((mark) => mark === 'been').length,
  };
}
