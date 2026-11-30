# The Pro Shop's Home & Garden counter: build plan

Branch `home-garden-counter`, cut 2026-11-22 from `desk-window-2028` (which sits on `outbox-2026-11`). Mockups: the
"Ministry Permits: second round" canvas, row 7 (the counter, approved 2026-11-10) and row 15 (new this month,
2026-11-22). Design: `docs/home.md` section 10.1, `docs/economy.md` 11.1, `docs/design/m6-companions-conversations-desk.md`
1.10 and step 6.15.

## Why now

Ministry Permits opens to everyone on 23 November 2026. Until this counter exists, a Ministry player holds only the
housewarming set (`HOME_GIFT`) and has nothing to spend coins on in the garden, and the economy planned the layer as
its bigger coin sink. It is an engine change, so it must be on `main` before the Base44 downgrade on 5 December 2026.

## Owner's decisions (2026-11-22)

1. **Monthly shelf prices**: the month's furnishing 1,000 (golf's typical piece), its accessory 300 (with permits), each
   seed variety 100 (the shop's floor for every kind). About 1,500 a month, one Ministry player's day.
2. **Seeds are new colour varieties** of plants the garden already has: a plant plus one of its own Polyfork
   colourways, so no new model. The month takes the variety nearest its theme's colours.
3. **The monthly shelf starts in February 2027.** December and January are approved without it and stay as they are.

4. **The season's stock prices** (row 7's were placeholders), on golf's scale and never under the floor of 100: small pieces (a lamp, a watering can, a gnome) 300; everyday pieces (a bench, a parasol, string
  lanterns, a birdbath) 500; large pieces (a bistro set, a hammock) 1,000; the season's centrepiece (the pedestal) 2,500.
  The seed rack's everyday packets at 100.

5. **Furnishings can be bought any number of times**: each buy adds one to the tray at the same price, and the garden's
   tiles are the only cap. So a furnishing is a count, not golf's one-each `redeemed` key: the wallet's per-device
   `charges` (or a count beside `redeemed`) carries it, with its sanitize and merge rules and a test (rule 6).
6. **A seed packet is one seed, for 100**, the month's varieties and the rack's everyday plants alike. A seed is used up
   when planted; `seedsHeld` adds what was bought and the garden's `seedsLeft` takes away what is planted.
7. **Accessories are one each**, as golf's pieces are: putting one on never uses it up.

## Settled with the owner (2026-11-22, later)

8. **Format 10 counts seeds too**: the device block's `bought` holds copies of furnishings and seed packets
   (accessories stay one-each purchases).
9. **The season's stock is a year of seasons, each with its own centrepiece**, from what Polyfork has: Frost the
   pergola with festoon lights, Blossom the greenhouse, Summer the garden pool, Harvest the swing tree; then small,
   everyday and large pieces (seven or eight a season), and the rack's tomato, strawberry, sunflower and carrot in their
   usual look all year (`HOME_FIXED` in `src/economy/collections.js`). 21 new garden pieces join `HOME_PIECES` for it,
   in format 10, and the monthly dealer may deal them too. Left out on fit and tone: the Dia de Muertos kit, the
   Japanese and Chilean festival pieces, the Easter Island torches, the candy cane arch.
