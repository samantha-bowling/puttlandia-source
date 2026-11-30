# Model gaps: what Puttlandia needs that Polyfork doesn't have

2026-11-20. A review of main (`f0b95f0`): every place the game draws something from primitives on purpose (not as a loading understudy), every `asset: null`, every "until Polyfork has..." note, and the asset tables in the design docs. Each one was checked against Polyfork's live catalogue (`GET /api/assets?q=`) the same day. Several items the docs list as missing have since been added to Polyfork, so the docs' tables are out of date (see section 3).

## 1. Real gaps: drawn from primitives today, no Polyfork model

These show up in the game now, as hand-drawn props sitting next to Polyfork models.

| # | Item | Where it shows | Drawn in | Nearest in Polyfork | Why it doesn't work |
| --- | --- | --- | --- | --- | --- |
| 1 | Postmark machine (lever) | Post Office scene | (brief out) | Cash Counting Machine | Already in Antigravity (`model-brief-postmark-and-meter.md`) |
| 2 | Taxi meter (flag) | Taxi pastime | (brief out) | Parking Meter | Already in Antigravity |
| 3 | Bonnet mascots: duck, flamingo, star, rocket, windmill, cow, cupcake | Garage, every car on the map (shop items, opening 23 Nov) | `car-finish.js` MASCOT | Rubber Duck, Toy Rocket, Cupcake, Windmill, Cow at tiny scale | Toy-scale versions of full models, not chrome hood ornaments; no star. Best as one matching set of 7 ornaments |
| 4 | Car trims: whitewall rings, chrome strip, mud flaps, spotlamps (also roof rack, scoop, chunky tyres in the m3a design) | Garage, map | `car-finish.js` | None | Check the car models' own knobs first; if they have none, these are a small "car accessories" set |
| 5 | Hole mechanisms: magnet pillar, rover, spinner bar, conveyor pad, current float | Themed holes | `hole/devices.js` | Geyser Cone and Windsock exist (swap those two, see 3) | No golf-hazard props of this kind; these need to read clearly from above and carry their "tell" (magnet glow, bar sweep) |
| 6 | Sweet / sprinkle jar | Garden keepsake (Volume One) | `home.js`, `asset: null` | Clay Wine Jar, Candy Bowl | Wrong object |
| 7 | Teacup and saucer | Companion shelf; where the fantasy companion sleeps | `home-companions.js` | Coffee Cup, Office Mug | No saucer, wrong silhouette for the shelf |
| 8 | Companion accessories: bandana, bow, little hat, knitted jumper, bell collar | Worn by companions (milestone 6) | `home-companions.js` | None | Need to sit on animals' joints; could stay primitives (they're tiny) but are the most visible "hand-drawn" items up close |
| 9 | Fishing float (quill, red tip) | Fishing pastime, close-up | primitives | Pora Reed Float (a raft) | Wrong object |
| 10 | Gnome poses (24 in the Garden Gnome request) | Gnome census, in the scene and its card | Frontyard Gnome recolours plus a pencil sketch | Frontyard Gnome (one pose) | One pose only |
| 11 | Prize rosettes (blue, red, yellow, green, gold) | Car show, zucchini show, rosette board | Drawn on screen only (2D) | None | Polyfork has no prize ribbons at all |

## 2. Designed but waiting on a model (not in the game yet)

| Group | Missing from Polyfork | Nearest / workaround |
| --- | --- | --- |
| Companions (Pet Parlour request) | Tortoise, hedgehog, alpaca, peacock, swan, flamingo (the bird), teacup dragon, guinea pig, hamster, axolotl, budgie, ferret | Sea Turtle (not a tortoise); Mountain Hare could recolour as the moon hare; the dragons are full-size |
| Garden | Tulip with a turning head, tee tree, radish, sundial, topiary, garden arch, small trellis | Weathervane could carry the Canton's "turns with the wind" idea |
| Village Fair | Rosettes, a white fête marquee, a skirted judging table, a big chili pot, show-entry cards, a trophy cup | Tents are camping or medical; Cauldron reads as witchy; Trophy Cabinet exists but no single cup |
| Bakes | Sponge cake, meringue | Standing in on the layer cake and cupcake (`judging.js`) |
| Keepsakes and Ministry props | Rubber stamp and ink pad, envelope, single postcard, sash, bronze plaque on a post, plain picture frame, boot (fishing junk) | Species ID Plaque is the closest plaque; Waybill Clipboard and Graphite Pencil exist |

## 3. Swaps you can make now (Polyfork has these; the game still draws them)

Since Sam finds hand-drawn props next to Polyfork models disconnected, these are the quick wins.

| Hand-drawn today | Polyfork model | Notes |
| --- | --- | --- |
| Pink-Beak Atoll's giant flamingo float (`seaside-follies.js`) | `flamingo-pool-float-be0902` | The key art already uses it in hot-pink; scale it up |
| Companion certificate crate ("Polyfork has no crate") | `wooden-crate-e46521`, `wooden-crate-b9c96a` | |
| Primitive parasols and beach balls (`PRIMITIVES` kinds) | `beach-parasol-fd4530`, `beach-ball-4b2a9b` | Both already used on the key art |
| Wind hazard's flag, geyser hazard's spout (`hole/devices.js`) | `windsock-d5df79`, `geyser-cone-2b5033` | Both already used in districts; keep the tell effects on top |
| Pillar box (m5 single-asset request) | `red-post-box-f12045` | Request no longer needed |
| Big old key, buoy, cloche (keepsake list) | `chest-key-458007`, `lifebuoy-on-a-post-57421b`, `glass-cold-frame-3cf74e`, `silver-cloche-platter-25dd3e` | |
| Fair dressing in the Village Fair request | `string-light-run-01ba14`, `bunting-run-2ac207`, `timber-trestle-table-024d88`, `cake-stand-ee7396`, `hay-bale-079e8c` | Village Fair request can shrink to rosettes, marquee, judging table, chili pot, entry cards, trophy cup |

