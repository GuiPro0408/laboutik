/**
 * Draws the first picture of the README: three phones on the colour of the project, in the same
 * format as my other demos. Run it with `npm run preview` in another terminal:
 *
 *   node scripts/phones.mjs
 */
import { chromium } from '@playwright/test';

const SHOP = `http://127.0.0.1:${process.env.SHOP_PORT ?? 5293}`;
const browser = await chromium.launch({ channel: 'chrome' });

for (const [path, name] of [
  ['/', 'en'],
  ['/fr/', 'fr'],
]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    deviceScaleFactor: 2.3077,
    reducedMotion: 'reduce',
    bypassCSP: true,
    serviceWorkers: 'block',
  });
  const phone = await context.newPage();
  await phone.clock.setFixedTime(new Date('2027-01-01T08:00:00Z'));
  await phone.goto(SHOP + path);
  await phone.locator('.shop[data-open]').waitFor();
  await phone.waitForTimeout(400);
  const stock = await phone.screenshot();
  await phone.locator('.views a').nth(1).click();
  await phone.locator('.numbers').waitFor();
  await phone.waitForTimeout(300);
  const report = await phone.screenshot();
  await phone.locator('.tools .button').first().click();
  for (const product of [0, 1, 2]) {
    await phone.locator('.tiles button').nth(product).click();
    // Two taps in a row count as one: a hand needs the time to move.
    await phone.waitForTimeout(700);
  }
  await phone.locator('.ticket').waitFor();
  const sale = await phone.screenshot();

  const sheet = await (await browser.newContext({ viewport: { width: 1200, height: 825 }, deviceScaleFactor: 2 })).newPage();
  await sheet.setContent(
    `<style>*{margin:0}body{height:825px;display:flex;justify-content:center;align-items:center;gap:40px;background:#111}img{box-sizing:content-box;height:660px;width:330px;border:7px solid #3a3a3a;border-radius:30px}</style>${[stock, sale, report].map((picture) => `<img src="data:image/png;base64,${picture.toString('base64')}">`).join('')}`,
  );
  await sheet.waitForTimeout(300);
  await sheet.screenshot({ path: `docs/portfolio/phones-${name}.png` });
}

await browser.close();
