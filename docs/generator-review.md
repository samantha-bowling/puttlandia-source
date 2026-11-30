# Hole generator review and plan

Reviewed 2026-11-06 on branch `generator-review`, cut from `main` at `0ee340b`. Covers `src/game/generator.js`, `caddie.js`, `physics.js`, `rng.js`, and the callers that choose seeds (`src/lib/holes.js`, `getWorldHole` in `src/lib/world.js`, `generateWeeklyTourHoles` in `src/lib/i18n.js`). No code has changed yet; nothing here alters a hole.

The question asked: can this generator serve every hole for the lifetime of the game, on the player's device, with no server behind it?

## 1. Verdict

The core is sound. Seeded integer RNG, `+ - * / sqrt` only, a deterministic Dijkstra with fixed tie-breaks, and a robot that actually plays every hole with the real physics before anyone sees it. In 600 measured holes nothing fell back to the empty lane, 88% passed on the first try, and the weekly challenge links round-trip correctly over three years of weeks.

What it is not yet is **durable**. A hole is a pure function of the seed *and of the current code*. Nothing pins a hole to the code that made it, so any change to the generator, the caddie or the physics silently rebuilds every past and future hole, including holes players have already earned stars on and holes inside challenge links they have already sent. `GENERATOR_VERSION` is only a telemetry key today; nothing reads it to rebuild an old hole. That is the one problem that matters for "the lifetime of the game", and it should be solved before launch, because launch is the last moment when changing every hole costs nothing.

Second, par is noisier than it looks: deterministic, but for about half of holes a different set of robot dice would give a different par.

## 2. What was measured

Probe of 600 holes (`PROBE-0..599`, layouts in rotation), Node on the review sandbox (a desktop-class CPU; expect a mid-range phone to be roughly 5 to 10 times slower).

| Measure | Result |
| --- | --- |
| Time to generate and rate one hole | p50 11 ms, p90 25 ms, p99 59 ms, max 108 ms |
| Tries needed | 1 try: 527, 2: 49, 3: 11, 4: 7, 5: 4, 7: 2. Fallback lane: 0 |
| Par mix | par 2: 154, par 3: 243, par 4: 175, par 5: 28 |
| Slowest layouts | lagoon 21 ms, dogleg 18 ms, chicane and culdesac 17 ms (dogleg needs 1.6 tries on average) |
| Today's daily plus weekly tour, cold | 115 ms |
| A world POI tier, cold (up to six holes generated to find a par in range) | up to 197 ms; all 144 world holes 4.3 s |
| World holes whose par misses its tier's range | 1 of 144 (`blossom-prefecture:0` tier 3 is par 3) |
| **Par stability**: same hole, rated again with five other sets of 20 club rounds | **33 of 60 holes got a different par from at least one set** |
| Club averages within 0.1 of a par rounding boundary | 158 of 600 |
| Mirror remix holes with bumpers, re-rated as mirrored | par differs on 7 of 19 |
| Weekly challenge links, 157 weeks from 2026 | 0 mismatches |
| `npm test` (holes and game suites) | 36 of 36 pass |

## 3. Findings

Ordered by consequence over the game's lifetime.

### F1. Holes are not pinned to the code that made them (critical)

- Any edit to a blueprint, `PHYS`, the caddie's constants, the obstacle pool, or the order of `rng()` calls changes which hole a seed gives. That is documented, and the remedy given is "bump `GENERATOR_VERSION`". But bumping it changes nothing for players: there is no old generator to fall back to.
- **Adding a blueprint changes almost every hole.** `pick(choose, allowed)` indexes into `LAYOUT_IDS`, `layoutForDate` deals packs sized `LAYOUT_IDS.length`, and `getWorldHole` shuffles `LAYOUT_IDS` per province. A twelfth blueprint reshuffles every past and future daily, every world hole, and every plain-seed duel. `AGENTS.md` says "to add variety, add a blueprint; nothing else needs to know about it", which reads as safe and is the opposite.
- Consequences after a change: a world hole a player 3-starred is now a different hole with a different par (stars stay; the hole they earned them on is gone); a challenge link sent last week opens a different hole than the target was set on; a remix or hole best in the save is compared against a different hole; yesterday's daily, reopened by link, is not yesterday's hole.
- **Physics is shared between rating and play.** A feel tweak to friction or restitution changes how every hole plays, so every par in the game becomes stale at once, including ones the generator would not regenerate.
- There is no golden test. `tests/names.test.js` pins the name lists with a launch hash; nothing equivalent pins holes, so an accidental change passes every test.

