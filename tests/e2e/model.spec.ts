import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { collectErrors, openAtlas, openModel } from './atlas';

/*
 * The atlas as a 3D model. The live scene is drawn here without a graphics
 * card, in Chromium only; everything a visitor needs also has to work on the
 * still picture, which is what the other tests look at.
 */
const LIVE_ONLY_CHROMIUM = 'WebGL without a graphics card: Chromium only';

const SCREENS = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [430, 932],
  [390, 844],
  [360, 740],
  [844, 390],
] as const;

const centres = (page: Page) =>
  page.locator('.garden-marker').evaluateAll((markers) =>
    markers.map((marker) => {
      const box = marker.querySelector('.marker-core')!.getBoundingClientRect();
      return {
        id: (marker as HTMLElement).dataset.garden!,
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
      };
    }),
  );

test('the model is the first view, with all thirteen gardens and the title', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openModel(page);
  await expect(page.locator('.garden-marker')).toHaveCount(13);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('img', { name: /as a model/ })).toBeVisible();
  // the painted map is not downloaded for nobody
  const paintings = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map(({ name }) => name)
      .filter((name) => /prague-storybook.*(wide|strip|1280)/.test(name)),
  );
  expect(paintings).toEqual([]);
  expect(errors).toEqual([]);
});

