# The Economy

Coins, what they buy, and the shop, as one shared system for the whole game. Draft, being designed with the owner;
nothing is built, and it comes after launch and before Ministry Permits. Written 2026-11-07; reviewed 2026-11-09 against
`main` at `ac159b7`, `rpg-design` at `996f3d0`, the owner's desk as built and `technical-design` at `1504982`; the owner's
decisions on that review are in section 1, 11 to 18. Ministry
Permits (`docs/rpg-design.md`, branch `rpg-design`) is one of its users, not its owner.

## 1. Owner's decisions (2026-11-07 and 2026-11-09)

1. **The economy is its own system, for the whole game.** Golf, Ministry Permits and anything later plug into the
   same place, like the clock (`src/lib/clock.js`) and the unlock rules (`src/lib/unlocks.js`). Built so new
   features add rows, never a second economy, and never another refactor.
2. **Golfers can spend coins**, with Ministry Permits off. Today coins are earned on every hole and nothing spends
   them.
3. **What golfers can buy**: ball looks, trails and ace flourishes, car Finish (paints, decals, trims) and builder
   pieces (flags, signs, decorations for holes built in the Workshop). Not passport touches.
4. **The shop rotates, gently**, on the game's monthly calendar: a new collection on the 1st themed to the
   arriving province, and a smaller refresh on the 16th.
5. **Nothing is gone for good.** Every rotating item returns within about six months; what a player buys is
   theirs forever; a small permanent shelf never rotates; no countdowns or "last chance" words.
6. **The shop is its own service inside the economy**, shared by every storefront, built that way now rather than
   refactored later.
7. **Car upgrades cost coins plus parts.** Parts are Catalogue items earned from pastimes, errands and favours
   (revised 2026-11-09 to match `docs/rpg-design.md`, section 6), so golf earns coins, the RPG's activities earn parts,
   and the car needs both. Parts are things, not a second currency.
