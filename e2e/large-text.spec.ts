import { expect, firefox, test } from '@playwright/test';
import { visit } from './visit';

test('with letters twice as large on a phone, everything can still be read and reached', async ({ baseURL }) => {
  const browser = await firefox.launch({ firefoxUserPrefs: { 'font.size.variable.x-western': 32 } });
  const page = await (
    await browser.newContext({ baseURL: baseURL!, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  ).newPage();
  await visit(page, '/fr/');
  for (const opened of [null, 'Vendre', 'Acheter', 'Aide', 'Bilan'] as const) {
    if (opened) await page.getByRole(opened === 'Aide' || opened === 'Bilan' ? 'link' : 'button', { name: opened, exact: true }).click();
    const outside = await page.evaluate(() => {
      const root = document.querySelector('dialog') ?? document.body;
      return (
        [...root.querySelectorAll('h1,h2,h3,button,a,dt,dd,.row-name,.ordering li > span')]
          // The products slide in one row, on purpose. A date under a bar is wider than its bar. What matters is that it does not touch the next one, checked below.
          .filter((element) => !element.closest('.plot, .tiles'))
          .filter(
            (element) => !element.closest('.only-heard') && !element.classList.contains('only-heard') && element.getClientRects().length,
          )
          .filter(
            (element) => element.getBoundingClientRect().right > window.innerWidth + 1 || element.scrollWidth > element.clientWidth + 1,
          )
          .map((element) => element.textContent)
      );
    });
    expect(outside, String(opened)).toEqual([]);
    const dates = await page.locator('.plot small').evaluateAll((labels) =>
      labels
        .filter((label) => label.getClientRects().length)
        .map((label) => label.getBoundingClientRect())
        .map(({ left, right }) => ({ left, right })),
    );
    dates.slice(1).forEach(({ left }, i) => expect(left).toBeGreaterThan(dates[i]!.right));
    if (opened) await page.keyboard.press('Escape');
  }
  await browser.close();
});
