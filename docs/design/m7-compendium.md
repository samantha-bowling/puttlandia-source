# Ministry Permits, milestone 7: the Compendium

> **Reconciled 2026-11-14** with the other milestone designs in `docs/design/reconciliation.md`. Where this document
> and that one disagree, that one wins once the owner approves it.

Design for milestone 7 (`docs/rpg-milestones.md`): **dealt monthly chapters**, **the volume engine**, **champions as
epilogues** and **the compendium checks**. A design session's document (`docs/rpg-design-sessions.md`): no game
code, no strings, no device keys. Written 2026-11-14 against `main` at `7593dfb`, with `rpg-m3` read for step 3.1
(`src/rpg/standing.js`, `src/rpg/unlocks.js`, `src/rpg/progress.js`).

Mockups: the Design canvas **"Ministry Permits: the Compendium"** (a private design canvas). Row 1 is the look sheets, which
the owner reviews before the screens; rows 2 to 5 are the screens; the questions are on the sticky `askM7`.

This milestone is more system than screens, so most of this document is the engine: what is dealt, from what, with
which seed, what the owner adds by hand, what is derived and never stored, and what a test holds.

## 0. The owner's decisions (2026-11-14)

1. **The founding champions are new, hand-written people**, one per founding province (section 6.2 drafts them).
2. **Every player who finishes a champion's epilogue** gets the champion on the Clubhouse's honours board and walking the
   Big Loop as a visitor; matching the card adds the player's line beneath.
3. **Beating the card means par or better** on the championship (`bossFinish` silver, gold or holographic).
4. **Peregrine's traces stay in monthly chapters until the player finishes Volume One**, then drop: a dealt chapter may
   carry one trace line, shown only to a player whose Volume One is not yet filed (section 4.4, step 8).
5. **A month with no hero touch releases the dealt draft as it is.** The aim is never to need that: drafts are dealt
   and hero-touched well ahead, so there is always a backlog of finished chapters (section 4.7, "The backlog").

## 0a. Reconciled with the peer designs (2026-11-14)

Read against the merged or open designs of the other sessions (`docs/design/m3a-ground.md`, `m3b-customs.md`,
`m4-volume-one.md`, `m5-pastimes.md`, `m6-companions-conversations-desk.md`), at the owner's request, the same day.
What changed here, and why; the sections below are written to match.

| # | Found | Now |
| --- | --- | --- |
| R1 | The hero touch sat in a slot the layer filled in the surveyor's office; milestone 6 rules that **the desk never imports `src/rpg/`** and (its section 4.2, as merged) shows a province's dealt chapter in **the province's own entry on Places**, since a province is approved as one whole entry; Story keeps the volume, the lines and the ballot. Milestone 3a counts papers on main's side (`papersOf`) from a list of chapter marks, which cannot come from inside the layer either | The dealer, its lists and `PACKS` are **shared, pure code on main's side**, `src/lib/chapters/`, as `province-kit.js` is. The hero touch is a tab in the province's own entry on the desk's Places area (section 4.7), plain desk code reading `src/lib/chapters/`, so it needs no slot; milestone 6's `surveyor.pack` slot stays free for anything the layer adds to that entry. `volumeReport` reaches Story's Volume tab through milestone 6's `surveyor.story` slot (section 5.6). The layer reads `src/lib/chapters/` to build quests; main's side reads it for papers |
| R2 | My "scenes at a district spot" duplicated milestone 3b's spot signs, `district.spot.*` slots, `walkToSpot` and `reached` | A dealt chapter's scene at a spot plays in 3b's `district.spot.<district>.<spot>` slot; its pink dot is 3b's `setActivities` place `"<district>:<spot>"`. The quest engine's only addition is `sceneAt` matching `at.spot`. No new fact field |
| R3 | My `ifStory` line variant duplicated milestone 4's scene line chosen by an earlier choice (`by: { choice, lines }`) | One mechanism: 4's `by` gains a second form, `by: { story: "<mark>", lines: { has, not } }` (section 4.6) |
| R4 | I added a `volume:<id>` mark; milestone 4's finale already marks `volume-one:filed` | **A volume is finished when its finale's own `finish.mark` is in the Ledger.** No second mark. The Peregrine rule reads `volume-one:filed` |
| R5 | Milestone 4 hands milestone 7 **the one who welcomes**: meeting each new delegate at the Welcome Gate, and welcoming a resident who moves into Puttington | Designed: section 4.11 |
| R6 | Milestone 3a hands milestone 7 a dealt province's **delegate, flavour permit** and (with its shared `Crest`) its **crest** | Designed: section 4.10. The delegate is the greeter, as 3a's rule for the founding four |
| R7 | Milestone 6 leaves to milestone 7 the register's "or beat a champion" label, and counts volumes finished from story marks | Section 6.4 and build step 11: the label gains its words when `championsOf` lands; `progressOf().volumes` reads `volumesDone` from `VOLUMES` |
| R8 | The owner's half-done hero lines need somewhere to wait between sittings | A `DeskMark` kind `chapter`, admin-only, never read by the game (section 4.7), added to milestone 6's admin table as A10 |
| R9 | My resolutions and milestone 5's favours are the same thing: something asked, the fact that settles it, and the rule that it can happen soon | **One list of asks**, `src/rpg/asks.js`, read by both (section 4.4) |
| R10 | Milestone 5 deals a generated province's six fish and its dealt view moment from the province id at run time; a seeded pick from a growing list changes, which the monthly-provinces rule forbids | The pack's reserved `fish` and `photos` fields are dealt at approval by this dealer, **using milestone 5's lists and rules**, and stored as positions; milestone 5 reads them from the pack (section 4.10; a proposed change to `m5-pastimes.md` 2.10 and 3.3) |
| R11 | Reuse rather than build: 3a's scorecard strip (`Card.jsx`), paperwork sounds (`playPaper(kind)`), `Crest`; 4's Legation scene slot (`business.scene.world.legation`) and Census Book; 5's `pickPlaces`, `setPlaced`, `placesOpenTo`; 6's Lines editor and "Ask for help" | Sections 12 and 15 |
| R12 | No list of models, props and art; the busiest screen not checked at 360 by 740 | Section 14a; the canvas's `MonFolio360` |

## 1. What milestone 7 is

Volume One is written by hand (milestone 4). Everything after it is either **a volume** (twice a year, hand-written,
preproduced and checked) or **a monthly chapter** (one per province, dealt at approval with one hero touch from the
owner). Milestone 7 builds the machinery that makes both safe to keep doing for years: a form every volume fills in,
an engine that runs any volume in that form, a dealer that writes a province's chapter from append-only lists, an
epilogue for each province's champion, and a set of checks that fail before a player could ever see drift.

**What it is not.** It writes no volume (Volume One is milestone 4, Volume Two milestone 8). It does not build the
delegates or the Legation's talking (milestone 3, step 3.6), the desk's story area (milestone 6), or any pastime
(milestone 5). Where a beat needs one of those, the deal only uses what is built on the day it deals (section 4.4).

**Three rules that shape everything below.**

1. **Dealt once, stored as positions, never dealt again.** As `dealKit` does (`src/lib/province-kit.js`): a released
   chapter never changes, because friendships and story marks are filed against it.
2. **Derived, never stored.** A volume's state, a chapter's clues, the champions beaten: all worked out from the
   quests' progress, the Ledger's story marks and world progress. Milestone 7 adds **no save field and no device
   key**.
3. **Stories end when they end.** An epilogue closes a story in one letter and one scene. Nothing in this milestone
   starts a thread that has to be kept going.

## 2. What the code already gives

| Built | Where | Used for |
| --- | --- | --- |
| Quests as plain data, a pure engine (`advance`, `choose`, `seeScene`, `startGiven`, `sceneAt`, `offersFor`, `docketOf`), `MAX_OPEN` 3 | `src/rpg/quests/engine.js` | Every chapter, volume or dealt, is a quest in this shape |
| The quest checks (`validateQuest`), incl. "golf names a non-golf way" | `src/rpg/quests/validate.js` | Run over every built chapter and epilogue |
| Storylets cast by seed (`castStorylet`, `errandsOn`) | `src/rpg/quests/storylets.js` | The pattern the beat cards follow |
| The kind `champion` already in `QUEST_KINDS` | `src/rpg/quests/engine.js` | The epilogue's kind |
| Story marks, kept forever, joined by union (`markStory`, `hasStory`), capped at `MAX_STORY` 600 | `src/lib/ledger.js` | Chapters counted (each chapter's `finish.mark`, as today), volumes filed, "I was there" |
| A province kit dealt once (`dealKit`, `cleanKit`, `KIT_THEMES`) | `src/lib/province-kit.js` | The dealer's model, and the theme it deals from |
| Approved terrain, one append-only line each, with its month | `src/lib/approved-terrain.js`, `src/lib/surveyor.js` (`terrainLine`) | The order packs are dealt in, and the office that approves them |
| Eleven built-in frontier provinces, and their theme (`districtTheme`) | `src/lib/world.js` (`FRONTIER`), `src/game/district-generate.js` | Need dealt chapters too (section 4.8) |
| A generated district's places (`GENERATED_SPOTS`: landmark, kiosk, green; or `district.spots`) | `src/lib/story-places.js` | Where each beat happens |
| A generated district's people (stands: kiosk keeper, greeter, custodian, locals) and their temperaments | `src/game/district-cast.js`, `src/lib/story-roles.js`, `src/people/web.js` | Who each beat casts |
| The championships: `<province>:boss`, `BOSS_PAR` 5, `bossFinish`, `championFinishes`, the Trophy Cabinet | `src/lib/world.js`, `src/lib/world-progress.js`, `src/components/game/TrophyCabinet.jsx` | The champion's card is this hole |
| `welcomed` (presence), the Welcome Gate, `borderNews`, the Legation | `src/lib/world-progress.js`, `src/lib/border-news.js`, `Legation.jsx` | The visa stamp; arrival news |
| Standing, Unlocks (Royal: Grade 15 or `champions: 1`), `progressOf` with `champions: 0` waiting | `src/rpg/standing.js`, `src/rpg/unlocks.js`, `src/rpg/progress.js` (on `rpg-m3`) | Champions beaten fill it |
| The Census Book (`censusOf`, `COUNTED_BY_MARK`), the passport, the visa page, `InkStamp`, `SceneCard`, letters | `src/rpg/census.js`, `src/rpg/ui/` | The player's side |
| Voice rules | `src/dialogue/voice.js` | Every line, dealt or written |

## 3. The look: the real objects

Each part of this milestone is dressed as the thing someone in that job would really hold (`docs/rpg-design-sessions.md`
4a). Row 1 of the canvas has one look sheet per object.

| Part | The real object | Materials and print | Type | Signature gesture | Why |
| --- | --- | --- | --- | --- | --- |
| **A dealt chapter** | **A monthly part**: the paper-wrapped instalment a Victorian serial came out in, one a month, numbered | Tinted wrapper paper (each province's own colour, from its palette), a wood-engraving style cover plate in pen line, a price line ("Free to Enumerators of the Crown"), a contents panel, brown string with a knot, a Post Office label | Newsreader for the wrapper's print, Courier Prime for the part number and label, Caveat for the archivist's pencilled note | **The string is pulled and the wrapper opens** (one tug, the knot gives) | A province arrives monthly, like a serial: the object says "one more instalment of an ongoing record", never "content drop" |
| **The delegate's postcard** | A picture postcard posted from outside the map | Card stock, a printed view in pen line, a stamp in the province's colours, a postmark ("Posted beyond the frontier"), a message side in the delegate's hand | Caveat for the message, Courier Prime for the postmark, Newsreader for the printed caption | **Turned over** to the message side | Already a shared object (the postcards); the delegate writes "from where they are, so it reads true" (compendium 3a) |
| **A champion's epilogue** | A **signed scorecard** in a frame, a **cabinet-card portrait** (sepia studio photograph mounted on card, with the studio's imprint), and the **club honours board** | Card with ruled boxes and a pencil score; sepia photo, gilt edge, mount board; dark varnished wood with gilt lettering | Courier Prime for the card's printed boxes, Caveat for the pencilled score and signature, Newsreader small caps in gold for the board | **The gilt letters are painted on** the board, one line | The championship is golf; its champion is a person with a past. The honours board is where a club's past lives |
| **A volume** | A **cloth-bound book**: gold-stamped spine, marbled endpapers, a frontispiece plate, a colophon ("Here ends Volume One") | Book cloth in the volume's colour, gold foil, marbled paper, ribbon | Newsreader (title page, colophon), DynaPuff only on game keys | **The book closes and slides onto the shelf** | A volume ends; a finished book on a shelf is an ending you can see and go back to |
| **The office's deal and checks** (owner only) | A **galley proof**: a long proof sheet with a proof-reader's marks in the margin | Newsprint, red pencil, rubber "PASSED FOR PRESS" stamp | Courier Prime for the proof, Caveat for the marks | **"Passed for press" stamped** on the galley when every check is green | The owner's 20 to 30 minutes is a proof-read; the checks are the proof-reader's marks |

Palette: from `src/design/tokens.js` only (ink `#1F1B4D`, paper `#FFF8E7`, sun `#FFC533`/`#D99700`, pink `#CC2A5C`,
mint `#BDF0DC`/`#087A56`, sky `#CFE6FF`, lilac `#E5DCFF`, newsprint `#F5EEDB`, pen blue `#2A3F8F`, sepia `#6B4A2B`),
plus each province's own palette for its wrapper and stamp (from `province.theme`, contrast-checked: a wrapper colour
that fails 4.5 to 1 against ink is darkened or lightened by the build until it passes, never chosen by hand). Gold for
gilt is drawn as art (an SVG with a spoken name), not a new token.

