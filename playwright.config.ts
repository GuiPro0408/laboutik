import { defineConfig, devices } from '@playwright/test';

/** Another port, to test a copy of the project while the first one is being looked at. */
const port = Number(process.env.SHOP_PORT ?? 5293);
const shop = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // The machines of GitHub are smaller: fewer browsers at once, and a second chance for a slow one.
  workers: process.env.CI ? 3 : 5,
  retries: process.env.CI ? 1 : 0,
  timeout: 25_000,
  reporter: 'list',
  outputDir: 'node_modules/.cache/playwright',
  // What works without a connection is checked in camera.spec.ts. Elsewhere, it would hide the calls from the tests.
  use: { baseURL: shop, timezoneId: 'America/New_York', locale: 'en-US', serviceWorkers: 'block' },
  projects: [
    { name: 'chrome', testMatch: ['shop.spec.ts', 'sales.spec.ts'], use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'phone', testMatch: ['shop.spec.ts', 'sales.spec.ts'], use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'firefox', testMatch: ['shop.spec.ts', 'sales.spec.ts', 'large-text.spec.ts'], use: devices['Desktop Firefox'] },
    { name: 'webkit', testMatch: ['shop.spec.ts', 'sales.spec.ts'], use: devices['iPhone 14'] },
    {
      name: 'camera',
      testMatch: 'camera.spec.ts',
      use: { ...devices['Pixel 7'], channel: 'chrome', serviceWorkers: 'allow' },
    },
  ],
  webServer: { command: `npm run build && npx vite preview --host 127.0.0.1 --port ${port}`, url: shop, reuseExistingServer: true },
});
