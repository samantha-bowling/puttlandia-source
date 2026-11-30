# Province residents

Who lives in a province, and what the story needs of them. Designed from the RPG side's recommendation
(2026-11-08); stages 1 to 3 are built.

## The model

- **Authored anchors plus generated locals.** Anchors are hand-written (`src/people/cast.js`): the founding
  provinces' people and anyone a volume names. Generated locals fill every generated district.
- **The cast never rotates.** The same people stand in the same places for everyone, from release. Variety comes
  from what they say (context, season, weather), and story progress changes only the player's copy, through the
  lens. A seasonal visitor would be a new anchor appended with a date, never a swap.
- **One registry.** Everyone resolves as `local:<district>:<resident>` through `districtPeople`
  (`src/people/registry.js`), built through `residentParams` (pool params first, so always adult), and speaks
  through `speak` with the voice rules.

## What is built

| Stage | Where |
| --- | --- |
| 1. Registry discovery | `allLocals()` reads hand-made and generated districts; `personByKey` finds generated locals |
| 2. Roles and the contract | `role`/`building` on the Atoll's two residents; `src/lib/story-roles.js`; `tests/story-roles.test.js` |
| 3. The generated cast | `src/game/district-cast.js`, joined to the frozen plan by `districtFor`; lines in `src/people/local-lines.js`; `tests/district-cast.test.js` |

### The story-roles contract (`src/lib/story-roles.js`)

- Roles: `keeper` (one per business, `building` set), `greeter`, `custodian`, `local`; `delegate` lives at the
  Legation, never in a district.
- Baseline: a keeper per business, one greeter, one custodian, at least two locals.
- `PENDING_ANCHORS`: Pink-Beak Atoll, Fondant Hills, Windmill Canton and Lunar Dairy, whose people are Volume One's
  anchors, to be designed with the RPG side. They are checked for what they have (valid roles, linked keepers),
  not the baseline. TEMPORARY: the test fails if a listed district meets the baseline, so the list only shrinks.
- `STORY_CASTING`: what a story needs, `{ id, province, role }` or `{ id, province, anchor }`. Append only; empty
  until a volume names its people. `castFor(district, need)` resolves one; the test checks every need is met.
- `provinceProfile(id).story.roles` carries each district's roles beside `story.spots`.

### Temperament (`src/people/web.js`, `docs/social-web.md` 3.3a)

- A temperament written in `src/people/cast.js` is kept; anyone else is dealt one from `web|temperament|<key>`, by role
  (`ROLE_TEMPERAMENTS`). Nothing about a resident's stand, name or body moves: its seeds are its own.
- Every generated district has a working mix among its locals (owner, 2026-11-08). If the deal misses it, the last
  local is dealt again, and the one before them only if nobody else could supply either half. An authored district
  needs the mix anywhere in its cast, or fails `tests/web.test.js`.
- A temperament override for a generated province goes in `CAST.temperamentOverrides`, before release.

### The generated cast (`src/game/district-cast.js`)

- **Stands, not free placement.** The plan has fixed stands: the kiosk's keeper out front of its door, the
  greeter on the green, the custodian three metres west of the landmark's ground (however big it is), two
  locals, and one extra local. Required stands always exist; an extra is dropped if it cannot be stood on,
  always the same ones for the same plan. Tests check every stand is standable and walkable to from every gate,
  and that the existing gate-to-door walks still pass with people standing.
- **Dealt, then frozen.** Seeded picks (`locals|<province>|<stand>`, never the Chronicle's seeds) over the
  Chronicle's dated, append-only lists, as of the province's cast date: a monthly arrival's release month, or
  `CAST_EPOCH` (2026-11-01) for provinces in code. Lines are dated per role in the same way. A test grows every
  list after the cast date and checks nobody changes; `tests/fixtures/generated-casts.json` pins every cast.
- **Bodies** come from the Chronicle's everyday adult-capable pool bodies (recorded in
  `tests/fixtures/district-catalogue.json`); the pool's own knobs always win, and age is always adult.
- **Words** are clean template lines (never cheeky), English only, checked by the voice rules.

## Still to come

4. The founding anchors: hand-written people for the four founding districts, with the RPG side; each leaves
   `PENDING_ANCHORS` when it meets the baseline.
5. Monthly provinces: the surveyor's office shows the dealt cast at approval, the hero touch adds one line each.

## Rules that keep it stable

- Never rename, remove or reorder a stand, a resident id or a person key; add stands only at the end, as extras, each
  with `addedOn: "YYYY-MM-DD"` so released districts' temperaments stay as dealt.
- Never edit or reorder a dated list's existing era; append new eras dated after today.
- A body retired from the pool is never dealt to a new cast, but a released resident keeps theirs.
- The Flamingo Tribunal's judges are people, not flamingos: creatures have no dialogue.