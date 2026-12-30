import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';
import { atWork, countOf, facts, isPhone, NOW, openProduct, row, sectionOf, tile, type, visit } from './visit';

test('the shop opens on what there is to do', async ({ page }) => {
  const errors = await visit(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('4 products to buy, 3 to sell soon.');
  await expect(sectionOf(page, 'Blue soap')).toHaveText('To buy');
  await expect(sectionOf(page, 'Vanilla yogurt')).toHaveText('Sell soon');
  await expect(row(page, 'Vanilla yogurt')).toContainText(/32 expire 3 January, in\s\d\sdays/);
  await expect(sectionOf(page, 'Basmati rice')).toHaveText('On the shelf');
  expect(errors).toEqual([]);
});

test('one sold: the number, the bars and the way back', async ({ page }) => {
  await visit(page);
  const bars = () =>
    row(page, 'Lychee lemonade')
      .locator('.gauge rect')
      .evaluate((rect) => Number(rect.getAttribute('width')));
  const before = await bars();
  const product = await openProduct(page, 'Lychee lemonade');
  await product.getByRole('button', { name: 'One sold' }).click();
  await expect(product.getByLabel('How many are on the shelf')).toHaveValue('97');
  expect(await bars()).toBeLessThan(before);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await countOf(page, 'Lychee lemonade')).toBe(98);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('a number typed by hand, and a shelf that runs low', async ({ page }) => {
  await visit(page);
  const product = await openProduct(page, 'Basmati rice');
  const field = product.getByLabel('How many are on the shelf');
  await field.fill('6');
  await field.press('Enter');
  await expect(sectionOf(page, 'Basmati rice')).toHaveText('To buy');
  await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toHaveText('5 products to buy, 3 to sell soon.');
  await field.fill('');
  await field.blur();
  await expect(field).toHaveValue('6');
});

test('a delivery: the shelf fills, the date follows', async ({ page }) => {
  await visit(page);
  const dialog = await atWork(page, 'receive');
  await dialog.getByRole('button', { name: 'Spring water' }).click();
  await expect(dialog.getByLabel('How many arrived?').getByRole('textbox')).toHaveValue('114');
  await dialog.locator('label', { hasText: 'In 1 week' }).click();
  await expect(dialog.getByText('Expires 8 January 2027')).toBeVisible();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('114 put on the shelf.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  expect(await countOf(page, 'Spring water')).toBe(140);
  await expect(sectionOf(page, 'Spring water')).toHaveText('Sell soon');
});

test('a new product, found by its code', async ({ page }) => {
  const errors = await visit(page);
  await facts(page, { product_name: 'Guava juice', brands: 'Somebody', quantity: '1 L', image_front_url: '' });
  const dialog = await atWork(page, 'receive');
  await type(page, '5449000000997');
  await expect(dialog.getByText('One digit is wrong.')).toBeVisible();
  await type(page, '5449 0000 00996');
  await expect(dialog.getByRole('link', { name: 'Name from Open Food Facts' })).toBeVisible();
  await expect(dialog.getByLabel('Name')).toHaveValue('Guava juice Somebody, 1 L');
  await dialog.getByLabel('Name').fill('Guava juice');
  await dialog.locator('label', { hasText: 'In 3 months' }).click();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  expect(await countOf(page, 'Guava juice')).toBe(12);
  // It is still there tomorrow.
  await page.reload();
  await expect(row(page, 'Guava juice')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a photo that comes late still finds its product', async ({ page }) => {
  await visit(page);
  const address = 'https://images.openfoodfacts.org/late.jpg';
  await facts(page, { product_name: 'Guava juice', image_front_url: address });
  let send = () => {};
  const isTime = new Promise<void>((resolve) => (send = resolve));
  const picture = readFileSync('public/icon-192.png');
  await page.route(address, async (route) => {
    await isTime;
    await route.fulfill({ body: picture, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } });
  });
  const dialog = await atWork(page, 'receive');
  await type(page, '5449000000996');
  await expect(dialog.getByLabel('Name')).toHaveValue('Guava juice');
  await dialog.locator('label', { hasText: 'No date' }).click();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(row(page, 'Guava juice').locator('.blank')).toBeVisible();
  send();
  await expect(row(page, 'Guava juice').locator('.framed img')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Guava juice').locator('.framed img')).toBeVisible();
});

test('a product nobody knows, and no connection: a name is enough', async ({ page }) => {
  await visit(page);
  await facts(page, 'cut');
  const dialog = await atWork(page, 'sell');
  await type(page, '96385074');
  await expect(dialog.getByText('This product is not in the shop yet.')).toBeVisible();
  await facts(page, null);
  await dialog.getByRole('button', { name: 'Add it' }).click();
  await expect(dialog.getByText('Its name was not found on the Internet.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('It needs a name.')).toBeVisible();
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await dialog.getByLabel('Name').fill('Gato pima');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Choose an expiry date, or “No date”.')).toBeVisible();
  await dialog.locator('label', { hasText: 'Another date' }).click();
  // No day is chosen by itself: saving still asks for one.
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Choose an expiry date, or “No date”.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Next month' }).click();
  await dialog.getByRole('button', { name: 'Sunday 14 February 2027' }).click();
  await expect(dialog.getByText('Expires 14 February 2027')).toBeVisible();
  await dialog.getByLabel('Selling price').fill('5');
  await dialog.getByRole('textbox', { name: 'How many do you have, this one included?' }).fill('12');
  await dialog.getByRole('button', { name: 'Save' }).click();
  // The customer still wants it: it goes on their ticket by itself.
  await expect(dialog.locator('.ticket-lines li')).toHaveCount(1);
  await expect(dialog.locator('.ticket-total')).toContainText('Rs\u00a05');
  await page.keyboard.press('Escape');
  await expect(sectionOf(page, 'Gato pima')).toHaveText('On the shelf');
  // It is still in the hand of the customer.
  expect(await countOf(page, 'Gato pima')).toBe(12);
});

test('the order: one message for each supplier, then the shelf waits', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy' });
  const filao = dialog.getByRole('region', { name: /Filao Wholesale/ });
  await expect(filao).toContainText('comes on Thursday');
  await filao.getByRole('button', { name: 'Less: Blue soap' }).click();
  const link = filao.getByRole('link', { name: 'Send to Filao Wholesale' });
  const message = new URL((await link.getAttribute('href'))!).searchParams.get('text')!;
  expect(message).toContain(
    'Hello, here is the order of Boutique Flamboyant for Thursday 7 January:\n160 × Chicken noodles\n36 × Sunflower oil 1\u00a0L\n23 × Blue soap\n',
  );
  await link.click();
  await expect(filao.getByText('Order sent.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(sectionOf(page, 'Blue soap')).toHaveText('On the way');
  await expect(row(page, 'Blue soap')).toContainText('23 on the way, arriving on Thursday');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1\u00a0product to buy, 3 to sell soon.');
});

test('buying, from the message to the shelf', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy' });
  const filao = dialog.getByRole('region', { name: /Filao Wholesale/ });
  // The first screen said four: the list is longer, and says why.
  await expect(dialog.getByText('4\u00a0products to buy, and 4 more to plan for.')).toBeVisible();
  // The rice is not low, but it will be gone before Filao comes a second time.
  await expect(filao.locator('li').filter({ hasText: 'Basmati rice' })).toContainText(/Enough for \d\u00a0days?/);
  await filao.getByRole('button', { name: 'Less: Basmati rice' }).click();
  await filao.getByRole('link', { name: /^Send to/ }).click();
  await page.bringToFront();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await expect(dialog.getByText(/^160 × Chicken noodles, 36 × Sunflower oil 1\u00a0L, 24 × Blue soap, 45 × Basmati rice/)).toBeVisible();
  await dialog.getByRole('button', { name: 'The delivery is here' }).click();
  await expect(dialog.getByText('Correct only what is different')).toBeFocused();
  // Ten packets short, a price that went up, and one that would lose money. The rest is already right.
  await dialog.getByLabel('Quantity: Chicken noodles').fill('150');
  await dialog.getByLabel('Price paid, each: Blue soap').fill('twenty');
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('A number is missing or is not whole, or a price is not a price.')).toBeVisible();
  await dialog.getByLabel('Price paid, each: Blue soap').fill('99');
  await expect(dialog.getByText('You sell it at Rs\u00a035: at this price, you would lose money.')).toBeVisible();
  await dialog.getByLabel('Price paid, each: Blue soap').fill('27.50');
  // A customer comes in, and the window closes: what was counted is still there.
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await dialog.getByRole('button', { name: 'The delivery is here' }).click();
  await expect(dialog.getByLabel('Quantity: Chicken noodles')).toHaveValue('150');
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('255\u00a0items put on the shelf.')).toBeVisible();
  // What was short will come later, and is not asked for twice.
  await expect(dialog.getByText('Missing: 10 × Chicken noodles.')).toBeVisible();
  await dialog.getByRole('button', { name: 'The rest will come later' }).click();
  await expect(filao).toContainText('10 × Chicken noodles');
  // What has just been put away is not proposed again.
  await expect(dialog.getByRole('button', { name: 'More: Blue soap' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();
  expect([await countOf(page, 'Chicken noodles'), await countOf(page, 'Sunflower oil'), await countOf(page, 'Blue soap')]).toEqual([
    180, 44, 30,
  ]);
  await expect(sectionOf(page, 'Blue soap')).toHaveText('On the shelf');
  await page.getByRole('link', { name: 'Report', exact: true }).click();
  await page.locator('.lead .choice label', { hasText: 'Today' }).click();
  // 150 × 9 + 36 × 82 + 24 × 27.50 + 45 × 63
  await expect(page.getByText('Bought from suppliers: Rs\u00a07,797.')).toBeVisible();
});

test('the order has left, and there is no need to look for where the delivery goes', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  // What runs out soon says so on its line, before one opens Buy.
  await expect(row(page, 'Lychee lemonade')).toContainText(/Enough for \d\u00a0days/);
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy from your suppliers' });
  const filao = dialog.getByRole('region', { name: /Filao Wholesale/ });
  await filao.getByRole('link', { name: /^Send to/ }).click();
  await page.bringToFront();
  await expect(filao.getByText('Order sent.')).toBeVisible();
  await filao.getByRole('button', { name: 'The delivery is here' }).click();
  await expect(dialog.getByLabel('Quantity: Chicken noodles')).toHaveValue('160');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(filao.getByText('Order sent.')).toBeVisible();
  await filao.getByRole('button', { name: 'Undo' }).click();
  await expect(filao.getByRole('link', { name: /^Send to/ })).toBeVisible();
});

test('a delivery with dates asks for them, by name, and guesses nothing', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy' });
  await dialog.getByRole('link', { name: 'Send to Letchi Drinks' }).click();
  await page.bringToFront();
  await dialog.getByRole('button', { name: 'The delivery is here' }).click();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('for: Vanilla yogurt, Semi-skimmed milk 1\u00a0L.')).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Expires Vanilla yogurt' }).click();
  await page.getByRole('option', { name: 'In 1 month' }).click();
  await expect(dialog.getByText('Expires 1 February')).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Expires Semi-skimmed milk' }).click();
  await page.getByRole('option', { name: 'Another date' }).click();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('for: Semi-skimmed milk 1\u00a0L.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Friday 15 January 2027' }).click();
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText(/^\d+\u00a0items put on the shelf\./)).toBeVisible();
});

test('a supplier who is late, or does not come: the shop says so, and asks', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy' });
  await dialog.getByRole('link', { name: 'Send to Filao Wholesale' }).click();
  await page.bringToFront();
  await page.clock.setFixedTime(new Date('2027-01-08T08:00:00Z'));
  await page.reload();
  await expect(sectionOf(page, 'Blue soap')).toHaveText('Late delivery');
  await expect(row(page, 'Blue soap')).toContainText('24 expected since 7 January');
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await expect(dialog.getByRole('region', { name: /Filao Wholesale/ })).toContainText('expected on 7 January');
  // It is not asked for twice.
  await expect(dialog.getByRole('link', { name: 'Send to Filao Wholesale' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'It did not come' }).click();
  await expect(dialog.getByRole('link', { name: 'Send to Filao Wholesale' })).toBeVisible();
});

test('an order that was wrong is cancelled, corrected and sent again', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buy' });
  const filao = dialog.getByRole('region', { name: /Filao Wholesale/ });
  // Two and a half soaps do not exist, and are not twenty-five.
  await filao.getByLabel('How many: Blue soap').click();
  await page.keyboard.type('2,5');
  await filao.getByLabel('How many: Blue soap').blur();
  await expect(filao.getByLabel('How many: Blue soap')).toHaveValue('2');
  await filao.getByLabel('How many: Blue soap').fill('48');
  // Closed and opened again: the number is still there.
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await expect(filao.getByLabel('How many: Blue soap')).toHaveValue('48');
  await filao.getByRole('link', { name: /^Send to/ }).click();
  await page.bringToFront();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await filao.getByRole('button', { name: 'Cancel this order' }).click();
  await expect(filao.getByLabel('How many: Blue soap')).toHaveValue('48');
  await expect(filao.getByRole('link', { name: /^Send to/ })).toBeVisible();
});

test('Back closes the window, and does not leave the shop', async ({ page }) => {
  await visit(page, '/fr/');
  await visit(page);
  for (const name of ['Sell', 'Buy']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('4 products to buy, 3 to sell soon.');
  }
  // Two quick presses in the same place are one press: this one is another.
  await page.waitForTimeout(700);
  // Ten windows opened and closed do not make ten pages to go back through.
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Buy', exact: true }).click();
    await page.locator('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('dialog')).toHaveCount(0);
  }
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/fr\/$/);
});

