# Province System Proposal with Polyfork Pipeline and World Continuity

## Intent & Goal

Evolve Puttlandia's provinces into explorable, interactable districts while ensuring continuous world layout and road networks. The proposal mandates the reuse of the existing Polyfork asset access/import pipeline and includes asset compatibility in the QA checks. Pink-Beak Atoll serves as the first walkable-district prototype. This standard ensures seamless layout boundaries and road transitions across all current and future provinces.

## Design Preferences & Principles

- **Pink-Beak Atoll Prototype:** The first playable, walkable province district will be built around Pink-Beak Atoll's existing terrain, theme, and landmark.
- **Whole-World Standard:** The continuity rules apply to every existing province and every future monthly arrival.
- **Polyfork Integration:** The world’s current Polyfork pipeline is mandatory and central. Do not build a parallel model registry, loader, or host.
- **Voice & Tone:** Preserve the whimsical, dry Ministry voice. Exploration is optional and guest-first, keeping mini-golf at the core of the game.
- **Stability:** Preserve append-only province identities and existing saves.

---

## 1. World-Wide Continuity Model

Provinces transition from map scenery into explorable scenes. The world layout remains continuous:
- **Stable Footprints:** Provinces remain fixed on the `BLOCK` grid (140 m before `MAP_SCALE` since 2026-11-10; 176 m before that, which is where the holes were laid out: `HOLE_BLOCK`, frozen). Their terrain boundaries meet adjacent blocks predictably.
- **Neighbor Relationships:** Adjacencies remain defined by `frontierSlot()` and the `parent` road relationships in `src/lib/world.js`.
- **Edge & Portal Contracts:** The transition from the map to a walkable district uses the existing `terrain-slice.js` model. The ground beneath the district aligns exactly with the world map's terrain heights and colors at the edges.
- **Terrain & Elevation Compatibility:** Border blending (`BLEND`) and smoothed country hills are tested to ensure no sudden drops, gaps, or overlapping ground between the province’s kit and the shared world country.

## 2. Road Network Continuity

Roads must flow seamlessly across province boundaries:
- **Deterministic Transitions:** The generated country lanes (curved, smoothed, and pushed clear of places by `src/game/overworld-ground.js`) must align exactly at crossing nodes (`a.id~b.id`).
- **Matching Characteristics:** The road surface (`ROAD_Y = 0.3`), half-width (3.1 m), and visual treatments (e.g., dashed highway lines) remain consistent across borders.
- **Junction Behavior:** Lanes meeting at forks or crossings must resolve via a patched junction so paths do not cross sharply.
- **Dead Ends & Expansion Edges:** Toll gates leading to locked provinces remain intentional dead ends. The Border Crossing maintains an open road out to the frontier but terminates in its own customs booth.
- **Intentional Exceptions:** Rare layout breaks (e.g., a kit with a water hazard crossing the border) must be documented and checked for traversability.

## 3. Polyfork Asset Pipeline (Non-Negotiable Architecture)

The system must reuse the existing Polyfork asset access and import pipeline.
- **Unified Loader:** Use `loadAssetModule` and `spawnAsset` from `src/game/polyfork.js`. Do not introduce `fetch()` calls to asset URLs directly, and do not introduce a secondary loader.
- **Stand-ins & Caching:** Every province prop, building, and character must define a stand-in drawn from primitives. The game will show the stand-in while the asset loads, or if Polyfork is unreachable.
- **Mobile & Performance Constraints:** Adhere to `src/lib/graphics-tier.js` constraints. Instanced scattering (`instances()`) and distance culling (`cullable()`) must be used for province dressings. Detail props are skipped on coarse-pointer (mobile) devices.
- **Incompatible Assets:** If an asset fails to load or lacks animation clips (e.g. `clips.mjs`), the system gracefully defaults to the primitive stand-in.

## 4. Quality Assurance & Validation

