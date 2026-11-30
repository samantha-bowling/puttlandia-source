# Generator version 4: plan and decisions

Branch `generator-v4`, cut from `main` at `903cbcd` on 2026-11-22. Design canvas: "Puttlandia v4 Holes" (a private design canvas). Handoffs: `docs/models/hazards-holes-handoff.md` (this work) and planning doc v4-places-encore-handoff (18 places and Encore, a second session).

## Why

Beta report, 2026-11-22 (98 plays, 2 players): players beat par by about a stroke on every layout; straight holes took 1.0 to 1.6 strokes in 9 to 21 seconds; a province of 10 holes cleared in about four minutes. The owner: the holes are "not fun/interesting as is". Version 4 makes holes worth replaying.

## Decisions (owner, 2026-11-22)

- **Every hole moves to version 4** at the switch. Version 3 stars stay in players' totals (stars are kept per place and tier at the best, so nothing is counted twice).
- **No frozen version 3.** An older version's challenge link, or a saved challenge, opens the same seed as version 4 makes it: the card says the Ministry rebuilt the course, and the result calls the old target honours even. Challenges keep their version (`challenges[key].v`, SAVE_FORMAT 9).
- **Restarts stay free** and uncounted.
- **18 holes per province** (six places by three tiers) plus the championship, and **Encore tiers** without end (coins, never stars). Star thresholds double (championship 36; frontier gates 60, 120, 180, then +24; the school bus 150, owner 2026-11-26). The second session builds these.
- **Heroes.** Every v4 hole is built around one hero that sits on the line, with a short way through it and a safe way round. Eleven heroes, thirty variants that play differently (`src/game/heroes.js`).
- **The hero list is dated and append only.** A hole is dealt from the heroes that had arrived by its own date (a day's holes: that day; a world hole: its province's arrival; an Encore tier: arrival plus a week per tier). Heroes added later reach new holes only.
- **Variety rules**, held by tests: no hero more than twice in a province, never twice at a place, never at neighbouring places, a repeat always another variant; the days deal every hero before repeating any, never two days running.
- **Windmill tempo**: sails at 0.55 to 0.8 of the base speed (today 1.0 to 1.5): shutters open about 0.35 to 0.55 s instead of 0.2 to 0.3 s. Slowest on tier 1. A tell before the shutters open.
- **The variety sweep** (canvas, "Variety sweep"): every existing hazard and mechanism available as supporting cast in every province, with leanings; a par mix per 18; a bigger greens library with the cup moved round the green; province signatures at three holes each; mirrored forms; colourways per province; hero chains on features and championships; a sameness check in QA.
- **The day's weather changes the day's holes** (owner, 2026-11-22). See below.

## The weather twist

The nation's weather (`src/weather/weather.js`, one sky a day, worked out from the date) adds a twist to **that day's daily and remix holes only**. World holes, weekly holes, Encore holes, quick play and challenge links to other seeds never change with the weather. The twist is placed by the generator and played by the robot, so par includes it.

| Weather | Twist |
| --- | --- |
| Fair, overcast, Rainbow Day | None |
| Breezy, Bubble Breeze | A gust strip across one section, on a clock (the `wind` mechanism) |
| Showers | One puddle: a sticky patch on the line (a `surface`) |
| Downpour | Two puddles |
| Snow | An icy patch: a slick `surface` |
| Heat | The green runs fast (a slick `surface` on the green) |
| Fog | None to play; the hole is drawn in the fog |
| Leaf Parade | A leaf pile (the existing leaf-pile beat) |
| The Lost Windmill | The day's windmills are gone (no windmill hero or piece that day) |

Consequences:
- **`weatherOn` now decides holes.** `src/weather/weather.js`'s header said the weather never changes how anything plays; that rule now holds for everything except the day's daily and remix. Its choice of kind must stay `+ - * /` only (the maths guard covers it), and a change to how it picks a day's weather changes those days' holes: the golden-holes test pins them.
- **The game must say so** (the rule "never promise a rule the game does not implement" runs both ways): the hole card and the loading line name the twist ("A breeze crosses the lane today"); the Gazette's weather line says the day's holes feel it. Copy in the Ministry's voice, never cheeky.
- **The book.** Daily and remix holes are pre-made through 2029 with their weather; the drift test rebuilds a sample.

## Phases

