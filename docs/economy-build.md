# The Economy: build plan for stage 1

How stage 1 of `docs/economy.md` gets built. Written 2026-11-09; revised 2026-11-10 after an independent review of the
design and this plan. Nothing here starts before launch on 16 November.

## 1. The shape of the build

- **Built dark, opened by one switch.** Every phase lands on `main` as it is done, but nothing a player can see or earn
  changes until `SHOP_OPENS`. Then the shop, the daily bonus, the flat 25 for built holes and the tester pack, and the
  Gazette's news arrive together in the last phase. Coins earned before the switch stay exactly as now.
  (One exception, owner, 2026-11-10: built holes and the tester pack pay the flat 25 from the first day, not from the
  switch. `docs/economy.md`, decisions 15 and 21.)
- **But the save goes out early.** A copy of the game older than the economy deletes fields it does not know and can push
  that back to the account (design section 6.1). So the guard goes out first, on its own, and the new save fields are
  *published*, not just merged, at least four weeks before the shop opens, so every open tab has reloaded long before
  anything can be bought.
- **Every phase is its own branch**, cut from the latest `main`. Each gets an adversarial review by a separate agent that
  has not seen the work, plus the full `npm test`, lint and build, and the owner's yes before it merges. Done means all
  three pass.
- **One tool at a time.** While a phase is being written, the owner stays out of Base44.
- **No server code, no new entity, no entity rule change** in any phase.

## 2. The phases

| # | Phase | What lands | Visible to players | Rough size |
| --- | --- | --- | --- | --- |
| 0 | Set-up | The design docs merged to `main` as docs only | No | Under an hour |
| 1 | The guard | The save's `format` number, checked on load and before every write; the newer-save notice | Only if a newer save is found | 1 to 2 hours |
| 2 | Foundation | `src/economy/`: config, currencies, kinds, prices, the Catalogue over `ALL_COSMETICS`, sources with `coinsForResult` moved in (taking the mode) | No | 1 to 2 hours |
| 3 | Wallet and save | The fields of design section 6.2 with their rules, the balance, overspend and ceilings, the five-year save test, `docs/player-data.md`. **Published** at least four weeks before the shop opens | No | 3 to 4 hours |
| 4 | The shop engine | Word lists, palettes, the dealer with `reserved`, `collections.js` with the Grand Opening and the four fallbacks, `shop.js`, the colour-distance and no-repeat tests | No | 3 to 4 hours |
| 5 | The balance check | `tests/economy-balance.test.js`, golf-only and (as a placeholder) RPG players | No | About an hour |
| 6 | The screens | The prize counter as its own screen, redeeming and undo, the Stock Room, the trophy shelf, SVG swatches, the result sheet line, the passport balance, the turning ball, the empty and full states | Only behind `SHOP_OPENS` | 6 to 8 hours |
| 7 | The owner's desk | The Shop area: months dealt and frozen ahead, checks, approve, deal again, the Outbox's SHOP lines, the release check | Owner only | About 3 hours |
| 8 | Opening | `SHOP_OPENS` set, the words switched, the Gazette's line, the documents brought into line | Yes | 1 to 2 hours, plus the owner's Publish |

The sizes are estimates for working sessions, not a promise. The full test run adds about 35 minutes to each phase.
Phases 1 and 3 have dates that matter: phase 1 as soon after launch as the owner likes, and phase 3 published four
weeks or more before `SHOP_OPENS`.

## 3. Each phase in detail

### Phase 0: set-up

The owner says yes to merging `docs/economy.md` and this plan to `main`, docs only. Each later phase is a branch of its
own, off `main` as it is then.

### Phase 1: the guard