- **Pipeline Plus QA:** Asset compatibility is a release-blocking invariant. Polyfork models must be verified during the surveyor approval process (`src/lib/surveyor.js`).
- **Automated Adjacency Checks:** Expand `tests/world-ground.test.js` to validate that every crossing node between open provinces is free of gaps, overlaps, and height jumps. Check that no building body intercepts a road.
- **Visual Regression:** Expand the headless Chrome check (`qa/engines.qa.js`) to snapshot province borders and the Pink-Beak Atoll walkable district, maintaining the strict limits on draw drift (`MAX_DRAW_DRIFT = 0.15`) and pixel changes (`MAX_CHANGED = 0.05`).
- **Footprint Tests:** All new models in the explorable district must have their footprints measured and verified in `tests/town-footprints.test.js`.

---

## 5. Staged Implementation & Roadmap

### Phase 1: Prototype (Pink-Beak Atoll)
- Define Pink-Beak Atoll as an explorable district in the engine.
- Implement the transition from the map into the Atoll using the standard Polyfork pipeline.
- Wire up a small set of authored activities using the `activities.js` system (glow/arrow cues).
- Verify road connections leading into Pink-Beak Atoll match the world continuity standard.

### Phase 2: Continuity Harness & QA
- Implement the automated road-edge and boundary-height checks in the test suite.
- Update `surveyor.jsx` to enforce Polyfork asset checks (checking for valid models and animation clips) during terrain review.
- Record visual baseline for the Pink-Beak Atoll district.

### Phase 3: World-Wide Rollout
- Refactor the shared province runtime to accept any approved province content pack.
- Transition the Monthly Arrival pipeline so that newly approved terrains generate interactive districts upon their release.
- Resolve any migration issues for existing founding and frontier provinces by generating fixed, stable content packs for them.

---

## 6. Risks & Open Questions

### Risks
- **Performance:** Rendering walkable districts with full characters might exceed mobile draw-call budgets. Mitigation: enforce static merging (`src/game/town/merge.js`) and omit detail props on phones.
- **Layout Drift:** Re-generating paths could misalign borders if dependencies change. Mitigation: Pin road algorithms and rely on deterministic golden tests.
- **Asset Volatility:** Polyfork assets could be altered upstream. Mitigation: Store fixed parameter IDs, utilize stand-ins, and cache known footprint measurements.

### Open Questions (Deferred until Phase 1 findings)
- **Scale and Camera:** Should the walkable district use the map's `MAP_SCALE` (2x) or Puttington's 1:1 scale? (Pink-Beak Atoll will test the transition between driving scale and walking scale).
- **Interactions:** What specific tasks (e.g. speaking to a delegate vs. interacting with scenery) feel most rewarding without detracting from the core golf gameplay?

---

## Progress

The work is done one step at a time, each checked before the next starts.

1. **Continuity harness** (2026-11-08, done). `tests/continuity.test.js` checks every border of every open
   province, in a fresh world, a fully opened one and one with a province visiting the Border Crossing: a lane
   on each side of every crossing, meeting at one point and running straight on over the border, level at the
   crossing; every lane on dry, open land with no gaps; dead ends only at a green, a toll gate or Puttington;
   no seam or water across any border. Nothing in the game changed.
