# Course pieces: shaped, sloped, piped and dressed holes

Status, 2026-11-08: shaped holes are drawn (src/game/hole/shaped.js: pads with heights and tilt, rails, retaining
walls, pipes, garden ground, a camera that turns with the route), every mechanism is drawn with its tell
(src/game/hole/devices.js), the fly-over plays on a shaped hole's first visit and can be replayed, and the player can
look round freely (FlyOver.jsx, LookAround.jsx). Shaped holes are in the daily rota and the world (section 9).
Set pieces and dressing are still stand-ins until the Polyfork pieces are placed.

Earlier: agreed 2026-11-07 (section 13). Phase A built (src/game/course.js, tests/course.test.js). Phase C's core
built ahead of B, at Sam's request (the hole has to be right before the camera matters): the route grower
(src/game/routes.js), beats (src/game/beats.js), the composer and difficulty bands (src/game/composer.js), the
measured cost table (src/game/beat-costs.json), tests (tests/routes.test.js, tests/composer.test.js) and the slow
inspection (`npm run qa:courses`). Shaped holes are made only when asked for by name (`layout: "route"`); they join
the rota and the world after Phase B can draw them. Mockups come before any drawing or generator work (Phase B and C).

The goal: holes that turn, climb, drop through pipes and wrap round a landmark, made by one system rather than five
separate features bolted on. Done before launch, so the tester pack calibrates the robot on the holes players will
actually get.

## 1. What limits holes today

Every layer assumes one rectangle, played from +z (tee) to -z (cup):

| Layer | The assumption | Where |
| --- | --- | --- |
| Physics | The lane's edge is `abs(x) < width/2`, `abs(z) < length/2`. A ball in the air ignores everything but that edge. | `physics.js` `travel` |
| Physics | A windmill's tunnel runs along z; a bumper slides along x. Obstacles carry `rotation: 0`, and nothing reads it. | `physics.js` `stepWorld` |
| Physics | Flat. The only height is the ramp's flight. | |
| Robot | Its grid covers the rectangle; every square inside is turf unless something stands on it. | `caddie.js` `standable`, `surveyHole` |
| Drawing | One turf box, nine mowing stripes across z, four boundary boards and four corner posts. | `engine.js` 261-310 |
| Drawing | Planters are raised boxes with bushes, so a dogleg reads as "a box with a box in it". | `engine.js` 355 |
| Dressing | Scenery stands only outside the rectangle (`near` and `far` bands). On the course: bushes on planters, ducks on ponds. | `engine.js` 762-850 |
| Generator | Twelve hand-written blueprints, each one shape. Beyond a layout's signature pieces, obstacles are scattered at random. | `generator.js` |
| Championship | Its three sections are guessed from z positions after the fact. | `world.js` `championshipSections` |
| Elsewhere | Camera framing, the ace crowd's spots, the QA atlas and the test pack all assume the rectangle. | |

Nothing here is wrong. All of it has to move together, which is why the pieces belong in one design.

## 2. The idea in one paragraph

A hole is a **route of sections**. Each section is a **pad** of turf, a rectangle with a direction of play, a
height and an optional tilt. Pads join edge to edge to make any shape: L, U, Z, staircase, fork. Where two pads
meet at different heights, a **slope** pad joins them or a **pipe** drops the ball from one to the other. Each
section carries one **beat**, the thing it tests: a gate, a pond, a chicane, a sidehill. The generator composes
holes by choosing a route template, then a beat for each section. Everything the ball never touches (the
ground inside a U, the corner of an L) is **off-course ground**, and that is where the **set piece** and the
dressing go. The robot plays the result with the real physics, as it does today, and still sets the par.

## 3. The hole format (version 2)

Everything that exists today stays, with the same meaning. New fields:

