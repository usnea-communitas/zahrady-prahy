/**
 * The painting itself (scripts/painted-map/): the first thing on the page, all
 * that a browser without WebGL needs, and what the live map moves. The large
 * one is for sharp screens and for coming close.
 */
export const PAINTING = {
  small: { name: '/picture/prague', width: 1672, height: 1536 },
  large: { name: '/picture/prague-large', width: 3344, height: 3072 },
} as const;
/** The layout puts the map above the text: see app/styles/base.css. */
export const NARROW = '(max-width: 1199px) and (orientation: portrait)';
/** The light of the painting: a late summer afternoon. */
export const DAYLIGHT = new Date('2026-06-21T11:00:00Z');
