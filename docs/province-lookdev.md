# Province Look Development Handbook

How a province gets its look, and how that look is carried from the walkable district to the map (and the
holes) so the three read as one place. Written from the first pass, Pink-Beak Atoll's "silly seaside"
(2026-11-08), as the process every province follows. The rules it works inside are `AGENTS.md` and
`docs/province-continuity.md`; this handbook is the how-to.

## 1. The rules a look pass works inside

- **Every district has a landmark** (`landmark`, `src/game/districts/landmarks.js`). A founding district's is
  the map's own model, the one model a district may share with the map. Its footprint is measured
  (`qa/district-footprints.js`); it counts as a signature.

- **Sizes never move.** A district keeps its `half`, `walkHalf`, fence inset and gates. On the map, nothing
  changes a POI, a lane, a green or the landmark's `radius`: new map dressing fits inside ground the province
  already has (the landmark's radius is the usual home).
- **Holes never move.** No change to the generator, the physics, the caddie, `GENERATOR_VERSION`, seeds or
  `THEME_SCENERY` counts. The golden holes must pass untouched.
- **Models.** Since 2026-11-10 (owner) a district, the map and the province's holes **share** Polyfork models:
  the map should look like the district, so a district drawn on the map (`onMap`, AGENTS.md, World Map) is
  built from the same models, and a palm or a beach ball in a hole may be the district's own. Primitives are
  for things Polyfork has no model of (the Atoll's giant flamingo float) and for understudies. The old rule
  (a district used none of the map's models, and anything shared was drawn from primitives) is retired.
- **New Polyfork models** in a district go through the catalogue (`tests/fixtures/district-catalogue.json`,
  real size and knobs) and the surveyor's model check (`src/lib/asset-check.js`). Fit and tone apply: ordinary
  objects only, nothing sacred, no weapons, no children.
- **Phones.** Small dressing is `detail: true`; follies use few segments on phones. Record the draw count.

## 2. The process, step by step

1. **Read what is there.** Start from the province's profile in the registry (`provinceProfile(id)` in
   `src/lib/provinces.js`): it joins the district file (`src/game/districts/<id>.js`), the map entry in
   `src/lib/world.js` (`PLACES`, `LANDMARKS`, the theme), the hole scenery (`THEME_SCENERY` in
   `src/game/asset-manifest.js`), the theme's colours (`src/lib/game-data/calendar.js`) and the course block, and
   names the file each part comes from. Write down the province's identity in three or four words (the Atoll:
   "silly seaside, pink, wet"), as its `words` in `src/lib/province-looks.js`.
   Each province's signatures table is now data there too (`signatures`: `{ key, district?, map?, hole? }`), not
   only prose in section 4: a look pass adds its rows to both, and `tests/provinces.test.js` checks every row has
   a district or a map piece.
2. **Choose the signatures.** Three to six things a player should recognise from the road and again on foot.
   Each needs a district piece and a map piece; write the pairs in the province's record (section 4).
3. **Put the look in the district's data, never in the engine.** Colours go in `look`, oversized shared
   pieces in `follies`, drawn-only water and dressing in their own lists (the Atoll's `tidePools`). The
   engine reads them generically, so the next district gets them for nothing.
4. **Describe the miniature in the district's data** (`preview`): which buildings to copy (`of`, drawn from
   their own understudy at `scale`), which follies, where round the landmark (`at`, a bearing from its front),
   the pond's colour and kerb, and the landmark's own stand-in if it has one. The map draws it from that data
   (`src/game/overworld/preview.js`); `previewPlacements` in `src/game/district-layout.js` is the arithmetic.
5. **Test the placements**, pure arithmetic, in `tests/district.test.js`: floats wholly in water, solid
   follies on dry land clear of every building, prop and resident, inside `walkHalf`, part of the obstacles;
   the miniature outside the kerb, inside the landmark's radius, its pieces off each other, every `of` a real
   building. The existing walk tests (every gate to every door) must still pass with the new obstacles.
6. **Run everything**: `npm run lint`, `npm test`. Expect only the district's and the map's engine scene
   fixtures to change. Read the diff (section 3) before recording them.
7. **Look at it.** `/district/<id>` at 390x844, 320x568 and 1280x800, with and without the CDN; the map at the
   same sizes, driven up to the province; the province's holes, to see the hole scenery still agrees.
   Settings: high contrast and calm camera (floats stop bobbing).
8. **Record it** in section 4: the signatures, the numbers, what was checked by eye and what could not be.
9. **Owner's review.** The province's look is approved by Sam. Only then is the visual baseline re-recorded
   (`npm run qa:engines`, `qa/baseline/engines/`) and the step marked done in `docs/province-continuity.md`.

## 3. When a fixture or baseline may change

| Change | Allowed when | Record it |
| --- | --- | --- |
| `tests/fixtures/engine-scene.json`, district and world cases | The pass added drawing on purpose; the API fixture is unchanged; `notDisposed` stays 0 | Old and new draws per case, in section 4 and the commit |
| `qa/baseline/engines/` | After the owner's review, on a machine with Chrome that can reach polyfork.dev | The date and who approved |
| `tests/fixtures/engine-api.json`, golden holes, Chronicle and townsfolk goldens | Never in a look pass | |
| Any other engine's scene cases (golf, town, key art) | Never in a look pass; if one moves, the change leaked | |

Re-record engine fixtures with `UPDATE_ENGINE_FIXTURES=1 npx vitest run tests/engines.test.js`, then run it
again without the flag.

## 4. Province records

### Pink-Beak Atoll: silly seaside (2026-11-08, waiting on the owner's review)

**Identity**: a candy-pink, very wet, slightly ridiculous seaside, the flamingo float as its mascot.

**Signatures, district to map**

| Signature | On foot (`src/game/districts/pink-beak-atoll.js`) | On the map | In the holes |
| --- | --- | --- | --- |
| The flamingo float | Two giant procedural floats bobbing in the lagoon (`follies`) | The landmark, Polyfork's flamingo float, in its pond; with no CDN its stand-in is the same procedural float | `flamingo-pool-float` in the hole scenery |
| The lagoon | Lagoon colour `#5FD3C6`, pale shallows round every lobe, tide pools, surf and foam round the sand | The landmark's pond takes the lagoon's colour; its kerb is pink | |
| The beach huts | Coral, mint and sky huts on the south beach; their understudies now wear their colourways | The same three huts, from the same understudy data, at 0.6 scale round the pond | |
| The lifeguard tower | Lifeguard Tower on the south-east point | The tower's understudy at 0.6 scale | |
| Parasols and beach ball | Three giant parasols and a beach ball you walk round | Two parasols and the ball round the pond | Beach parasol and beach ball in the hole scenery |
| Pink | Candy-pink shore and gate paths (`look.path`) | Pink kerb | Theme wall colour `#ec4899` |

**What changed**: `look`, `tidePools`, `follies`, `preview` in the district data; hut understudy colours;
`src/game/seaside-follies.js`, `src/game/district/follies.js`, surf, shallows and tide pools in
`src/game/district/ground.js`; `src/game/overworld/preview.js`, called from the landmark builder in
`src/game/overworld/roadside.js`; `previewPlacements` and solid follies in `districtObstacles`. Sizes,
gates, the lagoon's lobes, the shore path, every Polyfork model and knob, the cast and every hole: unchanged.

**Numbers** (engine harness, models not loaded): district phone 146 to 183 draws, 28 to 44 materials; map
phone 415 to 451 draws. Nothing left undisposed. The miniature is culled past the fog like the landmark.

**Checks**: lint and all 615 tests pass, including three new ones (follies placed, follies walked round, the
miniature fits). Engine scene fixtures re-recorded for the world and district cases only. The district was
looked at on a phone (390x844) with the real models: path, tide pools, parasols and surf all read.
**Owner's review (2026-11-10)**: about 70% there; felt flat and spread out, with hand-built pieces where
Polyfork has models. Answered by the condensed pass below.

### Pink-Beak Atoll: condensed (2026-11-10, waiting on the owner's review)

**Owner's direction**: a condensed downtown rather than a wide beach; NPCs walking about and talking; more palms
and greenery from Polyfork; Polyfork models in place of the hand-built pieces; white homes are fine; bright,
colourful set dressing with some exaggerated scales for fun; and the map drawn like the district.

**What changed**: the island is a 27 m circle (was 40; `half` 33, `walkHalf` 30), bulging south for Main Street,
round the same lagoon, shore path, four businesses and landmark. Main Street curves along the south of the
lagoon: five cube houses (Mediterranean kit, whitewashed, the four village door colours) with bougainvillea and
basil, seafront lamps both sides wherever the homes leave a gap, bunting strung across the street lamp to lamp
(hung, as in Puttington), and palms between. The huts line the north-east shore with their doors to the lagoon
and bright roofs; one is on the west beach, by an ice cream cart. The beach moved south-east (the gathering
place keeps its id, `south-beach`). The giants: a beach ball the size of a car, a bucket and spade, a sandcastle
taller than its architect, three parasols in the game's colours and the Big Chair by the kiosk. Palms (22), ferns,
tamarisk, sea holly and marram from a seed (`scatterIn`, src/game/dressing.js), kept off the shore path, the gate
lanes, doors and the street. The cottages, the primitive parasols and ball, and the generated lamps, planters and
letterboxes are gone. On the map the Atoll is drawn as the district (`onMap`), so the miniature round the landmark
is no longer drawn. The locals walk and chat (src/game/district-walkers.js).

**Numbers** (engine harness, models not loaded): district phone 298 to 295 draws; map phone 456 to 420, with models
498 to 538. Real models were checked in headless Chrome against polyfork.dev (district from above and down Main
Street; the map round the Atoll).

**Still to do before approval**: the owner's review; the visual baseline (`qa/baseline/engines`); 320x568 and high
contrast by eye.

### Fondant Hills, Windmill Canton, Lunar Dairy: condensed (2026-11-10, waiting on the owner's review)

**Owner's direction**: the Atoll's pass for each of the other founding provinces: condensed, a coast-shaped
footprint, Polyfork models throughout, bright set dressing at exaggerated scales, drawn on the map as itself
(`onMap`) as each lands. Fondant's homes an eclectic mix; no steam engine for the Canton, something on theme.

**Fondant Hills (candy village)**: a 26 m coast with Sugar Lane through it. Homes are a mix: four thatched cottages
and a porch cottage, with mushroom cottages and a gingerbread house as follies. The giants are lollipops,
candy canes, donuts and cupcakes. Pink globe lamps hold bunting across the lane, with cherry trees lining it;
cherry and shade trees, round bushes and sunflowers come from a seed.

**Windmill Canton (clockwork village)**: a 26 m coast with Mill Lane, the stream and the windmill (kept on Lost
Windmill days). The cottages have bright slate roofs, beside a clock tower, a signal box and a pump house. The
clockwork signature (in place of the steam engine) is a 9 m station clock and a giant weathervane, with pinwheels
lining the lane where other districts have trees.

**Lunar Dairy (moon farm)**: a 26 m coast round the fenced pasture and its three cows. The milk bar is joined by
a barn, two silos, a farmhouse and a greenhouse, with the rocket on the west. The giants are milk churns and a
tracked crawler, with craters in the turf. Landing beacons light Moon Lane, and copper-leaf trees stand in for
the green.

All three: the locals walk and chat (src/game/district-walkers.js), and the day's weather falls as in Puttington.
Story-place ids are unchanged and pinned (`tests/district-landmarks.test.js`), and new models are catalogued
(`qa/catalogue-add.js`). The engine fixtures were re-recorded for the district and world cases. Real models were
checked in headless Chrome on foot and on the map.

**Still to do before approval**: the owner's review; the visual baseline; 320x568 and high contrast by eye.

### Cinder Parish: hot springs on the old lava (2026-11-10, waiting on the owner's review)

**Identity**: a cosy hot-spring village on a cooled lava field. The province's own words (the volcano theme): Hot
Coals, Ember, Hot Spring, Toasty, Kettle, Simmer.

**What it is**: a 26 m coast bulging north and south. Three steaming spring pools in the middle, walked round on
warm stones, the bathhouse (sento, cedar and clay) over them. The cocoa stand is the Parish's business (the plan's
`kiosk`); the Ember Green (the plan's `green`) has its fire pit and log benches. Ember Lane runs along the south:
garland lamps, lit, with warm bunting across; four plate cottages in orange, mint, red and cream, and a red-roofed
log cabin to the east. The giants are the kitchen's: a diner-red toaster the size of a shed, a marshmallow on a stick
taller than the cottages, a kettle grill you could park in. Geysers (one erupting), basalt columns, glowing scoria,
scorched trees that came back green, ferny boulders. The twisted oak is the landmark, as on the map.

**Still to do before approval**: the owner's review; 320x568 and high contrast by eye.

### The Far Shore: the windy harbour (2026-11-10, waiting on the owner's review)

**Identity**: a breezy harbour at the edge of the map. The province's own words (the seaside theme): Driftwood,
Rock Pool, Lighthouse, Shipshape, Salt Water. Not the Atoll: green turf to the water, northern light.

**What it is**: the map's red-and-white lighthouse on the north-east headland; the harbour basin to the south-east,
walked round on the quay, with bollards; the boathouse (Aegean blue, doors open) on its west side. The tea hut is
the plan's `kiosk`; the Harbour Green (the plan's `green`) has three kites taller than the lighthouse door planted
round it. Harbour Row: seafront lamps with harbour-blue bunting, beach huts in coral, mint and buttermilk; two
thatched cottages to the west. A verdigris anchor the size of a car, dinghies pulled up on the grass, a windsock on
the north field, a red flag by the water. Marram, sea holly and a few windswept trees.

