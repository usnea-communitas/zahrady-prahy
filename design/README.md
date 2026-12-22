# The look of the atlas

The atlas is built around one painting: Prague from the air in ink and watercolour,
warm, dense and a little nostalgic. The page around it is the Vltava at dusk, deep
and quiet, so that the painting is the brightest thing in sight. Everything below
lives in `app/styles/base.css`; how the painting moves is in
[`docs/painted-map.md`](../docs/painted-map.md).

## Colours, all taken from the painting

| Name            | Hex                                | For                                                   |
| --------------- | ---------------------------------- | ----------------------------------------------------- |
| Deep water      | `#0c2831`                          | the page, controls on the map, name plates            |
| River, shallows | `#133a46`, `#1d4f5d`               | what is open today, fields, quiet buttons             |
| Evening sky     | `#f5ead6`, `#bccac5` (second rank) | words, the chosen view, rims of the garden medallions |
| Lit window      | `#eab65a`                          | open now or freely open, the action worth taking      |
| Roof tile       | `#b84a28`, `#f0916b` on dark       | the garden that is chosen                             |
| Leaf            | `#a9bf78`                          | small signs of what a garden offers                   |

## Type

Brygada 1918 for names and headings, a book face with soft, slightly uneven strokes
that sits well beside ink. Ysabeau Office for everything to be read, a humanist sans
with clear figures and Czech accents, 19 pixels in running text. Both are under the
SIL Open Font License, stored in `public/fonts/` and cut to the letters the atlas uses.

## Rules

1. The painting is the loudest thing on the page. Nothing beside it competes: no
   patterns, gradients or decoration in the column.
2. A garden is its illustration: round on the map with a plate for its name, wide in
   the list and at the head of its page.
3. Gold means light in a window: open, or worth pressing. Red means chosen. Neither
   is used for anything else, and neither speaks alone; "freely open" is written.
4. Alive, not childish. The paint itself moves, slowly: water, leaves, clouds, smoke, a few
   boats and birds. Nothing bounces, grows or smiles. One button stops it and reduced
   motion is honoured.
5. No capitals for labels, no small headings above headings, no arrows on buttons.
   A button says what it does.
6. Text meets WCAG AA (the axe tests check it).

## The sign

The Vltava as a stem with three leaves (`public/favicon.svg`, `components/brand.tsx`).
`node scripts/build-icons.mjs` makes the other sizes.

## Layout

On a computer, and on a phone or tablet held sideways, the garden column stands on
the left and the map fills the rest. On anything held upright the map comes first and
the column slides over it; the controls stand in its sky.
