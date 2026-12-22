# Browsers

The browser tests (`tests/e2e/`) run in Chromium in CI, and in WebKit (the
engine of Safari) and Firefox in the **Browsers** workflow beside it
(`BROWSER=webkit npm run test:e2e`, or `BROWSER=firefox`). Browsers is not a
required check; it is read before every merge. WebKit in Playwright is not
Safari on an iPhone: the phone's keyboard, the home screen and a screen
reader still need the real device (H4).

## Found and fixed

- **Safari downloaded pictures it did not show.** A `<picture>` added after the
  page has loaded makes WebKit fetch its `<img>` before it reads its `<source>`s.
  A picture that comes in more than one version therefore belongs in the static
  page; the still picture of the drawn map does. (Found on the painted map, which
  was removed in 3.0.0.)
- **Firefox crashed while axe read the panel.** With `aria-labelledby` pointing
  from a section of the panel to its heading, the page's process ended with
  signal 11 in about four of ten axe runs; without those references in none of 48. It was not seen without axe. The sections of the panel therefore carry the
  same words in `aria-label`.

## Known differences

- **WebKit without a graphics card** (the CI machines, containers) draws animation
  in software, at about two frames a second. The WebKit run therefore uses reduced
  motion, which the atlas honours, and the tests that wait for motion to settle or
  for focus to come back are marked `fixme` there (`WEBKIT_WITHOUT_GPU` in
  `tests/e2e/`). Real Safari draws on the graphics card; check these on a real Mac
  or iPhone.
- **Firefox** has no mobile emulation in Playwright (its phone pages keep
  their size and touch, without `isMobile`), and Playwright cannot send it
  two-finger touches, so two-finger zoom is tested in Chromium only.
