import { expect, test } from '@playwright/test';

import { WEBKIT_WITHOUT_GPU, collectErrors, openAtlas } from './atlas';

test.describe('what is open, by the clock in Prague', () => {
  test('the list answers "Where to today?" from the sourced schedules', async ({
    page,
  }) => {
    // a Tuesday noon in the winter season of Kotlaska and Prales
    await page.clock.setFixedTime(new Date('2027-01-12T11:00:00Z'));
    await openAtlas(page);
    const board = page.locator('.today-board');
    await expect(board.getByRole('heading')).toHaveText('Open today');
    await expect(board.locator('li')).toHaveCount(2);
    await expect(board.locator('li', { hasText: 'Kotlaska' })).toContainText(
      '10:00–16:00now',
    );
    // a search is about the whole atlas, not about today
    await page.getByRole('textbox').fill('compost');
    await expect(board).toHaveCount(0);
    await page.getByRole('textbox').fill('');
    await board.getByRole('link', { name: /Kotlaska/ }).click();
    await expect(page.locator('.opening-note')).toHaveText(
      'Today 10:00–16:00, now',
    );
    await page.keyboard.press('Escape');
    await expect(board.getByRole('link', { name: /Kotlaska/ })).toBeFocused();
  });

  test('says on the map and in the list what is open now', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-12T11:00:00Z'));
    await openAtlas(page);
    await expect(
      page.getByRole('button', { name: /^Komunitní centrum .*, open now$/ }),
    ).toBeAttached();
    await expect(
      page.locator('.directory-open', { hasText: 'open now' }),
    ).toHaveCount(2);
    await expect(
      page.locator('.directory-open', { hasText: 'freely open' }),
    ).toHaveCount(1);
  });

  test('after the last hour it names the next day, and holidays promise nothing', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-25T09:00:00Z'));
    await openAtlas(page, '/cs/zahrada/prales/');
    const note = page.locator('.opening-note');
    await expect(note).toContainText('Nejblíže po 4. 1., 7:00–15:30');
    await expect(note).toContainText('O svátcích');
    await expect(page.locator('.past-season')).toHaveCount(0);
  });

  test('a season that is over says so by itself', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-02T09:00:00Z'));
    await openAtlas(page, '/zahrada/na-polske/');
    await expect(page.locator('.past-season')).toContainText(
      'This season is over',
    );
  });
});

test('a mark stays in this browser and shows on the map and in the list', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openAtlas(page, '/zahrada/troja/');
  const want = page.getByRole('button', { name: 'Want to visit', exact: true });
  const been = page.getByRole('button', { name: 'Visited', exact: true });
  await want.click();
  await expect(want).toHaveAttribute('aria-pressed', 'true');
  await been.click();
  await expect(want).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(been).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: /Troja, .*, visited$/ }),
  ).toBeAttached();
  await been.click();
  await expect(
    page.locator('[data-garden="troja"] .marker-name svg'),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the nearest gardens lead on, also out of a filtered list', async ({
  page,
  browserName,
}) => {
  test.fixme(browserName === 'webkit', WEBKIT_WITHOUT_GPU);
  await openAtlas(page, '/zahrada/prales/?filtry=accessible');
  const nearby = page.locator('.nearby a');
  await expect(nearby).toHaveCount(3);
  await expect(nearby.first()).toContainText('6.7 km');
  await nearby.first().click();
  await expect(page.locator('.garden-preview h2')).toContainText('Kotlaska');
  await expect(page.locator('.preview-close')).toBeFocused();
  expect(new URL(page.url()).search).toBe('');
});

test('a garden prints on paper without the map and the controls', async ({
  page,
}) => {
  await openAtlas(page, '/zahrada/troja/');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.visit-facts')).toBeVisible();
  for (const hidden of ['.atlas-stage', '.header-actions', '.preview-actions'])
    await expect(page.locator(hidden)).toBeHidden();
  // the whole garden, not only what fits the screen
  const cut = await page
    .locator('.atlas-panel')
    .evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(cut).toBeLessThanOrEqual(1);
});

test('the atlas opens without a signal once the visitor saves it', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Playwright takes service workers offline only in Chromium',
  );
  await openAtlas(page);
  // nothing is stored until the visitor asks for it
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);
  await page.locator('.header-about').click();
  await page.getByRole('button', { name: 'Save for offline use' }).click();
  await expect(page.getByText('Saved. The atlas now opens')).toBeVisible();

  await context.setOffline(true);
  const errors = collectErrors(page);
  await openAtlas(page, '/cs/zahrada/liboza/');
  await expect(page.locator('.garden-preview h2')).toContainText('LIBÓZA');
  await expect
    .poll(() =>
      page
        .locator('.preview-cover img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.goto('/zahrada/prales/?q=beds');
  await expect(page.locator('.garden-preview h2')).toContainText('Prales');
  // the map stands still without a signal, the model too
  await expect
    .poll(() =>
      page
        .locator('.picture-still img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  // a sharp screen asks for larger pictures; the kept ones stand in
  for (const large of [
    '/gardens/prales-painting.webp',
    '/picture/prague-large.avif',
  ])
    expect(
      await page.evaluate(async (file) => (await fetch(file)).ok, large),
      large,
    ).toBe(true);
  const model = await context.newPage();
  await model.addInitScript(() =>
    localStorage.setItem('zahrady.view', 'model'),
  );
  await model.goto('/zahrada/prales/');
  await expect
    .poll(() =>
      model
        .locator('.model-still.is-wide')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await model.close();
  expect(errors).toEqual([]);

  await context.setOffline(false);
  // the Czech page above is remembered, so `/` leads to /cs/ again
  await openAtlas(page, '/cs/');
  await page.locator('.header-about').click();
  await page.getByRole('button', { name: 'Smazat uloženou kopii' }).click();
  await expect(
    page.getByRole('button', { name: 'Uložit pro použití bez signálu' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      async () =>
        (await caches.keys()).length +
        (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);
});

test('a filter shows the sentence it stands on, and a search too', async ({
  page,
}) => {
  await openAtlas(page, '/?filtry=accessible');
  const rows = page.locator('.garden-rows li');
  await expect(rows).toHaveCount(2);
  await expect(rows.first().locator('mark')).toHaveText('step-free');
  await page.goto('/?q=dog');
  await expect(rows).toHaveCount(3);
  await expect(
    page.locator('.directory-answer', { hasText: 'no dogs' }),
  ).toBeVisible();
});

test('two gardens to visit make a walk in Mapy.com', async ({ page }) => {
  await openAtlas(page);
  await page.evaluate(() =>
    localStorage.setItem(
      'zahrady.moje',
      JSON.stringify({ troja: 'want', metrofarm: 'want' }),
    ),
  );
  await openAtlas(page);
  await expect(
    page.getByRole('link', { name: /Walk through the 2/ }),
  ).toHaveAttribute('href', /mapy\.com\/fnc\/v1\/route/);
});

test('what no source publishes takes one line, and the way there is in reach', async ({
  page,
}) => {
  await openAtlas(page, '/zahrada/troja/');
  await expect(page.locator('.preview-practical')).toContainText('Na Farkách');
  await expect(
    page.locator('.visit-fact', { hasText: 'Not published' }),
  ).toContainText('When to come, accessibility');
  await expect(
    page.getByRole('link', { name: /Google Maps/ }),
  ).toBeInViewport();
});
