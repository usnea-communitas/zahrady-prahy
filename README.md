# Zahrady Prahy — Gardens of Prague

**A living picture map of Prague with thirteen community gardens on it.**

[![Code: MIT](https://img.shields.io/badge/code-MIT-4c7a3a.svg)](LICENSE)
[![CI](https://github.com/usnea-communitas/zahrady-prahy/actions/workflows/ci.yml/badge.svg)](https://github.com/usnea-communitas/zahrady-prahy/actions/workflows/ci.yml)
[![Media: CC BY-NC-SA 4.0](https://img.shields.io/badge/media-CC%20BY--NC--SA%204.0-8a6d3b.svg)](LICENSE-ASSETS.md)
[![Node 22](https://img.shields.io/badge/node-%3E%3D22.13-5f8f3e.svg)](package.json)
[![Languages: EN · CS](https://img.shields.io/badge/languages-EN%20%C2%B7%20CS-6a7d8a.svg)](#localisation)

**Live:** <https://zahrady-prahy.vercel.app>

Zahrady Prahy ("Gardens of Prague") opens on a drawn map of Prague in which the
river flows, trees sway and boats sail, over the city's real ground plan. Thirteen
community gardens stand on it, each with a drawing of its own. Choose one and you
get what you need for a visit: whether it is open, how to get there and in, and how
to join, where every fact carries its source and the date it was checked. A
three-dimensional model of Prague, built from open map data, is one click away. The
interface is in English by default and fully available in Czech.

![The drawn map of Prague with the Vltava, landmarks and thirteen gardens, beside the search, the filters and the list of gardens as matchbox labels](docs/screenshots/atlas-desktop.webp)

![The same map on a summer night, with lit windows](docs/screenshots/atlas-night.webp)

![Velký háj open on a computer: the map has flown to its drawing with the horse, beehives and beekeeper, beside the panel with sourced facts](docs/screenshots/garden-desktop.webp)

![The second view, the 3D model of Prague with its hills, buildings and the same gardens](docs/screenshots/model-desktop.webp)

<p align="center">
  <img src="docs/screenshots/atlas-phone.webp" alt="The atlas on a phone held upright: the drawn map above, search and the list of gardens below" width="32%">
  <img src="docs/screenshots/garden-detail-phone.webp" alt="A garden on a phone: its drawing, when to come and sourced visiting information" width="32%">
</p>

## What it does

- **A drawn map that lives.** The river, woods and gardens lie where they really
  are; houses, trees and landmarks are drawn larger than life. When a visit begins
  the town grows out of the map once. Morning, dusk, night and four seasons change its inks. How it is
  made and what in it is not to scale: [`docs/drawn-map.md`](docs/drawn-map.md).
- **Prague in three dimensions**, loaded only when you switch to it. Real hills,
  river, bridges and buildings (OpenStreetMap and the European height model), lit
  by the real position of the sun, with a guided flight over the gardens if you ask
  for it: [`docs/3d-model.md`](docs/3d-model.md).
- **Real places one click away.** Every garden links to its coordinates in Google
  Maps and Mapy.com.
- **Search in every published fact**, in both languages and without diacritics:
  "liboza", "dog", "tram" and "bezbariérové" all work, each result shows the
  sentence it was found in, and districts, parks and landmarks are found on
  either map.
- **Filters that show their reason** (a bed, joining in without one, children,
  step-free access, events, compost), the kinds of gardens, and the
  whole list beside the map at all times.
- **Shareable links.** `?zahrada=liboza` opens a garden directly (`?garden=`
  is accepted as an alias); search, category and filters round-trip through
  the URL too.
- **Sourced visiting information.** Every garden answers the same questions:
  what makes it special, when to come, access, where to find the entrance,
  how to get there, accessibility and how to join in. Each answer is a
  separate fact with a source link and a check date. When a source does not
  say, the atlas admits it instead of guessing: _not found_ means "the
  sources do not say", never "closed", "out of reach" or "not accessible".
- **Open now and today.** Both maps mark the gardens that are open at this
  moment, or at the hour set under "Light and season", and the list starts with the gardens whose sources publish
  regular hours and that are open today, or on the next such day, by the clock
  in Prague. A garden without published hours is left out, never called closed,
  and public holidays promise nothing.
- **Your own marks** ("Want to visit", "Visited") on the map and in the list,
  a walking route through the ones you want to visit (in Mapy.com), and **the
  nearest other gardens** in every panel, as the crow flies.
- **Works without a signal if you ask it to.** "About the atlas" can save the
  whole atlas (about 4 MB, without the music) in your browser, and remove it
  again. A garden also prints as a clean page with its sources.
- **An optional soundscape**, "Zahrady nad Vltavou", that plays only when you
  press the note button. Nothing autoplays.
- **Keyboard accessible**: both maps pan with the arrow keys and zoom with
  `+`/`-`/`0`, Shift with
  the arrows turns the model, panels return focus to where you came from, and status changes
  (sound, full screen, copied link) are announced through `aria-live`
  regions.
- **No tracking, no data collection.** No analytics, no cookies, no forms. The
  only things stored are in your own browser: the chosen language and map, your
  marks and, only on request, the offline copy.
- **Computers, tablets and phones.** Held upright, a phone shows the map on top and
  the gardens under it; sideways and on a computer they stand side by side.

## Who it is for

People who want to explore Prague's community gardens and urban nature on
their own, at their own pace. It is built and maintained by
[Martin Pazderník](https://github.com/martinpazdernik-source).

## Tech stack

- [React 19](https://react.dev) on [Vite](https://vite.dev), prerendered to
  static HTML at build time: 28 pages (the atlas and each garden, in English
  and Czech), no server code at runtime
- [TypeScript](https://www.typescriptlang.org), strict
- Hand-written CSS (`app/styles/`), no component library; the look is described in
  [`design/README.md`](design/README.md)
- WebGL 2 without a library for the drawn map
- [three.js](https://threejs.org) for the 3D model, loaded only after you
  switch to it; the shaders, miniatures and data format are the project's own
- [lucide-react](https://lucide.dev) icons
- Unit tests with the built-in `node:test` runner, browser tests with
  [Playwright](https://playwright.dev) and axe, linting with
  [oxlint](https://oxc.rs), formatting with oxfmt
- Served as static files by [Vercel](https://vercel.com) (`vercel.json`)

No database, no backend, no third-party scripts at runtime. The fonts (Eczar and
Atkinson Hyperlegible Next; SIL Open Font License) are stored in `public/fonts/`.

## Getting started

Requires Node.js 22.13 or newer.

```sh
npm ci                        # install exactly the locked dependencies
npm run dev                   # start the development server
npm test                      # run the unit tests (node --test)
npm run lint                  # oxlint, including type errors
npm run typecheck             # tsc --noEmit
npm run build                 # the static pages in dist/, as deployed on Vercel
npm run test:e2e              # browser tests against that build
```

The browser tests need Chromium once: `npx playwright install chromium`.

After every production deployment, `.github/workflows/production-smoke.yml`
runs `npm run test:production` on the deployed commit against the live site:
it must answer, show all 13 gardens and open one, the Czech and garden pages
must exist with their share pictures, and an older `?lang=cs` link must open a
garden in Czech on a phone, without console errors or failed requests.
It never blocks a deploy. `PROD_URL` points it elsewhere, for example at a
local build on `http://127.0.0.1:4173/`.

`npm run preview` serves `dist/` the way Vercel does (headers from
`vercel.json`, trailing slashes, the 404 page).

### Addresses

| Page      | English          | Czech               |
| --------- | ---------------- | ------------------- |
| The atlas | `/`              | `/cs/`              |
| A garden  | `/zahrada/<id>/` | `/cs/zahrada/<id>/` |

Each page has its own title, description, canonical address, `hreflang`
alternates, share picture (`/og/<id>.jpg`, made at build time from the
garden's illustration) and, for a garden, schema.org `Place` data; all pages
are in `sitemap.xml`. Search and filters stay query parameters. Older links
(`?zahrada=`, `?garden=`, `?lang=cs`) still work: a small script in the head of
`/` sends them to the matching page before anything renders, and also sends a
visitor who chose Czech before from `/` to `/cs/`.

## Project structure

```
app/
  page.tsx              The whole atlas: header, map, list, garden, address
  styles/               base (inks, type, layout), stage (both maps), panel (list,
                        garden, about) and print (a garden on paper)
src/
  main.tsx              Styles, then the app once the page is on screen
  hydrate.tsx           Hydrates the prerendered page with its route
  sw.js                 The worker behind the offline copy; the build adds its file list
  entry-server.tsx      Renders each page and its head for the build
  fonts.css             The fonts (cut to the letters the atlas uses)
components/
  picture/              The drawn map: PictureStage (picture, buttons, controls), engine
                        (camera, input, frames), scene and shaders (WebGL 2)
  model/                The 3D model: ModelStage, the controller and scene/ (light,
                        shaders, buildings, landmarks, the 13 miniatures)
  garden-list.tsx, garden-detail.tsx, about.tsx
                        The three faces of the panel
  markers.tsx, light.tsx, motion.tsx
                        The gardens' buttons, the hour and season, the pause; for both maps
  today.tsx             "Open today" in the list and in a garden
  offline-copy.tsx      Saving the atlas for use without a signal
  i18n/                 LocaleProvider (locale state, useT hook) and LanguageSwitcher
lib/
  i18n.ts               Interface dictionary (en, cs), locale helpers, date formatting
  gardens.ts            The gardens, their filters and the walk between them
  garden-catalogue.ts   Kinds and tags with their names
  garden-search.ts      Search in all published facts, with the sentence found
  garden-visits.ts      Visiting facts with sources and check dates, per garden
  look.ts               A garden's short name, ink and drawings
  today.ts              The published regular hours, compared with the clock in Prague
  my-gardens.ts         The visitor's own marks (localStorage)
  offline.ts            Makes and removes the offline copy
  routes.ts             Page addresses: /, /cs/, /zahrada/<id>/, /cs/zahrada/<id>/
  page-meta.ts          Titles, descriptions, share pictures and structured data
  atlas-navigation.ts   Address state: the page path plus ?q, ?typ, ?filtry
  webmcp.ts             Optional read-only catalogue search for browsers with WebMCP
  picture/              The drawn map's camera, landmarks and sprite sheets
  model/                The model's camera, sun, sky, tour and the names of places
public/
  picture/, gardens/    The drawn map and the thirteen drawings
  model/                The model's data and its still pictures
  audio/, fonts/        The soundscape and the fonts
tests/                  Unit tests
tests/e2e/              Browser tests (Playwright): smoke, layout, every text fits, the model, visit tools, links, accessibility
tests/production/       Live-site check run after each production deployment
docs/                   How both maps are made, browsers, media provenance
design/                 The look of the atlas; originals and prompts of the drawings
scripts/                The static build, its server and asset scripts; picture-map/ makes
                        the drawn map's data, prague-model/ the model's
PRODUCT.md              Product principles the project is held to
```

## Adding or correcting a garden

The catalogue is plain TypeScript, so a correction is a small pull request.

1. **Facts about a garden** (description, tags, category, coordinates, source
   page) live in [`lib/gardens.ts`](lib/gardens.ts). Every reader-facing text
   is written in both languages (`{ cs, en }`). Names, neighbourhoods and street
   addresses are proper nouns and stay in Czech; add an English `gloss` for the
   name where it helps.
2. **Visiting information** lives in [`lib/garden-visits.ts`](lib/garden-visits.ts).
   Each fact has a `text` in both languages, a `state` (`published`,
   `not-found` or `not-checked`), one or more `sources` (URL and label) and
   inherits the check date. Every garden has the same facts, in the order the
   detail panel shows them (`visitFactKeys`): what makes it special, hours,
   access, entrance (the only optional one), getting there, accessibility and
   how to join in. Keep them separate; do not present the opening hours of a
   wider site as the garden's own, and name a stop or step-free access only
   when a source does.
3. **Say what the source says, in both languages.** If the Czech text says a
   schedule was not found, the English text must say the same. Never fill a
   gap with a guess; a test checks this.
4. **Record the check date.** `GARDEN_VISIT_CHECKED_AT` is the day all sources
   were last verified. Update it only after re-checking every source; a single
   corrected fact carries its own `checkedAt` (and `until`, when its source
   names the last day it holds). Regular hours are also in
   [`lib/today.ts`](lib/today.ts): change both together.
5. A new garden also needs real `lat`/`lon`, a drawing (its prompt and original in
   [`design/picture-map/`](design/picture-map/README.md), the copies in
   `public/gardens/`), a short name and an ink in `lib/look.ts`, a miniature in
   `components/model/scene/miniatures.ts` and a place in the model (see
   [`scripts/prague-model/`](scripts/prague-model/README.md)). Both may show only what
   the atlas documents. Then make both maps' pictures again
   ([`docs/drawn-map.md`](docs/drawn-map.md), `node scripts/build-model-stills.mjs`).

Contributions of verified data are very welcome, including corrections of
hours that have changed. Please include the source URL and the date you
checked it; the
[garden data issue template](.github/ISSUE_TEMPLATE/garden_data.md) asks for
exactly that if you would rather report than edit.

## Localisation

The interface has a small, dependency-free localisation layer:

- [`lib/i18n.ts`](lib/i18n.ts) holds the typed dictionary. English defines
  the shape; the Czech object must provide every key (TypeScript and a test
  enforce this). Strings that depend on a number are functions, so Czech can
  use its three plural forms.
- [`components/i18n/LocaleProvider.tsx`](components/i18n/LocaleProvider.tsx)
  keeps the current language. Every page is built in its own language
  (`/…` English, `/cs/…` Czech); the switcher changes the language in place,
  replaces the address with the other language's page and remembers the
  choice (`localStorage` key `zahrady.lang`), so `/` sends a returning Czech
  visitor to `/cs/`. `useT()` returns the dictionary for the current
  language, `useLocale()` also returns the locale and the setter.
- The CS/EN switcher in the header is a group of `aria-pressed` buttons and
  announces the change politely in the language just chosen.
- Content is bilingual at the data level (`Localized` fields in
  `lib/gardens.ts` and `lib/garden-visits.ts`) and resolved with the locale.

To add a string, add it to the `en` object in `lib/i18n.ts`; the compiler
will tell you where the Czech version is missing. To add a third language,
extend `locales`, add a dictionary and a translation for every `Localized`
content field.

## Status and roadmap

What is live today:

- The drawn map, the 3D model and the content for all 13 gardens, with sources checked
  on 11 November 2026 and corrections of 21 December 2026.
- English and Czech interface and content.
- Search, filters, shareable links, keyboard navigation, the soundscape.
- What is open today, own marks, nearest gardens, an offline copy on request.
- One layout for computers, tablets and phones.

Deliberate gaps and what comes next:

- **The atlas is a selection, not a complete list.** "About the atlas"
  says so; there is no suggestion form and no fake "sent" state,
  because there is no storage and no review process. Suggestions arrive
  through GitHub issues and pull requests instead.
- Visiting facts need periodic re-verification; the check date is shown in
  every detail panel. On the 3rd of every month a workflow
  ([`source-check.yml`](.github/workflows/source-check.yml), run by
  `scripts/check-sources.mjs`) opens every source and updates one issue
  labelled `source-check` with the addresses that no longer answer or now
  lead elsewhere and the facts last checked more than 120 days ago. It changes
  nothing itself: a person reads the source and corrects the fact.
- Possible later increments: curated walking routes based on verified public
  access, more gardens, and a review process for public suggestions once
  storage and moderation exist.

There are no usage statistics, testimonials or visitor numbers to report, and
none are invented.

What changed in each version is in [CHANGELOG.md](CHANGELOG.md) and on the
[releases page](https://github.com/usnea-communitas/zahrady-prahy/releases).

## Contributing

Bug reports, data corrections and pull requests are welcome. Please read
[`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow and the principles the
project is held to (truthfulness over completeness, nothing autoplays,
nothing collects data, accessibility is preserved), and the
[Code of Conduct](CODE_OF_CONDUCT.md). Security concerns go to the address in
[`SECURITY.md`](SECURITY.md).

Before opening a pull request, run `npm test`, `npm run lint`,
`npm run typecheck`, `npm run build` and `npm run test:e2e`.

## License

- **Code**: [MIT](LICENSE), copyright (c) 2026 Martin Pazderník.
- **Drawings, maps and soundscape** in `public/` and `design/picture-map/`:
  [CC BY-NC-SA 4.0](LICENSE-ASSETS.md), copyright (c) 2026 Martin Pazderník.
  The tools and prompts are documented in
  [`design/picture-map/README.md`](design/picture-map/README.md) and
  [`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md).
- The ground plan of the drawn map (`public/picture/ground.webp`, `town.zpm`) and the
  data of the model (`public/model/*`, `lib/model/places.generated.ts`) are derived
  from OpenStreetMap, © OpenStreetMap contributors,
  [ODbL](https://www.openstreetmap.org/copyright); the terrain comes from EU-DEM
  (Copernicus). See [`docs/3d-model.md`](docs/3d-model.md).

## Contact

The source lives on
[GitHub](https://github.com/usnea-communitas/zahrady-prahy). Contact:
<martin@usnea.ngo>.
