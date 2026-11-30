# Founding Province Audit (2026-11-08)

A review of the four founding provinces (`FOUNDING` in `src/lib/world.js`): Fondant Hills, Windmill Canton,
Pink-Beak Atoll and Lunar Dairy. The audit records evidence and recommendations only. **Nothing here is changed
by the audit**: each recommendation becomes a separately scoped change, with the owner's say-so, done by the
process in `docs/province-lookdev.md`.

Evidence is from the code (world data, map places, landmarks, hole scenery, themes, districts) and the test
suite. Nothing was measured from players' rounds: the surveyor's office hole report (`/surveyor`, admin) is the
place to read how each province's holes play, and should be read before any gameplay item below is taken up.

Priority: **P1** do next, **P2** worth doing, **P3** when passing.

## At a glance

| | Fondant Hills | Windmill Canton | Pink-Beak Atoll | Lunar Dairy |
| --- | --- | --- | --- | --- |
| Theme | `candyland-duchy` | `clockwork-windmills` | `flamingo-lagoon` | `moon-cheese-links` |
| Map place (kit, room) | Medieval village, lawn, reach 26 | Countryside railway, lagoon, 64 | Pirate cove, lagoon, 42 | Space base, lagoon, 64 |
| Landmark | Layer cake on a plinth | Windmill, sails turning | Flamingo float in a pond, with the district's miniature | Toy rocket on a plinth |
| Walkable district | None | None | Yes, silly seaside | None |
| Hole scenery fits the theme | Yes (candy) | Yes (windmills, clocks) | Yes (beach) | Partly (rockets, rocks; no dairy) |
| Championship | The Sugar Tax Audit | The Annual Spin Cycle | The Flamingo Tribunal | The Full Moon Milk Run |

## Fondant Hills

- **Visual identity (P1).** The map place is Polyfork's medieval village, which is not candy: the province
  reads as a stone village with a cake beside it. The candy identity lives only in the landmark and the hole
  scenery. Recommend a candy dressing for the map (procedural, like the Atoll's follies: giant lollipops,
  sprinkle-coloured roofs or verges) inside ground the province already has.
- **Map presence (P2).** Its place has the smallest room of the four (reach 26 against 42 to 64), so it is the
  least visible from the road. Do not change `reach` (it would move nothing in the holes, but it is a size);
  add presence round the landmark instead.
- **Exploration (P2).** No district. A natural candidate for the second one: the candy theme has the clearest
  signatures (cake, lollipops, sprinkles) to share between views.
- **Roads, gameplay, performance (P3).** Nothing found; covered by the continuity and world tests.

## Windmill Canton

- **Visual identity (P2).** Countryside railway is a good fit for a pastoral canton, but the windmill, its
  signature, is also Puttington's Big Loop attraction and the key art's windmill, so it does not say "this
  province" on its own. Recommend a second signature only the Canton has (clockwork: oversized gears, a
  clock face; the hole scenery already has a clock tower and station clock).
- **Exploration (P3).** No district; lower priority than Fondant Hills.
- **Cross-view continuity (P2).** Hole scenery (clock tower, weathervane, pinwheel) has no echo on the map
  beyond the windmill. A miniature round the landmark, as the Atoll has, would tie them.
- **Roads, gameplay, performance (P3).** Nothing found.

## Pink-Beak Atoll

- **Done in this pass**: the silly-seaside look on foot and in miniature on the map (`docs/province-lookdev.md`,
  section 4). Waiting on the owner's review and the visual baseline.
- **Visual identity (P2).** The map place is Polyfork's pirate cove. With the miniature beside it, the
  province now reads as seaside first; the pirate ship and huts remain a slightly different story. Look at the
  map by eye and decide whether that is fine or needs a dressing pass.
- **Copy (P2).** The theme's Gazette headline says "PARLIAMENT PASSES LAW...". Puttlandia is governed by the
  Crown; Parliament is banned only in Decree, but the English headline sits against the canon. Two English
  strings also mention Parliament (`loadQuip9`, `resultSubEagle`). A copy decision for the owner.
- **Exploration (P3).** The district has two residents and four businesses; more water was added visually, not
  by changing the lagoon. Larger water would need the shore path and buildings re-laid: a scoped change.

## Lunar Dairy

- **Visual identity (P1).** "Dairy" appears nowhere on the map or in the holes: the space base kit and the
  rocket say "moon", the colours say "cheese" a little. Recommend a dairy signature (a cheese-wedge moon rock,
  milk churns, a cow-spotted silo), procedural or from catalogued Polyfork objects, on the map and in the
  hole scenery (a hole-scenery change is a hole change in the scatter: check with the owner and the golden
  tests first).
- **Repetition (P2).** The toy rocket landmark is also a Big Loop attraction in Puttington and appears in the
  hole scenery, so it is the province's signature only weakly. As with the Canton, add a second signature.
- **Exploration (P3).** No district.

## Across all four

1. **One district out of four (P1).** The next district should be the province whose look is clearest:
   Fondant Hills. Follow `docs/province-lookdev.md`; the district engine already reads `look`, `follies`,
   `tidePools` and `preview` generically.
2. **Shared signatures with Puttington (P2).** Windmill and rocket appear in Puttington and as founding
   landmarks. Not wrong (Puttington's attractions celebrate the provinces), but each province needs a second
   thing that is only its own.
3. **Map miniatures (P2).** The preview system (`preview` in district data) only runs for provinces with a
   district. A light version for provinces without one (follies only, no buildings) would give each landmark
   a sense of place. That needs a home for the data outside `src/game/districts/`: a design decision.
4. **Gameplay (P3, needs data).** Read the surveyor's hole report per province before any tuning; holes are
   frozen, so findings go to the generator review (`docs/generator-review.md`), not to the provinces.
5. **Performance (P3).** Each map miniature costs about 36 draws before culling; keep the phone budget in
   mind if every landmark gets one, and consider merging static miniatures.