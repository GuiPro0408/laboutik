import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { atWork, countOf, facts, isPhone, openProduct, row, tile, type, visit } from './visit';

const toReport = async (page: Page) => {
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Report', exact: true }).click();
  await expect(page.locator('.numbers')).toBeVisible();
};
const period = (page: Page, name: string) => page.locator('.lead .choice label', { hasText: name }).click();
const digits = (said: string) => Number(said.replace(/[^\d.]/g, ''));
const line = (page: Page, label: string) => page.locator('.account dl > div', { hasText: label }).locator('dd');
/** What was sold, on the line of the account. */
const amount = async (page: Page) => digits((await line(page, 'Sales').textContent())!);
const today = async (page: Page) => {
  await visit(page, '/#report');
  await period(page, 'Today');
};

test('a customer: three packets, a total, the change, and the next one', async ({ page }) => {
  const errors = await visit(page);
  const till = await atWork(page, 'sell');
  await tile(till, 'Lychee lemonade').click();
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a030');
  await till.getByRole('button', { name: 'One more: Lychee lemonade' }).click();
  await type(page, '2000364107795');
  await expect(till.locator('.ticket-lines li')).toHaveCount(2);
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a0135');
  await till.getByRole('textbox', { name: 'The customer gives' }).fill('100');
  await expect(till.getByText('Still to pay')).toContainText('Rs\u00a035');
  await till.getByRole('textbox', { name: 'The customer gives' }).fill('500');
  await expect(till.locator('.ticket-paid')).toContainText('Change Rs\u00a0365');
  // The customer puts one back.
  await till.getByRole('button', { name: 'One less: Lychee lemonade' }).click();
  await expect(till.locator('.ticket-paid')).toContainText('Change Rs\u00a0395');
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await expect(till.getByText('Sale saved: Rs\u00a0105.')).toBeVisible();
  // The change is still to be counted: it stays until the next item.
  await expect(till.locator('.give-back')).toHaveText('Change Rs\u00a0395');
  await expect(till.locator('.ticket')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect([await countOf(page, 'Lychee lemonade'), await countOf(page, 'Basmati rice')]).toEqual([97, 43]);
  expect(errors).toEqual([]);
});

test('three quick taps are three packets, and closing loses nothing', async ({ page }) => {
  await visit(page);
  let till = await atWork(page, 'sell');
  for (const name of ['Semi-skimmed milk 1\u00a0L', 'Lychee lemonade', 'Lychee lemonade']) await tile(till, name).click({ delay: 0 });
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a0122');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Sell, 3\u00a0items on the ticket' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Sell/ }).click();
  till = page.getByRole('dialog', { name: 'Sell to a customer' });
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a0122');
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await expect(till.getByText('Sale saved: Rs\u00a0122.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Sell', exact: true })).toBeVisible();
});

test('a sale finished too soon comes back, with its ticket', async ({ page }) => {
  await visit(page);
  const till = await atWork(page, 'sell');
  await tile(till, 'Lychee lemonade').click();
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await expect(till.getByText('Sale saved: Rs\u00a030.')).toBeVisible();
  await till.getByRole('button', { name: 'Reopen the sale' }).click();
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a030');
  await expect(till.getByRole('button', { name: 'Reopen the sale' })).toHaveCount(0);
});

test('pressing − by mistake is taken back with +, as many times as needed', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const product = await openProduct(page, 'Sardines');
  await expect(product.getByText('1 sold', { exact: true })).toBeVisible();
  for (let i = 0; i < 3; i++) await product.getByRole('button', { name: 'One sold' }).click();
  await expect(page.locator('.toast')).toContainText('1 sold');
  for (let i = 0; i < 3; i++) await product.getByRole('button', { name: 'One more' }).click();
  await expect(page.locator('.toast')).toContainText('Sardines in oil: sale cancelled');
  await toReport(page);
  expect(await amount(page)).toBe(before);
});

