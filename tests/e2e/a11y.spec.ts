import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { openAtlas } from './atlas';

/** Serious and critical axe findings, one line per element. */
async function seriousViolations(page: Page) {
  const o = JSON.parse(process.env.DIAG || '{}');
  if (o.wait) await page.waitForTimeout(o.wait);
  if (o.sel) await page.evaluate((q) => document.querySelectorAll(q).forEach((e) => e.remove()), o.sel);
  if (o.js) await page.evaluate(o.js);
  if (o.noaxe) { await page.waitForTimeout(1500); await page.evaluate(() => 1); return []; }
  const b = new AxeBuilder({ page });
  if (o.rules) b.withRules(o.rules);
  if (o.off) b.disableRules(o.off);
  const results = await b.analyze();
  return results.violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .flatMap(({ id, nodes }) =>
      nodes.map((node) => `${id}: ${node.target.join(' ')}`),
    );
}

const states = [
  ['at the start', '/'],
  ['with a garden open', '/?zahrada=kotlaska'],
  ['with a search', '/?filtry=compost&q=pes'],
  ['with the dialog open', '/#about'],
] as const;

for (const locale of ['en', 'cs'] as const)
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const)
    for (const [state, path] of states)
      test(`axe finds nothing serious ${state} (${locale}, ${width}×${height})`, async ({
        page,
      }) => {
        await page.addInitScript((choice) => {
          localStorage.setItem('zahrady.lang', choice);
        }, locale);
        const css = JSON.parse(process.env.DIAG || '{}').css;
        if (css) await page.addInitScript((text) => { document.addEventListener('DOMContentLoaded', () => { const st = new CSSStyleSheet(); st.replaceSync(text); document.adoptedStyleSheets = [st]; }); }, css);
        await page.setViewportSize({ width, height });
        await openAtlas(page, path);
        if (path === '/#about') await page.locator('.header-about').click();
        expect(await seriousViolations(page)).toEqual([]);
      });

test('the keyboard moves through the page in the order it is seen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openAtlas(page);
  const regions: string[] = [];
  for (let step = 0; step < 60 && regions.at(-1) !== 'gardens'; step++) {
    await page.keyboard.press('Tab');
    const region = await page.evaluate(() => {
      const focused = document.activeElement;
      const groups: [string, string][] = [
        ['.skip-link', 'skip link'],
        ['.atlas-header', 'header'],
        ['.stage-ground', 'map'],
        ['.stage-nav', 'map controls'],
        ['.view-switch', 'views'],
        ['.map-credit', 'credit'],
        ['.search-block', 'search'],
        ['.today-board', 'open today'],
        ['.wishes', 'filters'],
        ['.garden-labels', 'gardens'],
      ];
      return (
        groups.find(([selector]) => focused?.closest(selector))?.[1] ??
        focused?.tagName ??
        'nothing'
      );
    });
    if (regions.at(-1) !== region) regions.push(region);
  }
  expect(regions).toEqual([
    'skip link',
    'header',
    'map',
    'map controls',
    'views',
    'credit',
    'search',
    'open today',
    'filters',
    'gardens',
  ]);
});