10. **Recolours (built 2026-11-23)**: on the monthly shelf, a furnishing with a painted or cloth part (`TINTS` in
   `src/economy/home-garden.js`: a bench's slats, a parasol's canopy, a doghouse's walls; 19 pieces) takes one of the
   month's theme colours on that part, the rest in its Ministry copy's colourway, standing at least 20 apart (CIELAB)
   from the part's own colour and every part beside it; otherwise the colourway nearest the theme, as before. Festive
   pieces are dealt only in their season (`IN_SEASON_ONLY`). Editions (a style knob as part of a look) wait for the
   owner's answer on the canvas, row 16. Gold, silver and holographic stay championship bands, never sold.
11. **Mockups**: row 16 of the "Ministry Permits: second round" canvas (2026-11-23), every piece rendered from its real
   Polyfork model in the colourway or tint it sells in.

## Settled with the owner (2026-11-23): more seeds, a seasonal rack, Ministry Surprise, the engine

12. **Six more plants** (`PLANTS` in `src/game/home-layout.js`, all real Polyfork models): Wildflower, Meadow Flower,
   Blue Fescue, Gooseberry Bush, Prickly Pear and Eggplant, making 23 plants. `FIRST_PLANTS` keeps the first 17, so
   the companions' crop asks and older content read as before. Each new plant is giftable (`src/rpg/gifts.js`).
   Wildflower never sells in marigold (no Día de Muertos signifiers).
13. **The rack turns with the season**: the four everyday seeds stay on all year, and each season adds three of its
   own (`HOME_FIXED.racks`: Frost turnip, broccoli, fescue; Blossom daisy, wildflower, clover; Summer chilli,
   eggplant, marrow; Harvest pumpkin, corn, gooseberry). Every other plant has a plain "Classic" packet
   (`HOME_FIXED.packets`) so no plant is ever out of reach.
14. **Ministry Surprise**: a mystery packet for 150 (`PRICES.seed.surprise`). Sown, it becomes one of seven of the
   season's plants and colourways, or one of two that only a Surprise can grow, picked by a seeded draw
   (`surpriseOutcome`), so the result is fixed per packet and the same on every device. The garden keeps the spot's
   `colorway` and `surprise: true`; the reveal happens when it sprouts.
15. **The Home & Garden engine** (`src/economy/home-seasons.js`): deals a season's shelf (a centrepiece, two small,
   three everyday, one large, suited to the season, festive bases only in their season), its rack and its Surprise
   pool, from Frost 2027 on, from the vetted bases without repeating a combination (`reservedFor`). Dealt seasons are
   checked (`seasonProblems`), approved on the desk and pasted into `HOME_SEASONS` as Outbox lines
   (`seasonOutboxLines`), as the golf shop's months are. Until then the fixed year in `HOME_FIXED` sells. The desk's
   Seasons card is phase 4. Known limit: at the current bases the monthly seed varieties run short in about two years;
   more Polyfork plants or colourways extend it.