test('whoever likes it knows who made it', async ({ page }) => {
  await visit(page, '/fr/');
  await expect(page.getByRole('link', { name: 'Un outil comme ça pour votre boutique\u00a0?' })).toHaveAttribute(
    'href',
    /guillaumejuste\.com\/contact/,
  );
  await expect(page.getByRole('link', { name: 'Écrire à Guillaume' })).toHaveAttribute('href', /guillaumejuste\.com\/contact/);
  await page.getByRole('link', { name: 'Aide' }).click();
  await expect(page.getByRole('dialog').getByText('Combien ça coûte\u00a0?')).toBeVisible();
});

test('a product that is not there can be added from the search', async ({ page }) => {
  await visit(page);
  await page.getByRole('searchbox').fill('candles');
  await expect(page.getByText('No product “candles” on the shelves.')).toBeVisible();
  await page.getByRole('button', { name: 'New product or delivery' }).click();
  await expect(page.getByRole('dialog', { name: 'New product or delivery' })).toBeVisible();
});

test('each order can be taken back while it is the last thing done', async ({ page, context }) => {
  await visit(page);
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const [filao, letchi] = ['Filao Wholesale', 'Letchi Drinks'].map((name) => page.getByRole('region', { name: new RegExp(name) })) as [
    Locator,
    Locator,
  ];
  await filao.getByRole('link', { name: /^Send to/ }).click();
  await letchi.getByRole('link', { name: /^Send to/ }).click();
  await expect(filao.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await letchi.getByRole('button', { name: 'Undo' }).click();
  await expect(letchi.getByRole('link', { name: /^Send to/ })).toBeVisible();
  await expect(filao.getByText(/^Order sent/)).toBeVisible();
  // One step back at a time: the first order is the last thing done again.
  await expect(filao.getByRole('button', { name: 'Undo' })).toBeVisible();
  // One more product for a supplier whose order has left: a new message, with that product only.
  await page.getByRole('combobox', { name: 'Add to the order' }).click();
  await page.getByRole('option', { name: 'Vanilla tea' }).click();
  await expect(filao.locator('.letter')).toContainText('1 × Vanilla tea');
  await expect(filao.locator('.letter')).not.toContainText('Chicken noodles');
  await page.keyboard.press('Escape');
  await expect(sectionOf(page, 'Chicken noodles')).toHaveText('On the way');
  await expect(sectionOf(page, 'Spring water')).toHaveText('To buy');
});

test('undo takes back what it stands beside, and nothing else', async ({ page, context }) => {
  await visit(page);
  const product = await openProduct(page, 'Vanilla tea');
  await product.getByRole('button', { name: 'One sold' }).click();
  await product.getByRole('button', { name: 'Edit' }).click();
  await product.getByLabel('Name').fill('Green tea');
  await product.getByRole('button', { name: 'Save' }).click();
  const renamed = isPhone(page) ? page.getByRole('dialog') : page.locator('.beside');
  await expect(renamed.getByRole('button', { name: 'Edit' })).toBeFocused();
  await expect(page.locator('.toast')).toContainText('Green tea: saved');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  if (isPhone(page)) await page.keyboard.press('Escape');
  await expect(row(page, 'Vanilla tea')).toHaveCount(1);
  expect(await countOf(page, 'Vanilla tea')).toBe(10);

  // Another tab sells something: there is nothing left to take back here.
  const again = await openProduct(page, 'Vanilla tea');
  await again.getByRole('button', { name: 'One sold' }).click();
  if (isPhone(page)) await page.keyboard.press('Escape');
  const other = await context.newPage();
  await visit(other);
  const rice = await openProduct(other, 'Basmati rice');
  await rice.getByRole('button', { name: 'One sold' }).click();
  await expect.poll(() => countOf(page, 'Basmati rice')).toBe(43);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  expect(await countOf(page, 'Vanilla tea')).toBe(9);
});

test('a product that is not low can be ordered too', async ({ page }) => {
  await visit(page);
  // On a Wednesday, Filao comes tomorrow: the rice, the sardines, the biscuits and the tea will last.
  await page.clock.setFixedTime(new Date('2026-12-30T08:00:00Z'));
  await page.reload();
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  const add = page.getByRole('combobox', { name: 'Add to the order' });
  await add.click();
  await page.getByRole('option', { name: 'Vanilla tea' }).click();
  await expect(page.locator('.letter').first()).toContainText('1 × Vanilla tea');
  await expect(add).toBeFocused();
  // The same with the keyboard: the first letters, then Enter. Escape closes the list, not the dialog.
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Buy' })).toBeVisible();
  // A second press on the button closes the list.
  await add.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await add.click();
  await expect(page.getByRole('listbox')).toBeHidden();
  await page.keyboard.press('Enter');
  await page.keyboard.type('sar');
  await page.keyboard.press('Enter');
  await expect(page.locator('.letter').first()).toContainText('6 × Sardines in oil');
  for (const name of ['Coconut biscuits', 'Basmati rice']) {
    await add.click();
    await page.getByRole('option', { name }).click();
  }
  // Nothing is left to add: the list goes away, and the keyboard goes back to the top.
  await expect(add).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Buy from your suppliers' })).toBeFocused();
});

test('a product changes its name, or leaves', async ({ page }) => {
  await visit(page);
  const product = await openProduct(page, 'Vanilla tea');
  await product.getByRole('button', { name: 'Edit' }).click();
  await product.getByLabel('Name').fill('Green tea');
  await product.getByRole('button', { name: 'Save' }).click();
  await expect(row(page, 'Green tea')).toHaveCount(1);
  const renamed = !isPhone(page) ? page.locator('.beside') : page.getByRole('dialog');
  await renamed.getByRole('button', { name: 'Edit' }).click();
  await renamed.getByRole('button', { name: 'Remove this product' }).click();
  await renamed.getByRole('button', { name: 'Keep it' }).click();
  await expect(row(page, 'Green tea')).toHaveCount(1);
  await renamed.getByRole('button', { name: 'Remove this product' }).click();
  await renamed.getByRole('button', { name: 'Yes, remove' }).click();
  await expect(row(page, 'Green tea')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'Green tea')).toHaveCount(1);
});

