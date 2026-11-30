# Ministry Permits: review and milestones

How the RPG layer gets built, in milestones. Written 2026-11-10 against `main` at `07445f4`, after reviewing what has
landed since the design closed (the design system, the UX passes, the economy's build plan, terms and privacy). The
design is `docs/rpg-design.md`, with `docs/compendium.md`, `docs/companions.md` and `docs/volumes/`.

**The owner's terms** (2026-11-10): the RPG's release is independent of the game's launch, and the work is done
completely and comprehensively, without rushing. So a milestone ends at a bar, not a date: everything in it designed,
built, tested, written and played through before the next one starts. Sizes are working-session estimates to plan by,
never deadlines.

## 1. What changed on main, and what it means for the RPG

| # | On main now | What the RPG design must do | Where |
| --- | --- | --- | --- |
| R1 | **The passport screen is the account's home.** Sign-in sits at the top, then stats, then add-to-home-screen, sign-out and delete (UX pass 6) | **Decided (owner, 2026-11-10):** game content up front, account settings behind it, and split out so they are not mixed in with the game. The passport is the game's: with the layer on, the booklet (identity, grade seal, stamps, the one next step) is its front; golf's stats and stamps stay on it either way. The account (sign-in and out, bringing progress into an account, add to home screen, delete my data, closing a sign-in) moves to **its own Account screen**, reached from a key on the passport and from Settings. The account split is a change to `main` for everyone, layer or not: a job for the UX work on `main` | rpg-design 5.4 |
| R2 | **The activity cue is a pink dot, and the 3D arrow points at one place at a time** | Every "gold cue" in the RPG design reads "the pink dot". The RPG never takes the arrow for itself; it may offer the Docket's chosen step as the arrow's place when nothing else waits | rpg-design 4.1 |
| R3 | **The economy is designed and planned, not built**; its phases start after launch (`docs/economy-build.md`) | The RPG's rewards need the Catalogue and the wallet fields (economy phases 2 and 3). Milestones 1 and 2 do not; milestone 3 waits for them | Section 3 |
| R4 | **The save gets a format guard first** (economy phase 1): an older copy of the game deletes fields it does not know, so new fields are published at least four weeks before anything writes them | The RPG's save fields (the Ledger, the garden, companions) follow the same rule: they are added behind the guard and **published dark** at least four weeks before the layer can be switched on. Until then the Ledger is tested as a module, not written to the save | Milestone 1 |
| R5 | **The design system** (`src/design/`, `docs/design-system.md`, `tests/design-system.test.js`): tokens through classes, a 12px text floor, nothing to press under 44px, `ui.jsx` for sheets, dialogs, switches and stamps; the exceptions list may only shrink | Every RPG screen is built from it. The mockups' stamp words (9 to 11px) and fine print (11px) break the floor: a stamp's words are drawn as art with a spoken name (SVG with `aria-label`), and fine print is `text-fine` (12px) | Milestones 2 to 5 |
| R6 | **The owner's desk is one list of work areas** | The RPG's desk work (Pacing, the story, the Ballot box, prompt packs) arrives as new areas in that list, each with its "Ask for help" | Milestone 6 |
| R7 | **Terms and privacy are written and agreed** | **Done (owner, 2026-11-10):** the privacy text says pacing is read only as totals for groups of at least five signed-in players, never one person's record, and never from a guest (PR #15 to `main`) | rpg-design 21.2 |
| R8 | **Shaped holes and the hole book** (pads, tilt, mechanisms, holes made ahead) | Survey permits draw on the overlay layer and dispensations go through `scoreCard`: both are checked on shaped holes, not only rectangles | Milestone 3 |
| R9 | **Two-factor authentication is dropped** | The desk's admin check stays `user?.role === "admin"`; nothing in the RPG relied on 2FA | None |
| R10 | **The Pro Shop is under construction until the shop opens** | Coins the RPG pays before then wait, as golf's do | None |

## 2. How every milestone works

- **Its own branch, cut from the latest `main`**, merged only with the owner's yes. Built dark: behind
  `isMinistryOn()`, with the layer off the game is exactly as it is.
- **Reviewed by a separate agent** that has not seen the work, then the full `npm test`, lint and build.
- **Tests by stage** (owner's decision, 2026-11-10): while a step is built, the layer's own tests and the boundary
  test; at the end of each step, `npm run test:fast` with lint and build; the full `npm test`, with the hole-making
  tests, once per milestone, before it merges to `main`.
- **Played through** at 390x844, 320x568 and 1280x800 before it is called done, with the owner seeing it in the
  Base44 preview (`?ministry=preview` on a development server; `?ministry=<key>` on a published build, with the
  build's `VITE_MINISTRY_PREVIEW_KEY`).
- **Words in `strings.js`**, voice rules and the design system's tests passing; no new font size or corner.
- **Docs move with the code**: `docs/rpg-design.md` gets an "As built" line per section, `AGENTS.md` its rows.

## 3. The milestones

| # | Milestone | The bar at its end | Depends on | Rough size |
| --- | --- | --- | --- | --- |
| 1 | **Foundations** | The plumbing every later piece reads, all dark and tested | Nothing | 4 to 6 days |
| 2 | **The first playable slice** | A tester can accept the invitation, play the prologue and the Atoll's chapter, make a garden, adopt a companion, run deliveries, and feel progress, end to end | 1 | 12 to 16 days |
| 3 | **Volume One's ground** | Everything Volume One needs: the other three founding chapters' systems, permits, the car, rivals and gifts, rewards paid through the economy | 2, economy phases 2 and 3 | 14 to 18 days (23 to 28 as scoped, 2026-11-13) |
| 4 | **Volume One, complete** | The prologue, four chapters and the finale, written, read through and played; promotion letters; the first release candidate | 3 | 8 to 10 days |
| 5 | **The town's pastimes** | Fishing, postcards, gnomes, favours and chains, passenger rides, the car show, `pickPlaces`, Hazard's Waters (with the world session) | 2 | 10 to 14 days |
| 6 | **Companions, conversations and the desk** | The full companion pool under the contract, the conversation system, the owner's desk areas (Pacing, story, Ballot box, prompt packs) | 3 | 14 to 18 days |
| 7 | **The Compendium engine** | Dealt monthly chapters, the volume engine, champions as epilogues, the compendium checks | 4 | 6 to 8 days |
| 8 | **Volume Two** | The Great Duck Race and the Long Table, written for its spring | 7 | Outside this count |

**The first public release is the whole layer at once** (owner, 2026-11-10): when milestones 1 to 7 are all done, the
full experience is released together, never piece by piece, so there is one save change and no migration between
partial releases. Until then the flag stays off for everyone. Each milestone still lands on `main` dark when it is done
(so the branch never drifts far from the game), and the RPG's save fields are published dark at least four weeks
before the one release (R4). Volume Two follows the release at its spring.

### Milestone 1: Foundations

Goal: the shared pieces and the RPG's own core, with nothing a player can see.

- `src/lib/flags.js`: one flag service (the build flag and the preview), the ads flag moved into it, the Ministry flag
  beside it (rpg-design 3.3, technical design 7.2).
- `src/lib/facts.js`: the facts vocabulary as an append-only list of kinds, `reportFact`, and `settleRound` reporting
  `round.finished` (rpg-design 9.1). Nothing reads facts yet, so reporting changes nothing.
- `src/rpg/ledger.js`: the compact Ledger (rpg-design 15.1): kinds and subjects as numbers into append-only lists, days
  since launch, folding after 30 days into monthly summaries per device, firsts, a format version; the two-year budget
  test and the merge tests. Pure: it is not written to the save in this milestone (R4).
- `src/rpg/tracks.js`: Grade, Friendship, Bond and the Knacks worked out from the Ledger, with their thresholds as data
  (rpg-design 5). Standing, which reads world progress, joins in milestone 3.
- `src/rpg/index.js` and the folder's README: what lives in `src/rpg/`, behind `isMinistryOn()`.
- `tests/rpg-boundary.test.js`: nothing outside `src/rpg/` (and its screens) imports it.
- Done when: all of the above with tests, the full suite, lint and build green, reviewed, and the design doc's
  "As built" lines written.

### Milestone 2: The first playable slice

Goal: the smallest whole version of the layer that is already fun, behind the preview flag.

- The invitation (after the third hole on a second day, or from the clerk), switching off, the save fields published
  dark first (R4).
- The quest engine core: storylets as `speak` offers, the Docket, the Post Office's letters (rpg-design 9, 4.1).
- The prologue and Pink-Beak Atoll's chapter, written and read through.
- The cottage and garden: spots, two beds, the vegetable patch, the "planted 23 days ago" tags (12.3).
- A first companion from the Common class, its care and bond (12.2, the Companion Contract).
- Deliveries, the first pastime.
- Progress made felt: the hearts, the stamp moment, the "while you were out" slip, the passport booklet's front (R1),
  the Census Book's province page (5.4).
- Done when: a tester plays day 1 to day 7 of the pacing plan (rpg-design 21.1) without help, every screen checked at
  the three sizes, reviewed, and the owner has played it.

### Milestone 2 in detail (scoped 2026-11-10)

Built on `rpg-m2`, cut from `main` after milestone 1 merged (PR #17). Steps in order; each lands as its own commit
with its tests.

**Two decisions that shape it:**

- **Where the layer's state lives until the save guard.** The economy's format guard (economy phase 1) is not on
  `main` yet, and an older copy of the game deletes save fields it does not know. So in milestone 2 the layer keeps
  everything (the Ledger, the opt-in, the garden, the companion) in **its own browser store**, `puttlandia_ministry_v1`,
  registered in `src/lib/device-stores.js`, cleared on sign-out and by "Delete my data", carried nowhere. It is only
  ever written with the flag on, so no player has it. Before the one release it moves into the save behind the guard,
  published dark four weeks ahead (R4); until then a tester's progress stays on their device.
- **How screens show the layer without importing it.** Shared screens never import `src/rpg/`. Instead they offer
  named **slots** (`src/lib/slots.js`: `<Slot name="town.docket" />`, `slotItems(name)`), empty unless something fills
  them. One door, `src/lib/ministry-door.js`, is the only file outside `src/rpg/` allowed to load the layer: in the
  browser, with the flag on, it imports `src/rpg/mount.js` dynamically, and that fills the slots and starts listening
  to facts. With the flag off the door does nothing and the layer's code is never fetched. The boundary test names
  the door as its one exception, and checks the door only ever imports the layer dynamically.

| Step | What | Done when |
| --- | --- | --- |
| 2.1 | **Slots and the door**: `src/lib/slots.js`, `ministry-door.js`, the root calling the door after hydration; the boundary test's one exception | A preview build fills a test slot; with the flag off no RPG chunk is requested (checked in the build output) |
| 2.2 | **The layer's runtime**: `src/rpg/store.js` (the device store, cleaned on read), the fact listener writing the Ledger and folding once a day, the player's opt-in (not asked, accepted, declined, switched off) | Facts from a round land in the Ledger in preview; sign-out and delete clear it |
| 2.3 | **The invitation and the switch**: after the third hole on a second day of play, or from the clerk at the Records Office; the Settings switch; declining is never final: "Take it up" in Settings at any time (owner's decision, 2026-11-10) | The invitation appears once, at the right moment, and is not offered again after a no except from Settings |
| 2.4 | **The quest engine core**: storylets as data, offers through `speak`, the Docket (at most three things, nothing timed), the Post Office's letters (rpg-design 9, 4.1) | A storylet runs end to end in a test and in preview |
| 2.5 | **The prologue and Pink-Beak Atoll's chapter**: written, voice-checked, read through by the owner | The owner has read and approved every line |
| 2.6a | **Home: engine and screen**: the plot, the cottage, the camera, light and weather, entering and leaving (`docs/home.md`) | A tester walks in from the village and back, at any hour and weather |
| 2.6b | **Home: Arrange**: the grid, placing, turning, storing, undo, ground and cottage paint; three new kinds | A tester arranges, reloads, and finds it as left |
| 2.6c | **Home: the beds and the patch**: planting, growing tags, picking (12.3) | A tester plants, waits a real day, and picks or keeps |
| 2.6d | **Home: life**: small interactions, friends who visit | A friend calls in, at most one at a time and two a day |
| 2.6e | **Home: photo mode and house tours** | A tester keeps a postcard and opens a friend's tour |
| 2.7 | **A first companion** from the Common class: choosing, naming, care, bond (12.2) | Bond rises with mindful care; nothing ever punishes absence |
| 2.8 | **Deliveries**, the first pastime | A delivery run on the map pays and feeds Driving |
| 2.9 | **Progress made felt**: the hearts, the stamp moment, the "while you were out" slip, the passport booklet's front with the Account screen split out (R1), the Census Book's province page (5.4) | Every screen built from the design system, checked at 390x844, 320x568 and 1280x800 |
| 2.10 | **Played through and reviewed**: day 1 to day 7 of the pacing plan by a tester without help; an independent review | Played by testers other than the owner (owner's decision, 2026-11-10: she reviews by screenshots and local runs, so the details that matter to players lead). Base44's preview is a built copy, not a development server (checked 2026-11-10), and its settings only hold server-side Secrets, so the key goes in a committed `.env.production` (the repo is private) just before the merge. Testers on a published build open the layer with `?ministry=<key>`, the build's own `VITE_MINISTRY_PREVIEW_KEY` (8 to 64 letters, digits, hyphens); `?ministry=preview` works only on a development server (`src/lib/flags.js`, finding E1 of planning doc engines-adversarial-review) |

### Milestones 3 to 7

Scoped in detail when the milestone before is done, from rpg-design section 17's list:

- **3**: permits (wallet, ceremony, charm), dispensations and Ace on Appeal, the car's stats and Garage, province
  packs, standing and travel papers, Regard, rivals and gifts, the other three founding chapters' systems, rewards
  through the Catalogue.
- **4**: Volume One's writing, the finale, promotion letters, the Census Book complete, the release candidate checks.
- **5**: `pickPlaces`; fishing, postcards, gnomes, favours and chains, passenger rides, the car show; Hazard's Waters
  and water in one in three provinces handed to the world and province sessions.
- **6**: the companion pool (Eccentric, Provincial, Royal), the conversation system (section 19), rivals and their
  challenges with the needling voice rule (moved from 3, owner 2026-11-13), the desk's areas with prompt packs, the
  pacing telemetry (after R7).
- **7**: the volume engine, dealt monthly chapters, champions as epilogues.

### Milestone 3 in detail (scoped 2026-11-13, settled with the owner the same day)

Built on `rpg-m3`, cut from `main` after milestone 2 merged (PRs #56 and #57). Its dependencies are met: economy
phases 2 and 3 (the Catalogue, the wallet, day claims and the per-device `gained`, `used` and `charges` counters) are
on `main`. It runs beside milestone 2's tester week; what the testers find is fixed on small branches of its own and
can reorder these steps.

**What it is for.** Volume One's writing (milestone 4) needs every system its chapters touch to exist first: permits
to issue, papers to earn, a car worth upgrading, people who can be warmed, puzzled and sided with, and each founding
province's custom as something the player does, not only reads.

**What it is not.** Volume One's three remaining chapters are written in milestone 4 (here they are playable beats
with placeholder lines). The companion pool, passenger rides, favours, fishing and conversations stay in milestones 5
and 6. Champions as epilogues stay in milestone 7.

**Shapes it, unless the owner says otherwise:**

- **The first time the layer touches a hole.** Survey permits and dispensations show on the tee and change the card
  (rpg-design 7). The hole screen gains slots like the town's (`hole.tee`, `hole.overlay`, `hole.card`), empty with
  the flag off, and `scoreCard` gains an optional `waived` input that defaults to nothing. Physics, the generator, the
  robot and `GENERATOR_VERSION` are untouched (decision 1), and the golden-holes test proves it. Step 3.4 gets its own
  adversarial review before it lands.
- **One table opens everything.** The Unlocks table (rpg-design 5.3) becomes data (`src/rpg/unlocks.js`), so every
  "opens at" label, the passport's "coming up" and later the promotion letter read one source.
- **Things are Catalogue items.** Permits, parts and gifts become Catalogue kinds (`permit`, `part`, `gift`; ids
  append only). Held is `gained` minus `used` per device, as the economy already does. Papers are never held: they are
  worked out from chapters finished (rpg-design 11.3).
- **Mockups first, per step**, on the canvas (row 12 on), as in milestone 2.

| Step | What | Done when |
| --- | --- | --- |
| 3.1 | **Merit in full, and the Unlocks table**: Grade fed by stars, quests and chapters, friendship and bond steps (not only holes and lost balls); the Unlocks table as data; Standing as a Track (rpg-design 5.2, 5.3, 11.2) | Every "opens at" label in the layer reads the table; a test walks a player from Grade 1 to 10 and checks what opened when |
| 3.2 | **The layer's Catalogue kinds and rows**: `permit`, `part`, `gift`; prices as economy rows (permits 300, the grand ones 500, rpg-design 7.6); deliveries pay parts beside coins (`docs/economy.md`, the Deliveries row); the balance check run with the new rows | The balance check passes; a part earned on one device and spent on another adds up once |
| 3.3 | **Permits I: the wallet and the survey permits**: the laminated wallet (three slots by grade), the Records Office's issuing ceremony (the form, the stamp, the seal), each permit as a document with its serial and dealt fine print (7.1, 7.2, 7.7). Spirit Level, Pocket Watch, Ordnance Survey and Rangefinder on the tee through `hole.overlay`, capped at what a careful golfer could see | A tester is issued a permit, sees it on the tee, and the golden-holes test and every hole test pass unchanged |
| 3.4 | **Permits II: dispensations and Ace on Appeal**: Mulligan Voucher, Water Wings, Gimme Ribbon, Preferred Lie through `scoreCard`; charges a day (1, 2 at Grade 10, 3 at 20, in `charges`); the card's marks; `&d=` on challenge links; Ace on Appeal with its smaller stamp and no credit toward aces (7.3, 7.5) | Its own adversarial review: no dispensation moves the ball's physics, an appeal never counts as an ace anywhere (Hall of Aces, cars, stamps), stars are the strokes on the card |
| 3.5 | **The car**: Engine, Tyres and Boot at three levels, bought at the Garage's parts bench with coins and parts; each car's trait; the second keys that earn cars without golf; upgrades belong to the player, not the car; with the layer off every car drives as today (rpg-design 8); last, a companion coming along: the car's seat, at the citizen's heels, the switch on its page (owner, 2026-11-14, `docs/design/reconciliation.md` O1) | A tester upgrades the Boot and carries one more parcel on a round; with the flag off the car's numbers are today's |
| 3.6 | **Provinces: packs, standing, papers**: the founding four's packs (almanac, delegate, flavour permit; fields for the Provincial companion, champion, photo subjects and fish table, filled by milestones 5 to 7); Standing's steps and what they open; travel papers as the frontier gate's second key, and the gate's dialog offering both keys (11.1 to 11.3) | A story-only tester opens the first frontier gate with the prologue and one founding chapter; an open gate stays open with the layer off; with no papers every gate opens exactly as today |
| 3.7 | **Regard and gifts**: the player's side of the social web (`src/rpg/regard.js`): one scale per person, warm through the friendship steps, cool never labelled and fading over a week or two; gifts from what the player holds, each person loving two tags and puzzled by one; taking sides in a feud remembered under its id (19.6) | Regard joins across devices like the Ledger (signed facts, never counted twice); a loved gift warms faster; a test proves friendship steps never go down |
| 3.8 | **The three founding customs, as little games**: Fondant Hills' bake judging, Windmill Canton's counting the turns, Lunar Dairy's song that brings the cows in (Volume One, section 4), each a fuller one-thumb game at its story place (`STORY_NEEDS`), with placeholder lines (owner, 2026-11-13). Each is designed on the canvas first, then built as 3.8a, 3.8b and 3.8c | Each can be played start to finish at its place, replayed for the fun of it, and never failed; works for a player who never putts |
| 3.9 | **Played through and reviewed**: an independent review, the full `npm test`, the three screen sizes, the owner's look | Merged to `main` dark with the owner's yes (done: #170, signed off by the owner) |
| 3.10 | **The district stage** (owner, after 3.9): two customs play in the district's own 3D, not only a drawing. Counting the Turns frames the great mill: its real sails turn with the deal, and a peg and lamp mark the top of the circle. The Song for the Cows borrows the night and frames the paddock. The cows walk toward the far gate as they come, then hop the fence in slow moon bounds and walk to the milking green, with the camera following. Anyone still out is sung in. The walk can be skipped, and calm mode goes straight to the green (owner's third option). An engine stage API: `setStageFrame`, `setLandmarkSpin`, `landmarkSpinPart`, `moveActor`, `setNight`. The drawn windows stay as the fallback | Both play start to finish on the real models at three sizes. Everything the stage borrows is given back on every way out. Leaving during the walk home still pays and records. The full `npm test` passes (done: #180, 2026-11-17) |

**Decided (owner, 2026-11-13):**

1. **The customs are fuller little games**, about two to three days each, not single interactions.
2. **Dispensations and Ace on Appeal are built here**, with their own adversarial review.
3. **Rivals move to milestone 6**: a rival's sting is needling, and the needling voice rule goes in "when the
   conversation layer is built" (rpg-design 20, question 3). Built here, rivals would be silent; with conversations,
   they talk. Regard, gifts and taking sides (3.7) stay here, since chapters need them.

**Step 3.3, settled (owner, 2026-11-14):** the player **picks** their first permit, free with the appointment, from the
Grade 1 survey permits. Prices sit in the economy: survey permits are comfort tools priced near the penny end of
`src/economy/prices.js` (a typical piece is 1,000, a daily player earns about 700 a day), so 300 coins for the Spirit
Level, Pocket Watch and Ordnance Survey and 500 for the Rangefinder; coins are spendable from the shop's opening on
23 November, and the window says so until then. The Ordnance Survey is a **map key on the tee until the first putt**
(owner, 2026-11-14): opened when wanted, never forced on every hole; it opens by itself once, on the first
hole after it is issued, to show what it does.

**Design sessions** for steps 3.4 to 3.8 and milestones 4 to 7 run in parallel from 2026-11-14, each on its own
branch and canvas (`docs/rpg-design-sessions.md`).

**Rough size**: about 23 to 28 days, over the 14 to 18 first guessed: 3.4 reaches into scoring, the ace celebration,
the Hall of Aces and car unlocks, and 3.8 is three little games.

## 3a. Merge checkpoints and build tracks (2026-11-14)

**Where things stand.** Milestone 1 is on `main` (PR #17). **Milestone 2 is done** (owner, 2026-11-14): built,
reviewed and merged dark (PRs #56 and #57); its tester week runs from the published tester link, and what testers find
is fixed on small branches of its own. Milestone 3 is being built on `rpg-m3` (step 3.1 done). Design sessions for
steps 3.4 to 3.8 and milestones 4 to 7 run in parallel (`docs/rpg-design-sessions.md`).

**The checkpoints.** Each is a point where `main` is safe to build on and nothing changes for players:

| Checkpoint | What lands on `main` | The bar | Who says yes |
| --- | --- | --- | --- |
| A design PR | `docs/design/m<N>-*.md` only | The owner has read it and answered its questions | The owner, any time (documents only) |
| A milestone's scope | Its "in detail" section here | The owner's decisions written in | The owner |
| A fix from testing | A small branch off `main` | `test:fast`, lint, build; the full `npm test` if it touches golf, the save or the economy | The owner |
| **A milestone** | The milestone branch, dark | Every step done; an independent review with its fixes; the full `npm test` (with the hole-making tests); lint and build; the three screen sizes; the owner's look | The owner |
| **The release** | **By date, with no deploy** (owner, 2026-11-22; brought forward the same day from 4 January 2027): `MINISTRY_OPENS_ON` in `src/lib/flags.js`, 23 November 2026, opens the layer **and conversations** (`VITE_CONVERSATIONS` with it) for everyone at 00:00 UTC, read from the device's clock (accepted); it is also `FRONTIER_PARTS_FINAL_ON`. `VITE_MINISTRY=hold` keeps it shut past the day, with a deploy. **Released 2026-11-23 (#284).** The way back is a hold deploy of a format 9 build, never a build from before format 9 (everyone who opened the release would be held at the newer-save notice). The tester key no longer matters once it is open (removing it is tidying). Any new record field or fact kind must land four weeks before the day, or the day moves (R4; `tests/flags.test.js` holds the floor, to be raised with it). **For 23 November the owner waived R4's four weeks (2026-11-22)**: the last shape change was 2026-11-18, so the release raises `SAVE_FORMAT` to 9 instead, and a build from before it stops writing a save it finds newer (the newer-save notice) rather than dropping the fields it does not know. Before the day: the Visitor's Handbook's Ministry Permits chapter brought up to date (it shows itself to anyone the layer is on for, `isMinistryOn`) | Milestones 1 to 7 on `main`; the save fields published dark at least four weeks before (R4); a release candidate played through; **the handbook's `ministry` chapter in `src/lib/handbook.js` checked against what shipped, with one or two plates taken from the release candidate** (planning doc handbook, "Adding to it") | The owner |

The landing order follows the dependencies: **3 → 4 → 7**, with **5** able to land any time after 2 and **6** after 3
(its conversation and desk parts can land before 3 if they are ready first and touch none of 3's files).

**Build tracks.** At most two or three build sessions at once; more costs more in merges than it saves.

| Track | Milestone | Can start | Notes |
| --- | --- | --- | --- |
| 1 | 3, Volume One's ground | Now (`rpg-m3`) | The integrator: lands in order and keeps `main` merged into every track |
| 2 | 5, the town's pastimes | Once its design PR is merged | Depends only on 2; Deliveries is its model |
| 3 | 6, conversations and the desk | Once its design PR is merged | Rivals and the new companion tiers wait for step 3.7 and the Unlocks table (3.1) on `main` |
| after 3 | 4, Volume One complete | When 3 is on `main` | Needs permits, papers and the customs |
| after 4 | 7, the Compendium | When 4 is on `main` | Runs on the finished volume |

**Rules for parallel tracks** (with AGENTS.md's "one branch per change, cut from the latest `main`"):

- **Merge `main` into your branch whenever it moves**, and before asking for a milestone's merge; when another track
  lands first, the owner says so and the later branch takes it in before it merges.
- **Shared files grow at the end only**: `FACT_KINDS` (`src/lib/facts.js`), the claim sources
  (`src/economy/sources.js`), the Catalogue's ids, `src/lib/device-stores.js`, the strings in `src/lib/strings.js`
  (each track adds its own block, prefixed by its area: `deliv*`, `perm*`, `fish*`), the slot names. Never rename,
  reorder or reuse an id another track or a player's save may hold.
- **The record changes shape with its rules**: a new field in `save.ministry` comes with its sanitize and merge rules
  and a test in the same change (`src/lib/ministry-record.js`), and two tracks never change the same field.
- **`src/rpg/mount.js` is the one file every track wires into**: add your own block (a `fillSlot`, a source), never
  move another's; say in the PR which block is yours.
- **Each track owns its folders**: milestone 5 `src/rpg/pastimes/` (one file a pastime) and its `src/rpg/ui/` screens,
  milestone 6 `src/rpg/companions/`, `src/rpg/conversation/` and the desk's pieces, milestone 3 `src/rpg/permits/`,
  the car and provinces (folder names proposed; the first track to need one makes it).

## 3b. Shared tools and hooks

What every track builds with, so nothing is written twice. Main's side (usable with the layer off, and the only way the
game and the layer meet):

| Need | Use |
| --- | --- |
| Is the layer on; the tester key | `isMinistryOn`, `useMinistryConfig`, `ministryPreviewKey` in `src/lib/flags.js` |
| Loading the layer | `src/lib/ministry-door.js`, the only importer of `src/rpg/` (`tests/rpg-boundary.test.js`) |
| The save format | `SAVE_FORMAT` in `src/lib/save.js` (9 on main since the release, #284). Before the release a field inside the Ministry record needed no new number (format 5 covered it); **from the release on, any new field in the save, the Ministry record's included, takes the next free number, 12 next** (10: the story drives, milestone 8 PR 4; 11: the Home & Garden counter's `bought`, branch `home-garden-counter`), because released players' saves now carry the record, with its sanitize and merge rules and tests. Update from main right before merging and re-check the number, so two branches never claim the same one (launch readiness, 2026-11-14) |
| A place on a shared screen | `<Slot>` and `fillSlot` (`src/lib/slots.jsx`), each piece in its own `SlotGuard`. Slots today: `app.overlay`, `home.screen`, `home.tour`, `town.home`, `town.docket`, `records.clerk`, `post.letters` (from 2026-11-20 the Ministry's fold, which draws the layer's own `post.ministry` inside it: mobile review R6), `passport.data`, `passport.seal`, `passport.spreads` (these three replaced `passport.front` on 2026-11-16, when golf took over the booklet), `passport.postcards`, `settings.ministry`, `speech.mark`, `world.overlay`, `world.card`, `world.moment`, `town.overlay`, `district.overlay`, `town.skip` and `district.skip` (first in each scene, for "Things here": milestone 5 final review). Milestone 3 adds the hole's: `hole.tee` (step 3.3), `hole.overlay`, `hole.card` and `hole.finish` (step 3.4) |
| Saying what happened | `reportFact`, `onFact` and the append-only `FACT_KINDS` (`src/lib/facts.js`) |
| The record in the save | `sanitizeMinistry` and `mergeMinistry` (`src/lib/ministry-record.js`), the Ledger's rules (`src/lib/ledger.js`) |
| Coins a layer pays | A claim source (`src/economy/sources.js`), paid with `withDayClaim` or a claim id (`src/lib/save.js`), counted by `claimedCoins` (`src/economy/wallet.js`) from the shop's opening; the balance check (`tests/economy-balance.test.js`) |
| Things held and spent | Catalogue kinds and ids (`src/economy/catalogue.js`, `kinds.js`, `prices.js`), the per-device `gained`, `used` and `charges` counters |
| Lines townsfolk say | `setOfferSource` and `layerOffers` (`src/dialogue/offers.js`); story tags `setTagSource` (`src/dialogue/layer-tags.js`, known tags only) |
| Leaving something out of a place | `setWorldView` (`src/lib/world-view.js`): a filter, never a swap |
| A pink dot and the arrow | `setActivities` (`src/lib/activities.js`) |
| Where a story happens, and who | `src/lib/story-places.js`, `src/lib/story-roles.js`, `src/lib/relations.js` |
| An aiming aid on a hole | `setAimGuide` (`src/lib/hole-aids.js`): points drawn while aiming, worked out on a copy of the world; the engine's `worldCopy()` for labels |
| A sound and a buzz | `src/lib/sound.js` (synthesised), `src/lib/haptics.js` |
| A key on the device | Registered in `src/lib/device-stores.js` and `docs/player-data.md` first |
| The map's errands | The `errands` object the map hands `world.*` slots (`drive`, `whereIs`, `wayLength`, `screenOf`, `motion`) |
| The town's and a district's errands | `useSceneErrands` (`src/lib/scene-errands.js`), handed to the `town.overlay` and `district.overlay` slots: `whereIs`, `walkTo`, `sitAt`, `frame(spot, "bank" \| "photo")`, `photo`, `capture`, `screenOf`, `boundsOf` (milestone 5, step 0). 3.8 adds `stage(spot)` and milestone 6 `talk` and `endTalk` to the same object, at its end |
| Props out in the world for days | `setPlaced`, `usePlaced`, `onPlacedTap` (`src/lib/placed.js`), drawn by both walkable engines (`src/game/placed-scene.js`) |
| Where, and who, on a seed | `pickPlaces`, `pickPeople`, `placesOpenTo` (`src/lib/places.js`); Puttington's places `PUTTINGTON_SPOTS` (`src/lib/story-places.js`) |
| Whether a condition holds | `holdsNow`, `canHold` (`src/lib/conditions.js`) |
| Tiered pay | `tiersFrom`, `tierClaims` (`src/economy/tiers.js`) |
| The Ministry's paper sounds and buzzes | `soundFX.playPaper(kind)` and `PAPER_KINDS` (`src/lib/sound.js`), `BUZZ` (`src/lib/haptics.js`), all fifteen kinds and every milestone's buzzes (reconciliation 4.7, 4.8) |

The layer's side (`src/rpg/`, start at its `README.md`):

| Need | Use |
| --- | --- |
| Reading and changing the record | `getState`, `updateState`, `useMinistryState`, `subscribeState` (`src/rpg/store.js`) |
| Facts into the record | `handleFact` and the runtime (`src/rpg/runtime.js`); quests' `questFact`, `questSeen`, `questChoice` with the device (`src/rpg/quests/runtime.js`) |
| Where the player stands | `trackOf`, `friendships` (`src/rpg/tracks.js`); `standingOf` (`src/rpg/standing.js`, step 3.1); `progressOf` (`src/rpg/progress.js`, 3.1) |
| What is open, and "Opens at Grade N" | `isOpen`, `opensAt`, `nextGradeOpens`, `promotionBonus` (`src/rpg/unlocks.js`, 3.1): nothing opens anywhere else |
| A moment: a heart, a knack, a stamp | `movesOf`, `stampsOf`, `whileOut` (`src/rpg/moments.js`); `pushMoves`, `InkStamp`, `VisaPage` (`src/rpg/ui/Moments.jsx`) |
| A scene at a counter | `SceneCard`, `SceneLine`, `speakerName` (`src/rpg/ui/Scene.jsx`) |
| A letter | The Post Office's letters (`post.letters`; a quest's `finish.letter`) |
| Pay slip, typed paperwork | `TYPE` and `useTypewriter` (`src/rpg/ui/Deliveries.jsx`); the pay slip (`PaySlip` there) is lifted into its own file when a second pastime needs it |
| Focus for a dialog or a card | `focusMain`, `useCardFocus` (`src/rpg/ui/focus.js`) |
| The census and the passport | `censusOf`, `placeOf` (`src/rpg/census.js`); `PassportData`, `PassportSeal`, `MinistrySpread` (`src/rpg/ui/Passport.jsx`; the booklet itself is golf's, `src/components/game/passport/Booklet.jsx`); `titleOf` (`src/rpg/titles.js`) |
| A pastime | `src/rpg/pastimes/deliveries.js` and `src/rpg/ui/Deliveries.jsx` as the model: pure rules, a screen, day claims |

Steps 3.1 and later are on `rpg-m3` until milestone 3 lands; a track that needs them before then waits for it, or
asks the integrator to land the piece early on its own.

## 4. Progress

- **Milestone 1** (2026-11-10): merged to `main` dark (PR #17). Built on `rpg-build`. Independent review the same day: no blockers; three should-fix
  defects (joining two copies of one device's Ledger could lose one side; malformed stored data could crash a read; a
  newer-format ledger was read as if it were this one) and eight minor ones, all fixed with a test each. Nothing changes
  for players.
- **Milestone 2**: scoped (above), on `rpg-m2`. Steps 2.1 and 2.2 built (2026-11-10): slots, the door (the layer is
  its own 7 KB file, fetched only by the door's `import()` with the flag on), the store and the runtime. Step 2.3
  built (2026-11-10): the invitation and the Settings switch, from the mockups in row 5 of the second-round canvas.
  Step 2.4 built (2026-11-10): the quest engine (`src/rpg/quests/`), storylets and today's errands, offers through
  `speak` (`src/dialogue/offers.js`), the town reporting `town.talked` and `town.visited`, the Docket (a sheet from
  the town's quiet line and the Post Office) and the Post Office's letters (a finished quest's, and the Chronicle's
  from friends). Four sample errands go to the owner with the prologue in step 2.5.
  Adversarial review of the engine the same day (owner's request): ten defects, none a blocker, all fixed with a
  test each (a step's line must be said before it moves on; the store never lets go of open or hand-written quests;
  one id pattern for the checks and the store; set-aside quests can be taken up again; more checks; every letter
  reachable; steps found by id; errands stable when a storylet is added).
  Step 2.5 written and built (2026-11-10), waiting on the owner's read-through: the prologue and Pink-Beak Atoll's
  chapter as data (`src/rpg/quests/data.js`, keys `vo1*` matching the IDs in the read-through doc "Ministry Permits:
  the prologue and Pink-Beak Atoll"), with what they needed of the engine: scenes played on a card at a business
  (slot `business.scene.<town | district>.<building>`, then the business's whole content), steps done in any order,
  a step's `next`, quests the layer begins itself, and a chapter's opening and closing pages. The districts now report
  `car.arrived`, `town.visited` and `town.talked` and say the layer's lines. Scenes 4, 5 and 7 wait on steps 2.6 to
  2.8. `tests/rpg-volume-one.test.js` plays both end to end.
  The owner's read-through (2026-11-10): the six decisions settled. The float is hidden while it is missing, through
  the player's own view of the world (step 2.9); scenes on a card at the counter; Inspector Fold wears the Polyfork
  Doorman (`doorman-3f2e09`), recoloured when Fold first appears in town; the prologue runs in order; the hint lines
  switch on once the prologue is done (step 2.9). `main` merged in (the economy's stages and the first session):
  chapters now pay coins once, as `quest:<id>` claims the wallet counts, from `QUEST_REWARDS` in
  `src/economy/sources.js` (the prologue 300, the Atoll 400); a made-up quest id pays nothing.
  **The save's format guard is on `main`** (economy phase 1), which was what R4 waited for: the layer's state can now
  move from its own device store into the save, published dark first. Owner's decision (2026-11-10): do it now, as its
  own step before the cottage and garden (2.5b). **Done (2026-11-10)**: the record is `save.ministry` at save format 5 (3 went to economy stage 2 and 4 to the holes played today, both merged first),
  cleaned and joined by `src/lib/ministry-record.js` (shared code, so the save holds it with the layer off); the
  Ledger's storage rules moved to `src/lib/ledger.js` for the same reason (`src/rpg/ledger.js` re-exports it). A
  tester's old device store is taken in once. Published dark with the next merge to `main`: four weeks before the
  layer can be switched on (R4).
  Every line approved as written (owner, 2026-11-10), with one change: the Border Crossing is **the Welcome Gate**, a
  welcome and never a checkpoint (the term has painful connotations; main renamed it the same day). The customs booth
  is the gatehouse, and the finale's trouble is the Gate's arrivals register that will not sign Peregrine back in,
  rather than lapsed papers (`docs/volumes/volume-one.md`).
  **Step 2.6a done (2026-11-10)**: the home engine (`src/game/home.js`, `src/game/home-layout.js`: the plot, the
  cottage, the fence, the pond, the Ministry's starting layout, a dollhouse camera, the light by the player's own hour
  and the day's weather, walking the garden tile to tile) and its screen on `/home` (slot `home.screen`); the plot
  behind the golf ball in Puttington with its "To let" board (slot `town.home` for its owner); in from the village
  and out again (`/town?from=home` comes out of the gate). The cottage is the player's from the prologue's `home`
  step, whose line now plays at the cottage. The engines' safety net has the fifth engine; the town's fixtures were
  re-recorded on purpose (the plot); `district:phone:played`'s state digest moved with them (it depends on the cases
  before it). Not yet: Arrange (2.6b), the beds (2.6c), life (2.6d), photo and tours (2.6e); the pink dot and the 3D
  arrow for the cottage (2.9); `npm run qa:engines` (needs a browser that can reach polyfork.dev and unpkg).
  **Step 2.6b done (2026-11-10)**: Arrange. The pieces are data (`HOME_PIECES` in `src/game/home-layout.js`, ids
  append only), with the Ministry's housewarming set (`HOME_GIFT`) as what a player holds until the Home & Garden
  counter sells more; the economy gains the kinds `furnishing`, `keepsake` and `seed` (sold with the layer, priced
  later). The arrangement is `save.ministry.home` (cleaned by `sanitizeLayout`; two devices keep the later one whole).
  Arrange's rules are `src/rpg/arrange.js` (pure); its screen `src/rpg/ui/Arrange.jsx`: the tray by tab with each
  piece's picture, tap to put down, tap to pick up (Turn, Move, Store), green and pink footprints, the ground painted
  with a drag, the cottage's scheme, parts and carpentry, the fence, Undo (30 steps), Put everything away, Back to the
  Ministry's layout, and nothing kept until Done. The tray stands at the side on a computer. Not yet: the Shop tab and
  the Home & Garden counter (they open with the economy's Home & Garden stock, a step of their own); drag to move a
  piece (tap to move does the job; drag is a later polish).
  **Step 2.6c done (2026-11-10)**: the patch. Each bed has three spots; six everyday plants from Cozy Farm's crops
  (`PLANTS`: tomato, strawberry, sunflower, turnip, pumpkin, sweetcorn) grow over two to five real days through their
  own `growth` knob and never wilt; a ripe pumpkin keeps getting bigger for a month (its `scale` knob), which is the
  zucchini joke until Polyfork has a zucchini. Tap a bed: plant from the seeds held (the Ministry's packet,
  `SEED_GIFT`), read each plant's tag ("Planted 2 days ago. Ripe tomorrow."), pick into the basket or leave it standing.
  Kept as `save.ministry.garden`, joined spot by spot. A new fact, `item.used` (append only), says what was done.
  Not yet: the province oddity seeds and the tee tree (with the chapters that give them), the third bed at Grade 5.
  **Step 2.6d done (2026-11-10)**: life in the garden. A tap on a piece (or the ground it stands on): a seat is sat
  on (Polyfork's "Sitting" clip), a bed opens (plant, water, pick, each played with its clip), a lamp switches on or
  off, the mailbox brings the Post Office's letters, anything else gets the Ministry's one-line look. Friends call in
  (`src/rpg/visits.js`): townsfolk at the friend step or closer with a body to walk in, at most two a day (late
  morning, evening), one at a time, the same on every device; they come in at the gate, take a free seat or stand by
  the pond, and a tap gets a line through `speak` (by their manner, or about an enormous pumpkin), which counts as
  talking in town. New lines (`visit_*`, `look_*`, `garden*`) await the owner's read-through. Not yet: companions
  living there (2.7), the greeting at the gate after a long time away, keepsakes' story cards (with keepsakes).
  Found on the way, not changed: `useActivities` in `src/lib/activities.js` hands React a new empty list as its
  server snapshot on every call, which React warns about on `/town` with or without the layer.
  **Step 2.6e done (2026-11-11)**: photos and house tours, built from the second round's mockups (row 8, approved by
  the owner). Photo is the third tab beside Home and Arrange: everything but the garden hides, a frame shows the
  postcard's picture, golden hour or night can be borrowed for the shot, "Me in it" takes the citizen out, and the
  shutter makes a postcard in the ace postcard's frame (`src/lib/postcard.js`, now with a cottage on the stamp) with a
  dealt caption (`src/rpg/caption.js`: a visitor, then something enormous, then the weather, then the hour). It is
  saved on the device at once (`src/lib/garden-postcards.js`, IndexedDB, registered) and shown in the passport's
  Postcards (slot `passport.postcards`). Send a tour makes a link (`src/rpg/tour.js`, `/home?tour=`) with the layout,
  the dealt name and the day; opening one cleans it as the save cleans the player's own garden and shows it read-only
  (`HomeScreen` with `tour`): the viewer's citizen walks in at the gate to stroll and sit, a tapped piece says whose it
  is and where to find one, and Photo works. Owner's decisions (2026-11-11): a tour opens for anyone with the layer,
  Ministry or not, read-only, with nothing pushed at them; the viewer's citizen walks in; a tour is a snapshot, open
  for 7 days from the day it is sent (a soft limit: the link carries its own date), after which it says so and who to
  ask; the device keeps the latest 24 garden postcards and up to 8 more kept for good, and keeping a ninth asks which
  goes back. The home engine gained `capture` and `setCitizenShown` (the engine API fixture records them; the scene
  is unchanged). New words (`photo*`, `postcard*`, `keepFull*`, `tour*`, "Lane's End" for the cottage's address)
  await the owner's read-through. Not yet: "See it at the counter" on a tour (the Home & Garden counter is not built;
  a piece that is not in the Ministry's gift says "nowhere yet"); ace photos in the Postcards page (only the newest ace
  photo is kept today, by `src/lib/ace-photo.js`, so the passport's Hall of Aces stays as it is).
  **A replay and Grade (owner, 2026-11-11)**: a hole finished again on the same day (the round's `repeat`, economy
  decision 42) earns no Grade merit for its score or its ace, and still counts as a round played that day. The
  runtime files it as a "Repeat" rather than by its result (`filedAs`, `src/rpg/runtime.js`), and Grade's hole merit
  leaves that subject out (`except`, `src/rpg/tracks.js`). The replay rule is on `main` (#42, merged here
  2026-11-11), so `round.finished` carries `repeat` and the rule is live.
  **Step 2.7 mockups (2026-11-11)**: row 9 of the second round's canvas, from the real garden with Polyfork's own
  animals (dog, cat, rabbit, duck and hen are in the catalogue, rigged, with Walk, Idle and Run): Form C (choose,
  three others, the name, approved), care (Feed, Brush, Play, each with three choices), care it loves, a bond step,
  coming home, the companion's page, and care on a computer. Approved by the owner (2026-11-11), with the names'
  tone, the five bond steps and their tricks, and the first care's bonus as the day's bond point only (no coins).
  **Done (2026-11-11)**: the pool (`src/rpg/companions/pool.js`: the Common tier's five kinds, their coats, the three
  things the form says about each, Feed, Brush and Play with three choices each, the names on file, the bond steps
  and their tricks; append only) and the rules (`care.js`, pure: Form C's deal and names, adopting only what was
  offered, each way of care once a day, one loved choice of each way seeded per companion). The record keeps
  `companions` (`src/lib/ministry-record.js`: the household, the deal, today's care; cleaned and joined like the rest).
  Bond weighs mindful care from the Ledger: a care is filed under the companion, the way and, when loved, that too
  (`rowsOf`, `src/rpg/runtime.js`), so a day of everything it loves is 11 points, a day on autopilot 5; steps at
  10, 40, 110 and 240 (TUNING). Each step pays Grade merit, 40 for the first three companions, tapering after
  (`bondMerit`, `src/rpg/tracks.js`). The garden draws them (`src/game/home-companions.js`): Polyfork's animals have
  no clips and its gait helper loses its fit at companion size, so the trot, the waddle, the hop, sitting, lying,
  sleeping and the tricks are posed from the named joints (the cat and the rabbit have some poses of their own);
  they potter, follow at a distance, sleep at night, come at a gallop when the citizen comes in at the gate, stand
  by the citizen to be cared for (the camera comes in close), and react: hearts, hops and a lap of the pond for
  what they love, a polite sniff for what they tolerate. The screens are `src/rpg/ui/Companion.jsx` (Form C, the
  stamped papers with a portrait drawn by the garden, the care card, a bond step's moment, the page) in the home
  screen. The prologue's "meet" step moves on with the first care. Tests: `tests/companions.test.js`. New words
  (`comp*`) await the owner's read-through. Not yet: coming along (the car's seat, at the citizen's heels in town,
  the switch on the page) with the car and the town in milestone 3; a gentle routine (its favourite time of day);
  more than one companion (the form is offered until there is one); pet props (the Pet Parlour request).
- **Step 2.8, Deliveries: done (2026-11-12).** Mockups on the canvas "Ministry Permits: second round", row 10; the
  owner chose the pay, the gentle drive, the upgrade rule and Courier Prime for the paperwork. The Post Office deals
  the day's round (`src/rpg/pastimes/deliveries.js`, pure: three parcels, one stop a province first, the fragile item
  last; the prologue's round is one parcel to the Visitor Centre at the Border Crossing yard). The player signs the
  manifest and drives the stops in any order: "Drive me there" (always level, never in good time) or steering, with
  the fragile item's spirit level while it is aboard (never a fail: it arrives bruised or rattled at worst). The good
  time is set on the map the first time the round is shown, from road lengths (`wayLength`). Classes: First (in good
  time and not a scratch) 250, Second (one of the two) 200, Delivered 150. Later rounds the same day may upgrade,
  paying only the difference, once. Pay goes through three fixed daily claim sources (`delivery` 150,
  `delivery_second` 50, `delivery_first` 50, `withDayClaim` in `src/lib/save.js`), so joining two devices never loses
  an upgrade, and counts in the wallet once the shop opens. Driving counts the first round and any round that
  improved the class (`pastime.finished`). The map gains three slots for a layer (`world.overlay`, `world.card`,
  `world.moment`) and an `errands` object (`drive`, `whereIs`, `wayLength`, `screenOf`, `motion`); the car gains a
  gentle drive (`GENTLE_POWER`) and the yard as a destination. The record (`deliveries` in the ministry record) is
  cleaned and joined in `src/lib/ministry-record.js`. Screens: `src/rpg/ui/Deliveries.jsx` (the clipboard manifest
  with carbon copies, folded to one luggage tag once the car moves so a phone keeps the road in view (the owner's
  note, 2026-11-12; a tap opens it), luggage tags over the stops, a thin spirit level, a stamped receipt at each stop,
  the wage packet). `src/lib/activities.js`'s server snapshot is now one array (React warned on each render). Tests:
  `tests/deliveries.test.js`. New words (`deliv*`) await the owner's read-through. Not yet: parts, the Boot and Engine
  upgrades, rough ground (Tyres). A round that earns no upgrade pays no token (the owner superseded the economy's
  "never nothing" rule for Deliveries, 2026-11-12). The spirit level is centred and shows only how the item is riding. A round any part of which
  was driven for the player is never in good time (`helped` on the round), whatever the clock says; a stop can be
  delivered at once when the car is already parked there. "On to No. 03" drives on only if the last leg was driven
  for the player. When the map shows its own card (parked at a hole, in town), the round's tag tucks in above it.
  **Before merging (2026-11-10), from the engines review (planning doc engines-adversarial-review)**: E2, a record from
  a newer format (the ministry record or its Ledger) is kept only as plain JSON of at most 64 KB (`keepNewer`,
  `src/lib/ledger.js`) and dropped otherwise, so the save has no record rather than a huge one. E3, the Ledger has
  ceilings (`MAX_DEVICES` 32 buckets, `MAX_NAMES` 1500 names a bucket, `MAX_LIFE_ROWS` 3000, `MAX_MEMORY_PEOPLE` 400,
  `MAX_STORY` 600), the least recently used going first, and `days` counts a day once across devices (folded months
  and lifetimes take the device with the most). Tests in `tests/ledger-limits.test.js`. The save's format for
  `ministry` is 5: economy stage 2 took 3 and the engines review's phase 3 (#42) took 4, both merged first.
- **Milestone 6 done, on `main` dark** (owner, 2026-11-17). Every step landed on `main` as its own PR, behind the
  layer's flag, so there was no milestone branch to merge. The full `npm test` passed on `main` at 87f3992 (213 files,
  2,596 tests: the fast suite's 205 files and the eight hole-making files, run apart on a two-core machine, about an
  hour for those eight); lint and the build pass. **No independent review**: the owner chose to skip it (2026-11-17).
  Step 6.10, the companion catalogue (planning doc companion-catalogue): the pool holds 39 kinds
  (Common 7, Eccentric 21, Provincial 4, Royal 4, Fantasy 5), every tier's way in is built (the crate, the Royal
  Warrant, Letters Patent), the koi lives in the pond (`home: "pond"`, #162) and the spectral stag in a fairy ring
  (`home: "ring"`, #166). The province packs name their Provincial kinds (#136). Also fixed on the way: the citizen
  sitting in the air when standing or walking (#164, `withLocomotion` in `src/game/figures.js`).
- **Milestone 3 done, on `main` dark** (owner, 2026-11-17). Every step is merged: the founding customs (3.8) in #158,
  3.9's review and sign-off in #170, and 3.10, the district stage, in #180. The full `npm test` passed on 3.10's
  branch (219 files, 2,660 tests); test:fast and lint passed on the final merge with `main`. Left as accepted (owner,
  2026-11-17): the Song's borrowed night darkens the lights and sky but not the district's flat ground much, and the
  cows' "on the green" line during the song means the paddock gate. Carried to milestone 4: parts and gifts forgiven
  like the first permit, and the founding provinces added to the Census.
- **Milestone 4 done, on `main` dark** (owner, 2026-11-18). Built on `rpg-m4` from `docs/design/m4-volume-one.md`:
  the contract (step 0) in #185, the rest in #193. Volume One is written whole: the three founding chapters, Fold's
  four interludes, the finale and afterwards, promotion letters with their fanfare, keepsakes and the satchel, and the
  Census Book complete. Both items carried from milestone 3 are done. No new `save.ministry` field (R4). Reviewed by
  screenshots at 390x844, 360x740 and 1280x800 (owner's choice, in place of a playthrough), with its fixes. The full
  `npm test` passed on the final merge with `main` (236 files, 2,883 tests); lint is clean. As built, and what was not
  built: `docs/design/m4-volume-one.md` section 16. Worth one look in a real browser: the Polyfork models, which the
  review sandbox cannot load.
- **Milestone 7 done, on `main` dark** (owner, 2026-11-19). Built from `docs/design/m7-compendium.md`: the early save
  shape in #190, the engine, dealer, desk chapter tab and champions in #186, the shelf, contents and welcomes in #200,
  the closing pieces (the champion's card on the tee, Royal's second way in, sound and touch) in #215, and the
  completeness sweep's checks (the golden packs, growing lists, hero keys, the 20-year story marks, epilogue budget,
  champions' reach, flag off) with "read with care" on the desk. No new save field. The full `npm test` passed on #215's
  final merge (250 files, 3,036 tests). As built, and what waits: `docs/design/m7-compendium.md` section 20. The owner's
  part: the eleven frontier chapters' hero touch on the desk, then `PACKS` gets its first lines (pin each with
  `PIN_PACKS=1`, `tests/compendium-pins.test.js`), and `FRONTIER_PARTS_FINAL_ON` set the day the layer goes to players.
- **Milestone 5 done, on `main` dark** (owner, 2026-11-22). Every step in the build status table of
  `docs/design/m5-pastimes.md` is merged: the shared hooks, the gnome census, postcards, favours and chains (with fish
  and choice favours), fishing, decals and trims, passenger rides and pulling over, the car show and the shared
  rosettes, and the keepsakes; then the first month played at three sizes and the final review with its fixes (project
  docs planning doc m5-final-review and planning doc m5-closeout-2026-11-20; #231 to #246). Fish in generated
  provinces came with milestone 7. What waits is in that doc's "Left out" table and 2.12: the game's own screens and
  milestone 2's on a computer, tinted fish models, the coelacanth's brass line on Hazard's plaque.

## 5. For the owner

Settled 2026-11-10: the passport and the Account screen (R1), the privacy line (R7), one release when it is all done.
The Account screen went to `main` on its own first (PR #52, 2026-11-13). Milestone 2 is done (owner, 2026-11-14); the
merge checkpoints and build tracks are section 3a.

- **Step 2.9, progress made felt: done (2026-11-13).** Mockups on the canvas, row 11; the owner chose the Account
  split on `main` first (PR #52, merged here to build on), hearts only when a friendship truly moves, the knack lines
  on the Census Book's first page, and the passport's wear. As built:
  - **Moments** (`src/rpg/moments.js`, pure; `src/rpg/ui/Moments.jsx`): the runtime hands each fact's moves to the
    screens (`startRuntime({ onMoves })`). A heart rises over a person's speech bubble when their friendship reaches
    its next step (main's `SpeechBubble` gains a mark; the slot `speech.mark`); the narrator's line with a sparkle
    when a knack grows; a new stamp lands on the visa page (the wooden stamp lifts, comes down, the ink settles),
    never mid-round; the Clerk's pink While You Were Out slip on the first visit of a later day, only with something
    true to say, after any landing stamp. Every animation ends on a frame worth seeing (Calm camera jumps there).
  - **Stamps** are derived from the record only: a chapter's mark (Appointed, the Atoll), the first First class (the
    deliveries record keeps its day, cleaned and joined to the earlier), a kindred companion.
  - **The passport's front** (`src/rpg/ui/Passport.jsx`, the slot `passport.front`; since 2026-11-16 golf owns the booklet
    and the layer fills `passport.data`, `passport.seal` and its own spread in `passport.spreads`): the navy booklet's data page
    (portrait, name, the Ministry's title from `src/rpg/titles.js`, where they live, issued, the grade's gold seal,
    the signature, the machine-readable line), worn by days played (a bent corner at a week, a coffee ring at
    three); the Docket's next step on an endorsement slip; the visa page; the Census Book in its leather. Golf's
    record stays below. On a computer it keeps the app's single column (the mockup's spread is not built).
  - **The Census Book** (`src/rpg/census.js`, `src/rpg/ui/Census.jsx`): the Enumerator's page (knack lines,
    contents), then a folio per place (Puttington first) with the persons enumerated, a ribbon per friendship step
    and the day it counted the player. Not yet: the pen sketches, Standing's crest, postcards and margin notes
    (milestone 3's records).
  - **The player's own view** (`src/lib/world-view.js` on main's side, `src/rpg/view.js`): the Atoll's flamingo
    float is off the lagoon from the chapter's start until it is brought home. **The hint lines**
    (`src/dialogue/layer-tags.js`, `story:volume-one`): the four residents' hints of the first enumerator join their
    rotation once the prologue is done. **The cottage's cue**: a "Your cottage" sign in town that carries the pink
    dot and the arrow when something is ripe or a companion waits, after any quest's place.
  - New device key `puttlandia_ministry_seen_v1`. Tests: `tests/moments.test.js`, `tests/rpg-view.test.js`.- **Milestone 2 merged to `main` dark** (2026-11-13, PR #56, with the Account split, #52). Full `npm test` green on
  the merged commit.
- **Step 2.10, played through and reviewed: under way (2026-11-13).** The tester key is in `.env.production`
  (`.gitignore` lets that one file through). A tester's browser now keeps the key from the link
  (`puttlandia_tester_key_v1`, `src/lib/flags.js`): without it, a reload, Google's sign-in return trip or the
  home-screen icon would drop the layer mid-week. A kept key counts only while it is the build's own, so changing the
  key still shuts every tester out, and `?ministry=off` forgets it. Checked on a production build: no key, a wrong
  key and `?ministry=preview` load nothing of the layer; the key loads it, and it stays through reloads until
  `?ministry=off`. The tester brief is planning doc playtest.
- **Independent review of milestone 2** (2026-11-13, a reviewer that had not seen the work, on `main` at 5d0b8c2):
  no blockers. Nothing opens the layer in a published build without the key, there is no admin path, nothing pays
  twice, and with the flag off nothing of `src/rpg` loads; 20,000 random records each through the cleaning and joining
  never threw. Fixed, with a test each (`tests/m2-review.test.js` and beside the code they touch):
  - **Should-fix.** (1) A layer error reading the save could reach golf: the save's listeners now each run on their
    own (`player-store.js`), the layer reads a newer format's record as nothing to play, and a layer that cannot start
    leaves nothing behind. (2) First class without driving: any drive the game does (the map's signs, fast travel)
    and the coach's set-down now mark the round, not only "Drive me there". (3) Joining two devices could shrink a
    day's delivery pay: a next-day settlement has its own day source, `delivery_part`, sharing the day's 150.
    (4) Names every object has ("constructor") could make the coin balance NaN or pass as a garden piece from a tour
    link: the wallet and the home tables look up own names only. (5) The pay slip and the postcards are real dialogs
    (focus in, kept in, Escape), and the bond and tour cards take the focus and close on Escape.
  - **Minor.** The last parcel just before the day turns still finishes, against its own day; the settlement note
    only when something was paid; two different rounds with one number are never mixed in a join, and letters join
    the same either way round; "Not now" from a second device never undoes a yes; a layer piece that throws while
    drawing draws nothing (`SlotGuard`); hearts and knacks are read out through one live region already on the page;
    `RESTORE_HASH` lives in `src/lib/passport-file.js`, so neither route file imports the other.
  - **For the owner.** The plot's "To let" cottage and `/home` show to every player with the flag off (as
    `docs/home.md` planned); the owner keeps them (2026-11-13). A garden tour link opened without the layer (a tester
    shared it with someone with no key) now says the garden opens with the Ministry's story, coming soon, instead of
    "to let", which read as broken. The economy trusts the device, as golf's own counters do: a hand-edited save could claim
    the chapters' and every past day's delivery coins; only a server-side check would stop that.
- **Milestone 3**: scoped (above), on `rpg-m3`. **Step 3.1 done (2026-11-13)**: Grade's merit in full (quests and
  chapters through the new `quest.finished` fact, filed by the device that finished them; each friendship step), Standing
  (`src/rpg/standing.js`), the Unlocks table (`src/rpg/unlocks.js`) and `progressOf` (`src/rpg/progress.js`), with the
  companion form dealing only from tiers the table has opened. `tests/rpg-progress.test.js` walks Grade 1 to 10 and
  checks each opening. No screen changed: the "opens at" labels arrive with the screens that show them (permits, 3.3).
- **Step 3.3, permits I: done (2026-11-14).** Mockups on the canvas, row 12; the owner chose the first permit picked
  by the player, prices in the economy (300, the Rangefinder 500) and the Ordnance Survey as a tap-to-open key. As
  built: the permits window at the Records Office after the appointment (slot `records.clerk`), Form P-7 signed,
  stamped and sealed, the permit as a foil document, the laminated wallet (sleeves at Grades 1, 3 and 6, swapping from
  the drawer); permits as Catalogue items of a new `permit` kind (step 3.2's first rows); the record's `permits` field
  with its rules; on the hole the slot `hole.tee` and main's aim guide (`src/lib/hole-aids.js`), with the engine's
  `worldCopy` for labels, so the layer only ever reads a copy of the world. The golden holes pass unchanged. Tests:
  `tests/rpg-permits.test.js`. Played through on a phone and a computer. Step 3.2's parts and gifts come with 3.5 and
  3.7, which use them.
