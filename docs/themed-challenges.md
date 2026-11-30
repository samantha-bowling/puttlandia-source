# Themed challenges: a signature mechanism for every province

Status: proposal, 2026-11-07. Builds on docs/course-pieces.md (shaped holes, beats, the measured cost table).
Mockups before any drawing work.

## The idea

Every province gets **one signature challenge** that only appears there: a milk geyser in Lunar Dairy, phantom
walls in the Midnight Shire. A player learns a province by its signature as much as by its scenery.

The research says build these from **mechanisms**, not one-offs. Good themed courses reuse a small set of physics
ideas and dress each one for its setting. Golf With Your Friends' Space course has vents that blow the ball and
clear tubes; its Forest has conveyor belts and a sawmill; its Pirate Cove has cannons and wheels. Walkabout's
Wallace and Gromit course has spilled jam that coats the ball and makes it harder to hit, and its Mars course has
switchable low gravity. Real novelty courses have used animated hazards since Lomma's 1955 moving ramps and
twisting statues.

So: about a dozen new **mechanisms** in the physics, each a small, deterministic rule; then one **signature beat**
per province, written once like every other beat (docs/course-pieces.md, section 6), using its mechanism and
dressed in the province's Polyfork models. The robot plays them with the real physics, the cost table measures
them, and the tests hold them to the same rules as everything else. Nothing is placed by hand.

## Agreed and assigned (2026-11-08)

Sam agreed the picks below. Every founding and frontier province and every fair has its signature in its course
block (src/lib/province-courses.js, pinned in tests/fixtures/province-courses.json). The world deals it into the
province's championship (a three-leg shaped route) and its tier 3 holes, through src/lib/hole-jobs.js; monthly
provinces stay empty until a look pass picks theirs. Tests: tests/championships.test.js.

## Built (2026-11-08)

- **All thirteen mechanisms** are in the physics (`src/game/mechanisms.js`), behind a check, so a hole without them
  plays bit for bit as before (golden holes unchanged). Tests: `tests/mechanisms.test.js`.
- **The robot plays them**: timed walls and the tide count as awkward ground rather than solid, a geyser is a jump
  over its pool, rovers' tracks and spinners' sweeps cost extra, and it waits for the right moment across the
  slowest cycle.
- **Eighteen signature beats** (`SIGNATURES` in `src/game/beats.js`), one per province and fair, each proposed for
  its province but assigned only through the province's course block (the province session and Sam fill those).
  The composer deals a course's signature in the longest section it fits, weights shared beats by its leanings,
  and places mechanism pieces in the section's own frame. Tests: `tests/signatures.test.js`, every signature
  makes a fair hole with itself in it, near its band.

**Measured cost** of each signature in strokes, at its base level (the cost table, `src/game/beat-costs.json`):
the Mexican Wave (1.15) and Marshmallow Banks (0.87) are the hardest; the Gear Turnstile, Tide Flats, Milk Geyser,
Updraft, Taffy Pull and Forge Bellows sit in the middle (0.3 to 0.4); Phantom Walls, Squelch, Maglev Magnet,
Tumbleweed and Maypole are lighter (0.1 to 0.3); the Wave Machine, Raked Garden, Log Flume, Sprinkler Run, Leaf
Pile and Ice Rink cost almost nothing, or even help (the Ice Rink -0.14, the Log Flume -0.06). Every one is in a
fair hole; a cheap one is a flavour, not a test, and the composer budgets the rest of the hole around it. The
robot reads surfaces and drives perfectly, so the cheap ones are where people will differ most: the tester pack
should include them.

What the robot taught us on the way (each was a hole that could never be finished):

- **A magnet must only bend.** One that added speed kept a slow ball circling it for ever. It now turns a moving
  ball's line and never adds speed; friction always brings the ball to rest.
- **The tide must wash a ball ashore.** A ball resting on dry flats when the tide came in was put back on the same,
  now flooded, spot again and again. It now goes to the nearest dry edge.
- **Tide flats need a dry way.** With nothing but waiting, a club player with poor timing sometimes took more
  than ten strokes. A narrow line of rocks the tide never covers makes waiting the bold way, not the only way.
- **A gentle slope must grip.** On a 1-in-30 sidehill a slow ball crawled downhill a hair above the speed at which
  balls stop; normally the rail caught it, but a magnet steered it away. On a slope gentle enough to rest on, a
  slow ball (`PHYS.slopeGrip`) is no longer pushed.
- **A cog needs gaps you can use.** Two arms on a four-second turn sweep any spot every two seconds, too often to
  pass at a gentle pace; the Gear Turnstile turns once in about six.

## The mechanisms

