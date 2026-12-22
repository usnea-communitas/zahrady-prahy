import { expect, type Page } from '@playwright/test';

/** The browser is left without WebGL: the still pictures have to do. */
async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- called with its canvas below
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      return args[0] === 'webgl2' ? null : original.apply(this, args);
    } as typeof original;
  });
}

/**
 * Opens the painted map, the first view (the 3D model is in model.spec.ts).
 * `live` waits for the living painting, which the machines of the CI draw without
 * a graphics card; otherwise the still painting is all there is.
 */
export async function openAtlas(
  page: Page,
  path = '/',
  { live = false }: { live?: boolean } = {},
) {
  await page.addInitScript(() =>
    localStorage.setItem('zahrady.view', 'drawing'),
  );
  if (!live) await withoutWebGL(page);
  await page.goto(path);
  await expect(page.locator('.picture-stage[data-placed]')).toBeVisible();
  if (live)
    await expect(page.locator('.picture-stage.is-live')).toBeVisible({
      timeout: 30_000,
    });
}

/**
 * Opens the 3D model. `live` waits for the scene itself, drawn without a
 * graphics card, so motion is reduced and only the frames asked for are drawn;
 * otherwise the still picture stands in.
 */
export async function openModel(
  page: Page,
  path = '/',
  { live = false }: { live?: boolean } = {},
) {
  await page.addInitScript(() => localStorage.setItem('zahrady.view', 'model'));
  if (live) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() =>
      localStorage.setItem('zahrady.model', 'always'),
    );
  } else await withoutWebGL(page);
  await page.goto(path);
  await expect(
    page.locator(`.model-stage.is-${live ? 'live' : 'unavailable'}`),
  ).toBeVisible({ timeout: live ? 45_000 : 15_000 });
}

/** Collects console errors and uncaught exceptions for the whole test. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

// Known differences of the engines (S-17, docs/BROWSERS.md). WebKit without a
// graphics card (CI, containers) draws the map and the garden panel in
// software and gets one or two frames a second, so the tests that wait for
// motion to settle or for focus to come back time out there; real Safari
// draws them on the graphics card. To check on a real Mac or iPhone (H4).
export const WEBKIT_WITHOUT_GPU =
  'WebKit without a graphics card gets about one frame a second on the map; check on a real Mac or iPhone (docs/BROWSERS.md)';
// Firefox in Playwright cannot send two-finger touches.
export const FIREFOX_TOUCH =
  'Playwright cannot send two-finger touches to Firefox (docs/BROWSERS.md)';
/** Software WebGL is switched on in Chromium only (playwright.config.ts). */
export const LIVE_ONLY_CHROMIUM =
  'WebGL without a graphics card: Chromium only';
