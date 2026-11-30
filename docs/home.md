# Home: the cottage and garden (design, 2026-11-10)

Ministry Permits' home, redesigned from `docs/rpg-design.md` 12.3 at the owner's request (2026-11-10): **a premium,
stand-alone experience, Sims-like**, that a player could enjoy on its own on a quiet evening. It replaces 12.3 where the
two differ. Mockups: row 6 of the "Ministry Permits: second round" canvas. Nothing here is built until the owner has
seen them.

## 1. Decisions (owner, 2026-11-10)

| Question | Decision |
| --- | --- |
| How things are arranged | **Grid placement**, inside and out: move, rotate and snap any owned piece on a tile grid. Replaces "spots, not free placement" (2026-11-08) |
| Inside | **The garden first.** The inside comes in a later milestone, once the garden has proved the idea; the door is part of the scene from the start |
| Where it lives | **Its own home screen**, `/home`, entered through the cottage's gate in Puttington's village |
| What makes it alive | **All four**: companions living there, friends who visit, small interactions, and a photo mode with house tours |
| The pillars | Unchanged: no needs bars, chores, wilting, decay or guilt. Nothing is lost by being away; care only ever gives |

## 2. The experience in one paragraph

A player walks to the end of the village lane in Puttington, where a little cottage they were given in the prologue stands
behind its own gate. They tap the gate and the town fades into **their home**: the cottage front, a fenced garden, the
vegetable beds, a bench by the pond, the companion trotting over to greet them. It is evening on their phone, so the
porch light is on and the string lights in the apple tree glow; it is raining in Puttlandia today, so the paving is wet
and the pond rings. They sit on the bench and the camera settles. The Courier's letter is in the mailbox. A friend, the
Angler, is at the gate, comes in, sits by the pond, and says the zucchini has got enormous. Then they open **Arrange**,
pick up the bench, turn it to face the sunset, paint a gravel path to it, and drop in the flamingo certificate they
earned at the Atoll on a little easel. They take a photo of it all as a postcard, and send a friend a tour of the garden.

## 3. The place

- **The cottage**: a new plot behind the giant golf ball, north of the square (`TOWN.village` "the-plot", bearing
  -5.5, 44.5 m out, past its neighbours, with its own garden path off the Big Loop), a single-storey Polyfork cottage
  (`porch-front-cottage-620c29`). Every village home already has a household, so the player's is new: it is a `plot`,
  not a home, with no household, ties or Chronicle residents. For everyone it stands with a "To let" board (`TOWN.plot`),
  and a tap walks up its path and the board answers ("To let", three lines). For a player whose cottage it is, the
  board comes down (`setOwnHome`) and its door opens (slot `town.home`: "Your cottage", Go in). Approved by the owner,
  2026-11-10; the town's engine fixtures were re-recorded on purpose. Their paint and fence on it in town wait for
  step 2.6b.
- **The home scene** is its own small engine, `src/game/home.js` with `src/game/home-layout.js` (the fifth kind of scene after the hole, the town, the
  map and the districts), under the same rules: three.js injected, Polyfork linked, an understudy for every piece, the
  engines' test harness and the browser check.
- **The plot**: the cottage front with its porch and door, a fenced garden of **15 by 8 metres** on a **half-metre grid**
  (30 by 16 tiles; 8 rather than 9 so the sides take two of Polyfork's 4 m picket runs), a gate to the lane, and a
  fixed pond. The garden grows (section 7).
- **The camera**: three-quarter "dollhouse" view, as in the Sims. Drag to orbit, pinch to zoom, double tap to recentre.
  In Arrange the view snaps to the four sides, so the grid always reads square.
- **Light and weather** are the day's: the device's hour sets the light (dawn, day, golden hour, dusk, night, with the
  porch light and any lamps on at dusk); the nation's weather (`weatherOn(day)`) sets the sky and its effects (rain
  rings on the pond, snow on the fence, blossom drifting in spring), from the weather system's own effects.
- **Sound**: birdsong by day, crickets at night, rain on the porch roof; a soft "plonk" and puff when something is set
  down; the gate's latch on arriving and leaving. The game's sound switches apply.

## 4. Three modes

One thumb, one mode at a time, the switch at the bottom of the screen.

