# The drawings of the picture map

The originals behind `public/picture/` and `public/gardens/<id>*.webp`: thirteen
gardens, `town` (houses and trees), `marks` (landmarks of Prague) and `movers`
(boats, a tram, a balloon, birds and a few more buildings). All are 2048 × 2048
pixels with a transparent background, kept as WebP. `scripts/picture-map/sprites.py`
cuts, trims and packs them.

They were made on 22 December 2026 with the image model `gpt-image-2.6-sunburst`
in ElevenLabs, quality "high", from the prompts below. The drawing of Troja came
first; it was the style reference of the other twelve gardens, and `town` was the
reference of `movers`. The inks of the finished map are set again in
`components/picture/shaders.ts`, which also draws the seasons and the night.

A garden may show only what the atlas documents about it (`lib/gardens.ts`,
`lib/garden-visits.ts`). The people and the arrangement are invented, and the
page calls the drawings illustrations. The licence is in
[`LICENSE-ASSETS.md`](../../LICENSE-ASSETS.md).

## Troja (`troja.webp`), the first drawing

```text
A small community garden as a single cut-out vignette for a picture map, isolated on a fully transparent background. Content: a big white tipi with a simple red and blue painted band, a wooden book-exchange box on a post, a wooden public composter, two raised beds full of large cabbages, chard and beans, one leafy tree behind, a neighbour with a watering can and a child. Everything stands on one irregular rounded patch of pea-green grass seen from above at an angle. Compact silhouette, readable at 100 pixels: few, big, playful shapes with exaggerated vegetables. Style: bold flat screen print, like a mid-century Czechoslovak matchbox label and children's picture book. Solid flat cut-paper shapes with crisp slightly hand-cut edges, no outlines, no gradients, one darker flat tone on the side away from the light, light from the upper left, a faint dry ink grain. Limited inks only: ultramarine #1E2A78, leaf green #1F8A4C, pea green #8CC63F, beetroot pink #D6336C, tomato red #F0533A, squash yellow #FFC531, sky blue #7CC4EC, white. High three-quarter view from about 35 degrees above, orthographic, no horizon, no sky, no cast shadow outside the patch, no text.
```

## The other twelve gardens

Each prompt is this frame with the garden's own sentence in the middle, and the
drawing of Troja attached:

```text
Another vignette for the same picture map, in exactly the same illustration style, inks, viewing angle, light and scale as the attached picture, but a different garden with different people and layout. <GARDEN> Everything stands on one irregular rounded patch of pea-green grass. Compact silhouette, few big playful shapes, readable at 100 pixels. Fully transparent background, no sky, no cast shadow outside the patch, no text or letters.
```

- `metrofarm`: An urban farm garden on a river island: a white goat, two brown hens by a small wooden henhouse, a wooden compost bay, two beds with rows of lettuces and leeks, a grey-haired farmer in a straw hat carrying a wooden box full of vegetables.
- `prales`: A step-free garden of an eco-centre: a big arched polytunnel with sky-blue and white translucent stripes and an open door showing tomato plants, one high raised bed on table legs with carrots and lettuces, a woman with short dark hair in a wheelchair gardening at the high bed, a blue rainwater barrel, a flat smooth pale path, one dark spruce behind.
- `kotlaska`: An old orchard garden: two big gnarled fruit trees, one full of large red apples and one with yellow pears, a ladder leaning on the apple tree, a string of colourful bunting flags between the trees, a small raised bed with beetroot, a basket of apples, two children playing under the tree.
- `mecislavka`: A courtyard garden behind city houses: the back wall of a pink tenement house with blue windows stands behind, in front a round fire pit with a small orange fire and a grill next to it, a simple wooden swing, two raised beds with kale and tomatoes, a wooden composter, a bearded man sitting on a log with a small brown dog.
- `vidimova`: A garden in the middle of a housing estate: a white panel block of flats with coloured balcony stripes stands behind, in front many small raised beds packed close together with sunflowers, cabbages and radishes, a long table where three neighbours of different ages and skin tones share a meal.
- `prokopka`: A garden on school grounds: a small yellow school building with a red roof and big blue windows stands behind, in front a workbench with flowerpots and seedlings where a teacher with glasses shows a seedling to two children, a bed with giant carrots half out of the soil and a bed with peas on sticks.
- `velky-haj`: A large garden at the edge of a forest: a brown horse behind a simple wooden fence, three beehives painted yellow, pink and blue with a few big bees, a wooden pergola with climbing leaves, one bed with herbs, tall dark spruces behind, a beekeeper in a white suit and veil hat.
- `liboza`: A garden as an outdoor living room: a wooden octagonal gazebo with a pointed red roof and lanterns, a person playing an accordion inside it, round berry bushes with big red currants and blueberries in front, one raised bed with pumpkins leaves and strawberries, a small wooden composter.
- `prazelenina`: A growers' club garden: an old rounded caravan wagon on wheels (Czech maringotka) painted pink and white with an open serving window, a string of light bulbs above it, two raised beds with courgettes and big orange-yellow pumpkins on sprawling vines, garden tools leaning on the wagon, a small table with two people drinking coffee, one with a beard and one with curly hair.
- `na-plani`: A garden in a hillside park: a steep green hill with a winding white path climbing to a bench at the top under a tree, an older couple sitting on the bench looking out, at the foot of the hill two terraced beds with flowers and cabbages and a small shelter with a shed roof.
- `zizkovska-zahradka`: A permaculture garden: a pumpkin patch with three huge yellow-orange pumpkins and large leaves, a bed of strawberries with big red berries, a plum tree with purple-blue plums, a round heap of compost with a garden fork stuck in it, a young woman with red hair kneeling and mulching with fallen leaves.
- `na-polske`: A natural garden with a yurt: a big round white felt yurt with a sky-blue door and a zigzag band under its low conical roof, a round fire pit with stones, wild flowers and tall grasses, one raised bed with chard and marigolds, a birch tree, two children in rain boots balancing on a log.