### F2. Par is a coin flip for about half of holes (high)

Par is the average of 20 club rounds plus 0.2, rounded. The spread of a club score is about one stroke, so the average carries a standard error around 0.2 to 0.25 strokes, and a quarter of holes sit within 0.1 of a rounding boundary. It is still the same par for everyone (the dice are seeded), so this is not a fairness bug between players. It is a quality bug: par is partly luck of the dice, and it will feel off on the holes where the dice ran hot or cold. It also makes telemetry tuning harder, because the error in par is as large as the effects the telemetry would be looking for.

### F3. Reduced motion plays an easier hole than was rated (high)

The engine steps with `stepWorld(world, { animate: !reducedMotion })`. With animation off, every windmill's `bladeAngle` stays at 0, and `windmillOpen(0)` is true: **the windmill is permanently open**. Sliding bumpers stand still at their centre. 19 of 120 sampled holes have a windmill and 46 have a windmill or a bumper. Players using reduced motion get easier holes, earn stars against a par set for the moving version, and their telemetry is folded into the same rows as everyone else's.

### F4. The mirror remix keeps the unmirrored par (medium)

`mirror` flips the finished hole after it has been rated and keeps its par. Mirroring is not exact (a bumper still starts its sway toward +x), and on 7 of 19 mirrored holes with bumpers the re-rated par differs. The robot has also never confirmed the mirrored hole can be finished; in this sample it always could.

### F5. The robot's timing does not sample the hole the way players meet it (medium)

- The pre-round warm-up is 5 to 64 ticks. A windmill quarter turn is about 45 ticks, so that is fine for windmills, but a bumper's full sway is about 180 ticks at speed 1, so the robot's first stroke only ever sees about a third of the bumper's cycle.
- Between strokes the robot waits 11 ticks (0.18 s); a person takes several seconds. Phase at each stroke is therefore correlated with the previous stroke in a way no player experiences.

Both push par in a direction nobody chose. Small per hole, but systematic per layout.

### F6. Smaller correctness items (low)

- **Fallback path invents a par.** If even the empty lane fails rating, `build` returns `par: 3` by hand, against the rule that par is never hand-written. Not reached in testing, but it is the code that runs when everything else has failed.
- **Bumpers can sweep the cup.** A feature bumper may stand `radius + 0.9` from the cup and slide up to 1.35 either way, so its beat can cross the cup. Possibly intended as a hazard; worth deciding and testing either way.
- **A ball can come to rest inside a windmill's tunnel** (`obs.inside` stays true while stopped). The next putt leaves through the mill body. Needs a test.
- **The maths guard has gaps.** It bans `Math.pow` but not the `**` operator (same last-digit risk), nor `Math.expm1`, `log1p`, `sinh`, `cosh`, `tanh`, `fround`. It only scans the three `src/game` files, not `holes.js`, the hole half of `world.js`, or the calendar in `i18n.js`, which all feed seeds and options.
- **`hashString("")` equals `hashString("puttlandia")`.** Harmless today; a trap for any future caller that hashes an empty field.
- **Shared arrays from the cache.** `generateHole` returns a shallow copy, so `obstacles`, `walls` and the rest are the cached objects. The engine copies them in `createWorld`, so nothing mutates them today; one careless caller would change the hole for the rest of the session.

### F7. Cost on phones (medium, grows with the world)

