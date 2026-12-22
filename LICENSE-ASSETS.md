# Licence for illustrations, map artwork and audio

The source code of this repository is released under the MIT licence
(see [`LICENSE`](LICENSE)). The **media files are not**: they are licensed
separately, as described here.

## What this covers

The drawings, pictures and music made for the atlas:

- the drawings of the picture map: the thirteen gardens, the town, the
  landmarks and everything that moves (`design/picture-map/*.webp`, and cut and
  packed from them `public/gardens/*.webp`, `public/picture/gardens.webp`,
  `public/picture/town.webp` and `public/picture/town-lit.webp`),
- the still pictures of both maps (`public/picture/prague-*`,
  `public/model/overview-*.webp`) and the screenshots in `docs/screenshots/`,
- the picture for shared links (`public/zahrady-prahy-og.jpg`),
- the beetroot, the sign of the atlas (`public/favicon.svg`,
  `public/favicon.ico`, `public/apple-touch-icon.png`, `public/icon-*.png`),
- the soundscape "Zahrady nad Vltavou" (`public/audio/*`).

It also covers the production prompts and provenance notes in
[`design/picture-map/README.md`](design/picture-map/README.md) and
[`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md),
which are part of the same creative work.

It does **not** cover:

- the fonts in `public/fonts/`: Eczar, copyright 2014 The Eczar Project
  Authors, and Atkinson Hyperlegible Next, copyright 2020-2024 The Atkinson
  Hyperlegible Next Project Authors, both under the SIL Open Font License 1.1,
  whose text is stored beside them (`public/fonts/OFL-*.txt`);
- the small icons on the buttons, which come from
  [Lucide](https://lucide.dev), ISC License, copyright (c) 2026 Lucide Icons
  and Contributors;
- the map data of both maps (in `public/model/`: `*.zpm`, `land.webp`,
  `water.webp`, `roads.webp` and `built.webp`; in `public/picture/`:
  `ground.webp` and `town.zpm`): they are derived from OpenStreetMap data,
  © OpenStreetMap contributors, and available under the Open Database License
  (ODbL) 1.0; the sources, including the Copernicus terrain, are in
  [`docs/3d-model.md`](docs/3d-model.md).

## Licence

Copyright (c) 2026 Martin Pazderník.

These media files are licensed under the
**Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International**
licence (CC BY-NC-SA 4.0):
<https://creativecommons.org/licenses/by-nc-sa/4.0/>

In short, you may share and adapt them, provided that you

- **give attribution** — credit "Zahrady Prahy / Martin Pazderník" and link
  to <https://zahrady-prahy.vercel.app>,
- use them **non-commercially**, and
- **share alike** — distribute any adaptation under the same licence.

If you want to use the artwork commercially, write to <martin@usnea.ngo>.

## Provenance

The media were produced for this project with AI generation tools, from
prompts written for the project, and were then cut, packed and converted by
the project's own scripts. In brief:

| Asset | How it was made |
| --- | --- |
| Drawings of the picture map (thirteen gardens, town, landmarks, movers) | Generated on 22 December 2026 with the image model `gpt-image-2.6-sunburst` in ElevenLabs; every prompt is in [`design/picture-map/README.md`](design/picture-map/README.md). Cut and packed by `scripts/picture-map/sprites.py`. They are artistic renderings of real places, not documentary pictures. |
| Still pictures of the two maps, screenshots, picture for shared links | Taken from the atlas itself (`scripts/build-picture-stills.mjs`, `scripts/build-model-stills.mjs`). They show OpenStreetMap data, © OpenStreetMap contributors. |
| The beetroot | Drawn as code for this project (`public/favicon.svg`, `components/brand.tsx`); `scripts/build-icons.mjs` makes the other sizes. |
| Soundscape "Zahrady nad Vltavou" (`public/audio/*`) | Generated with ElevenLabs Music v2 through Picsart, instrumental, then looped and mastered; see [`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md). |

The painted map, its sprites, the first garden illustrations and the postcard
were used until version 2.1.1. They stay in the git history under the same
licence, and their origin is recorded in
[`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md).

## Why a separate licence

The illustrations are artistic renderings of real places and the heart of
the project's character. Keeping them under a share-alike, non-commercial
licence lets others learn from and build on the project while keeping the
artwork from being lifted into unrelated commercial products. The code is
free to reuse under MIT, with or without the artwork.