Each is pure arithmetic (`+ - * /` and `sqrt`; anything that turns uses a fixed table of angles written out as
numbers, never `Math.sin`), keyed to the world's clock, so every device plays it the same and the robot can time
it.

| # | Mechanism | What it does to the ball | Physics cost |
| --- | --- | --- | --- |
| 1 | **Launcher** (timed) | A spout that erupts on a cycle: a ball on it at the right moment is thrown forward through the air a set distance | Like the ramp, plus a clock. Small |
| 2 | **Conveyor** | A strip that adds a steady drift in one direction while the ball is on it | Like a slope without the rest rule. Small |
| 3 | **Current** (oscillating) | A conveyor whose drift swings back and forth on a cycle | Conveyor plus the existing `sway`. Small |
| 4 | **Slick** surface | Friction closer to 1: the ball runs much further | A pad property. Small |
| 5 | **Sticky** surface | A large area of high friction (bigger and shaped, unlike molasses) | A pad property. Small |
| 6 | **Grain** surface | Slows the ball only when it crosses the grain, not along it | A pad property with a direction. Small |
| 7 | **Wind** (timed) | A gust across an area on a cycle, pushing rolling and flying balls alike | Conveyor on a clock. Small |
| 8 | **Timed wall** | A wall that is there for part of each cycle and gone for the rest | A wall with a clock. Small |
| 9 | **Timed water** | Water that floods and drains on a cycle | A pond with a clock. Small |
| 10 | **Soft or springy cushion** | A wall that keeps much less (soft) or more (springy) of the ball's speed | A wall property. Small |
| 11 | **Rover** | An obstacle that travels a path (a loop or there-and-back) on a cycle | The bumper's beat along a path. Medium |
| 12 | **Spinner** | A bar turning about a point, sweeping the ball aside | Needs the angle table and a moving segment. Medium |
| 13 | **Attractor** | A pull toward a point, stronger the closer the ball is | A few lines. Small |

The timed ones always **show their clock**, because a hazard you cannot read is luck, not skill. The geyser
gurgles and swells before it erupts; a phantom wall flickers before it fades. The luck check still applies, and the
robot waits for the right moment the way it already waits for windmill shutters.

## One signature per province

| Province | Signature | Mechanism | How it plays |
| --- | --- | --- | --- |
| **Lunar Dairy** | **The Milk Geyser** | Launcher | A spout in a pool of milk erupts every few seconds. Roll onto it as it goes up and it carries you over the pool, toward the cup; mistime it and you are in the milk. The dry way is long. |
| **Fondant Hills** | **The Taffy Pull** | Springy cushion | Stretched taffy instead of a rail on one side: banks off it come back faster than they went in. The bold bank shot is the short way. |
| **Windmill Canton** | **The Gear Turnstile** | Spinner | A great cog's arm sweeps the lane. Go through between arms, or wait for the gap. |
| **Pink-Beak Atoll** | **The Wave Machine** | Current | A shallow channel whose waves push the ball one way, then the other. Time the push and it carries you to the green. |
| **Cinder Parish** | **The Forge Bellows** | Wind (timed) | Bellows puff across the lane on a beat, shoving the ball toward the cinders. Go between puffs, or aim off and let the puff bring you back. |
| **Marshmallow Lakes** | **Marshmallow Banks** | Soft cushion | The rails are marshmallow: banks die on them. The short bank shot needs a much firmer hand. |
| **The Soggy Bottom** | **The Squelch** | Sticky surface | A mud flat across the lane: a ball that stops in it is stuck with a long, heavy putt out. Carry it, or go round the edge. |
| **Tumbleweed Territory** | **The Tumbleweed** | Rover | A tumbleweed rolls across the lane and back. It bounces you somewhere unhelpful. |
| **The Far Shore** | **The Tide Flats** | Timed water | A sand causeway that the tide covers and uncovers. Cross while it is dry. |
| **The Midnight Shire** | **Phantom Walls** | Timed wall | Walls that are there, then are not. The way through changes as you watch. |
| **Blossom Prefecture** | **The Raked Garden** | Grain surface | Raked gravel: roll along the rake lines and the ball runs true; cross them and it stops short. |
| **The Tall Timbers** | **The Log Flume** | Conveyor | A walled flume runs downhill to the green. Get into it and it carries you; miss the mouth and it is the long way round. |
| **The Upper Air** | **The Updraft** | Wind on a flying ball | A ramp throws the ball into a fan's updraft that carries it further (or blows it off line). |
| **The Grand Bleachers** | **The Mexican Wave** | Timed walls in sequence | A row of boards that rise and fall in turn, like a stadium wave. Thread the gap as it travels. |
| **Chrome Commons** | **The Maglev Magnet** | Attractor | A magnet bends the ball's line toward it. Use it to curl round a corner, or fight it. |