## 4. Dealt monthly chapters: the engine

### 4.1 What is dealt

One **pack** per province (rpg-design 11.1). Milestone 7 deals and stores the parts the story needs; other parts of a
pack are reserved fields filled by the milestones that own them.

| Pack part | Dealt in milestone 7? | From | Stored as |
| --- | --- | --- | --- |
| **The almanac**: custom, odd thing, pride, weather saying, keepsake | Yes | `ALMANAC[theme]` | Five positions |
| **The chapter**: five beats, cast, places, trouble, resolution, title, Fold, trace | Yes | Beat cards, `TROUBLES`, `RESOLUTIONS`, `TITLES`, the district's spots and cast | Positions and stand ids |
| **The delegate's postcard** | Yes | `POSTCARDS[theme]` plus the almanac's odd thing | Positions |
| **The champion** | Yes | The district's cast, `CHAMPION_TALES` | A stand id, a year, positions |
| **The hero lines** | Written by the owner at approval | The office (section 4.7) | String keys, by rule (section 4.7) |
| The delegate (who they are) | No: milestone 3, step 3.6 | | Field reserved: `delegate` |
| The flavour permit, the Provincial companion, the fish table, photo subjects | No: milestones 3, 5, 6 | | Fields reserved: `permit`, `companion`, `fish`, `photos` |

