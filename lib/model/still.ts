/**
 * The still pictures of the overview, drawn by the live model itself
 * (scripts/build-model-stills.mjs). They are the first thing on the page and
 * all that a browser without WebGL needs. Sizes in screen units (camera.ts),
 * around the middle of the stage.
 */
export const MODEL_STILLS = {
  wide: {
    src: '/model/overview-wide.webp',
    width: 2.2,
    height: 1.3,
    pixels: 1760,
  },
  tall: {
    src: '/model/overview-tall.webp',
    width: 1.1,
    height: 1.1,
    pixels: 1100,
  },
} as const;

/** The same for each garden (gardenCamera), for its own page. */
export const gardenStills = (id: string) =>
  ({
    wide: {
      src: `/model/gardens/${id}-wide.webp`,
      width: 2.3,
      height: 1.3,
      pixels: 1500,
    },
    tall: {
      src: `/model/gardens/${id}-tall.webp`,
      width: 1.1,
      height: 2.5,
      pixels: 660,
    },
  }) as const;

/** Which of the two the stage takes; `layoutOf` in numbers. */
export const TALL_STAGE = '(max-aspect-ratio: 0.9999)';
export const WIDE_STAGE = '(min-aspect-ratio: 1/1)';
