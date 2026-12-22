import { expect, type Page } from '@playwright/test';

/** Opens the painted map (the other view is in model.spec.ts) and waits until
 * it has loaded. */
export async function openAtlas(page: Page, path = '/') {
  await page.addInitScript(() =>
    localStorage.setItem('zahrady.view', 'drawing'),
  );
  await page.goto(path);
  await expect(page.locator('.map-stage')).toBeVisible();
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.garden-marker').first()).toBeVisible();
}

/**
 * Opens the 3D model. `live` waits for the scene itself, drawn without a
 * graphics card, so motion is reduced and only the frames asked for are drawn;
 * otherwise the browser is left without WebGL and shows the still picture.
 */
export async function openModel(
  page: Page,
  path = '/',
  { live = false }: { live?: boolean } = {},
) {
  if (live) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() =>
      localStorage.setItem('zahrady.model', 'always'),
    );
  } else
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
  await page.goto(path);
  await expect(
    page.locator(`.model-stage.is-${live ? 'live' : 'unavailable'}`),
  ).toBeVisible({ timeout: live ? 45_000 : 10_000 });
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
