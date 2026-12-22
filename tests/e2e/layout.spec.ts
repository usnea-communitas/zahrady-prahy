import { expect, test, type Page } from '@playwright/test';

import { openAtlas, openModel } from './atlas';

// Firefox has no mobile emulation; its phone pages keep their size and touch.
const firefox = process.env.BROWSER === 'firefox';

const SCREENS = [
  [1920, 1080],
  [1440, 900],
  [1366, 657],
  [1280, 720],
  [1024, 768],
  [768, 1024],
  [430, 932],
  [390, 844],
  [360, 740],
  [320, 568],
  // a phone held sideways has the words and the map side by side
  [844, 390],
] as const;

/** Gardens of which less than a share can be pressed.
 * Those at the edge of a narrow stage are one drag away and are left out. */
async function coveredGardens(
  page: Page,
  view: 'drawing' | 'model',
  share = 1 / 3,
) {
  return page.locator('.garden-marker').evaluateAll(
    (markers, [view, share]) => {
      const stage = document
        .querySelector('.atlas-stage')!
        .getBoundingClientRect();
      return markers.flatMap((marker) => {
        const box = (
          view === 'model' ? marker.querySelector('.marker-pin')! : marker
        ).getBoundingClientRect();
        const middle = box.left + box.width / 2;
        if (middle < stage.left || middle > stage.right) return [];
        const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
        const hits = steps.flatMap((x) =>
          steps.map((y) =>
            document.elementFromPoint(
              box.left + box.width * x,
              box.top + box.height * y,
            ),
          ),
        );
        const own = hits.filter(
          (hit) => hit?.closest('.garden-marker') === marker,
        ).length;
        return own >= hits.length * share
          ? []
          : [`${(marker as HTMLElement).dataset.garden}: ${own} of 25 points`];
      });
    },
    [view, share] as const,
  );
}

for (const [width, height] of SCREENS)
  for (const view of ['drawing', 'model'] as const)
    test(`every garden can be pressed on the ${view} at ${width}×${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      if (view === 'model') {
        await openModel(page, '/cs/');
        await page.locator('.model-note-close').click();
      } else await openAtlas(page, '/cs/');
      if (width < 400) {
        // the smallest maps crowd; there is always something to press, and
        // the large map is one button away
        expect(await coveredGardens(page, view, 0.15)).toEqual([]);
        await page.locator('.stage-enlarge').click();
        await expect(page.locator('.atlas.is-enlarged')).toBeVisible();
        await expect
          .poll(async () => (await coveredGardens(page, view, 0.2)).join(', '))
          .toBe('');
      } else expect(await coveredGardens(page, view)).toEqual([]);
      // a finger can tell neighbours apart (WCAG 2.5.8 asks for 24 px)
      const close = () =>
        page.locator('.garden-marker').evaluateAll((all) => {
          const points = all.map((marker) => {
            const box = marker.getBoundingClientRect();
            return {
              id: (marker as HTMLElement).dataset.garden,
              x: box.left + box.width / 2,
              y: box.top + box.height / 2,
            };
          });
          return points.flatMap((a, i) =>
            points
              .slice(i + 1)
              .filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 24)
              .map((b) => `${a.id}, ${b.id}`),
          );
        });
      await expect.poll(close).toEqual([]);
    });

test('the gardens stand where they will before the app script runs', async ({
  browser,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    const places: number[][] = [];
    for (const app of [false, true]) {
      const page = await browser.newPage({
        viewport: { width, height },
        isMobile: !firefox && width < 800,
        hasTouch: width < 800,
      });
      if (app) await openAtlas(page);
      else {
        await page.route('**/assets/hydrate-*.js', (route) => route.abort());
        await page.goto('/');
        await expect(page.locator('.picture-stage')).toHaveClass(/is-still/);
      }
      places.push(
        await page
          .locator('.picture-still, .garden-marker')
          .evaluateAll((all) =>
            all.flatMap((element) => {
              const { x, y, width } = element.getBoundingClientRect();
              return [x, y, width];
            }),
          ),
      );
      await page.close();
    }
    expect(places[0]).toHaveLength(14 * 3);
    const off = places[0].map((value, i) => Math.abs(value - places[1][i]));
    expect(Math.max(...off), `${width}×${height}`).toBeLessThan(2);
  }
});

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [390, 844],
  [320, 568],
] as const)
  test(`an open garden stands in the middle of the map, with its name, at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const id of ['prales', 'liboza', 'na-polske']) {
      await openAtlas(page, `/zahrada/${id}/`);
      await expect(page.locator('.garden-preview')).toBeVisible();
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const rect = (selector: string) =>
                document.querySelector(selector)!.getBoundingClientRect();
              const stage = rect('.atlas-stage');
              const marker = rect('.garden-marker.is-selected');
              const name = rect('.garden-marker.is-selected .marker-name');
              const panel = rect('.atlas-panel');
              // on a phone held upright the words lie over the map
              const over = panel.left < stage.right && panel.right > stage.left;
              const lower = over ? panel.top : stage.bottom;
              const problems = [];
              if (marker.top < stage.top - 12) problems.push('cut at the top');
              if (name.bottom > lower) problems.push('name under the words');
              const middle = marker.left + marker.width / 2;
              if (middle < stage.left + 60 || middle > stage.right - 60)
                problems.push('at the side');
              return problems.join(', ');
            }),
          { message: id },
        )
        .toBe('');
    }
  });