The seasonal fairs:

| Fair | Signature | Mechanism |
| --- | --- | --- |
| **The Autumnal Festival** | **The Leaf Pile** (a soft heap that stops a ball dead) | Sticky surface, small and round |
| **The Winter Revels** | **The Ice Rink** (the ball runs and runs) | Slick surface |
| **The Spring Faire** | **The Maypole** (ribbons sweep round the pole) | Spinner |
| **The Summer Fete** | **The Sprinkler Run** (jets push the ball sideways on a beat) | Wind (timed) |

New monthly provinces take a signature from their **kit theme** (src/lib/province-kit.js), so a province approved
next spring arrives with one too:

| Kit theme | Signature |
| --- | --- |
| seaside | Tide Flats or Wave Machine |
| woodland | Log Flume |
| sweets | Taffy Pull |
| farm | The Grain Belt (conveyor) |
| frost | Ice Rink |
| desert | Tumbleweed |
| night | Phantom Walls |
| city | Travelator (conveyor) or Magnet |
| sky | Updraft |
| sport | Mexican Wave |
| volcano | The Lava Geyser (launcher) |
| garden | Raked Garden |
| space | The Low-Gravity Ramp (a launcher whose flight lasts longer) |
| castle | The Drawbridge (timed water under a timed bridge) |
| general | none: the province's holes use the shared beats |

