# Handoff: generator version 4, hazards and new hole forms

2026-11-20, refreshed 2026-11-21 against `main` at `5567761` (the province calendar, #272 and #273, and the own-model loader, #262 and #269), and brought into the repo on 2026-11-22. For a new peer session. The planning doc hazards-holes-handoff is the same text.

**The owner's goal:** "the ultimate putt putt golf game". That means a wide variety of holes, using the new hazard models and new hole forms, as **generator version 4**.

## Read first: three things the owner must decide before building

1. **When version 4 ships.** Monday 23 November (the contest submission) is not realistic for the whole of version 4:
   - **Version 3 has to stay buildable, and that machinery does not exist yet.** `src/game/version.js` says only the current version can be built today. Versioned generations (`docs/generator-review.md`, Phase 1) were estimated at two to three days, and were punted before launch.
   - **On top of that:** six new physics hazards, new forms, mockups and the owner's approval, measured beat costs, the hole-book rebuild (about 2 h 40 min last time, through `BOOK_THROUGH` 2029-12), the full suite (about an hour) and `qa:courses`.
   - **A released version is frozen.** Whatever ships as version 4 can never change; later additions would be version 5.
   - **Recommended:**
     - **For Monday:** ship the **re-skins on version 3**. They change no hole and no par (see below), so they need no version bump and are low risk.
     - **Version 4 complete before the Base44 downgrade on 5 December**, because GitHub sync goes with the downgrade. That leaves about two weeks for the full version, mockups first.
2. **Which holes become version 4.** Phase 1's rule as written pins each world hole to the version in force when its tier was first offered. Under that rule, the founding provinces stay version 3 for good, and version 4 reaches only new dailies, monthly arrivals and new tiers.
   - **Recommended, since the beta is one week old:** every hole moves to version 4 at the switch.
   - Version 3 stars stay in each player's totals, stamps and unlocks, so nothing earned is lost.
   - A place's best score on version 3 shows as its old course, and its version 4 record starts fresh.
   - Old challenge links still open their version 3 holes.
   - The owner decides. Ask what a player sees at the switch (a Gazette line, a note on the map).
3. **Mockups first.** Prepare a variety sheet for approval before any building:
   - every new form and hazard seen from above, plus 3D frames of each in a hole;
   - a few whole holes showing how forms and hazards combine.

## The models

- **Where they are:** on `main`, in `models/hazards/` (with the props batch in `models/props/`).
  - `models/` is the library (sources, renders, previews). It is not served, and lint ignores it.
  - The folder has 13 `.mjs` modules, each with a hero render and a course-view render.
  - Open `preview.html` with `node serve.mjs`. The README explains the rest.
  - **No hazard is wired into the holes yet.** Cut the hole branch from the latest `main`.
  - The owner's originals are in `C:\Users\svela\OneDrive\Documents\Puttlandia\Models\hazards-batch-1`.
- **Briefs:** `docs/models/brief-hazards.md` (the contract), `docs/models/brief-hazards-refine.md` (the second pass) and `docs/models/model-gaps.md`.
- **Scale:** every model is in **course units**. Place them **1:1, with no fit or rescale**. The ball is 0.56 across and the rails 0.5 tall.
- **What the modules export:**
  - `createAsset(opts)`, also the default export;
  - `rig`: hinge, slide or `spin`;
  - `params`, including size knobs;
  - named faces (`*-face`) for canvas textures;
  - **anchors**: empty Object3Ds at the points the physics needs.

### Checked 2026-11-20 (in Node, three.js 0.180.0, a 0.56 test ball)

Every model builds, uses one material, is under budget, has all its rig groups, anchors and named faces, and clears every opening it should.

| Model | Rig | Anchors and knobs | Checked |
| --- | --- | --- | --- |
| `drawbridge-castle` | `bridge` x [0, 90], `portcullis` slide y [0, 1.3], `flag-left`, `flag-right` y | `anchor-in` (0, 0.28, 0.80), `anchor-out` (0, 0.28, -0.80); `banner-face` | Deck flush (top 0.16 including the kerbs). A ball clears the tunnel and the deck at x = 0 and ±0.45 |
| `big-mouth-frog` | `jaw` x [0, -38], `eyelids` slide y | `anchor-mouth` (0, 0.28, 0.75) | Open: clear at x = 0, ±0.4 and ±0.6. Closed: blocks. Tongue top 0.034 |
| `pick-a-tunnel` | none | `anchor-door-1/2/3` at x = -1.95, 0, +1.95 (moving with `span` 5 to 7); `door-1/2/3-face` | All three clear |
| `pendulum-gate` | `pendulum` z [-40, 40], pivot (0, 3.55, 0); `hour`, `minute` z; `cuckoo` slide z; `cuckoo-door` y | `span` 5.4 to 7.2 (the posts' inner faces); `clock-face` | Bob 1.3 across, bottom at 0.06 at rest and 0.46 at ±40, so **it blocks a ball across its whole swing**. It never touches the frame |
| `loop-de-loop` | none | `track-00` to `track-31` (the ball's centre path), `anchor-in` (-0.7, 0.28, 2.2), `anchor-out` (0.7, 0.28, -2.2) | Every track point sits 0.28 off the track |
| `turntable` | `disc` spin y | radius 2.1; top 0.04 | Flush |
| `big-magnet` | `magnet` spin y | pedestal 1.0 across | |
| `pop-up-board` | `board` slide y [0, -0.62] | `board-face`; 2.0 wide | Down = below the turf |
| `turnstile` | `arms` spin y | `style` maypole or gear; `arm` 1.6 to 3.0 | The bar is at ball height, y 0.08 to 0.30 |
| `updraft-fan` | `blades` spin y | 1.8 across, 0.35 tall | |
| `lawn-sprinkler` | `head` spin y | `nozzle-1`, `nozzle-2` | Stands outside the rail |
| `wave-machine` | `paddle` x [-22, 22], `crank` spin x | `spout` (0, 0.60, 1.05) | Nothing beyond the housing's front lower than 0.58, so it sits over the rail |
| `flume-run` | none | `inner` 1.2 to 1.8, `length` 1 to 6, `walls` both, left or right; `piece` straight, mouth, outflow or log; `anchor-in`, `anchor-out` at the ends | The inside width matches `inner` at every setting |

## What each one does in the holes

All are deterministic on the world's clock, like `src/game/mechanisms.js`. Each timed one gets a tell `TELL_LEAD` before it changes.

### Re-skins: the physics already exists; only the drawing changes (the Monday candidates)

These change no hole and no par. Check that with the golden holes, unchanged: if a golden hole moves, it is not a re-skin.

| Mechanism or wall | Model | Notes |
| --- | --- | --- |
| `attractor` | `big-magnet` | Turns slowly to face the ball |
| `spinner` | `turnstile` | `arm` = `m.arm`. `style: gear` for Windmill Canton, `maypole` for the Spring Faire, `gear` elsewhere. Spin from `spinnerAt` |
| Timed walls, Mexican Wave | `pop-up-board` | `board` is 0 when up and -0.62 when down. The tell is a small rise and dip |
| `wind` (Upper Air updraft) | `updraft-fan` | |
| `wind` (Summer Fete sprinklers) | `lawn-sprinkler` | Stands outside the rail; the water comes from the nozzles |
| `current` (Atoll Wave Machine) | `wave-machine` | Stands outside the rail, facing across the lane. The paddle follows the current's swing; water pours from `spout` |
| `conveyor` (Tall Timbers Log Flume) | `flume-run` | `inner` = the conveyor's `w`, `length` = its `d`, `walls` on the lane's side. In a re-skin, the flume must draw over the beat's existing `wall()` and not replace it, or the physics changes. Replacing it is a version 4 change |
| `rover` | Polyfork `tumbleweed-077954` | |
| `launcher` | Polyfork `geyser-cone-2b5033` | |
| Forge Bellows | Polyfork `leather-forge-bellows-7f6d42`, plus `windsock-d5df79` for the tell | |

### New hazards: new physics and a new beat each, with costs measured like the rest (version 4)

1. **Drawbridge.**
   - A moat (water) runs across the lane in front of the castle.
   - The bridge is down for a share of each period. While it is down, it is a dry pad over the moat into the tunnel.
   - While it is up, the gateway is a wall and the moat is water.
   - The portcullis moves with the bridge.
   - The tunnel runs from `anchor-in` to `anchor-out`; the castle is solid either side of it.
2. **Big-mouth frog.**
   - The mouth is open for a share of each period.
   - A ball that reaches `anchor-mouth` is swallowed into a **pipe** and comes out further down the lane or in a later section.
   - While the mouth is closed, the lips are a wall.
3. **Pick-a-tunnel.**
   - Three pipe mouths sit at the door anchors, each with a **fixed** exit (never random, so the robot can rate the hole).
   - The façade is a wall between the doors and on either side of them.
4. **Pendulum.**
   - A mover: the bob is a disc 0.65 in radius at x = 3.55·sin θ, where θ(t) = 40°·sin(2πt / period).
   - It always blocks, since its bottom never rises above 0.46. Use `collideMovers`'s pattern.
5. **Loop-de-loop.**
   - A pipe with a speed gate.
   - A ball arriving at `anchor-in` faster than a threshold is carried along `track-*` and leaves at `anchor-out`, keeping a share of its speed.
   - A slower ball climbs part way, rolls back and comes out of the entry.
   - The loop is solid everywhere but its track.
6. **Turntable.**
   - A new mechanism: while the ball is on the disc, it is carried by the disc's turning (tangential, ω × r), so a straight putt curls.

### New forms (version 4)

The owner wants new forms as well as hazards, for a wide variety of holes.

**What exists today:**
- 12 blueprints (`LAYOUT_IDS` in `src/game/generator.js`: promenade, bank, divide, plaza, leap, funnel, gate, culdesac, dogleg, lagoon, chicane, switchback);
- shaped routes from course pieces (`docs/course-pieces.md`, `src/game/beats.js`);
- the championship.

**Version 4 candidates already planned** (`docs/generator-review.md`, item 14): slopes (a deterministic tilt field shared by the physics and the caddie), non-rectangular lanes, and a composed signature feature per layout instead of random scatter.

**Also worth proposing on the mockup sheet,** as quintessential mini golf:
- banked curves and bowls (a volcano or cone green);
- tiered greens with drops;
- split fairways with a risk/reward short way;
- island greens reached by bridges;
- pipe networks between sections;
- holes built around one hero hazard (the castle, the frog, the loop).

**Rules:**
- Layout lists are per version and append only within a version. A new blueprint goes into version 4's list, never version 3's.
- Every form is played and rated by the robot with the real physics, and measured in the cost table like everything else. Nothing is placed by hand.

**Priority if time runs short:**
1. The re-skins (version 3, no hole changes).
2. Version machinery (Phase 1), then drawbridge, frog, pick-a-tunnel, pendulum.
3. New forms.
4. The loop-de-loop and the turntable.

## Code to change

- **Version machinery first** (`docs/generator-review.md`, Phase 1):
  - `generateHole(seed, { version })` dispatches to the right version;
  - version 3 is frozen beside version 4, loaded with `import()` only when an old hole or link asks for it;
  - physics follows the hole, so a version 3 hole plays with version 3 physics;
  - a mode-to-version table;
  - a golden test for every live version;
  - `versionForLink` already exists.
- **Hole books carry their version** (`src/lib/hole-book.js` refuses a book from other code). Keep version 3's books for version 3 holes and build version 4's. Check whether the frozen version 3 books are enough to serve every version 3 hole without its generator at runtime. That would be cheaper, but physics still has to follow the hole.
- **Wiring in a hazard model: the same-origin loader already exists** (#262; AGENTS.md, "The owner's hand-made models").
  - The module is in `models/hazards/<name>.mjs`; `npm run models:sync` copies it to `public/models/<name>.mjs`.
  - Ask for it as `own-<name>` (`ownModelUrl` in `src/game/polyfork.js`).
  - Add its line to `public/models/README.md`. `tests/own-models.test.js` and `tests/compendium-keepsakes.test.js` check the served copy and its line.
  - Do not build a second loader.
- **Keep every stand-in.** A hole must stay complete and playable with no models at all (AGENTS.md, and the engine harness's "a Polyfork that never answers").
- **Files:** `src/game/hole/devices.js`, `src/game/hole/models.js`, `asset-manifest.js` (the hazards' models), `mechanisms.js` and `physics.js` (the new kinds), `beats.js` (the new beats), `beat-costs.json` (measure them), `composer.js` (the budget).
- **The props' wiring is merged** (#270, `props-wiring`, and the companion wear, #274). They touched `public/models/` and `src/game/polyfork.js`; cut from the latest main.

## Working alongside the province calendar (merged 2026-11-21, #272)

The plan is planning doc province-calendar-plan; in the repo, `docs/monthly-provinces.md`, "The calendar".

- **It is on main, so cut the hole branch from main and nothing else needs rebasing.**
- **What it changed:**
  - Three built-in frontier provinces open at launch (30, 60 and 90 stars).
  - The other eight arrive monthly from 1 December 2026.
  - Before its month, a built-in is still in `allProvinces` (`arrived: false`), so the hole book, `getWorldHole` and `hole-jobs` find all its holes as before.
- **The hole jobs are pinned.** `tests/fixtures/frontier-hole-jobs.json` holds every built-in province's frontier depth, pars, terrain, theme and chunks, and `tests/province-calendar.test.js` checks them at five dates.
  - Making different holes from those jobs (version 4) is fine.
  - **Do not change the job inputs** in `src/lib/world.js`: `holeSlot`, `depth`, `frontierDepth`, `targetParFor`, `chunkAt`, `holeReach` and the seeds (`poi.id`).
  - If the hazard work truly needs a job to change, flag it to the owner rather than doing it.
- **Tall Timbers arrives 1 December** (00:00 UTC, 4 pm Pacific on 30 November). If version 4 is live by then, its holes should be version 4 from its first day.
- **Ownership:**
  - **This session:** `src/game/*`, `src/lib/province-courses.js`, `src/game/hole-book/`, `src/game/version.js`.
  - **The calendar's files:** `src/lib/world.js`, `src/lib/world-progress.js` (`kept`), `src/lib/world-store.js`, `src/lib/approved-terrain.js`, `src/lib/surveyor.js`, `src/lib/border-news.js`, the desk calendar panel, `docs/monthly-provinces.md`, and AGENTS.md's world section.
  - **The M7 session:** `src/rpg/compendium/*` and `src/lib/chapters/packs*`.
- **This session is for holes only.** Refinements to the models come from the models session.

## The owner's decisions so far

- **Decided (2026-11-20):** regenerate the holes with better hazards and updated layouts.
- **Decided (2026-11-20):** this is generator version 4. Version 3's holes keep their stars, and old challenge links and saved rows still open their own holes.
- **Open:** the three questions at the top.

## How the owner works (project preferences)

- Work on a branch cut from the latest main. Rebase if another peer merges first; the owner will say so.
- Adversarial review and security hardening before merging.
- Run the full test suite, including the long hole-making tests, before merging. Then run `npm run qa:courses` (atlas sheets, histograms, difficulty curve, phone timing).
- **Engines:** a deliberate change to what an engine draws records new fixtures and a baseline, and the commit says so.
- The owner reviews through screenshots and local runs, not by playing.
- Tone: whimsical, nothing sharp or scary.
