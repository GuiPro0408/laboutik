/**
 * Draws the icons, the images shown when the page is shared, and the pictures of the README, from
 * the page itself. Run it with `npm run preview` in another terminal:
 *
 *   node scripts/pictures.mjs
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SHOP = `http://127.0.0.1:${process.env.SHOP_PORT ?? 5293}`;
const browser = await chromium.launch({ channel: 'chrome' });
const open = async (path, width, height, scale = 1) => {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    reducedMotion: 'reduce',
    bypassCSP: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2027-01-01T08:00:00Z'));
  await page.goto(SHOP + path);
  await page.locator('.shop[data-open]').waitFor();
  await page.waitForTimeout(400);
  return page;
};

for (const [path, name, title, demo] of [
  ['/', 'en', 'The barcode is the stock.', 'Demo of a stock app for a small shop'],
  ['/fr/', 'fr', 'Le code-barres, c’est le stock.', 'Démonstration d’une application pour petite boutique'],
]) {
  const page = await open(path, 1200, 630);
  await page.evaluate(
    ([language, sentence, note]) => {
      const code = document.querySelector('#row-2000364107795 .gauge').outerHTML;
      const logo = document.querySelector('.logo').outerHTML;
      document.body.innerHTML = `<div class="card"><p class="brand">${logo}Laboutik</p><h1>${sentence}</h1><p class="note">${note}</p><div class="goods">${['the', 'huile', 'yaourt', 'nouille', 'soda'].map((product) => `<img src="/products/${language}/${product}-640.webp">`).join('')}</div>${code}</div>`;
    },
    [name, title, demo],
  );
  await page.addStyleTag({
    content:
      '.card{position:relative;width:1200px;height:630px;padding:52px 64px;background:#f3f3f2;overflow:hidden}.brand{font-size:30px}.brand .logo{width:32px;height:32px}h1{margin-top:26px;font-size:78px;max-width:none}.note{margin-top:14px;font-size:27px;color:#5f5f5c}.goods{position:absolute;right:52px;bottom:118px;left:52px;display:grid;grid-template-columns:repeat(5,1fr)}.goods img{width:100%;height:236px;object-fit:contain}.card .gauge{position:absolute;right:0;bottom:0;left:0;width:1200px;height:104px}',
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `public/share-${name}.png` });
}

const icon = await (await browser.newContext()).newPage();
const drawing = readFileSync('public/icon.svg', 'utf8');
for (const [name, size, kind] of [
  ['icon-192', 192, 'round'],
  ['icon-512', 512, 'round'],
  ['apple-touch-icon', 180, 'square'],
  ['icon-maskable', 512, 'small'],
]) {
  await icon.setViewportSize({ width: size, height: size });
  const drawn = drawing.replace('<svg ', `<svg width="${size}" height="${size}" `);
  // Android cuts its icons round: the bars stay well inside.
  const svg = kind === 'round' ? drawn : drawn.replace('rx="14"', '');
  const inside = kind === 'small' ? svg.replace(/(<path.*)(<\/svg>)/s, '<g transform="translate(9.600 9.600) scale(.7)">$1</g>$2') : svg;
  await icon.setContent(`<style>body{margin:0}svg{display:block}</style>${inside}`);
  await icon.screenshot({ path: `public/${name}.png`, omitBackground: true });
}

for (const [path, name] of [
  ['/', 'en'],
  ['/fr/', 'fr'],
]) {
  const shop = await open(path, 1440, 900);
  await shop.screenshot({ path: `docs/portfolio/shop-${name}.png` });
  await shop.locator('.views a').nth(1).click();
  await shop.waitForTimeout(300);
  await shop.screenshot({ path: `docs/portfolio/report-${name}.png` });
}
const phone = await open('/', 390, 844, 2);
await phone.screenshot({ path: 'docs/portfolio/phone-1-shop.png' });
await phone.locator('.tools .button').first().click();
await phone.locator('.tiles button').first().click();
await phone.locator('.ticket').waitFor();
await phone.waitForTimeout(300);
await phone.screenshot({ path: 'docs/portfolio/phone-2-sale.png' });
await phone.keyboard.press('Escape');
await phone.locator('.tools .button').nth(1).click();
await phone.waitForTimeout(300);
await phone.screenshot({ path: 'docs/portfolio/phone-3-buy.png' });
await phone.keyboard.press('Escape');
await phone.goto(`${SHOP}/#help`);
await phone.locator('.help').waitFor();
await phone.waitForTimeout(300);
await phone.screenshot({ path: 'docs/portfolio/phone-4-help.png' });
await phone.goto(`${SHOP}/#report`);
await phone.locator('.numbers').waitFor();
await phone.waitForTimeout(300);
await phone.screenshot({ path: 'docs/portfolio/phone-5-report.png' });
await browser.close();