Tone (AGENTS.md): every one is an ordinary, slightly ridiculous thing. Nothing sacred, nothing sharp, nothing that
reads as harm. The Gazette and the Ministry get to have opinions about all of them ("Milk Geyser cleared for
eruption by the Ministry of Dairy, subject to forms").

## How signatures fit the generator

- A signature is a **beat**, with a `province` (or `kit`) field. The composer deals a province's signature only in
  that province's holes.
- **How often:** tier 1 never (the province is introduced with the shared beats); tiers 2 and 3 once each; the
  championship always, as one of its three sections. That makes the signature the thing a player masters on the
  way to the championship.
- **Cost:** measured like every beat, by the slow inspection, and kept in the cost table. A test fails if a
  province has no signature, if a signature appears outside its province, or if a signature beat's version moved
  without the table being rebuilt.
- **Robot:** it already plays with the real physics, so it judges every mechanism correctly from day one. Two
  additions: its route map counts each mechanism's ground as awkward (as it does molasses and bumpers), and its
  "wait for the shutters" step works for every timed mechanism, not just windmills.
- **Calibration:** timed mechanisms are where people and the robot will differ most (reading a clock under
  pressure). The tester pack should include every signature.

## How this fits the province work on main

The founding-province audit on main (`docs/founding-province-audit.md`) points at the same gaps: Lunar Dairy's
hole scenery is "rockets, rocks; no dairy" (the Milk Geyser is the dairy); Windmill Canton "needs a second
signature only the Canton has... oversized gears" (the Gear Turnstile); Fondant Hills' candy lives only in its
landmark and scenery (the Taffy Pull). Each signature belongs in the province's signature table
(`docs/province-lookdev.md`, section 4) as its hole piece. The province session is building the shared registry;
what the holes need from it is in docs/province-registry-handoff.md.

## One province registry (proposed 2026-11-07; handed to the province session)

Today there is no single place that says what a province is. Its look is spread over five files, and the hole
generator is told almost none of it:

| What | Where |
| --- | --- |
| The four founding provinces' names, colours and Gazette lines | `src/lib/i18n.js` (`SEASONAL_THEMES`) |
| Every province's map colour, terrain kit, slot and landmark; frontier and fair colours | `src/lib/world.js` (`FOUNDING`, `FRONTIER`, `SEASONS`, `PLACES`, `LANDMARKS`) |
| The scenery round each hole | `src/game/asset-manifest.js` (`THEME_SCENERY`, by theme id) |
| A monthly province's kit theme, championship and ball names | `src/lib/province-kit.js` and the approved line |
| Championship names | `src/lib/world.js` (`BOSS_NAMES`) |

The generator receives only `theme`, and only to pass it on: the hole's shape and beats ignore it. The engine reads
the theme's colours and its scenery list. So a province's map, its holes and its town scenes can drift apart.

The proposal, on the pattern of the people registry (`src/people/registry.js`, one list joining several sources):
**`src/lib/provinces.js`**, one pure record per province (founding, frontier, fair and monthly), and every screen
reads it.

```
provinceProfile(id) ->
  identity    id, name, shortName, icon, kit theme (seaside, sweets...)
  palette     turf, wall, floor, accent, flag, ground (the map's colour too)
  place       terrain kit, landmark, setting                       (the map, as today)
  course      signature beat and its mechanism; beat leanings (Pink-Beak leans to water, Windmill Canton to
              mill gates); off-course ground material; rail style; route dressing (lamps, bunting, fences)
  scenery     near, far, sky and clouds bands; set pieces by plot size (small, medium, large)
  words       championship names, ball names, Gazette lines, section sign wording
```

- **The generator gets the `course` part as plain data** (`generateHole(seed, { province: profile.course })`), not
  by importing the registry, so it stays pure and free of the map's code, and the hole key includes it. Its
  signature, leanings and set-piece sizes then shape the hole.
- **The engine gets `palette`, `scenery` and `course` dressing** from the same record, so the course, its scenery and
  the province's place on the map always agree.
- **Monthly provinces** build their profile from their kit theme and the approved line, so they fit the same mould.
- **Tests:** every province has a complete profile; every asset it names is in the Polyfork manifest; every
  signature exists as a beat; a hole's palette is its province's map palette; a province's set pieces and dressing
  come from its own model list, so nothing from Lunar Dairy turns up in Fondant Hills.

This is the first thing to build, before the signatures and the pre-made files: both read it.

## Pre-made holes (decided 2026-11-07)

**Built 2026-11-07** (`src/lib/hole-book.js`, `scripts/hole-book.build.js`, `npm run holes:book`): the world book
(180 holes: every place at every tier, every championship and the fairs in range; 170 KB, 27 KB compressed) and a
book per month of days (about 75 holes, 70 KB, 9 KB compressed), November 2026 to April 2027. The game loads the
world and this month's and next month's books, and serves from them before the device's cache or the worker; in
the browser, the daily and the map now start no worker at all. Tests: every job each book lists is answered
without making anything; every place, tier, championship and day in range is there; a sample made afresh matches
the book exactly; every booked hole keeps the rules; a book from other code is refused. Shaped holes join the book
when they join the rota and the world.

Holes are not made on the player's device while they wait. Most are made, rated and tested ahead of time and
shipped.

- **The world's holes in a file.** Every province's holes at every tier, and every championship, made by the
  generator at build time into a versioned file that ships with the game (`src/game/holes-world.json`, or one file
  per province so a phone loads only what it opens). The generator is still the system: the file is its output,
  made early. A test rebuilds a sample from the seeds and checks it matches the file, so the file can never drift
  from the code; another runs every rule (playable, fair par, in band, sound shape) over every hole in it.
- **Daily, weekly and remix holes** are also known in advance (they follow the date), so they are pre-made the same
  way, a season or a year ahead per release, in their own file.
- **Still made on the device**, in the hole worker and cached, only for what cannot be known in advance:
  challenge links to a custom seed, quick play and unlimited tiers. These use the straight layouts and the
  quicker shaped bands, never championships.
- **New monthly provinces**: their holes are made when the owner approves the terrain in the surveyor's office and
  are stored with the approved line, like the kit, so they too arrive pre-made.

Split by size once we see it: a shaped hole is a few kilobytes, so a province's dozen holes are small, and a year of
dailies is a modest download that can load in pieces.

## Phasing

0. **The province registry** (above), moving today's scattered records into it with no change to what anyone
   sees. About 1.5 days.
1. **Mechanisms in the physics**, with tests, starting with the small ones (conveyor, surfaces, cushions, timed
   wall and water, wind, launcher, attractor), then the rover and the spinner. About 4 to 5 days.
2. **Signature beats** and the composer rule, re-measured costs, the robot's awkward ground and waiting. About 2
   days.
3. **Pre-made hole files**, the build step and their tests. About 2 days. Independent of 1 and 2; can go first.
4. **Drawing** of every mechanism with Polyfork models (geyser spout, cogs, fans, tumbleweed, flume...) and its
   tell, as part of Phase B of docs/course-pieces.md. Catalogue browsing needed for each.

## Sources

- [Golf With Your Friends (TV Tropes)](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/GolfWithYourFriends): courses and their hazards
- [Walkabout Mini Golf: Mars Gardens and Wallace & Gromit (Android Central)](https://www.androidcentral.com/gaming/virtual-reality/walkabout-minigolf-meta-quest-mars-gardens)
- [Walkabout: Alice's Adventures in Wonderland (UploadVR)](https://www.uploadvr.com/walkabout-alice-adventures-wonderland/)
- [Miniature golf (Wikipedia)](https://en.wikipedia.org/wiki/Miniature_golf): novelty obstacles and course design
- [The zany history of mini golf (Mental Floss)](https://www.mentalfloss.com/article/19567/zany-history-mini-golf): Lomma's animated hazards