test('what is typed and not saved is still there', async ({ page }) => {
  await visit(page);
  const tea = await openProduct(page, 'Vanilla tea');
  await tea.getByRole('button', { name: 'Edit' }).click();
  await tea.getByLabel('Name').fill('Green tea');
  if (isPhone(page)) await page.keyboard.press('Escape');
  await openProduct(page, 'Blue soap');
  if (isPhone(page)) await page.keyboard.press('Escape');
  await row(page, 'Vanilla tea').click();
  await expect(page.getByLabel('Name', { exact: true }).last()).toHaveValue('Green tea');
  await page.getByRole('button', { name: 'Cancel' }).last().click();
  if (isPhone(page)) await page.keyboard.press('Escape');
  // On a phone, Buy is where Cancel was: pressed at once, it would be the same press.
  await page.waitForTimeout(600);

  await facts(page, null);
  const back = await atWork(page, 'receive');
  await type(page, '96385074');
  await back.getByLabel('Name').fill('Gato pima');
  await page.goBack();
  await expect(page.locator('dialog')).toHaveCount(0);
  await atWork(page, 'receive');
  await type(page, '96385074');
  await expect(back.getByLabel('Name')).toHaveValue('Gato pima');
});

test('a photo from the phone, tried, dropped, then kept', async ({ page }) => {
  await visit(page);
  const product = await openProduct(page, 'Vanilla tea');
  const photo = page.locator(isPhone(page) ? '.sheet .framed img' : '.beside .framed img');
  await product.getByRole('button', { name: 'Edit' }).click();
  const choose = (file: { name: string; mimeType: string; buffer: Buffer }) => page.locator('input[type=file]').first().setInputFiles(file);
  await choose({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
  await expect(page.getByText('This image does not open.')).toBeVisible();
  const picture = { name: 'tea.png', mimeType: 'image/png', buffer: readFileSync('public/share-en.png') };
  await choose(picture);
  await expect(photo).toBeVisible();
  // Cancel means cancel.
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(photo).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit' }).click();
  await choose(picture);
  await expect(photo).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  if (isPhone(page)) await page.keyboard.press('Escape');
  await expect(row(page, 'Vanilla tea').locator('.framed img')).toBeVisible();
  expect(
    await row(page, 'Vanilla tea')
      .locator('.framed img')
      .evaluate((image) => (image as HTMLImageElement).naturalWidth),
  ).toBe(384);
  await openProduct(page, 'Vanilla tea');
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove the photo' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.keyboard.press('Escape');
  await expect(row(page, 'Vanilla tea').locator('.framed')).toHaveCount(0);
});

test('old packets are noticed, and taken away', async ({ page }) => {
  await visit(page);
  await openProduct(page, 'Vanilla yogurt').then((product) => product.getByRole('button', { name: 'One sold' }).click());
  await page.clock.setFixedTime(new Date('2027-01-05T08:00:00Z'));
  await page.reload();
  await expect(row(page, 'Vanilla yogurt')).toContainText('31 expired since 3 January');
  await expect(sectionOf(page, 'Vanilla yogurt')).toHaveText('To take off the shelf');
  // One that is sold says so to the shopkeeper before the customer finds out.
  const till = await atWork(page, 'sell');
  await tile(till, 'Vanilla yogurt').click();
  await expect(till.getByText('31 expired on the shelf: check the date')).toBeVisible();
  await till.getByRole('button', { name: 'Remove everything' }).click();
  await page.keyboard.press('Escape');
  const product = await openProduct(page, 'Vanilla yogurt');
  // The time to read it: the button may appear where the line was pressed.
  await page.waitForTimeout(600);
  await product.getByRole('button', { name: 'Take the 31 off the shelf' }).click();
  await expect(product.getByLabel('How many are on the shelf')).toHaveValue('14');
});

test('a date read wrong is seen and corrected with Edit', async ({ page }) => {
  await visit(page);
  await expect(sectionOf(page, 'Vanilla yogurt')).toHaveText('Sell soon');
  const product = await openProduct(page, 'Vanilla yogurt');
  await product.getByRole('button', { name: 'Edit' }).click();
  const dates = product.getByRole('group', { name: 'Expiry dates' });
  const first = dates.getByRole('button', { name: '3 January 2027 32\u00a0items' });
  await expect(first).toBeVisible();
  await expect(dates.getByRole('button', { name: '21 January 2027 14\u00a0items' })).toBeVisible();
  await first.click();
  await expect(dates.getByRole('button', { name: 'Sunday 3 January 2027' })).toHaveAttribute('aria-pressed', 'true');
  await dates.getByRole('button', { name: 'Next month' }).click();
  await dates.getByRole('button', { name: 'Wednesday 3 February 2027' }).click();
  // The calendar is put away, and the keyboard is back where it was.
  await expect(dates.getByRole('button', { name: 'Next month' })).toHaveCount(0);
  await expect(dates.getByRole('button', { name: '3 February 2027 32\u00a0items' })).toBeFocused();
  await product.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('Vanilla yogurt: saved');
  if (isPhone(page)) await page.keyboard.press('Escape');
  // 21 January is not close either: nothing presses any more, and no packet was lost on the way.
  await expect(sectionOf(page, 'Vanilla yogurt')).toHaveText('On the shelf');
  expect(await countOf(page, 'Vanilla yogurt')).toBe(46);

  // Without a date, then back to a day that has passed: the shop says so.
  const again = await openProduct(page, 'Vanilla yogurt');
  await again.getByRole('button', { name: 'Edit' }).click();
  await dates.getByRole('button', { name: /^21 January/ }).click();
  await dates.getByRole('button', { name: 'No date' }).click();
  await expect(dates.getByRole('button', { name: 'No date 14\u00a0items' })).toBeFocused();
  await dates.getByRole('button', { name: /^3 February/ }).click();
  await dates.getByRole('button', { name: 'Previous month' }).click();
  await dates.getByRole('button', { name: 'Previous month' }).click();
  await dates.getByRole('button', { name: 'Wednesday 30 December 2026' }).click();
  await again.getByRole('button', { name: 'Save' }).click();
  await expect(again.getByText('32 expired since 30 December')).toBeVisible();
  await expect(again.getByRole('button', { name: 'Take the 32 off the shelf' })).toBeVisible();
});

test('a calendar for the keyboard too', async ({ page }) => {
  await visit(page);
  const dialog = await atWork(page, 'receive');
  await dialog.getByRole('button', { name: 'Guava jam' }).click();
  await dialog.locator('label', { hasText: 'Another date' }).click();
  await dialog.getByRole('button', { name: 'Friday 1 January 2027' }).focus();
  await page.keyboard.press('PageDown');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('button', { name: 'Sunday 31 January 2027' })).toBeFocused();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(dialog.getByRole('button', { name: 'Friday 1 January 2027' })).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Previous month' })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('Expires 8 January 2027')).toBeVisible();
});

test('looking for a product, without its accents', async ({ page }) => {
  await visit(page, '/fr/');
  const search = page.getByRole('searchbox', { name: 'Chercher un produit' });
  await search.fill('the');
  await expect(page.locator('.row')).toHaveCount(1);
  await expect(page.locator('.row')).toContainText('Thé vanille');
  await search.fill('pistache');
  await expect(page.getByText('Aucun produit «\u00a0pistache\u00a0» en rayon.')).toBeVisible();
  await page.getByRole('button', { name: 'Effacer la recherche' }).click();
  await expect(search).toBeFocused();
  await expect(page.locator('.row')).toHaveCount(11);
});

test('help explains, lets one try, and has an address', async ({ page }) => {
  const errors = await visit(page);
  await page.getByRole('link', { name: /^New here\?/ }).click();
  const help = page.getByRole('dialog', { name: 'How it works' });
  await expect(help.getByRole('heading', { level: 3 })).toHaveCount(8);
  expect(new URL(page.url()).hash).toBe('#help');
  await page.goBack();
  await expect(help).toBeHidden();
  await expect(page.getByRole('link', { name: /^New here\?/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Help' }).click();
  // The reader of barcodes comes with the scanner. Leaving the page before it is there would look like a fault.
  const reader = page.waitForResponse(/\.wasm$/);
  await help.getByRole('button', { name: 'Try a new product' }).click();
  await expect(help).toBeHidden();
  const scanner = page.getByRole('dialog', { name: 'New product or delivery' });
  await expect(scanner.getByRole('button', { name: 'Guava jam' })).toBeVisible();
  await scanner.getByRole('button', { name: 'Close' }).click();
  expect(new URL(page.url()).hash).toBe('');

  // The address of the help opens it even while something else is closing.
  await page.getByRole('button', { name: 'Buy', exact: true }).click();
  await page.evaluate(() => {
    // The address changes first, and the page hears about it last.
    window.location.hash = '#help';
    document.querySelector('dialog')!.dispatchEvent(new Event('close'));
  });
  await expect(help).toBeVisible();
  await (await reader).finished();

  await page.goto('/fr/#help');
  await expect(page.getByRole('dialog', { name: 'Comment ça marche' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the demo goes back to how it was', async ({ page }) => {
  await visit(page);
  await openProduct(page, 'Vanilla tea').then((product) => product.getByRole('button', { name: 'One sold' }).click());
  await page.keyboard.press('Escape');
  expect(await countOf(page, 'Vanilla tea')).toBe(10);
  await page.getByRole('link', { name: 'Help' }).click();
  await page.getByRole('button', { name: 'Reset the demo' }).click();
  await page.getByRole('button', { name: 'Yes, start again' }).click();
  await expect(page.getByText('The shop is back as it was.')).toBeVisible();
  expect(await countOf(page, 'Vanilla tea')).toBe(11);
});

test('the demo starts again, and even that can be undone', async ({ page }) => {
  await visit(page);
  await openProduct(page, 'Vanilla tea').then((product) => product.getByRole('button', { name: 'One sold' }).click());
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Help' }).click();
  await page.getByRole('button', { name: 'Reset the demo' }).click();
  await page.getByRole('button', { name: 'Yes, start again' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await countOf(page, 'Vanilla tea')).toBe(10);
});

test('selecting text and letting go outside does not close the form', async ({ page }) => {
  test.skip(isPhone(page), 'one drags with a mouse');
  await visit(page);
  const dialog = await atWork(page, 'receive');
  await dialog.getByRole('button', { name: 'Guava jam' }).click();
  const field = (await dialog.getByLabel('Name').boundingBox())!;
  await page.mouse.move(field.x + 80, field.y + 20);
  await page.mouse.down();
  await page.mouse.move(4, 4, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(900);
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
});

test('a page left open overnight changes its day by itself', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await page.goto('/');
  await expect(row(page, 'Vanilla yogurt')).toContainText(/32 expire 3 January, in\s\d\sdays/);
  await page.clock.fastForward('24:00:00');
  await expect(row(page, 'Vanilla yogurt')).toContainText('32 expire 4 January');
});

test('a browser that forbids its storage still opens the shop', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('no', 'SecurityError');
      },
    });
  });
  const errors = await visit(page);
  await openProduct(page, 'Vanilla tea').then((product) => product.getByRole('button', { name: 'One sold' }).click());
  await page.keyboard.press('Escape');
  expect(await countOf(page, 'Vanilla tea')).toBe(10);
  // And says that it will not remember.
  await expect(page.getByText('what you do now will be lost when you close')).toBeVisible();
  await (await atWork(page, 'sell')).getByText('This browser keeps nothing').waitFor();
  expect(errors).toEqual([]);
});

test('without JavaScript, the shelves can still be read', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/fr/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('4 produits à acheter, 3 à vendre vite.');
  await expect(page.locator('.row')).toHaveCount(11);
  expect(await page.locator('.row .gauge rect').first().getAttribute('width')).toBe('17.8125');
});

test('nothing sticks out, from a small phone to a very large screen', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for the sizes');
  test.slow();
  await visit(page, '/fr/');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1000, 700],
    [1366, 625],
    [1280, 593],
    [1440, 900],
    [2560, 1440],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const opened of [null, 'Vendre', 'Acheter', 'Aide', 'Bilan'] as const) {
      const isLink = opened === 'Aide' || opened === 'Bilan';
      if (opened) await page.getByRole(isLink ? 'link' : 'button', { name: opened, exact: true }).click();
      // Escape before the dialog is there would close nothing.
      if (opened && opened !== 'Bilan') await expect(page.locator('dialog')).toBeVisible();

      const wide = await page.evaluate(() => {
        const root = document.querySelector('dialog') ?? document.documentElement;
        const cut = [
          ...root.querySelectorAll(
            'h1,h2,h3,.row-name,.row-count,.button,.choice span,.views a,.account dt,.account dd,.line b,.ticket-name,td,th,.samples button,dt,dd,.levels li',
          ),
        ].filter(
          (element) =>
            element.scrollWidth > element.clientWidth + 1 && !element.closest('.only-heard') && !element.classList.contains('only-heard'),
        );
        return [root.scrollWidth - root.clientWidth, ...cut.map((element) => element.textContent)];
      });
      expect(wide, `${width} ${opened}`).toEqual([0]);
      // On a low laptop, the buttons of the product must be within reach.
      if (!opened && width >= 1000) await expect(page.locator('.beside .stepper button').first(), `${width}`).toBeInViewport({ ratio: 1 });
      if (opened === 'Bilan') await page.getByRole('link', { name: 'Stock', exact: true }).click();
      else if (opened) await page.keyboard.press('Escape');
    }
  }
});