16. **A second batch of plants (2026-11-23)**, so the seeds last through 2028: Azalea, Bougainvillea, Butterfly Bush,
   Fern, Wheat, Cattail, Sagebrush and Taro (27 plants, 68 varieties). Each grows through a knob of its own model; a
   bought packet grows in its colourway (`plantParams` passes the spot's `colorway`). The Azalea flowers only in its
   spring setting, so it is planted with `season: "spring"`; its look is to be checked in the game.
17. **Odd Seeds (2026-11-23)**: thirteen things that should not grow, growing anyway, each a real Polyfork model in four
   varieties: Frost's snowman, present, candy cane and gazing ball (the Winter Revels); Blossom's lollipop, toadstool and
   cupcake (the Spring Faire); Summer's ice cream, rubber duck and beach ball (the Summer Fete); Harvest's crystal,
   geode and puffball (the Autumnal Festival). Each sells only while its festival is in town (`ODD_SEASONS`, through
   `IN_SEASON_ONLY`), at most one a month in a "New this month" seed slot (dealt and checked), and one or two of the
   season's turn up in each Ministry Surprise's pool (never as a Surprise-only plant). No everyday packet and never on
   the rack, so they stay rare. Picked and given as gifts like any crop. Those with no knob to grow by (the gazing ball,
   the rubber duck) rise out of the soil (`rise`, `plantRise`). The counter's packet reads "Odd Seed" and names its
   festival (`homeOddSeed`, `homeOddFrom_<season>`).
18. **Content through 2028 (2026-11-23)**, to match the province calendar: `DEAL_THROUGH` is December 2028, so the desk
   deals every month to then in one sitting; every month fills (a few golf paints fall back to another theme, as
   before). The engine's seasons Frost 2027 to Frost 2028 are dealt and in `HOME_SEASONS`, and the first year's
   Surprises were dealt again to take Odd Seeds. With 40 seeds (27 plants, 13 Odd Seeds) and about 120 varieties,
   seeds last to about 2031.
19. **The desk's Home & Garden check and the counter's 3D (2026-11-23)**: the people, terrain and companion checks
   extended to Home & Garden. Shop gains a second tab, "Home & Garden check": a button asks Polyfork for props by the words
   a garden piece, plant or Odd Seed carries (`HOME_QUERIES`), skips what the game has, anything over 6 m, money,
   weapons, the macabre, dragon eggs and the Día de Muertos kit, and files at most 12 candidates a press with a proposed
   role (and an Odd Seed's festival). An approval writes a CATALOGUES line; a piece joins only by a reviewed branch
   (`src/lib/desk-home-garden.js`, `HomeGarden.jsx`). It needs the new DeskMark kind `homegarden`, which must reach
   Base44 before its GitHub sync stops at the downgrade on 2026-12-05. The counter draws every piece as a live
   ModelStage in the look it sells in (`homePreview`, `src/game/home-preview.js`): a furnishing in its colourway or
   tint, a seed grown and ripe in its packet's colourway, an Odd Seed with its festival's ribbon, and a Surprise as a
   sealed packet whose Odd Seed outcomes show as silhouettes until one comes up. Mockups: canvas row 20.
20. **Odd Seeds earned, and finishes (2026-11-23; canvas row 21)**. Decision 17 stands for when and how they sell, and
   adds who may buy: the Ministry issues a season's Odd Seeds only to that year's champions of its festival (par or
   better on its championship, open at 18 of its holes' stars), for the rest of the season (`oddSeedProblem`,
   `src/economy/odd-seeds.js`; the counter, phase 2, asks it). A champion also collects one champion's seed, free and
   never sold: one of the season's Odd Seeds of their choosing, growing in the band won with (silver for par, gold for
   a birdie, holographic for an eagle). The band is read from the win (`spotSurface`), never stored, so a save cannot
   claim one; the garden keeps only which festival the seed came from (`champion` on the spot, `garden.champions`, one
   a festival). A Ministry Surprise can still grow an Odd Seed for anyone, one sowing in twenty (`SURPRISE_ODD_CHANCE`).
   **Finishes**: five sold surfaces (glitter, glazed, velvet, frosted in Frost only, glow), none metallic or rainbow so
   none passes for a band; at most one finished piece a month (`surfaceFor`: one of the month's furnishing and seed
   slots), at half as much again (`priceOfPiece`). A surface is the model's own material with its roughness set and a
   few shader lines (`src/game/surface.js`; no environment map in the game's scenes, so nothing is real metal), on the
   garden and on the counter's ModelStage. Its look in the game is still to be checked on a phone.
21. **The owner's models (2026-11-23)**. `garden-oddities.mjs`, built and never wired, joins the counter: the Tulip and
   the Radish as plants (stages from the model), the Tee Tree as an Odd Seed at every festival (`ODD_SEASONS.teetree`
   is `"all"`), and the Sundial and four Topiary shapes (ball, cone, duck, golf ball) as furnishings. Two new models are
   briefed (`docs/models/brief-home-garden.md`, the project's `model-brief-home-garden.md`): the seed packet (plain,
   Odd Seed, the sealed Ministry Surprise and the champion's seed; `packetPreview` in `src/game/home-preview.js` already
   asks for `own-seed-packet`, and the ModelStage keeps its drawn stand-in until the file lands) and, nice to have, a
   seed rack by the Pro Shop's door.
22. **The Atoll's pink pineapple (2026-11-23, for Volume Two's cook-off)**. Plant `pinkpineapple`, the last entry in
   `PLANTS`: Polyfork's `pineapple-bb287a` (the Big Loop's landmark) in its `cotton-candy` colourway, grown through
   `bodyHeight` with `fit.fixedScale` 1.2, so a ripe one stands about knee height. Its seed is a plain packet,
   `shop-home-seed-pinkpineapple`, and `PINNED_RACK.summer` keeps it on every Summer seed rack, so it first sells on
   1 June 2027 (the 2027 rack swaps the eggplant out, the 2028 rack the taro). It is not an Odd Seed, and `ODDITIES`
   is unchanged (Flamingo Coral stays the Atoll's oddity). The gift is from the basket, tagged `flamingos` and `sweet`,
   because gift tags come from `TASTES` and there is no "fruit".
23. **Merged with main's shop months (2026-11-23, evening)**. Main approved golf's months from February 2027 to April 2028
   without the counter's slots (#306, #309), set `DEAL_THROUGH` to April 2028, and took format 10 for the story drives.
   So: main's months stand as they are and the branch's own golf deal to December 2028 (0deffa9) is dropped; the
   counter's New this month moved out of golf's recipe into its own list, `HOME_MONTHS` (append only), each piece
   `"shop-home-<month>-<n>"`, named from golf's theme that month, dealt for February 2027 to April 2028 against
   everything taken (`dealHomeMonth` in `src/economy/dealer.js`) and checked with golf's month as the desk checks a month.
   The desk still deals and approves a month's two counters together (`deskRecipeFor`, `slotId`, `slotOf`); one
   Outbox decision writes golf's entry to `MONTHS` and the counter's to `HOME_MONTHS`. `bought` is format 11. The
   seasons stay dealt through Frost 2028 (season stock, not months). Tests that read the live lists now pass
   `homeMonths: []` with `months: []`.
24. **New this month from December 2026, and in season (2026-11-23)**. The counter has its own New this month from its
   first month: December 2026 and January 2027 dealt on their own (`dealHomeMonth`, `HOME_EARLY_FROM`); the desk's
   combined recipe still starts in February 2027. December's furnishing is the Ice Rink String Lights (the owner
   turned down a trampoline). A month's furnishing now suits its season (`suitsMonth`, `FURNISHING_FIT`, which moved
   to `src/economy/home-garden.js`), in the dealer and in the desk's checks; the five that did not were dealt again
   alone, the rest of their months unchanged: August 2027 (heater to cafe parasol), September 2027 (flamingo float to
   ball topiary), October 2027 (lawn chair to weathervane), December 2027 (cafe parasol to garden rock), April 2028
   (string lights to sundial). Two tests changed with it (a colourway taken by the season's stock; a copied furnishing
   checked in a month of its own season).