| Mode | What it is | The Sims' word |
| --- | --- | --- |
| **Home** | The garden as it is: walk, tap, sit, care, receive visitors | Live |
| **Arrange** | Pick up, move, turn, store; paint the ground; paint the cottage | Build and buy |
| **Photo** | Hide everything but the garden, frame it, keep it as a postcard or send a tour | Camera mode |

### 4.1 Home

- **Tap the ground** to walk there; **tap a piece** for what it does (section 6).
- **The mailbox** at the gate holds the Post Office's letters for the player (the same letters, a second door to them).
- **The Docket's quiet line** shows here too, as in town.
- **Leave** by the gate, or the back key, which fades back to the lane in Puttington.

### 4.2 Arrange

- **The tray** at the bottom lists what the player owns and has not placed, by kind (Garden, Seating, Lights, Plants,
  Keepsakes, Pets, Paths, Paint), each with how many are spare.
- **Place**: drag a piece from the tray onto the grid, or tap it then tap a tile. It shows its footprint as a tile
  outline: green where it fits, pink where it does not (over another piece, over the pond, off the plot, or blocking
  the path from the gate to the door, which always stays walkable).
- **Pick up**: tap a placed piece; a small bar appears over it with **Turn** (90 degrees), **Move**, **Store** (back to
  the tray) and **Done**. Long press and drag moves it directly.
- **Paint the ground**: grass, gravel, flagstones, brick, clover and dirt, tile by tile or by dragging a line. A drawn
  surface in the town's palette (section 12): no asset needed. Stone path, plank walkway and tilled soil can use Cozy
  Farm's 1 m tiles, which sit exactly on the grid. Stepping stones are placed pieces, not paint.
- **Paint the cottage**: start from one of the cottage's four colourways (sand, sage, slate white, brick red: its
  `colorway` knob), then repaint the siding, trim, roof and door from swatches in the game's palette (the model's own
  colour knobs), and choose its trim (plain, scallop, fretwork: `gableTrim`). The fence style (picket, hedge, board).
  (Corrected 2026-11-10: the cottage's colour knobs are per part; an earlier note said colourways only.)
- **Undo** (the last 30 steps), **Put everything away**, and **Back to the Ministry's layout** (the layout the cottage
  came with). Arrange changes nothing until **Done**, so leaving midway loses nothing and changes nothing.
- **Limits that keep a phone quick**: up to 80 placed pieces in the garden; a counter shows it ("62 of 80").

### 4.3 Photo

- Everything but the garden hides. Orbit and zoom freely; **golden hour** and **night** can be borrowed for the shot.
- **Keep as a postcard**: the image framed as the game's postcards (`src/lib/postcard.js`), saved on the device at once
  (`src/lib/garden-postcards.js`), and shown in the passport's Postcards. Its caption is dealt from the moment
  (`src/rpg/caption.js`); nothing is typed.
- **How many** (owner, 2026-11-11): the latest 24, the oldest going first, and up to 8 more kept for good, which never
  go. Keeping a ninth asks which kept one goes back with the recent ones; nothing is dropped without the player choosing.
- **Send a tour** (section 8).

## 5. What can be placed

The home's things are the economy's (`docs/economy.md`; the Catalogue). Three new kinds are added to
`src/economy/kinds.js`, each a Polyfork model from a vetted, themed list, tinted:

| Kind | Examples | Footprint | Sold |
| --- | --- | --- | --- |
| `furnishing` | Bench, bistro table and chairs, parasol, hammock, deckchair, birdbath, sundial, lanterns, string lights, planters, trellis, arch, paddling pool, potting bench, rain barrel, wheelbarrow, gnome | 1 by 1 to 4 by 2 tiles | Yes: the Pro Shop's Home & Garden counter, and Arrange's Shop tab (decision 1, section 10) |
| `keepsake` | The flamingo registration certificate on an easel, the sprinkle jar, the sail scrap, the moon-milk bottle, Peregrine's pencil, rosettes, a friend's farewell gift, the grudging postcard | 1 by 1 | Never: earned only |
| `seed` | Everyday vegetables and flowers; one oddity per province; the tee tree | Planted in a bed | Some (economy section 11) |