for (const [width, height] of [
  [1440, 900],
  [1366, 657],
  [844, 390],
  [390, 844],
] as const)
  test(`the way back never covers the garden text at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openAtlas(page, '/zahrada/kotlaska/');
    const cover = () =>
      page.evaluate(() => {
        const close = document
          .querySelector('.preview-close')!
          .getBoundingClientRect();
        const texts = ['h2', '.preview-place'].map((selector) =>
          document
            .querySelector(`.garden-preview ${selector}`)!
            .getBoundingClientRect(),
        );
        return texts.some(
          (text) =>
            text.left < close.right &&
            text.right > close.left &&
            text.top < close.bottom &&
            text.bottom > close.top,
        );
      });
    expect(await cover()).toBe(false);
    await expect(page.locator('.preview-close')).toBeInViewport();
    // and it stays in reach at the end of a long page
    await page.locator('.print-link').scrollIntoViewIfNeeded();
    await expect(page.locator('.preview-close')).toBeInViewport();
    await expect(page.locator('.preview-actions')).toBeInViewport();
  });

test('no visible text is smaller than 12 px, also in a low window', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  for (const path of ['/', '/zahrada/kotlaska/', '/?q=dog']) {
    await openAtlas(page, path);
    const tooSmall = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((element) =>
          [...element.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          ),
        )
        .filter((element) => {
          if (element.closest('.sr-only, [hidden], [aria-hidden="true"]'))
            return false;
          const style = getComputedStyle(element);
          return (
            style.visibility !== 'hidden' &&
            element.getBoundingClientRect().width > 0 &&
            parseFloat(style.fontSize) < 12
          );
        })
        .map((element) => element.textContent?.trim().slice(0, 40)),
    );
    expect(tooSmall, path).toEqual([]);
  }
});

/* A dialog ran past the right edge of a 390 px phone in Czech once (found on
 * 12 November 2026). */
for (const [path, name] of [
  ['/', 'About the atlas'],
  ['/cs/', 'O atlasu'],
] as const)
  for (const width of [320, 360, 390, 430])
    test(`the dialog fits inside a ${width} px phone (${path})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openAtlas(page, path);
      const button = page.getByRole('button', { name, exact: true });
      await button.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const past = await dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return [...element.querySelectorAll('*')]
          .filter((child) => {
            const rect = child.getBoundingClientRect();
            return (
              rect.width > 0 &&
              (rect.left < box.left - 0.5 || rect.right > box.right + 0.5)
            );
          })
          .map((child) => (child.textContent ?? '').trim().slice(0, 40));
      });
      expect(past).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(button).toBeFocused();
    });
