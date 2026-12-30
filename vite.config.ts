import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Open Food Facts and its three sisters: the browser refuses every other address. */
const FACTS = ['food', 'beauty', 'petfood', 'products']
  .flatMap((kind) => [`https://world.open${kind}facts.org`, `https://images.open${kind}facts.org`])
  .join(' ');
const POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "manifest-src 'self'",
  "worker-src 'self'",
  `connect-src 'self' ${FACTS}`,
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const head = (): Plugin => ({
  name: 'laboutik-head',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: (_html, { bundle = {} }) => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' as const },
    ...Object.keys(bundle)
      .filter((file) => file.endsWith('.woff2'))
      .map((file) => ({
        tag: 'link',
        attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' },
        injectTo: 'head' as const,
      })),
  ],
});

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), head()],
  server: { port: 5292, strictPort: true },
  preview: { port: 5293, strictPort: true },
  build: isSsrBuild ? { copyPublicDir: false } : { rollupOptions: { input: ['index.html', 'fr/index.html'] } },
  test: { include: ['src/**/*.test.ts'] },
}));