25. **Companion wear, batch 2 (2026-11-23, from main #322)**. The owner's eight new counter accessories (daisy chain,
   bow tie, luggage tag, satchel, bobble hat, sports cap, goggles, party hat) join `ACCESSORY_BASES`. Ten months'
   accessory alone was dealt again so all thirteen kinds sell by the end of 2027 (April 2027 to December 2027 and
   April 2028); the rest of those months is unchanged.
26. **A picked Odd Seed gives no seed back (2026-11-24, confirmed)**. Picking an Odd Seed plant ends it: the basket
   gets no seed, so the only way to grow another is to earn or buy another (`seedsLeft` leaves the basket out for
   `PLANTS[plant].odd`, as built in phase 4).
27. **No price-paid record (2026-11-24, confirmed)**. A purchase keeps its key and count only, not what was paid for
   it. Undo works from the visit's own trades, and a later price change never touches what a player holds.
28. **One shelf at a time, by use; House Favourites (2026-11-23 and 24)**. Both counters show one shelf at a time
   (`ShelfPicker` in `parts.jsx`): first what it is for, then which shelf. A shelf or a use with nothing in it is not
   offered.
   - Golf: For your ball (ball looks; trails, Cheers and Ace Parties) and For your car (paint; decals and trim). The
     shelves are This month (Fresh off the van under it from the 16th), Back again (only when there are returns) and
     House Favourites. Inside a shelf the pieces stand in groups by kind.
   - The grand prize stands on a phone only over For your ball, This month; on a computer it stays in the left
     column.
   - Home & Garden: Garden (This month, This season grouped Small, Everyday and Large by `FURNISHING_FIT`, Back
     again; the centrepiece over it on a phone), Seeds (This month, The seed rack: Sealed, This season, All year,
     Back again), Companion (This month, Back again).
   - A shelf's title runs the full width, with its dates on one line under it (`ShelfHeading`).
   - The penny shelf is House Favourites to players (`shopPenny`); the code and these docs still call it the penny
     shelf.