- **Beds** are furnishings that take seeds: two at the start, a third at Grade 5 (as 12.3).
- **Pets' things** (beds, bowls, toys, the hutch, from the pet parlour request) are furnishings; companions use them.
- **Ground paint** is free and unlimited: the paths are the player's.
- **Every piece has a story card** (tap, then Look): its name, where it came from and when ("Flamingo registration
  certificate. Pink-Beak Atoll, 11 November."), what the Ministry thinks of it in one deadpan line.

**Volume Two's keepsakes** (milestone 8, `docs/design/m8-volume-two.md` 6.2) are not garden pieces: they have fixed
places (`HOME.shelf`, `HOME.wallPhoto`, `HOME.fenceBunting`, `HOME.pondBuoy`, `HOME.ribbons` in `src/game/home-layout.js`), drawn by the
home engine's `volumeTwo` option on the player's own cottage only: the shelf by the door (the case file, the lock key,
the bell and the recipe card, in the order earned; the card is read when tapped), the framed photograph left of the
door above the pencil, the bunting either side of the gate in the colours chosen at the Tea Room, and the course buoy on
the pond's stones (never the water), and the race ribbons rack on the wall under the porch above the shelf, one
rosette a year the player was there for race day or marshalled the yearly race (`ribbonsOnWall` in
`src/rpg/keepsakes.js`; milestone 8, PR 6).

## 6. Life

### 6.1 Small interactions

Tap a piece in Home for what it does; the player's citizen walks there and does it. Each takes a second or two, gives a
little reaction, and is never required.

| Piece | Does | Reports |
| --- | --- | --- |
| Seat (bench, chair, hammock, deckchair) | **Sit**: the citizen sits, the camera eases in; with a companion along, it hops up beside them | `item.used` (new fact) |
| Bed with a plant | **Look** (its tag: "Zucchini. Planted 23 days ago."), **Pick** when grown, **Water** (a sparkle; purely for the pleasure of it, never needed) | `item.found` when picked |
| Empty bed | **Plant**: choose a seed held | `item.used` |
| Mailbox | **Read the post**: the letters | (the letters' own) |
| Pet bed, bowl, toy | **Play**, **Feed**, **Brush** with the companion nearest | `companion.cared` |
| Keepsake | **Look**: its story card | |
| Lights | **On / off** | |
| Pond | **Look**: fish in it, once fishing is built | |

### 6.2 Companions living there

- Every adopted companion lives here (as 12.2), wandering between the pieces it likes: its bed, its bowl, a sunny
  patch, the pond's edge (the duck), under the bench in the rain.
- **It greets the player at the gate** on arriving, more excitedly the longer they have been away (never less).
- **It notices what is new**: a new piece placed today gets a sniff and a look.
- On phones, one companion in view walks at a time; the others nap where they are.

### 6.3 Friends who visit

- **Who**: townsfolk at the Friend step or closer (`friendships`, `src/rpg/tracks.js`), and the first enumerator once
  Volume One is done. At most one visitor at a time, at most two a day, seeded by the day and the player's friends, so
  the same visit on every device.
- **What they do**: knock at the gate (a small sign: "The Angler is at the gate"), come in, wander to a piece they
  like (by their likes, `TASTES` and `HOBBIES`), sit, and remark on what is there: a plant's age, a keepsake from their
  province, a new piece, the weather. Their lines come through `speak` like any other, in their own voices, written as
  tagged lines (`home:new`, `home:plant`, `home:keepsake:<province>`).
- **Talking to a visitor** counts for friendship as in town (once a day each). A visit never waits for the player, and
  missing one costs nothing.

### 6.4 Arriving and leaving

- Arriving: the gate's latch, the companion's greeting, the porch light coming on at dusk, a visitor already there if
  one is visiting. After a week away: "The garden kept itself." (the Ministry, on the Docket line).
- Nothing in the garden changes for the worse while the player is away. Plants keep growing to their cap.

## 7. The garden grows

- It starts at **15 by 8 metres** with two beds. (It was 12 by 8 until the owner widened it 3 metres east, 2026-11-28:
  the cottage is set 1.55 m east of the path for its door, so the garden had 3.5 m beside it on the west and half a
  metre on the east, and the fence differed side to side. Widened east, the cottage stands in its middle, the fence
  matches on both sides, and the west edge and every tile stayed where they were, so nothing a player had put down moved.
  The gate stays in line with the path and the door, a little west of the front fence's middle.)
- **Each province's Freedom** (its top standing) adds a strip of garden in that province's style (a pink shell border
  and a lagoon corner from the Atoll, a windmill post from the Canton), with its oddity seed and a provincial piece,
  so the garden becomes a map of the player's travels. Never bought.
- **Grade 5** opens the third bed; later grades open more ground.
- **The inside** comes later: the door opens onto a few rooms, with walls, floors and the same Arrange.

### 7.1 Seeds that keep coming (owner, 2026-11-18)

The garden was 14 seeds handed over with the key, and once sown it was finished for good. It now grows like the rest
of the game, without a new store (`src/rpg/seeds.js`, pure, worked out from the date and the player's standing):

- **Saved seeds.** Every plant picked gives its seed back (`seedsLeft` counts the basket), so a bed can always be
  planted again.
- **The seed round.** On the first of every month, from December 2026, two seeds of one plant from the season's pool,
  the same for everyone and never the same plant twice in a season. Every round since the first is held, so a newcomer
  finds the past rounds waiting. The bed's sheet names the month's round. The pools are eras dated by season: a plant
  for the rounds is added as a new era, never into one already begun, and a test keeps the rounds dealt so far.
- **The oddities.** Each founding province gives three seeds of its oddity at Freedom: Flamingo Coral (Pink-Beak
  Atoll), Sugarcurrant (Fondant Hills), Mill Wheat (Windmill Canton), Moon Bonnet (Lunar Dairy). A monthly province's
  oddity comes with its pack, once packs carry one.
- **New plants** (all Polyfork, fit-checked): daisy, dandelion, clover, and carrot, broccoli, chilli and zucchini (id `marrow`), which
  grow as Polyfork's bed crop and come up as their own vegetable (`produce`, the model in the seed picker and on the
  gift plinth). Every plant is a gift, with tags the townsfolk love or puzzle over.
- **Plants keep their own growth.** Fit by height, a seedling was stretched to the ripe plant's height (the tomatoes,
  sunflowers and sweetcorn); fit by a fixed scale (`fit.fixedScale`), a seedling is small and grows. The pumpkin's
  `scale` knob, which the height fit replaced, is now kept, so a month-old pumpkin really is bigger.
- **Still to come:** the Pro Shop's Home & Garden counter (two seeds a month in the dealt collection, `docs/economy.md`
  11.1) once the layer is priced; the oddity seed in monthly province packs. Left out on purpose: Polyfork's
  cempasuchil plot and ofrenda pieces (Dia de Muertos), and Rapa Nui and Polynesian plants of cultural weight (toromiro,
  mahute, ti, taro).

## 8. House tours

- **Send a tour** makes a link that carries the layout: every placed piece (its Catalogue id, tile, turn and tint),
  the ground paint, the cottage's paint and fence. Nothing personal and no free text: names come from dealt lists.
- **Opening a tour** shows that garden in the home engine, read-only: orbit, zoom and Photo, with the sender's name
  and "A tour of their garden". Pieces the viewer does not own still show (they are the sender's), with a quiet
  "Where to find one" on tap.
- Links work as challenges by link already do (`src/lib/link-code.js`): compact, versioned, checked on open; a garden
  of 80 pieces fits comfortably. No server, no player reads another's record (the Free plan holds).
- **Decided (owner, 2026-11-11)**: a tour opens for anyone with the link and the layer, whether or not they have taken
  up the Ministry: read-only, with nothing pushed at them. The viewer's own citizen walks in at the gate to stroll and
  sit, not to tend. A tour is a snapshot, open for 7 days from the day it is sent; the link carries that day and the
  game closes it after, saying who sent it and to ask for a new one. It is a soft limit (a hand-edited link could lie
  about its date), which only ever shows someone a garden they were sent. Built in `src/rpg/tour.js` (step 2.6e).

## 9. Premium polish

What separates a premium garden from a functional one, all of it in scope:

- **Placement feel**: a piece lifts with a soft shadow under it, snaps with a squash and a puff of dust, and the ones
  around it settle; a haptic tick where the phone can.
- **Light**: soft shadows from the sun's angle by hour, a warm rim at golden hour, lamps and string lights that really
  light the ground at night.
- **Motion**: grass and flowers sway; parasols and bunting stir in the wind of the day; the pond ripples; leaves fall
  in autumn.
- **Seasons**: blossom in spring, long shadows in summer, leaves in autumn, frost and snow in winter, from the
  calendar the rest of the game uses.
- **Never a blank screen**: every piece has its understudy; the garden opens in under two seconds on a mid phone.
- **Accessibility**: every action has a key as well as a gesture. In Arrange a tile cursor (the pad above the tray,
  src/rpg/ui/Arrange.jsx) takes the arrow keys: they move, R turns, Enter places (or, with nothing in hand, picks up
  what stands there), Escape puts it back, and each move is read out; on a phone the same moves are buttons beside
  dragging. In the garden, "Things here" lists every piece, keepsake and companion to act on (milestone 5 final
  review, M5F-04). The calm camera setting stills the motion; 44 px targets throughout.

### 9.1 The polish pass (built 2026-11-28)

What of 3, 6.2 to 6.4 and 9 was built in the owner's review of the home and garden (2026-11-28, items 1 to 7). None of
it is stored: it is worked out from the day, the weather and the Ledger.

- **Sounds** (`GARDEN_SOUNDS` in `src/lib/sound.js`, `playGarden`): the gate's latch for anyone through it (the engine's
  `gate`), a piece lifted and set down in Arrange (`lifted`, `settled`; a buzz each, `BUZZ.lift` and `BUZZ.plonk`), a
  quarter turn, put back in the tray, the brush for a paint stroke (the paper `brush`), a seat sat on, and planting,
  watering and picking at a bed (the engine's `acted`). A row of pieces settling at once plonks once. Each sits under the
  music, at or below the paper kinds' levels.
- **Placement feel** (`src/game/home.js`, Arrange): a piece picked up rises with a soft shadow under it and glides from
  tile to tile while moved or turned; one put down from the tray pops into the hand; set down it drops, squashes a
  little and puffs dust. Undo and "Back to the Ministry's layout" glide and settle the same. Calm motion: everything
  moves at once, with no squash and no dust, and the sounds still play. Leaving Arrange puts a piece down silently.
  The neighbours settling is not built.
- **Seasons** (`SEASON_LOOKS` and `seasonalParams`, now shared in `src/game/seasons.js` and re-exported from `src/game/home-layout.js` limited to the garden's own models; the rest of the nation: `docs/seasons.md`): the day's season (`weatherOn(day).season`)
  given to each Polyfork model in its own words, checked against its params on polyfork.dev. Beyond the fence the trees
  turn, go bare (the maple, the apple) or keep their brown leaves (the oak), the cherry flowers pale in winter, the pine
  takes snow. In the garden the built pieces carry what the weather leaves (petals, leaves, a cap of snow). A tree the
  player put in their own garden keeps its leaves through the frost, never bare as if it had died; the beds' plants and
  the flower beds never take the season at all (the pillars, section 1). In a frost season with no snow the lawn is
  rimed a shade paler (never in high contrast). Summer is every model as it always was. Falling leaves are built in town and the districts, not in the garden (docs/seasons.md).
- **The pond**: rings spreading now and then, many and quick on a rainy day (the rain rings of section 3), none on ice;
  at dawn and golden hour under a clear sky, a soft glint of the low sun. Calm motion: no rings, the glint still.
- **Rain on the porch roof** (`ambienceFor` in `src/lib/ambience.js`, kind `rain`): the cottage's nature sounds on a
  rainy day, by day and by night. Only for players who have nature sounds on (off for a new player).
- **Coming home** (`src/rpg/homecoming.js`): how long since the player last came in at the gate, read from the Ledger's
  own arrivals (`town.visited`, "cottage") before today's is counted. The companions' welcome grows with it (warmth 1
  after two days, 2 after a week: hearts, a hop, a lap of the pond for some), never less. After a week or more the
  Ministry's "The garden kept itself." shows on a slip of paper at the foot of the screen (not the Docket line, which
  belongs to the Docket), and goes by itself.
- **While you were out** (`missedVisits` in `src/rpg/visits.js`, `src/rpg/ui/WhileOut.jsx`): a friend whose visit
  today is over, or who called yesterday when the player did not come home, leaves a note on the old message pad:
  who, "Called to see you" and "Will call again" ticked, and a dealt line in pen. Not for anyone the player has talked
  to since, nor anyone in the garden at this hour; at most two names. A tap puts it away. Nothing is given or lost.

## 10. Decisions for the owner

1. **Buying furnishings at home**: decided (owner, 2026-11-10). One shop with two counters, as tabs: the Pro Shop keeps
   its name and its **Golf** counter; a **Home & Garden** counter sits beside it for players who took up the Ministry
   (economy's "Pro Shop, Ministry counter", renamed). It has its own keeper, Hollis Marrow (name and three lines approved
   by the owner, 2026-11-10: "Every bench faces something. Choose carefully what yours faces." / "The gnome is
   non-returnable. He has made his decision." / "We measure in tiles here. Feet are for golf."), its own room (a glasshouse at night), a seasonal centrepiece on the pedestal, the season's furnishings
   and the seed rack. Keepsakes are never sold; paint is free. The Stock Room stays through the back of Golf. A player
   without the Ministry sees no tabs: the shop is as it is today. Arrange's **Shop** tab is the same counter from home,
   same stock and prices: a placed piece is redeemed on Done, and Undo puts the coins back (economy decision 33).
   "Try it in my garden" on a piece opens Arrange with it ghosted, before a coin is spent. Mockups: canvas row
   "The Pro Shop's Home & Garden counter".
2. **The new plot in the village**: approved (owner, 2026-11-10). A new cottage at the end of the village lane, shown
   to everyone as "To let" and to the player as theirs. It changes the town for everyone, so its engine fixtures are
   re-recorded on purpose.
3. **Polyfork requests**: none needed to build (owner asked to work from the catalogue, 2026-11-10). Section 12 maps
   every piece to what Polyfork has today. What it lacks (zucchini, radish and tulip crops; a trellis or garden arch;
   a sundial; topiary) is already in the drafted Garden & Allotment request, or is left out.

## 11. What it means for milestone 2

Step 2.6 becomes five steps, in order, each with its own mockup check and review:

| Step | What |
| --- | --- |
| 2.6a | The home engine and screen: the plot, the cottage, the camera, light and weather; entering from the village and leaving |
| 2.6b | Arrange: the grid, placing, turning, storing, undo, ground paint, cottage paint; the three new kinds |
| 2.6c | The beds and the patch: planting, growing tags, picking (12.3) |
| 2.6d | Life: small interactions, friends who visit; companions join in step 2.7 |
| 2.6e | Photo mode and house tours |

The save: `ministry.home` (`src/lib/ministry-record.js`): the layout (pieces, paint, fence), latest arrangement wins
(by when it was arranged, as the equip slots do); the beds' plantings, joined by bed; stored pieces come from the
economy's held counts, never stored twice.

## 12. Polyfork pieces (catalogue checked 2026-11-10)

Checked against Polyfork's public catalogue (`/api/assets`, `/api/kits`) on 2026-11-10. All free, all remixable (a
`colorway` knob at least). Two kits carry most of it, and the town already uses both: **Neighborhood Pathways** (4 m
grid; the cottage, the picket fence, the shrubs) and **Cozy Farm** (1 m grid; the flower bed, the apple tree). Pieces
from other kits are recoloured through their own colourway to sit with them.

| Piece in the design | Polyfork asset | Kit | Size (m) |
| --- | --- | --- | --- |
| The cottage | `porch-front-cottage-620c29` (4 colourways, 1 to 3 side windows) | Neighborhood Pathways | 8 by 8 |
| Fence, gate | `picket-fence-run-9310c1`, `board-privacy-fence-run-319bef`, `clipped-boundary-hedge-run-c9027b`, `yard-fence-gate-bay-eb6a30` | Neighborhood Pathways | 4 m runs |
| Bench | `park-bench-dc8b62`; `split-log-bench-289780` | NYC; Campground & Lake | 1.8; 2 |
| Bistro set | `bistro-table-877a6d` and two `bistro-chair-7c354d` | Modern Restaurant Cafe | 0.7 |
| Parasol | `beach-parasol-fd4530`; `cafe-parasol-61a313` | Coast & Boardwalk; Cafe | 2.2; 2.7 |
| Hammock | `hammock-on-posts-7d5c47` | Campground & Lake | 3.75 by 1 |
| Deckchair, lounger | `striped-deck-chair-70b506`, `sun-lounger-2b2603` | Coast & Boardwalk | 0.6; 1.9 |
| Lawn chairs | `folding-lawn-chair-b7ddbe`, `porch-rocking-chair-89b2d7` | Neighborhood Pathways; Frontier Town | 0.6 |
| Picnic table | `heavy-timber-picnic-table-1ac060` | Campground & Lake | 1.8 by 1.5 |
| Pergola (the centrepiece) | `pergola-bay-module-1ad452` with `festoon-light-run-45629f` | Cafe | 2 by 2 |
| String lights | `string-light-run-01ba14` (lights at night) | Campground & Lake | 4 |
| Lanterns | `farm-lantern-747dc8`, `stone-lantern-d56d0a` (both light at night) | Cozy Farm; Japanese Street | small |
| Lamp post | `lamp-post-c9e409` (lights at night) | Medieval Village | 0.3 |
| Planters | `flower-planter-550bfb`, `campus-planter-box-10970a` | Japanese Street; University | 1 |
| Birdbath | `garden-birdbath-9671de` | Neighborhood Pathways | 0.67 |
| Birdhouse | `birdhouse-post-66d6c1` | Nature & Forest | 0.45 |
| Gnome | `frontyard-gnome-997876` (already in town) | none | 0.29 |
| Wheelbarrow, potting bench, watering can, compost heap, tool shed, greenhouse | `wheelbarrow-0f8406`, `potting-bench-3a85ec`, `watering-can-b22758`, `compost-heap-dfec38`, `tool-shed-f61f49`, `greenhouse-53ab6d` | Cozy Farm | |
| Swing, sandbox, barbecue | `backyard-swing-set-38637e`, `sandbox-224517`, `backyard-barbecue-grill-84d4ef` | Neighborhood Pathways | |
| Fire pit | `stone-fire-pit-4136b0` (lights at night) | Nature & Forest | 1.2 |
| Rug | `area-rug-5c56e2` | Open Plan | 2 by 1.5 |
| Pool float (keepsake) | `flamingo-pool-float-be0902` (already in town) | Casino | 1.8 |
| Stepping stones | `round-path-stone-4130f3`, `slab-path-stone-e526f7` | Nature & Forest | 0.7; 1.1 |
| Beds | `flower-bed-708e73` (1 by 1, so a bed is a row of them), `tilled-soil-tile-d9152e` | Cozy Farm | 1 |
| Ground tiles | `grass-tile-37e1a7`, `stone-path-tile-f77e6e`, `plank-walkway-tile-667ff1`, `dirt-tile-6f4470`, `tilled-soil-tile-d9152e` | Cozy Farm | 1 by 1 |
| Crops | `pumpkin-crop-7de137`, `strawberry-crop-6bec33`, `staked-tomato-crop-588b3d`, `turnip-crop-a5b3b7`, `corn-crop-b71f2f`, `sunflower-80ce15`, `berry-bush-ee4812` | Cozy Farm | |
| Trees | `apple-tree-ef0ba0`, `plum-tree-565179`, `ornamental-front-yard-tree-c6781a` | Cozy Farm; Neighborhood Pathways | |

**Not in the catalogue** (checked by search): zucchini, radish and tulip crops; a sundial; topiary; a garden arch or
small trellis (only a 4 m vine run); a small paddling pool (only a 4.4 m above-ground pool); a wind chime; a rain
barrel (wooden barrels exist). The crops are in the drafted Garden & Allotment request; the rest are dropped from the
first catalogue. Until the request lands, the patch grows the Cozy Farm crops, and the zucchini show waits on it.

**Ground paint without assets**: gravel, flagstone and brick exist only as 2 to 4 m tiles in other kits' palettes,
which do not fit a half-metre grid. They are drawn instead, as flat surfaces with a little noise, in the town's palette.

**Requesting**: Polyfork's Steer page says steering a kit (it goes to the front of the factory's line) is for Pro and
Lifetime accounts; free accounts propose ideas to the weekly vote. Nothing in this design needs it.