```
pads       [{ id, x, z, w, d, y, tilt?, dir }]   turf rectangles. y = height of the surface (0 to ~1.2 m);
                                                 tilt = {x, z}: how steep along each axis (rise per metre);
                                                 dir = "n" | "e" | "s" | "w": the way play runs across it
sections   [{ key, pads: [ids], beat, name? }]   tee to cup, in order
pipes      [{ in: {x, z, y}, out: {x, z, y}, dir: {x, z}, delay }]
edges      derived, not stored: every pad side that does not meet another pad at the same height
width, length   kept: the bounding box of all pads. Camera framing and anything else that only needs a size keep working
```

**A hole with no `pads` is one pad covering `width × length`.** Every existing hole and every builder hole is
then version 2 unchanged, and plays identically. The golden-holes test proves it before anything else changes.

Positions snap to 0.25 m, so derived edges meet exactly and the arithmetic stays exact in every browser.

## 4. Physics

All of it uses only `+ - * /` and `sqrt`, as now.

1. **The lane's edge becomes the pads' edges.** On load, `createWorld` derives `edges`: each pad side, minus the
   parts shared with a neighbour at the same height. They behave as walls. Unlike interior walls, **edges stop a
   ball in the air too**, so a ramp can never fly a ball off the course. The rectangle clamp stays as a backstop.
2. **Tilt.** On a tilted pad, each tick adds `tilt × G` to the ball's velocity, where G is a constant tuned so that
   a 1-in-20 slope visibly curls a slow putt and barely touches a firm one. A ball resting on a slope does not stay
   there: it rolls until it reaches a flat pad or a wall, which is how real mini golf behaves. The robot finds out
   the same way.
3. **Height.** Height matters only where pads meet. Pads join only where their heights match all along the
   shared side. So a **sidehill** (tilted across the line of play, gentle, up to 1 in 20, where a ball can come
   to rest) runs the full length of its leg, and the pads it turns onto sit at its high or low side's height. A
   **climb** (tilted along the line of play, 1 in 12 or steeper, where a ball cannot rest) joins flats at both
   ends. Any other meeting is an edge, drawn as a retaining wall. There
   are no ledges to roll off in this version; drops are pipes.
4. **Pipes.** A rolling ball that reaches a pipe's mouth, at any speed, vanishes. After `delay` ticks it comes out
   of the other end, in the pipe's `dir`, at `max(entry × 0.8, 0.12)`. A pipe is one-way. New events:
   `pipe-in` and `pipe-out`, for sound and camera.
5. **Facing obstacles.** `rotation` becomes `axis: "x" | "z"`. A windmill's tunnel and a bumper's beat run along
   it, so a windmill can stand across a lane that runs east to west. Only the two axes are allowed, with no trig,
   because a section's play only ever runs along one of them.
6. **Water and planters** are unchanged, and can sit on any pad. A pond on a raised green makes an island green.

## 5. The robot

The shot search already plays every candidate shot with the real physics. That means slopes, pipes and turned
windmills are judged correctly from the first day. What has to learn them is the **route map**:

- The grid covers the bounding box. Squares off every pad are closed.
- A pipe adds one edge to the flood: its mouth costs the same as the square at its exit, plus a little, so the
  robot sees a pipe as a short cut.
- Uphill squares cost more and downhill ones less, in proportion to the tilt along the step, so the route prefers
  the sensible line round a hill.
- The robot's fan of pace (2, 4.5, 8, 13 m on flat turf) gets a fifth pace on sloped sections, because a putt
  uphill needs more.

Rating cost grows with area. Today a hole takes roughly 0.5 to 1 s to make in tests, including its re-rolls, and
it runs in the hole worker. Budget for a long shaped hole: 2 s on a mid-range phone, measured in Phase E. If it
runs over, the remedy is a coarser grid on open pads, not a weaker robot.

The par rules and the luck check are unchanged, including the championship's stricter 1.1.

## 6. The generator: routes, then beats

### Routes are grown, not drawn (the shape)

No course is written by hand. A route is **grown** from the seed on a coarse plan of **plots**, each about 4.5 to
5.5 m square (one lane wide):

