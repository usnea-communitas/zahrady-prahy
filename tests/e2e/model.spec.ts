import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import {
  collectErrors,
  LIVE_ONLY_CHROMIUM,
  openAtlas,
  openModel,
} from './atlas';

/*
 * The atlas as a 3D model. The live scene is drawn here without a graphics
 * card, in Chromium only; everything a visitor needs also has to work on the
 * still picture, which is what the other tests look at.
 */

test('the painted map comes first; the model waits for the switch and is remembered', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openAtlas(page);
  await expect(page.locator('.garden-marker')).toHaveCount(13);
  // nobody downloads the model without asking for it
  const model = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .filter(({ name }) => /\/model\/|ModelStage/.test(name)).length,
    );
  expect(await model()).toBe(0);
  await page.getByRole('button', { name: '3D model' }).click();
  await expect(page.locator('.model-stage')).toBeVisible();
  await expect(page.getByRole('img', { name: /as a model/ })).toBeVisible();
  await expect(page.locator('.garden-marker')).toHaveCount(13);
  expect(await model()).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: '3D model' })).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('zahrady.view'))).toBe(
    'model',
  );
  await page.getByRole('button', { name: 'Painted map' }).click();
  await expect(page.locator('.picture-stage')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the model is the first view for whoever left it on', async ({ page }) => {
  await openModel(page);
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('without WebGL a garden opens, closes and gives the focus back', async ({
  page,
}) => {
  await openModel(page);
  await expect(page.locator('.model-note')).toContainText('still picture');
  const marker = page.locator('.garden-marker').first();
  await marker.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.garden-preview')).toBeVisible();
  await expect(page.locator('.preview-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.garden-preview')).toHaveCount(0);
  await expect(marker).toBeFocused();
});

test('the credit of OpenStreetMap stays in sight in both views', async ({
  page,
}) => {
  for (const open of [openAtlas, openModel])
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await open(page, '/?q=dog');
      expect(
        await page.locator('.map-credit a').evaluate((link) => {
          const box = link.getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          return link.contains(hit);
        }),
        `${open.name} ${width}×${height}`,
      ).toBe(true);
    }
});

test.describe('the live scene', () => {
  // software WebGL on the CI machines takes a second or more for a frame
  const SLOW = { timeout: 20_000 };
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    LIVE_ONLY_CHROMIUM,
  );
  test.setTimeout(90_000);

  test('goes to a chosen garden and back', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openModel(page, '/', { live: true });
    const marker = page.locator('[data-garden="troja"]');
    const before = (await marker.boundingBox())!;
    await marker.click();
    await expect
      .poll(
        async () => Math.abs((await marker.boundingBox())!.x - before.x),
        SLOW,
      )
      .toBeGreaterThan(20);
    const now = (await marker.boundingBox())!;
    const stage = (await page.locator('.atlas-stage').boundingBox())!;
    expect(now.x).toBeGreaterThan(stage.x);
    expect(now.x + now.width).toBeLessThan(stage.x + stage.width);
    expect(now.y).toBeGreaterThan(stage.y);
    await page.keyboard.press('Escape');
    await expect
      .poll(
        async () =>
          Math.round(Math.abs((await marker.boundingBox())!.x - before.x)),
        SLOW,
      )
      .toBeLessThan(2);
  });

  test('shows any hour and season of the year', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openModel(page, '/', { live: true });
    await page.getByRole('button', { name: /^Light and season/ }).click();
    const time = page.getByRole('slider', { name: 'Time of day' });
    await time.fill('0');
    await expect(time).toHaveAttribute('aria-valuetext', '0:00');
    await expect(page.locator('.model-stage')).toHaveClass(/is-dark/);
    await time.fill('720');
    await expect(page.locator('.model-stage')).not.toHaveClass(/is-dark/);
    await page.getByRole('button', { name: 'Autumn' }).click();
    await expect(page.getByRole('button', { name: 'Autumn' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Now', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Now', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('finds a place of the city and tells what is open at an hour', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2027-01-12T06:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await openModel(page, '/', { live: true });
    await page.getByRole('button', { name: /^Light and season/ }).click();
    await page.getByRole('slider', { name: 'Time of day' }).fill('690');
    await expect(page.locator('.today-board li b').first()).toHaveText(
      'at 11:30',
    );
    await page.getByRole('textbox').fill('vyšehrad');
    await page.getByRole('button', { name: 'Vyšehrad', exact: true }).click();
    await expect
      .poll(
        () =>
          page
            .locator('.stage-names .is-landmark', { hasText: 'Vyšehrad' })
            .evaluate((name) => name.hasAttribute('data-on')),
        SLOW,
      )
      .toBe(true);
  });

  test('the keyboard moves the camera and steps through the flight', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openModel(page, '/', { live: true });
    const place = async () => {
      const box = await page
        .locator('[data-garden="mecislavka"]')
        .evaluate((marker) => {
          const { x, y } = marker.getBoundingClientRect();
          return { x, y };
        });
      return `${Math.round(box.x)} ${Math.round(box.y)}`;
    };
    const home = await place();
    await page.locator('.stage-ground').focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(place, SLOW).not.toBe(home);
    await page.keyboard.press('0');
    await expect.poll(place, SLOW).toBe(home);

    await page.getByRole('button', { name: 'Fly over the gardens' }).click();
    const flight = page.locator('.model-tour');
    await expect(flight).toContainText('1 of 13');
    const first = await flight.locator('strong').textContent();
    // motion is reduced: nothing moves on by itself, the visitor does
    await page.getByRole('button', { name: 'Next garden' }).click();
    await expect(flight).toContainText('2 of 13');
    await expect(flight.locator('strong')).not.toHaveText(first!);
    await page.keyboard.press('Escape');
    await expect(flight).toHaveCount(0);
  });

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const)
    test(`axe finds nothing serious (${width}×${height})`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openModel(page, '/cs/', { live: true });
      await page.locator('.light-toggle').click();
      for (const step of ['start', 'garden'] as const) {
        if (step === 'garden') {
          await page.locator('.light-toggle').click();
          await page.locator('[data-garden="mecislavka"]').click();
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations
            .filter(
              ({ impact }) => impact === 'serious' || impact === 'critical',
            )
            .flatMap(({ id, nodes }) =>
              nodes.map((node) => `${step}: ${id}: ${node.target.join(' ')}`),
            ),
        ).toEqual([]);
      }
    });
});

test('both views say the same number of gardens after a search', async ({
  page,
}) => {
  await openModel(page, '/?q=troja');
  const inModel = await page.locator('.garden-marker').count();
  await openAtlas(page, '/?q=troja');
  await expect(page.locator('.garden-marker')).toHaveCount(inModel);
});
