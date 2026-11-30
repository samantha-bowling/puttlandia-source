# District touches: making a district worth the walk

Owner, 2026-11-28. The review (planning doc district-worth-review-2026-11-28) found that, with Ministry Permits off, a district has a walk, photo mode, taps on locals and one business that opens to a name, a line and Close. The owner approved every item. This doc records what each one is and where it lives.

## What a district gets

| # | Touch | Where it lives | Status |
| --- | --- | --- | --- |
| 1 | **The province counter.** The district's main business (`counter`) works like Puttington's Clubhouse. It shows the province's scorecard (its six holes and the championship), a gold key to the next hole without its stars (`/world?drive=<poi>`), and All holes (`/world?from=<province>`). | `counter` in `src/lib/district-touches.js`; the dialog in `src/components/game/district/ProvinceCounter.jsx` (opened by `DistrictBusiness.jsx`) | Shipped (PR #404) |
| 2 | **Its own name.** The counter's name and line, in place of the shared "The Kiosk". The building keeps its id `kiosk`, so story places and quests are unchanged. The founding four keep their businesses' own names. | `label`, `sub` in `src/lib/district-touches.js`; `businessWords` | Shipped (PR #404) |
| 3 | **Door signs and plaques.** Every named building that isn't a business shows a sign when you walk to its door. The landmark shows its plaque when tapped. Both are print: no dialog and no voice. | `doors`, `plaque`; `doorSign`, `plaqueOf`; the engine's `door` and `landmark` events; `PrintCard.jsx` | Shipped (PR #404) |
| 4 | **The province's own lines.** Hand-written lines for each province's dealt locals, given on the day like the social web's lines, so the dealt cast never changes. Each province has one cheeky line, given to one local (owner, 2026-11-28: "occasional cheeky"). | `src/people/province-lines.js`, hooked into `districtPeople` (`src/people/registry.js`) | Shipped (PR #404), dated `2026-11-28` |
| 5 | **The chalkboard.** A line of the day on the counter: the first line whose tag holds today, otherwise the untagged one. | `chalk`; `chalkOn`; on the counter | Shipped (PR #404) |
| 6 | **The fairs in the story.** Not needed: each fair already declares its places in its own data (`spots`, read by `spotsFor`). The review's finding was wrong. | `src/game/districts/<fair>.js` | Nothing to do |
| 7 | **The best-view marker.** A sign at the landmark's best angle. A tap walks you there and opens photo mode, framed. | The `view` sign in `src/routes/district.$districtId.jsx`, the engine's `walkToLandmark("view")` and `frameSpot("landmark", "photo", { whole: true })`, `PhotoMode.jsx` | Shipped (PR #404); framed for the landmark's height (owner, 2026-11-28) |
| 8 | **Provinces walked.** A section on the passport listing every province the player can walk, each with a tick once walked (owner, 2026-11-28). The tick comes from this device's establishing-shot record (`hasSeen("establish", id)`). A line, not a stamp, so nothing is added to the save. | `provincesWalked` in `src/lib/provinces-walked.js`; the passport's stamps page (`Stamps.jsx`) | Shipped (PR #404) |

## Rules

- **Copy.** Approved by the owner on 2026-11-28 (the copy sheet "Puttlandia districts: new copy for markup"), and the shared defaults (`touch_default_*`) the same day. Signs, plaques, names and chalkboards are English lines in `src/lib/strings.js` under `touch_<district>_*`. Province lines are in `src/people/province-lines.js`, beside the dealt template lines.
- **Ids.** No district id, building id or resident id changes. A fair's touches are filed under its season (`harvest-fair`), so every year's fair has them.
- **Province lines are dated and append-only.** They are a batch with a `since` day. Never edit a batch once its day has come; add a new one.
- **Tests.** `tests/district-touches.test.js` checks that every walkable district has touches, that every name points at something real, and that no named building is a dead end. `tests/province-lines.test.js` checks the day gating, each role's share, the single cheeky line and the voice rules.

## As provinces arrive (owner, 2026-11-28: "make sure this expands")

- **Touches.** A district with no touches of its own uses the defaults (`touchesOf`). Its first business becomes the counter, under its own name, with the shared chalkboard and the shared plaque. So a monthly arrival or an approved province has a counter, a board and a plaque the day it arrives. Its own words are added to `DISTRICT_TOUCHES` when someone writes them.
- **Hand-made districts.** A new hand-made district must give every named building a sign, or `tests/district-touches.test.js` fails ("leave no named building a dead end"). Its counter, board and plaque go in `DISTRICT_TOUCHES`, and its people's lines in a new batch of `src/people/province-lines.js`.
- **Provinces walked.** There is no list to keep up. `provincesWalked` works the list out from the world on the day (`allProvinces`, `provinceHereFor`). New provinces join as they arrive, a province kept from the beta stays on, and each season's fair replaces the last one.
- **Fairs.** A fair's touches are filed under its season, so next year's fair has them with no change.

## Adversarial review (2026-11-28) and what changed

The build had an independent review against `main`. Fixed:

- **Engine fixtures re-recorded on purpose.** `tests/fixtures/engine-api.json` gains `walkToLandmark`. `engine-scene.json` changes only in the districts' label hashes, because the best-view marker is a new label.
- **Font sizes.** The chalkboard uses the `page` and `key` font sizes.
- **Counting across tiers.** The scorecard counts every star across a hole's tiers (as the map's fast travel does) and marks a hole's tier once it has levelled up. The next hole is the map's own `nextPoi`, then the championship.
- **Map wording.** What opens a province or the championship uses the map's wording (`worldOpensAt`, and `counterChampLocked`, which counts as `worldBossLocked` does), which says how many stars are still to go. The counter's own "opens at" lines are gone.
- **Hidden provinces.** The counter finds its province among every province (`worldState().all`), so a locked one still has its card.
- **Best view vs. layers.** The best view never takes a screen a layer holds. The engine tells no arrival when the view is framed by then and hides the marker under any framing. The route ignores it while something holds the screen and leaves the marker out during a layer's framing. Photo mode's hold ends a walk to the landmark where the citizen stands, and steering drops it.
- **Screen readers.** A sign or plaque is a live region, and its button's name is its words.
- **Provinces walked** lists only the provinces the player's map shows (worldState's `provinces`), never one it keeps off yet.

Left for the owner:

- **Cheeky lines (owner, 2026-11-28, decided).** The review flagged lines that lean on the lexicon more than on a golf reading (AGENTS.md: "a clean literal reading a ten-year-old would take as a golf joke"). Three that only worked dirty were rewritten (the Autumnal Festival's pumpkins, Blossom Prefecture's flower show, Gate Seven's pilot). Two loud ones were softened (Spring Faire, and Soggy Bottom with Last Tuesday). Tall Timbers' wood and Sweater Weather's mittens stay as approved.
- **High contrast.** The new plaque and sign colours are fixed tokens, not high-contrast variables, like the other paper materials.
