# The painted map

The first thing the atlas shows: a painting of Prague from the air that is alive. The
3D model is the second view ([`3d-model.md`](3d-model.md)).

## What is real and what is not

- **An artist's view, not a projection.** The course of the Vltava was painted after
  OpenStreetMap data (© OpenStreetMap contributors). Landmarks are larger than life
  and the outskirts are brought closer.
- **The gardens stand approximately.** Each was placed by hand on its side of the river
  and among the right neighbours (`lib/picture/places.ts`). On small maps some step
  aside a little so that a finger can reach them (`NUDGES` in `lib/picture/camera.ts`).
- **Seven landmarks have names** and can be found by the search. Districts and parks the
  painting does not show are found on the 3D model only.
- **Invented:** boats, birds and smoke from chimneys.
- **Not shown:** weather. A season means its colours.

The words under the map say that places are approximate, "About the atlas" explains it,
and every garden links to a real map.

## How it moves

`components/picture/scene.ts` draws with WebGL 2 and no library. One pass repaints the
picture for every point of the stage (`shaders.ts`). `guide.webp` says where there is
water, where leaves and where windows and lamps shine; `course.webp` says which way the
river runs. The water and the clouds are carried by two copies of the paint that take
turns, trees lean in gusts, shadows of clouds cross the land. In the evening the light
fades by the real position of the sun and homes light up one after another. Seasons
recolour leaves, grass and roofs. A second pass draws what travels: boats that pass
under the bridges, birds and smoke.

`engine.ts` moves the camera, the gardens' buttons and the names of places outside React.
The map rests when the page is hidden and after a while without input. A paused map
draws only when it is touched.

## Without the live drawing

The static page carries the painting itself (`public/picture/prague.avif` and `.webp`),
with the gardens' buttons placed by CSS from the same camera. The live map takes over in
the same place. Without WebGL the painting stays and still pans and zooms. A browser that
has only a software graphics driver shows the live map without motion;
`localStorage['zahrady.model'] = 'always'` runs the motion there too. Sharp screens and
close views load the painting twice as large.

## Making it again

The originals are in `design/painted-map/`, their origin in
[`visual-generation-prompts.md`](visual-generation-prompts.md).

```sh
/tmp/v/bin/python scripts/painted-map/sky.py       # the sky above the painting
/tmp/v/bin/python scripts/painted-map/prepare.py   # everything in public/picture/, small garden pictures
node scripts/painted-map/share.mjs                 # the picture for shared links
```

`scripts/painted-map/cuts.json` holds the square cut from each garden's illustration for
its round picture on the map.
