# Refactor plan: shared services and the big files

Status: **done. Phase 0 (the safety net), 4.1, 4.2, 4.3, 4.4, 4.5, 4.9, 4.6, 4.7, 4.8 and 4.10 are on main; 4.11 (docs) went with each. Not built: `pickPlaces` (4.9 step 6), until a feature needs it.** Written 2026-11-07 against `main` at `8afd21a`; owner's questions answered (section 6).
For: a peer session working on `main`, not on Ministry Permits. The RPG design (`docs/rpg-design.md` on the
`rpg-design` branch) depends on some of this, marked **RPG** below, but none of this is RPG work.

## 1. The rule for every change in this plan

**Nothing a player can see, hear or measure changes.** Every phase is a behaviour-preserving refactor:

- Holes, pars, the physics and `GENERATOR_VERSION` are untouched; `tests/golden-holes.test.js` passes unchanged.
- The Chronicle's first ninety days (`tests/fixtures/chronicle-golden.json`) are unchanged.
- No save field is added, renamed or reshaped, except where section 4.10 says so, with its sanitize and merge
  rules and a test in the same change (`AGENTS.md`, Player Data).
- Every existing test passes without being edited to fit. A test may be moved or split; its assertions stay.
- Each phase is its own branch off `main` and its own merge, small enough to review in one sitting. Do not
  stack phases on one branch.
- `npm run lint` and `npm test` before every merge. The three.js screens are also checked by eye (section 3).
- The Free-plan rules hold: no server code, no shared reads, holes made in the browser (`tests/free-plan.test.js`).

If a phase turns up something that cannot be kept the same, stop and ask the owner rather than choosing.

## 2. What reading the code found

