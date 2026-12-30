/**
 * Photographs the products of the demo, in both languages and two sizes, into public/products.
 *
 *   node scripts/products/render.mjs [product…]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const types = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const server = createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    const file = await readFile(join(process.cwd(), path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(file);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ready) => server.on('listening', ready));

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const open = async () => {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}/scripts/products/index.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60_000 });
  return page;
};

const first = await open();
const names = process.argv.length > 2 ? process.argv.slice(2) : await first.evaluate(() => window.names);
const jobs = names.flatMap((name) => ['en', 'fr'].map((locale) => [name, locale]));
let bytes = 0;
const work = async (page) => {
  while (jobs.length) {
    const [name, locale] = jobs.shift();
    const shots = await page.evaluate(([product, language]) => window.shot(product, language), [name, locale]);
    mkdirSync(`public/products/${locale}`, { recursive: true });
    for (const [size, url] of Object.entries(shots)) {
      const file = Buffer.from(url.split(',')[1], 'base64');
      bytes += file.length;
      writeFileSync(`public/products/${locale}/${name}-${size}.webp`, file);
    }
  }
};
await Promise.all([work(first), ...(await Promise.all([open(), open()])).map(work)]);
console.log(`${names.length} products, ${Math.round(bytes / 1024)} KB`);
await browser.close();
server.close();