**Where packs live** (reconciled, R1). Dealt packs are plain data on main's side, **`src/lib/chapters/packs.js`**,
`PACKS`: one entry per province by its id, append only, in the order the provinces were approved, beside (never inside)
`src/lib/approved-terrain.js`. The dealer and its lists are main's side too (`src/lib/chapters/`), pure, as
`province-kit.js` is, so the owner's desk (which never imports the layer) can deal and show a pack, and `papersOf`
(milestone 3a, main's side) can count chapter marks. The layer reads them to build quests; nothing in
`src/lib/chapters/` imports `src/rpg/`. The founding four's packs stay hand-written in `src/rpg/provinces/`
(milestone 3a); one `cleanPack` (shared) reads both shapes. The desk writes **two lines** in its ready-made message to
the Base44 agent: the terrain line (as today) and the pack line.

### 4.2 From what

All of these are data in `src/lib/chapters/` (main's side, R1), **append only** (a stored pack points into them by position),
every word a string key, every line checked by the voice rules, every entry reviewed by the owner before it is used
(the lists are the house voice the hero touch starts from).

| List | Per | What an entry is | Written by |
| --- | --- | --- | --- |
| `ALMANAC[theme].customs` | Kit theme (`KIT_THEMES`, 15 today) | A custom in a line, the place kind it happens at, and its verb (`judge`, `count`, `name`, `toast`, `ring`, `race`...). At least 6 per theme | The build session, in the house voice; the owner reads them through once |
| `ALMANAC[theme].oddities`, `.prides`, `.sayings`, `.keepsakes` | Kit theme | A word or a line; a keepsake is a Catalogue keepsake id (`docs/economy.md`, kind `keepsake`) | The same |
| `BEAT_CARDS` | Beat | A scene template (section 4.4): what it needs (a role, a temperament, a place kind), its steps with slots, its lines | The same |
| `TROUBLES` | The game | `lost`, `stuck`, `dispute`, `short`, `misunderstanding` (compendium 3a) | Fixed by this design |
| `RESOLUTIONS` | The game | `find`, `fix`, `mediate`, `gather`, `deliver`, `perform`, each a recipe of **asks** (`src/rpg/asks.js`, shared with milestone 5's favours, R9) | This design (section 4.4) |
| `TITLES` | Trouble kind | A chapter title template: "In Which {you} Is Asked to Hold a Very Long Stick" | The build session |
| `POSTCARDS[theme]` | Kit theme | Three lines: who they are, what home is like, one thing to look for (`{oddity}`) | The build session |
| `CHAMPION_TALES` | The game | How they won, what they kept, why they're ready to hand it on: three lines with slots | The build session |

### 4.3 With which seed

The same pattern as the kit (`KIT|<asset>|<theme>|<round>`), one seed per beat so the owner can deal one beat again
without touching the others:

```
CHAPTER|<province id>|<theme>|almanac|<round>
CHAPTER|<province id>|<theme>|<beat>|<round>        beat: arrive, meet, custom, trouble, counted
CHAPTER|<province id>|<theme>|champion|<round>
CHAPTER|<province id>|<theme>|postcard|<round>
```

Through `createSeededRng` (`src/game/rng.js`), so the same inputs give the same deal on every machine. `round` starts
at 0 and goes up by one each time the owner asks to deal that part again. **Rounds are never stored**: only the
positions the final deal chose. A test grows every list after a pack's approval and checks that its built quest does
not change (section 8, H3).

### 4.4 The deal, step by step

`dealChapter({ province, theme, district, cast, before, built, rounds })`, pure, in `src/lib/chapters/deal.js`:

- `district`: `districtFor(province)`, for its spots (`spotsFor`).
- `cast`: its people with their roles and temperaments (`rolesFor`, the web's temperaments).
- `before`: every pack already in `PACKS`, in order, for the variety rules.
- `built`: the pastimes and features built on the day it deals (`deliveries` today; `fishing`, `gnomes`, `postcards`,
  `rides` as milestone 5 lands). A resolution that needs a pastime not yet built is never dealt.

In order:

1. **Almanac.** A custom not used before in this theme (rule V2), then an odd thing, a pride, a saying and a keepsake.
2. **Trouble.** A trouble kind not dealt in the last three packs (V1). It leans on the custom: a custom whose verb is
   `count` or `name` prefers `misunderstanding` and `lost`; `judge` prefers `dispute`; `toast` and `ring` prefer
   `short`. Leaning is a weight, never a rule, so V1 can always be kept.
3. **Resolution.** One the trouble allows and not the same as the last pack's (V3):

   | Trouble | Resolutions it allows |
   | --- | --- |
   | `lost` | `find`, `gather`, `deliver` |
   | `stuck` | `fix`, `deliver` |
   | `dispute` | `mediate`, `perform` |
   | `short` | `gather`, `deliver`, `perform` |
   | `misunderstanding` | `perform`, `mediate` |

   **Asks** (R9): every resolution is built from asks, the same list milestone 5's favours use (`src/rpg/asks.js`):
   an ask is `{ kind, subject, fact, check, possible }`: a view (`photo.taken`), a fish (`pastime.finished` at a
   water), a crop picked (`item.used`), a parcel carried level (a delivery), a gnome's whereabouts (`item.found`), a
   word with someone's tie (`town.talked`), a thing fetched from a Puttington business (`town.visited`), a thing found
   at a spot (`item.found` on a thing milestone 5's `setPlaced` stands there, its spot from `pickPlaces`), a small
   choice (`dialogue.chose`). `possible` is milestone 5's rule (only what can happen within the week: season and
   forecast), checked at the deal for the dealt subject and again at run time, swapping to the ask's any-time subject
   if the forecast turns. The deal stores the ask's position and subject, never the check.
4. **Cast** by temperament (compendium 3a): the troubled one from the locals (the prickly one has the dispute, the
   shy one the lost thing, the sunny one is short of something for a celebration, the proper one is stuck, mischief
   has the misunderstanding); the greeter and custodian by their roles; a second local for a `mediate` or `gather`. If
   no local has the leaning temperament, the first local in stand order is cast: a dealt chapter can always be cast,
   because every district meets the story-roles baseline (`BASELINE_ROLES`).
5. **Places**: the custom at the spot its almanac entry asks for (a kind in `BASELINE` unless the district declares
   more); the trouble at another spot where there is one. A generated district has three spots (landmark, kiosk,
   green), so the custom takes one and the trouble another.
6. **Beat cards**, one per beat, each a card whose needs the cast and places meet, dealt by its beat's seed.
7. **Fold** (V4): about one chapter in four, never two in a row. Forced when the last three had none; otherwise one
   chance in four, and never when the last had him. Fold's card replaces the custom card ("Inspector Fold has a
   proposal for the custom"); the town keeps the custom.
8. **Traces**, each one line in the Counted beat, never a clue any finale needs:
   - **Peregrine's** (owner, 2026-11-14): one line dealt from `PEREGRINE_TRACES` (a tally mark on a jetty, a dropped
     pencil, "Back presently. P." on a bench), shown only to a player who has not yet filed Volume One (a `by: { story:
     "volume-one:filed" }` line, section 4.6). Once they finish it, the line is simply gone from every monthly chapter for them:
     his story ended, so nothing replaces it. A trace never names him (only "P."), never says where he is, and never
     counts toward Volume One's clues, so the finale stays the four founding chapters' (`docs/volumes/volume-one.md` 4).
   - **A running volume's**: when a later volume declares open trace slots (section 5.4), a chapter dealt while it
     runs may carry one instead.
9. **Title**: a template for the trouble kind, its slots filled from the deal.
10. **Postcard**: three lines from the theme's list, with the odd thing in the third.
11. **Champion** (section 6.2).

The result is a pack: positions and stand ids, nothing else (shape in section 7).

### 4.5 The variety rules (each a test over the whole `PACKS` list)

- **V1** No trouble kind within three packs of the last one of the same kind.
- **V2** No custom used twice within a theme.
- **V3** No two packs in a row resolved the same way.
- **V4** Fold in no two packs in a row, and in at least one of any four in a row.
- **V5** No two packs in a row with the same chapter title template.
- **V6** No champion tale used twice in a row.

Founding chapters are hand-written and not in `PACKS`; the rules count dealt packs only.

### 4.6 From a pack to a quest

`chapterQuest(pack)` in `src/rpg/compendium/build.js` (the layer) turns a stored pack into a quest in the engine's
shape (`src/rpg/quests/engine.js`), every time it is needed, never stored:

- **id** `chapter-<province id>` (`chapter-cinder-parish`, `chapter-x-<asset id>`). **kind** `chapter`. **start**
  `letter`: begun by opening its part at the Post Office (section 4.9). **giver** the greeter.
- **requires** `{ done: ["prologue"], open: "<province id>" }`: the prologue finished, and the province open to this
  player by stars, papers or presence (`requires.open` is new: section 9, step 5).
- **page**: the title page (the dealt title and one narrator paragraph from the Arrive card). The narrator's word for
  the player is the slot `{you}`: "the newcomer" until `volume-one:filed`, then "the Enumerator" (milestone 4's
  afterwards: later lines use the title; Volume One's own lines stay as written).
- **Lines by story** (R3): milestone 4 adds a scene line chosen by an earlier choice,
  `{ who, key, by: { choice, lines } }`. Its second form, added here: `by: { story: "<mark>", lines: { has, not } }`,
  the line for a player who has the mark and for one who has not; either may be `null`, which leaves the line out
  (allowed only in this form, and only on a trace or flourish line a card marks `optional`, so a chapter's length
  changes by a line at most). The Peregrine trace is `by: { story: "volume-one:filed", lines: { has: null, not: <trace> } }`.
- **Scenes at a district spot** (R2) play in milestone 3b's `district.spot.<district>.<spot>` slot; a step's place is
  `at: { district, spot }` (spot ids from `spotsFor`), and `sceneAt` matches `at.spot` beside `at.building`. Its pink
  dot is 3b's cue place `"<district>:<spot>"` (`setActivities`). A scene at a shop uses the business's own
  `business.scene.<district>.<building>` slot, as the Atoll's chapter does.
- **steps**, with ids fixed by the cards (a card's step ids are part of the card, append only):

  | Beat | Steps (ids) | Typically |
  | --- | --- | --- |
  | Arrive | `arrive` | `car.arrived { place: <province> }` (or the coach setting the car down, which reports the same) |
  | Meet | `greet`, `meet` | Talk to the greeter; a scene with the custodian at the custom's spot |
  | The Custom | `custom` | A scene at the custom's spot, ending in a choice of two (how the player takes part); the reply is remembered |
  | The Trouble | `trouble`, then the resolution's steps (`find`, `fix`, `ask`, `fetch`, `bring`, `side`...) | Talks, visits, a drive back to Puttington and out again, a scene |
  | Counted | `counted` | A scene at the custom's spot, then the closing page |

- **finish** `{ mark: "chapter:<province id>", page: [...] }`. The mark is what the Census Book, Standing and travel
  papers read. One list, `chapterMarks()` in `src/lib/chapters/marks.js` (main's side): Volume One's founding marks
  (milestone 4's `volume-one:atoll`, `:fondant`, `:canton`, `:dairy`) plus `chapter:<province>` for every pack.
  `papersOf` (milestone 3a), `COUNTED_BY_MARK` (the Census Book) and Standing's `MARK_OF` all read it.
- **Coins** 300, the bottom of the band chapters pay (`docs/economy.md`: 300 to 500), as one rule in
  `src/economy/sources.js` for every id `chapter-<province in PACKS>`, so the claim list grows with `PACKS` and a
  made-up id pays nothing. **Merit** 100, as any chapter (rpg-design 5.2).
- **Golf**: no step asks for a stroke. Each beat card is checked with `validateQuest`, and the walker (section 8, B)
  finishes every chapter without one.

**Budget** (compendium 5, 20 to 40 minutes): five beats come to about 9 to 12 steps and 450 to 700 words. The budget
check (section 8, G1) holds every built chapter to it.

**A worked example** (the shape, not final words; the canvas uses it throughout): **Kettle Lakes**, an invented monthly arrival for 1 December, theme `woodland`, kit-dealt championship "The Woodpile Inquiry", the twelfth pack (after the eleven built-in frontier provinces), so its part is No. 12 and its hero keys `ch12*`.

| | Dealt |
| --- | --- |
| Custom | "Nobody toasts a marshmallow until the eldest camper has told the story of the first one." (verb `toast`, at the green) |
| Odd thing | A marshmallow that has never been toasted, kept under glass at the kiosk |
| Trouble, resolution | `short`: the story-teller has lost their voice the night of the toast; `gather` |
| Cast | The greeter on the green (sunny); the custodian by the landmark (proper, keeps the glass dome); a shy local who knows the story but has never told it |
| Title | "In Which the Newcomer Is Asked to Hold a Very Long Stick" |
| Beats | Arrive at the lake road; meet the greeter; the custom at the green (choice: hold the stick, or hold the story-teller's tea); the trouble (ask three people for a line of the story each, `all`); the shy local tells it, the player's choice remembered; counted |
| Fold | No (the last pack had him) |
| Champion | The custodian (the Keeper of the Dome), since 1971, tale `steady-hands`; their card stands on The Woodpile Inquiry |

### 4.7 The hero touch: the owner's 20 to 30 minutes

On the owner's desk (`/surveyor`), in the province's own entry on the **Places** area, in its
**chapter** tab beside the terrain and the kit (R1, as milestone 6's section 4.2 places it), the chapter shows as a **galley proof** (look sheet 5), beside the terrain's kit. It is main's code reading
`src/lib/chapters/` and the voice rules (`src/dialogue/voice.js`), never the layer. Its lock is the desk's: every read
behind it is admin-only (milestone 6, section 7), and the page hiding itself is a courtesy.

- **Work in progress** (R8): the per-part rounds and the hero lines being written are kept as a `DeskMark` of kind
  `chapter` (key the province id; admin-only rules; the game never reads `DeskMark`), so a hero touch can be done over
  several sittings and devices. Only the ready-made message carries them into the game, as code. Milestone 6's admin
  table gains a row: **A10**, write a chapter mark, `DeskMark` kind `chapter`, admin only; a bad actor's write is refused,
  and would reach no player if it were not.
- **What the galley can check** in the owner's browser (shared code only): voices, canon, variety (V1 to V6), the
  district's needs (`spotsFor`, `rolesFor`), and the budget estimate from the cards' word counts. **Plays through**
  (the walker, `validateQuest`) needs the layer's engine, so the galley shows it as a pending mark, "Played through by
  the tests when committed", and the tests hold it (section 8, B6, H4).
- **Ask for help** (milestone 6's prompt packs): the chapter tab's pack carries the dealt draft and the voice rules and
  asks for two more alternatives per hero slot, for the owner to paste back and edit. Never sent anywhere by the game.

1. **Read the galley.** The dealt chapter, beat by beat, in the house voice: the title, the custom, each resident's
   first line, every scene. The margin carries the checks (section 8) as proof-reader's marks: a tick for each that
   passes, a red ring and a plain sentence for any that fails.
2. **Deal one part again.** Any beat, the almanac, the champion or the postcard: its round goes up by one. Only that
   part changes.
3. **The hero slots.** Three, as compendium 3a sets them:
   - **The custom**, in a line.
   - **One line for each resident** (the district's people; about five or six).
   - **One beat, rewritten** (optional): its lines, not its steps.

   Each slot shows the dealt draft and **two or three alternatives in the house voice**, drawn from the same
   almanac or card list (the next entries the deal would have chosen, so nothing is invented on the spot; no AI call
   in the game). The owner picks one, edits it, or writes her own, in **milestone 6's Lines editor** (one line editor
   for the desk: the voice rules run on every keystroke and say in a sentence what a line breaks: too long for a
   bubble, a tipping word, cheek where the speaker is never cheeky).
4. **Passed for press.** When every check passes, the desk stamps the galley and writes the ready-made message for
   the Base44 agent: the terrain line, the pack line, and the hero lines as a block for `src/lib/strings.js` under the
   province's keys.

**Hero line keys**, by rule, so they never collide: `ch<n>` and a part name, where `<n>` is the pack's place in
`PACKS` from 1 (`ch12Custom`, `ch12Line3`, `ch12BeatTrouble2`). A pack with hero lines carries `hero: { custom: true,
lines: [stand ids], beat: "<beat>" | null }`: which parts are the owner's, so the built quest uses her keys there and
the dealt ones elsewhere. A test holds that every key a pack's hero names exists in `strings.js`.

**Budget**: reading 6 to 8 minutes, the custom 3, six resident lines 10 to 12, one beat 5: about 25 minutes. With the
alternatives in front of her, it is choosing and nudging more than writing.

**If it is not done** (owner, 2026-11-14): the dealt draft releases as it is. It is complete and has passed every
check, so it is a whole chapter, only without the owner's own lines. A pack's hero lines can be added any time up to
the 24th of the month before it arrives (the day its postcard goes out); from then on the chapter is final, hero lines
or not, and the golden fixture pins its words as well as its shape.

**The backlog** (owner, 2026-11-14): the aim is that no month ever needs the fallback. A pack is dealt the day its
terrain is approved, which is months before it arrives (the release queue gives each approval the next free month), so
the Places area keeps a **galley tray**: every dealt pack waiting for release, oldest first, each marked "hero touch done"
or "draft". The tab's opening lines say how far ahead finished chapters run ("Hero-touched through March. Drafts for
April and May."), the way `bookStanding` says how far ahead the hole book runs, and turns pink when the next arrival
within six weeks is still a draft. Working through the tray is the owner's monthly 25 minutes, done whenever suits,
several at a sitting if she likes. Before the layer's release, the tray holds the eleven built-in frontier provinces
and every terrain already approved.

### 4.8 The provinces already in the code, and the fairs

- **The eleven built-in frontier provinces** (`FRONTIER` in `src/lib/world.js`: Cinder Parish to Chrome Commons) have
  districts and casts but no chapters. Without them, a story-only player past the founding four has papers but no
  chapters to earn more. They are dealt in milestone 7 (build step 8), in frontier order, and hero-touched in batches
  before the release (about 11 x 25 minutes, four or five hours over a few sittings). Two need extra care at their
  read-through: **the Far Shore** (Easter Island terrain) and **Blossom Prefecture** (medieval Japan terrain). Their
  customs come only from the theme's ordinary almanac (no rites, nothing sacred, no borrowed ceremony); the galley
  marks both "read with care" in the galley.
- **The season's fairs** get no chapter. A fair is the town's life, a new province every year: a chapter a year would
  either repeat or pile up. Its championship and stamps stay golf's, as today.

### 4.9 Where a dealt chapter meets the player

- **It opens the day its province docks** at the Welcome Gate, for everyone with the layer on and the prologue done,
  and **never closes**. After the month, a latecomer gets the delegate's prelude at the Legation (monthly-provinces,
  third round), and the chapter waits until the province is open to them.
- **The part comes to the Post Office.** A dealt chapter begins by opening its part (`start: "letter"`): the wrapped
  instalment in the Post Office's pigeonholes. **At most one monthly part is open at a time**: opening a second waits
  until the first is counted ("One part at a time. The archivist insists."). This keeps the Docket's three places for
  a chapter and the day's errands, since a chapter can never be set aside and a player back after five months would
  otherwise have five.
- **A part's number** is its pack's place in `PACKS`, the same for everyone ("Monthly Part No. 12", "Chapter the
  Twelfth"). The eleven built-in frontier provinces are Nos. 1 to 11; they have no arrival day, so each one's part
  comes to the pigeonhole the day its province opens for the player (by stars or papers), with no postcard before it.
- **The delegate's postcard** comes a week before (from the 24th of the month before, UTC), with the pink dot on the
  Post Office (`setActivities("rpg", ...)`). Read or not, it never blocks anything.
- **What it pays and marks**: 300 coins and 100 merit; the province's folio in the Census Book with its COUNTED stamp;
  the keepsake from the almanac for the garden; Standing's chapter points; one more set of travel papers.
- **Presence** stays cosmetic (monthly-provinces): the visa stamp and "welcomed in person" on the folio, and nothing
  else.

### 4.10 The rest of a dealt pack: delegate, flavour permit, crest, fish and views (R6, R10)

| Part | Rule | From | Stored |
| --- | --- | --- | --- |
| **Delegate** | The province's greeter, as milestone 3a decides for the founding four: already a person (`local:<province>:greeter`), already where visitors arrive. Listed at the Legation with the delegations, visits Puttington in the visitor rotation (monthly-provinces, third round), writes the postcard | The district's cast | Nothing new: the greeter's stand id is already the pack's `cast.greeter` |
| **Flavour permit** (at Freeholder) | A drawing-only effect in the province's spirit, built from the mechanisms milestone 3a's step 10 makes for the founding four (the cup dressed, the flag dressed, a cheer from the scenery, a trail tinted), never reaching physics | `FLAVOURS[theme]`: `{ id, effect, params, name, does }`, at least three a theme, append only; named "The {theme word} {noun}" ("The Woodpile Salute") from the kit's own words | A position |
| **Crest** (Standing) | Milestone 3a's shared `Crest`: four quarters and a crown in the province's tincture with a charge | `CRESTS[theme]`: a charge (a small engraved emblem, drawn once per entry: an acorn, a kettle, a lantern), tincture from the province's palette, contrast-checked | A position |
| **Fish** (where its district has water) | Milestone 5's six, by its rules (2.10: bodies, names from the two word lists, conditions, rhythms, Hazard-voice notes) | Milestone 5's lists | Positions, so a released province's fish never change |
| **Views** | Milestone 5's dealt moment for a generated province (its landmark at a dealt hour, or in its commonest weather, 3.3) | Milestone 5's rule | Positions |

### 4.11 The one who welcomes (R5, from milestone 4's afterwards)

Once Volume One is filed (`volume-one:filed`), the Enumerator welcomes newcomers. Both are optional storylets on the
existing engine, neither expires, neither pays coins (merit as a quest, 20), and both start friendships the ordinary
way (talking):

- **Welcoming a delegate** (`welcome-<province>`, kind `interlude`, start `talk`, giver the delegate, `requires:
  { story: "volume-one:filed" }`, a new requirement kind: a story mark): offered from the day the province arrives,
  forever, at the Legation through milestone 4's scene slot (`business.scene.world.legation`). One scene: the delegate,
  a little formal; the Enumerator gives the Ministry's welcome, a choice of three ("Welcome to Puttlandia." / "You'll
  want the Post Office. Everyone does." / "We've been expecting you. The Ministry has a form."); the delegate's reply
  in their temperament. Dealt with the pack from `WELCOME_CARDS` (append only), two lines and the reply by temperament.
  The built-in frontier provinces' delegates are welcomed too (they have no arrival day, so offered once the province is
  open to the player).
- **Welcoming a new resident** (`welcome-resident`, a storylet): when the Chronicle moves someone into Puttington
  (`chronicle.arrived`, through `ledgerFacts`), for a player with `volume-one:filed`, the resident's bubble carries the
  layer's mark for that week; talking to them begins it: one exchange, their temperament's line, the Enumerator's
  welcome, the Census Book's Puttington folio gains them. Cast by a new slot source, `from: "arrivals"` (the residents
  the Chronicle says arrived in the last seven days and still live in town, `src/rpg/quests/storylets.js`), so a
  resident who moves on is never offered. Templates by temperament, three wordings each.

## 5. The volume engine

### 5.1 The form

Every volume is one data file, `src/rpg/compendium/volumes/<id>.js`, in the form compendium 3 sets out, with five
additions this design needs (marked **new**). Plain data, like a quest.

| Field | Holds | Checked |
| --- | --- | --- |
| `id`, `number`, `title` | `volume-one`, 1, a string key | id unique; number = place in `VOLUMES` + 1 |
| `question`, `answer`, `feeling` | String keys (`answer` never shown before the finale) | Keys exist; answer's words appear in no line before the finale |
| `kind` **new** | `launch`, `blossom` or `harvest` | Matches its `opens` date's season |
| `opens` **new** | `{ on: "YYYY-MM-DD" }` (UTC), or `null` for Volume One (open from release) | A second Saturday of March or September; clear of the 1st, the ballot week (8th to 15th), the shop day (16th) and the car show's last weekend |
| `opensWhen` | An unlock rule: `{ volume: "<id before>" }` plus anything else | Valid rule; the volume before exists |
| `cast` | `[{ key, role }]` | Every key in the registry and permanent (section 8, D) |
| `chapters` | `[{ quest, province, required, beat }]`: quest ids in `src/rpg/quests/data.js` | Every quest exists, is a `chapter`, `finish.mark` set |
| `clues` | `[{ id, quest, step?, reveals, points: [answer ids] }]` | Each in its chapter; steps exist |
| `traceSlots` **new** | `[{ id, reveals }]`: optional lines a dealt chapter may carry while the volume runs | Never named by `finale.opensWhen` |
| `finale` | `{ quest, opensWhen, hintWhen? }`: quest id; an unlock rule over chapters and clues. **Its quest's `finish.mark` is the volume's "finished"** (R4: Volume One's is `volume-one:filed`) | Reachable in any order (section 8, B); the finale quest has a `finish.mark` |
| `tentpole` | `{ quest, live: { rule, stamp, keepsake } }`: the chapter at the middle, and its dated live day | `live.rule` names a day from the calendar; rewards cosmetic only |
| `afterwards` | `{ title, view, letters, storylets, relations }` (5.4) | Through the lens and the player's own view only |
| `rewards` | Coins (claim ids), keepsakes, stamps, merit: rows in the economy | Every id in the Catalogue or `QUEST_REWARDS` |
| `bureaucrat` | Optional: Fold's scheme, where it shows, how it fails | String keys exist |
| `landmark` | One of `TOWN.landmarks` | Exists; no two volumes share one |
| `readThrough` **new** | `{ by, on: "YYYY-MM-DD" }`: the read-through signed off (compendium 4, step 7) | Required before `opens.on`; a volume without it never opens |

`VOLUMES` (`src/rpg/compendium/volumes/index.js`) lists them in order, append only.

### 5.2 Volume One, in the form

Volume One is already quests (`prologue`, `atoll`, and milestone 4's three chapters and finale). Its volume file
**names those quests by id and changes none of them**, so nobody's progress moves. Its `opens` is `null` (open from
the layer's release), `opensWhen` the invitation accepted, `finale.opensWhen` all four chapters (the Census needs the
whole of it) and `finale.hintWhen` any three clues (the bicycle at the gatehouse turns from a hint to a sign,
`docs/volumes/volume-one.md` 4), `landmark: "rocket"`, `afterwards.title` "the Enumerator of the Realm".

### 5.3 A volume's state: derived, never stored

`volumeState(volume, { quests, ledger, world, day })`, pure, in `src/rpg/compendium/engine.js`:

```
{ id, open, opensOn, chapters: [{ quest, done, at }], clues: [{ id, found }],
  finaleOpen, hinting, done, doneOn, nextStep }
```

- **open**: its date has come and `opensWhen` holds (`ruleStatus`, `src/lib/unlocks.js`).
- **A chapter is done** when its quest is done. **A clue is found** when its quest is done, or, with `step`, when the
  quest's progress is past that step. Both read the quests' progress, already joined across devices.
- **finaleOpen** from `finale.opensWhen`; **hinting** from `hintWhen`.
- **done** when the finale's quest is done, which is when its own `finish.mark` (Volume One: `volume-one:filed`) is in
  the Ledger's story (kept forever, joined by union). That mark is what later volumes' `opensWhen` (`{ volume: <id> }`
  resolves to it), the narrator's title and the lens read. No second mark is written (R4). `volumesDone(ledger)` counts
  them, for milestone 6's `progressOf().volumes`.
- **nextStep**: the one sentence the passport's endorsement slip and the Docket can say ("Two more provinces to
  count."), never a list.

Nothing here is stored: a player who opts in late, or joins two devices, gets the same state from the same progress.

### 5.4 Clues, the finale, afterwards

- **Clues** are lines the player already reads in their chapter. The engine only knows which are found; the Census
  Book's margin notes show them (Peregrine's tally marks in Volume One).
- **The finale** is an ordinary chapter quest whose `requires` is generated from `finale.opensWhen`.
- **Trace slots**: while a volume is open and not finished, a dealt chapter dealt in that window may carry one trace
  slot as a line in its Counted beat. A trace is decoration that agrees with the volume, never a clue it needs.
- **Afterwards**, applied once the finale's mark is in the Ledger, all of it through the player's own copy (Volume One's
  afterwards is milestone 4's, section 8 there: this form only names them, so later volumes fill the same fields):
  - `title`: the narrator's word for the player from then on (`{you}` in every later line: "the newcomer", then
    "the Enumerator of the Realm").
  - `view`: entries for the player's own view of the world (`setWorldView`, a filter, never a swap): Peregrine's door
    and lit window on the rocket.
  - `letters`: the letters that follow (Peregrine's, once, from the rocket).
  - `storylets`: storylets that open (Volume One: welcoming each new delegate at the Welcome Gate; welcoming a new
    Chronicle resident).
  - `relations`: what resolves in the player's copy only (Volume Two: the Atoll and the Canton twinned).
- **Nothing in `afterwards` keeps a story going.** A volume's characters stay where they are and can be visited; no
  later volume picks up their thread (compendium 1). The check: no quest in a later volume names an earlier volume's
  `cast` in a story role (it may cameo: a line, never a step).

### 5.5 The schedule and the tentpole

- **Twice a year**: a Blossom volume on the second Saturday of March and a Harvest volume on the second Saturday of
  September (`seasonFor`, `src/lib/clock.js`). Volume Two (Blossom) would open on **13 March 2027**; the next Harvest
  on 11 September 2027.
- **Opens for everyone on its day**, once the volume before is finished for that player. A new player in 2028 reads
  them in order, at their own pace.
- **The tentpole**: its chapter is playable any time once its place in the volume is reached; its **live day** (Volume
  Two: race day, the second Saturday of summer) is the town turning out for everyone. Being there (any visit to the
  town or the map that day, layer on) marks `there:<volume>:<year>` and gives the cosmetic "I was there" stamp and
  keepsake. Never progress.

### 5.6 Preproduction and the release gate

Compendium 4's eight steps stay as written, each leaving its part of `docs/volumes/<id>.md`. The engine adds the gate:

1. The volume's data file can land on `main` dark at any time; with no `readThrough` it never opens.
2. The owner's reviewer reads it through as a player would (step 7); the build records `readThrough: { by, on }`.
3. `tests/compendium.test.js` passes (section 8).
4. Then `opens.on` comes, and it opens.

A report for the desk's Story area, Volume tab (milestone 6): `volumeReport(volume)` returns every check's result in plain
sentences, the same list the galley's margin shows, so the desk can show a volume card with what is left before it
can open. It lives in `src/rpg/compendium/`, so it reaches the desk only through milestone 6's `surveyor.story` slot,
which the layer fills; the desk imports nothing from the layer.

## 6. Champions as epilogues

### 6.1 The rule

Each province's champion is a person: the one whose card has stood on its championship for years. **They are met
after the province's chapter**, in a short epilogue (`kind: "champion"`) that closes their story for every player.
**Matching their card is golf, optional, and never a step**: the epilogue ends whether or not the player ever putts.

That reconciles the two rules that seemed to pull apart: "the champion is an optional golf epilogue" (rpg-design 10.2)
and "a step that asks for golf names a non-golf way" (`validateQuest`). The story is the epilogue; the golf is a record
beside it.

### 6.2 Who the champion is

- **Founding provinces: four new, hand-written people** (owner, 2026-11-14), one each, written in milestone 7 as
  founding anchors (`docs/founding-casts.md`'s pattern: a person key `local:<province>:<id>`, a temperament, a voice,
  quips and topical lines in `src/people/cast.js`, an adult body from the approved pool, a stand in the district's
  data, a `STORY_CASTING` row `for: "champions"`). Drafts for the owner's read-through, names by title as the founding
  casts are:

  | Province, championship | Champion (draft) | Temperament | Card | Where they stand | In a line |
  | --- | --- | --- | --- | --- | --- |
  | Pink-Beak Atoll, The Flamingo Tribunal | **the Retired Usher** (`retired-usher`) | proper | 5, in 1994 | On the Tribunal's steps | Seated the Tribunal for forty years; putts as if showing a judge to their chair. "Order in the court. That includes the ball." |
  | Fondant Hills, The Sugar Tax Audit | **the Retired Auditor** (`retired-auditor`) | prickly | 5, in 1983 | By the bandstand, with a ledger | Audited the Hills' sugar for the Ministry, then won the Audit, which raised a conflict of interest nobody has resolved. "I checked my own card. Twice. It balanced." |
  | Windmill Canton, The Annual Spin Cycle | **the Weathervane Painter** (`vane-painter`) | sunny | 5, in 1979 | At the foot of the windmills, with a ladder | Has painted every vane in the Canton; won in a gale and says the gale helped. "The wind was on my side. It usually is. I paint its arrows." |
  | Lunar Dairy, The Full Moon Milk Run | **the Night Milkman** (`night-milkman`) | shy | 5, in 1988 | On the milking green, after dark | Won by moonlight with nobody watching but the cows, so the card was signed in the morning by a very surprised clerk. "The cows saw. They don't say much." |

  Not the Sponge Champion, whose championship is a sponge. Each new person is placed by the province side (a stand
  added at the end of the district's residents, as the stability rules allow) and checked by `tests/story-roles.test.js`.
- **Dealt provinces**: one of the district's people, dealt (`champion|<round>` seed): the custodian or a local, never
  the greeter or the troubled one, leaning proper and prickly; a year they won (`since`, 1956 to 2012); a tale from
  `CHAMPION_TALES`. The hero touch's line for that resident is the champion's too.
- **Permanent**: a champion is a district person, so they never leave or die (rpg-design 12.1).

### 6.3 The epilogue

A quest per province, `champion-<province id>`, kind `champion`, built from the pack (or written by hand for the
founding four):

| # | Step | What happens |
| --- | --- | --- |
| 0 | `start: "letter"`, `requires: { done: ["<province's chapter>"] }` | A letter at the Post Office the day after the chapter is counted: "You have counted everyone in the Hills. You have not counted my card." |
| 1 | `card` (scene at the champion's spot) | The champion, the card, the year, one memory. The narrator describes the card (signed, laminated, re-laminated, at some point ironed) |
| 2 | Choice | "I'll play you for it" / "Tell me about the day you won". Both are answered, both lead on, and the choice is remembered (the honours board's line reads it) |
| 3 | `board` (scene at the Clubhouse) | The card goes up on the Clubhouse's honours board. The narrator closes it in one line |

**Finish**: no story mark (the quest's own progress says it is done, so the Ledger's capped story list is spared), the framed card as a keepsake (for the shelf by the door), and its page in the
Census Book gains the champion's portrait. About 5 to 8 minutes: an epilogue, not a chapter.

### 6.4 The card (golf, optional)

- On the championship's tee, with the layer on and the epilogue done, a small card in the tee strip (the `hole.tee`
  slot from milestone 3): "The Bandmaster's card: 5. Since 1983."
- **Matching it** is making par on the championship (`bossFinish` silver or better: par or better, owner 2026-11-14), at any time, before
  or after the epilogue. "Match or better, and your name goes under theirs. The Ministry rules a tie in the
  challenger's favour, as a courtesy."
- **Champions beaten** (`championsOf`) = provinces with both the epilogue's quest done and a finish on their championship.
  Worked out from the Ledger and world progress (`championFinishes`), in either order, so a golfer who won the ball
  before opting in is recognised at the epilogue ("I saw it in the Gazette.").
- `championsOf` is derived, never marked: it feeds **Grade** (150 merit each, rpg-design 5.2: Grade's merit gains a
  `champions` input from `progressOf`, so a champion can only ever count once, being one province in a set) and
  **`progressOf().champions`**, which opens Royal companions
  (`companions:royal`, `or: { champions: 1 }`).
- **The boss ball stays golf's**, for everyone, as today. The card gives nothing golf does not already give, except the
  line on the board.

### 6.5 The honours board, and visits

- **The Clubhouse's honours board**: a varnished board in the Clubhouse dialog (slot `clubhouse.board`, new on main's
  side, empty with the flag off), one panel per province whose epilogue the player has done: the championship's name
  in gilt, the champion's line ("1983, the Bandmaster"), and, once matched, the player's line beneath ("2026, Appointed
  Pergola"). Kept in the player's copy only: everyone's board is their own.
- **They come to Puttington as visitors**, for everyone who finishes the epilogue (owner, 2026-11-14), like delegates (monthly-provinces, third round): the town's visitor
  rotation (two or three a day walk the loop) may draw a champion whose epilogue the player has done, after friends
  and open quests. No new model on screen beyond the rotation's.
- With the layer off: no board, no card on the tee; the championship is exactly today's.

### 6.6 Stories end when they end

The epilogue is the end of the champion's story: one letter, one scene, a board. **After it, the champion is simply a
person** the player can befriend in their province and meet on the loop, through the town's life (friendship, gifts,
the social web), never a new thread. No champion has a second epilogue, a rematch storyline, a "defend your title" or
a sequel. The check: a champion's key appears in story steps only in their own epilogue (and their own chapter's
cast), and nothing requires an epilogue's quest except `championsOf`.

## 7. The data shapes

| Shape | Where | Fields | Append only | Stored |
| --- | --- | --- | --- | --- |
| **Volume** | `src/rpg/compendium/volumes/<id>.js` | 5.1 | `VOLUMES` order; ids never reused | Code |
| **Pack** | `src/lib/chapters/packs.js` (`PACKS`, main's side) | `{ province, v: 1, approved: "YYYY-MM-DD", theme, almanac: [custom, oddity, pride, saying, keepsake], chapter, postcard: [i, i, i], champion, hero, flavour, crest, welcome, fish?, photos?, companion? }` (the delegate is `chapter.cast.greeter`) | Yes: one per province, in approval order | Code |
| **Chapter deal** (`pack.chapter`) | inside a pack | `{ trouble, resolution, title, cards: { arrive, meet, custom, trouble, counted }, cast: { greeter, custodian, troubled, other }, places: { custom, trouble }, fold: boolean, peregrine: <PEREGRINE_TRACES position> \| null, trace: null \| { volume, slot } }`: numbers are positions, cast are resident ids, places are spot ids | Its lists are | Code |
| **Champion** (`pack.champion`) | inside a pack | `{ resident, since, tale }` | Its lists are | Code |
| **Hero** (`pack.hero`) | inside a pack | `{ custom: boolean, lines: [resident ids], beat: "<beat>" \| null }`; the words are `ch<n>*` keys in `strings.js` | | Code |
| **Almanac entry** | `src/lib/chapters/almanac.js` | custom: `{ key, kind, tags?, verb }`; oddity, pride, saying: `{ key }`; keepsake: `{ item }` (a Catalogue id) | Yes, per theme | Code |
| **Beat card** | `src/lib/chapters/cards.js` | `{ id, beat, needs: { roles, temperament?, place: { kind, tags? }, pastime? }, steps: [quest steps with slots: {greeter} {custodian} {troubled} {other} {spot} {custom} {oddity} {you}], lines }` | Yes; a card's step ids never change | Code |
| **Trouble**, **Resolution** | `src/lib/chapters/kinds.js` | `TROUBLES`: ids; `RESOLUTIONS`: `{ id, allows: [trouble ids], asks: [ask kinds] }` | Yes | Code |
| **Ask** | `src/rpg/asks.js` (shared with milestone 5's favours) | `{ kind, subject, fact, check, possible }` | Kinds append only | Code |
| **Flavour, crest, welcome** | `src/lib/chapters/words.js` | `FLAVOURS[theme]`, `CRESTS[theme]`, `WELCOME_CARDS` (4.10, 4.11) | Yes | Code |
| **Chapter work in progress** | The desk, `DeskMark` kind `chapter` | `{ rounds: { <part>: n }, hero: { <slot>: text } }` | | Admin-only table; never read by the game |
| **Title**, **Postcard**, **Champion tale** | `src/lib/chapters/words.js` | `{ trouble, key }`; `{ theme, keys: [3] }`; `{ id, keys: [3] }` | Yes | Code |
| **Story marks** (existing store) | the Ledger's `story` | `chapter:<province>` (a dealt chapter's `finish.mark`), each finale's own mark (`volume-one:filed`), `there:<volume>:<year>` | Never folded or dropped | Save (existing) |
| **Volume state** | `volumeState()` | 5.3 | | Never: derived |
| **Champions beaten** | `championsOf()` | `[province ids]` | | Never: derived |

**No new save field, no new device key, no new fact kind.** The one record that grows is the Ledger's story marks,
already kept forever and capped (`MAX_STORY` 600). At twelve provinces and three volume marks a year that is about 15
a year, so 600 lasts about 35 years beside Volume One's few. **A finding for the build**: `markStory` stops silently at
the cap, so a mark that cannot be written would leave a chapter uncounted. Epilogues therefore mark nothing (their
quest's progress says they are done), and the check I4 fails the build long before the cap is near (section 8).

## 8. The checks: a list a test could run

`tests/compendium.test.js` (volumes and the engine), `tests/chapters.test.js` (the dealer, packs and built chapters),
`tests/champions.test.js`, and the golden fixture `tests/fixtures/packs-golden.json`. Each line is one assertion or one
loop of them.

**A. The form** (every volume in `VOLUMES`)

1. Every field in 5.1 is present and of its type; `cleanVolume(volume)` returns it unchanged.
2. `id` unique; `number` equals its place in `VOLUMES` + 1.
3. Every string key named anywhere in it exists in `TRANSLATIONS.en`.
4. Every chapter's quest exists in `QUESTS`, has kind `chapter` and a `finish.mark`.
5. Every clue's quest is one of its chapters; every clue `step` is a step of that quest.
6. `finale.quest` exists and is not one of its `chapters`.
7. `landmark` is in `TOWN.landmarks` and no other volume claims it.
8. `opens.on` (when set) is the second Saturday of March for `blossom`, of September for `harvest`, and not the 1st,
   the 8th to 15th, the 16th, or the month's last weekend.
9. A volume with `opens.on` has `readThrough.on` set and earlier than it.
10. `opensWhen` is a valid unlock rule; any `volume` it names comes earlier in `VOLUMES`.
11. Every `rewards` id is a Catalogue id or a `QUEST_REWARDS` id.

**B. Any order** (the walker: `src/rpg/compendium/walk.js`, a test helper that turns any quest step into the fact
that satisfies it: a talk to `to`, a visit to `at`, the scene read, each choice in turn, `car.arrived` for a drive; it
never reports `round.finished`)

1. For every order of a volume's required chapters (4! = 24 for four), walking them through `advance`, `seeScene` and
   `choose` finishes each, and then the finale opens and finishes.
2. For every combination of choices in every chapter (bounded at 64 a chapter), the chapter still finishes.
3. The finale does not open after any set of chapters smaller than `finale.opensWhen` asks for.
4. `hintWhen` holds after any `hintWhen`-sized set of clues, in any order.
5. No trace slot is named by `finale.opensWhen` (traces are never needed).
6. Every dealt chapter in `PACKS` and every epilogue walks to done from a fresh state with the prologue done.
7. No more than one dealt chapter is open at once however the walker opens parts; chapters never expire.

**C. No golf needed**

1. The walker finishes every volume, chapter and epilogue without one `round.finished`.
2. `validateQuest` passes on every built chapter and epilogue (golf never alone; never among `all`).
3. No `requires` anywhere names stars, a tier, a championship or a hole.
4. An epilogue finishes with the championship never played.

**D. The town agrees**

1. Every person key named in any step, scene line, letter or cast is in the registry (`personByKey`).
2. No hand-written or dealt story step names a `resident:` or `home:` key outright (Chronicle people come and go; a
   wildcard like `resident:*` is allowed, and `welcome-resident` casts its resident at run time from `arrivals`, who
   are alive and in town by construction).
3. Every dealt chapter's cast and champion resolve to stands in their province's frozen cast
   (`tests/fixtures/generated-casts.json`).
4. Every place a step plays at is a spot `spotsFor` lists for its district (played in 3b's `district.spot.*` slot), a
   district business, a Puttington building or the Legation.
5. A volume's `cast` rows are in `STORY_CASTING`, and `castFor` resolves each.
6. `afterwards` changes only the player's view and lens: it names no shared list (`TOWN`, the Chronicle, `PROVINCE_RELATIONS`).

**E. The voices**

1. Every line passes `src/dialogue/voice.js` for its register: narrator, the Ministry, the Clerk and Fold as
   `ministry`; townsfolk as their own.
2. At most one cheeky line per person per scene; at most one in three lines of a scene cheeky; never from anyone who is
   never cheeky (the student, the Ministry).
3. No emoji; no tip or tipping words; no alcohol words.
4. A line said in a speech bubble is within the bubble's length.
5. The same for every hero line in `strings.js` under a `ch<n>` key.

**F. The canon**

1. No line uses the Gazette's words for a death, a weapon or harm (the Gazette's own list).
2. No line uses the romance list ("darling", "sweetheart", "date night"...).
3. No line names a real-world holiday (the list: Christmas, Halloween, Easter, Thanksgiving, Midsommar...): the game's
   fairs only.
4. The answer's key words appear in no line before the finale's steps.
5. No line in a dealt chapter names a real culture's rite or a sacred object (the almanac's banned list, shared with
   `TOWN.landmarks`' rule).
6. A dealt chapter's Peregrine trace is shown only while `volume-one:filed` is not marked, is the only line of his
   in it, names him only as "P.", and is not one of Volume One's clues (owner, 2026-11-14).

**G. The budget**

1. Every chapter's estimate is 20 to 40 minutes: words / 180 a minute, plus 1.5 a talk or visit, 3 a drive, 2 a scene.
2. Every epilogue's estimate is 4 to 10 minutes.

**H. The dealer and packs**

1. `dealChapter` gives the same pack for the same inputs, on repeated calls and in a fresh process.
2. `cleanPack(pack)` returns every entry of `PACKS` unchanged; anything out of range is null.
3. Growing every list (almanac, cards, titles, postcards, tales) by ten entries changes no built quest
   (`chapterQuest(pack)` deep-equal before and after).
4. Every built quest matches `tests/fixtures/packs-golden.json` (the golden pins released chapters as they play).
5. V1 to V6 (section 4.5) hold over the whole of `PACKS`.
6. Every card a pack names meets its needs in its district (roles, temperament, place kind, pastime built).
7. Every pack's `hero` keys exist in `strings.js`.
8. Every province in `FRONTIER` and every line of `APPROVED_TERRAIN` has a pack, in the same order (from the release
   on: before it, a missing pack is listed, not failed).
9. A pack's `approved` date is no later than its province's release month.
10. A pack whose arrival's 24th has passed is final: its built quest, and the text of every hero line it names, match
    the golden fixture (a hero line edited after that fails the test, naming the pack).
11. The galley tray's "how far ahead" reads the same packs the game does (no second list).
12. Every pack's `flavour`, `crest`, `welcome`, `fish` and `photos` positions are in range of their lists; the flavour's
    effect is drawing-only (the golden holes and the engine fixtures pass with it on).
13. Every resolution's asks are kinds `src/rpg/asks.js` knows; a dealt ask's subject was possible on its deal day, and
    swaps to the ask's any-time subject when it is not.
14. A `by: { story }` line may be `null` only on a card line marked `optional`.

**I. The engine**

1. Every `finish.mark` of a chapter is counted: the Census Book, Standing and papers (`papersOf`) read the same list,
   `chapterMarks()`; every volume's finale quest has a `finish.mark`, and no other volume mark is written.
2. `volumeState` is the same after joining two devices' records in either order.
3. Nothing in `src/rpg/compendium/` writes the save except through the existing quest progress and `markStory`, and
   nothing in `src/lib/chapters/` imports `src/rpg/` (the boundary test gains the folder).
5. The province entry's chapter tab imports nothing from `src/rpg/` (milestone 6's desk-boundary test), and the game never reads
   a `DeskMark` of kind `chapter`.
4. The marks the layer can write (every pack's chapter, every volume, one "I was there" a volume a year, Volume One's
   own) for the next 20 years fit in `MAX_STORY` with a quarter to spare; the test fails, naming the year, when they no
   longer would.

**J. Champions**

1. Every province with a chapter has a champion; every champion is a permanent person of that province; the founding
   four's are their own anchors (`STORY_CASTING` rows `for: "champions"`), not people already cast in Volume One.
2. Every epilogue requires its province's chapter and nothing golf.
3. `championsOf` is the same in either order of epilogue and championship result.
4. A champion counts once in `championsOf` however many times the championship is played; Grade counts 150 merit for
   each, and nothing about champions is written to the Ledger.
5. `isOpen("companions:royal")` is true with one champion beaten at Grade 1.
6. A champion's key appears in story steps only in their own chapter's cast and their own epilogue.
7. With the flag off, the championship's tee, result and Trophy Cabinet are exactly today's.

## 9. The player's side (mocked up on the canvas)

### 9.1 A dealt chapter arriving (row 2)

1. **The postcard, a week before.** The Post Office's sign carries the pink dot. The Courier: "Something from past the
   frontier. They've used a lot of stamps." The postcard (look sheet 2), turned over by a tap: three lines in the
   delegate's hand, ending on the one thing to look for.
2. **The 1st: the part in the pigeonhole.** The Post Office's dialog shows the pigeonholes; this month's part is in its
   slot, wrapped, tied, labelled "The Census, Monthly Part No. 12, Kettle Lakes. For the Enumerator." Pull the
   string (a real button underneath: "Open the part").
3. **The title page.** The wrapper opens to the frontispiece (a pen-line plate of the province), the title ("In Which
   the Newcomer Is Asked to Hold a Very Long Stick") and the narrator's paragraph. "To the Docket" puts it there.
4. **In the province.** The beats play as every chapter does: speech bubbles, scene cards at the custom's spot.
5. **Counted.** The closing page; the COUNTED stamp lands on the province's folio (`InkStamp`); the keepsake and the
   papers in one line each. Then the part goes on the shelf ("Filed with the others.").
6. **On a computer, when several wait** (owner's decision, 2026-11-30). The counter lays one piece of post open at full
   size and the rest beside it as a stack of labelled spines (part number or "A postcard", and the province); a spine
   brings its post to the top. The open part, or else the first, lies on top. A delegate's postcard that comes while
   parts wait joins the stack instead of lying out on its own. Four parts laid one under another had run the Post
   Office's desk to 1,772px beside a 714px panel; the stack keeps it to the panel's height. A phone keeps its pile.

**States** (one board): the latecomer's prelude at the Legation ("The Delegate of Kettle Lakes would like a word.
The Lakes are a little far for you yet."); a second part waiting ("One part at a time. The archivist insists.");
back after months (the pigeonholes with three parts and a note, "These came while you were out"); no province this
month (the empty pigeonhole and "Next part: 1 December"); with the flag off, nothing.

### 9.2 A champion's epilogue (row 3)

1. **The letter** at the Post Office, on the champion's own notepaper.
2. **The card**: the scene at the champion's spot, the cabinet-card portrait beside the framed scorecard, the
   narrator's line about the lamination, the two choices.
3. **On the championship's tee** (if they choose to play): the card in the tee strip.
4. **Matched**: the board's gilt line is painted on beneath the champion's.
5. **Not played**: the board with the champion's panel alone, and the card shown as "open: match it any time".
6. **On a computer**: the Clubhouse's honours board as a wall, panels side by side.

### 9.3 After a few months (row 4)

1. **The passport's visas**: oval visa stamps for provinces welcomed in person, in their colours, and the rectangular
   blue PAPERS endorsements, visibly different (monthly-provinces, "keep the words distinct").
2. **The Census Book's contents**: Volume One (filed), then the monthly parts by number, each counted or waiting, and
   the next volume's date.
3. **A dealt province's folio**: its sketch, the custom in a line, the people, the COUNTED stamp, "Welcomed in
   person", the champion's portrait pinned in the corner.
4. **The Records Office shelf**: the bound volumes (Volume One gold-stamped and filed; Volume Two's place on the shelf
   with "Opens 13 March"), and the monthly parts in a box file beside them.
5. **On a computer**: the Census Book as a spread (contents left, a folio right).

### 9.4 The owner's desk: Places → the province's entry → chapter (row 5)

The galley at 1280 by 800 first (the desk is used on a computer): the dealt chapter as a proof with margin marks,
the hero slots with draft and alternatives, "Deal this again", and "Passed for press". Below them, **the galley tray** (`OffTray`): every dealt chapter waiting, hero-touched or draft, and how far ahead the finished ones run. The busiest player screen, a dealt folio, is also drawn at 360 by 740 (`MonFolio360`).

## 10. Discovery and the first months

Nothing is found only by reading a document (`docs/rpg-design-sessions.md` 4b):

| When | How the player finds it | Where |
| --- | --- | --- |
| The week before a province arrives | The pink dot on the Post Office; the delegate's postcard | Puttington |
| The 1st | The Gazette's front page (main's, as today); the Post Office's pink dot again for the part; a walker's line ("Have you seen the new lot? They brought a lake.") | Puttington |
| After the chapter | The champion's letter, pink dot | Post Office |
| The championship tee | The champion's card in the tee strip | The hole |
| After the epilogue | The honours board in the Clubhouse; the champion walking the loop some days | Puttington |
| A volume's day | The Records Office's pink dot; the Clerk: "A new volume. I've dusted the shelf." | Records Office |

In a tester's first month (rpg-design 21.1), a monthly part arrives at most once, and only after the prologue; the
first champion's letter follows the first counted chapter (often the Atoll's).

## 11. The states

| State | A dealt chapter | An epilogue | A volume |
| --- | --- | --- | --- |
| First time | The postcard, then the part | The letter | The Clerk and the shelf |
| Nothing there yet | No arrivals yet: the pigeonhole says when the next part comes | No chapter done yet: no letter | Only Volume One: the shelf has its one book and an empty place |
| Locked | Province not open: the Legation's prelude; the part waits, unopened, nothing expires | Waits for its chapter | "Opens 13 March", or "Opens when Volume One is filed" |
| Done for now | Counted: filed with the others | Board done; the card stays open on the tee | Filed: the colophon, the book on the shelf |
| Back after weeks | Parts bundled with a note; While You Were Out: "Three parts came from the frontier." | Letters wait at the Post Office as all letters do | The new volume waits on the shelf |
| No signal | Everything is in the code and the save: nothing needs the network. Districts draw their understudies if Polyfork is out of reach | The same | The same |
| Two devices | Quest progress and story marks join as they already do; a part opened on each device leaves both open (the cap is a courtesy, never a lock), the chapter first on the Docket | Derived from joined quest progress and world progress, counted once | Derived from joined progress |
| Flag off | Nothing. The Gazette's arrival page is main's, as today | Nothing. The championship is today's | Nothing |

## 12. Sound and touch

Synthesised in `src/lib/sound.js` as kinds of milestone 3a's shared `playPaper(kind)` (R11): `rustle`, `knot`,
`flick`, `brush`, `bookClose`, `stamp` are appended to its kinds, never new methods; the bell after the gilt line is
3a's or milestone 6's (`playBell`), whichever lands first. Buzzes in `src/lib/haptics.js`; silence with sound off.

| Moment | Sound | Buzz |
| --- | --- | --- |
| The string pulled, the part opens | A short paper rustle and a soft knot-pop | One light tick |
| The postcard turned over | A card flick | None |
| COUNTED stamp | The existing stamp thump | The existing stamp buzz |
| The gilt line painted on | A soft brush stroke, rising, then a small bell | Two light ticks |
| The volume shelved | A book's soft close and a wooden slide | One medium tap |
| Passed for press (office) | The stamp thump | None (a computer) |

## 13. Every player

- **Screen readers**: the part is a dialog titled by its title page; the string is a real button ("Open the part");
  the wrapper's print is one region read in order (part number, province, title, contents). The honours board is a
  list of panels, each read as "The Sugar Tax Audit. 1983, the Bandmaster. 2026, Appointed Pergola." Gilt and wax are
  art with spoken names.
- **Calm mode**: every moment's end frame first: the part already open, the board's line already painted, the book
  already on the shelf.
- **High contrast**: ink and paper swap; the wrapper's tint becomes a border only; gilt becomes ink.
- **Large text**: the title page and the board reflow; the board scrolls sideways in a box rather than shrinking.
- **One thumb, either hand**: the gold key at the bottom centre; close in the same top corner as every sheet; no
  gesture is the only way (the string is a button).
- **Small phones**: the busiest screen (the honours board) is checked at 360 by 740 on the canvas note.

## 14. Cost on a phone

- The part, the postcard, the board and the shelf are flat paper over the dimmed scene: no 3D, nothing every frame.
- The honours board draws only panels the player has.
- Building a chapter from a pack is a few hundred object lookups, once per page load, cached by id.
- The office's deal and checks run only in the owner's browser.

## 14a. Models, props and art (rpg-design 13.3)

- **No new Polyfork model.** The part, the postcard, the honours board, the shelf, the galley are paper on screen
  (DOM and SVG) over the dimmed scene. Champions on the Big Loop are the visitor rotation's walkers in their own bodies.
- **Four adult bodies** from the approved citizen pool for the founding champions (section 6.2), chosen at build time,
  placed as new stands at the end of each founding district's residents (the province side).
- **Art to draw once**: fifteen pen-line frontispiece plates, one per kit theme (sepia line on paper, as the canvas's
  Kettle Lakes plate), used on the wrapper, the title page and a dealt province's folio; the four founding provinces
  use milestone 3a's woodcut vignettes. One engraved crest charge per `CRESTS` entry (3a's `Crest` style). The gilt
  lettering and the wax are art with spoken names.
- **Nothing in a district changes for a dealt chapter**: its scenes play at the district's own spots and people.

## 15. Shared objects

Reused (R11): `InkStamp`, the visa page, letters, the postcard, `SceneCard`, the pay slip pattern; milestone 4's
Census Book (its contents and blank folios: the monthly folios are the "Folio {n}. Not yet counted." pages it leaves)
and its Legation scene slot; milestone 3a's tee strip, scorecard strip (`Card.jsx`, for the champion's card), `Crest`
and `playPaper`; milestone 3b's spot signs, `district.spot.*` slots and spot cues; milestone 5's `pickPlaces`,
`placesOpenTo` and `setPlaced` (a resolution's found thing); milestone 6's Lines editor, "Ask for help", the desk's
Places area (each province's own entry) and the `surveyor.story` slot.

New and shared, made once by the build session:

- **`PaperWrapper`**: a tinted wrapper with a plate, print and a string to pull. Milestone 7's part; reusable for any
  parcel that opens (the deliveries' fragile item, a gift).
- **`HonoursBoard`**: varnished board with gilt lines. Milestone 7's champions; reusable for Volume Two's yearly race
  winners. (Milestone 5's car show has its own `Rosette`, from milestone 3b; milestone 6's rivals their ladder.)
- **`BoundVolume`**: a book spine and its title page and colophon. Milestone 7's shelf; milestone 4's finale closes
  Volume One with it.
- **`Galley`**: a proof with margin marks, on the desk's side (`src/components/game/desk/`). The province entry's chapter tab; milestone
  6's Volume tab (through `surveyor.story`) can show a volume's checks in the same proof.
- **`src/rpg/asks.js`**: the asks, shared by dealt chapters and milestone 5's favours (R9). Whichever track builds
  first makes it; the other appends kinds.

## 16. Dependencies

| Needs | From | If it is not there |
| --- | --- | --- |
| Volume One's chapters and finale as quests | Milestone 4 | The volume form is built and checked against the prologue and the Atoll alone |
| `hole.tee` slot and the tee strip | Milestone 3 (3.3) | The card is shown on the championship's POI card on the map instead |
| Delegates at the Legation, talking; packs' `delegate` field | Milestone 3 (3.6) | The postcard is signed "the Delegate of ..."; the prelude waits |
| Pastimes for `find`, `gather` variants (fishing, gnomes, postcards, rides) | Milestone 5 | Not dealt until built; `deliver` and the talk-and-visit resolutions cover every trouble |
| The desk's Places area (each province's own entry), the `surveyor.story` slot, the Lines editor, "Ask for help", `DeskMark` kinds | Milestone 6 | The chapter tab is built here inside the province's entry, on the desk's existing entry pattern |
| Spot signs, `district.spot.*` slots, spot cues | Milestone 3 (3b) | Scenes at spots wait; dealt cards use district businesses only |
| `papersOf`, `Crest`, `Card.jsx`, `playPaper`, the flavour permits' mechanisms | Milestone 3 (3a) | Papers count founding marks only; crest and flavour fields stored, shown when built |
| `pickPlaces`, `setPlaced`, the asks' pastime kinds, the fish and view lists | Milestone 5 | Asks without a pastime only; `fish` and `photos` left empty and dealt by a later deal of those parts only |
| Scene lines `by: { choice }`, the Legation scene slot, `volume-one:filed` | Milestone 4 | Required: milestone 7 builds after 4 |
| Catalogue keepsake ids for the almanac and the framed card | Economy, milestone 3 (3.2) | Keepsakes listed as words until their ids exist |
| `sceneAt` at a spot, `requires.open`, `requires.story`, `by: { story }`, `{you}`, the `arrivals` slot source, `start: "letter"` for chapters | This milestone, step 5 | |

## 17. Proposed changes to the design doc

For `docs/compendium.md`:

> **3a, the skeleton** (replace "Optional: a trace (a running volume's clue, or Peregrine's)"): "Optional: one trace
> line in the Counted beat, never a clue any finale needs. Peregrine's (from `PEREGRINE_TRACES`) is shown only to a
> player who has not yet filed Volume One, and drops once they have (owner, 2026-11-14); a later volume's comes from
> its `traceSlots`."

> **3a, the hero touch** (add): "If the hero touch is not done by the 24th of the month before arrival, the dealt draft
> releases as it is, and is final. Drafts are dealt at approval and hero-touched ahead from the desk's galley tray,
> so there is always a backlog of finished chapters (owner, 2026-11-14)." 

> **3a, `dealChapter`**: "`dealChapter` in `src/lib/chapters/deal.js` deals a pack (almanac, chapter,
> postcard, champion) once at approval, one seed per part (`CHAPTER|<province>|<theme>|<part>|<round>`), and stores it
> as positions in `PACKS` (`src/lib/chapters/packs.js`, main's side, pure), never in `approved-terrain.js`. The owner's
> desk (the province's own entry on Places) shows it and writes the pack line beside the terrain line."

> **3, the volume form**, add rows: `kind`, `opens`, `traceSlots`, `readThrough` (as `docs/design/m7-compendium.md`
> 5.1), and: "A volume without `readThrough` never opens."

> **5, the checks**: replace the list with a pointer: "The full list is `docs/design/m7-compendium.md`, section 8."

For `docs/rpg-design.md`:

> **10.2, the champion**: "The champion is an optional golf epilogue" becomes "Each province's champion is met after
> its chapter in a short epilogue that ends for everyone; matching their card on the championship is golf, optional,
> never a step. Matching it (with the epilogue done, in either order) counts as a champion beaten: 150 merit, Royal
> companions, the player's line on the Clubhouse's honours board. The boss ball stays golf's, for everyone."

> **5.3, Unlocks**: no change to the row; `progressOf().champions` reads `championsOf` (section 6.4 there).

> **11.1, packs**: "Packs for provinces after the founding four live in `PACKS` (`src/lib/chapters/packs.js`); the
> eleven built-in frontier provinces are dealt in milestone 7; the season's fairs have no chapter."

For the peer designs (applied by their build sessions, or the owner):

> **`docs/design/m5-pastimes.md` 2.10 and 3.3**: "A generated province's six fish and its dealt view are dealt once at
> approval into its pack (`fish`, `photos`, `src/lib/chapters/packs.js`) by these rules and lists, stored as positions;
> the pastimes read them from the pack."

> **`docs/design/m6-companions-conversations-desk.md` 7**, a row: "A10 | Write a chapter's work in progress |
> `DeskMark`, kind `chapter` | Admin only | As A3: the game never reads it; a chapter reaches players only as code."

> **`docs/design/m4-volume-one.md` 1.1**, after the shape: "A second form, `by: { story, lines: { has, not } }`, is added
> by milestone 7 (`docs/design/m7-compendium.md` 4.6)."

For `docs/monthly-provinces.md` ("Settled with the RPG layer"):

> "A dealt chapter begins by opening its monthly part at the Post Office, at most one open at a time; the delegate's
> postcard comes from the 24th of the month before."

## 18. Questions for the owner: answered (2026-11-14)

The answers are section 0. Kept here as they were asked, for the record.

1. **The founding champions.** One of each province's existing people (my picks: the Lifeguard, the Bandmaster, the
   Stallholder, the Stargazer), or a new hand-written person for each? Existing people need no new stand, body or
   model; new ones are four more anchors to write and place.
2. **Who gets the champion on the honours board and the loop.** Everyone who finishes the epilogue (my suggestion: a
   story-only player keeps the person; matching adds their line beneath), or only those who match the card?
3. **What "beating the card" means.** Making par on the championship (the silver finish; my suggestion, since the
   card is a 5 and the boss is par 5), or going under par (gold)? It decides how many players ever open Royal
   companions by a champion rather than Grade 15.
4. **Peregrine in monthly chapters.** Compendium 3a allows "Peregrine's trace" in a dealt chapter. His story ended
   with Volume One (owner, 2026-11-07). Drop his traces from dealt chapters (my suggestion), keep them only for players
   who have not yet finished Volume One, or keep them?
5. **A month with no hero touch.** If the owner has not done a province's hero touch by the 24th (when its postcard
   goes out), does the dealt draft release as it is (complete and checked, and then final), or does the province
   wait a month?

## 19. Build plan

Built on `rpg-m7`, cut from `main` after milestone 4 lands. Each step its own commit with its tests; `test:fast`, lint
and build at each step's end; the full `npm test` once before the merge (owner, 2026-11-10).

| # | Step | Touches | Tests |
| --- | --- | --- | --- |
| 1 | **The volume form**: `cleanVolume`, the field list, `VOLUMES`, Volume One's file naming its quests by id | `src/rpg/compendium/form.js`, `volumes/index.js`, `volumes/volume-one.js` | `tests/compendium.test.js`: A1 to A11 on Volume One |
| 2 | **The volume engine**: `volumeState`, clues, finale gate, `hintWhen`, `nextStep`, done by the finale's own mark, `volumesDone` (for milestone 6's `progressOf().volumes`), `afterwards` (title, view, letters, storylets, relations) through `setWorldView` and the lens | `src/rpg/compendium/engine.js`, `src/rpg/titles.js` (narrator's word), `src/rpg/view.js`, `src/rpg/mount.js` (its own block) | I2, I3; Volume One's state after each chapter; join in either order |
| 3 | **The walker** and the any-order, no-golf and town checks | `src/rpg/compendium/walk.js` (test helper, pure) | B1 to B5, C1 to C4, D1 to D6 on Volume One |
| 4 | **Voices, canon and budget checks**, with the shared word lists | `tests/compendium.test.js`; lists beside `src/dialogue/voice.js` | E1 to E5, F1 to F6, G1, G2 |
| 5 | **The quest engine's additions**: `requires.open` (from `reachOf`, passed in context) and `requires.story`; `sceneAt` matching `at.spot` (scenes in 3b's `district.spot.*` slots); milestone 4's `by` gains `{ story, lines: { has, not } }`; the `{you}` slot; the `arrivals` slot source; chapters begun by `start: "letter"`, opened only while the Docket has room and one monthly part at a time | `src/rpg/quests/engine.js`, `validate.js`, `runtime.js`, `index.js`, `storylets.js`, `src/rpg/ui/Scene.jsx` | `tests/rpg-quests.test.js` grows; the Atoll's chapter plays unchanged (`tests/rpg-volume-one.test.js`) |
| 6a | **The asks** (R9), if milestone 5 has not made them: `src/rpg/asks.js`, the kinds, checks and `possible` | `src/rpg/asks.js` | Each kind's check against its fact; `possible` with season and forecast |
| 6 | **The dealer's lists**: almanac per theme (6 customs each to start), beat cards, troubles, resolutions, titles, postcards, champion tales, `PEREGRINE_TRACES` (a dozen to start), `FLAVOURS`, `CRESTS`, `WELCOME_CARDS`, written in the house voice; the owner reads them through once | `src/lib/chapters/almanac.js`, `cards.js`, `kinds.js`, `words.js` (main's side, pure); strings in `src/lib/strings.js` under `chd*` | E and F over every entry; every card's steps pass `validateQuest` once cast |
| 7 | **The dealer**: `dealChapter` (with the delegate, flavour, crest, welcome, and milestone 5's fish and views when its lists are on `main`), `cleanPack`, `PACKS`, `chapterMarks()` (main's side); `chapterQuest`, `championQuest`, `welcomeQuest` (the layer); the coin rule for `chapter-*`; `papersOf`, `COUNTED_BY_MARK` and Standing's marks reading `chapterMarks()` | `src/lib/chapters/deal.js`, `packs.js`, `marks.js`; `src/rpg/compendium/build.js`; `src/economy/sources.js` (one rule); `src/lib/papers.js` or `ministry-record.js` (3a's reader); `src/rpg/census.js`, `src/rpg/standing.js` | H1 to H9, I1, I4, `tests/fixtures/packs-golden.json` |
| 8 | **The eleven built-in frontier provinces' packs**: dealt in frontier order, committed; their hero touch with the owner in batches (Far Shore and Blossom Prefecture read with care), then every terrain already approved, so the release starts with a backlog | `src/lib/chapters/packs.js`, `strings.js` (`ch1*` to `ch11*`) | B6, D3, H4 to H8 |
| 9 | **The chapter tab in the province's own entry** (milestone 6's Places area): the galley, deal-again per part, the hero slots with alternatives and live voice checks, Passed for press, the galley tray (every dealt pack waiting, draft or done) and the front's "hero-touched through" line, pink when an arrival within six weeks is still a draft, the agent message with both lines and the strings block work in progress kept as a `DeskMark` of kind `chapter`, the Lines editor for the hero slots, "Ask for help" | `src/components/game/desk/` (the tab, `Galley.jsx`), `src/lib/desk.js`, `base44/entities/DeskMark.jsonc` (the kind) | The desk-boundary test (no `src/rpg/` import); a non-admin reads and writes nothing; the message's lines parse as `PACKS` and `APPROVED_TERRAIN` entries; I5 |
| 10 | **The player's side of a dealt chapter**: the postcard a week before, the pigeonholes and the part (`PaperWrapper`), the title page, the one-part cap, counted and filed, While You Were Out's line, the Legation's prelude (milestone 4's Legation slot), the folio's visa line and crest; **the one who welcomes** (4.11: `welcome-<province>` at the Legation, `welcome-resident` in town) | `src/rpg/ui/Part.jsx`, `src/rpg/ui/PaperWrapper.jsx`, `letters.js`, `moments.js`, `ui/Census.jsx`, `ui/Passport.jsx` | Played at 390x844, 320x568, 1280x800; B7; a tester back after three months finds three parts and one dot |
| 11 | **Champions**: the four new founding champions written (section 6.2 drafts, read through by the owner) and placed by the province side (a stand each, a body, cast entries, `STORY_CASTING`) and dealt ones from packs, the epilogue quests, `championsOf` (derived), Grade's 150 through a `champions` input, `progressOf().champions`, the card in the tee strip, the honours board (slot `clubhouse.board`, main, empty with the flag off; `HonoursBoard`), champions in the visitor rotation, milestone 6's register labels gaining "or beat a champion" (`compOpensRoyal`, the fantasy row's label) | `src/rpg/champions.js`, `ui/Champion.jsx`, `ui/HonoursBoard.jsx`, `tracks.js`, `progress.js`, `src/components/game/town/` (main: the slot only), `mount.js`; `src/people/cast.js` and the four districts' data (the new anchors, appended) | J1 to J7, `tests/story-roles.test.js`, `tests/web.test.js`; the golden-holes test and every hole test unchanged |
| 12 | **The shelf and the contents**: `BoundVolume`, the Records Office shelf, the Census Book's contents page, the volume's day (pink dot, the Clerk's line), the tentpole's "I was there" mark | `ui/Shelf.jsx`, `ui/BoundVolume.jsx`, `ui/Census.jsx`, `src/rpg/compendium/engine.js` | Played at the three sizes; calm mode's end frames |
| 13 | **Played through and reviewed**: an independent reviewer who has not seen the work; the full `npm test`; lint and build; the three screen sizes; the owner's look | | Merged to `main` dark with the owner's yes |

Rough size: 6 to 8 days as planned (`docs/rpg-milestones.md`), plus the eleven packs' hero touch, which is the owner's
time rather than the build's.

## 20. As built (on `rpg-m7`, from 2026-11-17)

Where the build differs from the sections above, and why. The sections above are left as designed.

| # | Section | As built |
| --- | --- | --- |
| B1 | 8, A8 | A volume opens on the second Saturday of March (Blossom) or September (Harvest), and that is the whole check. A second Saturday always falls on the 8th to the 14th, so "clear of the ballot week (8th to 15th)" could never hold; it was dropped. Volume Two's 13 March 2027 stands |
| B2 | 4.3 | One more seed part, `province`, deals the flavour permit, the crest's charge and the welcome card, so dealing the almanac again leaves them alone |
| B3 | 7 | `postcard` is one position (a set of three lines in `POSTCARDS[theme]`), not three; the trouble, resolution and title are positions too |
| B4 | 4.7 | Hero keys are `ch<n>Custom` and `ch<n>Line_<role>` (greeter, custodian, troubled, other): a line for each person who speaks in the dealt chapter, in place of their first line in it. `pack.hero.lines` names roles. The optional rewritten beat waits |
| B5 | 6.4, J4 | A champion beaten is filed once as a `champion.beaten` fact (appended to `FACT_KINDS`), counted by province (`championsOf` in `src/rpg/champions.js`): Grade and `progressOf()` are read from the Ledger alone in a dozen places, so the Ledger has to say. Still no story mark |
| B6 | 4.10 | Dealt flavour permits use the hole's four drawing-only effects under the province's own name (`FLAVOURS`), so the hole is untouched. Thirteen crest charges were added to `CHARGES` and drawn in `Crest.jsx` |
| B7 | 4.7, 9.4 | The province's Places entry has two tabs, "The province" (as before) and "The chapter". The pack and hero lines ride in the province's own outbox decision, under PROVINCES, so the outbox gains no heading. The galley tray lists the built-in frontier provinces first: they are dealt and passed for press on the desk, in frontier order, and a terrain's pack waits until all eleven are passed (they number the parts) |
| B8 | 4.4 | Resolutions' asks are `hello`, `carry` and a new `fetch` (a Puttington business visited), appended to `src/rpg/asks.js` |
| B9 | 6.2, 6.5 | **Owner, 2026-11-17: the founding champions live on the layer's side.** Four people keyed `champion:<province>` (`src/rpg/champion-people.js`), not district residents, so the web and its golden fixture are untouched. They stand at their spot through `setPlaced` as a `figure` (a citizen body, posed by the scene's own figures), and up to two whose epilogue is done stand at a Big Loop attraction each day (standing, not walking: the loop has no layer walkers). A tap is a word with them and a `town.talked` fact. Their temperaments are in `CHAMPION_TEMPERAMENTS` (`src/people/temperament.js`) |
| B10 | 4.6, R2 | **Scenes at a spot, without a per-spot slot.** Milestone 3b proposed a slot per spot, `district.spot.<district>.<spot>`, and step 3.8 never built it; nothing needs it, so **do not build it**. The path every quest uses (milestone 4's, later volumes', this one's) is: (1) the step says `at: { district, spot }` (slots allowed, filled from the cast) with a `scene`; (2) one layer component in the existing `district.overlay` slot, `SpotScenes` (`src/rpg/ui/SpotScenes.jsx`), lists the open quests whose current step waits in this district (`spotScenesIn`, pure) and stands a sign at each spot through `setPlaced` (source `ministry-spot-scenes`, `tap: true`); (3) a tap walks the citizen there (`errands.walkTo(spot)`; on a computer `errands.frame(spot, "photo")` too, handed back on close) and opens the usual `SceneCard` with `district` and `spot`; (4) `SceneCard` asks `sceneAt(quests, defs, { district, spot }, context)`, which matches a step's `at.spot` and `at.district` after filling them, exactly as `{ building }` matches a counter; choices and finishing go through the same `talk`/`chose` facts as any scene. A person at the spot (a placed champion, `src/rpg/ui/Champions.jsx`) is the same idea: a `setPlaced` figure with `tap: true`, its own `onPlacedTap` handler, walk then frame. A new quest at a spot needs only its data; a new kind of person at a spot needs only a `setPlaced` source. Nothing in main changes for either |
| B11 | 9.3, 15 | **Owner, 2026-11-17** (the canvas, row 7): the Records Office shelf is a tab of the Records Office beside the player's record ("Your record", "The shelf"): a varnished bookcase, Volume One with its ribbon, the next volume's place with its date, the monthly parts boxed below, the Clerk beside it; a volume taken down opens at its title page and colophon. The Census Book's contents come first, ahead of the Enumerator's page: Volume One's chapters with their stamps, the next volume's date, then the monthly parts by number (counted, on the Docket, in the pigeonhole, waiting its turn, not open yet); then any other place with a page; on a computer a spread, volumes left and parts right. The contents is the book's first page of all, ahead of the founding page and the Leads too, so the book opens on it. Welcoming a resident: a "New in town" mark over their bubble the week they arrive, a tap frames them for one exchange (their line, three welcomes, the Puttington folio gains them) |
| B12 | 4.11 | **Welcoming a new resident is a conversation topic**, not a storylet: milestone 6's conversation sheet already frames a townsperson for one exchange, so the welcome is a layer topic there (`src/rpg/welcome-residents.js`, `welcome-resident`): offered the week the Chronicle moves someone in (the "arrivals": `residentsOn(day)` newcomers, so a resident who moves on is never offered), once `volume-one:filed` is marked, and only while the player has never answered them in a conversation: the welcome is the first word (a person's memories are kept to the newest few, so the welcome's own memory can be pushed out; some memory always stays, so it is never offered twice; second review, 2026-11-18). Their hello by temperament (three each), three welcomes, their answer by temperament. Remembered as conversations are (`conv:welcome-resident` in the Ledger's memories, never a story mark, so the capped story list is spared); the talk begins the friendship, so the Puttington folio gains them. "New in town" over their bubble is a `speech.mark` fill. No coins, and no merit beyond the conversation's own: it is a hello, not a quest. Welcoming a delegate stays the built quest `welcome-<province>` |
| B13 | 8, B | The walker plays a founding province's custom (milestone 3's step 3.8) as the chapter's own run, finishing with an outcome of the way it is asked for (`way`), so Volume One's chapters walk to the end with either set of lines |
| B14 | 5.2, 9.3 | Volume One's file (`src/rpg/compendium/volumes/volume-one.js`) names milestone 4's quests through `VOLUME_ONE` and changes none: its clues are the four traces the Clerk reads at each chapter's `read` step (any three hint), its finale `finale`, its afterwards' title "the Enumerator". The shelf and the contents read `VOLUMES`, so a later volume's file is all a later volume needs: its spine, its place and its contents rows follow. The next volume's place is dated by the schedule (the next second Saturday of March or September) until its file is in `VOLUMES`, and worded as expected, never promised ("Expected on 13 March"). The Records Office's two views are a main-side tab pair drawn only while a layer fills `records.shelf` |
| B15 | 6.4, R7, 12 | **Closing pieces** (owner, 2026-11-18). The champion's card on their championship's tee is a `hole.tee` fill (`src/rpg/ui/ChampionTee.jsx`): before the first stroke, once the epilogue is done, "The Retired Auditor's card: 5. Since 1983.", then "Matched." once the champion is beaten. When the permits' column is on the tee the card is drawn inside it (`ChampionCard` in `Tee.jsx`'s stack), so it never covers the Rangefinder's or Pocket Watch's readings; and it waits out the championship's entrance (main's `hole.tee` slot is now given `entering`, one prop). The card's number is the championship's par (`BOSS_PAR`). The register's Royal slip names both ways in ("Opens at Grade 15, or with a champion beaten"). Sound and touch: the part's knot after its rustle, the postcard's flick, a volume taken down (a page) and put back (the book closing, a medium tap), and the gilt line (a brush, then the bell, two light ticks) heard where it is seen: the first time the honours board is opened on the day the line went on (filing it stays silent; it usually happens mid-hole). The volume's day (the Records Office's dot and the Clerk's line) and a tentpole's "I was there" wait for Volume Two (milestone 8): built now they would have nothing to fire on |
| B16 | 8, 4.8 | **The completeness sweep** (owner, 2026-11-19). The checks still missing are in `tests/compendium-pins.test.js`: H3 (every list a stored pack points into grown by ten, `WELCOME_CHOICES` included, and no built quest changes; a welcome keeps its first three choices), H4 and H10 (every pack's chapter, epilogue, welcome and hero words pinned in `tests/fixtures/packs-golden.json`, empty until `PACKS` has its first line; `PIN_PACKS=1` pins a new pack or refreshes one not yet final, and refuses to change or re-pin a final one), H7 (every hero key is in the strings and said by the built chapter), H8, H9, I4 (the hand-written quests' marks plus milestone 7's for 20 years stay a quarter under `MAX_STORY`, naming the year if they ever would not), G2, J6, J7. A pack is final from the 24th before it arrives; the built-in frontier provinces, which have no arrival day, from `FRONTIER_PARTS_FINAL_ON` (`src/lib/chapters/packs.js`), set the day the layer goes to players. The galley says "Read with care" on the Far Shore and Blossom Prefecture (`READ_WITH_CARE`). **The desk now keeps a hero line only for someone who speaks in the chapter as dealt** (`speakingRoles`, `liveHero`): a line for a person a part dealt again has silenced no longer reaches the pack, the strings or the voice check. The section 17 changes are applied to `docs/compendium.md`, `docs/rpg-design.md` and `docs/monthly-provinces.md`. **For the owner**: (1) with G1's 3 minutes a drive an epilogue would be about 14 minutes; but fast travel (Teleport) is open at any time, quests included (`docs/fast-travel.md`), so G2 counts a trip at half a minute and holds 4 to 10 (about 9). (2) Story marks were not bounded by milestone 7 alone: a rival's "Not today" was a mark a day per person, and a full list takes no more marks; fixed in its own change (`docs/design/m6-companions-conversations-desk.md` section 12) |
| B17 | 9.1, 9.3, 11 | **The sweep's player-side states** (owner, 2026-11-19). When a dealt province's part arrives is worked out, never stored (`src/rpg/compendium/arrivals.js`: the 1st of its terrain's month; a built-in frontier province has always arrived). While You Were Out says how many parts came from the frontier while the player was away and wait in the pigeonholes. An empty pigeonhole, once the prologue is done, says when the next province arrives from the frontier (an arrival is everyone's; its part comes only once the province is open to the player, so the line promises the arrival, not the part), on the counter wood on a computer, and nothing when none is due. The Legation lists each built-in frontier province's delegate whose pack reads, by their own name (a monthly arrival is already on main's own list, so it is not listed twice), and for a latecomer whose province is not open yet says it is "a little far for you yet. The chapter will wait." The full prelude (a favour in Puttington, monthly-provinces third round) is not built, nor a latecomer's line on main's row for a monthly arrival (it would need a slot on that row). A counted folio has the champion's cabinet portrait pinned in its corner once their epilogue is done (a still picture, so a page turn never waits on a model). **Not built, for the owner**: the chapter's almanac keepsake and the framed card for the shelf by the door wait on Catalogue items (the almanac's keepsakes have none yet); the pigeonhole's "These came while you were out" note is left to While You Were Out's line; the Courier's postcard line and a walker's "Have you seen the new lot?" need lines in the town's chatter on main's side, and the pink dots already lead the player there |
| B18 | 4.7 | **Ask for help in the galley** (owner, 2026-11-20). The chapter tab carries milestone 6's Form R envelope (`AskEnvelope`, shared with the desk's areas): a prompt pack (`chapterPackFor` in `src/lib/desk-packs.js`) with the part's number, "read with care" where it applies, each slot's dealt line, the alternatives the galley already offers and the owner's own line so far, one line each and quoted as data, the voice rules, and the question "two more alternatives for each slot". It copies; it sends nothing, and the game makes no AI call |
| B19 | 6.3, 4.9, 14a | **Keepsakes** (owner, 2026-11-20; the canvas, "Keepsakes from the compendium"). Not a garden piece per chapter (they would fill the garden within a year, and themes repeat): one **cabinet of curiosities** (`curiocabinet`, Catalogue `keepsake-m7-curio-cabinet`), held from the first dealt monthly part counted, holding one curio for every dealt province counted, newest first, the newest dozen on its shelves with a paper tag each; tapping it reads the full list (`CabinetSheet`): part number, province, and the keepsake its almanac dealt. A curio is one of fourteen kinds (`src/lib/chapters/curios.js`, by almanac position, append only). And **the newest champion's framed card** on the windowsill right of the door (`keepsake-m7-framed-card`, `HOME.sillRight`), from the first epilogue done; every champion stays on the Clubhouse's board. Two provinces counted on the same day sort by part number, and the newer champion by province id (the day is all progress keeps). Both are read from the quests' progress (`src/rpg/compendium/cabinet.js`), never a story mark. The owner made the cabinet, the frame and the curio kit in the house style (`docs/model-brief-cabinet-frame-curios.md`); they are the owner's own, so they are hosted on this site (`public/models/`, asset ids `own-…`, `src/game/polyfork.js`), unlike Polyfork's. The garden dresses them (`src/game/keepsake-dress.js`): a curio from the kit at each slot, "No. n" on its tag, the cabinet's name on the brass plate, and the champion's card (as on the honours board) in the frame. While a model is on its way, or if it cannot come, the primitive stand-ins in `src/game/home.js` stand in; without the kit, plain curios. The framed card is decoration only, as the pencil is |
| B20 | 10 | **The discovery lines** (owner, 2026-11-20). Offered lines (`src/dialogue/offers.js`), not new chatter in the cast, so the people's golden lines stay as they are: while a dealt province's postcard is in the post, the Post Office's keeper says something has come from past the frontier; for the first week after it arrives, the keeper says a new province has arrived and the post has been busy, and the backpacker on the Big Loop says so too (the lines are about the arrival, which is everyone's, never about a part reaching this player) (`src/rpg/arrival-news.js`). Once a day each, only while the Ministry is taken up and after the prologue, never from someone cool with the player, and nothing at all until a terrain's pack is committed |
| B21 | 4.10, R10 | **Water and fish in monthly provinces** (the Hazard's Waters handoff, 2026-11-20; m5-pastimes 9.2 "As built"). About one province in three released from `WATERS_FROM` (2026-12) on (its approval line's `releases` month) has a lake, chosen by its id; no province already out changes, nor any built-in one (`src/game/district-waters.js`, a step after the frozen plan, in `districtFor` and `previewDistrict` alike). The dealer deals its six fish into the pack as positions, as R10 says: seven whole numbers a fish into milestone 5's append-only lists (`src/lib/fish-gen.js`, moved to main's side from `fishing.js`, which re-exports it), the rare one's weather seeded from `FISH_WEATHERS`; colours are the district's own, read when the fish are. A hand-made lake's six are written down (`province-fish.js`), so its pack has none. `cleanPack` keeps only 42 in-range positions. `fishOf` and `fishById` find a province's pack themselves, so no screen passes one; a generated lake is named "The {name} Pond" (`fishWaterGeneratedLake`) |
| B22 | 4.9, 9.1, step 8 | **The province calendar, on the layer's side** (docs/monthly-provinces.md "The calendar"; the handoff of 2026-11-20). A province's part and postcard come with its month, and it joins main's Legation list then, read from main's `provinceArrival` and `arrivalLines`: the eight monthly built-ins exactly as an approved terrain; the three open at launch (Cinder Parish, Tumbleweed Territory, The Upper Air) have no arrival day (`src/rpg/compendium/arrivals.js`, `src/rpg/delegate-postcards.js`). The layer's Legation list (`delegatesOn`) is the founding four and the launch three only: every province with a month is on main's list from its day, so none is listed early or twice. That list names the province only: a monthly province's delegate has no row of its own (no Almanac button, no latecomer note), as for approved terrain already; the Almanac stays reachable from the Census crest, and the welcome's scene at the Legation still plays. Showing those delegates is the latecomer prelude's to design (canvas row 8). The desk deals, numbers and presses the built-in parts in arrival order (`frontierProvinces`, by main's `frontierRanks`; owner, 2026-11-21): the launch three are Nos. 1 to 3, Tall Timbers No. 4, Midnight Shire No. 11; approved provinces follow from No. 12, even one arriving before a later built-in. Quests already wait for the province to be open to the player (`requires.open`), so a beta player who kept a province can play its chapter before its part reaches the Post Office; on the 1st, that player's While You Were Out slip still counts the part as come, and the postcard still writes "from beyond the frontier" (a beta window, to 2026-12-07; left as is). The desk's galley tray dates the monthly built-ins and warns six weeks out. Residents of unarrived built-ins in main's social web are left as they are (its golden cannot change): talk of people beyond the frontier |
| B23 | 4.9, 9.1 (states) | **A latecomer's prelude, and every delegate at the Legation** (owner, 2026-11-21 and 22; the canvas, row 8). Each row of main's Legation list has a slot (`world.legation.row`, given the province; main's `delegations` now carry `province`), where the layer draws the province's delegate (its greeter): "{name}, Delegate of {province}", the "little far for you yet" line while the province is not open to the player, and the Almanack. The layer's own list still has the founding four and the launch three (their dealt packs' greeters too, which it had missed). **Have a word** (from the province's arrival day, for a player it is not open to) plays as the gatehouse's scene, one line at a time ("Go on"): a hello, the pack's own line about home, why not yet, the narrator, then "Can I do anything?", which holds out one favour on the favours board: a hello to a Puttington keeper (anyone can do it; the keeper from a written, append-only list), its id the ordinary `<arrival day>.<delegate>`, worked out again from those two (`src/rpg/compendium/prelude.js`; favours.js asks it first). It is **done for love** (owner, 2026-11-22): no coins and none of the day's three paid slots, since a paid prelude would reward being late; its note says "Done for love, not coins" and, once done, goes back "At the Legation"; handing it back says "Done for love. The Delegate will remember." and warms the delegate. The delegate is never an ordinary giver on their arrival day, so the id always means the prelude. "Thank you" ends the word and keeps the Legation open; closing the Legation ends it too. Afterwards the word says the chapter will wait; once the province is open and its chapter not begun, the row says its part is at the Post Office. No new save fields; the prelude never issues papers |
| B24 | 9.3 | **The next volume's place has no day until its file exists** (planning doc rpg-gap-review-2026-11-22, 4; AGENTS rule 8). `nextPlace` gives `opensOn: null` when no volume after the last is in `VOLUMES`, so the shelf shows the outline with its number only, and the contents page says "The Ministry will send word of the day" (or "Once Volume I is filed" first). A volume's own file names its day; `nextOpening` is the schedule it keeps to |
