# The drawn map

The first thing the atlas shows: Prague as a printed picture map that is alive.
The 3D model is the second view ([`3d-model.md`](3d-model.md)).

## What is real and what is not

- **Real:** the course of the Vltava, the woods and parks, the main streets, the
  place of every garden and landmark, and how built-up each quarter is. The data
  are those of the model: OpenStreetMap through Overture Maps, © OpenStreetMap
  contributors, ODbL.
- **Generalised:** the river is a little wider, small woods join into one shape,
  and one drawn house stands for a cluster of real ones, in the kind that prevails
  there (old houses, villas, housing estates, halls).
- **Enlarged:** gardens, houses, trees and landmarks are drawn much larger than
  life. Where gardens crowd together at the scale of the whole city, their drawings
  step aside a little (`nudge` in `lib/picture/camera.ts`) and return as you come
  closer. The map says so under the picture and "About the atlas" explains it.
- **Invented:** boats, a tram, a balloon and birds.
- **Not shown:** weather. A season means its colours.

The map is not for navigation. Every garden links to a real map.

## How it draws

`components/picture/scene.ts` draws with WebGL 2 and no library: one pass for the
ground (`ground.webp`: river, woods, streets and how close a point is to them,
turned into inks by the shader), one for everything standing on it, sorted from
north to south and cut from two sheets. Seasons and the night are inks in the
shader (`shaders.ts`); `town-lit.webp` says which windows light up. `engine.ts`
moves the camera, the gardens' buttons and the names of places outside React.

The map rests when nothing moves, when the page is hidden and after a while
without input. A paused map draws only when it is touched.

## Without the live drawing

The static page carries a still picture (`prague-wide` and `prague-tall`, AVIF and
WebP) with the gardens' buttons placed by CSS from the same camera. The live map
takes over in the same place. Without WebGL the picture stays and still pans and
zooms. A browser that has only a software graphics driver shows the live map
without motion. `localStorage['zahrady.model'] = 'always'` runs the motion there
too.

## Making it again

```sh
/tmp/v/bin/python scripts/picture-map/build.py      # ground and town, from public/model/
/tmp/v/bin/python scripts/picture-map/sprites.py    # the sheets, from design/picture-map/
node scripts/build-picture-stills.mjs               # the still pictures and the share picture
```

Run the last one after any change to the drawings, the inks or the overview, or
the hand-over from the picture to the live map will be visible.