test('fewer on the shelf: sold, or badly counted? The shop asks', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const product = await openProduct(page, 'Sardines');
  const field = product.getByLabel('How many are on the shelf');
  await field.fill('51');
  await field.press('Enter');
  await expect(product.getByText('3 fewer. Were they sold?')).toBeVisible();
  await product.getByRole('button', { name: 'Yes, sold' }).click();
  await expect(product.getByText('3 fewer. Were they sold?')).toHaveCount(0);
  await field.fill('48');
  await field.press('Enter');
  await product.getByRole('button', { name: 'No, I miscounted' }).click();
  await expect(field).toHaveValue('48');
  await toReport(page);
  // Three tins at Rs 48, and not six.
  expect(await amount(page)).toBe(before + 144);
});

test('an empty shelf does not stop a sale, and nobody leaves without a price', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  await facts(page, null);
  const back = await atWork(page, 'receive');
  await type(page, '96385074');
  await back.getByLabel('Name').fill('Gato pima');
  await back.getByLabel('Buying price').fill('3');
  await back.getByRole('textbox', { name: 'How many arrived?' }).fill('1');
  await back.locator('label', { hasText: 'No date' }).click();
  await back.getByRole('button', { name: 'Put on the shelf' }).click();
  await page.keyboard.press('Escape');
  // On a phone, Sell is where the last button was: pressed at once, it would be the same press.
  await page.waitForTimeout(700);
  const till = await atWork(page, 'sell');
  await tile(till, 'Gato pima').click();
  await till.getByRole('button', { name: 'One more: Gato pima' }).click();
  await tile(till, 'Lychee lemonade').click();
  await till.getByRole('textbox', { name: 'The customer gives' }).fill('500');
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a030\u00a0+\u00a0?');
  await expect(till.getByText('A price is missing')).toBeVisible();
  await expect(till.getByText('Change', { exact: true })).toHaveCount(0);
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await expect(till.getByLabel('Price of Gato pima')).toBeFocused();
  // The shop had no price: it has one now. Leaving the field is enough.
  await till.getByLabel('Price of Gato pima').fill('500');
  await page.keyboard.press('Tab');
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a01,030');
  // Mistyped. Corrected for this customer first, then for good.
  await till.getByRole('button', { name: 'Gato pima: Rs\u00a0500, change the price' }).click();
  await till.getByLabel('Price of Gato pima').fill('5');
  await page.keyboard.press('Enter');
  await expect(till.getByText('For this customer only.')).toBeVisible();
  await till.getByRole('button', { name: 'Keep this price' }).click();
  await expect(till.getByText('For this customer only.')).toHaveCount(0);
  await expect(tile(till, 'Gato pima')).toContainText('Rs\u00a05');
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a040');
  await expect(till.locator('.ticket-paid')).toContainText('Change Rs\u00a0460');
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await toReport(page);
  await expect(page.locator('.priceless')).toHaveCount(0);
  expect(await amount(page)).toBe(before + 40);
});

test('the report says whether the shop earns money', async ({ page }) => {
  await visit(page, '/#report');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^You earned Rs\u00a0[\d,]+ in 30\u00a0days\.$/);
  const [sales, cost, lost, fixed] = await Promise.all(
    ['Sales', 'What these items cost you', 'Losses', 'Rent and bills'].map(async (label) =>
      digits((await line(page, label).textContent())!),
    ),
  );
  expect(fixed).toBe(7500);
  expect(Math.abs(digits((await line(page, 'You earned').textContent())!) - (sales! - cost! - lost! - fixed!))).toBeLessThanOrEqual(2);
  await page.locator('.account').getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Rent, electricity, wages: how much a month?').fill('a lot');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Type a price like 12 or 12.50.')).toBeVisible();
  await page.getByLabel('Rent, electricity, wages: how much a month?').fill('60 000 Rs');
  // The past keeps its rent, unless the first number was a mistake.
  await page.locator('.fixed-costs label', { hasText: 'Since the beginning' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^You lost Rs\u00a0[\d,]+ in 30\u00a0days\.$/);
  await expect(page.locator('.account-result dd')).toHaveClass('urgent');
  await expect(page.locator('.account').getByRole('button', { name: 'Edit' })).toBeFocused();
});

