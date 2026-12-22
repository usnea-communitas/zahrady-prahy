/**
 * The still pictures of the overview, drawn by the live model itself
 * (scripts/build-model-stills.mjs). They stand on the stage until the live
 * model does, and stay where it cannot run. Sizes in screen units (camera.ts),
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