## 4. Worth knowing

- Polyfork has no golf models at all: no putter, golf bag, golf cart or golf pin. The pin on every hole is the soccer corner flag, recoloured. It works, but a proper golf pin (with a cup liner) and a golf cart (a natural unlockable car) are the most on-brand requests for a golf game.
- The design docs' "to request" tables (rpg-design 13.3, m5-pastimes 10, home.md) are from 8 to 14 November and list several things that now exist (zucchini, pillar box, cake stand, string lights, bunting). Worth a refresh before the next request.

## 5. Priority (Sam asked, 2026-11-20)

**Must have** (the item is up close, already shipping or blocks something):
1. Postmark machine and taxi meter (in Antigravity).
2. Bonnet mascot set: players buy these from 23 Nov and see them up close in the Garage.
3. Code swaps (section 3): flamingo float, crate, windsock and geyser, parasols and beach balls. No new models needed.
4. Sweet jar: the only keepsake with no model (`asset: null`).
5. Teacup and saucer: on the companion shelf in every garden that has a fantasy companion.
6. Fishing float: shown close up for the whole of fishing.

**Should have** (seen often, but what's there reads fine):
7. (Moved up: hole hazards are now high priority, owner 2026-11-20. See section 7.)
8. Pet Parlour companions, only where a tier or a province would otherwise have nothing to offer.

**Nice to have:**
- Gnome poses (the recolours plus the sketch already carry the census)
- 3D rosettes (2D works), car trims, companion accessories
- Golf kit (the corner-flag pin works), garden extras, fair extras, sponge and meringue, keepsake props

## 6. Suggested order

One Polyfork request a day, not guaranteed; Antigravity for anything time-bound.

1. Antigravity now: bonnet mascot set (shop opens 23 Nov), sweet jar, teacup and saucer, fishing float.
2. Polyfork requests: Pet Parlour (biggest unlock), a golf kit (pin and cup, putter, bag, cart, tee tree, mini golf hazards: magnet, spinner, rover, conveyor), Garden Gnome, a slimmed Village Fair (rosettes first).
3. Code swaps in section 3: no new models needed.

## 7. Hole hazards (high priority, owner 2026-11-20)

Sam is open to redoing holes so they have the classic mini golf hazards that are missing.

**What the game has.**
- Physics obstacles: windmill, gnome, flamingo, sliding bumper (cupcake), boost (cup), molasses (barrel), ramp. All of these use Polyfork models.
- Mechanisms (all drawn from primitives): spinner, rover, wind, launcher, magnet, conveyor, current, slick/sticky/grain surfaces, timed walls, timed water.
- Course: slopes, raised greens, pipes, ponds.

**A. Re-skin the mechanisms with Polyfork models.** Nothing about how a hole plays changes, so released holes are safe.

| Mechanism (signature) | Polyfork |
| --- | --- |
| Spinner (Gear Turnstile) | `whimsical-gear-hub-88deb5` |
| Rover (Tumbleweed) | `tumbleweed-077954` |
| Wind (Forge Bellows) | `leather-forge-bellows-7f6d42`; `windsock-d5df79` for the gust tell |
| Launcher (Milk/Lava Geyser) | `geyser-cone-2b5033` |
| Conveyor (Log Flume) | `hollow-log-329fd7` at the mouth; the flume itself needs a model |
| Pipe mouths | `hollow-log-329fd7`, `concrete-full-pipe-section-00e1b6` |
| Magnet, sprinkler, maypole, updraft fan, wave machine | **None: make these** |

**B. Missing classics.** These need new physics and a new generator version (v4).

| Priority | Hazard | Physics | Model |
| --- | --- | --- | --- |
| 1 | Drawbridge castle (bridge lowers over a moat on a beat) | Mostly there: timed water plus timed walls | Castle front with a hinged bridge: **make**. (Castle Gatehouse and Moat Bridge exist, but the bridge doesn't move) |
| 2 | Big mouth (putt into an opening/closing jaw: frog, hippo, whale) | New: a timed mouth into a pipe | **Make** (jaw on a hinge). Avoid a clown (can read creepy) |
| 3 | Pick-a-tunnel (two or three holes in a front, each exits somewhere different, fixed rather than random so the robot can rate it) | Pipes exist; add several mouths | Front with 3 openings: **make** (barn, lighthouse or castle styled) |
| 4 | Swinging pendulum (clock pendulum or bell) | New: a blocker that swings in an arc | **Make** |
| 5 | Loop-de-loop | New: vertical track; the biggest physics job | **Make** |
| 6 | Turntable (the ball rides a spinning disc) | New | `turntable-6415d2` to check |
| 7 | Bridge over water, volcano-crater cup, camel humps | Mostly pads and slopes | Bridges: `arched-foot-bridge-0da34f`, `log-plank-bridge-a5f74f`; volcano: `geyser-cone-2b5033` |

**Released holes.** Generator v3 holes are frozen, with par locked so earned stars never shift. New hazards should go in v4, which reaches new dailies, frontier holes and level-ups. Re-dressing v3 holes (A) changes no par. Regenerating v3 holes would change par on holes beta players have already played. Do no physics work before the contest submission on Monday 23 November.
