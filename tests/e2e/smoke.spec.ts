import { expect, test } from '@playwright/test';

import {
  FIREFOX_TOUCH,
  LIVE_ONLY_CHROMIUM,
  WEBKIT_WITHOUT_GPU,
  collectErrors,
  openAtlas,
} from './atlas';

test('the atlas opens in English with all thirteen gardens', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openAtlas(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(/Gardens of Prague/);
  await expect(page.locator('.garden-marker')).toHaveCount(13);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Zahrady Prahy',
  );
  expect(errors).toEqual([]);
});

test('a shared link opens the garden with its sourced visiting facts', async ({
  page,
}) => {
  await openAtlas(page, '/?zahrada=kotlaska');
  const detail = page.locator('.garden-preview');
  await expect(detail).toBeVisible();
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText(
    'Komunitní centrum a zahrada Kotlaska',
  );
  await expect(detail).toContainText('Sources checked 11 November 2026');
  await expect(detail.locator('.visit-fact dt')).toHaveText([
    'What makes it special',
    'When to come',
    'Access',
    'Where',
    'How to join in',
    'Not published',
  ]);
  // a gap the sources leave is admitted, never filled
  await expect(
    detail.locator('.visit-fact dd[data-state="not-found"]').first(),
  ).toContainText('we did not find');
  await expect(detail.locator('.visit-sources a').first()).toHaveAttribute(
    'href',
    /^https:\/\//,
  );
});

test('a garden pressed before the app is awake still opens', async ({
  page,
}) => {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(/\/assets\/hydrate-.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  // Firefox counts the script held back towards the load event
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-garden="troja"]').click();
  await expect(page.locator('.garden-preview')).toHaveCount(0);
  letGo();
  await expect(page.locator('.garden-preview h2')).toContainText('Troja');
});

test('a garden opens and closes with the keyboard alone', async ({
  page,
  browserName,
}) => {
  test.fixme(browserName === 'webkit', WEBKIT_WITHOUT_GPU);
  await openAtlas(page);
  const marker = page.locator('.garden-marker').first();
  await marker.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.garden-preview')).toBeVisible();
  await expect(page.locator('.preview-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.garden-preview')).toHaveCount(0);
  await expect(marker).toBeFocused();
});

