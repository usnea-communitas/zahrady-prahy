# Product

<!-- impeccable:product-schema 1 -->

> Drafted from what the owner said about the project and from the documentation in the repository. Check it and correct what does not fit.

## Platform

web

## Users

People who want to discover Prague's community gardens and urban nature on their own. Guided walks and workshops were not chosen as a goal; the atlas serves independent exploration. The interface is in English by default, with Czech fully available.

## Product Purpose

An interactive atlas of 13 Prague community gardens: a three-dimensional model of the city and a painted map.

## Positioning

A living model of Prague, with a storybook-style painted map beside it, in which every practical piece of visiting information is backed by a source and a verification date. Missing data is honestly shown as missing, never guessed.

## Operating Context

- Primarily desktop; a phone layout exists (`app/mobile.css`, fixes of 2026-09-23).
- Map, search in every published fact in both languages (each result shows the sentence it was found in), filters that stand on a sourced sentence, categories, shareable `?zahrada=` links (`?garden=` accepted as an alias).
- The soundscape starts only from the note button, never automatically.
- Language: English by default, Czech via the CS/EN switcher in the header; the choice is remembered in the browser (`zahrady.lang`), nothing is sent anywhere.

## Capabilities and Constraints

- Feedback and personal-data collection are switched off at the owner's request. There is no suggestion form and no false "sent" state; the header button "Why 13 gardens?" says the atlas is a selection, not a complete list (decision of 3 December 2026). The atlas does not link to other maps of community gardens.
- No database and no subscription.
- Catalogue: `lib/gardens.ts`. Practical visiting information: `lib/garden-visits.ts`, each fact with a source and a check date, in both languages. `not-found` means "no regular schedule found", not "closed".
- The model (since 2.0.0) uses real geography, open data and the real sun. Two things in it are not to scale and the interface says so: heights are 2.6 times higher and the garden miniatures are enlarged illustrations, composed only of features the atlas already documents. It never shows weather, because it does not know it.
- The live scene is an enhancement: the page is complete as a still picture with working markers, without WebGL, with reduced motion and while the scene loads.
- Garden positions on the painted map (`artPositions`) are editorial placements, not navigation. Links to a real map (Google Maps, Mapy.com) serve for the journey, and the nearest gardens are measured by real coordinates.
- "Open today" repeats only regular hours that a source publishes (`lib/today.ts` mirrors `lib/garden-visits.ts`). A garden without hours is left out, never called closed; public holidays promise nothing. The pins and the list repeat the same for this moment or the hour set on the slider.
- What a visitor keeps stays in the browser: language, chosen map, postcard position, marks (want to visit, visited) and, only on request, an offline copy. Nothing is sent.
- Keyboard navigation, focus return and `aria-live` announcements are implemented and must be preserved.

## Brand Commitments

- The existing visual system is documented in `design/README.md` and `design/structured-*`. The painted Prague, the 13 garden illustrations, the music and the animation are preserved.
- Illustrations are artistic renderings, not documentary photographs, and are labelled as such.
- The footer keeps the transparency the owner asked for.
- "Zahrady Prahy" stays the brand name in both languages, with "Gardens of Prague" alongside it in English.

## Evidence on Hand

- Illustrations and maps in `public/`; provenance and prompts in `docs/visual-generation-prompts.md`; media licence in `LICENSE-ASSETS.md`.
- Verified visiting information (full check 11 November 2026, corrections 21 December 2026): for every garden what makes it special, when to come, access, where, getting there, accessibility and how to join in, or an admitted gap.
- No testimonials, visitor quotes or statistics exist; do not invent them.

## Product Principles

1. Truthfulness over completeness: an admitted missing value is better than a guess.
2. The illustration is an experience, not a navigation layer.
3. Calm: nothing starts by itself, nothing collects data.