1. **Done** (`edc9382`, `c591787`, `3bc0b07`): physics and builders for the six new hazards (`src/game/hazards.js`; timed and speed-gated pipes, pendulum, turntable), old challenges as rebuilt courses, the dated hero list and its deals. Golden holes unchanged.
2. **Done overnight 2026-11-22 to 23** (`3fe8d4f`, `ba96afb` and after): the robot's perfect round plays as a perfect putter and judges shots at their best moment in a cycle; heroes and variants on every hole (straight lanes and shaped routes), dealt by date; the weather twist on daily and remix holes; the supporting cast; windmill tempo; mirroring of pipes, heroes, pendulums and turntables; the six new models drawn over their stand-ins (`src/game/hole/heroes.js`), with primitive stand-ins for the pendulum and turntable and pipes drawn on straight lanes; robot hands at 2.6 degrees and 9 percent; holes a club player averages under 1.8 strokes on are made again, more crowded. Sheets of real generated holes are on the canvas ("Real v4 holes", `qa/heroes.qa.js`).
   - **Not done, left for later** (owner to prioritise): re-skinning the existing mechanisms with the seven other models (turnstile, pop-up board, magnet, flume, fan, sprinkler, wave machine: they still draw as primitives); the greens library and cup placement; province signatures at three holes each; province colourways for the models; hero chains on features and championships (championships have no hero yet); the loop's ball drawn along its track (it vanishes into the loop as into any pipe); measured beat costs for the heroes (the composer uses 0.7 strokes each); a few hero variants are simplified on straight lanes (the frog's "guard", the turntable's "green" and the windmill's "corner" play as their plain variant).
   - **Found by the book build and the full suite (2026-11-23), for the owner:** a dogleg's lane is too narrow for any hero, so a dogleg keeps its bend with no hero (the alternative, the open lane with the hero, made doglegs all but vanish; `castOn` in generator.js says how to switch). A layout too narrow for the dealt hero takes a narrower one. About one straight hole in sixteen still ends on the open lane after nine failed tries on its layout (it was rarer in version 3); tuning the layouts for heroes would bring it down. The tester pack makes such a hole again from the next seed, so it stays one of every layout. Four day holes are ones a club player averages under 1.8 on (kept as a last resort); world holes like that are not served. A Windmill Friday hole whose hero leaves no room for the windmill takes the windmill as its hero; a world place whose hero cannot make its par takes another hero (`WORLD_HERO_STAND_INS`), so a place's hole can differ from its dealt hero.
   - **The obstacle mix (owner, 2026-11-23; the canvas, "The obstacle mix"):** each straight layout deals its scattered obstacles from a bag of its own (`MIX_FLAVOURS`, `dealMix` in generator.js): at most two of a kind, an active piece (bumper, boost pad, ramp or windmill) first, and a piece that will not fit is tried in other spots before the next card. Crowded holes (the gauntlet, a too-easy hole made again) and the championships keep their pools. A hero never erases a layout's signature piece (the Leap's ramp). On shaped routes the hero takes the shortest section long enough for it (`HERO_ROOMY`), and a long open leg gets one piece from `ROUTE_BAG`. The supporting cast is on about four holes in ten. On a sample of 89 book jobs, pars held (average 3.42 against 3.44); bumpers rose from 25 to 39, ramps from 9 to 13, holes of only gnomes and flamingos fell from 14 to 8 (`qa/mix.qa.js`, MIX_SIDE=book and fresh). Boost pads are leaned on half as much as first drawn: at full lean they made holes easier. A hole the day's weather leaves no room for gets a last round without its twist rather than the emergency lane.
   - **Speed:** rating a hole with anything on a clock costs more (about 1.5 to 5 s for a shaped hole on a desktop). Days and world holes are pre-made in the book; quick play, Encore tiers and challenge links to made-up seeds are made on the device in the hole worker.
3. **The switch, done overnight 2026-11-22 to 23 (this pull request):** `GENERATOR_VERSION` 4, the new fingerprint, the hole books rebuilt under version 4 (2026-11 to 2029-12: the days and world.json as the world is today), the challenge's hole version as save format 11 (after Ministry Permits' format 9 and the story drives' format 10), the full suite, an adversarial review and its fixes. **Left for the owner:** the merge, after vetoing holes on the canvas ("Real v4 holes"); the second session's 18 places and Encore tiers, which rebuild world.json again; a tester round before the Base44 downgrade on 5 December 2026.
