/**
 * Builds the static atlas into dist/ (npm run build):
 *
 * 1. the browser bundle (vite build),
 * 2. the server entry (src/entry-server.tsx), used only here,
 * 3. every page – the atlas and the 13 gardens, in English and Czech – as HTML
 *    with its own title, description, addresses, share preview and data,
 * 4. a 1200 × 630 share picture per garden from its illustration (dist/og/),
 *    the sitemap and a 404 page,
 * 5. the worker that keeps a copy for use without a signal (src/sw.js), with
 *    the list of files it keeps.
 *
 * It stops when vercel.json does not allow the one inline script by its hash.
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/** The covers of app/styles/base.css. */
const INKS = {
  yolk: '#ffc531',
  sky: '#8fd0f2',
  rose: '#f9a9c2',
  peach: '#ffab85',
  ice: '#cfe0ff',
};
const run = (command) => execSync(command, { stdio: 'inherit' });

await rm('dist', { recursive: true, force: true });
run('npx vite build');
run('npx vite build --ssr src/entry-server.tsx --outDir .ssr');
const server = await import(
  pathToFileURL(path.resolve('.ssr/entry-server.js')).href
);

const scriptHash = `'sha256-${createHash('sha256').update(server.legacyRedirectScript).digest('base64')}'`;
const vercel = await readFile('vercel.json', 'utf8');
if (!vercel.includes(scriptHash)) {
  console.error(
    `vercel.json: the Content-Security-Policy must allow the head script of / with ${scriptHash} in script-src (the garden list changed?).`,
  );
  process.exit(1);
}

const template = await readFile('dist/index.html', 'utf8');
for (const marker of [
  '<html lang="en">',
  '<!--redirect-->',
  '<!--head-->',
  '<!--app-->',
]) {
  if (!template.includes(marker))
    throw new Error(`index.html has lost ${marker}`);
}

for (const route of server.routes) {
  const isRoot = route.locale === 'en' && !route.gardenId;
  const html = template
    .replace('<html lang="en">', `<html lang="${route.locale}">`)
    .replace(
      '<!--redirect-->',
      isRoot ? `<script>${server.legacyRedirectScript}</script>` : '',
    )
    .replace('<!--head-->', server.head(route))
    .replace('<!--app-->', server.render(route));
  const dir = path.join('dist', server.routePath(route));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), html);
}

// A plain page for addresses that do not exist; it loads no script.
const notFound = template
  .replace('<!--redirect-->', '')
  .replace(
    '<!--head-->',
    '<title>Page not found — Gardens of Prague</title>\n    <meta name="robots" content="noindex">',
  )
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(
    '<!--app-->',
    '<main class="not-found"><img src="/gardens/zizkovska-zahradka-medium.webp" alt="" width="440" height="440"><h1>Page not found <span lang="cs">Stránka nenalezena</span></h1><p>Nothing grows at this address. <span lang="cs">Na této adrese nic neroste.</span></p><nav><a href="/">Gardens of Prague</a><a href="/cs/" lang="cs">Zahrady Prahy</a></nav></main>',
  );
await writeFile('dist/404.html', notFound);

await mkdir('dist/og', { recursive: true });
for (const { id, illustration, cover } of server.shareImages) {
  // a matchbox label: the drawing on the garden's own ink, in a thin frame
  const drawing = await sharp(path.join('public', illustration))
    .resize({ height: 540 })
    .toBuffer();
  await sharp({
    create: { width: 1200, height: 630, channels: 3, background: INKS[cover] },
  })
    .composite([
      {
        input: Buffer.from(
          '<svg width="1200" height="630"><rect x="20" y="20" width="1160" height="590" fill="none" stroke="#1e2a78" stroke-width="5"/></svg>',
        ),
      },
      { input: drawing },
    ])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(`dist/og/${id}.jpg`);
}

await writeFile('dist/sitemap.xml', server.sitemap());
await rm('.ssr', { recursive: true, force: true });

/** What the offline copy leaves out: larger sizes and formats another kept file
 * stands in for (src/sw.js), the music, share pictures and search engine files. */
const LEFT_OUT = [
  /^\/(audio|og)\//,
  /^\/gardens\/((?!.*-(small|medium)\.webp).+)$/,
  /^\/picture\/prague-\w+\.webp$/,
  /^\/model\/prague-detail\.zpm$/,
  /\.(txt|xml|png)$/,
  /^\/(404\.html|zahrady-prahy-og\.jpg)$/,
];
const kept = {};
let keptBytes = 0;
for (const entry of await readdir('dist', {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const file = path.join(entry.parentPath, entry.name);
  const address = '/' + path.relative('dist', file).split(path.sep).join('/');
  if (LEFT_OUT.some((pattern) => pattern.test(address))) continue;
  const bytes = await readFile(file);
  kept[address.replace(/index\.html$/, '')] = createHash('sha256')
    .update(bytes)
    .digest('hex')
    .slice(0, 12);
  keptBytes += /\.(html|js|css|svg)$/.test(address)
    ? gzipSync(bytes).length
    : bytes.length;
}
// The dialog tells the visitor "about 4 MB" (lib/i18n.ts, `offline.text`).
const keptMegabytes = keptBytes / 1e6;
if (keptMegabytes < 3 || keptMegabytes > 4.5)
  throw new Error(
    `The offline copy is ${keptMegabytes.toFixed(1)} MB; the dialog says about 4 MB.`,
  );
const list = JSON.stringify(
  Object.fromEntries(Object.entries(kept).sort(([a], [b]) => (a < b ? -1 : 1))),
);
const workerSource = await readFile('src/sw.js', 'utf8');
const worker = workerSource
  .replace('const FILES = {};', () => `const FILES = ${list};`)
  .replace(
    "const VERSION = 'dev';",
    `const VERSION = '${createHash('sha256')
      .update(list + workerSource)
      .digest('hex')
      .slice(0, 12)}';`,
  );
if (!worker.includes(list) || worker.includes("VERSION = 'dev'"))
  throw new Error('src/sw.js has lost the lines the build fills in');
await writeFile('dist/sw.js', worker);

console.log(
  `Built ${server.routes.length} pages, ${server.shareImages.length} share pictures, the sitemap, 404.html and the offline copy (${Object.keys(kept).length} files, ${keptMegabytes.toFixed(1)} MB) into dist/.`,
);
