/**
 * The still pictures of the drawn map, made by the live map itself
 * (scripts/build-picture-stills.mjs): the first thing on the page, and all
 * that a browser without WebGL needs. Each covers the whole PLANE.
 */
export const PICTURE_STILLS = {
  wide: { name: '/picture/prague-wide', scale: 56, ratio: 1.25 },
  tall: { name: '/picture/prague-tall', scale: 23, ratio: 2 },
} as const;
/** The layout puts the map above the text: see app/styles/base.css. */
export const NARROW = '(max-width: 1199px) and (orientation: portrait)';
export const WIDE = '(min-width: 1200px), (orientation: landscape)';
/** The light of the still pictures: a summer day. */
export const DAYLIGHT = new Date('2026-06-21T11:00:00Z');