2. **Close the gaps the harness found** (2026-11-08, done). A block with no holes of its own (the Border
   Crossing's lawn between arrivals) now gets a yard just outside its place, on the side its road comes in
   from (`yard:<zone>` in `src/game/overworld-ground.js`); the lane from Pink-Beak Atoll runs on to it and ends
   in a round turning place. `KNOWN_GAPS` is empty. The map draws one more lane and its mileage post, so the
   map's engine fixtures were re-recorded on purpose (`tests/fixtures/engine-scene.json`, map cases only).
3. Pink-Beak Atoll as a walkable district: its layout as data, then its engine, then the way in from the map.
   - **3a. Layout as data** (2026-11-08, done). `src/game/districts/pink-beak-atoll.js` (pure data) and
     `src/game/district-layout.js` (the arithmetic). Deliberately not a circle (Puttington is one): a lopsided,
     kidney-shaped lagoon pushed into the north-west, four businesses set along the shore where it let them
     (the Penny Arcade on the north promenade, the Flamingo Tribunal on the north-west bank, the Lagoon Kiosk
     on the east shore, the Lifeguard Tower on the south-east point), beach huts straggling along the south
     beach with one strayed to the north-east corner, and a gate off the middle of every side of the dune
     fence. Walks across the lagoon go round it on a hand-laid shore path; wide buildings are a row of
     footprint circles so their doors sit close. A check keeps it from drifting back into a circle.
     Scale answered: life size (1 unit = 1 m), as in Puttington; the district is entered through a gate,
     never shown beside the map. Models come from Polyfork's Coast and Boardwalk kit, and none of them is one
     the map draws (the map builds the whole Pirate Cove kit for the Atoll). `tests/district.test.js` checks
     that against every kit the map builds (`tests/fixtures/map-kit-parts.json`), checks every knob against
     the catalogue (`tests/fixtures/district-catalogue.json`), and checks the edge contract: a gate on every
     side where a map road enters the Atoll, in a fresh, a fully opened and a visited world. Nothing in the
     game changed yet. Footprints are the catalogue's sizes until the engine measures the real models.
   - **3a, residents** (2026-11-08, done). The Atoll's two locals (the swimmer and the lifeguard) are placed
     in the district's data and resolved through the people registry under stable keys
     (`local:pink-beak-atoll:<id>`), with their words in `src/people/cast.js` and their lines said by `speak`.
     Their bodies are from the approved pool and built adult (`residentParams`). `tests/district-people.test.js`
     checks the join.
   - **3b. The district's 3D scene** (2026-11-08, done). `src/game/district.js`, a fifth engine under the same
     rules as the other four, with its parts in `src/game/district/` (ground, models, camera). It draws any
     district from its data: the sand square in the sea, the lagoon and its wet edge, the shore path, the dune
     fence with its gate gaps, the buildings, the furniture and the locals, every model through
     `loadAssetModule`/`spawnAsset` with a stand-in until it arrives, merged once loaded (`town/merge.js`),
     detail left out on phones. Tap to walk (`resolveDistrictTap`, `districtRoute`), tap a business's sign or
     building to walk to its door and open its dialog, tap a local and they speak through `speak`. What
     Puttington and the district share was moved out of the town engine unchanged (the town's engine fixtures
     did not move): `src/game/figures.js` (citizens), `src/game/fit-model.js`, `src/game/stand-ins.js`
     (building understudies) and `src/game/walk-input.js` (touch, mouse and keys). The screen is
     `/district/<province id>` (`?gate=` the side came in by), not yet linked from the map.
     `tests/engines.test.js` builds it like the others (new `district` fixtures only).
   - **3c. The way in from the map** (2026-11-08, done). Beside any of the Atoll's holes the map's card offers
     "Walk round Pink-Beak": the car is parked where it stands and the citizen walks in by the gate on the side
     the car pulled up on (`entryGate` in `src/game/district-layout.js`, measured from the province's middle).
     The district's back button returns to the map with the car where it was left. Only provinces with a
     district get the button, and only the Atoll has one.
4. **Polyfork checks in the surveyor's office** (2026-11-08, done). `src/lib/asset-check.js` fetches and builds
   each model through `loadAssetModule`/`spawnAsset` (the clips helper too, for residents) and measures it:
   built, could not be fetched, or would not build. A waiting terrain cannot be approved until its model builds
   (release-blocking); the office also lists each walkable district, with a way in and a check of every model
   it uses. `tests/district-entry.test.js` covers the way in, the check's list, the Atoll's frozen cast and
   the Decree.
5. **The Atoll's look, on foot and on the map** (2026-11-08, done; waiting on the owner's review). Silly
   seaside: candy-pink paths, shallows, surf and tide pools, giant procedural flamingo floats, parasols and a
   beach ball, and the district in miniature round the landmark's pond on the map, drawn from the district's
   own data (`preview`). Sizes, gates, models and holes unchanged at this step, then redrawn on purpose (owner,
   2026-11-08): the square edge became a natural island coastline (`src/game/coast.js`), its half-width went from 30
   to 47, the gates moved with it, and it gained six cottages, a Main Street and street dressing. Holes and residents
   are unchanged. The map also gained a Visit button and a drive-up Walk in prompt. Engine scene fixtures re-recorded
   for the district and world cases only; `qa/baseline/engines` still needs recording against the new Atoll. The full record is in `docs/province-lookdev.md`, section 4.
6. Visual baseline for the district and the map. Waiting on the owner's review of the Atoll; nothing goes to
   other provinces until then.
7. **Founding province audit** (2026-11-08, done). Findings and priorities in
   `docs/founding-province-audit.md`; nothing changed by it.
8. **Every province walkable, every district with a landmark** (2026-11-08, done). Fondant Hills, Windmill
   Canton and Lunar Dairy are hand-made districts beside the Atoll (`src/game/districts/`); every other
   province (frontier, the fair, each monthly arrival) gets one from a single frozen plan
   (`src/game/district-generate.js`). Every district has a `landmark` (`src/game/districts/landmarks.js`):
   the map's own model for the founding four (the one model a district may share with the map), the map's
   landmark or the kit theme's for the rest. Each is a Polyfork model with a stand-in at its measured size,
   checked against its real footprint (`tests/district-footprints.test.js`, re-measured with
   `qa/district-footprints.js`). The story places below are all there; `tests/district-landmarks.test.js`
   pins their ids, `tests/districts-walk.test.js` walks every district. Engine scene fixtures re-recorded for
   the district cases only.

9. **The Atoll condensed, on the map as itself, and its people about** (2026-11-10, on branch `atoll-condensed`;
   waiting on the owner's review). After the owner's review of step 5 ("about 70% there"): the Atoll condensed to a
   27 m island with Polyfork models throughout (`docs/province-lookdev.md`, section 4); a district with
   `onMap: true` is drawn on the map as itself, from the same models (`src/game/overworld/district-place.js`),
   in place of its kit's place; and every district's locals go about their day: keepers potter by their door,
   the rest roam between stops, friends stop to chat, rivals keep apart (`src/game/district-walkers.js`,
   `tests/district-walkers.test.js`). The other founding provinces get the same look pass next, one at a time.
10. **Fondant Hills, Windmill Canton and Lunar Dairy condensed and on the map as themselves** (2026-11-10, branch
   `atoll-condensed`; waiting on the owner's review). The same pass as step 9, one province at a time
   (`docs/province-lookdev.md`, section 4). All four founding provinces are now `onMap`.
11. **Each district's own room on the map; no pale square** (2026-11-10, branch `province-map-reach`). A province
   drawn as its district keeps the room the district asks for (`src/game/district-map.js`), so the road and the
   greens come round just outside the village: the Canton and the Dairy from 128 m to 66 m and 64 m, the Atoll
   84 to 70, Fondant 52 to 66 (it was being shrunk to fit). Holes keep their terrain (`chunkAt`). Its turf colour is
   painted over the whole province, which took away the pale square round each district. Road cuttings widen with
   the height they make up (no steeper than 1 in 5). Engine fixtures: world cases only, draws down 2 to 10. Adversarial review the same day: the province list
   holds each district's number (`mapReach`) rather than importing the districts (which had added 64 KB to every
   page), held to the district by a test; the holes' old ring is frozen (`holeReach`) and every hole's terrain chunk
   is pinned (`tests/fixtures/world-hole-chunks.json`); the province repaint is time-sliced (6 ms a frame);
   Polyfork ids are checked before they become a URL.

### Story places (for src/lib/story-places.js)

The RPG's `spots` lists name places in each district by these stable ids; never rename one.

| District | Gathering | Landmark | Business (keeper slot) | Also |
| --- | --- | --- | --- | --- |
| Fondant Hills | `green` | `landmark` (layer cake) | `tearoom` | hall: `bandstand`, where the village bake is judged |
| Windmill Canton | `mill-green` | `landmark` (windmill) | `stall` | windmills to stand by: `windmill-west`, `windmill-east`; water: `millstream` |
| Pink-Beak Atoll | `south-beach` | `landmark` (flamingo float) | `kiosk`, `arcade`, `lookout`, `tribunal` | hall: `tribunal`; water: `lagoon` |
| Lunar Dairy | `milking-green` | `landmark` (toy rocket) | `milkbar` | pasture: `pasture`, with creatures `cow-buttercup`, `cow-clover`, `cow-primrose` |
| Every generated district | `green` | `landmark` | `kiosk` | |

Places are `features` ({ id, x, z, r }; `solid` ones are walked round), buildings are `buildings` (a `label`
makes a business, `keeper: null` is its slot), creatures are `creatures`.

### Look development

Every province's look follows one process, written up in `docs/province-lookdev.md`: name the identity,
choose signatures that each have a district piece and a map piece, put the look in the district's data
(`look`, `follies`, `preview`), draw anything both views share from primitives (the district may not use a
model the map draws), test the placements, record engine fixture changes with their numbers, look at both
views at the three sizes, and get the owner's review before the visual baseline moves.

### Findings

- **The Border Crossing's road stopped at its border** (found in step 1, fixed in step 2). Between arrivals
  its lawn had no lanes of its own, so the lane from Pink-Beak Atoll reached the crossing and went no further.
- Checked and not a problem: the ground slopes along some borders and banks rise either side of a lane cut
  level through the hills. Neither is a seam; the test tells them apart.

### Decisions (Sam, 2026-11-08)

1. **A province owns its cast; the shared systems read it.** Each province's content says who is there
   (each resident's id, approved body, look and where they stand). One shared resolver in
   `src/people/registry.js` turns any province's cast into people with stable keys; the dialogue engine, the
   voice rules and the device's memory of what was said are shared. No province gets its own NPC system.
2. **A released cast is frozen.** Whether a pack is written by hand or generated at approval, once it is
   released its ids, bodies and looks never change (as `docs/monthly-provinces.md`, third round, point 1).
   A golden test pins each released cast.
3. **Creatures are their own kind, never companions.** Animals and insects may live in a province, as fixed,
   authored content (where they are, how they move, a simple reaction to the player or the weather, a part
   in a small authored activity). They are not citizens, not in the people registry, have no friendship or
   standing, never follow the player, and never join the RPG's companion system. Any words about them are
   strings like any other and follow the voice rules. They use the same Polyfork pipeline, stand-ins and phone
   budget as everything else.
4. **Every district has a landmark.** The province's oddity or proudest sight, the thing a player would
   photograph: required, never optional. A founding district's echoes its map landmark; a generated one takes
   the map's or its kit theme's. Same fit and tone as map landmarks (ordinary objects only, nothing sacred or
   ceremonial, no weapons), through the Polyfork pipeline with a stand-in, measured by the footprint tests.

## 7. Acceptance Criteria

- [ ] Pink-Beak Atoll is accessible from the world map and allows on-foot exploration.
- [ ] Roads crossing into and out of Pink-Beak Atoll match the shared terrain perfectly without visual tearing or height drops.
- [ ] The prototype utilizes `loadAssetModule` and `spawnAsset` exclusively for model loading.
- [ ] Automated tests confirm that all road nodes between open provinces are traversable and unobstructed by building footprints.
- [ ] `surveyor.jsx` includes a step to validate Polyfork asset viability prior to terrain approval.
- [ ] The engine falls back gracefully to primitive stand-ins if assets fail to load.
12. **The map a fifth smaller** (2026-11-10, branch `map-shrink`). `BLOCK` from 176 to 140 (before `MAP_SCALE`).
   Every hole is still played on the terrain under where it was laid out (`HOLE_BLOCK` and its kit's room, frozen;
   `chunkAt` on every POI and championship; pinned by `tests/fixtures/world-hole-chunks.json`). A place keeps at most
   `MAX_PLACE_REACH` (46 m) so its road, greens and championship stay in its block: of the kits, Tumbleweed and
   Midnight Shire are drawn a few per cent smaller, Upper Air and Chrome Commons about a third smaller, until their
   districts land. Measured from Polyfork's kit builder the same day: Dragons Lair (Cinder Parish), Easter Island
   (Far Shore) and Medieval Japan (Blossom Prefecture) build no place yet ("filling up"), so those three show
   stand-ins; their districts come first.
13. **Cinder Parish's own district** (2026-11-10, branch `frontier-districts`): a hot-spring village on a cooled
   lava field (`src/game/districts/cinder-parish.js`, `docs/province-lookdev.md`). The first frontier province to
   leave the generated plan, and the first of the three whose kits build no place yet (with Far Shore and Blossom
   Prefecture next). It keeps everything the plan released: the story ids, the six people (same seeds, new stands),
   their template words and dealt ties, the map's landmark. Drawn on the map as itself (`mapReach` 33). Found on
   the way: the map scattered any model with a nature word in its name, so a porch LOG cabin was strewn over the
   country like fallen timber (Marshmallow Lakes' too); buildings and benches are no longer scattered.
14. **The Far Shore's own district** (2026-11-10, branch `frontier-districts`): a breezy harbour at the edge of the
   map (`src/game/districts/far-shore.js`). The second of the three whose kits build no place yet; its kit's statues
   are sacred to the people they belong to, which the game's rules keep out, so the Shore is the windy northern
   beach to the Atoll's warm one. Same rules as Cinder Parish: the plan's ids, people, words and ties kept.
15. **Blossom Prefecture's own district** (2026-11-10, branch `frontier-districts`): a garden town in full bloom
   (`src/game/districts/blossom-prefecture.js`). The last of the three whose kits build no place yet. A garden
   town, not a shrine: nothing sacred. The grand cherry is measured in blossom (`season=spring`, added to
   `tests/fixtures/district-footprints.json` with qa/town-footprints.js), and the map's cherry blooms too. The
   scatter and the greens now also leave townhouses, farmhouses, glasshouses and a flowerpot house alone.
16. **Marshmallow Lakes' own district** (2026-11-10, branch `frontier-districts`): a lakeside summer camp
   (`src/game/districts/marshmallow-lakes.js`), in place of the campground kit. A district's giants are now marked
   (`giant: true`) and stay in the village: the map no longer strews them over the country or beside the greens
   (a pine cone the size of a tent in every field). Marked on the frontier districts; the founding four's map look,
   already approved, is unchanged.
17. **The Soggy Bottom's own district** (2026-11-10, branch `frontier-districts`): a fishing hamlet on the flats at
   low tide (`src/game/districts/soggy-bottom.js`), in place of the coral reef kit.
18. **Tumbleweed Territory's own district** (2026-11-10, branch `frontier-districts`): a sunbaked desert crossroads
   (`src/game/districts/tumbleweed-territory.js`), in place of the frontier town kit. No saloon, no jail, nothing
   that shoots.
19. **The Midnight Shire's own district** (2026-11-10, branch `frontier-districts`): a harvest village that keeps the
   night shift (`src/game/districts/midnight-shire.js`), in place of the Halloween kit. Cosy, not spooky: no graves,
   ghosts or witches. The jack-o'-lantern is measured with its goofy face lit (`tests/fixtures/district-footprints.json`).
20. **The Upper Air's own district** (2026-11-10, branch `frontier-districts`): a sky farm that grows the weather
   (`src/game/districts/upper-air.js`), in place of the salvage farm kit. A crossroads off centre, so one quarter is
   big enough for the Launch Field. The first frontier district built after the layouts were varied.
21. **The Grand Bleachers' own district** (2026-11-10, branch `frontier-districts`): a sports town where every day is
   match day (`src/game/districts/grand-bleachers.js`), in place of the stadium kit. The plaza ring as an oval: the
   running track round the Pitch. The first district with no water and a closed street (the track).
22. **Chrome Commons' own district** (2026-11-10, branch `frontier-districts`): a tidy town of tomorrow where everything
   runs on time (`src/game/districts/chrome-commons.js`), in place of the transit arcology kit. A main street that
   runs up the town, not across it. With it every frontier province has its own district.
23. **The season's fairs, four fields of their own** (2026-11-10, branch `fairs-and-founding`): the Autumnal
   Festival, the Winter Revels, the Spring Faire and the Summer Fete, each drawn on the map as itself
   (`FAIRS` in `src/game/district-layout.js`). One field per season, the same every year, with that year's people.
   They keep the farm's room on the map, so no fair hole moves. Every built-in province and fair is now hand-made;
   only a monthly arrival's district is generated, so the generated plan's checks use a sample arrival.
24. **Paths that join up** (owner, 2026-11-24, PR #350): street ends run into their greens, and each gate's way in
   runs on to the nearest path (`gatePathPoints`). The Lost Property's east gate moved to 100°.
25. **Footpaths, not concrete** (owner, 2026-11-24, PR #353): every district path is drawn as a trodden footpath
   (`src/game/district/footpath.js`): smoothed, gently meandering, a ragged edge and a worn middle. Corners are
   rounded only within 2 m, so a path keeps to its street. The city districts (Chrome Commons, Gate Seven) keep
   paved paths (`look.paths: "paved"`) with only the rounder shape. Greens are lawns of their own irregular shape;
   ice rinks keep their discs. High contrast keeps plain bands and discs.
26. **The world map follows** (owner, 2026-11-24 and 2026-11-25, PR #354):
   - The greens beside the road are lawns of their own shape (`LAWN` in `src/game/overworld/constants.js`), with no
     dark outline: a deeper collar toward the edge and a soft fade into the grass. They stay inside the verge.
   - The road's verge wanders gently; the road's own top keeps its width.
   - A district on the map draws its patches, lawns and every path (`districtWays`) over its ground as on foot,
     instead of colouring them into the map's ground cells.
   - Greens no path reached get a short drawn footpath (`greenPathPoints`), clear of buildings, solid props, the
     landmark and the water: ten greens in ten districts (Lunar Dairy's pasture is met at its fence by a path already). Windmill Canton's green already sits on its
     shore path. The Midnight Shire's giant luminaria moved 2.6 m west to clear the way (owner, 2026-11-25), and the lane's
     lamps keep off that path, so two lamps and their string lights moved east along the lane.
27. **Nothing stands on a drawn path** (owner, 2026-11-25): a sweep of every district for props on its drawn ways.
   - The way in from a gate goes to the nearest path it can reach without running through anything that stands
     (`standingIn`): before, ways ran through benches, a parasol, a pine and a beacon. Where the straight way would
     cross something big, the gate carries its own bend (`way`): Fondant Hills' north gate round the layer cake,
     Last Tuesday's east gate south of the Time Core. Greenery is kept off ways in (`greenery`'s `clear`) at
     Marshmallow Lakes' west gate and Tall Timbers' east gate.
   - A street's lamps keep off every other street, and off their own where it bends back past itself.
   - Props moved off their paths: Fondant Hills' cupcake, Far Shore's deck chair, the Grand Bleachers' clock post,
     Pink-Beak Atoll's north and east benches, east parasol and giant beach ball, Gate Seven's giant trunk, Mistletoe
     Flats' snow shovel, The Lost Property's bench, glove and suitcases, Sweater Weather's giant yarn ball and grain
     sacks. Signposts at three gates stand further out or on the other side (`sign`). Last Tuesday's north lane now
     starts beside the log benches, the Midnight Shire's south gate lane bends round its giant pumpkins, Sweater
     Weather's lane up to the fold stops at the fold's gate, and The Lost Property's platform lane starts at the
     square's edge. The Moonlit Green's lantern ring leaves a gap for its path. A path to a fenced green is not drawn
     when a path already runs up to its fence (Lunar Dairy's pasture).
   - Lamps, string lights and greenery placed around those moved with them (listed in the commit).
   - On purpose and kept: signposts where a lane ends or at its edge, Sweater Weather's fold gate, The Lost
     Property's platform, Windmill Canton's footbridge, the candy-cane arch, the runway tile, crabs on the beach.
   - `tests/district-path-clearance.test.js` keeps it so (solid props and follies; decor is not checked).
