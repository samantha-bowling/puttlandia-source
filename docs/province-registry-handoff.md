# Province registry: what the holes need (handoff, 2026-11-07)

For the session building province systems on main (districts, look development, the RPG hooks). Written from the
hole side: the course-pieces work on the `courses` branch (docs/course-pieces.md) and the themed-challenges
proposal (docs/themed-challenges.md). This is a recommendation, not a spec to follow line by line. The province
session owns the registry's design.

## What was built (main, 2026-11-08)

Step 1 of the sequencing below is done. The hole side builds against this, not against the recommendation.

- **`src/lib/provinces.js`**: `provinceProfile(id, options)` and `allProvinceProfiles(options)`, pure, joining the
  sources in place; nothing moved. `options` are `allProvinces`' (`now`). No visible change to the game.
- **`src/lib/province-courses.js`**: `COURSES` (empty) and `emptyCourse()`. Every province's course is
  `{ version: 1, signature: null, leanings: {}, ground: null, rail: null, dressing: [], setPieces: [] }`.
- **`src/lib/province-looks.js`**: identity words and signature rows as data. Only Pink-Beak Atoll has them (the
  one province with a look record); the rows are its lookdev table.
- **`tests/provinces.test.js`** and **`tests/fixtures/province-courses.json`**: every province has one complete
  profile in the world's order, no ids missing or twice; the profile reads its sources rather than copying
  them; every signature row has a district or map piece; every course is plain JSON and empty today; a filled
  course must match its pin in the fixture at its version; course models must be catalogued, have a stand-in,
  and be none of the district's or the map's; the generator, `world.js` and `holes.js` never import the registry.

The profile as built:

```
{
  identity   { id, kind: "founding" | "frontier" | "season" | "monthly", name, shortName, icon, kitTheme, words | null }
  palette    { turf, wall, floor, accent, flag | null, ground }
  place      { terrain, kit, setting, reach, landmark }               (from world.js, unchanged)
  district   the district's data                                      (src/game/district-layout.js, never null)
  signatures [{ key, district?, map?, hole? }]                       ([] until a province's look pass)
  scenery    THEME_SCENERY[theme id] or []                            (unchanged)
  course     a copy of the province's course block (see above)
  words      { championship, ball | null }
  story      { places: ["landmark", ...feature ids, ...building ids] }
}
```

Where it differs from the recommendation:

1. **Order.** `allProvinceProfiles` keeps the world's own order (founding, the season's fair, the frontier, then
   monthly arrivals in release order), not founding, frontier, fairs. Only that date's fair is listed, as in
   `allProvinces`; pass `now` for another season.
2. **Course key.** A fair's course is filed under its theme id (`harvest-fair`), not its yearly id, so one entry
   covers every year's fair (`courseKey` in `src/lib/provinces.js`). Every other province: its id.
3. **Course fields.** `ground` and `rail` start `null` rather than a value; `leanings` starts `{}`.
4. **Versioning.** Rule 3 is enforced by a pin: a filled course must equal its entry in
   `tests/fixtures/province-courses.json` at the same `version`. A change means bumping `version` and re-pinning.
5. **Signature beats.** Main has no beats yet, so "every `course.signature.beat` exists as a beat" is not
   tested here; the hole side adds that check with the beats. No signature has been filled in.
6. **`district`** is never null: every province has a hand-made or generated district now.
7. **`palette.flag`** is null where the province's theme has no flag colour (frontier, fairs, monthly); nothing
   was invented for it.
8. **`words`** carries the championship name and, for a monthly arrival, its dealt ball name. Gazette lines are
   not in the profile: there are none per province yet.
9. **`kitTheme`** is the one the district generator reads (`districtTheme`): a monthly arrival's dealt theme,
   otherwise the one its name or terrain suggests.
10. **Asset check.** Course models are checked against the recorded catalogue
    (`tests/fixtures/district-catalogue.json`); the live build check (`src/lib/asset-check.js`) runs in the
    surveyor's office, as for district models.

## Why

A province's look is spread across several places today: the themes (`src/lib/game-data/calendar.js` on main),
the map's specs, places and landmarks (`src/lib/world.js`), the hole scenery (`THEME_SCENERY` in
`src/game/asset-manifest.js`), the district data (`src/game/districts/<id>.js`), the kit (`src/lib/province-kit.js`)
and, as prose, the signature tables in `docs/province-lookdev.md`. The hole generator is given only `theme`, and
passes it through without using it. Shaped holes now need more: a signature challenge, set pieces, and dressing
that match the province's look. The lookdev handbook already says the district, the map and the holes must "read
as one place"; one registry makes that checkable instead of a matter of care.

## Recommendation