1. Start at the tee's plot, heading up the screen.
2. Lay **legs** one after another. A leg runs straight for 1 to 3 plots, then turns left or right. The number of legs
   (1 to 5) comes from the hole's difficulty target.
3. Rules every route obeys: it never crosses or touches itself except where it turns; it fits the size limit
   (about 4 × 5 plots); it does not end beside its own start unless it is meant to be a hairpin; and at least one
   plot of ground is left inside the turns for a set piece.
4. On top of that walk, the seed may add a **fork** (a second branch that leaves the route and rejoins it later), a
   **height change** on a leg (a climb up or down, so terraces and staircases appear), a **pipe** (a mouth on one leg,
   the exit on a later one), or an **island** (the green set apart in water).
5. Plots become pads. Neighbouring plots on the same leg merge, and corners get their own pad.

The eight shapes on the mockup sheet are **names for what the grower makes**, not inputs to it. A classifier reads a
finished route and names it: two legs side by side, running opposite ways, is a hairpin; three legs with
alternating turns is a Z; and so on. The name feeds the hole's title, the rota's variety rule ("not the same shape
two days running") and the telemetry. A route the classifier cannot name is still a good hole; it gets a general
title.

Today's straight holes are the one-leg case of the same grower. A championship is a three-leg route with fixed
beats.

### Beats (what each section tests)

Today's twelve blueprints become **beats**: small generators, each with its own seeded measurements (gap widths,
pond depths, how far the bumper patrols), written once for any section playing in any `dir`. None is placed by
hand.

- **open run**: what the promenade is now, but composed: one signature piece and nothing scattered behind it
- **gate** and **mill gate**
- **pond carry** and **causeway** (today's leap and lagoon)
- **chicane** and **switchback** (inside one wide section)
- **funnel** and **divide**
- **sidehill**: a tilted section where the ball curls toward the low side
- **pipe jump**: a mouth in this section, the exit in a later one, and a longer dry way round
- **greens**, the last section, chosen from: plaza ring, guarded mouth (the championship's bumper), cul-de-sac
  shelf, raised green, island green

### Composition

1. The seed grows a route within the limits for the hole's slot (section 9): how many legs, and whether forks,
   climbs and pipes are allowed.
2. Each section gets a beat, dealt from a **difficulty budget** set by the slot's target (section 7). No beat
   appears twice in a hole, and the green is always last. Each beat's cost in strokes is **measured**, not guessed:
   QA rates every beat alone across hundreds of seeds and writes the table the generator budgets with (section 7).
3. **No random scatter on shaped holes.** Each beat places its own pieces. When the robot says the hole is too easy
   for its target, the generator adds a beat's optional piece (a second gnome at a gate, molasses before a
   pond) instead of scattering clutter. That makes "harder" read as a harder hole, not a busier one.
4. Sections carry their names into the hole. The championship's chips and section retry then work for any
   multi-section hole, and `championshipSections`' guesswork goes.

The **championship** becomes a three-section route: moat (pond carry), mill (mill gate), guard (guarded green).
It can now turn: a hairpin championship with a set piece in the middle is the showpiece this was missing.

## 7. Rating, difficulty and tests

The robot already plays every hole before anyone sees it, and its rounds set the par. Shaped holes keep that
rule. This section adds three things: a **difficulty** measure finer than par, **targets** for each slot, and the
**tests** that hold the generator to them, every time the tests run.

### What every hole is rated on

Each hole carries its rating, as it does today, extended:

| Measure | What it is | Used for |
| --- | --- | --- |
| `par` | The club player's average, rounded with grace (unchanged) | The scorecard |
| `average` | The club player's mean strokes (unchanged) | **Difficulty**: finer than par; two par 3s can be 2.6 and 3.4 |
| `pro` | Strokes with every shot hit as advised (unchanged) | Must not exceed par |
| `best` | The fewest strokes a brute-force search finds. Too slow to run on a phone, so it runs in the tests and QA | Par must not be more than 2 above it, so a hole never hides an obvious short cut. A failing sample means a generator rule needs fixing |
| `luck` | Spread of the dry-land rounds (unchanged) | A cap: 1.3, 1.1 for championships |
| `wet` | Share of rounds with a ball in the water | Hazards must be risks, not certainties |
| `margin` | How far the average sits from where par would round the other way | Par near the edge is sent for 20 more rounds (unchanged) |
| `sections`, `legs`, `length` | What the route is | Variety rules, titles, the fly-over |
| `beats` | Each section's beat and the strokes the robot spent in it | Which beats are too hard or too soft, measured per hole |

### Difficulty targets

Every slot asks for a **target band on `average`**, not just a par. The bands' edges sit where par rounds (par is
the average plus 0.2, rounded), so a hole in a band has that band's par:

