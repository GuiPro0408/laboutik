/**
 * The last step of the build: writes the shop into the two pages, so that they can be read before
 * any script runs, then lists the files to keep for the days without a connection.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { render } from '../node_modules/.cache/prerender/prerender.js';

for (const [locale, file] of [
  ['en', 'dist/index.html'],
  ['fr', 'dist/fr/index.html'],
]) {
  const page = readFileSync(file, 'utf8');
  if (!page.includes('<!--shop-->')) throw new Error(`${file}: nowhere to write the shop`);
  writeFileSync(
    file,
    page.replace('<!--shop-->', () => render(locale)),
  );
}

// The barcode reader (1 MB) is kept the day a browser needs it, and the large photos the day they are seen.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath}/${entry.name}`.slice('dist'.length))
  .filter((file) => /\.(js|css|woff2)$|-256\.webp$|icon\.svg$/.test(file) && file !== '/sw.js')
  .sort();
const pages = ['/', '/fr/'];
const version = createHash('sha256');
for (const file of ['/index.html', '/fr/index.html', ...files]) version.update(file).update(readFileSync(`dist${file}`));
writeFileSync(
  'dist/sw.js',
  readFileSync('scripts/sw.js', 'utf8')
    .replace("'VERSION'", JSON.stringify(version.digest('hex').slice(0, 12)))
    .replace('[/* FILES */]', JSON.stringify([...pages, ...files])),
);
