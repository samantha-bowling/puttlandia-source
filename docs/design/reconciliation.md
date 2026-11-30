# Ministry Permits: the design reconciliation (milestones 3 to 7)

Written 2026-11-14 on `design-reconcile`, cut from `main` at `30dd3ea`, against the six merged design documents
(`m3a-ground.md`, `m3b-customs.md`, `m4-volume-one.md`, `m5-pastimes.md`, `m6-companions-conversations-desk.md`,
`m7-compendium.md`) and against what step 3.3 actually built on `rpg-m3`. Documents only.

**Approved by the owner, 2026-11-14**, with every resolution and all six answers in section 9 as recommended.

**How to use this file.** It is the tie-breaker. Where a design document disagrees with this file, this file wins, and
the build session corrects the design document as part of the step that builds it.
Section 8 lists the edits already made to the design documents on this branch: only changes that two sessions had
already agreed between them.

Contents: 1. Conflicts and their resolutions. 2. Work nobody owns. 3. Step 3.3 as built against the designs.
4. The shared registry. 5. The economy across all milestones. 6. Cohesion of looks and voice. 7. Build order.
8. Edits made on this branch. 9. Questions for the owner.

---

## 1. Conflicts and their resolutions

Each row is a place where two designs say different things, with its resolution (approved, owner 2026-11-14). Rows
marked **Q** were also asked in section 9.