A pure module (no three.js), say `src/lib/provinces.js`, on the pattern of `src/people/registry.js`: it **joins
existing sources rather than replacing them**, so nothing moves in the first step. It exposes:

```
provinceProfile(id) -> {
  identity   id, kind (founding | frontier | season | monthly), name, shortName, icon, kitTheme,
             words: three or four words of identity (lookdev step 1: "silly seaside, pink, wet")
  palette    turf, wall, floor, accent, flag, ground (one set, used by the map, the district and the holes)
  place      terrain, kit, setting, reach, landmark                    (from world.js, unchanged)
  district   the district's data, or null                             (from src/game/districts/)
  signatures [{ key, district?, map?, hole? }]   the lookdev pairs, as data rather than only prose
  scenery    the hole scenery bands                                   (from THEME_SCENERY, unchanged)
  course     what the hole generator uses: see the contract below
  words      championship names, ball, Gazette lines
  story      whatever the RPG needs (delegates, Legation, travel papers): the province session's call
}
allProvinceProfiles() -> every province, founding, frontier, fairs, then monthly in release order
```

Monthly provinces build their profile from their kit theme and the approved line, so they fit the same mould.

## The contract the holes need: `course`

The generator stays pure and never imports the registry. It is handed the `course` part as plain data:
`generateHole(seed, { province: profile.course, theme })`. So `course` must be plain JSON, and **everything in
it can change holes**; nothing else in the profile may.

```
course: {
  version:    1,                  // bump whenever anything below changes: pre-made hole files rebuild on it
  signature:  { beat: "milk-geyser", mechanism: "launcher" } | null,
  leanings:   { "beat:causeway": 1.5, "beat:millgate": 0.5 },   // weights on the shared beats; 1 if absent
  ground:     "sand" | "soil" | "snow" | "regolith" | ...,       // the off-course ground inside a route
  rail:       "board" | "rope" | "stone" | "candy" | ...,        // how the course edges are drawn
  dressing:   [{ asset, band: "rail" | "route" | "offcourse", every?, standIn }],  // lamps, bunting, fences
  setPieces:  [{ asset, size: "small" | "medium" | "large", height, standIn }],   // the big landmark in a route
}
```

- Fill `signature` from docs/themed-challenges.md (a starting proposal per province; the province session and Sam
  may change them). Add each one to the province's signature table as its **hole piece**, so it is part of the
  province's identity, not just the holes'.
- `leanings` lets a province prefer shared beats that suit it (the Atoll toward water, Windmill Canton toward
  mill gates) without new code.
- `dressing` and `setPieces` name Polyfork models through the existing pipeline (`src/game/polyfork.js`), each
  with a primitive stand-in, as the continuity proposal requires.

## Rules that keep the three views in step

These come from `docs/province-lookdev.md` and the hole side. The registry's tests can enforce them:

1. **Models.** The hole's set pieces and dressing are its own Polyfork models: none of the district's and none of
   the map's (the lookdev rule, extended to set pieces). Anything all three share, such as a mascot, is drawn
   from primitives in a shared builder, as the Atoll's follies are.
2. **One palette.** A hole's colours are its province's palette, the same values the map and the district use.
3. **Only `course` changes holes.** A look pass that changes palette, scenery, district or words must leave the
   golden holes untouched (the lookdev rule); a change to `course` must bump `course.version`, which rebuilds the
   pre-made hole files and is a deliberate, reviewed change.
4. **Complete.** Every province has a complete profile; every asset named is in the catalogue and passes
   `src/lib/asset-check.js`; every `course.signature.beat` exists as a beat; every signature row has at least a
   map or district piece besides its hole piece.
5. **Append only.** Province ids never change or move, as now.

## What the hole side does with it

- The composer deals `course.signature` in that province's tier 2 and 3 holes and its championship, weights
  shared beats by `course.leanings`, and sizes the set piece to the route's off-course plot.
- The engine draws `course.ground`, `rail`, `dressing` and `setPieces` with the province's `palette`.
- The pre-made hole files (docs/themed-challenges.md) are built per province from `course`, and rebuilt when
  `course.version` changes.

Until the registry exists, the hole side keeps passing `theme` as today and builds signatures against a stub
`course` object with this shape, so the two can meet without either waiting.

## Sequencing

1. Province session: the registry joining today's sources, no visible change, with the completeness tests. The
   `course` block can start empty (`signature: null`, no leanings) for every province. **Done, 2026-11-08: see
   "What was built".**
2. Hole side: rebase `courses` onto main (main has not touched the generator, physics or robot; its split of the
   hole engine into `src/game/hole/` is where shaped-hole drawing will go), then consume `course`.
3. Together: fill each province's `course` as its look pass happens, in the lookdev record, with Sam's review.