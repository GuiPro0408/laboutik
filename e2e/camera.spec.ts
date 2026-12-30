import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, expect, test, type Page } from '@playwright/test';
import { bars } from '../src/lib/codes';
import { countOf, facts, row, tile, visit } from './visit';

const RICE = '2000364107795';
const SODA = '2000196505844';
type Packet = [code: string, left: number, top: number];

/** A film for the false camera: one image, with a packet in it. */
async function film(name: string, packet: Packet) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 });
  const [code, left, top] = packet;
  const { width, runs } = bars(code);
  await page.setContent(
    `<body style="margin:0;background:#c9a27a"><svg style="position:absolute;left:${left}px;top:${top}px;background:#fff;padding:18px" width="230" height="110" viewBox="0 0 ${width} 50" preserveAspectRatio="none">${runs
      .map(([from, size]) => `<rect x="${from}" width="${size}" height="50"/>`)
      .join('')}</svg></body>`,
  );
  const shot = await page.screenshot({ type: 'jpeg', quality: 90 });
  await browser.close();
  mkdirSync('node_modules/.cache', { recursive: true });
  const file = `node_modules/.cache/${name}.mjpeg`;
  writeFileSync(file, shot);
  return file;
}

const withCamera = async (baseURL: string, file: string, run: (page: Page) => Promise<void>) => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${file}`],
  });
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 412, height: 839 },
    permissions: ['camera'],
  });
  await run(await context.newPage());
  await browser.close();
};

test('the camera reads a packet, once, and turns itself off', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('rice', [RICE, 187, 160]), async (page) => {
    const errors = await visit(page);
    await page.evaluate(() => {
      const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (wish) => ((window as unknown as { film: MediaStream }).film = await ask(wish));
    });
    await page.getByRole('button', { name: 'Sell', exact: true }).click();
    // The permission is already given: the camera starts by itself.
    await expect(page.locator('.ticket-total')).toContainText('Rs\u00a075', { timeout: 15_000 });
    // The packet stays in front of the camera: it must not be sold ten times.
    await page.waitForTimeout(2500);
    await expect(page.locator('.ticket-total')).toContainText('Rs\u00a075');
    // Not to the next customer either, nor when the till is closed and opened again.
    await page.getByRole('button', { name: 'Finish the sale' }).click();
    await page.waitForTimeout(1500);
    await expect(page.getByText('Sale saved: Rs\u00a075.')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Sell', exact: true }).click();
    await page.waitForTimeout(2500);
    await expect(page.locator('.ticket')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await countOf(page, 'Basmati rice')).toBe(43);
    expect(
      await page.evaluate(() =>
        (window as unknown as { film: MediaStream }).film.getTracks().every((track) => track.readyState === 'ended'),
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('while the packets are counted, the camera waits', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('counting', [RICE, 187, 160]), async (page) => {
    await visit(page);
    await page.getByRole('link', { name: 'Help' }).click();
    await page.getByRole('button', { name: 'Try a new product' }).click();
    await expect(page.getByRole('heading', { name: 'Basmati rice' })).toBeVisible({ timeout: 15_000 });
    const arrived = page.getByLabel('How many arrived?').getByRole('textbox');
    await arrived.fill('40');
    await page.waitForTimeout(1500);
    await expect(arrived).toHaveValue('40');
    await page.getByRole('button', { name: 'Put on the shelf' }).click();
    await expect(page.getByText('40 put on the shelf.')).toBeVisible();
  });
});

test('two packets in one hand are sold once each, even when the hand moves', async ({ page }) => {
  await visit(page);
  // The hand goes up and down every second: the packet in the middle is not always the same.
  await page.evaluate(
    (packets) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
      const context = canvas.getContext('2d')!;
      const start = performance.now();
      setInterval(() => {
        context.fillStyle = '#c9a27a';
        context.fillRect(0, 0, 640, 480);
        const shift = Math.floor((performance.now() - start) / 1000) % 2 ? -50 : 50;
        packets.forEach(({ width, runs }, i) => {
          const top = 140 + i * 130 + shift - 20;
          context.fillStyle = '#fff';
          context.fillRect(190, top, 260, 110);
          context.fillStyle = '#000';
          for (const [from, size] of runs) context.fillRect(210 + (from * 220) / width, top + 12, (size * 220) / width, 86);
        });
      }, 40);
      navigator.mediaDevices.getUserMedia = async () => canvas.captureStream();
    },
    [bars(RICE), bars(SODA)],
  );
  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(page.locator('.ticket-lines li').first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(7000);
  await expect(page.locator('.ticket-count output')).toHaveText(['1', '1']);
});

test('what is read is said on the picture, and what is not known waits for an answer', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('stranger', ['96385074', 187, 160]), async (page) => {
    await visit(page);
    await page.getByRole('button', { name: 'Sell', exact: true }).click();
    await expect(page.locator('.read')).toContainText('96385074', { timeout: 15_000 });
    const till = page.locator('dialog.scanner');
    // The next product does not make the shop forget the one that nobody has priced.
    await page.locator('#typed-code').focus();
    await tile(till, 'Lychee lemonade').click();
    await expect(page.getByText('This product is not in the shop yet.')).toBeVisible();
    await page.getByRole('button', { name: 'Finish the sale' }).click();
    await expect(page.getByText('Sale saved')).toHaveCount(0);
    await page.getByRole('button', { name: 'Leave it out' }).click();
    await page.getByRole('button', { name: 'Finish the sale' }).click();
    await expect(page.getByText('Sale saved: Rs\u00a030.')).toBeVisible();
  });
});

test('nothing to read: the camera says how to do better', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('nothing', [RICE, 900, 900]), async (page) => {
    await visit(page);
    await page.getByRole('button', { name: 'Sell', exact: true }).click();
    await expect(page.getByText('Show the bars to the camera')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Come closer, hold the bars straight, with more light.')).toBeVisible({ timeout: 8_000 });
  });
});

test('the scanner takes the photo of a product nobody knows', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('photo', ['5449000000996', 187, 160]), async (page) => {
    await visit(page);
    await facts(page, null);
    await page.getByRole('link', { name: 'Help' }).click();
    await page.getByRole('button', { name: 'Try a new product' }).click();
    await expect(page.getByText('Its name was not found on the Internet.')).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Name').fill('Gato pima');
    await page.locator('label', { hasText: 'No date' }).click();
    await page.getByRole('button', { name: 'Add a photo' }).click();
    await expect(page.getByText('Show the front of the product')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Take the photo' })).toBeFocused();
    await page.getByRole('button', { name: 'Take the photo' }).click();
    const taken = page.locator('.arrival-name .framed img');
    await expect(taken).toBeVisible();
    expect(await taken.evaluate((image) => [(image as HTMLImageElement).naturalWidth, (image as HTMLImageElement).naturalHeight])).toEqual([
      384, 384,
    ]);
    await expect(page.getByRole('button', { name: 'Change the photo' })).toBeFocused();
    await page.getByRole('button', { name: 'Put on the shelf' }).click();
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(row(page, 'Gato pima').locator('.framed img')).toBeVisible();
  });
});

test('a product tapped on the screen steps aside, and the camera is back', async ({ baseURL }) => {
  await withCamera(baseURL!, await film('aside', [RICE, 187, 160]), async (page) => {
    await visit(page);
    await page.getByRole('button', { name: 'Sell', exact: true }).click();
    await expect(page.locator('.ticket-total')).toContainText('Rs\u00a075', { timeout: 15_000 });
    // On a phone that films, the products leave the room to the ticket, and come back with the search.
    await expect(page.locator('.tiles')).toBeHidden();
    await page.locator('#typed-code').focus();
    for (let i = 0; i < 3; i++) await tile(page.locator('dialog'), 'Lychee lemonade').click();
    await expect(page.locator('.caught')).toHaveCount(1);
    await expect(page.locator('.caught')).toHaveCount(0, { timeout: 4000 });
    await expect(page.locator('.laser')).toHaveCount(1);
    await expect(page.locator('.ticket-total')).toContainText('Rs\u00a0165');
  });
});

test('a browser that cannot learn to read says so', async ({ page, context }) => {
  await visit(page);
  await context.route('**/*.wasm', (route) => route.abort());
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    setInterval(() => context.fillRect(0, 0, 9, 9), 60);
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream();
  });
  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(page.getByText('The reader of barcodes did not come.')).toBeVisible();
  // With the connection back, one press is enough.
  await context.unroute('**/*.wasm');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.shop[data-open]')).toBeVisible();
});

test('a camera refused, and no camera at all: a sentence, and another way', async ({ page }) => {
  await visit(page);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(page.getByText('The camera is blocked.')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => Promise.reject(new DOMException('no', 'NotFoundError'));
  });
  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(page.getByText('No camera here.')).toBeVisible();
  await page.keyboard.press('Escape');
  // Another app has it: that is not the same thing, and one can try again.
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    setInterval(() => context.fillRect(0, 0, 9, 9), 60);
    let isFirst = true;
    navigator.mediaDevices.getUserMedia = async () => {
      if (!isFirst) return ((window as unknown as { film: MediaStream }).film = canvas.captureStream());
      isFirst = false;
      throw new DOMException('no', 'NotReadableError');
    };
  });
  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(page.getByText('Another app is using the camera.')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.view[data-camera="on"]')).toBeVisible();
  // And when it is taken away in the middle of a sale.
  await page.evaluate(() =>
    (window as unknown as { film: MediaStream }).film.getTracks().forEach((track) => track.dispatchEvent(new Event('ended'))),
  );
  await expect(page.getByText('The camera has stopped.')).toBeVisible();
});

test('without a connection, the shop opens, sells and receives', async ({ page, context }) => {
  await visit(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('4 products to buy, 3 to sell soon.');
  expect(
    await page.locator('.row img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth > 0)),
  ).toBe(true);
  // A large photo that was never seen: the small one takes its place.
  await page.locator('.row').first().click();
  const photo = page.getByRole('dialog').locator('img');
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.goto('/fr/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('4 produits à acheter, 3 à vendre vite.');
  await facts(page, 'cut');
  await page.getByRole('button', { name: 'Vendre', exact: true }).click();
  await tile(page.locator('dialog'), 'Limonade letchi').click();
  await expect(page.locator('.ticket-total')).toContainText('Rs\u00a030');
  await page.getByLabel('Nom ou code-barres').fill('5449000000996');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'L’ajouter' }).click();
  await expect(page.getByText('Internet ne répond pas.')).toBeVisible();
});