8. **Pacing** (the balance check's target bands). A daily player (about ten holes, roughly 400 to 700 coins) can
   afford most of each month's collection; a casual player (three holes, about 150) always has something within
   reach. Everything comes back, so nobody saves anxiously.

   | Purchase | Daily player | Casual |
   | --- | --- | --- |
   | First thing on the permanent shelf | The first session | The first session |
   | A typical rotating item | 1 to 2 days | About 4 days |
   | A province's showpiece | About a week | About 3 weeks |
   | A whole province collection | Most of it within its month | A few pieces; the rest returns |
   | A car stat, level 1 (coins and parts) | A few days of pastimes | About a week |
   | A car stat, level 3 | 2 to 3 weeks | 1 to 2 months |

   Ministry Permits players earn at about the same rate from quests and pastimes.
9. **A daily bonus is paid**: the first hole of each UTC day earns `coinsDailyFirstPlay` (50), shown on the result
   sheet as its own line ("First hole today: +50"). It rewards coming back without a streak or anything lost for
   a missed day, and helps casual players most (about a third of a three-hole day). It is a row in `sources.js`,
   claimed once a day by key, so two devices never pay it twice.
10. **What Ministry Permits pays** (rows in `sources.js`), so a day of quests and pastimes lands near a golf
    day (about 450 to 750 coins, plus parts; widened from 650 by the owner on 2026-11-14, once the founding customs were
    counted beside the town's pastimes, `docs/design/reconciliation.md` section 5):

    **As built (2026-11-10, Ministry Permits step 2.5):** the `quest` claim source pays only the quests listed in
    `QUEST_REWARDS` (`src/economy/sources.js`), each at most its own amount, so a made-up quest id pays nothing: the
    prologue 300, Pink-Beak Atoll's chapter 400. Errands are not paid yet.

    **As built (2026-11-12, step 2.8):** deliveries pay through three daily claim sources, `delivery` (150),
    `delivery_second` (50) and `delivery_first` (50), each claimed at most once a day (`withDayClaim`), so a Second
    class round pays 200, a First 250, and a later round the same day pays only an upgrade's difference. A round
    left unfinished is settled at the Post Office on a later day, fifty a parcel, through `delivery_part`, which shares
    the day's 150 with `delivery` (the wallet counts the two together at most 150), so a second device's settlement
    can neither shrink a finished round's pay when saves join nor add to it (review, 2026-11-13).

    | Source | Coins | Also gives | Daily cap |
    | --- | --- | --- | --- |
    | Deliveries (the day's run) | 150 to 250 by outcome | Parts | One full run |
    | Errands at the Post Office | About 60 each | Parts | Three, the same for everyone |
    | Passenger rides | About 80 | Parts, warmth | Two paid |
    | Fishing, gnomes, postcards | 10 to 30 each | Things to keep and give | Small: they are pastimes |
    | Quests and favours | 40 to 150, once each | Keepsakes, parts | None (one-off) |
    | Chapters | 300 to 500, once each | Travel papers, keepsakes | None (rare) |
    | The car show | 100 to 300 by rosette | Decals, parts | Monthly |

    **Past a cap, a pastime pays a token amount, never nothing**, and is always fully playable: a player who
    loves fishing is never told to stop, and never out-earns everyone. A player who does both golf and Ministry
    Permits earns more because they play more; the balance check holds the bands.

    **Superseded for Deliveries (the owner, 2026-11-12):** a delivery round past the day's pay earns no token. A
    later round the same day only tops up an upgrade (Delivered to Second to First), and the Post Office closes for
    the day once First class is paid. The counter says so before the player signs, and the wage packet shows what
    the day stands at instead of "0 coins".

11. **The Stock Room** (2026-11-09): after 12 months a collection moves to a permanent counter at the Pro Shop, at the
    same prices. Rotating items return within about six months for their first year.
12. **Stages** (2026-11-09): stage 1 sells ball looks, trails and the permanent shelf, and pays the daily bonus. Stage 2
    adds ace flourishes and paint. **The store and the owner's desk are built for both from the start**, so stage 2
    adds items and art, not structure.
13. **The shop opens when the work is done** (2026-11-09), which may be before 1 January. No date is promised in advance.
14. **Coins earned before the shop count** (2026-11-09). The RPG's purchases are the larger sinks.
15. **Built holes pay a flat 25** (2026-11-09): no par or ace bonus, no event multiplier. **From the first day, not only once the
    shop opens** (owner, 2026-11-10, after planning doc engines-adversarial-review, B2): coins earned before the shop count
    (decision 14), and a built hole can put the cup beside the tee.
16. **A light fraud cap for offline devices** (2026-11-09; section 6). Its offline limit was dropped on 2026-11-10
    (decision 28); the ceilings stay.
17. **The Pro Shop says it is under construction until it opens** (2026-11-09), and the opening is a Gazette
    announcement.
18. **Parts follow the RPG design** (2026-11-09; decision 7).
19. **Offline spending limit: 2,000 coins** (2026-11-09). Withdrawn on 2026-11-10 (decision 28).
20. **The Pro Shop's line until it opens** (2026-11-09): "Under construction. Opening soon, if the Ministry can find the
    hammer." (`townProShopSub`, on `main` at `1923ea0`).
21. **The tester pack pays a flat 25 too** (2026-11-09), as built holes do. From the first day too (owner, 2026-11-10).
22. **"The Stock Room"**, not "Back Room" (2026-11-09).
23. **The shop engine** (2026-11-09; section 11): shop names never look like championship names; a month is one grand
    prize and five pieces, plus three on the 16th; every word comes from vetted lists, never typed on the desk, and the
    lists are to be expanded and made more inventive (section 13); a month never approved gets its season's fallback
    collection.
24. **Ace Parties** is the celebration slot's name (2026-11-09).
25. **The shop opens with a Grand Opening set** (2026-11-09): a one-off Puttington collection (section 13.6), then the
    monthly rhythm.
26. **The Gazette's opening headline** (2026-11-09): "Hammer found. Pro Shop opens."
27. **Until it opens, the Pro Shop says coins count** (2026-11-09): "Your coins are safe in the meantime. Everything you
    have earned counts when the doors open." (`townProShopCoins`, on `main` at `fa258d5`).
28. **No offline spending limit** (2026-11-10). It could not be built cleanly (nothing records a starting point, and a
    guest's passport can move to a second device). The ceilings in section 6.2 stay.
29. **An overspend makes the newest purchase free** (2026-11-10), worked out the same way on every device: no debt,
    nothing taken back, later earnings never swallowed.
30. **No saving bar** (2026-11-10). The grand prize shows when it is back ("Back in the spring") instead.
31. **The prize counter is a screen of its own** (2026-11-10), not a dialog over the town.
32. **The opening month** (2026-11-10): the Grand Opening set for the rest of that month, then the monthly rhythm.
33. **Undo at the counter** (2026-11-10): a trade-in can be undone, with every coin back, until the player leaves the
    counter.
34. **Golf-only players' surplus is accepted for now** (2026-11-10), to be judged on real play.
35. **The shop opens on 23 November 2026** (owner, 2026-11-10): `SHOP_OPENS = "2026-11-23"`, midnight UTC (4pm Pacific on
    the 22nd). The Grand Opening set runs to 30 November; December is the first month dealt on the desk. The refresh
    waits for December: the opening month has no "Fresh off the van" shelf (owner, 2026-11-10).
36. **The shop's desk step and the release check** (2026-11-10): instead of a test that fails when next month has no
    approved collection (it would fail on a date, not on a change), the desk's checklist gains the shop's step and the
    overview lists each month waiting. A month never approved gets its season's fallback, so nothing breaks.

37. **Two tiers of celebration** (owner, 2026-11-10): **Cheers** play on every hole as the ball drops, small and quick;
    **Ace Parties** play on a hole in one, on top of the town's parade (which stays as it is). Two wardrobe tabs, two
    slots. "Hole Parties" was set aside: the Ministry never makes a double meaning.
38. **Today's three celebrations become Cheers** (owner, 2026-11-10): Royal Brass and Confetti, The Feather Boa Incident
    and The Emerald Jubilee keep their ids and how they are earned.
39. **An Ace Party is earned by the first ace** (owner, 2026-11-10): after a player's first hole in one they choose one
    of three Standard Issue parties; until then the parade plays alone. The two not chosen go on the penny shelf. One
    choice per player, the first made wins on every device, kept in the save.
40. **The party engine** (owner, 2026-11-10): Cheers and Ace Parties are made from building blocks built once (shapes,
    motions, extras, each with safe ranges) and dealt every month like a ball look, so the owner's desk refreshes them
    with everything else. Section 15.
41. **Stage 2 is one stage** (owner, 2026-11-10): Cheers, Ace Parties and paint go on sale together.
42. **A hole pays in full once a day** (owner, 2026-11-10, ruling Q3 of planning doc engines-review-plan; built
    2026-11-11). The first time a device finishes a hole on a UTC day it pays as ever. Finishing the same hole again
    that day pays `coinsReplay` (5): no par or ace bonus, no event multiplier, in every mode, from the first day (before
    the shop opens as after). It is decision 10's rule for pastimes, applied to golf.
    - **A new hole is never a replay**: the next quick hole, another place on the map, the week's other holes. Playing
      on is never punished.
    - **The hole is its seed**, whatever the mode: a challenge link to today's hole is today's hole.
    - **Everything else about a replay counts as ever**: the hole played, the ace and its plaque, the best score, the
      stars. Only the coins change, and the result sheet says why ("Played already today...").
    - **The day's event says so before the round, too** (owner, 2026-11-13). Each event's line on the menu and at the
      Starter's Booth ends "once per hole" ("a windmill, double coins once per hole"): "double coins" alone promised
      a multiplier that a hole finished again does not get.
    - **It is the player's, as far as the save knows** (section 6.2). Each device keeps its own list, and every list in
      the save is read: a second device that has the account's copy knows the hole was played, and so does a device
      given a new block by signing out and in, or by deleting its data and restoring a passport (found by the review of
      2026-11-11, where each sign-in paid the same hole in full again). Two devices that have not met each pay in full,
      accepted as decision 29 accepts two devices spending the same coins.
    - **Ways round it that stay open**, none of them reachable from the game's own screens alone: moving the device's
      clock to another day (nothing on a device stops that; the daily bonus resists it only because a day's slot pays
      once); a challenge link typed by hand with the seed the week's tour hole was made from, which builds the same
      hole under another name (once a day per weekly hole; closing it would change how a seed makes a hole); deleting
      the data and restoring a transfer link when the day's lists were too long for the link (several hundred holes
      in one day, across devices); editing the save.
    - **Four hundred holes a day** is the list's limit. Past it every hole pays the token and the sheet says the day's
      ledger is full, not that the hole was played.
    - **What it does not do** (section 7): an hour of *new* holes a day is untouched, and earns about a year of shop in
      a month. **Left as it is** (owner, 2026-11-11): no taper on quick play or any other endless play for launch.
      Recorded by the balance check, to be judged on real play, as decision 34 is.
43. **Stage 2 opens with the shop** (owner, 2026-11-12): `STAGE_2_OPENS = "2026-11-23"`, the same day as
    `SHOP_OPENS`, so the Pro Shop opens once with Cheers, Ace Parties and paint on its shelves from the first day, and
    the Gazette's opening front page names them. No separate test build first.

## 2. Still open

An independent review on 2026-11-10 found two blockers in the save design and a dozen smaller problems; all are
fixed below (decisions 28 to 34, sections 6, 11, 12 and 13).

The questions from the review of 2026-11-09 are decided (section 1, 11 to 22). The shop engine's four (section 11.9) are
decided (decision 23). The word lists and fallback collections (section 13) are a draft for the owner to cut and add to.

## 3. What is there today

Checked against `main` at `ac159b7`.

- Coins are paid by `coinsForResult` (`src/lib/game-data/economy.js`), counted per device in the save
  (`recordRound` in `src/lib/save.js`, through `settleRound` in `src/lib/round.js`), summed by `playerStats`, and
  shown on the result sheet and the passport. Practice and drafts pay nothing; every other mode pays.
- A hole pays 25, 60 at par or better, 100 for an ace, times the day's event (1.25 to 2.0, on every day of the week:
  an average of 1.46).
- Nothing spends them. The Pro Shop (`src/components/game/town/ProShop.jsx`) shows the ball being worn and links
  to the wardrobe. Cosmetics are earned by stamps, milestones and championships, never bought. No stamp depends on coins.
- The passport's "Coins" is the lifetime total. Once coins can be spent it must show the balance; the lifetime total
  stays in `playerStats` for the Ledger.
- `ECONOMY_CONFIG.rarityWeights` and the two `curation*` settings are read by nothing; they go when this is built.
- `ECONOMY_CONFIG.coinsDailyFirstPlay` (50) is configured but never paid: it will be (decision 9).
- The chosen car is kept per device (`puttlandia_car_v1`), outside the save. What a car wears has to be in the save.
- "Coins" is "Crown tokens" in Puttlandian Decree: every new word is needed in both.

## 4. The shape: `src/economy/`

Pure data and arithmetic: no three.js, no React, no network, no storage of its own. Tested like the hole generator.

| Module | What it is | How it grows |
| --- | --- | --- |
| `currencies.js` | The registry. One entry: `coins` | One currency stays the rule. Parts and the like are Catalogue items, not money |
| `catalogue.js` | Every thing that can be held, worn, bought or given: one entry each (id, kind, tags, where it comes from, price row if sold). **Extends `ALL_COSMETICS`** so there is one lookup by id | A feature adds kinds and entries. Ids are append-only (stored on devices) |
| `sources.js` | Every way to earn, as rows: id, amount (or a rule), daily cap | Golf's per-hole coins are the first row (`coinsForResult` moves here unchanged but for decision 15). Ministry Permits adds quest and pastime rows |
| `prices.js` | Every way to spend, as rows: a price by kind, tier and level | A new item is a row, priced by its kind's curve unless it says otherwise |
| `wallet.js` | The balance: worked out, never stored as one number (section 6) | New sources and prices change nothing here |
| `shop.js` | The shop service (section 5) | New storefronts and shelves are data |
| `collections.js` | The shop's collections by month, append-only | One entry a month, from the owner's desk |

**Where the code lives.** `src/economy/`, a top-level folder like `src/chronicle/` and `src/weather/`, since it is a
system of the whole game. The numbers (`ECONOMY_CONFIG`) move to a file that imports nothing,
`src/economy/config.js`, so `sources.js` and `src/lib/game-data/economy.js` never import each other; `coinsForResult`
moves to `sources.js`, re-exported from its old place until every caller has moved, and gains the mode (section 6.3). `AGENTS.md`'s "Use
what exists" table gains a row: coins, prices, the wallet and the shop.

**Sources and facts.** Stage 1 pays from `settleRound`, where coins are settled today. When the shared facts service
is built (`docs/technical-design.md` 7.2) sources read facts instead. The economy comes first in that order, so it does
not wait for it.

**The balance check** (`tests/economy-balance.test.js`): simulated players (golf only, Ministry Permits only, both,
ten minutes a day, an hour a day, and a launch player arriving with a stock of coins, decision 14) over 90 days, against the bands
in section 1. A new source or price that pushes a band out fails the test.

**Ground rules**: nothing bought with real money; nothing left to chance (no random draws or boxes); no upkeep,
no decay, no coins ever taken away; earned things are never sold, so stamps keep their meaning; every price a
screen shows is the price paid (`AGENTS.md`: never promise a rule the game does not implement).

## 5. The shop service

One service, many counters. `shop.js` answers what is for sale where on a day; the screens only draw it.

- **Storefronts are data**: which kinds each sells, and whether its stock rotates.

  | Storefront | Sells | Rotates | When |
  | --- | --- | --- | --- |
  | Pro Shop | Ball looks and trails (stage 1), ace flourishes (2), builder pieces (3) | Yes, plus the permanent shelf | From opening |
  | The Stock Room, at the Pro Shop | Collections more than 12 months old | No | From the first collection's second year |
  | Garage | Car Finish: paint (2), decals and trims (3) | Yes, plus the permanent shelf | With stage 2; the row exists from stage 1 |
  | Pro Shop, Ministry counter | Furnishings and accessories (`docs/rpg-design.md` section 6) | To be priced with the RPG | Ministry Permits on |
  | Garage, parts bench | Car stat levels (Engine, Tyres, Boot) | No | Ministry Permits on |
  | Records Office | Permits, bought once | No | Ministry Permits on |

  A later storefront (a stall at the fair, a province's own shop) is a new row, not new code.

- **`stockOn(day, storefront)`**: pure, seeded from the date through `src/lib/clock.js`, the same for everyone on
  every device (it works on the Free plan with no server).
- **`heldFor(player, storefront)`**: the small layer on top for what one player's standing keeps on their shelf
  (the RPG's "Local" standing keeps a province's collection there). Empty with Ministry Permits off.
- **The calendar** (UTC, as every shared date is):

  | When | What |
  | --- | --- |
  | 1st | The month's collection goes up |
  | 8th to 15th | The town ballot (`docs/social-web.md`, part two) |
  | 16th | The shop's mid-month refresh: a few general items |
  | Around the 20th | The owner's sitting approves the next collection (`docs/owners-desk.md`) |
  | Last weekend | The car show (`docs/rpg-design.md`, section 13.1) |

- **Collections live in their own list, by month** (`collections.js`), not inside a province's `deal`. A `deal` is
  never edited once it is in `APPROVED_TERRAIN`, so a province approved before the shop exists could otherwise never have
  a collection, and the founding provinces have no `deal` at all. A separate list covers both, and months with no
  arrival, which take the season's or a founding province's collection. The desk's outbox already has a separate SHOP heading.
- **What a collection is made of** follows what can be made as data. Ball looks are colour, glow and pattern, named the
  way a kit names its ball. Trails are a colour and one of three shapes. Anything needing new drawing code (a new
  ball pattern, a celebration) is a one-off piece of work, never a monthly obligation.
- **Everything comes back.** A rotating item returns within about six months for its first year, then lives in the
  Stock Room. A test fails if any item could break that. The shop may say when an item returns ("Back in spring").
- **Built for two stages from the start** (decision 12). From stage 1 the Catalogue has kinds for flourishes and Finish,
  a collection's entry has places for them, `equip` has the Finish slots, the Garage has its storefront row, and the desk's
  shop section shows and approves all of it. Older builds keep only the equip slots they know, so the slots go in early.
- **Opening** (decisions 13 and 17): one dated value, `SHOP_OPENS`, set when the work is done. Before it the Pro Shop shows
  its under-construction line and the wardrobe; from it, the shop. The Grand Opening set fills the rest of the opening month (decision 32); the
  monthly rhythm starts on the next 1st. The Gazette's announcement is a dated line in the Chronicle, added with it.
- **The permanent shelf**: a few plain ball colours and basic paints, always there, so a new player always finds
  something.
- **Words**: "Here until the 15th" at most. No timers, no "last chance", no sale wording.
- **Buying** goes through the wallet; what is held goes through the Catalogue's per-device gained and used
  counters (held = gained minus used), merged as the save merges.

## 6. The save and the wallet

Revised 2026-11-10 after the independent review. Every rule here must hold in any order the devices merge, and must
survive a copy of the game that is older than the economy.

### 6.1 Older copies of the game (the review's first blocker)

Today `sanitizeSave` rebuilds a save from `emptySave` and drops every field it does not know, including unknown fields in
a device block. The store rewrites the save on every load, and the account push merges and writes the whole save back. So
a tab left open from before the economy, on a phone or iPad that never reloaded, would write the account back without
the purchases and win later merges.

- **A save format number that is checked.** Today `v` is always overwritten with `SAVE_VERSION`. A new field `format`
  (top level) records the newest format that wrote the save. A build that reads a save with a higher `format` than it
  knows **stops writing**, to the device and to the account, and shows a plain notice: "A newer Puttlandia is ready.
  Reload to carry on." (Ministry voice, never cheeky.) This guard protects every build that has it.
- **The guard ships first, and early.** Builds without it cannot be protected, so the guard goes out on its own, before
  any economy field exists (build plan, phase 1). The new fields go out several weeks before the shop opens, so old tabs
  have reloaded long before anything is bought.
- **Every field gets its rules from the start.** Each stage 1 field ships with its `sanitizeSave` limit and its
  `mergeSaves` rule, and the stage 2 and RPG fields are reserved with rules too, so a later stage never needs another
  format bump just to keep a field.
- **A test keeps today's sanitize as a fixture** and proves the guard stops an old build from writing over a new save.

### 6.2 The fields

| Field | Where | Holds | Merge |
| --- | --- | --- | --- |
| `format` | Top level | The newest save format that wrote this save | Larger value |
| `purchases` | Top level | `{ key, price, at }` for each thing bought once. The key is the item's id (section 11.3), or `carstat-<stat>-<level>` for a car stat | Union by key; on a clash the lower price and the earlier `at` are kept. The same purchase on two devices offline is one purchase |
| `refunds` | Top level | The keys of purchases undone at the counter (decision 33), as `<key>@<at>` | Union |
| `forgiven` | Top level | Purchases forgiven after an overspend, as `<key>@<at>` | Union |
| `devices[d].spent` | Device block | Coins spent on things bought more than once | Per device, summed |
| `devices[d].played` | Device block (format 4) | `{ day, keys }`: the UTC day and a short key (a hash of the seed, seven characters at most) for each hole this device has finished on it, at most 400 (decision 42). A hole in any device's list for today, or any hole once this device's list is full, pays as a replay. A new day starts the list again; a device that never plays again keeps its last list, which nothing reads | With its block: the newer copy of a device's block is kept whole. A transfer link carries only the lists for the day it was made, and none if they do not fit; a passport file keeps them all |
| `devices[d].gained`, `devices[d].used` | Device block | Catalogue counters by id: parts, gifts, finds | Per device, summed; held = gained minus used, at least zero |
| `devices[d].bought` | Device block | Furnishings and seed packets bought at the Home & Garden counter, copies by shop piece id (format 10, owner 2026-11-22) | Per device (the block's `seq`), summed; each copy charged at its price |
| `claimed` | Top level | `{ key: coins }`: one-off rewards (a quest, a first-time reward) with what they paid | Union; on a clash the lower amount |
| `claim_days` | Top level | Once-a-day rewards, one row per source and month: `{ "daily:2026-11": [31 amounts] }` (not `days`, which already holds the days played), 0 where nothing was claimed | Slot by slot: a claimed slot beats an empty one; two claimed slots keep the lower amount |
| `equip` | Top level, as today | Gains slots for car Finish at stage 1 (shown from stage 2) | Last change wins, as today |

- **No more closing months.** The review showed that closing a month by a device's own clock loses claims another device
  is still making. Day slots merge the same in any order with no clock at all, and cost about 6 KB per daily source over
  five years. `banked` is gone. Five years of daily bonuses take about 72% of a transfer link, so the RPG's daily
  sources need a more compact form of these rows before they are added.
- **The balance** is worked out, never stored: golf's `coins` counters, plus `claimed`, plus every claimed day slot, minus
  every purchase not refunded and every device's `spent`.
- **Prices and rewards are kept with the record**, so retuning either later never changes a balance after the fact.
- **Overspending** (decision 29). Two devices offline can each spend the same coins. When the worked-out balance is below
  zero, the newest purchases (by `at`, then by key) are forgiven until it is not. Forgiving is recorded once, in
  `forgiven` (`<key>@<at>`, merged by union), by whichever device first sees it: worked out again from a growing total,
  a forgiven purchase would be charged again as the player earned, and the balance would drop when they played (found by
  the phase 3 review). Nothing is taken back and later earnings are never swallowed. Whether to forgive is worked out
  with every claimed day slot counted, whatever the device's clock says, so a slot not yet due (another device a UTC day
  ahead, or a clock moved forward and back) is never forgiven: the balance shows 0 until that day comes, and the slot then
  pays it back (found by the phase 2 to 6 review).
- **Two tabs on one device** share its block. Before every change, and whenever another tab saves, the store takes in
  what is stored, so one tab never writes over the other's coins, spending or purchases.
- **A day slot counts only once its day has come** (by the reading device's clock) and the shop was open that day, so
  moving the clock forward claims nothing in advance.
- **Ceilings, applied when the wallet adds up, never by rewriting the save.** A device's golf coins count for at most its
  holes times the most one hole can pay (100 for an ace, times the largest event multiplier). A claim counts for at most
  its source's largest payout. A purchase counts at no less than its kind's floor in `prices.js`, a floor that is never
  raised. These catch accidents and casual tampering; nothing on a player's device stops a determined one, which is why
  section 8's rule matters. There is no offline spending limit (decision 28).
- **Owned** = earned by stamps, milestones and championships (as today) plus purchases not refunded. Earned items are
  never on sale.
- **Check `purchases` by shape, never against the Catalogue**, so a build with an older list keeps what a newer one sold.
  The purchase limit is far above anything a player could reach (a test proves it against ten years of every collection),
  since a limit that cuts the list would delete owned things.
- **Limits**: each field gets its `sanitizeSave` limit, its `mergeSaves` rule and a test in the same change, and the save
  section of `docs/player-data.md`. A test builds a five-year save, with the RPG's daily sources too, and holds it well
  under the desk's 256 KB limit (`MAX_SAVE_JSON`). The transfer link (about 9,000 characters) is checked against the same
  save, since it will stop fitting sooner.
- **No new device key for the player.** (The desk keeps its unapproved deals on the owner's device: section 11.7.)

### 6.3 What pays

| Mode | Pays |
| --- | --- |
| Daily, weekly, remix, duel, world, quick play, entry hole | As today, with the event multiplier |
| Built holes (`custom`, decision 15), the tester pack (`testpack`, decision 21) | 25 for finishing; no bonus, no multiplier; before the shop opens as after |
| Practice, drafts | Nothing, as today |
| The first hole of a UTC day, in any mode that counts | +50, once |
| A hole the player has already finished that day, in any mode that counts (decision 42) | 5; no bonus, no multiplier |

`coinsForResult` gains the mode as an argument for this, and whether the round is a replay; the save decides that
(`recordRound`, `isReplay`) and says so in what it returns, so the result sheet and the round's fact agree with it. Two devices offline on the same day each show "+50" on their
result sheet but the day pays once; the sheet says "First hole today", which stays true on each device, and the passport's
balance is the merged one.

## 7. The numbers

Worked from the real payouts and the week's events. The share of holes at par or better is an assumption until real
play shows it; the middle row is used below.

| Player, par or better | Ten holes with events, plus bonus | Three holes with events, plus bonus |
| --- | --- | --- |
| 40% | About 630 | About 225 |
| 60% | About 745 | About 260 |
| 75% | About 830 | About 285 |

Decision 8's figures (400 to 700, and 150) leave out the events and the bonus. The bands are in days, so they stand.

**An hour a day** (2026-11-11, with decision 42; `tests/economy-balance.test.js` holds the first two rows and records
the third). A month's supply is the collection and its refresh, 12,000 coins. About a hole a minute, 75% at par or
better.

| Player | Coins in 30 days | Months of shop earned a month |
| --- | --- | --- |
| The daily player above (ten new holes) | About 22,000 | 1.8 |
| An hour of replays: the day's eight holes once, then fifty-two replays | About 27,500 (before decision 42: about 139,000, and up to about 261,000 with every replay a learned ace) | 2.3 (before: 11.6 to 21.8) |
| The same, every one of the eight aced first time | About 44,000 | 3.7 |
| An hour of new quick holes, never one twice | About 139,000 | 11.6 |
| An hour of sixty different holes whose line is known, every one aced (the map's holes never change, and each pays in full once a day) | About 261,000 | 21.8 |

The plan proposed "under two months of shop a month" for an hour a day. An hour of replays now earns 2.3, just over that;
the test holds it under 2.5, and the band is the owner's to set. New holes are far outside it, and cannot be brought in
without a rule about new holes, which the owner's ruling leaves alone on purpose. Even twenty new holes a day is 3.9
months of shop. The last row is the ceiling: decision 42 stops one learned ace being repeated, not sixty learned aces
played once each. The owner chose on 2026-11-11 to leave endless play (quick holes, challenge seeds, built holes)
untapered for launch and look again on real play. A taper needs no change to holes and takes nothing a player holds, so
it can be added at any time.

**Proposed prices, to be set from whatever real play exists when the shop is built.** Each purchase keeps its price, so
retuning later is safe:

| Item | Coins | Daily player | Casual |
| --- | --- | --- | --- |
| Permanent shelf | 100 to 150 | First session | First session |
| Typical rotating item | 1,000 | 1.3 days | About 4 days |
| Showpiece | 5,000 | About a week | About 3 weeks |
| A month's collection (a showpiece, five typical) | 10,000 | About 2 weeks | About 39 days |

With three refresh items a month's supply is about 13,000 coins. A daily player earns about 22,000, so with Ministry Permits off
they will have coins left over from the second month. The RPG's permits, car levels and furnishings are the larger sinks
(decision 14), and the layer is opt-in, so a golf-only player keeps a surplus; there is no pressure in that, but watch whether it feels flat. A
casual player can buy about 60% of a month, more than the band's "a few pieces"; the showpiece can rise if real play
agrees.

## 8. Security

The economy runs on the player's device, so a player can edit their own coins and purchases, including a price of 0.
That is acceptable only because coins buy that player's own cosmetics and nothing else. **Rule: coins never touch real
money, and never decide anything ranked, shared or seen as proof by another player.** New desk screens that read
purchases treat the save as hostile, like everything else from a player's row. Each stage takes an adversarial review
before it is merged. No new entity and no entity rule changes.

## 9. Build order

The step-by-step plan for stage 1 is `docs/economy-build.md`.

After launch, each stage landing on `main` when done. Each adds what it needs to the save, the tests and `docs/player-data.md`.

| Stage | What | Needs first |
| --- | --- | --- |
| 1 | `src/economy/` with today's coin rules moved in; the wallet, save fields and fraud cap; the daily bonus; Pro Shop selling ball looks and trails; the permanent shelf; the passport's balance; the owner's desk shop section (`docs/owners-desk.md` 3c, stage 2) and its SHOP heading; the structure for stage 2 (section 5); `SHOP_OPENS` and the Gazette's announcement; the shop engine (section 11) and the prize-counter screens (section 12) | The first collections and the permanent shelf's contents |
| 2 | Ace flourishes as data rather than code, and their art; car paint, where the car has a paint setting | Stage 1 |
| 3 | Decals and trims; builder pieces, with a new built-hole link format that older links still open | A proof that decals can sit on Polyfork's cars |
| With the RPG | Parts, the parts bench, permits, furnishings, gifts, and their sources | Flags and facts (`docs/technical-design.md` 7.2) |

## 10. Other documents to bring into line

When the decisions above are made, on their own branches:

- `docs/rpg-design.md` (section 15 and the Catalogue):
  - the balance: worked out as section 6.2 says, never "clamped at zero";
  - "Permit and car stat levels: per-device purchase counts, summed, capped at 3": one purchase each, keyed
    `carstat-<stat>-<level>`, so two devices never buy the same level twice;
  - "Quests collected: rewards come from the key": the amount is kept with the claim (`claimed`);
  - "Charges used: per-device `used` by day" clashes with the Catalogue's `devices[d].used`. It becomes `charges`, now,
    since stored names never change once a build has used them;
  - daily RPG rewards are `claim_days` rows;
  - a province's collection "stored with the kit's release entry": `collections.js` instead;
  - the balance check gains RPG players: permits cost 300 once (500 for the grand ones: the Rangefinder and Preferred Lie; owner, 2026-11-14) while the RPG pays about 450 to 650 a day, so the
    sinks are smaller than decision 14 assumed (decision 34 accepts that for now).
- `docs/technical-design.md` 7.1: the decisions and stages here.
- `docs/owners-desk.md`: the shop step reads `collections.js`; the Stock Room replaces the six-month check after a year.
- `AGENTS.md` and `src/lib/game-data/cosmetics.js`, `src/lib/garage.js`: the lines saying cosmetics are never bought,
  once they are.
- `src/lib/strings.js`: `townProShopSub` says "never sold" today. It becomes the under-construction line before launch
  (decision 20), and the shop's own line at opening, when `quipProShop1` ("Nothing here is for sale") and
  `townProShopCoins` (decision 27) also change. The Pro Shop's eyebrow names celebrations, which stage 1 does not sell;
  it says "Ace Parties" from stage 2, and until then names what is on the shelf.

## 11. The shop engine (proposed 2026-11-09, for the owner's review)

**Purpose.** The shop needs new stock every month, forever, across every sink: ball looks, trails, Ace Parties, paint,
decals and trims, builder pieces, and with Ministry Permits on, furnishings, accessories and seeds. Making that by hand
each month is the chore that would kill the rotation. The engine deals a month's collection the way a province's kit is
dealt (`src/lib/province-kit.js`): from vetted, append-only lists, seeded so the same inputs always deal the same
collection, and approved by the owner on the desk. The owner's monthly work becomes reviewing a deal, not making one.

**Where it lives.** `src/economy/dealer.js`, pure (no storage, no React, no three.js, no network), beside `shop.js`,
which only answers what is on sale on a day.

### 11.1 How a month is dealt

`dealCollection({ month, theme, round })` returns a collection as positions in the lists, the way `dealKit` does.

| Input | What it is |
| --- | --- |
| `month` | `"YYYY-MM"`, the month it goes on sale |
| `theme` | One of the kit themes (`KIT_THEMES` in `src/lib/province-kit.js`, extended with the founding provinces and the four seasons). Suggested for the owner: the province arriving that month, else the season's fair, else the next founding province in turn |
| `round` | How many times the owner has asked to deal again. Round 0 is the first deal |

**Dealt once, then stored.** An approved collection is kept as its positions in `src/economy/collections.js`
(`{ month, theme, round, items: [...] }`), never dealt again from the seed: dealing again after a list grows would
rename what players already own. The same rule the kits keep.

**What is already taken is an input, not a lookup.** `dealCollection` also takes `reserved`: every name and look in
`collections.js`, the fallbacks, the Grand Opening set, the penny shelf, and every deal waiting on the desk. A deal is
frozen the first time the desk shows it, so it never changes because another month was pasted or published in the
meantime, and two months open at once can never pick the same name. A test fails if any two stored pieces share a name
or a look.

**The recipe**, what a month holds, by stage:

| Shelf | Stage 1 | Stage 2 adds | Stage 3 adds | With Ministry Permits on |
| --- | --- | --- | --- | --- |
| Grand prize | 1 ball look | | | |
| Pro Shop | 3 ball looks, 1 trail | 1 Ace Party | 1 builder piece | 1 furnishing, 1 accessory, 2 seeds |
| Garage | | 2 paints | 1 decal, 1 trim | |
| Mid-month refresh (16th) | 3 pieces from the general theme or returns | | | |

A stage's rows switch on with that stage; the deal for a month always holds every row, so a collection approved in
stage 1 already has its stage 2 pieces chosen, shown on the desk as "not on sale yet". RPG pieces are dealt for
everyone and shown only where the storefront is open, so every player sees the same shop.

### 11.2 The kinds

Each kind is one entry in `src/economy/kinds.js`: what it varies, how it is named, its price row and whether it needs
new art.

| Kind | Varies (all from lists) | Needs new art |
| --- | --- | --- |
| Ball look | Colour, glow, pattern (`PATTERNS`) | No |
| Grand prize | As a ball look, plus a sheen reserved for grand prizes | The sheen, once (stage 1) |
| Trail | Colour, one of three shapes | No |
| Cheer | Colours, one shape and one motion, from the party engine (section 15) | Only the engine's blocks, once (stage 2) |
| Ace Party | Colours, two shapes, a motion and an extra, from the party engine (section 15) | Only the engine's blocks, once (stage 2) |
| Paint | A colour, from paints a car's own Polyfork settings can take | No, per car that has a paint setting |
| Decal, trim | A design from a vetted set | Each design, once (stage 3) |
| Builder piece | A Polyfork prop from a vetted list, tinted | No, if the prop exists |
| Furnishing, accessory | A Polyfork model from a vetted, themed list, tinted | No, if the model exists |
| Seed | An everyday plant from a themed list (oddity seeds are never dealt) | No |

**The engine only combines what exists.** A kind that needs art can be dealt only from designs already made. A new
pattern, burst style or decal is a one-off piece of work, added to its list; from then on the engine can use it.
**Permit editions are not dealt**: they are new art of a permit someone holds, so they are made by hand and slotted
into a month by the owner.

### 11.3 Names

- **Shop names never look like championship names.** A championship ball is "The <word> <office>" ("The Driftwood
  Envoy"); a bought ball must never read the same, or a prize could pass for a win. Shop names are "<theme word>
  <shop word>": "Driftwood Dazzler", "Toffee Twister", "Lantern Lullaby". The shop words are a new, append-only list per
  kind (balls, trails, paints, Ace Parties...), Ministry-flavoured and vetted for fit and tone like every list.
- **No name is used twice**, across every month ever dealt (section 11.1, `reserved`).
- **Grand prizes** take a longer form: "The Grand <theme word> <shop word>". A test checks every shop name against the
  championship form exactly ("The " followed by a word and an office), so "The Grand" never passes for one.
- **Ids are derived, never typed**: `shop-<YYYY-MM>-<slot>` for a dealt month, `shop-<season>-<slot>` for a fallback (so a
  fallback piece keeps its id every time it comes back), `shop-opening-<slot>` and `shop-penny-<slot>`. Car stat levels
  are `carstat-<stat>-<level>`, which fits the save's id pattern (it has no `@`).

### 11.4 Colour

- Each theme gets a few palettes (append-only, like `EXTRA_PALETTES`), vetted once, so a seaside month looks seaside.
- **A grand prize never wears a championship band** (silver, gold, holographic). Those are won, never sold.
- **A look is its colour and glow together, measured by eye**, using perceptual colour distance (CIELAB). Two looks are
  too alike when both colours and both glows are close, or when the colours are near-identical and the glows not clearly
  different. The pattern does not count, because the shelf's swatches are flat.
- **Never like a championship ball**: no shop look is too alike any cosmetic in the game, nor any future province's
  championship colours (`EXTRA_PALETTES`). The check runs as a test over every palette, fallback and stored collection.
- **No two shop items ever look alike**, by the same measure.
- Colours are checked for the wardrobe and the 3D ball: the ball stays visible on every turf and against every sky.
- **Swatches show the pattern**, drawn in SVG (no gradients, as the design system says), so stripes and dots read on
  the shelf even though uniqueness does not rely on them.

### 11.5 Returns, the refresh and the Stock Room

- **Returns are scheduled when a collection is approved**, not worked out later: each piece is given its return month
  within six months, spread so no month gets more than a few returns. Stored with the collection, so the shop can say
  "Back in the spring" and mean it.
- **The 16th's refresh, Fresh off the van** (owner, 2026-11-25): each month's own three balls, dealt with the month's
  theme and kept in `VAN_MONTHS` (`src/economy/collections.js`, append only; `dealVanMonth` in `src/economy/dealer.js`),
  on the shelf from the 16th to the month's end, back within six months, and in the Stock Room with their month after a
  year. December 2026 to April 2028 were dealt in the code on 2026-11-25, as those months were approved before the van
  had slots. Until then the 16th brought the same three pieces every month while the shelf said they left at its end
  (review of 2026-11-25, E5); those three are now among the House Favourites, always in stock. A month the desk deals
  after April 2028 needs its van dealt with it: the desk's recipe has no van slots yet (`DEAL_THROUGH`), so add them
  before the desk deals past that month.
- **After 12 months** a collection moves to the Stock Room (decision 11), by date, with nothing to approve. The Grand
  Opening set does too, from November 2027 (review of 2026-11-25, E4: it is not in `MONTHS`, so before the fix it never
  did).
- **A fallback that went up stays up** to the end of its month, even if an approval is published later, so nothing
  says "Here until the 30th" and then disappears. A check before each release fails if next month has no approved
  collection seven days before it starts, so a fallback is a safety net and not a habit.

### 11.6 Prices

Every piece is priced by its kind's curve in `prices.js`, so the engine never sets a price. The grand prize uses the
showpiece row. A deal is checked against the bands in section 1 before the desk offers it, so an over-priced month
cannot be approved by mistake.

### 11.7 On the owner's desk

The Shop area (mockups: the "Owner's desk: the Shop area" board on the shop mockups canvas):

1. Each month that needs a collection appears about six weeks ahead, already dealt (and frozen, section 11.1), with its
   theme suggested. Deals waiting for approval and their deal-again rounds are kept on the owner's device under one
   desk-only key, registered in `device-stores.js` like every other device key.
2. The owner sees every piece drawn, named and priced, with the checks: pacing in the bands, returns scheduled, no
   repeats, colours visible, any piece that needs art.
3. **Approve**, **Deal again** (the whole month, or one piece), **Change theme** or **Hold**. Typed names are not allowed:
   every word comes from a vetted list, so the voice rules hold without a check.
4. Approving writes the Outbox lines (heading SHOP): the entry for `collections.js` and nothing else, since the pieces
   are positions in lists already in the code (nothing is added to the Catalogue by hand: its shop entries are made from
   `collections.js`). The owner pastes them in the same way as an approved province.
5. A month the owner never approves gets its season's fallback collection (section 13.5), fixed and approved once, so
   the shop is never empty and never shows anything the owner has not seen.

### 11.8 Tests

- The same inputs always deal the same collection; a stored collection reads the same after any list grows.
- Lists are append-only (a fixture of each list's length and contents, as for names and kits).
- No name or look is ever repeated; no shop name has a championship name's form; no grand prize has a band.
- Every piece returns within six months in its first year; no month is over its returns limit.
- Every deal lands in the pacing bands.
- Every word in every list passes the voice rules (`src/dialogue/voice.js`).

### 11.9 Decided

All four by the owner on 2026-11-09 (decision 23).

## 12. From the mockups (2026-11-09)

The shop mockups canvas ("Puttlandia Shop Mockups") holds both passes. The owner chose the second: an arcade prize
counter.

- **The Pro Shop is a place, not a list**, and a screen of its own (decision 31), reached from the town's Pro Shop: a lit
  counter with the month's grand prize turning on a pedestal (in the game, the real 3D ball) and when it is back, prizes
  on shelves with paper price tickets, and the penny shelf (the permanent shelf). No saving bar (decision 30).
- **Tickets are ink on paper.** Gold is kept for the one action on a screen ("Trade in"), as the design system says. A
  ticket you can afford has a solid edge and the price; one you cannot yet has a dashed edge and "N more"; "Yours" has a
  tick. Shape and words carry it as well as colour, for high contrast and colour blindness.
- **Every prize is one button with a full name for screen readers**: "Lagoon Lifeguard, ball look, 1,000 coins, you can
  trade in" (or "250 more", "yours", "back in the spring").
- **Redeeming is a moment**: the coins count down, the prize is wrapped with a tag in the player's name, and the
  shopkeeper says something. Until the player leaves the counter, "Undo" puts every coin back (decision 33).
- **No "try it on the tee"**: it promised a rule nothing implements. The turning prize on its pedestal is the preview.
- **States the mockups did not show**, each with its words in `strings.js`:
  - A player with no coins: the penny shelf is still drawn, priced, and "Earned on the green: play a hole and come back."
  - Nothing affordable: the same, with how many coins the nearest prize needs.
  - Owning the whole shelf (a launch player's stock can buy the whole Grand Opening set on day one): "You have cleared the
    shelf. The Ministry is impressed and slightly worried." and when the next collection arrives.
  - A guest's first trade-in: a plain note (Ministry voice, never cheeky) that prizes live in this passport, with the
    passport's own "Keep a copy" and "Sign in" actions.
  - The guard's notice when a newer save is found (section 6.1).
- **Every cosmetic screen has the same treatment** (owner, 2026-11-09): the Garage is a paint counter with the car on a
  turntable and paint tins on a shelf; the Stock Room is the back room's boxes under a swinging bulb; the wardrobe
  is the player's trophy shelf, in three shelves: Won, Earned and Redeemed.
- **The celebration slot is called Ace Parties** (owner, 2026-11-09).
- **Each item says how it was got** ("Won at the Flamingo Tribunal, gold finish"; "Redeemed at the Pro Shop, November
  2026"). Bought items come from `purchases`; earned and won items are worked out from their stamp or championship.
- **The 3D turntable** (the Pro Shop's grand prize, the Garage's car) is a small three.js scene inside a screen, on the
  pattern of `LiveCitizen.jsx`. It loads only when that screen opens, is disposed when it closes, is still under reduced
  motion, handles a lost WebGL context (iOS drops them) by falling back to the flat drawing, and does not run while the
  town's scene is drawing behind it. Ball patterns are drawn inside `src/game/engine.js` today; they move to a shared
  module so the turntable draws the same ball, which counts as an engine change (`npm run qa:engines`).

## 13. The shop's word lists, palettes and fallback collections (draft 2026-11-09, for the owner's review)

The engine's raw material (section 11). Every list is append-only once the shop opens: add at the end, never edit,
reorder or remove. Fit and tone as everywhere: ordinary things, nothing sacred, no weapons, nothing a child should not
read, no real people's customs. Until the shop opens these are a draft to cut, swap and add to freely.

### 13.1 Shop words, by kind

A shop name is "<theme word> <shop word>"; a grand prize is "The Grand <theme word> <ball word>". None of these is an
office-holder, so no shop name reads like a championship ball ("The Driftwood Envoy").

| Kind | Shop words |
| --- | --- |
| Ball look | Dazzler, Twister, Charmer, Showstopper, Sparkler, Wobbler, Glimmer, Sensation, Spectacular, Special, Deluxe, Souvenir, Keepsake, Bonanza, Novelty, Masterpiece, Darling, Sweetheart, Jewel, Marvel, Dreamboat, Gem, Bauble, Roller, Rumbler |
| Trail | Wake, Breeze, Streak, Ribbon, Swoosh, Sprinkle, Shimmer, Whisper, Doodle, Scribble, Squiggle, Flourish, Postscript, Afterglow, Footnote, Signature, Slipstream, Sparkle |
| Ace Party | Hullabaloo, Shindig, Hoedown, Kerfuffle, Jamboree, Fandango, Rumpus, Gala, Soiree, Hootenanny, Ballyhoo, Brouhaha, Commotion, Spectacle, Hubbub, Carnival, Knees-Up, Do |
| Paint | Gloss, Lacquer, Sheen, Glaze, Polish, Finish, Coat, Shade, Tint, Two-Tone, Wax, Shine |

Furnishings, accessories and seeds get their lists with Ministry Permits; builder pieces, decals and trims with stage 3.

### 13.2 Theme words for the shop

Kept apart from the kit's championship words, so a province's won ball and its shop pieces never share a word.

| Theme | Shop theme words |
| --- | --- |
| General | Classic, Original, Everyday, Weekend, Holiday, Sunday Best, Office Party, Lunch Break, Tea Time, Rainy Day, Lucky, Spare |
| Seaside | Sandcastle, Seashell, Rock Pool, Deckchair, Lighthouse, Ice Lolly, Sea Breeze, Bucket and Spade, Pier, Paddling, Crab, Kelp |
| Woodland | Mossy, Hollow Log, Campfire, Fern, Chipmunk, Mushroom, Birch, Bramble, Woodsmoke, Trail Map, Badger, Conker |
| Sweets | Bonbon, Lollipop, Candyfloss, Jelly Bean, Butterscotch, Sherbet, Gobstopper, Caramel, Peppermint, Liquorice, Cupcake, Meringue |
| Farm | Haybale, Scarecrow, Barn Dance, Butter Churn, Duck Pond, Apple Crate, Wellington, Piglet, Corn Row, Market Day, Milk Pail, Gate Latch |
| Frost | Snowglobe, Sledge, Bobble Hat, Snowflake, Fireside, Ice Rink, Woolly, Igloo, Penguin, Frost Fair, Hot Water Bottle, Candy Cane |
| Desert | Sun Hat, Cactus Flower, Sandstorm, Prospector, Saddle, Canteen, Coyote, Sunset, Postcard, Adobe, Lizard, Mesa |
| Night | Nightlight, Firefly, Slipper, Owl Hoot, Stargazer, Bedtime, Cocoa Mug, Moth, Constellation, Night Owl, Lullaby, Hush |
| City | Taxi, Crosswalk, Corner Shop, Rooftop, Subway, Billboard, Bus Stop, Skyline, Hot Dog Cart, Newsstand, Doorman, Elevator |
| Sky | Kite, Pinwheel, Paper Plane, Cloud Nine, Rainbow, Breezy, Weathercock, Bluebird, Parachute, Blimp, Puffy, Windsock |
| Sport | Pom Pom, Foam Finger, Mascot, Trophy Cabinet, Bench Warmer, Whistle, Lap of Honour, Team Photo, Sweatband, Kit Bag, Fan Club, Victory Lap |
| Volcano | Hot Sauce, Toasted, Marshmallow, Bonfire, Chilli, Steamy, Warm Hug, Kettle Whistle, Spicy, Toasty Toes, Sauna, Hot Pot |
| Garden | Daisy Chain, Gnome Hat, Sunflower, Ladybird, Wheelbarrow, Bird Bath, Rose Bush, Topiary, Butterfly, Potting Shed, Honeybee, Lawn Party |
| Space | Comet, Moon Boot, Stardust, Rocket Pop, Flying Saucer, Space Ice Cream, Astronaut, Nebula, Crater, Blast Off, Ring World, Starlight |
| Castle | Jester, Banner, Crown Jewel, Royal Wave, Knight Light, Tower Bell, Feast Day, Minstrel, Gatehouse, Unicorn, Herald, Throne Room |
| Fondant Hills | Sweets' words, plus Sugar Cube, Wafer, Icing Sugar |
| Windmill Canton | Clog, Tulip, Sail Cloth, Millstone, Flour Sack, Grain, Weather Vane, Cheese Wheel, Canal, Bicycle Bell, Breeze Block, Waterwheel |
| Pink-Beak Atoll | Flamingo, Lagoon, Coconut, Reef, Palm Frond, Snorkel, Seagrass, Sandbar, Tide Pool, Pink Lemonade, Beach Towel, Sun Lounger |
| Lunar Dairy | Moo, Moonbeam, Milkshake, Cheese Moon, Cowbell, Cream, Silver Pail, Full Moon, Starlit Barn, Butter, Moon Calf, Crescent |
| Harvest season | Pumpkin Spice, Leaf Pile, Hay Ride, Cider, Acorn Cap, Harvest Moon, Woolly Jumper, Toffee Apple, Crunchy Leaf, Corn Maze, Pie Crust, Wheelbarrow Ride |
| Frost season | Frost's words |
| Blossom season | Cherry Petal, Daffodil, Lamb, Raincoat, Puddle, Spring Clean, Picnic, Bunny Hop, Fresh Mown, Birdsong, Tadpole, Kite Day |
| Summer season | Ice Cream, Beach Ball, Sun Cream, Lemonade, Paddle Pool, Flip Flop, Garden Hose, Watermelon, Heatwave, Sandal, Ice Cube, Hammock |

About 270 theme words and 73 shop words: over 5,000 ball names alone before anything is added, so the no-repeats rule
never bites. New themes and words are added as provinces arrive.

### 13.3 Palettes (draft)

Four pairs per theme, each a ball's colour and its glow. Paints take a theme's first colours. A test checks every pair:
visible on every turf colour and sky, and never too alike any cosmetic, championship or other shop item (section 11.4).
Few greens are used, since a green ball can vanish on the turf; the test has the last word.

| Theme | Pairs (colour / glow) |
| --- | --- |
| General | `#F8FAFC`/`#64748B`, `#FDE68A`/`#B45309`, `#C7D2FE`/`#4338CA`, `#FECACA`/`#B91C1C` |
| Seaside | `#67E8F9`/`#0E7490`, `#FEF3C7`/`#D97706`, `#FDA4AF`/`#BE123C`, `#1E3A8A`/`#93C5FD` |
| Woodland | `#C2410C`/`#FED7AA`, `#92400E`/`#FCD34D`, `#DC2626`/`#FEF3C7`, `#78716C`/`#FAFAF9` |
| Sweets | `#E879F9`/`#86198F`, `#C4B5FD`/`#6D28D9`, `#FDE68A`/`#F472B6`, `#A7F3D0`/`#DB2777` |
| Farm | `#FBBF24`/`#92400E`, `#B91C1C`/`#FEF2F2`, `#FDE68A`/`#65A30D`, `#FEF3C7`/`#78350F` |
| Frost | `#E0F2FE`/`#0369A1`, `#F1F5F9`/`#DC2626`, `#312E81`/`#E0E7FF`, `#CCFBF1`/`#0F766E` |
| Desert | `#FB923C`/`#7C2D12`, `#FDE68A`/`#A16207`, `#BE123C`/`#FED7AA`, `#0D9488`/`#FDE68A` |
| Night | `#1E1B4B`/`#F0ABFC`, `#4C1D95`/`#C4B5FD`, `#0F172A`/`#38BDF8`, `#FEF9C3`/`#1E1B4B` |
| City | `#FACC15`/`#111827`, `#E11D48`/`#FDE68A`, `#22D3EE`/`#0F172A`, `#9CA3AF`/`#FBBF24` |
| Sky | `#60A5FA`/`#FFFFFF`, `#FCA5A5`/`#1D4ED8`, `#FDE047`/`#0284C7`, `#DDD6FE`/`#7C3AED` |
| Sport | `#EF4444`/`#FFFFFF`, `#2563EB`/`#FACC15`, `#7C3AED`/`#FFFFFF`, `#F97316`/`#1E293B` |
| Volcano | `#DC2626`/`#FBBF24`, `#9A3412`/`#FDE047`, `#FDE047`/`#B91C1C`, `#292524`/`#F97316` |
| Garden | `#F472B6`/`#166534`, `#FDE047`/`#7C2D12`, `#FB7185`/`#FEF9C3`, `#C084FC`/`#FACC15` |
| Space | `#312E81`/`#F0ABFC`, `#E2E8F0`/`#6366F1`, `#0F172A`/`#A5F3FC`, `#FDA4AF`/`#4C1D95` |
| Castle | `#7C3AED`/`#FDE047`, `#B91C1C`/`#FEF3C7`, `#1D4ED8`/`#E5E7EB`, `#FEF3C7`/`#7C3AED` |
| Windmill Canton | `#F97316`/`#FFFFFF`, `#FDE047`/`#1D4ED8`, `#DC2626`/`#1D4ED8`, `#BFDBFE`/`#F97316` |
| Pink-Beak Atoll | `#5EEAD4`/`#0E7490`, `#FB7185`/`#0F766E`, `#FEF3C7`/`#EC4899`, `#0891B2`/`#FBCFE8` |
| Lunar Dairy | `#A5B4FC`/`#1F1B4D`, `#FEF9C3`/`#475569`, `#1E1B4B`/`#FFF8E7`, `#F5F5F4`/`#FBBF24` |
| Harvest season | `#F59E0B`/`#7C2D12`, `#EA580C`/`#FDE68A`, `#B91C1C`/`#FBBF24`, `#A16207`/`#FDE68A` |
| Frost season | `#E0F2FE`/`#38BDF8`, `#DC2626`/`#7F1D1D`, `#1F2937`/`#F8FAFC`, `#FFFFFF`/`#EF4444` |
| Blossom season | `#FDA4AF`/`#9D174D`, `#FACC15`/`#16A34A`, `#7DD3FC`/`#1D4ED8`, `#FAFAF9`/`#F9A8D4` |
| Summer season | `#FDE68A`/`#0EA5E9`, `#EF4444`/`#991B1B`, `#FEF08A`/`#CA8A04`, `#06B6D4`/`#F0ABFC` |
| Grand Opening | `#FFC533`/`#CC2A5C`, `#F0527A`/`#FFE9A8`, `#7DD3FC`/`#FFFFFF`, `#E5DCFF`/`#1F1B4D` |
| Penny shelf | `#BDF0DC`/`#8AD9BB`, `#FFE9A8`/`#D99700`, `#CFE6FF`/`#4C7FD1`, `#FFD0DB`/`#F0527A`, `#E5DCFF`/`#8B7FD1`, `#F3EDDC`/`#CFC6AE` |
| Fondant Hills | Sweets' pairs |

Checked on 2026-11-10 with the measure in section 11.4: none is too alike any cosmetic in the game, any future province's
championship colours, or another pair here.

### 13.4 The penny shelf (the permanent shelf)

Its own form, "Pearl in <colour>", so it reads as the plain everyday stock. Never rotates.

| Piece | Price |
| --- | --- |
| Pearl in Mint, Pearl in Butter, Pearl in Sky, Pearl in Blush, Pearl in Lilac, Pearl in Sand (ball looks, the six tints) | 100 each |
| Chalk Line (a white trail), Dotted Line (an ink trail) | 150 each |
| Pinstripe (a decal), Whitewalls (a trim), from 23 November | 150 each |

Decals and trims (owner, 2026-11-14): the `decal` and `trim` rows gain a penny tier of 150 for these two; every other
decal and trim is the typical 1,000, one of each with each month's collection (`docs/design/m5-pastimes.md` 7.10).

### 13.5 The seasonal fallback collections (owner, 2026-11-09)

A month the owner never approves gets its season's collection (decision 23). Each is fixed and approved once, so it is
the same every time it is used; its pieces are simply "back". Drawn on the mockups canvas ("Seasonal fallback
collections").

| Season | Grand prize | Ball looks | Trail | Ace Party (stage 2) | Paints (stage 2) |
| --- | --- | --- | --- | --- | --- |
| Harvest (Sep to Nov) | The Grand Harvest Moon Showstopper | Pumpkin Spice Charmer, Toffee Apple Glimmer, Leaf Pile Wobbler | Crunchy Leaf Swoosh | Hay Ride Hoedown | Cider Gloss, Acorn Cap Lacquer |
| Frost (Dec to Feb) | The Grand Snowglobe Marvel | Bobble Hat Charmer, Penguin Dazzler, Candy Cane Twister | Snowflake Shimmer | Ice Rink Jamboree | Igloo Gloss, Fireside Lacquer |
| Blossom (Mar to May) | The Grand Cherry Petal Sensation | Daffodil Sparkler, Puddle Jewel, Lamb Darling | Birdsong Squiggle | Bunny Hop Shindig | Fresh Mown Gloss, Raincoat Sheen |
| Summer (Jun to Aug) | The Grand Ice Cream Spectacular | Beach Ball Wobbler, Lemonade Glimmer, Flip Flop Bauble | Garden Hose Sprinkle | Paddle Pool Hullabaloo | Sun Cream Gloss, Heatwave Lacquer |

The 16th's refresh in a fallback month was three general pieces: Rainy Day Gem, Tea Time Bauble and Lucky Sparkler.
Since 2026-11-25 they are House Favourites, always in stock, and every month has its own van (section 11.5).

### 13.6 The Grand Opening set (draft)

Dealt once for the opening, from a Puttington theme added for it: Ribbon Cutting, Bunting, Fountain, Bandstand, Town
Square, Postbox, Opening Day, Doorbell, Welcome Mat, Shop Window, Brass Band, Front Step.

| Piece | Name | Colour / glow |
| --- | --- | --- |
| Grand prize | The Grand Ribbon Cutting Showstopper | `#FFC533` / `#CC2A5C` |
| Ball look | Bunting Charmer | `#F0527A` / `#FFE9A8` |
| Ball look | Fountain Glimmer | `#7DD3FC` / `#FFFFFF` |
| Ball look | Bandstand Dazzler | `#E5DCFF` / `#1F1B4D` |
| Trail | Opening Day Ribbon | `#FFC533` |
| Ace Party (stage 2) | Brass Band Jamboree | |
| Paints (stage 2) | Postbox Gloss, Town Square Sheen | `#DC2626`, `#F3EDDC` |
| Decal (Finish, from 23 November) | Flames | |
| Trim (Finish, from 23 November) | Bonnet Duck | |

It lives in the Stock Room after its year like any other, so nobody who missed the opening misses the set.

## 14. Still to design

The Gazette's body copy for the opening (the mockup's draft stands until changed), and the first dealt month after
the Grand Opening, which the engine deals when the shop is built. Stage 3 needs its
proof on Polyfork's cars.

## 15. Stage 2: Cheers, Ace Parties and paint (owner, 2026-11-10)

Mockups: the shop mockups canvas, row "Stage 2: Ace Parties and paint" (the party engine, redeeming an Ace Party, the
wardrobe's two tabs, the first-ace choice) and the Garage paint counter in row 3. Decisions 37 to 41.

### 15.1 The two tiers

| | Cheers | Ace Parties |
| --- | --- | --- |
| Plays | Every hole, as the ball drops (the slot `celebration`, as today) | A hole in one, on top of the town's parade (a new slot, `ace_party`) |
| Pieces in the air | Up to 90 (raised from 40 by the owner, 2026-11-10, to keep today's) | Up to 160 |
| How long | About 1.5 seconds | About 4 seconds |
| How high | Below the flag | Up over the scene |
| Blocks | One shape, one motion | Two shapes, one motion, one extra |
| Free ones | Today's three celebrations, as Cheers | One of three Standard Issue parties, chosen after the first ace |
| Reduced motion | Nothing moves (as today) | Nothing moves; the parade's own rule holds |

The wardrobe gains a fourth tab: Balls, Trails, Cheers, Ace parties. The Pro Shop sells both from stage 2. A Cheer and
an Ace Party are kinds of their own (`celebration`, kept for Cheers so stored ids and the equip slot stay; and
`ace_party`), each with its price row.

### 15.2 The party engine

`src/game/party.js` (three.js injected, as every engine part), used by the hole (`src/game/hole/celebration.js`), the
prize counter's pedestal and the desk's preview. Pure description in `src/economy/party.js`: the blocks and their
ranges, and `partyOf(piece)` that turns a stored piece into what the engine draws.

- **Shapes**: paper, feather, ribbon, star, bubble. **Motions**: pop, drift, rise, shoot, twinkle. **Extras** (Ace
  Parties only): beam, ring, fountain. Each with a safe range for count, size, spread, speed and life, inside its
  tier's budget. Built once; a new block is a one-off piece of work, added at the end of its list.
- **A piece stores its blocks** (`party: { shapes, motion, extra }`) with its colours, written out in full like every
  piece, so adding a block never changes a party a player owns. The three free Cheers are written the same way, as
  close to today's look as the blocks allow (paper and pop; feather and drift; paper and pop with a beam), and keep
  their own lists of colours (`colors`, three to six; every other piece has its two). Inside the Cheer budget they
  throw 90 pieces, as before the engine, for about 1.6 seconds, below the flag (before: 2.4 to 3.4 seconds, up to
  about 5 metres). The Emerald Jubilee's beam keeps its height and length.
- **Dealt like a ball look**: the dealer picks blocks from a seed of their own (so no other draw moves), inside the
  tier's budget, with the theme's two colours. Colours are kept apart from every other piece of the same kind, as for
  ball looks, so two parties with the same blocks are always told apart by their colours; and every shop look is
  kept from the won ones, championships' included. A championship's own celebration has no party (the parade, the
  trophy and the rising ball), and no Ace Party plays on it, so nothing can pass for it (both checked in
  `tests/party-engine.test.js`).
- **Safety**: no flashing (nothing faster than three changes a second; a twinkle swells at most twice a second),
  nothing covering the ball or the cup's result, every party still under reduced motion, and a cap on pieces in the
  air on low-end devices (the graphics tier: 40 per cent of the budget; a fountain's droplets count). A launch range is
  scaled down so its fastest peaks under its tier's height, and anything that rises fades out before it. A Cheer's
  one extra can only be the beam.
- **In the hole**: the Cheer as the ball drops (none under reduced motion, as before the engine). The Ace Party on a
  hole in one, from the parade's first beat, for four seconds; shown still under reduced motion; never on a
  championship's celebration; kept out of the postcard's picture; stopped by "skip to the stamp". Only behind
  `STAGE_2_OPENS`, and only with one equipped (none before the first ace or when none is chosen).

### 15.3 The first ace

After the result sheet of a player's first hole in one, a sheet asks them to choose one of three Standard Issue Ace
Parties (Hullabaloo, Gala, Shindig: fixed pieces, approved with stage 2). "This one" makes it theirs and puts it on;
"Decide later, in the wardrobe" leaves the choice waiting on the Ace parties tab. Kept in the save as
`first_ace` (`{ id, at }`: the earliest choice wins in a merge, so one choice per player on every device; only one of
the three ids is ever kept). A player wearing another device's losing choice wears the winning one instead.
The two not chosen join the penny shelf from stage 2. A player with aces from before stage 2 gets the choice the
first time they open the wardrobe or the Pro Shop after it. The sheet puts itself in front of a player once per device
(`puttlandia_first_ace_offered_v1`); after that the wardrobe's Ace parties tab keeps the choice waiting.

### 15.4 Paint

Every car in the motor pool has a body-paint setting on Polyfork, read from each car's published settings on
2026-11-10: the hatchback, kei van, convertible and school bus `body`; the camper `paint` (its lower body; the cream
upper stays); the wedge `upper`; the rover `hull`. `src/lib/garage.js` gains the knob per car (`paintKnob`). The
`car_paint` slot (already in the save since phase 3) holds a paint's id; its colour is set on that knob for whichever
car is driven, on the map and in the Garage (the key art has no player's car). The Garage's Finish tab is the paint
counter of the second-pass mockup: the chosen car turning, tins on a shelf, "Tap a tin to try it" (a preview only,
nothing is bought until Trade in, at the Pro Shop's own price, undone as at the counter until the player leaves the Garage;
"Factory colours" takes a paint off). A paint is never too alike a car's own colourway, and is visible against every road and turf.

### 15.5 What changes in the save and the shop

- `equip` gains `ace_party` (default none) and the save gains `first_ace`, the first-ace choice. The save's `format` goes up, as
  the guard expects (phase 1).
- The recipe gains an Ace Party slot for months from 2027-01 (if stage 2 opens before then, December's Ace Party is
  its season's fallback, added to the dealt month's shelf by `stockOn`); months dealt before keep the recipe they were
  dealt with (`RECIPES`, each with the first month it applies to), so an approved month never changes.
- The fixed collections gain their Ace Party pieces (appended: stage 2 pieces are not owned yet) and every Cheer and
  Ace Party piece gains its `party` blocks before stage 2 opens.
- `STAGE_ON_SALE` becomes a date (`STAGE_2_OPENS`), so stage 2 opens by one switch like the shop did: on
  2026-11-23, with the shop (decision 43).


## 16. Lost balls and the motor pool (owner, 2026-11-22)

The review is in planning doc lost-balls-and-cars-review-2026-11-22. A full day's sweep of a new player's map is 89 (each open zone has 9 white balls and 1 golden worth 5, Puttington's square has one more golden, and each province opened adds 14). The kei van at 40 came in the first session, and balls did nothing after it. Sam chose both fixes:

- **Re-priced, never taken away.** The kei van went from 40 to 250 lost balls, and the rover from finishing Lunar Dairy's three holes at any score to 12 of its stars (`provinceStars`: up to 27 on its three holes across three tiers; its championship opens at 18). A player's numbers only go up, so a car stays issued unless its rule changes. Each change writes the old rule with the new price's first day in `PRICED_BEFORE` (`src/lib/garage.js`, append only). Anyone whose first day of play (`firstDayOf(save)`) is before that day is issued the car on the old rule. There is no new save field and no format change. The motor pool reads `motorPoolStats`, which is `garageStats` plus `provinceStars` and `firstDay`.
- **The rest of the motor pool, re-priced (owner, 2026-11-23).** A brand-new player could have most of the pool in a day or two, so: the camper 25 rounds to 75, the convertible aces on 3 different holes to 5, the wedge three stars on 10 holes to 20, the school bus 60 stars to 120 (after the second frontier gate rather than with it), and the golf cart from finishing every founding hole to making par or better on each (`{ parred: [...] }`, a new rule kind in `src/lib/unlocks.js`, counted by `parredHoles` in `src/lib/player-stats.js`). The old prices are rows in `PRICED_BEFORE` from 2026-11-24, so every beta player keeps them. A player on an old price is shown the nearer of the two (`carStatus`); `carPrice` says which, with its words, and each ticket names what it counts (`unitWords`: "rounds played", "holes aced").
- **The golf cart with six places a province (2026-11-25).** Par on every founding hole is now 24 holes, not 12 (`POIS_PER_PROVINCE` 6). A player who played before 2026-11-25 keeps the twelve: a `PRICED_BEFORE` row of par on three holes in each founding province. Each old row over a province's holes carries `holes: 3`, the count it was written for, so the beta's finishing prices (the golf cart's twelve, the rover's Lunar Dairy three) mean what they meant.
- **The rover with six places a province (owner, 2026-11-26).** Lunar Dairy now holds 54 stars (six places, three tiers, three stars a hole; its championship opens at 36), so 12 was a small share of it. The rover is now 24 of them, the share 12 was of 27. A player who played before 2026-11-27 (the day it shipped) keeps the twelve: a `PRICED_BEFORE` row of `provinceStars: ["lunar-dairy", 12]`. It carries no `holes`, since a rule over a province's stars does not count its holes, so the twelve may come from any of Lunar Dairy's six places.
- **The school bus off the second gate (owner, 2026-11-26).** Doubling the frontier gates to 60, 120 and 180 put the bus's 120 stars on the second gate. It is now 150, between the second and third. A player who played before 2026-11-27 (the day it shipped) keeps 120: a `PRICED_BEFORE` row of `stars: 120`.
- **The lost and found.** `BALL_PRIZES` (`src/economy/prizes.js`, append only, a milestone is never raised): Finders Keepers (a polka-dot decal) at 100, Ball Hawk Brass (a brass strip trim) at 500, and The Golden Find (a gold star decal) at 1,000. They are held as soon as the running total reaches each one (`playerView`'s `won`), are never sold (the shop's dealer keeps clear of their names and looks), and hang on the Garage's rails with a "Lost and found" tag. The motor pool's balls line names the next one, and the map tells the player when a ball reaches one.
- Still open, after the contest: the lost balls live outside the save, so two devices take the higher total rather than the sum, and each device can collect the same day's balls. The fix is moving them into the save's per-device blocks, which needs a new save format.