| Band | Average | Par | Route |
| --- | --- | --- | --- |
| steady | 2.3 to 3.3 | 3 | 2 legs |
| testing | 3.3 to 4.3 | 4 | 3 legs |
| feature | 4.3 to 5.0 | 5 | 4 legs |
| championship | 4.4 to 5.1 | 5 | 3 legs, stricter luck cap |

There is no par 2 band. Even an empty L takes a club player more than 2.3 strokes, so par 2 stays with the
straight layouts, which already are seeded generators. The world's curve (province order, place,
tier), the daily's mix, the weekly feature hole and championships each have their own band. The generator grows a
route and deals beats against the band, rates the hole, and adjusts (an optional piece added or taken away, a leg
added or removed) until the average is inside it. The par then follows from the average, as now. Bands live in one
table, so tuning difficulty is editing numbers, not code.

### The beat cost table

The generator budgets with a measured cost per beat: the strokes it adds over an open run of the same length, with
its spread. QA (`npm run qa:holes`) builds it by rating each beat alone, in each direction and at each width,
across hundreds of seeds. It writes the table to a committed file. A test fails if the table and the beats in the
code disagree (a beat changed and the table was not rebuilt). So the generator's first try usually lands in the
band, and nobody hand-tunes a beat's difficulty.

### What the first measurement showed (2026-11-07)

- **Each leg adds about one stroke** (two legs 2.6, three 3.7). Five-leg routes could never land under par 5, and
  bands that mixed two leg counts needed five or more tries to land, so each band now has one leg count, whose
  empty route sits near the middle of the band: about a leg per stroke of par.
- **Slopes cost the robot almost nothing** (climb -0.03, sidehill -0.01). Its shot search plays the real physics,
  so it reads every slope perfectly. People will not, so sloped holes are where the testers' comparison matters
  most, and `slopeG` is the lever.
- **Pipes are real short cuts** once wired correctly (one probe hole: 4.0 strokes without its pipe, 3.1 with). The
  first measurement had a bug that hid every pipe from the robot and the physics. A test now proves that every
  pipe shortens the robot's route.
- **Expensive beats:** a chicane in a short lane (0.9 to 1.6 strokes), and the ring green (0.7). The cheapest:
  molasses (0.1 to 0.2), and the plain and funnel greens.

### Where it stands (inspection of 2026-11-07, 56 holes)

| Band | Made | In band | Average | Tries | Time to make (desktop, median / worst) |
| --- | --- | --- | --- | --- | --- |
| steady | 16/16 | 16 | 2.92 | 1.9 | 0.6 s / 2.9 s |
| testing | 16/16 | 15 | 3.94 | 3.0 | 2.3 s / 13.6 s |
| feature | 16/16 | 14 | 4.76 | 5.3 | 6.5 s / 28.7 s |
| championship | 8/8 | 8 | 4.82 | 3.4 | 7.3 s / 17.9 s |

Every seed made a hole; 53 of 56 (95%) in band; luck at most 1.09 (championships 0.97); water at most half the
rounds. Every shape and extra appears.

Open, before shaped holes go into the rota:

