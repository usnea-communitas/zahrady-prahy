/**
 * Keeps the atlas for a walk without a signal. Registered only when the
 * visitor asks for it (lib/offline.ts). scripts/build-static.mjs fills in the
 * files and their hashes, so a new version of the atlas brings a new copy and
 * downloads only what changed.
 */
const FILES = {}; /* filled in by the build */
const VERSION = 'dev'; /* filled in by the build */
const PREFIX = 'zahrady-prahy-';
const CACHE = PREFIX + VERSION;
const LIST = '/__files.json';
/** A page that has not answered by then comes from the copy. */
const PATIENCE = 4000;

async function store() {
  const cache = await caches.open(CACHE);
  const older = (await caches.keys()).filter(
    (name) => name.startsWith(PREFIX) && name !== CACHE,
  );
  const known = [];
  for (const name of older) {
    const list = await (await caches.open(name)).match(LIST);
    if (list) known.push([await caches.open(name), await list.json()]);
  }
  const waiting = Object.entries(FILES);
  const next = async () => {
    for (let file = waiting.pop(); file; file = waiting.pop()) {
      const [path, hash] = file;
      const kept = known.find(([, list]) => list[path] === hash);
      const response =
        (kept && (await kept[0].match(path))) ||
        (await fetch(path, { cache: 'reload' }));
      if (!response.ok || response.redirected)
        throw new Error(`${path}: ${response.status}`);
      await cache.put(path, response);
    }
  };
  await Promise.all(Array.from({ length: 6 }, next));
  await cache.put(LIST, new Response(JSON.stringify(FILES)));
  // The first copy serves the open page at once; a later one waits until the
  // pages that use the older copy are closed.
  if (!older.length) await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    store().catch(async (error) => {
      await caches.delete(CACHE);
      throw error;
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(PREFIX) && name !== CACHE)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

/** The model's picture of one garden, too large for the copy. */
const CLOSE_UP = /^\/model\/gardens\//;

/** The kept size of a picture the browser asked for in another one. */
function standIn(path) {
  if (/^\/gardens\/.+-illustrated(-\d+)?\.webp$/.test(path))
    return path.replace(/(-\d+)?\.webp$/, '-640.webp');
  if (/^\/map\/prague-storybook-vltava-v6-(wide|960|1280)\./.test(path))
    return '/map/prague-storybook-vltava-v6-wide.avif';
  if (/^\/map\/prague-storybook-vltava-v6-strip-\w+\.webp$/.test(path))
    return path.replace(/webp$/, 'avif');
  return '';
}

/** Pages come fresh from the network when there is one. */
async function page(request, path) {
  const cache = await caches.open(CACHE);
  const kept = async () =>
    (await cache.match(path.endsWith('/') ? path : `${path}/`)) ??
    (await cache.match(path.startsWith('/cs') ? '/cs/' : '/'));
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(kept()), PATIENCE);
  });
  try {
    const answer = await Promise.race([fetch(request), late]);
    return answer ?? (await fetch(request));
  } catch {
    return (await kept()) ?? Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function file(request, path) {
  const cache = await caches.open(CACHE);
  const kept = FILES[path] && (await cache.match(path));
  if (kept) return kept;
  try {
    return await fetch(request);
  } catch (error) {
    const other = await cache.match(standIn(path));
    if (other) return other;
    // the page then shows the picture of the whole city
    if (CLOSE_UP.test(path)) return new Response(null, { status: 204 });
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate')
    event.respondWith(page(request, url.pathname));
  else if (
    FILES[url.pathname] ||
    standIn(url.pathname) ||
    CLOSE_UP.test(url.pathname)
  )
    event.respondWith(file(request, url.pathname));
});
