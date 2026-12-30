import { expect, type Locator, type Page } from '@playwright/test';

/** Noon in Mauritius on the first of January 2027, a Friday: Letchi comes tomorrow, Filao on Thursday. */
export const NOW = new Date('2027-01-01T08:00:00Z');

/** What Open Food Facts answers in the tests: nobody bothers the real one. */
export const facts = (page: Page, product: Record<string, unknown> | null | 'cut') =>
  page.route('https://world.openfoodfacts.org/**', (route) =>
    product === 'cut'
      ? route.abort()
      : route.fulfill({
          status: product ? 200 : 404,
          json: product ? { status: 1, product } : { status: 0 },
          headers: { 'access-control-allow-origin': '*' },
        }),
  );

export async function visit(page: Page, path = '/') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    // Not ours: what the tests cut or block, and WebKit on Linux, which forgets that it used a font.
    if (
      ['error', 'warning'].includes(message.type()) &&
      !/Failed to load resource|ERR_FAILED|blocked by Playwright|wasm streaming compile|falling back to ArrayBuffer|was preloaded using link preload/.test(
        message.text(),
      )
    )
      errors.push(message.text());
  });
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.locator('.shop[data-open]')).toBeVisible();
  return errors;
}

export const row = (page: Page, name: string) => page.locator('.row').filter({ hasText: name });
export const countOf = (page: Page, name: string) =>
  row(page, name)
    .locator('.row-count')
    .evaluate((element) => Number(element.textContent!.match(/\d+/)![0]));
export const sectionOf = (page: Page, name: string) =>
  page.locator('.list section', { has: page.locator('.row', { hasText: name }) }).locator('h2');
export const isPhone = (page: Page) => page.viewportSize()!.width < 1000;
/** The product, beside the list on a computer, over it on a phone. */
export async function openProduct(page: Page, name: string) {
  await row(page, name).click();
  return isPhone(page) ? page.getByRole('dialog', { name }) : page.locator('.beside');
}

/** At the till, or at the back door when a supplier comes. */
export async function atWork(page: Page, what: 'sell' | 'receive') {
  if (what === 'sell') await page.getByRole('button', { name: 'Sell', exact: true }).click();
  else {
    await page.getByRole('button', { name: 'Buy', exact: true }).click();
    await page.getByRole('button', { name: 'New product or delivery' }).click();
  }
  await expect(page.getByRole('dialog', { name: what === 'sell' ? 'Sell to a customer' : 'New product or delivery' })).toBeVisible();
  // Its title follows what one does in it.
  return page.locator('dialog.scanner');
}
export async function type(page: Page, code: string) {
  await page.locator('#typed-code').fill(code);
  await page.keyboard.press('Enter');
}
/** A product in the row of the till. Its price is part of what it says. */
export const tile = (till: Locator, name: string) => till.locator('.tiles button').filter({ hasText: name });