1. **Time to make.** A phone is several times slower than this desktop, so the feature band's median would be
   tens of seconds. The robot's rating is most of it: 0.1 to 0.8 s for a quick verdict, 0.4 to 1.7 s for a full
   one, times the tries. Options: fewer tries (accept the nearest valid hole sooner); make holes ahead of time in
   the hole worker (tomorrow's daily, the next tier) so nobody waits; or make the world's and championships'
   holes once at build time into a shipped file. That last one is still the system's output, only made early.
2. **Variety of beats.** Molasses (the cheapest beat) is in nearly half the holes, and the expensive beats
   (chicane 0.8 to 1.6 strokes, the ring green 0.75, the carry) are rare, because the budget left after a band's
   route is small. Next: shorter plots or beats tuned to cost less at their base level, and a rota-level rule that
   deals each day's signature beat.

### Tests that run every time (`npm test`)

On a fixed sample of seeds for every slot (hundreds of holes, a few minutes in total):

- **Playable:** every hole was finished by the robot, and none fell back to the emergency lane.
- **Fair par:** par is 2 to 5; `pro` ≤ par; par ≤ `best` + 2; `luck` under its cap; no hole puts a ball in the
  water in more than half its rounds.
- **In the band:** at least 90% of each slot's holes land in their difficulty band, and none land more than 0.75
  strokes outside it.
- **Sound shape:** the route stays on the pads; every section is visited by the route (no dead ends); the tee, the
  cup and every obstacle are on turf and clear of edges; set pieces and dressing never stand on turf; every pipe's
  exit is reachable and its mouth is not the only way unless the beat says so.
- **Variety:** across a year of daily holes, every shape the classifier names appears; no shape two days running;
  no beat in more than a fifth of holes; par mix within set ranges per slot.
- **Determinism:** the same seed gives the same hole and the same par; a mirrored hole plays as the exact mirror;
  nothing that decides a hole uses browser-dependent maths.
- **Golden fingerprint:** a condensed fingerprint of every slot's holes. It changes only on purpose, and with
  the generator's version.

### Slow inspection (`npm run qa:holes`)

Thousands of seeds per slot, then a report: par and average histograms per shape and per beat, luck and wet rates,
attempts and generation time per hole (with a phone budget), the difficulty curve across the world in province
order, the holes furthest from their band, and picture sheets of every shape (`qa/atlas.js` learns pads, slopes
and pipes). This is what we read before freezing a version.

### People, last

The robot only stands in for people. The tester pack (Phase E) serves the same holes to every tester, chosen to
cover every shape and beat. Per-hole telemetry then compares people with the robot. Acceptance, before the
version is frozen:

- People's average is within half a stroke of the robot's on at least 80% of holes.
- No shape or beat is off by more than 0.4 strokes on average. If one is, its hands or its slope strength is
  tuned (`AIM_SPREAD`, `PACE_SPREAD`, `slopeG`), never its par by hand.

## 8. Dressing and set pieces

Dressing is cosmetic and placed by the engine from the seed, so it can never change a hole's par. Every model
comes from the Polyfork catalogue. Primitives are stand-ins only.

1. **Set piece.** The largest off-course area inside a route gets one big themed landmark: a lighthouse in Flamingo
   Lagoon's hairpin, a layer-cake house in Candyland, a clock tower in the Clockwork Windmills. The manifest gains
   `centrepieces` per theme. Each lists models sized for small, medium and large plots.
2. **Off-course ground** is drawn as the province's ground (sand, soil, snow), not as a planter, and dressed from a
   new `course` band: small props, flower beds, fences.
3. **Route dressing**: lamp posts or bunting along the rails, a little bridge over a causeway, and a themed mouth
   and exit on every pipe (a drain pipe, a hollow log, a candy-striped tube).
4. **Section signs**: a small board at the start of each section with its name ("2. Customs"). The joke is the
   paperwork, as everywhere else.
5. **Fly-over.** On every hole's first visit, the camera flies the route from the tee to the cup in about 3 s
   (tap to skip, replay any time; a still frame for reduced motion). It is spectacle, and it is also fair: a player sees round
   every corner before the first putt.

Performance on phones: dressing props are instanced per model, the turf pads merge into one mesh, and the dressing
count has a fixed cap per hole.

## 9. Where shaped holes appear

Built 2026-11-08 (src/lib/holes.js, src/lib/world.js).

| Slot | What it gets |
| --- | --- |
| Daily | From 2026-11-09 (`SHAPED_FROM`), every other day is shaped; its band goes steady, testing, steady, testing, feature. The day's event still keeps its promise: the composer puts the promised obstacle on the hole (`promise` in `composer.js`), and if it cannot make one the straight layouts make the hole. Earlier days keep their holes, so old challenge links still work. The remix stays on the day's straight layout |
| World, tier 1 | Straight, except one place in three once the province's tier 1 asks for a par 3 (`worldHoleShaped`) |
| World, tiers 2 and 3 | Shaped, in the band for the par the curve asks (`BAND_FOR_PAR`); a par 2 stays straight |
| Weekly | From week W46, the middle draft is a feature hole (shaped par 5) |
| Championship | A three-leg shaped route in the championship band round the province's landmark, with the province's signature (agreed 2026-11-08). Up to four seeds are tried; a province with no signature, or none that makes a fair hole, keeps the straight three-section lane. The fly-over presents it; the retry sheet names its legs by their pieces |
| Tier 3 | Also carries the province's signature (its course block) |
| Builder | Quick hole: the one rectangle. Course (2026-11-17): pieces on a grid, see "Course mode in the builder" below |

Par stays capped at 5. Long holes get harder sections, not a par 6.

## 10. What else changes

- `holes.js`: the rota and the test pack count route templates as well as beats. Both have to change because both
  derive from `LAYOUT_IDS`.
- `LAYOUT_NAMES` grows into names per template and per beat. A shaped hole is titled from its template
  ("The Hairpin", "Up the Garden Path"), and its sections are named from their beats.
- Telemetry is filed per `template@version` and per `beat@version`, so testers' rounds calibrate both.
- `HOLE_FINGERPRINT` changes once, in Phase C, deliberately. Before launch that is fine. After launch it would be
  a new generator version.
- `ace-parade.js` crowd spots, `qa/atlas.js`, the camera's framing and lane camera, and the aim guide all read the
  pads, not the rectangle.
- `world.js` `championshipSections` reads the hole's own sections.

## 11. Phases

Effort is working days for the code. Mockups and testers' time are not included.

| Phase | Work | Effort | Visible? |
| --- | --- | --- | --- |
| A | Format v2 and physics: pads, derived edges (stopping balls in the air), tilt, pipes, facing obstacles. Robot route map. A one-pad hole must play bit-for-bit as today (golden test unchanged) | 3 to 4 | No |
| Mockups | Top-down sheet of every template with beats; 3D frames of a hairpin round a set piece, a terrace green, a pipe; the fly-over | 1 | Mockups |
| B | Drawing: pads and heights, slopes, retaining walls, rails and posts along edges, pipes, off-course ground, merged turf, fly-over (every first visit, replayable) and free look-around camera | 3 to 4 | Yes |
| C | Generator: route grower and classifier, beats (port the twelve blueprints and the championship), difficulty bands and budget, the beat cost table, rota, test pack, names, telemetry keys; the every-run tests in section 7; fingerprint changes here | 5 to 7 | Yes |
| D | Dressing: Polyfork set pieces and course props per theme, route dressing, section signs | 2, plus catalogue browsing | Yes |
| E | QA and calibration: the slow inspection in section 7 (atlas sheets, histograms, difficulty curve, phone timing), then the tester pack goes out with the new holes and people are compared with the robot | 2 | |

Total: about 16 to 21 days. A can start immediately, because it changes nothing a player sees. B and C wait on the
mockups.

## 12. Risks

- **Readability.** A player has to see where a turning hole goes. The answers are the fly-over, clear rails, and
  the overview camera framing all the pads. Mockups test this first.
- **Slopes and the robot's par.** Slopes are where people and robots differ most. Testers have to play sloped
  holes before the robot's hands are calibrated, which is why the tester pack waits for Phase E.
- **Phone cost.** More meshes and longer ratings. The mitigations are in sections 5 and 7. Phase E measures.
- **Scope.** If time runs short, slopes are the piece to cut: shapes, pipes and set pieces stand on their own.
  The format keeps `tilt`, so slopes can come later without another format change.

## 13. Decided 2026-11-07

1. **Slopes are real tilted turf**, rising up to about a metre, not painted contours.
2. **The fly-over plays on every hole's first visit**, straight or shaped. A "Replay fly-over" control stays
   available on the hole.
3. **The player can look around the terrain freely** before and between putts: drag to orbit, pinch or wheel to
   zoom, two-finger drag to pan along the route. This builds on the long-lane camera's peek and zoom. Looking
   around never moves the ball or the aim, and one tap returns to the aiming view. It belongs to Phase B.
4. **The tester pack waits for Phase E.** Nothing has gone out yet, so testers' first rounds will be on the new
   holes.
5. The slot table in section 9 stands as proposed unless changed.
6. **Holes are pre-made, not made while a player waits** (decided later the same day). The world's holes and
   championships ship as a file made by the generator at build time; dailies and weeklies are pre-made a season or
   more ahead; only custom seeds, quick play and unlimited tiers are made on the device. Details:
   docs/themed-challenges.md, "Pre-made holes". This also settles the open "time to make" issue in section 7.
7. **Every province gets a signature challenge** built from a small set of new mechanisms:
   docs/themed-challenges.md.

## Course mode in the builder (owner, 2026-11-17)

The builder now has two kinds of hole: **Quick hole**, the one fixed lane as before, and **Course**, pieces that snap
together on a grid of plots (mockups: the "Puttlandia piece builder" canvas). Owner's decisions: gadgets
(mechanisms) are left out; the quick builder stays; a course is shared only once the caddie has finished it.

- **The grid.** Four plots across and five down, each 6 m square (the generator's plots are 5.5 to 6.5 m). At most
  twelve pieces and twelve obstacles, which keeps the caddie's check to a few seconds (about 3.5 s for twelve pieces
  on a desktop).
- **The pieces** (`PIECES` in `src/lib/built-course.js`): tee, straight, corner, climb, sidehill, pipe mouth, pipe exit,
  green, island green. Each turns in quarter turns and stands at a level, in steps of 0.25 m from 0 to 4. A climb rises
  two levels over its plot (1 in 12); a sidehill falls one level across it (1 in 24), as the generator's do.
- **Joins.** A piece opens on some sides. Two pieces that touch and both open toward each other must meet at the same
  height all along the side, as `deriveEdges` in course.js asks; anywhere they touch without both opening, a board
  goes along the side. A sidehill opens on every side, but only its high and low sides are level: flat pieces meet
  it there, and only another sidehill tilted the same way meets its sloping sides (which is how a long sidehill is
  made). The checks name it in plain words; "Fix it for me" walks out from the tee and sets each piece to the level
  that meets the one before it.
- **One pipe** per course for now: a mouth (a dead end with the pipe in its middle) and an exit (the ball comes out of
  its middle, heading out of its open side).
- **The caddie.** `rateHole`, unchanged, plays the course in its own worker. Its par is where the builder's par starts:
  the builder can raise it, never lower it below what the caddie needed. Nothing about how any generated hole is made
  or played changed: the pieces become pads, walls, water and a pipe, the format the engine already plays.
- **Links.** A course travels in the link like any built hole (`{ title, par, themeId, obstacles, course: { pieces } }`).
  Opening one keeps only what the builder could have made, and only if it passes the checks; otherwise the hole is
  the plain lane. A link made by hand can skip the caddie's check, but not the builder's rules.