test('Czech is one switch away and is remembered', async ({ page }) => {
  await openAtlas(page);
  await page.getByRole('link', { name: /Čeština/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
  await expect(
    page.getByRole('textbox', { name: /^Hledat v zahradách/ }),
  ).toHaveAttribute('placeholder', 'Žižkov, pes, kompost…');
  await openAtlas(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
});

test('a ?lang=cs link opens in Czech and the address follows the switcher', async ({
  page,
}) => {
  await page.goto('/?lang=cs&zahrada=prales');
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
  await expect(
    page.getByRole('button', { name: 'Všechny zahrady' }),
  ).toBeVisible();
  // The garden link and the language survive together, now as the address.
  await expect(page.locator('.garden-preview')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/cs/zahrada/prales/');

  await page.getByRole('link', { name: /English/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/zahrada/prales/');
  await page.getByRole('link', { name: /Čeština/ }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/cs/zahrada/prales/');

  // Opening the plain address later keeps the language chosen last.
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
});

test('every garden has its own page in both languages', async ({
  page,
  browserName,
}) => {
  test.fixme(browserName === 'webkit', WEBKIT_WITHOUT_GPU);
  const errors = collectErrors(page);
  await openAtlas(page, '/cs/zahrada/kotlaska/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
  await expect(page).toHaveTitle(
    'Komunitní centrum a zahrada Kotlaska — Zahrady Prahy',
  );
  const head = page.locator('head');
  await expect(head.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://zahrady-prahy.vercel.app/cs/zahrada/kotlaska/',
  );
  await expect(
    head.locator('link[rel="alternate"][hreflang="en"]'),
  ).toHaveAttribute(
    'href',
    'https://zahrady-prahy.vercel.app/zahrada/kotlaska/',
  );
  await expect(head.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://zahrady-prahy.vercel.app/og/kotlaska.jpg',
  );
  const place = JSON.parse(
    (await head.locator('script[type="application/ld+json"]').textContent()) ??
      '{}',
  );
  expect(place.name).toBe('Komunitní centrum a zahrada Kotlaska');
  // The detail is in the page before any script runs.
  const html = await (await page.request.get('/cs/zahrada/kotlaska/')).text();
  expect(html).toContain('garden-preview');

  // Another garden is another address, without loading a page.
  await page.locator('.preview-close').click();
  await page.locator('.garden-marker').first().click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toMatch(/^\/cs\/zahrada\/[a-z-]+\/$/);
  await expect(page).toHaveTitle(/ — Zahrady Prahy$/);
  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/cs/');
  expect(errors).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('"About the atlas" opens from the header', async ({ page }) => {
    await openAtlas(page);
    await page.getByRole('button', { name: 'About the atlas' }).click();
    await expect(page.getByRole('dialog')).toContainText('Why 13 gardens?');
  });

  test('the page does not scroll sideways and a garden fills its width', async ({
    page,
  }) => {
    await openAtlas(page, '/?zahrada=prales');
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const detail = await page.locator('.garden-preview').boundingBox();
    expect(detail?.width).toBe(390);
  });

  test('the map stays in sight while the words slide over it', async ({
    page,
  }) => {
    await openAtlas(page);
    const search = page.getByRole('textbox', { name: /^Search gardens/ });
    const before = (await search.boundingBox())!;
    await page.evaluate(() => window.scrollTo({ top: 200 }));
    await expect
      .poll(async () => (await search.boundingBox())!.y)
      .toBeLessThan(before.y - 190);
    const map = (await page.locator('.atlas-stage').boundingBox())!;
    expect(map.y).toBeGreaterThanOrEqual(0);
    // the large map is one button away and back
    await page.getByRole('button', { name: 'Enlarge the map' }).click();
    await expect
      .poll(
        async () => (await page.locator('.atlas-stage').boundingBox())!.height,
      )
      .toBeGreaterThan(600);
    await page.getByRole('button', { name: 'Make the map smaller' }).click();
    await expect
      .poll(
        async () => (await page.locator('.atlas-stage').boundingBox())!.height,
      )
      .toBe(map.height);
  });

  test('the word on accuracy and the motion pause stay on screen', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', LIVE_ONLY_CHROMIUM);
    await openAtlas(page, '/', { live: true });
    await expect(
      page.getByRole('link', { name: '© OpenStreetMap' }),
    ).toBeInViewport();
    await expect(page.locator('.map-credit')).toContainText(
      'places approximate',
    );
    await expect(
      page.getByRole('button', { name: 'Pause motion' }),
    ).toBeInViewport();
  });

  test('two fingers zoom the map and one finger pans it', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', FIREFOX_TOUCH);
    test.skip(browserName === 'webkit', 'needs the Chromium protocol');
    await openAtlas(page);
    const still = page.locator('.picture-still');
    const width = async () => (await still.boundingBox())!.width;
    const stage = (await page.locator('.picture-stage').boundingBox())!;
    const x = stage.x + stage.width / 2;
    const y = stage.y + stage.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      points: [number, number][],
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })),
      });

    const before = await width();
    await touch('touchStart', [
      [x - 30, y],
      [x + 30, y],
    ]);
    for (let step = 1; step <= 6; step++)
      await touch('touchMove', [
        [x - 30 - step * 15, y],
        [x + 30 + step * 15, y],
      ]);
    await touch('touchEnd', []);
    expect(await width()).toBeGreaterThan(before * 1.5);

    const zoomed = (await still.boundingBox())!.x;
    await touch('touchStart', [[x, y]]);
    for (let step = 1; step <= 4; step++)
      await touch('touchMove', [[x - step * 20, y]]);
    await touch('touchEnd', []);
    expect((await still.boundingBox())!.x).toBeLessThan(zoomed - 40);
    // a drag that ends over a garden does not open it
    await expect(page.locator('.garden-preview')).toHaveCount(0);
  });
});

test('the live map takes over from its picture in place, and shows any hour and season', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', LIVE_ONLY_CHROMIUM);
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const stage = document.querySelector('.picture-stage:not([data-placed])');
      const box = stage
        ?.querySelector('[data-garden="troja"]')
        ?.getBoundingClientRect();
      if (box?.width) Object.assign(window, { early: [box.x, box.y] });
    }).observe(document, { subtree: true, childList: true });
  });
  await openAtlas(page, '/', { live: true });
  const [early, late] = await page.evaluate(() => {
    const box = document
      .querySelector('[data-garden="troja"]')!
      .getBoundingClientRect();
    return [(window as unknown as { early: number[] }).early, [box.x, box.y]];
  });
  expect(Math.abs(early[0] - late[0])).toBeLessThan(2);
  expect(Math.abs(early[1] - late[1])).toBeLessThan(2);

  await page.getByRole('button', { name: /^Light and season/ }).click();
  const time = page.getByRole('slider', { name: 'Time of day' });
  await time.fill('0');
  await expect(time).toHaveAttribute('aria-valuetext', '0:00');
  await expect(page.locator('.picture-stage')).toHaveClass(/is-dark/);
  await page.getByRole('button', { name: 'Winter' }).click();
  await time.fill('720');
  await expect(page.locator('.picture-stage')).not.toHaveClass(/is-dark/);
  await expect(page.getByRole('button', { name: 'Winter' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(errors).toEqual([]);
});