| # | Finding | Evidence | Phase |
| --- | --- | --- | --- |
| 1 | **A real bug (fixed in 4.1): the chatter memory is not forgotten on sign-out or delete**, though `AGENTS.md` says it is | `forgetDevice()` in `src/lib/player-session.js` calls `resetSave`, `resetWorldProgress`, `resetLostBalls` and `forgetAcePhoto`, not `resetChatter` (only the switch-account path does) | 4.1 |
| 2 | Device stores are cleared one by one, and some never | 16 `puttlandia_*` keys; delete leaves the car choice, quick-play counter, built holes and the draft hole. Whether that is right is the owner's call | 4.1, 4.10 |
| 3 | The four 3D engines each carry their own copy of the same helpers | `standard`, `mesh`, `disposeTree` (identical bodies; the map's default differs: `withMaterials = false`), `canvasTexture`, `fit`/`fitModel`, context-loss handling, tier and resize code in `engine.js`, `overworld.js`, `keyart.js` and `town/kit.js` | 4.2 |
| 4 | `src/game/overworld.js` is 2,980 lines: one `createOverworldEngine` closure with about 100 inner functions | Land, roads, gates, clouds, greens, places, scatter, roadside, landmarks, Puttington, the car and coach, balls, camera, labels, input and ad signs share one scope | 4.3 |
| 5 | `src/game/engine.js` is 2,383 lines, the same shape | Materials, walls, models and understudies, badges, obstacle upgrades, scenery, the terrain slice, aim, splash, the ace and championship parades, the camera, putting and input in one closure | 4.4 |
| 6 | `finish` in `src/routes/play.jsx` (1,206 lines) mixes rules with effects | One callback works out championship news, world stars, the round, coins, stamps and the sheet's timing, reading and writing three stores | 4.5 |
| 7 | `src/routes/town.jsx` (728 lines) holds every building's dialog in one component | One `TownScreen` with a branch per building | 4.6 |
| 8 | `src/routes/world.jsx` (873) and `passport.jsx` (533) are one component each | The map's card, gate and garage dialogs; the passport's sections | 4.7 |
| 9 | `src/lib/i18n.js` is mostly not about language | Economy, calendar, seasonal themes, daily events, remix modes, obstacles, cosmetics, stamps and two hole-generation shims, beside `t` and `tf`; 36 files import it | 4.8 |
| 10 | The day, month and season are worked out in a dozen places | `toISOString().slice(0, 10)`, `getUTC*`, `dayKey`, `seasonFor`, `nextMonth`, `hasArrived`, `dayIndex` across `save.js`, `world.js`, `province-kit.js`, `i18n.js`, `chronicle.js`, `weather.js`, `lost-balls.js`, `holes.js`, `passport-file.js` and two routes | closed in 4.9 |
| 11 | Two separate sets of player numbers | Cars count from world progress and lost balls (`garageStats`); stamps from the save (`metrics` in `save.js`) | closed in 4.9 |
| 12 | Every unlock has its own rule shape | Cars (`unlock: { kind, n }`, `carStatus`), stamps (`metric`, `threshold`), gates (`unlockStars` or `welcomed`), championships (`BOSS_STARS`), tiers (`unlockedTier`) | closed in 4.9 |
| 13 | No test instantiates a 3D engine | Only their pure parts are tested (`overworld-ground.js`, `town-nav.js`, `ace.js`, `pose.js`...), so the engine splits need a safety net first | closed in Phase 0 |
| 14 | Neither check could see code that runs only once a Polyfork model arrives | Polyfork is unreachable from automated environments. **Partly closed:** the harness now has a stand-in Polyfork whose assets arrive (boxes) and whose `merge.mjs` merges, which runs model slots, obstacle upgrades and the town's merge. Still unseen: the map's places (`kit.mjs`), citizens' clips, the terrain slice; check those by eye in a browser that reaches polyfork.dev | closed 2026-11-07: the stand-in Polyfork covers the code, and the owner saw the real models on `/world` after the refactor |
| 15 | The key art does not catch WebGL context loss; the other three engines do | `keyart.js` has no `webglcontextlost` handler, so a lost context there is never restored. Kept as it is in 4.2. **Closed 2026-11-07** (owner's decision): the key art catches it like the others, and the `keepContext` option is gone | closed |
| 16 | The cosmetics catalogue carries an unlock rule nothing reads | `milestoneType` and `milestoneValue` were never read; a cosmetic was issued by the stamp naming it. Two hints disagreed with their stamps (Flamingo ball, Confetti trail) and the Starlight trail was given by nothing. **Closed 2026-11-07** (owner's decision): the fields are gone, a stamp's reward takes its hint from the stamp, and Starlight has its own rule (`{ stamps: 3 }`); `tests/cosmetics.test.js` checks every cosmetic can be earned and says how | closed |

## 3. Phase 0: the safety net (do first)

The engine splits (4.2 to 4.4) move code that no test runs. Before moving any of it:

1. **An engine harness** (`tests/engines.test.js`). Each engine factory takes `THREE` injected. Build each one
   with the game's own three.js (as `tests/pose.test.js` does) and a stand-in renderer (`WebGLRenderer`
   replaced by an object with the methods the engines call and no GL), a stand-in container and a stubbed
   Polyfork loader that never resolves (so understudies are used, as in CI today). Assert:
   - the factory returns the same API, key for key (record it now in `tests/fixtures/engine-api.json`);
   - a few hundred frames run without throwing, with a fixed clock;
   - the scene holds the same number of meshes and draw groups by kind after N frames;
   - `dispose()` leaves nothing behind (geometries and materials disposed).

   If a stand-in renderer turns out not to be enough for an engine, say so in this doc and fall back to step 2
   for that engine.
2. **A browser check** (`qa/engines.qa.js`, Playwright, `npm run qa:holes`'s config): open `/`, `/town`,
   `/world` and `/play?mode=daily` at 390x844, 320x568 and 1280x800 with a fixed date, and keep screenshots,
   frame times and `renderer.info.render.calls` as the baseline. After each engine phase, compare. With Polyfork
   unreachable the screens show understudies, which is still a fair comparison.
3. Record today's numbers from `AGENTS.md` (about 180 draws on a computer and 35 on a phone in the merged
   town) and check them after.

Done when: both run green on `main` as it is, and the baseline is committed.

**Done (2026-11-07, branch `refactor-0-safety-net`).** What was built, and what it does not cover:

- `tests/engines.test.js` (with `tests/engine-harness.js`): the stand-in renderer was enough for all four
  engines; no engine needed the browser fallback. Nine builds: the hole (entry hole on a phone and a computer,
  today's daily hole on a phone), the town, the map and the key art (each on a phone and a computer), on
  2026-11-06 at noon UTC, 420 frames each. Recorded: the API, objects by kind, distinct geometries, materials
  and textures, stand-in draw calls, renders, and what dispose leaves. **Today every engine disposes cleanly**:
  nothing left listening, no timers, no undisposed geometry, material or texture. A planted fault (a skipped
  `renderer.dispose()` in the key art, one extra mesh on the map) fails it.
- `qa/engines.qa.js` (`npm run qa:engines`): headless Chrome with software WebGL, every request off the machine
  refused, Playwright's fake clock stepped in 100 ms slices (each waiting until no request is in flight),
  `Math.random` and `crypto` seeded. Screenshots and draw calls per frame (counted at WebGL, so no game code is
  touched) are compared **within limits**: two runs of unchanged code still differ by up to 3% of pixels and
  10% in draw calls, so this is the coarse check (5% and 15%), for what Node cannot see (a black screen,
  missing land, a broken layout), and the screenshots are looked at side by side after each engine phase.
  Frame times are recorded and reported only. Baseline in `qa/baseline/engines/`.
- **Not covered, because Polyfork never answers in either check:** everything that runs only once a model
  arrives. That is the town's merge (`town/merge.js`) and so the "about 180 draws on a computer, 35 on a
  phone" from `AGENTS.md`, which cannot be measured here; the map's `installPlace`, kit scatter and set
  dressing; the hole's `upgradeObstacle` and terrain slice; citizens' clips and the ace parade. A phase that
  moves that code (4.3 places, scatter and greens; 4.4 models and terrain slice) needs its own check: either a
  stand-in Polyfork that answers with simple models, built as part of that phase, or a before-and-after look
  in a browser that can reach `polyfork.dev`.
- Found while building it: `src/lib/sound.js` adds a page-lifetime `visibilitychange` listener when first
  imported. That is by design (one sound manager per page), not an engine leak; the harness loads the modules
  once before measuring. The server renders the menu for the real date, so the browser check's fixed day makes
  React redraw the menu on the client (a hydration warning in the console); it does so the same way every run.

## 4. The phases

Each phase lists its scope, the shape, the steps, what "done" means, and its risks. Estimates in days.

### 4.1 Quick fixes and the device-store audit (0.5 day)

- Add `resetChatter()` to `forgetDevice()`, with a test that sign-out and delete leave no `puttlandia_chatter_v1`.
- List every `puttlandia_*` key, what owns it, and what sign-out, delete and the passport file do with it today,
  in a table in `docs/player-data.md`.
- **Delete clears everything on the device** (owner, 2026-11-07): the car choice, the quick-play counter, the
  built holes, the draft hole and every other `puttlandia_*` key, as well as the account copy. Sign-out keeps
  doing what it does today plus the chatter fix; list anything else it leaves behind in the table and bring it to
  the owner before changing it. Test: after delete, no `puttlandia_*` key is left in `localStorage`.

**Done (2026-11-07).** `forgetDevice()` now forgets the chatter (one `forgetProgress()` shared with the
switch-account path). Delete sweeps every `puttlandia_*` key from local and session storage and resets the three
stores that keep a copy in memory (settings, chosen car, built holes), since delete does not reload the page.
The table is section 13 of `docs/player-data.md`; it lists what sign-out keeps, for the owner. Tests in
`tests/account.test.js` (both fail on the old code).

### 4.2 One scene kit for the four engines (1 day)

`src/game/scene-kit.js`: `createSceneKit(THREE, { disposeMaterialsByDefault })` with `standard`, `flat`,
`mesh`, `decal`, `disposeTree`, `canvasTexture`, `fitModel`, `shadows`; and `createRenderer({ THREE,
container, tier, onContextLost })` for the shared renderer setup, context loss, tier changes and resize.

- `src/game/town/kit.js` becomes a thin layer on it (the town's palette and cached materials stay there).
- `engine.js`, `overworld.js` and `keyart.js` take their helpers from it.
- **Keep the map's `disposeTree` default** (`withMaterials = false`): pass it explicitly at each call site
  rather than changing what any call does.

Done when: no engine defines these helpers itself; the harness's API, mesh counts and dispose checks are the
same; the screenshots match.

**Done (2026-11-07).** `src/game/scene-kit.js`: `createRenderer` (the renderer every engine set up the same way,
context loss caught, `release()` on dispose), `canvasTexture`, and `createSceneKit(THREE, { roughness,
disposeMaterials })` with `standard`, `mesh`, `decal` and `disposeTree`. Each engine passes its own roughness
(hole 0.82, town and key art 0.85, map 0.9); the map passes `disposeMaterials: false` rather than changing
fourteen call sites. The town's sky and the weather's two textures use `canvasTexture`. **Not shared, on
purpose:** `fitModel` (each engine sizes models its own way: hung bunting, people, `maxWidth`, tilt, glass
shadows; one function with a flag per engine would read worse than four short ones), the key art's `flat` (a
lying mesh, not the hole's `flat` material) and the map's `shadows`.

### 4.3 Split the map engine (3 days) — RPG

Into `src/game/overworld/`, the way the town was split (`src/game/town/`): each part a `createX({ deps })`
factory with its dependencies passed in, never a module-level singleton. `src/game/overworld.js` keeps the
wiring, the frame loop and the public API, unchanged.

| Module | From today's functions |
| --- | --- |
| `overworld/land.js` | `buildGround`, `paintGround`, `paintTile`, `refreshGround`, `ribbon`, `buildRoads`, `buildGates`, `buildClouds`, `placeCloud` |
| `overworld/greens.js` | `buildGreens`, `compactGreens`, `dressGreens`, `dress` |
| `overworld/places.js` | `placeStandIn`, `turfOf`, `kitWater`, `placeGrid`, `installPlace`, `nextPlace`, `removePlace`, `syncPlaces` |
| `overworld/scatter.js` | `addTree`, `treeAt`, `instances`, `scatter`, `primitiveSources`, `scatterFromPlace`, `primitiveProps`, `propsOf`, `cullable`, `cullByDistance` |
| `overworld/roadside.js` | `signStandIn`, `pieceStandIn`, `buildRoadside`, `buildBorder`, `buildLandmarks`, `rebuildAdSigns` |
| `overworld/puttington.js` | `buildTown`, `fit`, `slotFor` |
| `overworld/car.js` | `carStandIn`, `mountCar`, `setCar`, `wanted`, `blocked`, `stopRoute`, `coachTo`, `driveTo`, `updateCar`, and the driving constants (`TOP_SPEED`, `ACCELERATION`, `BRAKING`, `TURN_RATE`, `CAR_SCALE`, `CAR_RADIUS`) |
| `overworld/balls.js` | `buildBalls`, `updateBalls`, `collectBalls`, `updatePops`, `setBalls` |
| `overworld/camera.js` | `applyInset`, `setLook`, `lookAt`, `updateCamera`, `resize` |
| `overworld/labels.js` | `project`, `updateLabels` |
| `overworld/input.js` | the pointer, wheel, key, blur and context handlers |
| `overworld/constants.js` | the regexes (`SCATTER_*`, `DRESS_*`, `WATER_KEY`, `AFLOAT_KEY`), `ROADSIDE`, `BORDER_MODELS`, `MAP_ATTRACTIONS`, scales |

Steps: one module at a time, smallest coupling first (constants, labels, balls, then roadside, scatter, greens,
places, land, car, camera, input), each a commit that passes the harness. Keep `instances()`, `cullable()` and
`later` as the ways to add cheap scenery (`AGENTS.md`, World Map); export them from the modules that own them.

**RPG** needs the car's driving numbers in one place (car stats will scale them) and a seam for drawing
something in the car's passenger seat and pins on the map. Leave both as plain functions on `car.js` and
`labels.js`; do not build them.

Done when: `overworld.js` is wiring only (under about 500 lines); the harness and screenshots match; `npm test`
(the map's tests are all in `overworld-ground.js`) is unchanged.

**Done (2026-11-07).** `overworld.js` is 400 lines: wiring, `setWorld`, the frame loop and the API. Twelve parts in
`src/game/overworld/`, one commit each, the harness green after every one. Differences from the table above,
for reasons:
- `fit` and `slotFor` went to `models.js`, not `puttington.js`: the roadside, the Border Crossing, the
  landmarks and the greens use them too (the town has `town/models.js` for the same reason).
- `primitiveProps` and `propsOf` went with the dressing, to `greens.js`; `cullable` and `cullByDistance` to
  `scatter.js` as planned, beside `instances`. The three copies of "forget a zone's trees" are one
  `forgetTrees(zone)`.
- The camera's state is one rig object (`camera.js`) that the input adjusts and the rest reads; `applyTier`
  stays with the engine. The car owns its driving state (keys, stick, route); input sets it through the car.
- `rebuildAdSigns` went to `roadside.js` with the billboards it builds.
**RPG**: the driving numbers are exported from `car.js`; a pin of the RPG's own is one more `project` in
`labels.js`; the car's body (`carBody` in `car.js`) is where a passenger would ride. None of these is built.
The harness gained, during this phase, a stand-in Polyfork that answers (finding 14) and played cases (input,
driving, putting, walking), each recorded against `main` before being used; it caught two slips on the way (a
getter used as a value, so the car's model was thrown away; a destructured getter).

### 4.4 Split the hole engine, and give it an overlay layer (2.5 days) — RPG

Into `src/game/hole/`, same pattern. `src/game/engine.js` keeps `createGolfEngine`, the frame loop, the
physics stepping and the public API.

| Module | From today's functions |
| --- | --- |
| `hole/course.js` | `addWall`, walls, lane, kerb, cup, flag (`upgradeFlag`) |
| `hole/models.js` | `fitModel` use, `popIn`, `standIn`, `upgradeObstacle`, `spawnScenery` |
| `hole/terrain-slice.js` | the terrain slice and `terrainGrass` |
| `hole/overlay.js` | **everything drawn over the hole that is not the hole**: `showAim`, `badgeSprite`, `roundedRect`, `placeBadge`, `splashAt` |
| `hole/celebration.js` | `makeTrophy`, `ticksToSink`, `foreseeAce`, `frameParade`, `startAce`, `updateAce`, `updateChampion`, `skipAce`, `takeSnapshot`, `celebrate`, `updateCelebration` |
| `hole/camera.js` | `resize`, `distanceToFit`, `frameWholeCourse`, `orbitDir`, `placeOrbit`, `setPeek`, `cameraGoal`, `updateCamera`, `initCamera` |
| `hole/input.js` | `cancelAim` and the pointer, wheel, key, blur and context handlers |

**The overlay layer** gets a small, explicit API, since later features draw through it rather than inside the
engine: `overlay.setAim({ angle, power })`, `overlay.clearAim()`, `overlay.marker(id, { at, kind })`,
`overlay.removeMarker(id)`, `overlay.line(id, points, style)`, `overlay.clear()`. Today's aim line and badges
move onto it unchanged. **RPG** will add lines (a bank preview), markers (a countdown) and a companion by the
tee through it; build only what today's code uses.

`physics.js`, `generator.js` and `caddie.js` are not touched. `ticksToSink` keeps playing the same physics on a
copy of the world.

Done when: `engine.js` is wiring and stepping (under about 700 lines); harness, screenshots, the ace timing
(`tests/ace.test.js`) and the golden holes match.

**Done (2026-11-07).** `engine.js` is about 720 lines: wiring, the ball and its trail, the game flow, physics
stepping, the frame loop and the API. Seven parts in `src/game/hole/` (plus `util.js`), one commit each, the
harness green after every one; `physics.js`, `generator.js` and `caddie.js` untouched. Where it differs from the
table, and why:
- **The overlay** has `setAim`, `clearAim`, `splash` and `makeBadge`: what today's code draws. `marker`,
  `removeMarker`, `line` and `clear` are not built (nothing uses them yet); they belong in `overlay.js` when the
  RPG adds a bank preview or a countdown. The colourblind badges stay children of their obstacles, so they move
  with a windmill; the overlay makes them.
- **The flag** went to `course.js` as its own small factory, created where it always was (after the obstacles).
- **The asset loader** stays in the engine: it hands each model to the obstacles, the flag and the scenery.
- **The celebration** reaches the camera through three calls (cut to a shot, shake, the view's size); the
  engine's `reset` calls one `party.reset()` instead of a dozen assignments; the four-line "cut to the
  parade's shot" that `startAce` and `resize` both had is one `cutTo(frame)`.
- **The camera's state** is one rig (zoom, peek, shake, the view), as on the map.
- `roundedRect` went to the scene kit (ponds, pads and badges use it).
The harness gained a world hole with models arriving, so the terrain slice runs too (recorded against `main` in
a separate checkout first).

### 4.5 Rules out of the play screen (2 days) — RPG

1. **`src/lib/round.js`, pure**: `settleRound({ mode, hole, strokes, par, seed, obstaclesHit, penalties,
   practice, calendar, province, extras, save, worldProgress, now })` returns everything `finish` works out
   today, as data, with no storage: `{ world, save, worldProgress, coins, stamps, championNews, champion,
   result, sheetDelay }`. `play.jsx` applies it: saves what it returns, keeps the champion news, sets the
   result, starts the sheet timer.
2. **`scoreCard(round)`** in the same file: `{ swung, card, penalties, ace }` from the round as played. Today
   `card === swung` always and `ace === (swung === 1)`. It is the one place that says what goes on the card,
   so every caller (the sheet, stars, challenges, telemetry, the Hall of Aces) reads it. **RPG** will add
   dispensations here only.
3. Components out of the route into `src/components/game/play/`: the HUD, the pause dialog, the result sheet
   (with `HowHard`, `Summons`, `BossRetry`), `LaneCamera`, `Entrance`, `ToggleKey`.

Tests: `tests/round.test.js` covers every mode (daily, weekly, remix, duel, custom, draft, world, world boss,
entry, practice), checked against the results today's `finish` produces for the same inputs: write those
expectations first, against the current code, before moving anything.

Done when: `play.jsx` holds the screen and its effects only (under about 600 lines); `round.test.js` passes;
results, coins, stamps, stars and championship news are the same in a browser.

**Done (2026-11-07).** The expectations came first: `tests/round.test.js` ran `finish` copied line for line from
`play.jsx` over every mode (daily, weekly, remix, duel, custom, draft, world, the championship, entry, quick), at
an ace, par and two over, fresh and with history, plus practice, a championship already won and reduced motion:
65 cases in `tests/fixtures/round-golden.json`, committed before `round.js` existed. `settleRound` matches all of
them, and two planted changes to the rules fail them. `play.jsx` is about 660 lines (the three new components'
props are one a line); the HUD, the pause menu and the result sheet were compared with `main` in a browser
(identical, apart from the sheet's animation). **Found on the way:** a prop left out (`status`) did not fail lint,
because `status` is also a browser global (`window.status`, which is ""), so the HUD vanished; the browser
comparison caught it. `eslint.config.js` now forbids bare use of such everyday-named browser globals
(`no-restricted-globals`), and every module this refactor made passes a check with no browser globals at all.

### 4.6 One component per building (1 day)

`src/components/game/town/`: `RecordsOffice`, `ProShop`, `PostOffice`, `Workshop`, `Gazette`,
`StartersBooth`, `Clubhouse`, `Garage`, each taking what it shows as props; `Standing` and `CloseButton` move
there. `town.jsx` keeps the engine, the HUD, the chooser, the townsfolk's lines and which dialog is open. Follow
`AGENTS.md` ("Every business is met the same way") exactly; this is the moment to check every dialog still does.

### 4.7 The map and passport screens (1 day)

- `world.jsx`: the card for what the car is beside, the gate dialog, the Border Crossing and coach, the garage
  dialog and `BossFinishes` into `src/components/game/world/`.
- `passport.jsx`: its sections (the passport, wardrobe, stamps, Hall of Aces, trophies, the home-screen card,
  account) into `src/components/game/passport/`.

### 4.8 Game data out of `i18n.js` (1 day)

Into `src/lib/game-data/`: `economy.js` (`ECONOMY_CONFIG`, `coinsForResult`), `calendar.js`
(`getDeterministicCalendar`, `SEASONAL_THEMES`, `DETERMINISTIC_EVENTS`, `REMIX_MODES`), `obstacles.js`,
`cosmetics.js` (`COSMETICS_CATALOG`; `src/lib/cosmetics.js` keeps `ALL_COSMETICS`), `stamps.js`
(`ACHIEVEMENT_RULES`). `generateHoleFromSeed` and `generateWeeklyTourHoles` move to `src/lib/holes.js`.
`i18n.js` keeps `t`, `tf`, `strokesText`, `daysText` and the language lists.

During the change `i18n.js` re-exports what moved, so nothing breaks; then the 36 importers are updated and the
re-exports removed. `npm test`'s emoji check and the event checks (`TOWN.daily.events`, the key art's
`daily.events`, booth lines) must still find the data: update their imports, not their assertions.

**Done in 4.8.** Moved as written. One re-export stays in `i18n.js`: `REMIX_MODES` and
`getDeterministicCalendar`, because `tests/golden-holes.test.js` imports them from there and that file is never
edited. `createSeededRng` and `hashString` are no longer re-exported from `i18n.js` (everything imports them from
`src/game/rng.js`).

### 4.9 Shared services (3 days) — RPG

In this order; each is pure, with tests, and each replaces what it unifies in the same change.

1. **The clock** (`src/lib/clock.js`): `dayKey(now)`, `dayIndex`, `dayKeyOf`, `monthKey(now)`, `nextMonth`,
   `hasArrived(month, now)`, `seasonFor(now)`, and `localHour(now)` for time of day. Every rule that is shared
   by everyone is **UTC** (the day, the month, the season); only time of day is the device's own. Move every
   copy listed in finding 10 onto it. Check each moved copy was already UTC (or local, for time of day) before
   moving it; if one was not, that is a behaviour change: stop and ask.
2. **Player stats** (`src/lib/player-stats.js`): `playerStats({ save, world, balls, now })`, one object with
   every number anything unlocks on: holes, aces, under par, obstacles, builder, weekly, coins, streak, stars,
   plays, perfect holes, provinces finished, lost balls, championships. `garageStats` and the save's `metrics`
   become reads of it.
3. **Unlock rules** (`src/lib/unlocks.js`): a rule is data, and one function answers it:
   `ruleStatus(rule, stats) -> { open, have, need }`.
   ```js
   { stars: 60 }                         // a number from playerStats
   { finished: "lunar-dairy" }           // all of a province's holes
   { provinceStars: ["windmill-canton", 18] }
   { stamp: "ach-first-putt" }
   { any: [ruleA, ruleB] }               // either key opens it
   { all: [ruleA, ruleB] }
   ```
   Cars (`unlock` in `CARS`), stamps (`metric` and `threshold`), championships (`BOSS_STARS`) and frontier
   gates (`unlockStars` or `welcomed`) are written as rules and evaluated by it. Tier promotion
   (`unlockedTier`) is about one hole, not the player, so it stays as it is. `carStatus`'s `{ unlocked, have,
   need }` and the gate's "you have 15 of 23" read `ruleStatus`. The stored shapes in `CARS` and
   `ACHIEVEMENT_RULES` may change in code (they are not on devices); their ids never change. **RPG** adds rows
   (grades, papers) and second keys (`any`) here.
4. **The player on a day** (`src/lib/player-day.js`): `playerDay(day)`, one read-only view over the save, world
   progress, lost balls and settings (`playerStats`, what is open, what is waiting), like `townDay` for the
   town. Stores nothing. The menu, Puttington's door badges (`front-door.js`) and the passport read it.
5. **Context** (`contextOn(day, player)` in `src/dialogue/context.js`): `chatterTags` plus the weather and its
   whimsical day as tags. `speak` and the Chronicle's sayings read it. The tags a line can carry today must
   produce the same lines (`tests/chatter.test.js`, `tests/residents.test.js`).
6. **Places** (deferred to the RPG: nothing today would call it, so it is not built; see "Done in 4.9" below)
   (`pickPlaces(seed, { reach, kind, near, count })` in `src/lib/places.js`): seeded picks of where
   things are, over `reachOf`. The map's lost balls (`ballSpots`) and the town's golden ball (`townBallSpot`)
   keep their own spot rules (they are pinned by tests and by players' finds); `pickPlaces` is the one new
   things use. **RPG** uses it for gnomes, mail rounds, postcards and storylets.

Done when: finding 10, 11 and 12's copies are gone; every unlock screen reads the same as before; the day's
lost balls and golden ball are the same as before for a fixed date.

**Done in 4.9.** `clock.js` (with `daysBetween`, `monthStart` and `monthEnd` as well), `player-stats.js` (the
save's `totals` and `streakFor` moved there and are re-exported from `save.js`), `unlocks.js` (rules today:
a number, `finished`, `provinceStars`, `welcomed`; `any`, `all` and `stamp` wait for the RPG, which is the first
to need them), `player-day.js` (`playerDay({ profile, world, extras, now, loaded, calendar })`: screens pass in
what they already read, so it stays pure) and `dialogue/context.js`. `garageStats` keeps its old shape (`aces`
is the holes aced) for the screens and tests that read it, with `acedHoles` beside it. Left where they are, on
purpose: the calendar's week number (`getDeterministicCalendar`: it makes the weekly seeds), the seed-date
decoding in `holes.js`, `timeUntilNextDaily`, and the date formatting with `Intl` in the routes. `pickPlaces`
is not built: no code today would call it.

### 4.10 One register of device stores (1 day)

`src/lib/device-stores.js`: every `puttlandia_*` key with its owner module and what happens on sign-out, on
delete, in the passport file and on the account. `forgetDevice()` and the switch-account path iterate it. A
test fails if a `"puttlandia_` string appears anywhere in `src/` that is not in the register. Delete clears
every entry (4.1).

**Done in 4.10.** `src/lib/device-stores.js` holds the 28 entries of docs/player-data.md section 13, each with
the in-memory reset its store needs (`forget`). `forgetProgress` (another account signing in), `forgetDevice`
(sign-out) and `clearDevice` (delete) walk it in the order the old code called them. `tests/device-stores.test.js`
fails on a quoted `puttlandia_` string in `src/` that is not registered, and on an entry its owner file or the
doc does not name.

### 4.11 Docs (0.5 day, and with every phase)

Update `AGENTS.md`'s file tables and "read this before touching" lines as files move, in the same merge as the
move. Add the scene kit, the overlay layer, `settleRound` and `scoreCard`, the clock, player stats, unlock rules,
`playerDay`, `contextOn`, `pickPlaces` and the device-store register where a future session will look for them.

## 5. Order and size

| Order | Phase | Days | RPG depends on it |
| --- | --- | --- | --- |
| 1 | 3. Safety net | 1.5 | |
| 2 | 4.1 Quick fixes, store audit | 0.5 | |
| 3 | 4.2 Scene kit | 1 | |
| 4 | 4.3 Map engine split | 3 | yes |
| 5 | 4.4 Hole engine split, overlay layer | 2.5 | yes |
| 6 | 4.5 `settleRound`, `scoreCard`, play components | 2 | yes |
| 7 | 4.9 Shared services | 3 | yes |
| 8 | 4.6 Building components | 1 | |
| 9 | 4.7 Map and passport components | 1 | |
| 10 | 4.8 Game data out of `i18n.js` | 1 | |
| 11 | 4.10 Device-store register | 1 | |
| | 4.11 Docs | with each | |

About 17.5 days. The phases the RPG layer depends on are about 12 of them (phases 1 to 7 in order). Phases 8
to 11 can wait or run between other work.

**Merging with other branches.** Each engine split touches one file most branches also touch. Before starting
4.3 or 4.4, check what is open against that file (`git branch -r`, and the docs of any in-flight plan), and
either land the split first or wait for them; do not split under an open branch.

## 6. Decisions (owner, 2026-11-07)

1. **"Delete my data" clears everything**: every `puttlandia_*` key on the device, built holes included, and the
   account copy. Done in 4.1, enforced by the register in 4.10.
2. **Each phase lands on `main` as it is done**, one merge per phase.

## 7. Out of scope

- Anything in Ministry Permits (`src/rpg/`, permits, quests, companions). The seams named **RPG** above are
  left as plain functions, not built out.
- New features, new content, copy changes, look changes.
- The physics, the generator, the caddie, `GENERATOR_VERSION`.
- Server code of any kind.
