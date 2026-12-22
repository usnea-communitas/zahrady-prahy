# The look of the atlas

Since 3.0.0 the atlas is a printed thing: a Czech matchbox label from the middle
of the last century, enlarged to a map of Prague. A few flat inks, one display
face, drawings cut from paper. Everything below lives in `app/styles/base.css`
and `components/picture/shaders.ts`; the drawings and their prompts are in
[`picture-map/`](picture-map/README.md).

## Inks

| Name                  | Hex                                        | For                                                    |
| --------------------- | ------------------------------------------ | ------------------------------------------------------ |
| Ultramarine           | `#1e2a78`                                  | all text, outlines, windows; there is no black         |
| Soft ultramarine      | `#465091`                                  | second-rank text                                       |
| Beetroot              | `#c92660`                                  | the mark, focus, what is chosen                        |
| Squash                | `#ffc531`                                  | the action worth taking, "want to visit"               |
| Leaf, pea             | `#17733d`, `#8cc63f`                       | open now; grass                                        |
| Sky, rose, peach, ice | `#8fd0f2`, `#f9a9c2`, `#ffab85`, `#cfe0ff` | with squash, the covers of the gardens (`lib/look.ts`) |
| White, mist, line     | `#fff`, `#edf3ff`, `#cbd6f3`               | paper, quiet ground, rules                             |

## Type

Eczar (bold) for names and headings, because it has the ink traps and the strong
Czech accents of a printed label. Atkinson Hyperlegible Next for everything to be
read, from 15 pixels up. Both are under the SIL Open Font License, stored in
`public/fonts/` and cut to the letters the atlas uses.

## Rules

1. The map is the loudest thing on the page; the rest is paper and ink.
2. A garden is a matchbox label: its drawing on its own ink, its name, and what
   matters today. The label in the list, the head of its page and the printed
   sheet are the same thing at three sizes.
3. No shadows, gradients or blur. What lies above something else has a
   two-pixel ink outline.
4. No capitals for labels, no small headings above headings, no arrows on
   buttons. A button says what it does.
5. Motion belongs to the map. The town grows once when a visit begins; after that
   only the river, trees, boats and birds move, and one button stops them.
   Reduced motion is honoured.
6. Colour never speaks alone: "open now" is written, not only green.
7. Text on ink meets WCAG AA (the axe tests check it).

## Layout

On a computer, and on a phone or tablet held sideways, the garden column stands
on the left and the map fills the rest. On anything held upright the map comes
first and the column slides over it.