test('a new rent does not rewrite the past', async ({ page }) => {
  await visit(page, '/#report');
  await page.locator('.account').getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Rent, electricity, wages: how much a month?').fill('15000');
  await page.getByRole('button', { name: 'Save' }).click();
  // Twenty-nine days at Rs 250, and today at Rs 500.
  await expect(line(page, 'Rent and bills')).toContainText('Rs\u00a07,750');
  await period(page, 'Today');
  await expect(line(page, 'Rent and bills')).toContainText('Rs\u00a0500');
});

test('a sale goes into the accounts of the day, and comes out again', async ({ page }) => {
  const errors = await visit(page, '/#report');
  await period(page, 'Today');
  const before = await amount(page);
  expect(before).toBeGreaterThan(100);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const rice = await openProduct(page, 'Basmati rice');
  await rice.getByRole('button', { name: 'One sold' }).click();
  await toReport(page);
  expect(await amount(page)).toBe(before + 75);
  // Finding one more on the shelf is a correction: it never erases a sale. Undo does.
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const again = await openProduct(page, 'Basmati rice');
  await again.getByRole('button', { name: 'One more' }).click();
  await again.getByRole('button', { name: 'One sold' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await toReport(page);
  expect(await amount(page)).toBe(before + 75);
  await page.goBack();
  await expect(row(page, 'Basmati rice')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the shelf counted in the evening: sold, or badly counted before', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const rice = await openProduct(page, 'Basmati rice');
  const count = rice.getByLabel('How many are on the shelf');
  await count.fill('440');
  await count.press('Enter');
  // Mistyped, then corrected: nobody has bought four hundred packets, and it is compared with the first number.
  await count.fill('40');
  await count.press('Enter');
  await expect(rice.getByText('4 fewer. Were they sold?')).toBeVisible();
  await toReport(page);
  expect(await amount(page)).toBe(before);

  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const again = await openProduct(page, 'Basmati rice');
  await again.getByLabel('How many are on the shelf').fill('36');
  await page.keyboard.press('Enter');
  // The four that nobody had explained, and four more.
  await expect(again.getByText('8 fewer. Were they sold?')).toBeVisible();
  await again.getByRole('button', { name: 'Yes, sold' }).click();
  await expect(again.getByLabel('How many are on the shelf')).toHaveValue('36');
  await toReport(page);
  expect(await amount(page)).toBe(before + 600);
});

test('a sale of this morning can be cancelled in the evening', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await expect(page.getByText('Those you make will be listed here, one by one.')).toBeVisible();
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const till = await atWork(page, 'sell');
  await tile(till, 'Spring water').click();
  await till.getByRole('button', { name: 'One more: Spring water' }).click();
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await tile(till, 'Basmati rice').click();
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await toReport(page);
  expect(await amount(page)).toBe(before + 135);
  await expect(page.locator('.receipts li')).toHaveCount(2);
  await page.locator('.receipts li', { hasText: '2 × Spring water' }).getByRole('button', { name: 'Cancel the sale of 12:00' }).click();
  await expect(page.locator('.toast')).toContainText('Sale of Rs\u00a060 cancelled.');
  expect(await amount(page)).toBe(before + 75);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  expect([await countOf(page, 'Spring water'), await countOf(page, 'Basmati rice')]).toEqual([26, 43]);
});

test('a count without an answer is asked about again', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const rice = await openProduct(page, 'Basmati rice');
  // Half a packet does not exist: the shelf keeps its number.
  await rice.getByLabel('How many are on the shelf').fill('4,5');
  await page.keyboard.press('Enter');
  await expect(rice.getByLabel('How many are on the shelf')).toHaveValue('44');
  await rice.getByLabel('How many are on the shelf').fill('40');
  await page.keyboard.press('Enter');
  if (isPhone(page)) await page.keyboard.press('Escape');
  await openProduct(page, 'Vanilla tea');
  if (isPhone(page)) await page.keyboard.press('Escape');
  const again = await openProduct(page, 'Basmati rice');
  await expect(again.getByText('4 fewer. Were they sold?')).toBeVisible();
  await again.getByRole('button', { name: 'Yes, sold' }).click();
  await toReport(page);
  expect(await amount(page)).toBe(before + 300);
});

test('− pressed twice does not take the product below it', async ({ page }) => {
  await visit(page);
  const till = await atWork(page, 'sell');
  for (const name of ['Basmati rice', 'Semi-skimmed milk', 'Spring water']) await tile(till, name).click();
  const less = till.getByRole('button', { name: 'One less: Spring water' });
  const box = (await less.boundingBox())!;
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(250);
  }
  await expect(till.locator('.ticket-count output')).toHaveText(['0', '1', '1']);
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a0137');
  // And + leaves its line where it is.
  for (let i = 0; i < 2; i++) await till.getByRole('button', { name: /^One more: Basmati rice/ }).click();
  await expect(till.locator('.ticket-count output')).toHaveText(['0', '1', '3']);
  // Everything removed by mistake comes back.
  await till.getByRole('button', { name: 'Remove everything' }).click();
  await till.getByRole('button', { name: 'Undo' }).click();
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a0287');
});

