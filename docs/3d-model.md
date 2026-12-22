# The model of Prague

What the 3D view shows, where it comes from, and what in it is not to scale.

## Sources

| In the model                                                            | Source                                                                                                                                                                                                  | Licence                                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Buildings, water, woods, parks, fields, trees, roads, railways, bridges | [Overture Maps](https://overturemaps.org) release 2026-12-16.0, around Prague almost entirely [OpenStreetMap](https://www.openstreetmap.org/copyright), with some buildings from Microsoft ML Buildings | ODbL 1.0, © OpenStreetMap contributors                                                     |
| Terrain                                                                 | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), here EU-DEM                                                                                                                              | Produced using Copernicus data and information funded by the European Union: EU-DEM layers |
| Coordinates of the gardens                                              | `lib/gardens.ts`                                                                                                                                                                                        | this repository                                                                            |
| Position of the sun                                                     | computed in `lib/model/sun.ts`                                                                                                                                                                          | this repository                                                                            |

`public/model/*.zpm`, the four data pictures (`water`, `land`, `roads`,
`built`) and `lib/model/places.generated.ts` are databases derived from
OpenStreetMap and are therefore available under the
[ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The atlas credits
OpenStreetMap on the stage and lists all the sources in "About the map".

## What is real and what is not

- **Real:** the ground plan, the course of the river, where every garden
  stands, the direction and length of shadows, sunrise and sunset.
- **Exaggerated:** heights of the land, 2.6 times, or Prague's valleys would not
  read at this scale.
- **Simplified:** buildings are boxes over their real footprints, with roofs
  guessed from size. The larger ones are drawn, about 81,700
  of the 101,400 above 75 m², split into 96,000 boxes. A building without a height
  in the data takes the middle height of its neighbours. Trees in the woods are
  scattered, not surveyed. The best-known landmarks are modelled by hand.
- **Illustration:** the thirteen garden miniatures. They are drawn about seven
  times larger than life and composed only of features the atlas documents
  (`lib/gardens.ts`, `lib/garden-visits.ts`). They are not plans of the gardens.
  The legend says so all the time.
- **Not shown:** weather, traffic and anything else the atlas does not know.
  A season means its colours and its sun, not a forecast of snow.

## How it draws

The scene is written for this atlas on three.js: one draw call for each kind of
thing (instanced buildings and trees), a shadow map that follows the camera, a
ground shader that reads the four data pictures, and water that mirrors the
sky. When only the river moves the
scene is drawn at most thirty times a second, and after a minute without input it
rests; the resolution adapts to the machine,
and very slow machines get cuts instead of flights.

What is smaller than about a dot on the screen is not drawn. Buildings are
sorted by size in each square of the city, so leaving out the small ones means
drawing a shorter list (`sparing` in `scene.ts`); woods thin out with distance
and the trees that stay grow a little. The shadow map has a limit of its own,
which does not change with zoom. The data are put on the graphics card in
short steps, so that the page answers meanwhile. The resolution changes only
while something moves.

## Names

`lib/model/labels.ts` lists the districts, waters, parks and landmarks with the
distance from which each may appear. `lib/model/declutter.ts` then lets the
more important name win wherever two meet, and pins and panels always win over
names. The same list is what a search finds and the camera flies to.

## A postcard

`components/model/postcard.ts` draws the current view, its name, light and the
credit of OpenStreetMap on a canvas in the browser and hands it to the system's
sharing or to downloads.

## The still pictures

`public/model/overview-wide.webp` and `-tall.webp` are photographs of the scene
at its home camera, taken by `scripts/build-model-stills.mjs` after a build.
They are what the static page shows. `public/model/gardens/` holds the same pair
for every garden, seen from its own camera, for its own page; they are not part
of the offline copy, which shows the whole city instead. Take them again after changing the look of
the scene, or the hand-over from picture to scene will be visible.

## Making the data again

See [`scripts/prague-model/README.md`](../scripts/prague-model/README.md).