Generation runs on the main thread when a hole is asked for. The worst desktop cases (a world tier, 197 ms; today's daily plus weekly, 115 ms) suggest one to two seconds of frozen UI on a mid-range phone, and the world will only get bigger. The work is pure and deterministic, so it can move to a worker and its results can be cached on the device without any risk of disagreement.

Where the time goes, from reading the code: `advise` builds a full `cloneWorld` (re-mapping walls, blocks and water) for every candidate shot and every miss direction, and `furnish` runs a complete `surveyHole` after every scattered obstacle to check the route.

## 4. Plan

The organising idea: **every hole carries the version of the rules it was made under, and every version stays playable forever.** Then all the quality fixes below can be made once, as version 3, and never again break anything.

### Phase 0. Safety net (no hole changes; do first, about a day)

1. **Golden holes test.** Pin a hash of the generated output for a fixed set: 400 dailies from 2026-11-01, 60 weekly holes, every world POI tier, 50 plain duel seeds, the entry hole, one of each remix. Same pattern as the names launch hash. Any change to any hole fails `npm test` with the seeds that moved.
2. **Widen the maths guard** to `**`, `expm1`, `log1p`, the hyperbolics and `fround`, and to every file that decides a seed or option (`holes.js`, the hole section of `world.js`, the calendar).
3. **Add `v` to challenge and hole links, and to every save row that refers to a generated hole** (bests, world stars, challenges received). Missing means 2. Written now, read in Phase 1. This is cheap only while no links exist in the wild.
4. **Fix the `AGENTS.md` blueprint line** to say that adding a blueprint changes almost every hole and needs a new version.

### Phase 1. Versioned generations (the lifetime fix, about two to three days)

1. Build the version machinery now and ship version 3 as its only entry at launch (`src/game/gen/v3/`: generator, caddie, the physics constants and step, layout list). `generateHole(seed, { version })` dispatches. Later versions sit beside it; superseded ones are loaded with `import()` only when an old link or an old world hole asks for one, so they cost nothing on a normal visit. Version 2 is not kept.
2. **Physics follows the hole.** The engine plays a hole with the physics of its version, so the hole plays as it was rated. Shared feel changes (camera, effects, input) stay outside the versioned code.
3. **Decide which version each mode uses, by rule, in one table:**
   - Daily and weekly: by date (`GENERATIONS = [{ version: 2, from: ... }, { version: 3, from: <launch date> }]`). Yesterday's daily is always rebuilt by yesterday's rules.
   - World holes: by the version in force when the POI's tier was first offered to anyone, recorded per province in code (append-only, like the frontier). Stars then always refer to the hole that earned them.
   - Links: the `v` they carry.
   - Plain seeds with no `v`: the current version.
4. **Layout lists become per-version and append-only within a version.** A new blueprint ships in the next version, never into an existing one.
5. Golden test covers every live version.

### Phase 2. Version 3: correctness and par quality (about three to four days, one bump)

Everything that changes holes goes in together, so there is one bump, ideally before the contest launch.

1. **Reduced motion** (needs a decision, see section 5). Recommended: keep the physics animating; under reduced motion draw the windmill's blades still and show the shutter state with a steady open/closed signal, and draw bumpers in their true position without easing. The hole then plays as rated for everyone.
2. **Rate the remix that is actually played.** Apply `mirror` before rating, inside the retry loop, so the mirrored hole is proven and gets its own par. Same for any future remix.
3. **Steadier par.** Rate with 20 club rounds; if `average + grace` is within 0.3 of a rounding boundary, play 40 more and use all 60. About a quarter of holes pay the extra cost. Target: fewer than 10% of holes change par under a different set of dice (measured in QA, not just asserted).
4. **Robot timing.** Warm-up drawn across the longest moving cycle on the hole (about 180 ticks), and a pause between strokes drawn from a realistic range (about 2 to 6 seconds of ticks) instead of a fixed 11.
5. **Fallback** becomes a fixed, hand-drawn lane whose rating is checked by a test, like the entry hole. No invented par.
6. Decide the bumper-over-cup rule and test it; fix the ball-at-rest-in-tunnel state; deep-freeze cached holes in development builds so a mutation throws.

### Phase 3. Speed (about two days; no hole changes)

1. **Rate in a worker.** A module worker (Vite builds it as a static file, so it works on the Free plan) generates and rates; the page asks for holes by `(version, seed, options)`. The menu and map never stall.
2. **Cache finished holes on the device**, keyed by version, seed and options (a hole is about 2 KB; keep the last few hundred). Safe because the output is deterministic; the golden test guards it.
3. **Make the robot cheaper**: build the static collision geometry once per hole and copy only the ball and moving obstacles per trial; check new scatter obstacles against the route by re-flooding only when the obstacle's footprint touches a routed cell. Profile before and after; target at least 2x on `rateHole`.
4. **Warm ahead on idle** (the loading plan's warm-up ladder): tomorrow's daily after midnight UTC approaches, the next tier on the map.

### Phase 4. Better holes (ongoing, each step a new version)

1. **Ask for a par, get it.** `generateHole(seed, { targetPar })` steers scatter count and density toward the tier instead of `getWorldHole` generating up to six holes and picking the nearest. Faster, and no off-tier holes.
2. **Interest checks in the robot.** Flag holes where the pro aces by aiming at the cup, where the risky route never pays (so a layout's choice is fake), or where one obstacle decides every round. Reject or reweight in the next version; report all of it in `npm run qa:holes`.
3. **Calibration from telemetry.** Per `layout@version`, compare players' strokes with par. Use it to set `PAR_GRACE`, the club player's spread, and per-layout weights for the next version. Never to change a hole that exists.
4. **New blueprints**, now that adding one is safe.

## 5. Decisions

Settled 2026-11-06:

1. **Freeze, starting with the launched version.** Nothing before launch is kept: version 2 is preview-only and is deleted, not frozen. Version 3 ships at contest launch as the first frozen generation, and every later version (4, 5, ...) is added beside it without changing a version 3 hole. Links and saves with no `v` mean version 3.
2. **Reduced motion:** obstacles keep moving in the game logic; under reduced motion they are drawn still, and the windmill shows a steady open or closed signal.
3. **Version 3 lands before contest launch**, carrying every Phase 2 change.

Still open:

4. **Bumpers across the cup.** In 1,100 sampled holes, 5 had a sliding bumper whose beat passes over the cup itself (it can sit on the cup or knock away a ball as it arrives), and 26 more slid within about a metre of it. Recommended: forbid the first in version 3, keep the second as a deliberate guard on the approach.

## 6. Suggested order against the contest window

Week 1: Phase 0 and Phase 1. Week 2: Phase 2 as version 3, then `npm run qa:holes` and a look at the pictures. Phase 3 alongside or straight after; it changes no holes, so it can land any time. Phase 4 after launch.

## 7. Hole quality: variety, sense, playability, par

Looked at on 2026-11-06 from `npm run qa:holes` (365 dailies from 2026-11-06, the 28-day picture sheet, six of every layout) plus targeted probes.

**Playable: yes.** Every hole is finished by the robot 21 times; 0 emergency lanes in a year; 0.23% of robot rounds reach 9 strokes.

**Par: right on average for the robot, often wrong for a person.**

- The robot is a weak planner. It follows the grid route and lays up to the farthest point it can see, so on any hole with something near the line it plays one stroke per leg plus putts. It never tries a bank or a curl round an obstacle at the cup. The QA brute force finds the fewest possible strokes 2 or 3 below par on 40 of 61 holes.
- Two daily holes in the next four weeks show it. 2026-11-23 "Passport Control" is a wide gap with a gnome in front: a person would expect par 3; the robot needs 4.5, so par 5. 2026-12-02 "Main Street" is an open lane with three flamingos: 113 of 2,057 straight shots from the tee go in, the robot's rounds range from 1 to 7, and par is 5.
- QA's "second opinion" uses the same caddie advice with different dice, so it cannot catch a planning weakness. Nothing in QA compares par with people yet.
- In the other direction, the robot's hands (about 2.5 degrees off line, 8% off pace) are probably steadier than a thumb on a phone. The two errors partly cancel, by luck, and by different amounts on different layouts.
- Some holes are mostly luck: flamingos return 118% of the ball's speed, and a flamingo sitting on the natural line turns a putt into pinball (the 1-to-7 spread above). Daily events add up to four extra copies of the day's obstacle to the scatter pool, which makes this worse on Flamingo Wednesday and Carnival Saturday.

**Variety: enough for the first weeks, thin over months.**

- Every hole is a flat rectangle, roughly 7 to 10 m by 12 to 20 m, tee at the bottom and cup at the top. Eleven layouts, most of them one or two walls plus scattered props. The scatter is random rather than composed, so many holes read as "the same lane, different clutter".
- The rota repeats a layout every 11 days, and can put the same layout on two Mondays running (2026-11-16 and 2026-11-23 are both "Passport Control"). Each layout has only three or four titles.
- Missing classic mini-golf ingredients: slopes and contours (the biggest one), lane shapes other than a rectangle, a raised or island green, tubes or tunnels between sections.

**Recommended additions to version 3 (before launch):**

1. A better caddie: from each lie, try a fan of directions and paces including banks and curls round obstacles, judge each by a few noisy trials, and score by expected strokes to finish. The robot's best line then matches what a person sees. Rating cost rises several times, which makes the worker and cache in Phase 3 a launch requirement, not an optimisation.
2. A luck check: reject holes whose club rounds spread too widely, or where a bouncing obstacle sits on the natural line close to the tee or cup. Cap the daily event's extra copies at one beyond its promise.
3. A human calibration pass before freezing: Sam and a few testers play about 30 holes across all layouts; set the robot's aim and pace spread so its average matches theirs. The save's per-layout telemetry already records what is needed.
4. More titles per layout, and the rota avoids repeating a layout on the same weekday in consecutive weeks.

**After launch, as version 4:** slopes (a deterministic tilt field the physics and caddie can share), non-rectangular lanes, and a composed signature feature per layout instead of random scatter.

## 8. Playtest, feedback and the difficulty curve

Agreed direction 2026-11-06: real testers calibrate the robot before version 3 is frozen; fewer feedback prompts; each province gets one or two boss holes.

**What the code does today.** Every round is folded into one telemetry row per `layout@version` (strokes, strokes against par and against the robot, time, water, resets). Per-layout rows are enough to calibrate the robot's hands, but not to judge one particular hole. The result sheet asks two questions after every hole, and those answers are filed per layout *without* the version (`play.jsx`, `recordAnswer(save, hole.layout, ...)`), so they mix generations. A guest's rows never leave their device; only signed-in players' rows reach the surveyor's office.

**Tester pack.** A hidden link (`/play?mode=testpack`) serving the same 33 holes to everyone: three per layout, chosen to cover easy and hard pars, played in a fixed order. Its telemetry is keyed per hole (`TEST-<seed>@<version>`, which the save's key format already accepts), so we can compare people with the robot on each hole, not just each layout. Each row also notes whether the round was a first attempt.

**What testers do.**

1. Sign in (Google) before playing. Otherwise their results stay on their phone.
2. Play on their own phone, on the published app: touch input is what the robot is being matched to.
3. Play the pack once, in order, naturally. First attempts are what count; replaying is fine afterwards.
4. Play solo. Watching someone else's line first changes the numbers.

Five to eight testers is enough: about 200 first-attempt rounds.

**Feedback only when it is worth asking.** Replace the two questions after every hole with one question, asked only when the round says something surprising about the hole: an ace on par 3 or more, two or more over par, or a round far from the robot's average. At most once per session. A "Rate this hole" line in the pause dialog stays available any time. Answers are filed by `layout@version` like the telemetry. "Ask when many players ace this hole" is not possible on the Free plan, because no player's device can see other players' results; the surprising-round trigger is the version that works.

**Difficulty curve.** Today every province offers the same par ranges by tier (tier 1: 2 to 3, tier 2: 3 to 4, tier 3: 4 to 5) and later provinces are no harder. Proposed for version 3: a target difficulty from province order, POI order and tier, and the generator asked for that target directly (`targetPar`, moved forward from Phase 4) instead of picking the nearest of six seeds.

**Boss holes.** One or two per province: a dedicated blueprint (longer lane, two or three hazard sections in sequence, for example a pond to carry, a windmill gate, then a bumper guarding the green), par 5. Hard by skill, not luck: stricter luck check than ordinary holes, and the smarter robot must find a sensible line through. Open questions: whether a boss is its own POI that opens after the province's three holes, or replaces a tier 3; its reward; how it is marked on the map. Mockups before building.

### Boss holes: decided 2026-11-06

- Its own POI in each province, not a replacement for a tier 3 hole.
- Beating it earns a stamp and a boss ball skin that represents the province.
- Marked on the map with its own flag or icon that reads as harder and as something to work toward.
- Still to settle: when it opens (suggested: after all three of the province's holes are finished) and mockups of the marker and the ball skins before building.

## 9. Is the world sparse?

As built: 4 founding provinces, the seasonal fair and 11 frontier provinces, each 3 POIs at 3 tiers, so about 144 world holes, 45 of them open on day one. At one to two minutes a hole, a keen player can clear the open world in an evening and the whole map in a few sittings. After that the game offers one daily, one remix and three weekly holes, and challenge links. That is a daily-habit game, not an endless one.

The map should not grow filler to feel infinite; the generator can make the holes, but the map's meaning comes from places. Two cheap ways to make play unlimited, both built on the existing generator and both frozen by version like everything else:

1. **Unlimited tiers at every POI.** The earlier "cleared POIs can level up" idea, with no ceiling. Tiers 1 to 3 keep stars (so frontier unlocks keep their value); tier 4 and up give coins and progress toward cosmetics, with par held at 4 to 5 and the layout changing each tier. The map stays the same size; every place on it is bottomless.
2. **Quick play.** One button (in Puttington's daily-hole booth) that serves a fresh hole whenever the player just wants to putt: a seed from the device and a counter, themed by a province the player has opened.

Cost: both need the worker and cache (Phase 3) so a new hole never freezes the screen.

### Boss unlock: decided 2026-11-06

A province's boss opens once the player has earned enough stars in that province (not on finishing its three holes). Suggested threshold: 18 of the province's 27 stars from tiers 1 to 3, the same as making par on every hole. Since the six places (version 4, 2026-11-24) a province holds 54 stars, and the championship opens at 36 of them (`BOSS_STARS` in `src/lib/world.js`): that is still par on every hole.

## 10. Priorities: lift against impact

Effort is an estimate in working days for the code (mockups and testers' time not counted).

| # | Work | Effort | Impact | Depends on | When |
| --- | --- | --- | --- | --- | --- |
| 1 | Safety net: golden holes test, wider maths guard, `v` in links and saves, AGENTS.md fix | 1 | High: protects every hole; the link field is cheap only before launch | | Pre-launch, first |
| 2 | Tester pack (`mode=testpack`, per-hole telemetry, first-attempt flag) | 0.5 to 1 | High: unblocks calibration, testers start this week | | Pre-launch, first |
| 3 | Small fixes: luck check, one extra event obstacle, mirror rated as played, bumper kept off the cup, fallback lane, ball stuck in a windmill, more titles, weekday rota | 1 | Medium to high: removes the obviously wrong holes | | Pre-launch |
| 4 | Worker and device cache | 2 | High: no frozen screens on phones; required by 5, 9 and 10 | | Pre-launch |
| 5 | Smarter robot (shot search, steadier par, realistic timing) | 3 to 4 | Very high: pars people believe; required by 8 | 4 | Pre-launch |
| 6 | Calibrate the robot's hands from testers | 0.5 | High | 2, 5, testers' rounds | Pre-launch, then freeze version 3 |
| 7 | Reduced motion drawn still, logic moving | 1 | Medium: fairness and accessibility | | Pre-launch |
| 8 | Difficulty curve and `targetPar` | 2 | High: progression | 5 | Pre-launch |
| 9 | Boss holes: blueprint, POI, star unlock, stamp, ball skins, map marker | 4 to 5 | High: the showpiece | 5, 8, mockups | Pre-launch if time allows |
| 10 | Quick play | 0.5 to 1 | Medium to high: unlimited play, cheaply | 4 | Pre-launch |
| 11 | Unlimited tiers | 1.5 to 2 | High: every place bottomless | 4, 8 | Launch or just after |
| 12 | Feedback only on surprising rounds, versioned answers | 0.5 to 1 | Medium | | Pre-launch |
| 13 | Version machinery (dispatch, physics per version) | 2 to 3 | High later, nothing visible at launch | 1 | Just after launch, before the first tuning |
| 14 | Slopes, non-rectangular lanes, composed signature features | many | High | 13 | Version 4 |

Items 1 to 8, 10 and 12 total roughly 13 to 15 days; with bosses about 18 to 20.

### Progress

- 2026-11-06: items 1 to 4 done on `generator-review`. Version 3 is in (luck check, one extra event obstacle, bumpers off the cup, exact looking-glass mirror, balls carried out of windmill tunnels, fixed emergency lane, seven titles per layout, weekday rota); every mode's holes are pinned by `tests/golden-holes.test.js`; challenge links carry `&v=`; the tester pack is live at `/play?mode=testpack` (planning doc playtest); holes are made in a worker and kept on the device. Next: revisit priorities, then the smarter robot (item 5).
- 2026-11-06: item 5 done (the smarter robot). It searches a fan of shots including banks, judges each by strokes still to go, weighs the best few and the safe lay-ups against typical misses, waits for windmill shutters, and rounds come at any point of the hole's cycle with human-length pauses. Twenty more club rounds when par is in doubt. Luck is judged on dry-land strokes only. Robot hands set provisionally to 3.4 degrees and 12 percent (from 2.5 and 8), pending the playtest.
  - What it showed: today's holes are easier than the old pars said. Par mix over a year of dailies went from 25/39/30/6 percent (par 2/3/4/5) to 44/43/13/1. The fewest-strokes gap is now par minus 1 or 2 on 60 of 61 holes (was minus 2 or 3 on 40), and the independent second opinion averages 0.2 under par, as before. The old pars of 4 and 5 came mostly from the robot laying up, not from the holes.
  - World tiers keep their promise by crowding: tier 2 gets one extra obstacle, tier 3 three (tier means 2.5, 3.3, 3.8). The crowded gauntlet remix stays crowded on later tries instead of emptying.
  - Cost: about 60 ms a hole on a desktop (was 15), so roughly 0.3 to 0.6 s on a phone, in the worker. A world tier that has to try all six candidates can take 2 s on a desktop; asking the generator for a target par (item 8) removes most of that.
- 2026-11-06: item 8 done on `generator-next`. Finding first: crowding a lane barely changes its par (the robot finds a way round scattered obstacles, and the hard crowded holes are rejected as slogs), so difficulty comes mostly from the layout. So:
  - `targetPar`: the generator keeps the layout and steps the crowding up or down until the robot's par matches; the extra obstacles now stand beside the line a ball would take, not anywhere.
  - A new layout, `switchback` (boards from alternate sides, two or three, narrow gaps): par 4 to 5, the first layout that reliably makes fives. It joins the daily rota.
  - `LAYOUTS_FOR_PAR` says which layouts can carry each par; `targetParFor(province, tier)` is the curve (tiers 2/3/4, rising from the fourth and seventh frontier provinces to 2/4/4 and 3/4/5). World holes ask for it: 130 of 144 hit it exactly, the rest within one.
  - Daily par mix 41/41/15/4 (was 44/43/13/1).
  - Cost: a world hole averages about 0.4 s on a desktop (several rated tries), so a few seconds on a phone, in the worker, prepared ahead on the map. Next step if that bites: ship the world's holes precomputed as data, checked by the golden test.
- 2026-11-06, also on `generator-next`: item 7 (reduced motion: the physics always runs the windmills and bumpers; under reduced motion the sails are drawn still and a lamp over the tunnel is green when open, red when shut), item 12 (one question, only after a surprising round, at most once a visit; "Rate this hole" in the pause menu; answers filed by `layout@version`) and item 10 (quick play: "A quick hole, please" in the Starter's Booth, an endless run of holes per player). Item 9: mockups on the design canvas "Puttlandia Boss Holes" (map sign locked and open, three marker options, the championship hole in three sections, the win with stamp and ball, four province balls). Waiting on: which marker, whether par or finishing wins the ball, and the name pattern ("The <province> Open").
- 2026-11-06, boss decisions (mockups: "Puttlandia Boss Holes"): crown pennant marker; par or better wins the province ball and CHAMPION stamp; finishes silver (par), gold (birdie), holographic (eagle or better), best kept; names written per province (drafts: The Sugar Tax Audit, The Annual Spin Cycle, The Flamingo Tribunal, The Full Moon Milk Run); bosses wait until built before the next merge. Agreed additions: an encouraging retry sheet (never punishing), a special unlock moment (a summons on the 18th star, the pennant rising on the map), a ceremonial entrance fly-over, proper camera controls for the long lane (section chips, pan, zoom, back to ball), "chase the next finish" on the map card, the postcard as the boast, and a champion's celebration built on the ace parade (official presents the cup, the player lifts it, the ball rises in its finish). Province content: Sam prefers an engine over hand work, with provinces arriving on a schedule; proposed a province kit dealt from vetted lists at approval, and a release queue (open: cadence).
- Note for item 5 and item 6: the smarter robot changes version 3's holes again before launch. Tester rounds are filed with a mark of the exact holes played, so rounds from before the change are rebuilt for comparison from the commit whose `HOLE_FINGERPRINT` matches.
- 2026-11-06, bosses on `bosses` (steps 1 and 2: the championship blueprint; a championship per province on the map, crown pennant, finishes on the card). Decided: championship stars count toward opening the frontier. Championship names written for every built-in province (Cinder Parish: The Hot Coals Inquiry; Marshmallow Lakes: The Campfire Licensing Board; The Soggy Bottom: The Damp Paperwork Review; Tumbleweed Territory: The Dry Spell Assessment; The Far Shore: The Outer Edge Inspection; The Midnight Shire: The Midnight Recount; Blossom Prefecture: The Petal Count; The Tall Timbers: The Timber Permit Hearing; The Upper Air: The Hot Air Hearing; The Grand Bleachers: The Season Ticket Appeal; Chrome Commons: The Timetable Revision) and per season (The Prize Marrow Judging, The Icicle Inspection, The Best in Bloom Panel, The Sandcastle Planning Appeal). The seasonal festivals renamed: The Autumnal Festival, The Winter Revels, The Spring Faire, The Summer Fete; seasons stay three calendar months, turning at 00:00 UTC on the 1st.
- 2026-11-06, bosses on `bosses`, step 3 (the championship stamp, 19 province balls, silver/gold/holographic bands from the best round; won balls derived from world progress) and step 4 (the summons on the 18th star; the retry sheet over par, with strokes per section and a tip; the long lane's camera: section chips, drag to pan, pinch or wheel to zoom, back to the ball; the entrance: fanfare, bunting, the Ministry of Sport presents, the camera flies cup to tee naming each section, first visit only; the champion's celebration on the ace parade: the crowd, a gold trophy raised over the player's citizen, the ball rising in its finish, the Ministry of Sport's CHAMPION stamp, a champion postcard. A better finish later plays the short version.) Not done from the designs: the pennant rising on the map after the summons, the Ministry official as a separate figure, the trophy shelf, the Gazette front page and the statue's sash.
- 2026-11-06, props: the champion's prize is Polyfork's crown (crown-a294ce), not a hand-built cup; Polyfork has no standalone trophy in the stadium, school or university kits. For the Records Office trophy shelf (step 5 polish): the School kit's Trophy Cabinet (trophy-cabinet-e963ac). Every prop comes from the Polyfork catalogue (kit pages at polyfork.dev/kit/<kit id> list parts and ids); primitives only as stand-ins.
- 2026-11-10, on `engines-holes` (planning doc engines-review-plan, phase 2; from planning doc engines-adversarial-review, A1 and A2). **Holes change on purpose; the fingerprint moves.**
  - **Every hole can be beaten.** A hole is kept only if the robot's perfect round comes in under par, by two on a championship (`UNDER_PAR_BY`, `CHAMPIONSHIP_UNDER_PAR_BY`). Before: 36 of 162 world holes (22%) and 69 of 449 booked days' holes (15%) had the perfect round at par, so their third star could not be shown to be earnable; 12 of 18 championships had the holographic finish out of the perfect round's reach, and at Lunar Dairy the gold one too. After: none, over 261 world holes, 29 championships and 2,815 days' holes.
  - **Cost of the rule.** Tries per hole on the days went from 2.06 to 2.48. Par mix over the days went from 22/33/26/17/1 percent (par 2/3/4/5/6) to 16/39/27/17/1: a par 2 now has to be a hole a perfect round can ace, so some become par 3s.
  - **World holes hit their par.** A world hole that misses the par its tier asks for is made again: a straight one up to `WORLD_RETRIES` (3) times, on the province's next layout that suits; a shaped one from the next seed, up to `WORLD_SHAPED_TRIES` (8) seeds in all, and a straight lane standing in for a shaped hole the composer could not make counts as a miss (the independent review found the Grand Bleachers' first place, third tier, shipping as one: a straight par 5 where its signature route was meant; it is a route now). Exact: 261 of 261 (it was 152 of 162, and with the new rule alone the first tier was losing its par 2s).
  - **Known, left: a day's shaped hole can still come out straight.** When the composer cannot make a day's or a week's shaped hole from its seed, the generator hands back a straight lane in its place, as it always has. Over the 932 shaped holes the days ask for to the end of 2029, that happens five times: the weekly feature of 2027 week 21 and of 2028 week 52, and the dailies of 15 July 2027 (and its remix), 11 September 2028 and 14 June 2029. Each is a fair hole that keeps every rule (a perfect round beats its par); it is only not shaped. Trying a second seed, as the world does, would fix it and would change those holes, so it is the owner's call and it must be made before the holes are frozen at launch.
  - **Championships keep their signature.** A signature championship is tried from up to `CHAMPIONSHIP_SEEDS` (8, was 4) seeds: the Grand Bleachers' Mexican Wave first makes a fair one from its sixth. All 29 are par 5 signature routes.
  - **The emergency lane.** Never accepted for a world hole while another try remains. A hole gets `BUILD_TRIES` (24, was 12) tries: one remix among the days' holes (26 February 2028, a crowded lagoon with carnival bumpers) had run out and come out as the empty lane. No hole served is the emergency lane; two sit in the world book as tries a hole moved on from.
  - **A week is Monday to Sunday** (`weekOf`), and the week's province and the day's remix take turns by a count that never starts again. Weekly seeds for a date change.
  - **The entry hole is not held to the rule**: hand-drawn, par 2, perfect round 2, no stars. Left for the owner.
  - **The book**: November 2026 to December 2029, 39 files, 4.0 MB in the repository (about 93 KB a month, loaded a month at a time). Made in about 2 hours 40 minutes of one processor: the world 37 minutes, the days about 39 minutes for each 13 months.
  - **Cost off the book**, on the server that built it: a shaped daily 2 to 3 s; a world hole that needs its retries longer; the Grand Bleachers' third tier and championship two to four minutes each, since each failed signature route is some 35 s. They are booked; a phone never makes them unless the book is refused.