**Still to do before approval**: the owner's review; 320x568 and high contrast by eye.

### Blossom Prefecture: the garden town (2026-11-10, waiting on the owner's review)

**Identity**: a garden town in full bloom. The province's own words (the garden theme): Petal, Best in Bloom,
Watering Can, Picnic Blanket, Greenhouse, Seed Packet. Nothing sacred.

**What it is**: the grand cherry (the map's landmark) in blossom to the north-west; the koi pond in the middle,
walked round; the Flower Show held in a terracotta flowerpot the size of a house, vines up its sides; a greenhouse
and a mint-iron conservatory to the east. The open-front tea house is the plan's `kiosk`; the Viewing Lawn (the
plan's `green`) has picnic tables at its edge and three daisies taller than the townhouses (gold, crimson, white).
Petal Lane: floor lanterns, lit, pastel bunting, cherries between; two machiya townhouses. A watering can the size
of a car, a wheelbarrow full of soil. Cherries, maples, azaleas and flower beds.

**Still to do before approval**: the owner's review; 320x568 and high contrast by eye.

### Marshmallow Lakes: summer camp (2026-11-10, waiting on the owner's review)

**Identity**: a lakeside summer camp. The province's own words (the woodland theme): Acorn, Pine Cone, Toadstool,
Woodpile, Birdsong, Mossy, Bark; and the marshmallows in its name. Nothing that shoots, nothing sacred.

**What it is**: the campfire ring (the map's landmark), lit, with folding chairs round it, at the camp's heart; the
lake to the east with its canoe rack and a canoe pulled up; the picnic shelter (the mess) to the north; tents
(canvas and dome, in orange, cream, tomato and turquoise) and a hammock; the yellow snack shack is the plan's
`kiosk`; the Sing-Along Lawn is the plan's `green`. Lakeside Trail: green lamps, warm bunting, two A-frame cabins.
The giants: two pine cones as tall as a tent is wide, an acorn cup you could sit in, a glowing toadstool taller than
the cabins, and a marshmallow on a stick. Tall pines and birches, ferny boulders.

### The Soggy Bottom: low tide (2026-11-10, waiting on the owner's review)

**Identity**: a fishing hamlet on the flats at low tide, where everything is a little damp. The province's own words
(the seaside theme): Low Tide, Rock Pool, Barnacle, Salt Water. Not the Atoll's beach nor the Far Shore's harbour.

**What it is**: the marsh pool in the middle, walked round on its bank; the giant clam on its plinth (the map's
landmark); the teal fish shack on stilts is the plan's `kiosk`, with nets, pots and barrels; the Puddle Green is the
plan's `green`, with puddles drawn in the grass and duckboards over the wettest of it. Lineside huts in red and blue
on Puddle Lane, and a red wash house. The giants are the weather's: paper umbrellas the size of a gazebo, a rubber
duck stranded by the tide, a red starfish you could lie on, cattails taller than the huts, a tide post. Shade trees,
willow coppice, reed beds.

### Tumbleweed Territory: the crossroads (2026-11-10, waiting on the owner's review)

**Identity**: a sunbaked desert crossroads. The province's own words (the desert theme): Dust Devil, Cactus, Dry
Spell, Tumbleweed, Sandstone, Heatwave, Mirage, Sunbaked. A crossroads, not a gunfight.

**What it is**: the cherry-chrome diner (the plan's `kiosk`) to the north; the sage general store, the cream post
office, a red water tower on its timber stage and a red windpump; the Crossroads (the plan's `green`) with its well;
the saguaro (the map's landmark). Dusty Road: warm stone lamps, warm bunting, two refuge huts. The giants are the
heat's: tumbleweeds as tall as the huts, a strawberry ice cream cone melting in the heatwave, a rocking chair for a
giant's porch, a prickly pear, and a saguaro twice the landmark's height. Saguaros, agaves, prickly pear, red rock.
No water.

### The Midnight Shire: the night shift (2026-11-10, waiting on the owner's review)

**Identity**: a harvest village that keeps the night shift. The province's own words (the night theme): Midnight,
Lantern, Owl, Night Shift, Moonbeam, Candle, Pyjama, Stargazer. Cosy, not spooky.

**What it is**: the great jack-o'-lantern (the map's landmark), lit, with a goofy face; the moon pond, walked round;
the pumpkin stand is the plan's `kiosk`; the Moonlit Green is the plan's `green`; the hay barn to the north; the
pumpkin patch on turned earth with three pumpkins the size of a shed (orange, heirloom blue, ghost white) and a
scarecrow keeping watch; a brass candle lantern taller than a person and a paper-bag lantern by the green. Lantern
Lane: lantern posts with string lights strung across; thatched cottages. Autumn trees, hay, pumpkins.

### The Upper Air: the sky farm (2026-11-10, waiting on the owner's review)

**Identity**: a sky farm that grows the weather. The province's own words (the sky theme): Hot Air, Cloudburst,
Tailwind, Altitude, Weather Balloon, Updraft, Kite String, Drizzle. Nothing that fights: the scrap aeroplane is a
crop duster, parked.

**What it is**: the hot air balloon (the map's landmark) resting at the edge of the Launch Field (the plan's
`green`), with a small balloon tender, the crop duster and a windsock; the red weather stand (the plan's `kiosk`)
on the crossing's corner; the mint boiler hall that makes the hot air, with steam off its vent; a cream silo, a
windpump and the cloud shed; three gabled farmhouses. Tailwind Road and Kite String Lane cross north-east of the
middle (the crossroads, off centre): brass post lamps and pastel bunting. The giants are the sky's, come down to
the ground: a cloud resting on the grass, dandelion seeds the size of a person, a rainbow pinwheel and an arrow
weathervane taller than a house. Fruit trees, leafy bushes, wildflowers; the salvage kit's own fence. No water.
On the map its farm stand and balloon tender dress the greens.

### The Grand Bleachers: match day (2026-11-10, waiting on the owner's review)

**Identity**: a sports town where every day is match day. The province's own words (the sport theme): Season
Ticket, Instant Replay, Half Time, Photo Finish, Scoreboard, Kick Off, Mascot, Overtime.

**What it is**: the Pitch (the plan's `green`) in the middle with its corner flags and the match ball (the map's
landmark) on its plinth at the north end; the running track round it as the ring, and every path in town track red;
the bleachers on the north side (claret-and-sand terraces), the press box behind them and two floodlights; the
claret refreshment kiosk (the plan's `kiosk`), the players' tunnel, the turnstiles at the south gate, the
groundsman's shed with his roller and line marker, a dugout and the scoreboard; three crossing keeper's cottages.
The giants are half time's: a hot dog as long as a car, a takeaway coffee, a crate of water bottles. Shade trees and
hedges round the ground. No water.

### Chrome Commons: the town of tomorrow (2026-11-10, waiting on the owner's review)

**Identity**: a tidy town of tomorrow where everything runs on time. The province's own words (the city theme):
Rush Hour, Timetable, Neon, Traffic Cone, Lamp Post, Parking, Express, Turnstile. A small, friendly suburb of the
future, not a city of towers; nothing that patrols (the kit's security cruisers stay out).

**What it is**: Express Avenue, a wide white boulevard straight up the town from the south gate to the north, lit
by neon pylons for lamp posts and lined with canopy trees; the neon pylon (the map's landmark) at the corner of
Timetable Square (the plan's `green`), with its water basin and capsule benches; the sage coffee kiosk (the plan's
`kiosk`); the vertical farm (three floors), the transit shelter, a signal gantry over the avenue, a hover pod on
charge and a holo billboard; three detached brick and clapboard townhouses. The giants are the commute's: a traffic
cone taller than a townhouse, a royal blue station clock, a parking meter and a kick scooter. The kit's own glass
fence. No water. On the map its coffee kiosk dresses the greens.

### Follow-ups to the last three (2026-11-10)

- **The Upper Air's cloud floats.** Props take `lift` (metres above the sand, on foot and on the map); the cloud
  hangs 4.5 m up with nothing solid under it, and no tree grows beneath it (it would read as the cloud's trunk).
- **The Grand Bleachers' stand faces the Pitch.** Checked close up: the terraces rise away from the track to the
  press box, with an end wall on each side. From straight above, the crush barriers and flags read as a grid; on foot
  it is a stand.
- **On the map, a district's small stands dress the greens** (the Upper Air's farm stand and balloon tender, Chrome
  Commons' coffee kiosk), as every frontier district's loose things do; kept, by design.

### The season's fairs: four fields of their own (2026-11-10, waiting on the owner's review)

**What changed**: the seasonal province (one block north of Puttington) was the cozy farm kit on the map and a
generated plan on foot. Each season now has its own hand-made field (`src/game/districts/autumnal-festival.js`,
`winter-revels.js`, `spring-faire.js`, `summer-fete.js`), drawn on the map as itself. The field is the same every
year; the people are that year's (`<season>-fair-<year>`, dealt by `dealCast` for that id, so each year brings new
faces, as before). Each keeps the farm's room on the map (`map: { reach: 33 }`, `mapReach: 33` on its SEASONS line),
so no fair's holes or greens move. Each names its own story places (`spots`). The fair's signature on the course is
echoed in the middle of each field.

| Fair | Identity | Layout | Middle | Giants |
| --- | --- | --- | --- | --- |
| Autumnal Festival | the harvest fair | grid: the corn maze's four lanes in a # | Leaf Pile Square | toffee apple, cherry pie, acorn |
| Winter Revels | the Christmas market | market square: one rink in the middle, the stalls round it, four lanes in | the rink | snowman, gingerbread house, bauble, present, toboggan |
| Spring Faire | the blossom fair | star: six paths out from the sunflower, like a maypole's ribbons | the sunflower | kite, seedling, sunflower seed, watering can |
| Summer Fete | a village fete in a heatwave | spiral: one path coiled like a hose to the paddling pool | the paddling pool | watermelon slice, beach ball |

### Lunar Dairy round its crater (2026-11-11, owner: "show a crater with maybe a little asteroid in the middle")

The founding four's review found three of them (Fondant Hills, Windmill Canton, Lunar Dairy) on the same south arc
the frontier districts were copied from. The Dairy goes first: the farm now sits round a crater in the middle, the
little asteroid that made it (iron-rust) still in it; the Rim Walk goes round the edge with landing beacons, and Moon
Lane runs straight off it to the south gate between the farmhouse and the greenhouse. The pasture (smaller, ten fence
runs) is east of the crater with its three cows, the milking green west by the Milk Bar. Every id, resident and
story place is unchanged; only where things stand moved. Fondant Hills and Windmill Canton followed (below).

### The fairs, brighter, and the map's landmarks bigger (2026-11-11)

Owner: "the different seasons... like those cliche fairs and markets... a vibrant cartoon version. Doesn't have to be
a complete re-do, just a little upgrade"; the autumn fair looked best and is kept as it was.

- **Winter Revels: a Christmas market round an ice rink.** The rink is in the middle (the gathering place, `ice:
  true`), open ice with nothing standing on it (owner, 2026-11-11: the boards and the tree on the ice read oddly, so
  both are gone and the lit tree stands by the market); the market's stalls stand round the ring facing it,
  under string lights; the hot cocoa stand is the business. On the ice a visitor skates
  (`src/game/district-ice.js`): half as fast again, a skater's sway, and still sliding a moment after they stop,
  never off the ice or into anything (tests/district-ice.test.js).
- **The Spring Faire: a cherry blossom festival.** Cherry trees in flower along every path, lit paper lanterns, three
  food stalls open under the blossom, fallen petals pink on the grass.
- **The Summer Fete: a seaside fete.** A row of beach huts, striped tents (the tombola, the cake stall, the coconut
  shy), parasols and deck chairs round the paddling pool, flower beds, brighter grass.
- **Landmarks on the map are drawn 1.4 times their spec** (`LANDMARK_BOOST` in src/lib/world.js), with a quarter more
  ground; the map only, so a hole's set piece is unchanged. A country too crowded for the roomy search finds its
  landmark a place closer in, so none is lost.

### Fondant Hills and Windmill Canton re-laid; three provinces lifted (2026-11-11, owner: "the same level of excellence for all of our fairs and provinces")

- **Fondant Hills: a grand avenue.** Sugar Lane is five metres wide and runs straight from the south gate up to the
  cake, homes facing each other across it, the giant mushrooms and the candy cane pulled back to the edges so the
  cake is seen the whole way up (`CAKE_VIEW` stays clear).
- **Windmill Canton: a canal town.** The millstream is a straight canal across the town (`CANAL_Z`), crossed at two
  footbridges (dry gaps in the water under the bridge decor) and widening into a mill pond with the water wheel; the
  towpath goes round it all, the windmills stand at either end, and Mill Lane crosses the canal north to south.
- **A street-level review of all nineteen districts** (camera at 4.5 m, 20 m back) found three below the fairs'
  bar, each given a light pass with no ids, residents or story places moved:
  - **The Soggy Bottom** read as pale dry grass: now marsh green (ground, surround and green), a deeper teal pool
    with giant lily pads (`lily-pads-b0c5d0`) and a giant toad sitting on the biggest (`beelzebufo-giant-frog-29beae`),
    harbour-blue bunting.
  - **The Far Shore's** harbour was empty water: two fishing boats ride at their moorings in it
    (`small-fishing-boat-4ac0e3`), striped deck chairs on the sand across it, the turf greener.
  - **The Midnight Shire** read as a day village: a dusk sky all day (`look.sky`, violet), a bluer ground, and the
    Moonlit Green ringed with seven lit paper-bag lanterns.

### Gate Seven, Last Tuesday, Mistletoe Flats: the approved terrains' own districts (2026-11-23)

Owner, 2026-11-23: "a hand made district for all of the future districts that aren't already done." The three
provinces approved that day were the only ones still on the generated plan (a square lawn, the coffee kiosk, campus
benches, a theme's stand-in landmark), and Polyfork ships the Airport and Christmas Village kits with no composed
place, so the map drew stand-in blocks. Each now has its own district on a natural coast, drawn on the map as itself
(`onMap`; its room and country colour in `APPROVED_MAPS`, src/lib/world.js), with the 2027 calendar canvas's look:

- **Gate Seven** (May 2027): the concourse as high street, terminal modules as gate lounges, check-in desks for shops,
  the baggage carousel in Carousel Square (the green), the Departures Board as landmark (9 m on foot, 12 on the map),
  the tower and the fully booked hotel drawn small, two parked planes, the runway and its edge lights. Never placed:
  security, passport control, customs, queue barriers, the crash tender and fire station.
- **Last Tuesday** (August 2027): the palisade as the district's fence, log houses round the campfire common, the post
  hut as the business, the workshop row out to the crater, the Time Core (teal) behind a polite fence and a sign, the
  owner's own sundial (`own-garden-oddities`, kind sundial). Never placed: the kit's hide-working pieces, flint
  knapping and its seam, the edge-maintenance station.
- **Mistletoe Flats** (December 2027): the candy cane arch at the south gate, the high street (lights shop, ornament
  shop, toy bench, hot cocoa), the ice rink with market stalls round it, the Village Tree with the Giant Ornament Ball,
  a chalet, the reindeer stable, the sledging run and the frozen river, all on snow. Never placed: the kid and the
  snow fort, both elves, the letters-to-Santa mailbox, the candy shop, candy cane path markers, gingerbread house and
  treat table. Its people wear the kit's bodies; the custodian is Mrs Claus and local-1 Nick Winters (owner).

Checked by eye at 390x844 and 1280x800 on foot and on the map, with Polyfork reachable, on each arrival month.

Elevated the same day after the owner's review (no more round districts; a clear runway; the frontier's density): each
coast now follows its theme (Gate Seven an oval along its runway, Last Tuesday bulging round its crater, Mistletoe
Flats round its river bend), with 3 to 7 giants each and about 3 to 3.5 props per 100 m2, like the frontier. Gate
Seven's airliner sits at the runway's end, always about to depart: nothing leaves Gate Seven, so no plane flies.
The same day the Tall Timbers went evergreen (owner): its trail's tree ferns, its birches and its three dawn redwoods
read as palms, and are pines now.

### Layouts of their own (2026-11-10, the owner's direction)

**Owner's direction**: the districts all had the same half-circle lane along the south; vary the layouts, keep the
models. Twelve layout families (eight for the frontier, four more for the fairs), spread so that no two
neighbouring provinces share one:

| Layout | Provinces |
| --- | --- |
| Main street: one straight lane across, buildings facing it | Midnight Shire, Chrome Commons |
| Crossroads: two straight roads meeting at a plaza (the Upper Air's off centre) | Tumbleweed Territory, Upper Air |
| Waterfront: one straight seafront with a long water all along it | Far Shore |
| Zigzag: one lane zigzagging corner to corner, the water off to one side | Soggy Bottom |
| Plaza ring: a ring path round a middle water, spokes out to the gates | Cinder Parish, Grand Bleachers |
| Lakeshore: a horseshoe lake round a point of land, the lane straight out onto the point | Marshmallow Lakes |
| Winding trail: one S-shaped trail from gate to gate, a clearing in each bend | Tall Timbers |
| Fork: one lane in from a gate, forking in two round the middle | Blossom Prefecture |
| Grid: four lanes in a #, a square in the middle | Autumnal Festival |
| Grand avenue: one wide street straight up to the landmark | Fondant Hills |
| Canal town: a straight canal across, two footbridges and a towpath, the lane crossing it | Windmill Canton |
| Market square: a rink in the middle, the market ring round it, four lanes in | Winter Revels |
| Star: six paths out from a middle | Spring Faire |
| Spiral: one path coiled in from a gate to the middle | Summer Fete |
| Crater: a ring round a crater with its asteroid, one lane off it | Lunar Dairy |
| Apron: one straight concourse across, the terminal on one side, the apron and runway on the other | Gate Seven |
| Stockade: the palisade is the fence, round a common, one lane out through the workshops to the crater | Last Tuesday |
| River town: one high street up from the arch to a square at the top, a frozen river down one side | Mistletoe Flats |

All eight hand-made frontier districts are re-laid (2026-11-10). Two ways to keep them varied: a district takes
more than one `streets` entry (the crossroads, the ring's spokes, the fork), and its water is any lobes inside any
ring of `shorePath` points (the long harbour is an ellipse; the horseshoe is lobes in a C with the point inside).
Where two streets meet, the second street's furniture keeps clear of the meeting point (Blossom's `AT_THE_FORK`).

## 5. A new province's checklist

- [ ] Identity written in three or four words
- [ ] Three to six signatures, each with a district and a map piece (and a hole piece where one exists)
- [ ] Look, follies and preview in the district's data; nothing province-specific in an engine
- [ ] Shared pieces from primitives; district Polyfork models catalogued and checked
- [ ] Placement tests; walk tests pass; sizes, gates and holes unchanged
- [ ] Engine fixtures: only district and world cases moved, numbers recorded
- [ ] Looked at on both views at 390x844, 320x568, 1280x800, with and without the CDN, high contrast, calm
- [ ] Record written here; owner's review; baseline re-recorded; continuity guide updated

## Approval moves to the desk (2026-11-12)

From here, a place's look is approved in the owner's desk, Places, Looks (`docs/owners-desk.md`, section 9), not by a
line in this file. An approval holds only for the version approved: edit a district afterwards and it returns to the
desk by itself, saying what changed. The records above stay as the history of how each place came to look as it does.