| # | Conflict | Where | Resolution |
| --- | --- | --- | --- |
| C1 | **Who takes the side in the bake feud.** m3b decision 3 says ranking the two bakes in the Judging takes a side. m4 decision 6 says the chapter's verdict takes it, and the ranking is flavour only. | m3b 1.4, 2.4, 3.8a step 4, 8; m4 3.4, 12, 13 | **m4 wins** (decided later the same day, and it names the m3b text to replace). Applied on this branch (section 8). The ranking is stored in `c.feud` for the Census Book's margin and the bakers' lines only. |
| C2 | **How a custom starts.** m4 14 says each custom starts "from its place's business or landmark". m3b 1.1 (owner's decision) says from a sign at the place, then the custodian. | m4 14 | **m3b wins.** Applied on this branch. |
| C3 | **The slot that hands a layer the town's or district's errands has three names**: `town.overlay` and `district.overlay` (m5 1.6, m6 C2 and 6.1), `district.layer` beside `district.custom` (m5 1.10, 14), and `district.custom` for the custom's stage (m3b 6). | m3b, m5, m6 | **One slot per engine, all handed one `errands` object, as the map's `world.overlay` already is**: `world.overlay` (exists), `town.overlay`, `district.overlay`. The district stage is `errands.stage(spot)`, not a slot of its own, so `district.custom` and `district.layer` are dropped. A custom is then a layer piece in `district.overlay` that calls `stage`; a pastime is another. Fewer slots, one pattern on all three maps. |
| C4 | **The same `playPaper` kind defined twice.** `page` (m3a and m6), `stamp` (m3a and m7), `rustle` and `flick` (m5 and m7); m3b's `playScratch` for the tally pencil and m3a's `pencil` kind are the same sound. | m3a 1.2, m3b 6, m5 11, m6 6.1, m7 12 | One list (section 4.7). A kind is defined once by whichever milestone lands first and reused after. `playScratch` becomes `playPaper("pencil")`. |
| C5 | **The `pin` buzz**: m3b `[14, 40, 20]`, m5's first draft `8`. | m5 1.10, m6 C4 | Already resolved by m5 (it takes m3b's). m6 C4 updated on this branch to say so. |
| C6 | **Two visa stamps for one province on one day.** m3b brings down JUDGED, COUNTED or SUNG IN on the custom's first finish. m4 brings down the chapter's stamp (Judged, On Time, Sung Home) at the chapter's end, minutes later. And m3b's COUNTED is the same word as m7's COUNTED stamp, which every dealt chapter's folio gets. | m3b 1.3, 6; m4 2.3; m7 4.6, 9.1 | **One visa stamp per province: the chapter's (m4).** The custom's first finish earns its own object's mark instead, in its own dress: the rosette pinned on the province's Census Book strip, the gate of five tallies inked, the first bar of the song written in. COUNTED stays m7's word for a counted folio. (**Q1**) |
| C7 | **`accessory` is two different things.** m4 makes the finale's satchel `accessory:v1-satchel`, worn by the player's citizen. m6 makes `accessory` the Catalogue kind for a companion's bandanas and hats, sold at the Home & Garden counter. Neither kind exists today. | m4 2.3, 7; m6 1.10, 6.15 | **`accessory` is the companions' kind (m6)**, with its `neck` and `head` slots. The satchel is a `keepsake` (earned, never sold, already a kind), and the citizen wears it because of the `volume-one:filed` mark, as a drawing rule. |
| C8 | **Catalogue id format.** Built ids use hyphens (`permit-spirit-level`, `seed-leaves`, `shop-penny-1`), and `PURCHASE_KEY` refuses colons. m3a writes `part:spare`, m4 `keepsake:v1-sprinkle-jar` and `accessory:v1-satchel`. | m3a 3.4, 3.5; m4 2.3, 7 | **Hyphens for every Catalogue id**: `part-spare`, `keepsake-v1-sprinkle-jar`, `keepsake-v1-satchel`, `keepsake-v1-pencil`. Colons stay for Unlocks ids and day keys, which are not Catalogue ids. |
| C9 | **The `charges` key.** m3a stores a dispensation's use as `charges["<permit>\|<YYYY-MM-DD>"]`. The device counters' key rule is `/^[a-z0-9_:-]{1,100}$/` (`src/lib/save.js`), which refuses `\|`. | m3a 2.2, 2.6 | `charges["<permit>:<YYYY-MM-DD>"]`. Answers m3a's own check in its section 10. |
| C10 | **Asks and goals: one thing designed twice.** m5 adds a quest step kind `{ goal: { fact, subject, match } }`. m7 adds `src/rpg/asks.js`, a list of ask kinds `{ kind, subject, fact, check, possible }` "shared with milestone 5's favours". Neither names the other. | m5 1.10; m7 0a R9, 4.4, 15 | **The asks are the kinds; the goal is the step.** A quest step is `{ goal: { ask: "<kind>", ...params } }`; `src/rpg/asks.js` holds each kind's fact, check and `possible`. Favours, dealt chapters and errands all name an ask kind. Whichever track builds first makes both. |
| C11 | **The tee is getting crowded.** Built: the carried strip (before the first putt) and the watch and range chips (while playing). Designed to join it: the dispensation key and its greyed tickets (m3a), the rival's match strip (m6 3.5), the champion's card (m7 16), and the companion by the tee (m6, in 3D). The pillar allows two quiet labels and one button. | m3a 2.2, m6 3.5, 9, m7 6.4, 16 | **One rule for `hole.tee`**: before the first putt, the carried strip and at most one match line (a rival's or a champion's target, never both; on a champion's hole the champion's card wins and a rival duel there still counts by the card). While playing, at most two chips and the one key. Dispensations ride in the carried strip, as m3a 8 says. The companion is drawn in the scene, never in the strip. (**Q2**, approved) |
| C12 | **"Show judge" is two pastimes' job and gesture.** The Judging (m3b) makes the player the show judge pinning rosettes. The car show (m5 1.1) lists its job as "Show judge" and its gesture as "the rosette pinned to the card", but there the player is the entrant being judged. | m3b 0; m5 1.1, 7 | **The car show is the entrant's**: its job is "Exhibitor", its gesture the entry number slipped under the wiper, and its moment the judges' cards turned over. The judges pin the rosette; the player does not. The shared `Rosette` stays shared. |
| C13 | **The Inspector's weekly visit and Fold's interludes.** m6 2.5 allows at most one Ministry moment a week. m4 gives Fold an interlude after each founding chapter, and a fast player can finish two chapters in a week. | m4 6; m6 2.5 | A Fold interlude **is** that week's Ministry moment: while one is open or was played this week, the conversation engine offers no Inspector topic. |
| C14 | **Who counts volumes.** m6 6.9 adds `progressOf().volumes` "from story marks". m7 R4 says a volume is finished when its finale's own `finish.mark` is in the Ledger, through `volumesDone` from `VOLUMES`, which m7 builds later. | m6 1.5, 6.9; m7 0a R7, 5 | m6 counts Volume One's finale mark (`volume-one:filed`) only, as a one-line reader. m7 replaces the reader with `volumesDone` when `VOLUMES` lands. Same answer for everyone in between. |
| C15 | **"Any one of" in the Unlocks table.** m6 needs `or: { volumes: 1, freedoms: 1, champions: 1 }` read as "any one of these". The built `isOpen` reads only `or.champions`. | m6 1.5; `rpg-m3` `src/rpg/unlocks.js` | `isOpen` reads every key of `or` as "any one of", and the test table gains a row. Built with m6's row, asked of milestone 3's integrator. |
| C16 | **A string prefix already taken.** m3a's `papers*` (travel papers at the gate) collides with main's `papersNewer`, `papersGuest`, `papersSynced` and others (the passport's sync words). | m3a 4.6 | Use `gatePapers*`. Every other prefix is free (section 4.10). |
| C17 | **Desktop first** (owner, 2026-11-15). The canvas's "On desktop" rule docked every layer sheet as a 420 px panel on the right; on a computer's wide window that is a phone screen beside the town, and the owner asked for the layer to be designed for the computer as well. | The canvas's "On desktop" note; m3b 1, m4 `FinDesk*`, m5 `FishDesk`, m6 5 | **On a computer (1024 by 600 and up) the layer is desktop first; a phone keeps its sheets.** A note, a decision or one thing up close is a **landscape card** (`DeskCard`): the thing itself on the left, who, what and the choice on the right. A collection (a board, a rack, a register, a book, a counter with a queue) is one **wide board** (`DeskBoard`): its items side by side, its header with tabs, a count and the close key. The town or scene stays visible round the edges, dimmed. **Consistent, not the same** (owner): the shared pieces fix the skeleton only (where things sit, the scrim, the close key, the tabs, where focus goes); every pastime and screen keeps its own material, type and gesture on a computer as on a phone (the cork, the rack's wire, the census clipboard, Gill's counter), so a card has no surface unless the screen gives it one. Shared from `src/design/desk.jsx` (4.9). First built for favours (m5 5.9); each milestone moves its own screens. **The game's own screens** (everyone's, not the layer's) take a wide layout only where it helps: the Gazette yes (a newspaper is a spread, and it suffers most from the column), the Post Office maybe (letters in a row on a board; nice to have), Settings no (a form reads best as a column: cap its width and centre it). Their own branch, after launch readiness, with desktop mockups first; not part of the Ministry work. |

**C17 for milestone 2's screens (owner, 2026-11-16; canvas "Ministry Permits: milestone 2 on a computer").** DeskCard's
right column floated on the scrim with its keys sunk to the foot; milestone 2's screens take two shapes with one rhythm
instead (16 inside a panel, 24 between an object and its keys, 56 between columns, keys that follow their content):
**one object up close, then its keys** (`DeskStage`: a chapter's closing page, the invitation, a stamp landing, While
You Were Out, the pay slip) and **an object and a choice** (`DeskPanel`: the Courier's manifest, a bed, the postcard,
the garden tour). The Docket is one wide board with three tabs on a computer (the Docket, Favours, Letters; the list
beside what is open, no Back key); a phone keeps its sheet. The Census Book opens as a spread. At the Post Office the
day's round is one line that opens its manifest as a card. On the map a round is docked at the bottom right (the bottom left until the golf pass of 2026-11-16 moved the
map's own card there), beside the map's own card, which keeps its key white while the round is out, so the round's key is the one gold key. Arrange
keeps its side tray, at C17's width. The cottage's own HUD hides while one of its cards is open on a computer. Two of the game's own screens follow on this branch at the owner's ask (2026-11-16): the town directory is a painted signboard (the eight places four across, with the square's dot and arrow), and Settings is two columns on a computer (the account, feedback, the Ministry and the small print left; the choices right), so it shows whole without scrolling; this replaces C17's "Settings no".

**C17 for the golf game's own screens (owner, 2026-11-16; canvas "Puttlandia golf: on a computer", approved).** Three
shapes, one rhythm. A page (Passport, Account, Ways to play, the Post Office's page, Today's board, citizen-built holes,
the shut Pro Shop) keeps its header and lays its content across a 1120 column (`DeskScreen`). A town place is its own
thing on the left (the scorecard, the ticket, the car, the ball worn, the blueprint, the record, the pigeonholes) and
its counter as a `DeskPanel` on the right (`Business`, `object`); the Gazette is a broadsheet on a board, three columns.
Pause is the hole card (what each obstacle does) beside the keys; a round's result is its card beside the news and the
way on. The map's own card floats bottom left, and a layer's docked round moves to the bottom right. The Post Office's
keys say what they do (`ExplainedKey`): a tooltip on hover and on a Tab to the key on a computer, a line under the label
on a phone (option A). "Write to the Ministry" is now "Send feedback" (option 1); the letter keeps the Ministry's
voice. Left as they were: the main menu, the HUD while putting, the hole builder and the sign-in screens. The open Pro
Shop counter followed the same day (counter A: the month's grand prize kept in view on the left, the shelves five
across on the right, a prize's trade in a paper panel beside it). **The passport became one booklet** (owner, option 1):
golf owns it (`src/components/game/passport/Booklet.jsx`: the navy cover, the data page, wear, the machine line, ribbon
tabs to its spreads of identity and stamps, aces and crowns, and the wardrobe); Ministry Permits no longer draws a
booklet of its own but fills `passport.data` (its title and residence), `passport.seal` (the grade seal) and
`passport.spreads` (its endorsement slip, visa page, papers and Census Book behind a tab of its own).

---

## 2. Work nobody owns

Each was promised to "milestone 3" or "another milestone" by one document and designed by none.

| # | What | Who assumes it | Proposed owner |
| --- | --- | --- | --- |
| O1 | **A companion coming along**: the car's seat, at the citizen's heels in town, and the switch on the page. Step 2.7 left it "with the car and the town in milestone 3"; m3a 3.5 does not design it; m5 H3 builds passenger rides on "milestone 3's companion seat (step 3.5)"; m6's "Sits by the tee" needs "the companion along". | `docs/rpg-milestones.md` 2.7, m5 1.6 H3, m6 1.10 | **Step 3.5 (the car)**, its last sub-step (owner, 2026-11-14): the seat on the map engine (drawing only, `errands.seat(body)`, which takes a person for m5's rides), the heels in town, the switch. `companion.along` already exists as a fact. (**Q3**, approved) |
| O2 | **Pulling over** (the camper's trait). m3a 8 says it "needs a home, 3.5 or milestone 5". m5 does not take it. | m3a 3.5, 8 | Milestone 5, beside passenger rides (the same map engine work), with the trait showing only its nickname until then (m3a's own rule). |
| O3 | **The physical notice board for feuds.** m3a 3.7 draws the parish notice board as a card only and says "milestone 5's favours may want a real one". m5 sends feud favours to it but places no prop. | m3a 3.7; m5 1.10 | It stays a card. m5's favours note points to the card through the Docket. Nobody adds a prop. |
| O4 | **The Lines tab** on the owner's desk (m6 question 5, left for a peer review). | m6 8, m7 15 | Still open; no design depends on it before milestone 7, which can use the `Galley` without it. |

---

## 3. Step 3.3 as built against the designs

Step 3.3 was built on `rpg-m3` while the designs were written. What the designs assume, against what exists:

| Designs say | As built | Note for the next steps |
| --- | --- | --- |
| `hole.tee` slot (m3a 1.3) | Built: `<Slot name="hole.tee" engineRef strokes moving hole mode lang />` in `play.jsx` while playing, not covered, not paused | Step 3.4 adds the dispensation key to it under the C11 rule |
| `hole.overlay` for survey labels (m3a 1.3) | **Not built**: no world-anchored labels yet | Step 3.4 builds `hole.overlay` (the Gimme's tape, Preferred Lie's circle, the appeal stamp) and the survey labels can join it then |
| `hole.card` (m3a 1.3) | Not built | Step 3.4, as planned |
| An aim guide | Built on main's side: `src/lib/hole-aids.js` (`setAimGuide`, `hasAimGuide`, `aimGuide`) and `engine.worldCopy()` | Not in any design: add it to the shared registry (4.2) so m6's companion and m7's champion card never draw a second guide |
| The round object (`round = { state, takeBack, canPlace, placeAt, holeOut, waive, onEvent }`) | Not built; `HoleTee` reads `engineRef.current.worldCopy()` | Step 3.4 makes the round object; `worldCopy` becomes `round.copy()` there or stays on the engine API (recorded in the fixtures either way) |
| `permit` kind and prices (m3a 1.4) | Built: kind `permit` (sold, stage 3, layer ministry); prices typical 300, grand 500, floor 300 | m3a's dispensation prices (300 to 500) sit inside the row; nothing to change |
| The wallet (m3a 8: "the dispensations ride in the same wallet") | Built: 1 to 3 sleeves (`wallet:1..3` from Unlocks), drawer swap | Dispensations take a sleeve (owner, 2026-11-14, question 4) |
| The permits record | Built: `save.ministry.permits` `{ given, issued, carried, carriedAt, shown }` with sanitize and merge | Add to the record registry (4.3) |

---

## 4. The shared registry

One table per kind of shared thing, with one owner each, so each is built once. "Owner" is the step or milestone that
builds it first; later ones add to the end.

### 4.1 Slots (main's side, empty with the flag off)

| Slot | Exists or new | First built by | Also filled by |
| --- | --- | --- | --- |
| `app.overlay`, `home.screen`, `home.tour`, `town.home`, `town.docket`, `records.clerk`, `post.letters`, `passport.data`, `passport.seal`, `passport.spreads` (replacing `passport.front`, 2026-11-16), `passport.postcards`, `settings.ministry`, `speech.mark`, `world.overlay`, `world.card`, `world.moment` | Exist | Milestones 1 and 2 | Most later milestones |
| `hole.tee` | Built on `rpg-m3` | 3.3 | 3.4 (dispensation key), m6 (rival line), m7 (champion's card): the C11 rule |
| `hole.overlay`, `hole.card` | New | 3.4 | 3.3's survey labels later |
| `world.gate`, `world.province` | New | 3.6 | m7 (dealt provinces' crests) |
| `garage.tab` | New | 3.5 | m5 (the Finish tab for decals and trims) |
| `town.bubbleKeys` | New | 3.7 (Give) | m6 (Chat) |
| `town.overlay`, `district.overlay` (one `errands` object each, C3) | New | Whichever of 3.8, m5 and m6 lands first | All three |
| `district.spot.<district>.<spot>` | New | 3.8 | m5 (fishing boards), m7 (dealt scenes at spots) |
| `business.scene.world.legation` | New | m4 | m7 (welcomes) |
| `gazette.notices` | New (owner, 2026-11-15) | m5, m6 | The Gazette's notices, in the player's own copy only: a layer offers data through `setGazetteNotices` (`src/lib/gazette-notices.js`), the paper places and styles it after the Town Pages, never the lead; at most one line a day and the ballot in its window. m5's gnome line and m6's ballot (its `kind: "ballot"`) both go through it, in place of a `gazette.ballot` slot |
| `clubhouse.board` | New | m7 (honours) | m6 (the challenge ladder below the honours, m6 C11) |
| `surveyor.story`, `surveyor.pack` | New (desk) | m6 | m7 (`volumeReport`) |
| `business.scene.town.<id>`, `business.scene.<district>.<id>` | Exist | Milestone 2 | Every chapter |

### 4.2 Engine hooks (main's side)

| Hook | Shape | Owner | Grown by |
| --- | --- | --- | --- |
| Aim guide | `setAimGuide(source, fn)`, `engine.worldCopy()` | 3.3 (built) | Nobody else should draw on the aim |
| The round object | `state, takeBack, canPlace, placeAt, holeOut({ given }), waive, onEvent`; the engine's `placeBall` | 3.4 | m6 `spectator(spec)` (drawing only) |
| Map errands | `errands` on `world.*` (exists) | Milestone 2 | 3.5 `setTune`, O1's `seat(body)` |
| Town errands | `talk(personKey)`, `endTalk()`, `walkTo`, `sitAt`, `frame(spot, mode)`, `photo`, `capture`, `screenOf`, `boundsOf`, `whereIs` | First of 3.8, m5, m6 | The others |
| District errands | The same, plus `stage(spot)` returning `{ frame, place, move, remove, release }` | 3.8 | m5, m6, m7 |
| Camera modes | `walk`, `choose` (exist), `talk` (m6), `bank` and `photo` (m5), the custom shot (3.8) sharing `talk`'s lens constants | m6 or 3.8 | |
| Placed things | `setPlaced(source, list)` in `src/lib/placed.js`, on the same placing routine as `stage` | m5 | m6 (the ladder's board prop), m7 (a resolution's found thing), the car show (2026-11-24: `stands`, a person standing there in person; `clears`, village pieces marked `aside` standing down) |
| Spot signs | `setSpotSigns(source, list)` in `src/lib/spot-signs.js`, `walkToSpot`, `reached` | 3.8 (districts) | m5 (the town's side, if 3.8 builds only districts) |
| Activity cues at a spot | `setActivities` with `{ place: "<district>:<spot>" }` | 3.8 | m4 (district scenes), m5, m7 |
| `LiveModel` | `src/components/game/LiveModel.jsx`, `LiveCar` rebuilt on it | 3.7 | The Pro Shop turntable |
| `pickPlaces`, `pickPeople` | `src/lib/places.js` | m5 | m6 (rivals), m7 (casts) |
| `holdsNow`, `canHold` | `src/lib/conditions.js` | m5 | m7 (weather beats), 3.8c (tonight's cows) |
| `tierClaims` | `src/economy/tiers.js`, Deliveries moved onto it unchanged | m5 or 3.8 | Customs' fee and top-up are a two-tier case |
| `papersOf(save)` | Main's side reader | 3.6 | m7 (`chapterMarks()`) |
| Dealt chapters | `src/lib/chapters/` (main's side, pure) | m7 | |

### 4.3 Record fields (`save.ministry`, each with its sanitize and merge rule and a test)

| Field | Owner | Shape (short) | Join |
| --- | --- | --- | --- |
| `permits` | 3.3 (built) | `{ given, issued, carried, carriedAt, shown }` | Union; earlier day and lower serial; later `carried` |
| `keys` | 3.5 | Car ids issued by a second key | Union |
| `flavour` | 3.6 | The flavour permit switch | Latest |
| `customs` | 3.8 | `{ <province>: { seen, day, n, extra } }` | Union, larger, later |
| `fishing`, `gnomes`, `views`, `favours`, `rides`, `show` | m5 | m5 1.10's sizes, about 20 KB a year | m5's sections |
| `ballots` | m6 | `{ "<YYYY-MM>": { option, at } }` | Latest per month, known options only |
| `companions.list[].worn` | m6 | `{ neck, head }` | Latest per companion |
| Device block `charges` | 3.4 | `charges["<permit>:<day>"]` (C9) | Summed across devices |

Milestones 4 and 7 add no field (marks and derived state only).

### 4.4 Facts

| Kind | Owner | Note |
| --- | --- | --- |
| `favour.done`, `ride.given`, `show.judged` | m5 | Appended |
| `rival.agreed`, `rival.played` | m6 | Appended |
| `dialogue.chatted` | m6, only if `town.talked` cannot carry `chat` | Appended if needed |
| New fields on existing kinds | 3.4 (`round.finished`: `card`, `waived`, `appeal`; `result: "Appeal"`), m6 (`companion.cared.when`, `dialogue.chose.manner`, `town.talked.chat`) | Each field must be in `FACT_FIELDS` or the Ledger drops it: check before relying on it |

Milestones 3, 4 and 7 add no kind. Two tracks appending at once is a merge conflict, never a design conflict: the
second rebases and appends after the first.

### 4.5 Claim sources (`src/economy/sources.js`, appended)

| Source | Owner |
| --- | --- |
| `custom_fondant`, `custom_canton`, `custom_dairy` (30), and their `_fine` top-ups (20) | 3.8 |
| `QUEST_REWARDS`: fondant 400, canton 400, dairy 400, finale 500 | m4 |
| `promotion:<n>` (a promotion's postal order) | m4 |
| `fish_1..3`, `view`, `view_new_1..3`, `gnome_1..6`, `ride_1..2`, `favour_a..c`, `chain`, `show*`, `fishlog`, `fishlog_new`, `gnomereg` | m5 |
| The `chapter-*` rule (300 a dealt chapter) | m7 |

Milestone 6 pays no coins (rivals and companions are relationships).

### 4.6 Catalogue kinds and the Unlocks table

| Kind | Owner | Sold |
| --- | --- | --- |
| `permit` | 3.3 (built) | Yes |
| `part` (one kind, `part-spare`, "Spare Parts, Assorted") | 3.4/3.5 (m3a question 3) | No: earned |
| `carstat` (prices only, purchases `carstat-<stat>-<level>`) | 3.5 | Yes |
| `accessory` (companions, C7) | m6 | Yes, at the penny end; a few earned only |
| `decal`, `trim` (exist on main, stage 3) | m5 7.10 | Yes |
| `keepsake` (exists): the four Volume One keepsakes and the satchel | m4 | No |
| `cosmetic` for a rival's decal | m6 3.3 | No: this is a `decal` row with an unlock, not a new kind |

Unlocks rows to append (`src/rpg/unlocks.js`): `charges:2`, `charges:3`, the dispensations' grades (3.4); `car:<id>`
(3.5); `companions:fantasy` with any-of `or` (m6, C15); `accessory:1:*`, `accessory:2:*`, `pose:*` (m6). Rides open
with a knack's step, not a row (m5 question 4).

### 4.7 Sounds (`src/lib/sound.js`, new methods at the end, silent with sound off)

**`playPaper(kind)`**, one list, each kind defined once:

| Kind | First defined by | Used by |
| --- | --- | --- |
| `stamp`, `tear`, `page`, `ratchet`, `scissors`, `bow`, `pencil` | 3.4 | 3.8b (the tally, C4), m6, m7 |
| `rustle`, `flick` | m5 | m7 |
| `crimp`, `seal`, `unroll` | m6 | |
| `knot`, `brush`, `bookClose` | m7 | |

**Methods of their own**: `playPin`, `playTing`, `playCreak`, the `hum` voice (3.8); `playReel`, `playPlip`,
`playGloop`, `playShutter`, `playSnap`, `playFrank`, `playClicker`, `playFlag`, `playDrumTick` (m5); `playBell`,
`playSlide`, `playCompanion(kind)` (m6). m7's "wooden slide" is `playSlide`; its bell is `playBell`.

### 4.8 Buzzes (`BUZZ` in `src/lib/haptics.js`, appended)

3.4: `tear`, `stamp`, `ratchet`, `snip`, `bow`. 3.8: `fork`, `pin`, `tally`, `gate`, `step`, `cow`. m5: `nibble`,
`pull`, `shutter`, `frank`, `click`, `flag`, `rosette`. m6: `reply`, `crimp`, `seal`, `bell`, `slide`, `tag`. m7 names
its buzzes by feel ("one light tick"): its build uses `tick` (exists), `tally` and `stamp` rather than adding more.

### 4.9 Shared UI objects (the layer's side unless marked)

| Object | Owner | Also used by |
| --- | --- | --- |
| `InkStamp`, `VisaPage`, `SceneCard`, the pay slip | Milestone 2 | Everyone |
| `PermitPaper`, the wallet, `PermitIcon` | 3.3 (built) | 3.4 |
| `Card.jsx` (the scorecard strip) | 3.4 | m6 (the match card), m7 (the champion's card) |
| `Crest.jsx` | 3.6 | m4 (the Census folios), m6 (the certificate's emboss), m7 (dealt crests) |
| `GiftTag.jsx` | 3.7 | m5 (favours), m6 (accessory slots) |
| `Rosette.jsx` | 3.8a | m5 (car show, adds Best in Show), m6 (the AOV card) |
| `Certificate.jsx`, the pendant seal | m6 | |
| `PaperWrapper`, `HonoursBoard`, `BoundVolume` | m7 | m4's finale closes with `BoundVolume` if m7 has landed; otherwise m4 closes with the Census Book alone |
| `Galley` (desk side) | m7 | m6's Volume tab |
| `src/rpg/asks.js` (C10) | First of m5 and m7 | Both, and errands |
| `src/design/desk.jsx` (C17): `useWideScreen`, `DeskCard`, `DeskBoard`, `DeskCloseKey`; `DeskStage`, `DeskPanel`, `DeskPanelHead` (2026-11-16); `ExplainedKey`, `DeskScreen` (the golf pass, 2026-11-16) | The design system (built with m5; the last three with milestone 2's desk layout) | Every layer screen on a computer |

### 4.10 String prefixes

Free and owned: `perm*` (3.3, built), `disp*`, `appeal*`, `bench*`, `carTrait*`, `prov*`, `gatePapers*` (C16),
`gift*`, `regard*`, `side*` (3.4 to 3.7); `judg*`, `turn*`, `song*` (3.8); `vo1*`, `promo*`, `appt*`, `pere*`,
`census*` additions (m4); `fish*`, `view*`, `gnome*`, `fav*`, `ride*`, `show*` (m5); `comp*`, `conv*`, `rival*`,
`ballot*`, `desk*` sub-blocks (m6); `chd*`, `ch<n>*` (m7). `comp*`, `desk*` and `census*` already have keys: new ones
are added in the owning milestone's block, never by renaming.

---

## 5. The economy across all milestones

`docs/economy.md` decision 10 aims a day of quests and pastimes "near a golf day (about 450 to 650 coins, plus
parts)". Each design checked its own rows against that band. Summed across designs, a player who does everything in a
day:

| Source | Coins |
| --- | --- |
| Deliveries, First class (built) | 250 |
| Customs, all three beautifully (3.8) | 150 |
| Fishing, postcards, gnomes (m5) | 125 |
| Passenger rides (m5) | 160 |
| A favour (m5) | 50 |
| **Total** | **735**, before errands and one-off finds |

m5's balance row ("a day of every pastime", under a daily golfer's upper band of about 830) still passes, but the
band decision 10 named was exceeded by about 85 once the customs are counted, which m5's table leaves out. **Decided
(owner, 2026-11-14): the band widens to 450 to 750**, and the numbers stay. `docs/economy.md` decision 10 says so, and
the balance check's row for "a day of every pastime" includes the customs.

---

## 6. Cohesion of looks and voice

The designs hold the brief's bar well: every pastime, custom and step has its own job, object, material, type and
gesture, and no design borrows Deliveries' kit. The places where two still drift close, and the line that keeps them
apart:

| Pair | Risk | The line between them |
| --- | --- | --- |
| The Judging (3.8a) and the car show (m5) | Same job, same gesture | C12: the car show is the exhibitor's |
| The favours corkboard (m5), the parish notice board (3.7), the challenge ladder and honours board (m6, m7), the desk's production corkboard (m6, owner only) | Four pinned-paper boards | Favours: plain cork, each note on its writer's own paper. Parish notices: a glass-fronted, green-painted case with "Parish Notices" lettered on its header, petitions behind glass. Clubhouse: varnished wood and gilt, honours above and ladder below. The desk's is never seen by players |
| The Census Book (milestone 2, m4), Form G-1 for gnomes (m5), the conversation notebook (m6), the civic roll (3.6) | Four "census" papers | The Census Book is the bound, gilt ledger and the only permanent record. Form G-1 is a printed return on a clipboard, finished each day. The notebook is a pocket notebook in pencil. The civic roll is a single unrolled sheet. Each look sheet names the others it must not resemble |
| Courier Prime | Used by Deliveries, permits, postcards' frank, Form G-1, the ride meter | It is the Ministry's typewriter: right for forms. Each object's distinctness comes from its material and gesture, which all differ. No new object should use Courier Prime as its main face unless it is a Ministry form |
| Stamps | JUDGED, COUNTED, SUNG IN, the chapter stamps, APPEAL UPHELD, COUNTED folios, commendation | C6: one visa stamp per province; customs mark their own objects |
| Rosettes | Judging, car show, the AOV card, a companion's "small rosette" accessory | Shared object, different contexts; fine. The accessory is drawn as a tiny ribbon cockade so it never reads as a prize |

**Voice.** All six designs keep the house rules: wry, warm, never mocking, no emoji, never anti-immigrant ("Visitor
Centre", provinces "join", the Ministry welcomes; m4's Enumerator "welcomes while counting"). One watch item: m5's
gnome census, m4's "Enumerator of the Realm" and m7's welcomes all make the player a counter of people. Every line
already frames counting as welcoming and keeping company; the build's read-through should keep it that way, and no
line should make counting a check on who belongs.

**The 3D moments.** m3a 1.2a (one live model at a time, the scene paused behind it, calm mode drawn once) is the rule
every later milestone's plinth moment follows: m4's satchel, m6's certificate portraits and m7's shelf use it, never
a second live scene.

---

## 7. Build order

The designs already agree on a dependency order. Two changes make it shorter and safer:

1. **One record PR to `main` first.** Every new record field (4.3) with its sanitize and merge rule and tests, in one
   small change, published dark at least four weeks before release (rpg-milestones R4). m5 and m6 each proposed this
   for their own fields; doing it once for all of them means no milestone waits on another to start writing.
2. **One hooks PR to `main` next**, built by whichever track starts first: the `town.overlay` and `district.overlay`
   errands objects (C3), `setPlaced`, spot signs, the camera's `talk` mode with its shared lens, `playPaper` with the
   full list of kinds in 4.7, and the buzzes in 4.8. m5 already owns this as its step 0; it should include m3b's and
   m6's pieces of the same hooks rather than each adding theirs later.

After those, the order the designs give holds: milestone 3 (3.4 next on `rpg-m3`), with milestone 6's 6.1 to 6.6 and
6.11 to 6.13 free to land dark meanwhile; milestone 5 after 3.5 (O1, the seat) and 3.8 (the stage); milestone 4 after
3.6 to 3.8; milestone 7 after 4.

---

## 8. Edits made on this branch

Only changes two sessions had already agreed in their own documents:

- `m3b-customs.md` 1.4, 2.4, 3.8a step 4 and 8 decision 3: the feud's side is taken at the chapter's verdict, not by
  the ranking (as m4 13 proposed). (C1)
- `m4-volume-one.md` 13: the m3b change marked as applied; 14: a custom starts from its sign and custodian. (C2)
- `m4-volume-one.md` 1.1: m7's second form of `by` noted (as m7 17 proposed).
- `m5-pastimes.md` 2.10 and 3.3: a generated province's fish and view are dealt into its pack (as m7 17 proposed).
- `m6-companions-conversations-desk.md` 7: row A10 for the chapter's work in progress (as m7 17 proposed); C4: the
  `pin` buzz resolved.
- Each of the six documents: a line under its title pointing here.

After the owner's answers (2026-11-14):

- `m3a-ground.md`: 2.2 (dispensations take wallet sleeves; the tee rule), 3 (a companion coming along as 3.5's last
  sub-step).
- `m3b-customs.md` 1.3 and 6: no custom visa stamps; each custom's first finish marks its own object.
- `m4-volume-one.md` 2.3: the satchel is a keepsake; Catalogue ids with hyphens.
- `m5-pastimes.md` decision 7: decals and trims split out as their own main-side branch; 1.1: the car show is the
  exhibitor's.
- `m6-companions-conversations-desk.md` 3.5: the rival's line obeys the tee rule.
- `docs/rpg-milestones.md` 3.5: a companion coming along. `docs/economy.md` decision 10: the band is 450 to 750.

---

## 9. Questions for the owner: answered (2026-11-14)

The owner took every recommendation. Kept as asked, with the answer.

1. **One visa stamp per province** (C6): the chapter's stamp only, with each custom's first finish marking its own
   object instead of a second stamp? **Answered: yes.**
2. **The tee rule** (C11): before the first putt, the carried strip and at most one match line; while playing, two
   chips and one key? **Answered: yes.**
3. **A companion coming along** (O1): add the car's seat, the heels in town and the switch to step 3.5? Passenger
   rides (m5) and "Sits by the tee" (m6) both need it, and step 2.7 promised it with the car. **Answered: yes, as 3.5's last
   sub-step.**
4. **Do dispensations take a wallet sleeve?** The wallet holds one to three permits (built). If dispensations share
   the sleeves, a player carries three things in all and chooses between surveying and dispensing; if they ride
   free, the wallet is only for survey permits. **Answered: they share the sleeves.**
5. **The day's pay** (section 5): a full Ministry day now comes to about 735, over decision 10's 450 to 650. Keep the
   numbers and widen the band to 450 to 750, or trim the customs to 20 and 30 (a full day of everything about 675)?
   **Answered: widen the band to 450 to 750.**
6. **Decals and trims on sale 2026-11-23** (m5 decision 7): they are main's kinds already (stage 3, not the layer),
   but m5 builds them inside milestone 5, which cannot be built by the 23rd. Split them out as their own main-side
   branch now, so they can ship with the shop? **Answered: yes.**