test('a customer who leaves has bought nothing', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  let till = await atWork(page, 'sell');
  await tile(till, 'Lychee lemonade').click();
  await tile(till, 'Basmati rice').click();
  await page.keyboard.press('Escape');
  // Nothing is sold before the sale is finished.
  expect(await countOf(page, 'Basmati rice')).toBe(44);
  await page.getByRole('button', { name: /^Sell/ }).click();
  till = page.locator('dialog.scanner');
  await till.getByRole('button', { name: 'Remove everything' }).click();
  await expect(till.locator('.ticket')).toHaveCount(0);
  await toReport(page);
  expect(await amount(page)).toBe(before);
});

test('two presses of the same thumb do one thing', async ({ page }) => {
  await visit(page);
  const twice = async (button: Locator) => {
    const box = (await button.boundingBox())!;
    const [x, y] = [box.x + box.width * 0.8, box.y + box.height / 2];
    await page.mouse.click(x, y);
    await page.waitForTimeout(60);
    await page.mouse.click(x, y);
  };
  await twice(page.getByRole('button', { name: 'Buy', exact: true }));
  await expect(page.getByRole('dialog', { name: 'Buy' })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByText('Order sent.')).toHaveCount(0);
  await page.keyboard.press('Escape');

  const till = await atWork(page, 'sell');
  // Four quick taps in the same place: the row of products does not move, and each one counts.
  const box = (await tile(till, 'Lychee lemonade').boundingBox())!;
  for (let i = 0; i < 4; i++) await page.mouse.click(box.x + 30, box.y + 40);
  await expect(till.locator('.ticket-count output')).toHaveText('4');
  await twice(till.getByRole('button', { name: 'Finish the sale' }));
  await expect(till.getByText('Sale saved: Rs\u00a0120.')).toBeVisible();
});

test('the notes of the customer, and a product that is looked for by its name', async ({ page }) => {
  await visit(page);
  const till = await atWork(page, 'sell');
  await page.locator('#typed-code').fill('sard');
  await expect(till.locator('.tiles button')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a048');
  await expect(till.locator('.tiles button')).toHaveCount(11);
  // Several carry these letters: the shop does not choose, and what is tapped empties the search.
  await page.locator('#typed-code').fill('van');
  await page.keyboard.press('Enter');
  await expect(till.getByText('Several products have this name. Tap the right one.')).toBeVisible();
  await tile(till, 'Vanilla tea').click();
  await expect(page.locator('#typed-code')).toHaveValue('');
  await till.getByRole('button', { name: 'One less: Vanilla tea' }).click();
  await expect(till.locator('.notes button')).toHaveText(['100', '200', '500']);
  await till.getByRole('button', { name: 'The customer gives Rs\u00a0100' }).click();
  await expect(till.locator('.ticket-paid')).toContainText('Change Rs\u00a052');
  // Closing the till forgets neither the ticket nor the note.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Sell/ }).click();
  await expect(till.getByRole('textbox', { name: 'The customer gives' })).toHaveValue('100');
});

test('bread has no barcode', async ({ page }) => {
  await visit(page);
  const till = await atWork(page, 'sell');
  await page.locator('#typed-code').fill('Bread');
  await expect(till.getByText('No product “Bread” on the shelves.')).toBeVisible();
  await till.getByRole('button', { name: 'Add Bread' }).click();
  await expect(till.getByLabel('Name', { exact: true })).toHaveValue('Bread');
  await expect(till.getByText('Without a barcode')).toBeVisible();
  await till.getByLabel('Selling price').fill('4');
  await till.locator('label', { hasText: 'No date' }).click();
  await till.getByRole('button', { name: 'Save' }).click();
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a04');
  await till.getByRole('button', { name: 'Finish the sale' }).click();
  await expect(tile(till, 'Bread')).toBeVisible();
});

test('a broken packet is a loss, not a sale', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  await (await openProduct(page, 'Basmati rice')).getByRole('button', { name: 'One lost or broken' }).click();
  await toReport(page);
  await expect(line(page, 'Losses')).toContainText('Rs\u00a063');
  await expect(page.getByText('1\u00a0item')).toBeVisible();
  expect(await amount(page)).toBe(before);
});