for (const [width, height] of SCREENS)
  test(`every garden can be pressed in the overview (${width}×${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openModel(page, '/cs/');
    await page.locator('.model-note-close').click();
    const covered = await page
      .locator('.garden-marker')
      .evaluateAll((markers) =>
        markers.flatMap((marker) => {
          const box = marker
            .querySelector('.marker-core')!
            .getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          return hit?.closest('.garden-marker') === marker
            ? []
            : [
                `${(marker as HTMLElement).dataset.garden} under ${hit?.className}`,
              ];
        }),
      );
    expect(covered).toEqual([]);
    // a finger can tell neighbours apart (WCAG 2.5.8 asks for 24 px)
    const points = await centres(page);
    const close = points.flatMap((a, i) =>
      points
        .slice(i + 1)
        .filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 24)
        .map((b) => `${a.id} – ${b.id}`),
    );
    expect(close).toEqual([]);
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

test('a page of one garden shows that garden at once, without WebGL too', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openModel(page, '/cs/zahrada/metrofarm/');
    const still = page.locator('.model-still');
    await expect(still).toHaveJSProperty('complete', true);
    expect(
      await still.evaluate((image: HTMLImageElement) => image.currentSrc),
    ).toContain('/model/gardens/metrofarm-');
    // and the picture of the whole city is not downloaded beside it
    expect(
      await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .some(({ name }) => name.includes('/model/overview-')),
      ),
    ).toBe(false);
    // its pin stands in the part of the stage that the panel leaves free
    const pin = (await page
      .locator('[data-garden="metrofarm"]')
      .boundingBox())!;
    const panel = (await page.locator('.garden-preview').boundingBox())!;
    if (width > 720) expect(pin.x + pin.width).toBeLessThan(panel.x);
    else expect(pin.y + pin.height).toBeLessThan(panel.y);
    expect(pin.y).toBeGreaterThan(width > 720 ? 70 : 100);
  }
  await page.locator('.preview-close').click();
  expect(
    await page
      .locator('.model-still')
      .evaluate((image: HTMLImageElement) => image.src),
  ).toContain('/model/overview-');
});

test('on a phone the title makes room for the filters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openModel(page);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeHidden(); // the note about the still picture is there
  await page.locator('.model-note-close').click();
  await expect(title).toBeVisible();
  await page.getByRole('button', { name: 'Filters' }).click();
  await expect(title).toBeHidden();
  // the colours of the pins are explained here
  await page
    .getByRole('button', { name: 'Courtyard garden', exact: true })
    .click();
  await expect(page.locator('.garden-marker')).toHaveCount(1);
});

test('the credit of OpenStreetMap stays in sight beside the open list', async ({
  page,
}) => {
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openModel(page, '/?q=dog');
    await expect(page.locator('.garden-directory')).toBeVisible();
    const credit = page.locator('.map-footer a');
    expect(
      await credit.evaluate((link) => {
        const box = link.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return link.contains(hit);
      }),
      `${width}×${height}`,
    ).toBe(true);
  }
});

test('the painted map is one button away and is remembered', async ({
  page,
}) => {
  await openModel(page);
  await page.getByRole('button', { name: /^Painted map/ }).click();
  await expect(page.locator('.map-stage')).toBeVisible();
  await expect(page.locator('.to-model')).toBeFocused();
  await page.reload();
  await expect(page.locator('.map-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to the 3D model' }).click();
  await expect(page.locator('.model-stage')).toBeVisible();
  await page.reload();
  await expect(page.locator('.model-stage')).toBeVisible();
});

test.describe('the live scene', () => {
  // software WebGL on the CI machines takes a second or more for a frame
  const SLOW = { timeout: 20_000 };
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    LIVE_ONLY_CHROMIUM,
  );
  test.setTimeout(90_000);

  test('takes over from the still picture without a jump', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/404.html');
    await page.setViewportSize({ width: 1280, height: 800 });
    // the page as built, before the scene
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const box = document
          .querySelector('.garden-marker .marker-core')
          ?.getBoundingClientRect();
        const early = document.querySelector('.model-stage:not(.is-live)');
        if (box?.width && early)
          Object.assign(window, { early: [box.x, box.y] });
      }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    await openModel(page, '/', { live: true });
    const [early, late] = await page.evaluate(() => {
      const box = document
        .querySelector('.garden-marker .marker-core')!
        .getBoundingClientRect();
      return [(window as unknown as { early: number[] }).early, [box.x, box.y]];
    });
    expect(Math.abs(early[0] - late[0])).toBeLessThan(2);
    expect(Math.abs(early[1] - late[1])).toBeLessThan(2);
    expect(errors).toEqual([]);
  });

  test('goes to a chosen garden beside its panel and back', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openModel(page, '/', { live: true });
    const marker = page.locator('[data-garden="troja"]');
    const before = (await marker.boundingBox())!;
    await marker.click();
    const panel = (await page.locator('.garden-preview').boundingBox())!;
    await expect
      .poll(
        async () => Math.abs((await marker.boundingBox())!.x - before.x),
        SLOW,
      )
      .toBeGreaterThan(20);
    const now = (await marker.boundingBox())!;
    expect(now.x + now.width).toBeLessThan(panel.x);
    expect(now.y).toBeGreaterThan(70);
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
    await page.getByRole('slider', { name: 'Time of day' }).fill('690');
    await expect(page.locator('.open-today')).toHaveText(
      'Open at 11:30: 3 gardens',
    );
    await page.getByRole('textbox').fill('vyšehrad');
    await page.getByRole('button', { name: 'Vyšehrad', exact: true }).click();
    await expect
      .poll(
        () =>
          page
            .locator('.model-labels .is-landmark', { hasText: 'Vyšehrad' })
            .evaluate((name) => name.hasAttribute('data-on')),
        SLOW,
      )
      .toBe(true);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /postcard/ }).click();
    expect((await download).suggestedFilename()).toBe('praha.jpg');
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
    await page.locator('.model-ground').focus();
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
      if (width < 720) await page.locator('.model-light-toggle').click();
      for (const step of ['start', 'garden'] as const) {
        if (step === 'garden')
          await page.locator('[data-garden="mecislavka"]').click();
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

test('the keyboard moves through the model page in the order it is seen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // a day with something open, whenever the test runs
  await page.clock.setFixedTime(new Date('2027-01-12T11:00:00Z'));
  await openModel(page);
  const regions: string[] = [];
  for (let step = 0; step < 60 && regions.at(-1) !== 'footer'; step++) {
    await page.keyboard.press('Tab');
    const region = await page.evaluate(() => {
      const groups: [string, string][] = [
        ['.skip-link', 'skip link'],
        ['.gallery-caption', 'open today'],
        ['.map-header', 'header'],
        ['.model-ground', 'model'],
        ['.model-legend', 'legend'],
        ['.model-nav', 'controls'],
        ['.model-dock', 'dock'],
        ['.model-note', 'note'],
        ['.map-footer', 'footer'],
      ];
      return (
        groups.find(([selector]) =>
          document.activeElement?.closest(selector),
        )?.[1] ?? 'nothing'
      );
    });
    if (regions.at(-1) !== region) regions.push(region);
  }
  expect(regions).toEqual([
    'skip link',
    'open today',
    'header',
    'model',
    'legend',
    'controls',
    'dock',
    'note',
    'footer',
  ]);
});

test('both views say the same number of gardens after a search', async ({
  page,
}) => {
  await openModel(page, '/?q=troja');
  const inModel = await page.locator('.garden-marker').count();
  await openAtlas(page, '/?q=troja');
  await expect(page.locator('.garden-marker')).toHaveCount(inModel);
});
