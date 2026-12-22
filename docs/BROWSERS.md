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

## Open

- **Firefox sometimes crashes in the axe tests** (since 3.0.0). In about half of
  the runs of `tests/e2e/a11y.spec.ts` the page's process ends with signal 11
  while axe reads it, and the test passes when it is repeated. Outside the test
  runner the same page, the same axe and the same Firefox did not crash once in
  more than 300 loads, with tracing, WebGL and single styles switched on and
  off, so the cause is not known yet. Look at it again with the next Playwright.
