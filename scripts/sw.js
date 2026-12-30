/* Keeps the shop open without a connection. The build writes the version and the list of files. */
const CACHE = `laboutik-${'VERSION'}`;
const FILES = [/* FILES */];
/** A host may say that its answer varies: these files are the same for everyone. */
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  // `reload`: never an old copy that the browser had kept.
  const files = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name.startsWith('laboutik-') && name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

/** The page comes from the network, so that it is never old, and from the cache when the network does not answer. */
async function page(request) {
  const isFrench = new URL(request.url).pathname.startsWith('/fr');
  try {
    return await fetch(request, { signal: AbortSignal.timeout(4000) });
  } catch {
    return (await caches.match(isFrench ? '/fr/' : '/', ANY)) ?? Response.error();
  }
}

/** The name of a file changes when its content does: a copy is always right. */
async function file(request) {
  const kept = await caches.match(request, ANY);
  if (kept) return kept;
  // Without a connection, the small photo stands in for a large one that was never seen.
  const small = request.url.replace('-640.webp', '-256.webp');
  const answer = await fetch(request).catch(async (error) => {
    const spare = small !== request.url && (await caches.match(small, ANY));
    if (spare) return new Response(spare.body, { status: 203, headers: spare.headers });
    throw error;
  });
  if (answer.status === 200) (await caches.open(CACHE)).put(request, answer.clone());
  return answer;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (/\.(js|css|woff2|webp|wasm|svg)$/.test(new URL(request.url).pathname)) event.respondWith(file(request));
});