**Files**: `src/lib/save.js` (`format` in `emptySave`, `sanitizeSave` and `mergeSaves`, larger value wins);
`src/lib/player-store.js` (no write when the stored save's `format` is newer than this build's); `src/lib/player-session.js`
(no push, and no merge-and-write, when the account's save is newer); one notice, in `strings.js`, Ministry voice.

**Tests**: a newer save is never overwritten, on the device or the account; today's `sanitizeSave` kept as a fixture,
fed a save with fields it does not know, shows exactly what an older build would drop; a save at this build's format
behaves exactly as today.

**Review focus**: that no path writes a newer save: load, every round, sign-in merge, the transfer link, the passport
file, delete my data.

### Phase 2: foundation

**Files**: `src/economy/config.js` (`ECONOMY_CONFIG`, importing nothing), `currencies.js`, `kinds.js`, `prices.js`,
`catalogue.js`, `sources.js`, `index.js`; `src/lib/game-data/economy.js` re-exports what moved, so nothing else changes
yet. The unused `rarityWeights` and `curation*` settings go.

**Tests**: every mode's coins for every result are the same as before (a table test across modes, results and event
multipliers; `custom` and `testpack` kept that pay until `SHOP_OPENS` as first built, and pay a flat 25 on any day
since 2026-11-10); the Catalogue finds every
cosmetic `ALL_COSMETICS` has, by the same id; ids are append-only (a fixture).

### Phase 3: the wallet and the save

**Files**: `src/economy/wallet.js`; `src/lib/save.js`; `docs/player-data.md`.

