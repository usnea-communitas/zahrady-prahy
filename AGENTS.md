# AGENTS.md

Notes for coding agents (Codex, Claude Code and others) working on this
repository. People are welcome to read them too.

Maintainer workspace: if an untracked `STAV.md` exists in the repo root, read it first — it holds the current status and hand-off notes (it is intentionally not committed).

## What this is

Zahrady Prahy (Gardens of Prague) is a bilingual atlas of 13 Prague community
gardens, a living painted map of the city with a 3D model one switch away: <https://zahrady-prahy.vercel.app>. English is the
default; Czech is complete and chosen with the CS/EN switcher. Code is MIT,
the drawings, maps and music are CC BY-NC-SA 4.0
([`LICENSE`](LICENSE), [`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)).

Stack: React 19 on Vite, prerendered to static HTML at build time (no server
code at runtime), strict TypeScript, hand-written CSS,
Playwright and axe for browser tests. Vercel serves `dist/` as static files
(`vercel.json`).

## Before you commit

```sh
npm run lint                    # oxlint, type-aware
npm run typecheck               # tsc --noEmit
npx oxfmt --check               # formatting; npm run format fixes it
npm test                        # unit tests (node --test)
npm run build                   # the 28 static pages in dist/, what Vercel serves
npm run test:e2e                # Playwright and axe against that build
```

CI runs the same steps. `npm run build` (`scripts/build-static.mjs`) builds the
bundle, renders every page with `src/entry-server.tsx` and makes the share
pictures; it stops when the Content-Security-Policy in `vercel.json` lacks the
hash of the one inline script (in the head of `/`), which changes with the
garden list: copy the hash it prints. The browser tests serve `dist/` with
`scripts/serve-static.mjs`, which applies the headers from `vercel.json`, and
reuse a server already running on port 4173, so stop one you started by hand
before testing a new build. They need Chromium once:
`npx playwright install chromium`.

After each production deployment, `.github/workflows/production-smoke.yml`
runs `npm run test:production` (`tests/production/`) on the deployed commit
against the live site; it never blocks a deploy. Run it by hand against a
local build with `PROD_URL=http://127.0.0.1:4173/`.

## Where things are

- `app/page.tsx`: the whole atlas; the faces of its panel are
  `components/garden-list.tsx`, `garden-detail.tsx` and `about.tsx`. Styles in
  `app/styles/`: `base.css` (inks, type, layout), `stage.css` (both maps),
  `panel.css`, `print.css`. The look and its rules: `design/README.md`.
- `lib/look.ts`: a garden's short name on the map, its ink and its drawings.
- `lib/gardens.ts` (catalogue, search), `lib/garden-visits.ts` (visiting facts
  with sources), `lib/i18n.ts` (dictionary: `en` sets the shape, `cs` mirrors
  it).
- `lib/today.ts`: the published regular hours behind "Open today"
  (`components/today.tsx`). It repeats `hours` and `participation` facts, so
  change both together; seasons that do not return carry full dates.
- `lib/my-gardens.ts`: the visitor's own marks. `lib/offline.ts`, `src/sw.js`:
  the offline copy, registered only on the visitor's click;
  `scripts/build-static.mjs` fills in its file list and stops when its size no
  longer matches the "about 4 MB" the dialog states.
- `components/picture/`: the painted map, the default view. `PictureStage.tsx` is
  the page's part, `engine.ts` the camera, input and frames, `scene.ts` and
  `shaders.ts` the WebGL 2 drawing without a library: the shader moves the paint of
  the picture itself. The static page carries the same painting
  (`public/picture/prague*`) with the gardens placed by CSS from the same camera
  (`lib/picture/camera.ts`), so nothing moves when the live map takes over, and the
  page works without it. Where gardens and landmarks stand on the painting is in
  `lib/picture/places.ts`. After a change to the painting run
  `scripts/painted-map/prepare.py` and `share.mjs`; see `docs/painted-map.md`.
- `components/model/`: the 3D model, the second view (`controller.ts`, `scene/`,
  three.js as a lazy chunk), with its own still picture
  (`public/model/overview-*.webp`) and camera (`lib/model/camera.ts`). After any
  change to the look of the scene or the home camera run
  `node scripts/build-model-stills.mjs`. Data come from `scripts/prague-model/`; see
  `docs/3d-model.md`.
- Both views share `components/markers.tsx`, `light.tsx` and `motion.tsx`. The choice
  between them is `zahrady.view` in localStorage (`drawing`, `model`);
  `zahrady.model` set to `always` runs live scenes in full without a graphics card.
  The tests open them with `openAtlas` and `openModel` (`tests/e2e/atlas.ts`).
- Upright screens up to 1199 px wide show the map above the panel, everything else
  side by side: `NARROW` in `lib/picture/still.ts` and the media queries in the
  styles say the same and change together.
- Addresses (`lib/routes.ts`): `/` and `/cs/` for the atlas, `/zahrada/<id>/`
  and `/cs/zahrada/<id>/` for each garden; titles, descriptions and
  structured data in `lib/page-meta.ts`. `src/main.tsx` loads the styles
  and, once the page is on screen, `src/hydrate.tsx`, which hydrates it with
  its route. There is no server: older `?zahrada=`, `?garden=` and `?lang=`
  links are turned into page addresses by the script in the head of `/`
  (`legacyRedirectScript` in `src/entry-server.tsx`). Check changes to
  routing or headers on a Vercel preview deployment before merging.
- `scripts/check-sources.mjs`: the monthly check of every source address and
  of the facts' check dates; `.github/workflows/source-check.yml` writes its
  result into one issue labelled `source-check` (it never edits data).
- `scripts/`: asset scripts (icons, both maps and their pictures). The
  latin-ext fonts hold only Czech and Slovak letters; `src/fonts.css` says how
  to cut them, and `tests/fonts.test.mjs` fails when a text needs another
  letter. `tests/`: unit tests; `tests/e2e/`: smoke, layout, every text fits,
  the model, links, visit tools and accessibility tests.
- Design work: the Impeccable skill (`.agents/skills/impeccable`,
  `.claude/skills/impeccable`) with its hooks, and `design/README.md`.

## Product rules

Read [`PRODUCT.md`](PRODUCT.md) and the principles in
[`CONTRIBUTING.md`](CONTRIBUTING.md) before changing behaviour or content.
The ones most easily broken by accident:

- Truthfulness over completeness: every visiting fact has a source and a
  check date; a missing value stays missing, never guessed.
- No data collection, analytics, forms that send anything or third-party
  runtime scripts. There is no "Add a place"; "Why 13 gardens?" explains the
  scope, with no link to other garden maps.
- Calm: nothing starts by itself, and motion can be paused.
- On the 3D model a garden stands at its real coordinates. On the painting its place
  is approximate, on the right side of the river and among the right neighbours, and
  the words that say so under the map stay. Pictures and miniatures of gardens are
  called illustrations; miniatures show only features the atlas documents.
- The painted map comes first and the 3D model loads only after the switch.
- Both languages say the same thing.
- Keyboard use, focus return, `aria-live` messages and the axe test stay
  intact.
- Licence files change only with the maintainer's approval.

## Working style

- Small, focused commits with English messages in the style of `git log`.
- Check interface changes in a browser at desktop and phone sizes, in both
  languages, and attach screenshots to pull requests.
- Changes reach `main` through pull requests: work on a branch
  (`claude/<id>-…` or `codex/…`), open a pull request and merge it once CI is
  green; for interface changes also check the Vercel preview deployment.
  Every merge deploys to production. Do not push to `main` directly or
  rewrite its history.