test('a buying price typed wrong is corrected in the accounts too', async ({ page }) => {
  await today(page);
  const cost = async () => digits((await line(page, 'What these items cost you').textContent())!);
  const before = await cost();
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  // Sixty tins at Rs 380 instead of Rs 38. The fifty-four that were there leave first.
  const back = await atWork(page, 'receive');
  await type(page, '2000589301220');
  await back.getByRole('textbox', { name: 'How many arrived?' }).fill('60');
  await back.getByLabel('Buying price').fill('380');
  await back.getByRole('button', { name: 'Put on the shelf' }).click();
  await page.keyboard.press('Escape');
  const product = await openProduct(page, 'Sardines');
  await product.getByLabel('How many are on the shelf').fill('56');
  await page.keyboard.press('Enter');
  await product.getByRole('button', { name: 'Yes, sold' }).click();
  await toReport(page);
  expect(await cost()).toBe(before + 54 * 38 + 4 * 380);
  await expect(page.getByText('Bought from suppliers: Rs\u00a022,800.')).toBeVisible();

  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  const again = await openProduct(page, 'Sardines');
  await again.getByRole('button', { name: 'Edit' }).click();
  await expect(again.getByText('This buying price is')).toHaveCount(0);
  await again.getByLabel('Buying price').fill('39');
  await expect(again.getByRole('radio', { name: 'A mistake corrected' })).toBeChecked();
  await again.getByRole('button', { name: 'Save' }).click();
  await toReport(page);
  expect(await cost()).toBe(before + 54 * 38 + 4 * 39);
  await expect(page.getByText('Bought from suppliers: Rs\u00a02,340.')).toBeVisible();
});

test('three periods, and a day that says its numbers', async ({ page }) => {
  await today(page);
  await expect(page.locator('.plot button')).toHaveCount(7);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Rs\u00a0[\d,]+ in sales today\.$/);
  await expect(page.getByText(/^On a usual Friday: Rs/)).toBeVisible();
  await period(page, '30 days');
  await expect(page.locator('.plot button')).toHaveCount(30);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('in 30\u00a0days.');
  await expect(page.locator('.numbers tbody tr')).toHaveCount(30);
  await expect(page.getByText(/^Best day: Saturday/)).toBeVisible();
  // One stop with the keyboard, then the arrows.
  await page.locator('.plot button').last().focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.chart-says')).toHaveText(/^Thursday 31 December: Rs\u00a0[\d,]+, \d+\u00a0items$/);
  await expect(page.getByRole('button', { name: /^Thursday 31 December/ })).toBeFocused();
  const days = await page.locator('.numbers tbody td:nth-child(3)').allTextContents();
  const sum = days.reduce((total, one) => total + digits(one), 0);
  // Each line is rounded to the rupee, and so is the total.
  expect(Math.abs(sum - (await amount(page)))).toBeLessThanOrEqual(15);
});