**Fields** (design section 6.2): `purchases`, `refunds`, `claimed`, `days`, `devices[d].spent`, `gained`, `used`, the
Finish slots in `equip`, and the stage 2 and RPG fields reserved (the RPG's per-day charges are `charges`). Each with its
`sanitizeSave` limit, its `mergeSaves` rule and tests, in the same change. The save's `format` goes up by one.

**Rules to prove with tests**:
- Merging is order-free and counts nothing twice: any two or three saves give the same result in any order, and a save
  merged with itself is unchanged.
- A purchase made on two devices offline is one purchase; on a clash the lower price and earlier time are kept.
- Day slots: a claim on any device on any day pays once, whatever the clocks say.
- Overspend: when the balance would be below zero, the newest purchases count as free, the same on every device.
- Ceilings on golf coins and claims, floors on prices, applied in the wallet only.
- `purchases` are checked by shape, never against the Catalogue; the limit is above ten years of every collection.
- A five-year save, RPG sources included, stays well under 256 KB, and the transfer link still fits.

**Review focus**: the merge. This is the phase that can lose a player's things, so the review attacks it with hand-made
saves, a tampered save, three devices with clocks apart, and a save from before phase 1 meeting one from after.

**Then**: published by the owner, at least four weeks before the shop opens.

### Phase 4: the shop engine

**Files**: `src/economy/dealer.js`, `words.js`, `palettes.js`, `collections.js`, `shop.js`; the Puttington theme for the
Grand Opening.

**Content**: design section 13 as the owner has left it.

**Tests**: the same inputs (with `reserved`) deal the same collection; stored collections read the same after any list
grows; lists append-only (fixtures); no name or look repeated, by the colour-distance measure of design section 11.4; no
look too alike any cosmetic or any future championship colour; the exact championship-name form never matched; every
colour visible on every turf; every piece returns within six months in its first year, no month over its limit; every
word passes the voice rules; `stockOn(day)` the same on every device; a fallback that went up stays up to its month's end.

### Phase 5: the balance check

**Files**: `tests/economy-balance.test.js`. Simulated players over 90 days (golf only; ten minutes and an hour a day; a
launch player arriving with a stock of coins), against the bands in design section 1. RPG players are added with the
RPG; until then the test records the golf-only surplus (decision 34) so it can be watched.

### Phase 6: the screens

All behind `SHOP_OPENS`. Until it, players see exactly today's Pro Shop.

| Screen | Files | From the mockups |
| --- | --- | --- |
| The prize counter, a screen of its own | A new route (with its entry in the routes test and the town's checks), reached from the Pro Shop in town; `shop/` parts | Second pass: the prize counter |
| Redeeming, undo, "It's yours" | `shop/Redeem.jsx` | Second pass: redeeming, it's yours |
| The Stock Room | `shop/StockRoom.jsx` | Second pass: the Stock Room |
| The trophy shelf | `src/components/game/passport/Wardrobe.jsx` | Second pass: the wardrobe |
| Swatches that show the pattern | A shared SVG swatch, replacing the flat ones in the wardrobe and the Pro Shop | |
| The daily bonus line | `src/components/game/play/ResultSheet.jsx` | Result sheet: the daily bonus |
| The balance | `src/routes/passport.jsx` (spendable coins; the lifetime total stays in `playerStats`) | |
| The turning ball | `LiveBall.jsx` on the pattern of `LiveCitizen.jsx`; ball patterns moved out of `src/game/engine.js` into a shared module (an engine change: `npm run qa:engines`) | Second pass: the prize counter |

**Rules**: every word in `src/lib/strings.js`, in English and Puttlandian Decree ("Crown tokens"); tokens and named type
styles; gold only on "Trade in"; every prize one button with a full spoken name; affordability shown by shape and words
as well as colour; the empty, nothing-affordable, owns-everything and guest states (design section 12);
`tests/fixtures/design-exceptions.json` may only go down; checked at 390x844, 320x568 and 1280x800, with high contrast
and reduced motion. The turning ball loads only on its screen, is disposed on close, falls back to the flat drawing on a
lost WebGL context, and does not run alongside the town's scene. The Garage's Finish tab waits for stage 2; its data is
in place from phase 3.

**Review focus**: that a price on screen is the price paid; undo; that nothing changes before `SHOP_OPENS`; the turning
ball on a phone.

### Phase 7: the owner's desk

**Files**: a Shop area in `src/components/game/desk/areas.jsx` and its panel; `src/lib/desk.js` for the Outbox's SHOP
heading; one desk-only device key, registered in `device-stores.js`, for deals waiting on approval.

**What it does** (design section 11.7): each month about six weeks ahead, dealt with `reserved` and frozen when first
shown; Approve, Deal again (the month or one piece), Change theme, Hold; approving writes the `collections.js` entry to
the Outbox. Plus the release check: a test that fails when next month has no approved collection seven days before it
starts.

**Nothing new in the database**: the approved collection in the code is the record, so no change to `DeskMark`.

**Review focus**: admin only, as the rest of the desk; nothing from a player's row is trusted.

### Phase 8: opening

**Done 2026-11-10** with phase 7 (branch `economy-desk`): `SHOP_OPENS = "2026-11-23"`; the Gazette's opening front page
for the first week (`src/lib/shop-news.js`, `GazetteShop.jsx`); `quipProShop1` reworded so it is true before and after
("Nothing here is bought with money"); `townProShopCoins` and the "under construction" line stay for the days before the
opening and are simply not shown after it; the desk's release check is a checklist step instead of a dated test
(decision 36).

- `SHOP_OPENS` set to the day the owner chooses; the Grand Opening set fills the rest of that month.
- The words switch: `townProShopSub` becomes the shop's own line; `townProShopCoins` and `quipProShop1` go; the eyebrow
  names what is on the shelf; in both languages.
- The Gazette's opening, a dated Chronicle line: "Hammer found. Pro Shop opens."
- The daily bonus switches on. (The flat 25 for built holes and the tester pack was to switch on here too; since
  2026-11-10 it holds from the first day.)
- `AGENTS.md` gains its row (coins, prices, the wallet and the shop) and loses "cosmetics are never bought";
  `docs/rpg-design.md`, `docs/technical-design.md` and `docs/owners-desk.md` brought into line (design section 10).
- The owner pulls in Base44, publishes, and checks the shop live with a second, ordinary account.

## 4. Risks and how each is met

| Risk | Met by |
| --- | --- |
| An older copy of the game wipes new fields | The guard first (phase 1); the fields published four weeks early (phase 3); the frozen-sanitize test |
| A merge loses or doubles a player's things | Day slots instead of closing months; order-free tests across three devices; phase 3's review |
| Coins change before the shop opens | Phase 2's table test; `SHOP_OPENS` gating every visible change |
| A shop piece looks like a won ball | The colour-distance test against every cosmetic and future championship colour; the exact name-form test |
| A deal changes after the owner saw it | `reserved` as an input; deals frozen when first shown |
| The turning ball is slow or crashes on a phone | Loaded only on its screen, disposed on close, flat fallback on a lost context, never alongside the town's scene |
| Someone edits their own coins | Accepted (design section 8): coins only ever buy that player's own looks |

## 5. Decided (2026-11-10)

Built dark and opened by one switch; nothing new in the database for the desk; the Garage's Finish tab waits for stage
2; started after launch, once the first days of play have shown nothing that needs fixing first.

## 6. Stage 2: Cheers, Ace Parties and paint (planned 2026-11-10)

Design: `docs/economy.md`, section 15, decisions 37 to 41. Mockups: the shop mockups canvas, row "Stage 2". Built
dark like stage 1 and opened by one switch, `STAGE_2_OPENS`. The same rules: a branch per phase off the latest `main`,
an independent review, the full `npm test`, lint and build, and the owner's yes before each merges. Every word in
`src/lib/strings.js` (English and Decree), tokens and named sizes, checked at 390x844, 320x568 and 1280x800 with high
contrast and reduced motion. Phases that change what an engine draws also pass `tests/engines.test.js` and
`npm run qa:engines`, and record a new baseline when they mean to change a picture.

| # | Phase | What lands | Visible to players | Rough size |
| --- | --- | --- | --- | --- |
| 9 | Save and switch | `equip.ace_party`, `first_ace` and its merge rule, the save's `format` up by one; `STAGE_2_OPENS`; `RECIPES` by month so dealt months keep their recipe; the `ace_party` kind and price row | No | 2 to 3 hours |
| 10 | The party engine | `src/economy/party.js` (blocks, ranges, `partyOf`), `src/game/party.js` (drawing, three.js injected); the hole's Cheers drawn by it, today's three re-expressed as blocks and looking as before | No change a player should notice | 4 to 6 hours |
| 11 | Ace Parties in the hole | The equipped Ace Party on a hole in one, on top of the parade; reduced motion and low-end caps; the three Standard Issue parties | Only behind `STAGE_2_OPENS` | 3 to 4 hours |
| 12 | Dealing and the desk | The dealer deals Cheers and Ace Parties as blocks; the fixed collections gain their `party` blocks and Ace Party pieces (appended); the desk's checks and a live preview of each party | Owner only | 3 to 4 hours |
| 13 | The screens | The wardrobe's four tabs; the first-ace choice; the prize counter's party pedestal; swatches for parties and paints; the Garage's Finish tab, the paint counter with the car turning; paint on the driven car on the map, in the Garage and in the key art | Only behind `STAGE_2_OPENS` | 6 to 8 hours |
| 14 | Opening stage 2 | `STAGE_2_OPENS` set; the words switched; the Gazette's line; `AGENTS.md` and the docs in line | Yes | 1 to 2 hours |

### Phase 9: save and switch

**Files**: `src/lib/save.js` (`DEFAULT_EQUIP` gains `ace_party: ""`, which `withEquip` and `playerView` read as "none";
`first_ace` `{ id, at }`, the earliest kept), `src/economy/config.js` (`STAGE_2_OPENS = null`, `stageOn(day)`),
`src/economy/shop.js` (`stage` from `stageOn`), `src/economy/dealer.js` (`RECIPES = [{ from: month, recipe }]`),
`src/economy/kinds.js` and `prices.js` (`ace_party`: typical 1,000, grand 5,000, floor 100), `docs/player-data.md`.

**Tests**: an older save meets a newer one (the guard freezes the older build, as in phase 1); the first-ace choice is
one per player in any order of devices; a month dealt before `STAGE_2_OPENS` checks out against its own recipe after it;
nothing a player sees changes while `STAGE_2_OPENS` is null.

### Phase 10: the party engine

**Files**: `src/economy/party.js`, `src/game/party.js`, `src/game/hole/celebration.js`; the free Cheers in
`src/lib/game-data/cosmetics.js` gain their `party` blocks.

**Tests**: every block's ranges inside its tier's budget; `partyOf` the same for the same piece on every device; a
piece's party never changes when a block is added; the engine harness (`tests/engines.test.js`) shows the party's
meshes disposed with the hole; no party flashes faster than three changes a second.

**Review focus**: frame time on a phone with 160 pieces in the air; disposal; reduced motion.

**Built** (bundle B, with phase 11): `src/game/party.js` draws a party with one instanced mesh per shape and a mesh for
its extra, and disposes all of it with the hole. Tests in `tests/party-engine.test.js`. The free Cheers keep their
colours, blocks and 90 pieces, and now fit the rest of the Cheer budget (economy.md, section 15.2): shorter, below
the flag.

### Phase 11: Ace Parties in the hole

**Files**: `src/game/hole/celebration.js` with `src/game/ace-parade.js` (the party starts with the parade's first beat
and never covers the champion's moment or the postcard's picture), `src/components/game/GameViewport.jsx` (the equipped
Ace Party, or none), `src/economy/collections.js` (the three Standard Issue parties, fixed).

**Tests**: no Ace Party before the first ace or when none is chosen; the parade's timing unchanged; the postcard
picture still taken at its moment.

**Built** (bundle B): the equipped Ace Party reaches the hole through `src/routes/play.jsx` and `GameViewport.jsx`
(`equipped_ace_party`, read only once `stageOn` says 2); `ace-parade.js` needed no change. The Standard Issue parties
were fixed in bundle A.

### Phase 12: dealing and the desk

**Files**: `src/economy/dealer.js` (party blocks dealt from the month's seed inside the budget; not too alike another
party or a championship's celebration), `src/economy/collections.js` (blocks on every fixed Cheer and Ace Party; Ace
Party pieces appended to each fixed set), `src/economy/desk-shop.js` (the checks cover `party`), the desk's Shop panel
(a preview of each party, a small three.js scene like the turning ball, loaded only when asked for).

**Tests**: a stored party reads the same after any block list grows; the desk's checks refuse a party outside its
budget or with a block that does not exist; the Outbox writes `party` quoted like every other field.

### Phase 13: the screens

**Files**: `src/components/game/passport/Wardrobe.jsx` and `src/routes/passport.jsx` (four tabs), a first-ace sheet
after the result (`src/components/game/play/`), `src/routes/shop.jsx` and `shop/` (the party pedestal, party and
paint swatches), the Garage's Finish tab and `LiveCar.jsx` (on the pattern of `LiveBall.jsx`; as built, the Garage
became a screen of its own, `src/routes/garage.jsx`, see Built below), `src/lib/garage.js` (`paintKnob` per car), and
the map's car painted with the equipped paint.

**Tests**: the paint reaches each car's own knob; a car without a paint knob is never offered paint; the first-ace sheet
shows once per player; the screens' states (none owned, one owned, all owned) and the design-system rules.

**Review focus**: the price on screen is the price paid; the first-ace choice cannot be had twice; the turning car on a
phone.

**Built** (bundle C): the wardrobe shows four sections from stage 2 (`wardrobeSections`; Cheers, and Ace parties with
the first ace's party, the redeemed ones, the choice while it waits, and Take it off); the first-ace sheet
(`src/components/game/play/FirstAcePick.jsx`, `src/lib/first-ace.js`) over the result of the first hole in one, and the
first time the wardrobe or the Pro Shop is opened with the choice still to make, offered once per device; the Pro
Shop's pages say what a Cheer, an Ace Party or a paint is and show a party playing on the pedestal (`LiveParty.jsx`);
party bursts and paint tins as swatches; the Garage's Finish tab (`GaragePaint.jsx`, `LiveCar.jsx`) with factory
colours, the paints held and today's paints on sale, Trade in at the Pro Shop's price, and Undo; the paint on the driven car on the map (`paintedCar`). Then the Garage revamp (owner, 2026-11-10; the mockups
"Garage revamp"): the Garage is a screen of its own (`src/routes/garage.jsx`) on the prize counter's pattern
(`CounterPage` in `shop/parts.jsx`, shared with the Pro Shop), the motor pool a shelf of cars with tickets, and Finish
the paint counter there; a paint's Undo lasts until the player leaves the Garage, whichever tab, puts back the paint
that was on before, and says every coin is back only when it is. The key art has no player's car, so it has no paint to
show (the plan above was wrong on that). Tests in `tests/economy-screens.test.js`.

### Phase 14: opening stage 2

**Done 2026-11-12** (branch `economy-s2-open`, decision 43): `STAGE_2_OPENS = "2026-11-23"`, the day the shop opens;
the Gazette's opening front page (`gazetteShopSub`) names what is on the shelves, Cheers, Ace Parties and paint
included; `AGENTS.md` and `docs/economy.md` in line. The owner still publishes and checks with a second, ordinary
account on the day.

`STAGE_2_OPENS` set to the day the owner chooses; the wardrobe's "Ace parties" tab and the Garage's Finish tab appear
for everyone; the Gazette's line; `AGENTS.md` and `docs/economy.md` in line; the owner publishes and checks with a
second, ordinary account (a first ace on that account to see the choice).
