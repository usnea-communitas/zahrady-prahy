# Product

<!-- impeccable:product-schema 1 -->

> Drafted from what the owner said about the project and from the documentation in the repository. Check it and correct what does not fit.

## Platform

web

## Users

People who want to discover Prague's community gardens and urban nature on their own. Guided walks and workshops were not chosen as a goal; the atlas serves independent exploration. The interface is in English by default, with Czech fully available.

## Product Purpose

An interactive atlas of 13 Prague community gardens that helps people choose one and go there: a living painted map of the city and a three-dimensional model.

## Positioning

A living painted map of Prague, with a realistic 3D model one switch away, in which every practical piece of visiting information is backed by a source and a verification date. Missing data is honestly shown as missing, never guessed.

## Operating Context

- Computers, tablets and phones alike. The painted map always comes first; the 3D model is loaded only after the visitor switches to it (owner's decisions of 22 December 2026).
- Map, search in every published fact in both languages (each result shows the sentence it was found in), filters that stand on a sourced sentence, categories, shareable `?zahrada=` links (`?garden=` accepted as an alias).
- The soundscape starts only from the note button, never automatically.
- Language: English by default, Czech via the CS/EN switcher in the header; the choice is remembered in the browser (`zahrady.lang`), nothing is sent anywhere.

## Capabilities and Constraints

- Feedback and personal-data collection are switched off at the owner's request. There is no suggestion form and no false "sent" state; "Why 13 gardens?" in "About the atlas" says the atlas is a selection, not a complete list (decision of 3 December 2026). The atlas does not link to other maps of community gardens.
- No database and no subscription.
- Catalogue: `lib/gardens.ts`. Practical visiting information: `lib/garden-visits.ts`, each fact with a source and a check date, in both languages. `not-found` means "no regular schedule found", not "closed".
- The painted map is an artist's view, not a projection: landmarks are larger, the edges of the city closer and the gardens stand only roughly where they belong. The interface says so under the map and in "About the atlas". It is not for navigation; links to a real map (Google Maps, Mapy.com) serve for the journey, and the nearest gardens are measured by real coordinates.
- The model (since 2.0.0) uses real geography, open data and the real sun. Two things in it are not to scale and the interface says so: heights are 2.6 times higher and the garden miniatures are enlarged illustrations, composed only of features the atlas already documents. It never shows weather, because it does not know it.
- Both live scenes are an enhancement: the page is complete as a still picture with working gardens, without WebGL, with reduced motion and while a scene loads.
- "Open today" repeats only regular hours that a source publishes (`lib/today.ts` mirrors `lib/garden-visits.ts`). A garden without hours is left out, never called closed; public holidays promise nothing. Both maps and the list repeat the same for this moment or the hour set in the light panel.
- What a visitor keeps stays in the browser: language, chosen map, marks (want to visit, visited) and, only on request, an offline copy. Nothing is sent.
- Keyboard navigation, focus return and `aria-live` announcements are implemented and must be preserved.

## Brand Commitments

- The visual system is documented in `design/README.md`: the painting of Prague is the brightest thing on the page and the interface around it takes its colours from it (the river at dusk, lit windows, roofs); Brygada 1918 and Ysabeau Office. The owner asked for the original painted map back, alive and not childish, after the matchbox-label look of 3.0.0. The music is preserved.
- Illustrations are artistic renderings, not documentary photographs, and are labelled as such.
- "Zahrady Prahy" stays the brand name in both languages, with "Gardens of Prague" alongside it in English.

## Evidence on Hand

- The painting, garden illustrations and maps in `public/`; provenance and prompts in `docs/visual-generation-prompts.md`; media licence in `LICENSE-ASSETS.md`.
- Verified visiting information (full check 11 November 2026, corrections 21 December 2026): for every garden what makes it special, when to come, access, where, getting there, accessibility and how to join in, or an admitted gap.
- No testimonials, visitor quotes or statistics exist; do not invent them.

## Product Principles

1. Truthfulness over completeness: an admitted missing value is better than a guess.
2. The maps are an experience, not a navigation layer.
3. Calm: nothing starts by itself, nothing collects data.