## Houses and trees (`town.webp`)

```text
A sprite sheet for a picture map: a strict 4 by 4 grid of 16 separate small objects, each centred in its own cell with generous empty space around it, nothing touching or crossing cells, fully transparent background, no grid lines, no text. Row 1, old town houses: a narrow Prague townhouse with a steep red tiled roof and white facade; a yellow townhouse with a stepped baroque gable; a pink corner tenement with a red roof and a small dormer; a block of three joined townhouses in white, sky blue and yellow with red roofs. Row 2: a white functionalist flat-roof villa; a small family house with a red hip roof; a long panel housing-estate block of eight floors with coloured balcony stripes; a tall panel tower block. Row 3, trees: a round leafy deciduous tree; a tall poplar; a dark spruce; a wide old linden. Row 4: a small apple tree with red apples; a willow; a cluster of three round trees; a cluster of three spruces. Style: bold flat screen print, like a mid-century Czechoslovak matchbox label and children's picture book. Solid flat cut-paper shapes with crisp slightly hand-cut edges, no outlines, no gradients, one darker flat tone on the right side away from the light, light from the upper left, a faint dry ink grain, simple dark-blue windows. Limited inks only: ultramarine #1E2A78, leaf green #1F8A4C, pea green #8CC63F, beetroot pink #D6336C, tomato red #F0533A, squash yellow #FFC531, sky blue #7CC4EC, white. Every object seen from the same high three-quarter view, about 35 degrees above, orthographic, front facing slightly left. No ground, no cast shadows.
```

## Landmarks (`marks.webp`)

```text
A sprite sheet of Prague landmarks for a picture map: a strict 3 by 3 grid of 9 separate buildings, each centred in its own cell with generous empty space around it, nothing touching or crossing cells, fully transparent background, no grid lines, no text. Row 1: Prague Castle with the long palace wing and the Gothic St Vitus Cathedral with its tall green-capped south tower and twin west spires; the Church of Our Lady before Týn with its two dark Gothic towers with many small pinnacles; the Petřín lookout tower, a slim steel lattice tower. Row 2: the Žižkov television tower, three slender silver tubes with stacked box cabins; the Basilica of St Peter and Paul at Vyšehrad with two pointed openwork spires on a rock wall; the National Theatre with its curved ultramarine roof with golden crown. Row 3: the Old Town Bridge Tower of Charles Bridge; the National Museum with its central dome and long neo-renaissance facade; the Dancing House, a curved glass tower leaning on a white concrete tower. Buildings simplified into few big playful shapes but clearly recognisable. Style: bold flat screen print, like a mid-century Czechoslovak matchbox label and children's picture book. Solid flat cut-paper shapes with crisp slightly hand-cut edges, no outlines, no gradients, one darker flat tone on the right side away from the light, light from the upper left, a faint dry ink grain. Limited inks only: ultramarine #1E2A78, leaf green #1F8A4C, pea green #8CC63F, beetroot pink #D6336C, tomato red #F0533A, squash yellow #FFC531, sky blue #7CC4EC, white. Every building seen from the same high three-quarter view, about 35 degrees above, orthographic. No ground, no cast shadows.
```

## What moves (`movers.webp`)

With `town.webp` attached. The metronome was drawn but is not used.

```text
A second sprite sheet for the same picture map, in exactly the same illustration style, inks, viewing angle and light as the attached sheet: a strict 4 by 4 grid of 16 separate small objects, each centred in its own cell with generous empty space around it, nothing touching or crossing cells, fully transparent background, no grid lines, no text or letters. Row 1, on the river, all seen from the side and heading left: a white paddle steamer with a red-and-white funnel; a yellow rowing boat with a person rowing; a pedal boat shaped like a big white swan with two people; a white swan. Row 2: a red and cream Prague tram seen from the side heading left; a red and yellow striped hot-air balloon with a basket; a white bird flying left with wings up; the same white bird flying left with wings down. Row 3: a factory hall with a saw-tooth blue roof and a red brick chimney; a star-shaped renaissance summer house with a tall pointed roof; a red and white baroque chateau with a grand double staircase; a tall red metronome sculpture on a stone plinth. Row 4: a pink butterfly; a round striped bee flying left; a railway station with an arched glass hall and two small towers; a red and white triangular pennant flag on a dark blue pole, waving to the right.
```
