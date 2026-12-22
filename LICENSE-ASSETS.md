# Licence for illustrations, map artwork and audio

The source code of this repository is released under the MIT licence
(see [`LICENSE`](LICENSE)). The **media files are not**: they are licensed
separately, as described here.

## What this covers

The paintings, pictures and music made for the atlas:

- the painting of Prague with its sky and boats (`design/painted-map/*.webp`),
  and everything made from it in `public/picture/`,
- the thirteen garden illustrations (`public/gardens/*.webp`),
- the still pictures of the 3D model (`public/model/overview-*.webp`) and the
  screenshots in `docs/screenshots/`,
- the picture for shared links (`public/zahrady-prahy-og.jpg`),
- the sign of the atlas, the Vltava with three leaves (`public/favicon.svg`,
  `public/favicon.ico`, `public/apple-touch-icon.png`, `public/icon-*.png`),
- the soundscape "Zahrady nad Vltavou" (`public/audio/*`).

It also covers the production prompts and provenance notes in
[`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md),
which are part of the same creative work.

It does **not** cover:

- the fonts in `public/fonts/`: Brygada 1918, copyright 2020 The Brygada 1918
  Project Authors, and Ysabeau Office, copyright 2023 The Ysabeau Project
  Authors, both under the SIL Open Font License 1.1, whose text is stored
  beside them (`public/fonts/OFL-*.txt`);
- the small icons on the buttons, which come from
  [Lucide](https://lucide.dev), ISC License, copyright (c) 2026 Lucide Icons
  and Contributors;
- the map data of the 3D model (in `public/model/`: `*.zpm`, `land.webp`,
  `water.webp`, `roads.webp` and `built.webp`): they are derived from
  OpenStreetMap data, © OpenStreetMap contributors, and available under the
  Open Database License (ODbL) 1.0; the sources, including the Copernicus
  terrain, are in [`docs/3d-model.md`](docs/3d-model.md).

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
| Painting of Prague (`design/painted-map/prague.webp`, `public/picture/*`) | Image generation and image editing built into the Codex/ChatGPT environment (OpenAI image generation), guided by the real course of the Vltava from OpenStreetMap data (© OpenStreetMap contributors), then outpainted to a wider frame. The sky above it, the larger copy and the masks that move it are computed from it by `scripts/painted-map/`. |
| Boats (`design/painted-map/boat-*.webp`) | Cut from a sprite atlas created with Picsart. |
| Garden illustrations (`public/gardens/*.webp`) | AI-generated illustrations added on 4 September 2026; the individual prompts and tool were not recorded. They are artistic renderings of real places, not documentary pictures. |
| Still pictures of the 3D model, screenshots, picture for shared links | Taken from the atlas itself (`scripts/build-model-stills.mjs`, `scripts/painted-map/share.mjs`). The model shows OpenStreetMap data, © OpenStreetMap contributors. |
| The sign of the atlas | Drawn as code for this project (`public/favicon.svg`, `components/brand.tsx`); `scripts/build-icons.mjs` makes the other sizes. |
| Soundscape "Zahrady nad Vltavou" (`public/audio/*`) | Generated with ElevenLabs Music v2 through Picsart, instrumental, then looped and mastered; see [`docs/visual-generation-prompts.md`](docs/visual-generation-prompts.md). |

The drawings of version 3.0.0, the tree sprite and the postcard of earlier
versions are no longer used. They stay in the git history under the same
licence.

## Why a separate licence

The illustrations are artistic renderings of real places and the heart of
the project's character. Keeping them under a share-alike, non-commercial
licence lets others learn from and build on the project while keeping the
artwork from being lifted into unrelated commercial products. The code is
free to reuse under MIT, with or without the artwork.
