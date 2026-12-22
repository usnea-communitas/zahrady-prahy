/** The sign of the atlas: a beetroot, drawn in its inks (public/favicon.svg). */
export function BrandMark() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#187a41"
        d="M31 27C20 25 13 17 14 6c9 0 16 6 18 15 1-9 8-16 18-17 1 12-6 21-17 23z"
      />
      <path fill="#8cc63f" d="M31 25c-3-8-2-15 2-22 5 6 5 15 1 22z" />
      <path
        fill="#d6336c"
        d="M32 24c13 0 20 6 20 15 0 10-9 15-15 18-3 1-4 4-5 6-1-2-2-5-5-6-6-3-15-8-15-18 0-9 7-15 20-15z"
      />
      <path
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M19 40c1 5 4 8 8 10M18 34l.2-.8"
      />
    </svg>
  );
}