for (const scheme of ['light', 'dark'] as const)
  test(`nobody is left out: no fault found on any screen, ${scheme}`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the same rules everywhere');
    test.slow();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await visit(page);
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(violations.map(({ id, nodes }) => `${where}: ${id} ${nodes[0]?.html}`)).toEqual([]);
    };
    await check('shop');
    const product = await openProduct(page, 'Vanilla yogurt');
    await product.getByRole('button', { name: 'Edit' }).click();
    await check('product');
    await product.getByRole('group', { name: 'Expiry dates' }).getByRole('button').first().click();
    await check('dates');
    // The calendar first, then the window around it.
    await page.keyboard.press('Escape');
    if (isPhone(page)) await page.keyboard.press('Escape');
    const dialog = await atWork(page, 'sell');
    await tile(dialog, 'Lychee lemonade').click();
    await expect(dialog.locator('.ticket-total')).toContainText('Rs\u00a030');
    await dialog.getByRole('textbox', { name: 'The customer gives' }).fill('100');
    await check('sale');
    await page.keyboard.press('Escape');
    const delivery = await atWork(page, 'receive');
    await delivery.getByRole('button', { name: 'Guava jam' }).click();
    await expect(delivery.getByLabel('Name')).toBeVisible();
    await delivery.locator('label', { hasText: 'Another date' }).click();
    await check('delivery');
    await page.keyboard.press('Escape');
    await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
    await page.getByRole('button', { name: 'Buy', exact: true }).click();
    await page.getByRole('combobox', { name: 'Add to the order' }).click();
    await check('order');
    await page.keyboard.press('Escape');
    await page
      .getByRole('link', { name: /^Send to/ })
      .first()
      .click();
    await page.bringToFront();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Buy', exact: true }).click();
    await page.getByRole('button', { name: 'The delivery is here' }).click();
    await page.getByRole('button', { name: 'Put on the shelf' }).click();
    await check('unpacking');
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Help' }).click();
    await check('help');
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Report', exact: true }).click();
    await page.locator('.account .quiet').click();
    await check('report');
  });