29. **Golf in 3D on the shelves (2026-11-24)**. A ball look shows on the ball (a still sphere with its skin, as
   `LiveBall` turns it). A paint, decal or trim shows on the player's chosen car (`finishedCar`, seen along its
   flank). Both are drawn by the shared `ModelPicture` renderer (`{ ball }` and `dress` specs), with the drawn swatch
   until the picture is ready. Trails, Cheers and Ace Parties are motion, so they stay drawn; their piece pages play
   them.

## Phase 1, as built (2026-11-22)

- `PRICES`: `furnishing` (`small` 300, `everyday` 500, `typical` 1,000, `large` 1,000, `centrepiece` 2,500, floor 100),
  `accessory` (300, floor 300, as the permits'), `seed` (100, floor 100).
- The vetted bases are `src/economy/home-garden.js`, written out in full from Polyfork's presets (read 2026-11-22), so a
  knob changing later never recolours what a player owns: 18 furnishings (all of `HOME_PIECES` but the vegetable bed,
  the stepping stone, the bistro set's two models and the compost heap), the 13 everyday plants (never an oddity), each
  without the colourway it wears now, and the five counter accessories (a test keeps them in step with
  `ACCESSORIES`). An accessory is drawn in two colours, so a dealt one takes two of the theme's colours that can be told
  apart, as a decal does.
- The month's four slots are appended to the recipe, so golf's pieces keep their slots and draws. A month already
  dealt and kept on the desk gains them from their own seed (`withNewSlots`); an approved one goes back to waiting.
- `stockOn(day).home` is the counter's: `collection`, `season`, `rack`, `returns`. Golf's shelves never hold them.
  `HOME_FIXED` holds the season's stock and the rack (decision 9); the dealer reserves them, so no month deals one again.
- `tests/home-garden-counter.test.js`. `tests/economy-shop.test.js`'s "no more than two returns in a month" now counts
  the Pro Shop's golf shelves only, as it already left out the Garage's decal and trim: four more pieces in a month
  cannot fit two a month in six months, so the counter's pieces are checked on their own counter. **For the owner**:
  an existing test's scope changed; its assertion did not.
- Not settled, left out: whether the counter's older months reach a Stock Room of their own.

## Phase 2, as built (2026-11-23)

- `/shop` shows two tabs, Golf and Home & Garden, under the header, only to a player whose `save.ministry.optIn` is
  `accepted` with the layer on (`useMinistryConfig`); anyone else sees the Pro Shop as it was.
- `src/components/game/shop/HomeCounter.jsx`: Hollis Marrow (his three approved lines, in turn by day), the season's
  centrepiece turning live on the pedestal, then the shelves: new this month, the season's furnishings, the seed rack
  (the Ministry Surprise, the season's packets, the everyday ones) and the pieces coming back. A piece's page turns its
  model live (`ModelStage`, with its finish), says what it is (tiles, days to grow, the Surprise's outcomes with its Odd
  Seeds as question marks and each plant once with its looks), and buys: a furnishing or a packet again and again ("2 in
  your tray"), an accessory once, Undo until the player leaves. An Odd Seed shows "Champions" until the festival is won,
  with the three steps. Phone, then the desktop layout (the centrepiece and Hollis kept in view on the left).
- Shelf pictures: `ModelPicture.jsx`, every model drawn in turn by one shared renderer into a picture and kept (a phone
  has room for few WebGL contexts); the opened piece is the only live one.
- Buying: `homeOnSale`, `homeRedeemProblem` (`src/economy/counter.js`) and `buyHome`, `undoHome`
  (`src/lib/prize-counter.js`); `tests/home-counter.test.js`.
- The owner's models landed: `seed-packet.mjs` and `seed-rack.mjs` (`models/props/`, synced to `public/models/`). The
  Surprise is the sealed packet with a gold question mark drawn on its front and its seal. The rack stands
  by the Pro Shop's door in Puttington (e438bca).
- Left for phase 3 (the layer's side): collecting the champion's seed into the garden, sowing a bought packet, placing a
  bought furnishing, Arrange's Shop tab and "Try it in my garden".

## Phase 3, as built (2026-11-23)

- **A bought furnishing stands in its look.** A placement may carry `look`, the shop piece's id; the tray keeps it apart
  from a plain piece of the same kind under its tray key `"<piece>@<look>"` (`trayKey`, `parseTrayKey`, `LOOK_ID` in
  `src/game/home-layout.js`). `sanitizeLayout` keeps `look` by shape and counts by tray key, so a piece undone at the
  counter drops out of the garden the next time the layout is cleaned against what is held. The engine draws it in the
  colourway, tint and finish it sold in (`src/game/home-looks.js`, `lookOf`, `placementLook`, from the Catalogue through
  `homePreview`). A house tour carries the look as a sixth item, which an older copy leaves out.
- **What is held** is worked out from the save, never stored twice (`src/rpg/home-shop.js`): `boughtFurnishings`
  (the device blocks' `bought` copies of furnishings), `packetsHeld` (seed packets bought less `garden.packets`),
  `boughtAccessories` (accessories bought and not undone, held as `"<kind>:<shop id>"` and shown on the companion's page
  under the name they sold as).
- **Sowing.** The bed's seed picker lists, under the everyday seeds, "From the Pro Shop" (each packet in its colour;
  `sowPacket` grows it in its colourway and finish, and counts it in `garden.packets`) and, while it waits, "Your
  champion's seed": one of the festival's Odd Seeds, chosen and sown straight into the spot (`sowChampion`, recorded in
  `garden.champions`, once a festival; its band is read from world progress when drawn). A Ministry Surprise comes up
  as `surpriseOutcome(piece, "<packet number>")`, the same for the same packet on every device, and reads "Ministry
  Surprise" until it sprouts. A picked plant gives a plain seed back, as any plant does.
- **Arrange's Shop tab** (`ShopPanel` in `src/rpg/ui/Arrange.jsx`): the counter's furnishings today at its prices. One
  chosen is put down like a tray piece; the bill above Done says what Done will buy (`shopBill`), and Done is off while
  it costs more than the balance. Done buys each copy through `buyHome`; anything that cannot be bought goes back to
  the shop and the rest is kept.
- **"Try it in my garden"**: on a furnishing at the counter, through the layer's slot `shop.tryHome` (only once the
  cottage is the player's). It opens `/home?try=<shop id>` in Arrange with the piece in hand, on the Shop tab while it is
  on sale. The link is used once.
- **The seed rack** stands by the Pro Shop's door in Puttington (e438bca; the engine fixtures re-recorded in 5f09e4d).
- Tests: `tests/home-garden-layer.test.js`, `tests/home-garden-accessories.test.js`. One existing expectation changed:
  `trayOf`'s rows carry their `key` (`tests/home-layout.test.js`).
- Not done: the tour card for a bought look still names the plain piece; a sealed Surprise shows its plant's sprout in
  the 3D garden on its first day (only the words stay sealed).

## Phase 4, as built (2026-11-23)

Branch `home-garden-desk`, cut from `home-garden-counter`; desk only, nothing a player sees.

- **The month card's Home & Garden panel** (`src/components/game/desk/Shop.jsx`): from February 2027 a month shows two
  panels side by side on a computer (stacked on a phone), golf's and the counter's. The counter's pieces are drawn
  from their real models in the look they sell in (`HomePicture.jsx`, through the counter's one shared renderer,
  `ModelPicture`; an accessory as its two colours), with their base, colourway or recoloured part, finish and an Odd
  Seed's festival. Each piece can be dealt again on its own (`withPieceAgain`, seeded by its slot's count, with
  everything taken reserved). Each panel shows its own checks: `entryProblems` split by the recipe's slots
  (`monthPanels`, `homeSlots` in `src/lib/desk-home-seasons.js`); the month's own (its theme, a repeated name) stand
  under both. The month is still approved as one, and its one MONTHS entry in the Outbox covers both counters.
- **The Seasons card** (Shop, tab "Home & Garden seasons", `HomeSeasons.jsx`): every season from Frost 2027 through the
  season `DEAL_THROUGH` falls in, then the next one the code does not hold (`deskSeasons`; today Blossom 2029). Each
  shows its shelf (the centrepiece large), its seed rack (the four everyday packets, then the season's three, a
  `PINNED_RACK` plant marked "Pinned"), its Ministry Surprise's pool (Odd Seeds and the two Surprise-only plants marked)
  and the festival's Odd Seeds with the months that deal them (`rackRows`, `festivalOdds`). A season in
  `HOME_SEASONS` is settled and folded away (its pictures are drawn only when opened). A season to deal is dealt once by
  `dealSeason` and kept on the owner's device (`puttlandia_desk_seasons_v1`, `src/lib/desk-seasons-store.js`, registered
  in `device-stores.js` and `docs/player-data.md`); Approve, Deal the season again (the next round), Hold, Take back. A
  season whose first month comes without it in the code missed its turn (the fixed year sells) and never goes to the
  Outbox, as a month that missed its slot gets its fallback.
- **Checks and the Outbox**: `seasonDeskProblems` is `seasonProblems` plus the season's own theme, a whole-number round,
  no slot left short, and not already in the code. An approved season that checks out is one SHOP decision
  (`homeseason:<year>-<season>`, `seasonDecisions`): a line saying where it goes, then `seasonOutboxLines` with only the
  fields `HOME_SEASONS` holds (never the desk's status or short list), landed once the code holds it.
- **Reservations across both cards** (`deskReserved`): a month's deal and checks reserve the seasons waiting on the desk
  (their Surprise-only plants too), and a season's reserve the months waiting, so no combination is dealt twice
  whichever card deals it. `shopDecisions` takes an optional `reservedOf(month)` for this; with none it reads as before.
- The checklist's shop step counts the seasons waiting with the months; the Shop area's overview has a seasons tile.
- Tests: `tests/desk-home-seasons.test.js`. No existing test's expectation changed.

## Phases

Each phase lands on this branch with `test:fast` and lint; the whole branch takes an adversarial review and the full
`npm test` before it merges.

1. **Economy data (main's side, no screen).** `furnishing`, `accessory` and `seed` rows in `PRICES`. The vetted bases:
   furnishings with colourway options, the counter's accessory kinds (`ACCESSORIES` with `from: "counter"`), the plants
   with their colourways. A `RECIPES` row from 2027-02 adding the four Home & Garden slots (`layer: "ministry"`), dealt
   like golf's pieces: a base, the colourway or colour nearest the theme, a name from the theme's words, each
   combination once. `entryProblems` and the Outbox lines learn the three kinds; `stockOn` returns the month's Home &
   Garden pieces and the season's stock apart from golf's. Tests: every month through `DEAL_THROUGH` still fills.
2. **The counter.** `/shop` gains Golf and Home & Garden tabs, shown only to a player whose `save.ministry.optIn` is
   `accepted` with the layer on (read from `src/lib/ministry-record.js`, never `src/rpg/`). Hollis Marrow keeps it (his
   three approved lines, his own voice), the glasshouse at night, the centrepiece on the pedestal, then three shelves:
   New this month, the season's furnishings, the seed rack. Redeem and Undo as golf's counter does. Phone, then the
   desktop layout.
3. **The layer's side.** `heldPieces` counts redeemed furnishings; `seedsHeld` counts bought varieties and the garden
   draws each in its colourway; a bought accessory joins the companion's page. Arrange's Shop tab and "Try it in my
   garden" (row 7) come last in this phase.
4. **The desk.** The month card's Home & Garden panel (row 15): deal one piece again, the panel's checks, one Outbox
   entry for both counters.
5. **Review.** An independent adversarial review, the full `npm test`, the three screen sizes, then the owner's look.