test('a product without a price is counted, and says what it misses', async ({ page }) => {
  await today(page);
  const before = await amount(page);
  await page.getByRole('link', { name: 'Stock', exact: true }).click();
  await facts(page, null);
  const dialog = await atWork(page, 'receive');
  await type(page, '96385074');
  await dialog.getByLabel('Name').fill('Gato pima');
  await dialog.locator('label', { hasText: 'No date' }).click();
  await dialog.getByLabel('Selling price').fill('ten');
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await expect(dialog.getByText('Type a price like 12 or 12.50.')).toBeVisible();
  await dialog.getByLabel('Selling price').fill('');
  await dialog.getByRole('button', { name: 'Put on the shelf' }).click();
  await page.keyboard.press('Escape');
  await (await openProduct(page, 'Gato pima')).getByRole('button', { name: 'One sold' }).click();
  await toReport(page);
  await expect(page.locator('.priceless')).toHaveText(
    'This report is incomplete. Missing: the selling price of Gato pimathe buying price of Gato pima',
  );
  const message = await page.getByRole('link', { name: 'Send the report' }).getAttribute('href');
  expect(new URL(message!).searchParams.get('text')).toContain('Careful, this is incomplete. Missing: the selling price of Gato pima');
  await page.locator('.priceless').getByRole('button', { name: 'the selling price of Gato pima' }).click();
  const product = page.getByRole('dialog', { name: 'Gato pima' });
  await product.getByRole('button', { name: 'Edit' }).click();
  await product.getByLabel('Selling price').fill('5');
  await product.getByLabel('Buying price').fill('3.50');
  await product.getByRole('button', { name: 'Save' }).click();
  await page.keyboard.press('Escape');
  // The sale that waited for its price has it now.
  await expect(page.locator('.priceless')).toHaveCount(0);
  expect(await amount(page)).toBe(before + 5);
  await expect(page.locator('.receipts li')).toContainText('Rs\u00a05');
});

test('the report leaves by WhatsApp, or for a spreadsheet', async ({ page, browserName }) => {
  await visit(page, '/fr/#report');
  await period(page, 'Aujourd');
  const link = new URL((await page.getByRole('link', { name: 'Envoyer le bilan' }).getAttribute('href'))!);
  expect(link.searchParams.get('text')).toMatch(
    /^Boutique Flamboyant, vendredi 1er janvier\nVentes\u00a0: Rs\u00a0[\d\u00a0]+ \(\d+ articles\)\nCoût de ces articles/,
  );
  await period(page, '7');
  test.skip(browserName === 'webkit' && isPhone(page), 'the simulated iPhone does not say what it downloads');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Fichier pour Excel' }).click()]);
  expect(file.suggestedFilename()).toBe('laboutik-bilan-2026-12-26-2027-01-01.csv');
  const lines = readFileSync(await file.path(), 'utf8')
    .trim()
    .split('\r\n');
  expect(lines[0]).toContain('Jour;Produit;Code;Vendus');
  expect(lines.length).toBeGreaterThan(40);
  expect(lines[1]).toMatch(/^2026-12-26;[^;]+;\d{13};\d+;\d+,\d\d;/);
});

test('a product that left the shop keeps its sales', async ({ page }) => {
  await visit(page);
  const milk = await openProduct(page, 'Semi-skimmed milk');
  await milk.getByRole('button', { name: 'Edit' }).click();
  await milk.getByRole('button', { name: 'Remove this product' }).click();
  await expect(milk.getByText('Its past sales stay in the report.')).toBeVisible();
  await milk.getByRole('button', { name: 'Yes, remove' }).click();
  await toReport(page);
  await period(page, '30 days');
  await expect(page.getByText('Semi-skimmed milk 1\u00a0L (removed)')).toBeVisible();
});

test('a number that is pressed is replaced by what is typed', async ({ page }) => {
  await visit(page);
  const field = (await openProduct(page, 'Basmati rice')).getByLabel('How many are on the shelf');
  await field.click();
  await page.keyboard.type('40');
  await expect(field).toHaveValue('40');
  if (isPhone(page)) await page.keyboard.press('Escape');
  const till = await atWork(page, 'sell');
  await tile(till, 'Basmati rice').click();
  await till.getByRole('button', { name: 'Basmati rice 1\u00a0kg: Rs\u00a075, change the price' }).click();
  await page.keyboard.type('70');
  await page.keyboard.press('Enter');
  await expect(till.locator('.ticket-total')).toContainText('Rs\u00a070');
});
