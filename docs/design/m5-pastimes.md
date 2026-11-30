# Ministry Permits, milestone 5: the town's pastimes (design)

> **Reconciled 2026-11-14** with the other milestone designs in `docs/design/reconciliation.md`. Where this document
> and that one disagree, that one wins once the owner approves it.

Design session `design-m5`, 2026-11-14, against `main` at `7593dfb`. Documents only: no game code, no tests, no strings
in `src/lib/strings.js`. The boards are on the canvas **"Ministry Permits: the town's pastimes"**
(a private design canvas): an overview board, then one row per pastime, each starting with its look
sheet, with a "why" sticky at the end of each row and the questions on an orange sticky in the first row. The 3D behind
the phone boards is the real game (screenshots of the development build, 2026-11-14, with Polyfork's models where they
loaded); the water close-ups are drawn in the game's flat style, because no engine can yet be turned to a bank (H2). The
build sessions start from this document once the owner has answered section 12.

Read with: `docs/rpg-design.md` 3.2, 5, 8, 13 and 21.1; `docs/rpg-milestones.md` 3a and 3b; `docs/economy.md` decision
10; `docs/compendium.md` 2.1 and 2.2 (the gnomes, Barnaby Hazard); `src/rpg/pastimes/deliveries.js` and
`src/rpg/ui/Deliveries.jsx` (the model); the second-round canvas, rows 10 to 12.

**Scope.** Fishing (rpg-design 13.2), postcards (13.2a), the gnome census (13.2b), townsfolk favours and chains (13.2c),
passenger rides (8), the car show (13.1), `pickPlaces` (refactor plan 4.9, step 6) and what the layer needs of Hazard's
Waters and of water in one province in three (13.2). Not in scope, named as dependencies where they are needed: the car's
stats, traits and companion seat (milestone 3, step 3.5; decals and trims are built here, 7.10), rivals (milestone 6), conversations (milestone 6),
the world map's waters and generated ponds (the world and province sessions).

### Owner's decisions (2026-11-14)

1. **The shared hooks (1.6) are built by this track first**, as one small PR to `main` before the pastimes, once the
   owner has checked with the peer sessions (step 0 waits for that word).
2. **The Deliveries rule holds for all six**: past the day's paid count there is no token; the screen says so first.
3. **Postcards are carried back to the Post Office** and franked there (section 3, rewritten).
4. **Passenger rides open with the first step of the Driving knack**, not Grade 2 (owner aligned, 2026-11-14), for the
   high-level RPG session to confirm against the first month's pacing (question 4).
5. **The car show: present as often as you like over the weekend; the best rosette counts.**
6. **Fish photos are separate from the garden's postcards**: one per species, in their own store.
7. **Decals and trims are built as their own main-side branch, now** (owner, 2026-11-14, replacing "by this
   milestone"; `docs/design/reconciliation.md` question 6), from section 7.10's design, as the economy's stage 3 car
   Finish: they are main's kinds, not the layer's, so they need not wait for milestone 5. **They go on sale on
   2026-11-23**, with the shop and stage 2; builder pieces, stage 3's other part, follow later.


### Build status (2026-11-16, brought up to date 2026-11-20)

What milestone 5 has shipped to `main`, and what was left out of this build and why. Each pastime's own "As built"
note (2.12 fishing, 5.9 favours, 7.10 decals and trims) has the detail.

**Built and merged**

| Step | What | PR |
| --- | --- | --- |
| 0 | The shared hooks, dark: placed things, the town and district errands (`frame`, `sitAt`, `capture`, `boundsOf`), Puttington in the story-places contract, facts, claims, sounds | #73 |
| 0.5 | The six record fields, published dark (`fishing`, `gnomes`, `views`, `favours`, `rides`, `show`) | #77 |
| 0.6, 1 | Shared services: `pickPlaces`, `placesOpenTo`, `pickPeople` (`src/lib/places.js`), conditions (`src/lib/conditions.js`), tiered day pay (`src/economy/tiers.js`) | with #73 and #77 |
| 2 | The gnome census: Form G-1, the chrome clicker, the register; then the Ranger's hint, the slip's gnome and the Gazette's line | #78, #80 |
| 4 | Postcards: the viewfinder, the pouch, franking at the Post Office, the rack | #87 |
| 5 | Favours and chains: the corkboard in the Docket, written favours and two chains, the asks (C10) | #90 |
| C17 | Desktop first: the shared desk pieces (`src/design/desk.jsx`) and milestone 5's screens laid out for a computer | #94 |
| 3 | Fishing: the boards on the banks, the tackle box, the float, Strike, playing the fish (option B), the measuring board, Hazard's notes, the Angler | #99 |
| 5 | Fish favours: the `fish` ask, dealt from 2026-11-17, with the task line saying when a fish bites | #110 |
| 7a | Decals and trims, built on golf's side as the Garage's Finish, on sale from 2026-11-23, with the monthly generator from December | #70, #72 |
| 6 | Passenger rides and pulling over (6.9, 6.10) | #191 |
| 7 | The car show (7.11), then the Garage's show tab and the shared rosettes | #195, #209, #222 |
| 5 | Choice favours (5.10): one neutral asker a place a day; keeping out answers it | #205, #207 |
| 5 | Spare Parts with favours; the Favours board on a phone | #211, #208 |
| 5.11 | Keepsakes: A Picture of a Hammer, The Sponge Recipe, the Rosette Board | #219 |
| 9 | The first month played at 390x844, 360x740 and 1280x800, and the final review (planning doc m5-final-review), with its fixes: Decree dates, pay once across devices, keyboard focus at the water, "Things here", the Arrange cursor, drift records for favours | #231 to #246 |

**Decided during the build**

- **Desktop first** (owner, 2026-11-15; reconciliation C17): from 1024 by 600 up every Ministry screen gets a real
  landscape layout, **consistent but not the same**: each pastime keeps its own materials and flair. Phones keep their
  sheets. This replaces the docked 420 px panel named in 2.6, 3.6, 4.6 and 5.6.
- **The gnome clicker**: the chrome tally counter clipped to the census board, with more room between it and the keys
  (owner, 2026-11-15).
- **Playing the fish, option B** (owner, 2026-11-16, from mockups): "Wait for it…" until the float is under, then
  "Strike!"; rare fish and the top third of each fish's sizes fight before they land (drag against the run, hold to
  reel, ease off when tight). The line never snaps; a calm camera lands it at once (2.12). (2026-11-28: the top tenth,
  and shorter fights that always end: "The feel pass" in section 2.12.)

**Left out of this build, and what each waits for**

| What | Design | Waits for |
| --- | --- | --- |
| ~~Passenger rides~~ | Section 6, step 6 | Built 2026-11-17 (branch `rides`; 6.9). Question 4 decided: rides open at the Driving knack's first step (owner, 2026-11-17) |
| ~~Pulling over~~ (the camper's trait) | Reconciliation O2 | Built beside rides (6.10); the hatchback's, the school bus's and the camper's traits now show their effect lines |
| ~~The car show~~ | Section 7, step 7 | Built (7.11, branch `car-show`): the Green on show weekend, the judging, the rosette and the pay, prize decals, the rivals' entries. The garden keepsake is the Rosette Board (#219) |
| **Fish in monthly generated provinces** | Sections 2.10 and 9.2 | Built in milestone 7 (B21, 9.2 "As built"): a date-gated lake in one generated province in three, and `pack.fish` as positions. The frontier provinces' own lakes are done (2.12) |
| ~~Choice favours~~ (taking sides) | 5.3, 5.9 | Built 2026-11-18 (branch `m5-choice-favours`; 5.10). Asked by someone in neither side; keeping out answers it and is paid (owner, 2026-11-18) |
| ~~Keepsakes~~ as rewards | 1.10, 5.9, 5.11 | Built 2026-11-18 (#219): two chain keepsakes and the Rosette Board, worked out from story marks and the show record. A favour's Spare Part is paid with its coins from 2026-11-18 (`FAVOUR_PARTS`) |
| ~~The first month played through, and an independent review~~ | Step 9 | Done 2026-11-19 and 2026-11-20 (#231 to #246) |
| **The game's own screens on a computer** (the Gazette, the Post Office, Settings) | C17 | Their own branch after launch readiness, mockups first |
| **Milestone 2's screens on a computer** | C17 | In progress in a peer session (2026-11-16) |

Smaller gaps in fishing are listed in 2.12: tinted fish models, the coelacanth's brass line on Hazard's plaque, and
"Photographed on your other device" (left out by the owner, 2026-11-20: no new save field).

---

## Contents

1. Six pastimes, one family: what they share
2. Fishing: Hazard's field notes and the tackle box
3. Postcards: the rack and the franking machine
4. The gnome census: the enumerator's clipboard
5. Favours and chains: the corkboard
6. Passenger rides: the meter and the log book
7. The car show: the judge's card and the rosette
8. `pickPlaces`: where each pastime happens
9. Hazard's Waters, and water in one province in three: what the layer needs
10. Assets (matching rpg-design 13.3)
11. Sound and touch, together
12. Questions for the owner
13. Proposed changes to the design doc
14. Build plan

---

## 1. Six pastimes, one family: what they share

### 1.1 The test every pastime passed

Each pastime was found from its job, then checked against the other five and against Deliveries' courier kit: "could
this screen belong to any other pastime?" Every look below has its own material, its own type and its own one gesture.

| Pastime | The job | The object you hold | Its material | Its type | Its gesture | Its sound |
| --- | --- | --- | --- | --- | --- | --- |
| Deliveries (built) | Courier | Clipboard manifest, luggage tag, spirit level | Kraft, carbon paper | Courier Prime | The stamp coming down | A rubber stamp's thump |
| **Fishing** | Angler | Hazard's field notes, a green tin tackle box, a brass measuring board, a quill float | Oilcloth, tin, brass | Caveat (Hazard's hand), Newsreader (the printed board) | The float going under | A reel's ratchet, a float's plip |
| **Postcards** | Picture-postcard maker | A wire spinner rack, the card's divided back, the franking strike | Card, wire, red frank ink | Newsreader (captions), Courier Prime (the frank's date) | The frank striking across the stamp | The franking machine's clunk-chunk |
| **Gnome census** | Census enumerator | Form G-1 on a clipboard, a chrome tally counter, a card-index drawer | Board, chrome, index card | Courier Prime (the form), Caveat (pencil) | The tally counter's click | A clicker's sharp click |
| **Favours** | Neighbour | Notes pinned to a corkboard, each on its writer's own paper; red string for a chain | Cork, coloured pins, odd paper | Caveat in several hands | The pin pushed home | A drawing pin into cork |
| **Passenger rides** | Cab driver | A mechanical meter with a FOR HIRE flag, a hackney log book | Black enamel, chrome, ruled ledger | Courier Prime (the meter's drum), Newsreader (the log) | The flag pulled down | The flag's clunk, the drum's tick |
| **Car show** | Exhibitor (reconciliation C12: the Judging is the judge's) | The entry number for the windscreen, three judges' scorecards, rosettes with tails | Card, pleated satin | Newsreader (the programme), Caveat (each judge's hand) | The entry number slipped under the wiper; the judges walk round with their sheets, and the rosette is pinned on at the bandstand | A polite ripple of applause |

### 1.2 The shape of a pastime (as Deliveries)

Every pastime is one pure module in `src/rpg/pastimes/<name>.js` and one screens file in `src/rpg/ui/<Name>.jsx`, as
Deliveries is. The module takes the layer's record and the day and returns the next record or `null`; it never touches
the save, the DOM or three.js. Its functions follow Deliveries' names wherever they mean the same thing:

| Deliveries | Every pastime has | What it does |
| --- | --- | --- |
| `deliveriesOf(state)` | `<name>Of(state)` | Its part of the record, or an empty one |
| `dealRound({ seed, day, n, places })` | `deal...(...)` | What the day offers, from a seed namespace of its own (`rpg|fish|<day>|<water>`, `rpg|gnomes|<day>`, ...) and `pickPlaces` |
| `signFor`, `deliver`, `drove` | Its actions | One step each; `null` when refused |
| `finish(state, { today })` | `finish...` or `done...` | Returns `{ state, claims, fact, judged }`: the day claims to write, the fact to report, what the screen shows |
| `settleOld(state, today)` | `settleOld` where a thing can be left out past dawn | Rides only (section 6) |

Rules that hold for all six:

- **The day turns once, at UTC midnight** (`dayKey` in `src/lib/clock.js`). What a day offers is dealt from it, the
  same for everyone with the same places open.
- **No fail state.** A miss, a wrong frame, a bumpy ride or a quiet judge is a smaller or funnier outcome, never a
  loss. Nothing is taken away and nothing decays.
- **Pay through claims only** (`withDayClaim` in `src/lib/save.js`, rows in `src/economy/sources.js`), so two devices
  never pay twice (section 1.4).
- **What counts is a fact** (`reportFact`, `src/lib/facts.js`), filed by the runtime into the Ledger, which feeds the
  knacks and friendship (`src/rpg/tracks.js`). The Ledger already expects `pastime.finished` with `fishing`, `gnomes`
  and `passengers`, and `photo.taken` with `fish`.
- **Leave any time.** Every screen has the round back key in the same place. A pastime left half done keeps what it
  did; nothing waits for the player to come back.
- **Flag off, or not yet accepted: nothing.** No sign, prop, line, dot or slot is filled.

### 1.3 The day and the month at a glance

One daily rhythm, no chores (rpg-design 3.2). What each pastime offers, and when it is "done for today":

| Pastime | Offered | Pays | Done for today means | Then |
| --- | --- | --- | --- | --- |
| Deliveries (built) | One round a day at the Post Office | 150 to 250 | First class paid | The Post Office says so |
| Fishing | Any time, at any water the player can reach | 15 for each of the day's first three catches; 30 the first time a fish enters the log | Three catches paid | Fishing goes on for the log and for fun; the box's lid says "Paid for today" |
| Postcards | Any time; **one view a day** asked for at the Post Office; cards are franked at the Post Office | 30 for the day's view; 20 for each of the first three new views a day, each paid for the day it was taken, whenever franked | The day's view franked | New views still fill the rack |
| Gnome census | Five gnomes a day (six on Gnome Monday), two in Puttington, the rest in open provinces | 10 a gnome counted; 25 the first time a gnome is registered | All the day's gnomes counted | The form is signed off: "Return complete" |
| Favours | Dealt by the day, picked up by talking; at most three open | 40 to 60 each, once; a chain's last link 150 and a keepsake; a Spare Part each | Never "done": a favour waits | |
| Passenger rides | Two fares a day: out from Puttington's rank, and the return fare | 80 each; a Spare Part for the first | Both fares carried | The rank's sign turns to "Back tomorrow" |
| Car show | The last weekend of each month, on Puttington Green | 100 to 300 by rosette; two Spare Parts at First Prize or better | The weekend's best rosette pinned | Re-present as often as you like; the best counts |

### 1.4 Pay, against the economy

Every number sits inside `docs/economy.md` decision 10 (fishing, gnomes and postcards 10 to 30 each; passenger rides
about 80, two paid; favours 40 to 150 once each; the car show 100 to 300 by rosette). A day of every pastime, done
fully, by someone who has already filled their logs:

| Source | A full day |
| --- | --- |
| Deliveries, First class | 250 |
| Fishing, three catches | 45 |
| Postcards, the day's view | 30 |
| Gnomes, five counted | 50 |
| Passenger rides, two fares | 160 |
| A favour (one a day is typical) | 50 |
| **Total** | **585** |

That is a golf day's pay (about 630 to 830 with events, economy section 7) for about the same time, before errands
(about 60 each, not yet paid) and first finds (the log, the register and new views, which run out). The balance check
(`tests/economy-balance.test.js`) gains a row for "a day of every pastime" that must stay under a daily golfer's
upper band.

**Past the day's paid catches, gnomes or views there is no token** (the owner's rule for Deliveries, 2026-11-12,
carried to all six; owner, 2026-11-14). Each pastime stays fully playable and keeps filling its log; the screen says plainly
what is paid and what is not, before the player starts.

**Claims to add** (`src/economy/sources.js`, at the end, append only):

| Kind | Source | Most | What |
| --- | --- | --- | --- |
| Daily | `fish_1`, `fish_2`, `fish_3` | 15 each | The day's first three catches, in order |
| Daily | `view` | 30 | The day's asked-for view, filed under the day it was taken, paid when franked |
| Daily | `view_new_1`, `view_new_2`, `view_new_3` | 20 each | The first three views never franked before taken on a day, filed under that day, paid when franked |
| Daily | `gnome_1` to `gnome_6` | 10 each | Gnomes counted today (six only on Gnome Monday; the wallet allows six any day, so a crafted save could find 10 coins: accepted, as `delivery_part`'s review did with its edge) |
| Daily | `ride_1`, `ride_2` | 80 each | The two fares |
| Daily | `favour_a`, `favour_b`, `favour_c` | 60 each | Favours dealt that day, filed under that day whenever handed over (three a dealt day at most; final review M5F-02) |
| Daily | `chain` | 150 | A chain's last link, filed under its week's Monday (final review M5F-02) |
| Daily | `show`, `show_second`, `show_first`, `show_best` | 100, 75, 75, 50 | The car show by rosette, filed under the show's Saturday, upgrades paying only the difference (as Deliveries' classes) |
| One-off | `fishlog` | 30 a species, `ids` the fish list | A fish's first entry in the log |
| Daily | `fishlog_new` | 30 | A generated province's fish entering the log, once a day at most (section 2.10) |
| One-off | `gnomereg` | 25 a gnome, `ids` the gnome cast | A gnome's first registration |

### 1.5 Discovery in the first month (rpg-design 21.1)

Testers are told nothing (planning doc playtest). Every pastime is met in the world, by a person or a sign, after the
prologue, spaced so no day is crowded:

| When (after the prologue) | Pastime | How the player finds it, with no help |
| --- | --- | --- |
| Day 1 to 2 | Deliveries | Built: the Courier's parcel in the prologue |
| Day 3 | Favours | A townsperson's speech bubble carries a pinned-note mark (the `speech.mark` slot, beside the heart); the Docket says "Someone in town has asked after you." |
| Day 3 to 5 | Gnome census | The day after the prologue ends, one of the day's gnomes stands on the Records Office steps, where the player will pass. Tapping it opens Form G-1. The Ranger's line that day: "One of the gnomes has moved again. The Ministry likes them counted." |
| Day 4 to 7 | Fishing | The Angler (`walker:angler`, already in town with a rod) is at the Duck Pond when the player first walks the Big Loop after day 3, with an offer bubble: "Spare rod. Sit down before you scare them." The pond's jetty has a little "Fishing" board from then on |
| Day 5 to 7 | Postcards | After the first delivery round on day 5 or later, Postmaster Gill: "The Gazette is short of pictures. Take me a view of the duck and I'll frank it." The camera key appears in town from then on; the Post Office's pink dot brings the player back with the card |
| Day 3 to 5 (the first Driving knack step; question 4) | Passenger rides | The Trainspotter (`walker:trainspotter`) is waiting under the rank's sign by the road arch: "No trains. Is that car yours?" |
| The last weekend of the first month | Car show | The Gazette's notice from the Monday before, and the three judges' topical lines that week ("I shall be judging finish. Polish, mainly. I make no apology.") |

When rides open was question 4: **the first step of the Driving knack** (owner, 2026-11-17; the Unlocks table's `pastime:rides`). Everything else opens by being met, never by a grade, so the Unlocks table
gains one row at most.

### 1.6 Hooks this milestone needs from `main`

The pastimes keep to `src/rpg/pastimes/` and their screens, but four things have to be drawn or asked for in the
shared game. Each is generic, empty with the layer off, and built once. **This track builds them first, as one small PR
to `main`** (owner, 2026-11-14), after the owner has checked with the peer sessions:

| # | Hook | Shape | Who uses it |
| --- | --- | --- | --- |
| **H1** | **Placed things** (`src/lib/placed.js`, drawn by the town, district and map engines): a layer lists props to stand in a place, like `setActivities` | `setPlaced(source, list)`; an entry is `{ id, place, spot, nudge, asset, params, height, tap, glint, dip }`. `place` is `"puttington"`, a province id or `"map"`; `spot` a story-places spot id (or a Hazard's Waters stop); `tap` makes it tappable (the engine reports `onPlacedTap(id)`); `glint` is the distance at which it sparkles; `dip` is a counter: when it changes, the engine plays one dip (a float going under). Each engine resolves `spot` and `nudge` to a ground point it knows is walkable. Polyfork models from the CDN, with a stand-in from primitives | Gnomes, the fishing float and the "Fishing" board, the rides' rank sign, the show's cars and table, Hazard's plaque line |
| **H2** | **Errands in town and districts**, as the map has (`errands` in `src/routes/world.jsx`), handed to the `town.overlay` and `district.overlay` slots (reconciliation C3: one errands object per engine; the district stage is `errands.stage(spot)`, added by 3.8). Built in step 0 as `useSceneErrands` (`src/lib/scene-errands.js`) | `{ walkTo(spot), sitAt(spot), frame(spot, mode), photo(), capture(), screenOf(x, z), boundsOf(id), whereIs(spot) }`. `frame` turns the camera to a spot for fishing (`"bank"`) or opens a free framing for a photograph (`"photo"`, drag and pinch, as the garden's Photo); `capture` returns the postcard picture as the garden's does (`src/lib/postcard.js`); `boundsOf` gives a subject's box on screen, for framing | Fishing, postcards, gnomes, the car show |
| **H3** | **A passenger in the car** on the map | Milestone 3's companion seat (step 3.5) takes a person as well as an animal: `errands.seat(body)` | Passenger rides. Until it lands, the passenger shows only as the meter card's portrait and a suitcase on the roof |
| **H4** | **Puttington's places in the story-places contract** | A `puttington` entry in `DISTRICT_SPOTS` (`src/lib/story-places.js`, section 8.2) pointing at ids the town already has, so `pickPlaces` and the camera treat the town as they treat a district | Every pastime |

**Reconciled with milestones 3 and 6 (section 1.10):** in districts, H2 is milestone 3's stage and spot signs with the
methods above added; in town, it is milestone 6's town `errands` with them added. H1 stays this milestone's own.

Shared files touched, each grown at the end only (rpg-milestones 3a): `FACT_KINDS` (section 1.7), the claim sources
(1.4), `src/lib/device-stores.js` (one IndexedDB store, section 3.7), `src/lib/sound.js` and `src/lib/haptics.js`
(section 11), the strings, `src/rpg/mount.js` (this track's own block), and the ministry record's new fields with their
rules (`src/lib/ministry-record.js`).

### 1.7 Facts

Existing kinds carry most of it. Three are added at the end of `FACT_KINDS`, because favours, rides and judges warm a
person and nothing today says so:

| Kind | Subject | Reported when | Feeds |
| --- | --- | --- | --- |
| `pastime.finished` (exists) | `pastime`: `fishing`, `gnomes`, `postcards`, `passengers`, `show`, `favour` | Fishing: each of the day's paid catches; gnomes: the day's return complete; postcards: the day's view; rides: each fare; the show: a rosette pinned | Driving, Angling, Keen Eye (as `tracks.js` already reads) |
| `photo.taken` (exists) | `subject`: `fish`, `view` | A fish photographed; a view franked | Angling, Keen Eye |
| `item.found` (exists) | `item`: `gnome:<id>`, `junk:<what>` | A gnome counted; junk on the line | Keen Eye (gnomes, through `pastime.finished`) |
| **`favour.done`** (new) | `person` | A favour or chain link finished | Friendship (weight 4), Charm |
| **`ride.given`** (new) | `person` | A fare carried; `data.remark` is `arrived`, `smooth` or `scenic` | Friendship (2, 3 or 4 by remark; the hatchback adds 1), Driving |
| **`show.judged`** (new) | `person` | A judge marks the card; `data.liked` 0 to 2 | Friendship (2 when liked is 1 or more: a heart only when they truly liked it) |

### 1.8 States every pastime designs for

| State | The rule for all six |
| --- | --- |
| **First time** | A person or sign introduces it in one line (1.5). The object opens with a single first-time tip written on it as a margin note (Caveat), never a caption under the screen. The tip never shows again |
| **Nothing there yet** | The object is drawn empty, with what will fill it pencilled faintly in (a log's ruled lines, the rack's empty wire slots, a register drawer with only its tabs) |
| **Done for today** | Said on the object in the job's own words ("Paid for today" on the tackle box's lid, "Return complete" on the form, "Back tomorrow" on the rank's sign), before the player starts, never after. The pastime stays playable |
| **Away for weeks** | Nothing waited, nothing went off. The While You Were Out slip (built, 2.9) may carry one line if something of the player's changed (a gnome they registered has been seen elsewhere; a chain's next person is still waiting). Favours they held are still on the board |
| **No signal** | Everything is on the device: all six play offline. Claims are written to the save and joined later |
| **Two devices** | Each record field has a join rule (each section's "What it records"), pay goes through day claims (a day slot is written once and joins at the smaller amount, `withDayClaim`), and one-off claims by id. Photos stay on the device that took them; the record says the view was taken, so the other device shows a pen sketch "Taken on your other device" |
| **Flag off, or the layer declined** | Nothing: no prop, sign, line, mark, slot or claim |
| **Locked** | Only rides, until their opening (question 4; recommended: the first Driving knack step): the Trainspotter's line is a plain quip until then, and the Docket never mentions it |

### 1.9 Every player, for all six

- **One thumb.** Every action key sits in the bottom third, centred, at least 60 high for the gold key and 48 for the
  others; left-handed players get the same layout (nothing is on one side only).
- **Screen readers.** Each object is a heading and a list in reading order; a moment (the float under, the frank, the
  click) is announced through the live region (`src/rpg/ui/announce.js`) in one short line.
- **Calm mode** (reduced motion): every gesture has its end frame first; the float's dips are still shown as a still
  ring on the water with the rhythm's dots on the log, because the dips are information, not decoration.
- **High contrast** swaps ink and paper; the kraft, cork, chrome and satin keep a 4.5 to 1 edge on their text.
- **Large text** wraps the object's lines; no object has text set in a fixed box but the meter's drum and the frank,
  which are drawn as art with a spoken name (rpg-milestones R5).
- **Sound off** means silent; buzzes follow the device's own setting (`canVibrate`).

### 1.10 Shared with other milestones (reconciled 2026-11-14)

This design was written beside the milestone 3, 6 and 7 designs (`docs/design/m3a-ground.md`, `m3b-customs.md`,
`m6-companions-conversations-desk.md`, `m7-compendium.md`, read after its first draft). Where they already name a
hook, an object or a sound, milestone 5 **uses theirs and adds to it**; where several milestones need the same new
thing, it is named here once, with one owner, so it is built once. The owner asked for this pass (2026-11-14).

**Hooks: one per engine, grown by each milestone**

| Need | Whose it is | What milestone 5 does |
| --- | --- | --- |
| A layer acting in a district: walk to a spot, frame it, place and remove models there | **Milestone 3's district stage** (m3b 3.8.0: `stage(spotId)` returning `{ frame, place, move, remove, release }`, as `errands.stage(spot)`, reconciliation C3) | Step 0 built the district's errands object first, on the `district.overlay` slot, with `frame(spot, "bank")` (the low shot over water), `frame(spot, "photo")` (free framing, drag and pinch), `sitAt(spot)`, `capture()`, `boundsOf(id)`; 3.8 adds `stage` to the same object. A custom and a pastime are both layer pieces in `district.overlay` |
| A sign with a pill at a spot (tap it, walk there) | **Milestone 3's spot signs** (m3b: `src/lib/spot-signs.js`, `walkToSpot`, `reached`, `district.spot.*`) | The "Fishing" board on each bank and Puttington's cab rank are spot signs, not placed things. In town, spot signs need the town's side of the same file (added here if milestone 3 builds only the district's) |
| A layer acting in town: the camera, the citizen | **Milestone 6's town errands** (m6 step 6.1: the `talk` camera mode, `errands.talk`, `errands.endTalk`) | Adds to the same `errands` object and the same camera's modes: `"bank"`, `"photo"`, `sitAt`, `capture`, `boundsOf`. No second town errands; one slot carries them |
| Things that stay out in the world for days: gnomes, the fishing float, the show's cars and table, Hazard's plaque line | **Milestone 5's H1, `setPlaced`** (no other design has it: the stage releases what it places when the scene ends) | Built here, on the same model-placing code as the stage (one placing routine in each engine, two callers) |
| The pink dot at a district spot | **Milestone 3's** (m3b: `setActivities` with `{ place: "<district>:<spot>" }`) | Used for fishing banks and gnome hints; nothing new |
| A passenger in the car | **Milestone 3's companion seat** (3.5) | Used (H3) |

**Objects**

| Object | Whose it is | What milestone 5 does |
| --- | --- | --- |
| **The rosette** (`src/rpg/ui/Rosette.jsx`) | **Milestone 3's** (m3b section 6): First sun, Second sky, Third mint, Highly Commended lilac. **Since 2026-11-22: British show colours** (`src/lib/rosette.js`): First blue, Second red, Third gold, Highly Commended green | The car show uses it and its colours, and adds one tier at the end: **Best in Show** (was sun centre, pink and ink rings; since 2026-11-22 gold ringed in ink, its middle gilt). The show has no Third Prize |
| **The notice board with petitions** (taking sides in a feud) | **Milestone 3's Regard** (m3a 3.7) | A favour that is a small choice ("is the hedge over the line?") is not drawn on the favours corkboard: its note sends the player to the parish notice board, where the two petitions are, so the choice and its cooling are milestone 3's, and the corkboard stays a personal one (each asker's own paper, in the Docket), distinct from the public board |
| **The pay slip** (`PaySlip` in `Deliveries.jsx`) | Milestone 2's, "lifted into its own file when a second pastime needs it" (rpg-milestones 3b) | Not needed: each pastime here pays on its own object (the box's chalk, the frank, the clicker card, the log book, the rosette). Left in place |
| **Spare Parts, Assorted** (Catalogue kind `part`) | **Milestone 3's** (m3a 3.4: one part kind, held as gained minus used) | Paid by three pastimes (below) |

**Sounds and buzzes: one list.** Three designs add sounds to `src/lib/sound.js`. To build each once:

| Sound | Defined by | Milestone 5 uses it for |
| --- | --- | --- |
| `playPin` | Milestone 3 (m3b, the rosette's pin; m6 lists it too, the same one) | The favours' pin, the show's rosette |
| `playPaper(kind)` | Milestone 3 (m3a: stamp, tear, page, ratchet, scissors, bow, pencil) | Adds two kinds at the end: `rustle` (a note coming down), `flick` (a scorecard turned). Replaces this design's `playRustle` and `playFlick` |
| `playReel`, `playPlip`, `playGloop`, `playShutter`, `playSnap`, `playFrank`, `playClicker`, `playFlag`, `playDrumTick` | Milestone 5 | Fishing, postcards, gnomes, rides |
| Buzz `pin` | Milestone 3: `[14, 40, 20]` | Used as is (this design's `pin: 8` is dropped) |

Whichever track builds first adds its sounds; the others take them in with `main` and add only their own (rpg-milestones
3a: shared files grow at the end only).

**New shared services** (named so the next milestone uses them, not a copy):

| Service | Where | Who needs it |
| --- | --- | --- |
| **`pickPeople(seed, { from, roles, temperaments, tiedTo, count, avoid })`**: seeded picks of people, stable as the town grows, as `pickPlaces` is for places | `src/lib/places.js`, beside `pickPlaces`, over the people registry, `rolesFor` and `tiesOf` | The show's judges, the day's fares, favour-givers and chains (here); milestone 7's chapter casts (m7 4.4 step 4); milestone 6's rivals |
| **Conditions**: `holdsNow(tags, { day, hour })` and `canHold(tags, { day, days })` over `contextOn` and `weatherAfter` | `src/lib/conditions.js` | Fish, moments, favours (here); milestone 7's weather beats; milestone 3's custom of tonight's cows |
| **Tiered day pay**: `tierClaims(sources, best, earned)`, the "best of the day, pay only the difference" rule | `src/economy/tiers.js`; Deliveries' `CLASS_CLAIMS` moves onto it with its tests unchanged (a refactor, nothing a player can see) | The car show (here); milestone 3's customs (their claims by way) |
| **Pastime goals in the quest engine**: one step kind, `{ goal: { fact, subject, match } }` (a view photographed, a fish caught at a water, a gnome counted, a fare carried to someone, a delivery level), done when the fact is reported after the step opened | `src/rpg/quests/engine.js` and `validate.js`, beside milestone 3's `custom` step | Favours and chains (here); milestone 4's and 7's chapter resolutions (`find`, `deliver`, `perform` through the pastimes); errands |

**Parts** (economy decision 7: pastimes, errands and favours pay parts; milestone 3 settled one kind): the first fare of
the day gives one; each favour gives one, a chain's last link two; the car show gives two for First Prize or better,
once a month. Fishing, gnomes and postcards give none (they give "things to keep and give", economy decision 10).
Paid through the same `gained` path milestone 3 uses for Deliveries' parts.

**The record's size** (rpg-milestones R4 and the save's limits). A year of play, compact keys:

| Field | About |
| --- | --- |
| `fishing` (70 species) | 5 KB |
| `gnomes` (24) | 1.5 KB |
| `views` (rack 100, pouch 12) | 7 KB |
| `favours` (done: the last 60) | 2 KB |
| `rides` (log: the last 30) | 3.5 KB |
| `show` (24 months) | 0.7 KB |
| **Total** | **about 20 KB** |

The caps (`favours.done` 60, `rides.log` 30) are this pass's; section 5.8 and 6.8 follow. **Published dark first**: the
six fields' sanitize and merge rules go to `main` with step 0, at least four weeks before the layer can be switched on
(R4), even though nothing writes them until their pastime is built.

---

## 2. Fishing: Hazard's field notes and the tackle box

### 2.1 Look sheet

- **The job**: an old-school pond angler, sitting on their tackle box on the bank, rod propped on a forked stick.
- **The objects**:
  - **Hazard's field notes**: Barnaby Hazard's own catch log (compendium 2.2), a fat notebook in green oilcloth with a
    pencil in the spine, a water ring on the cover, pages ruled into columns (Date, Water, Fish, Length, Weather,
    Notes). His comic species notes are printed in his hand; the player's catches are pencilled under his. A pressed
    leaf in the Puttington pages (the one touch of wear).
  - **The tackle box**: a green tin cantilever box, brass catches; when it opens, two trays fan out (floats, a tin of
    bread, a spare spool). Its lid is the screen's top: the water's name on a brass plate, and "Paid for today" chalked
    on it once the day's three catches are paid.
  - **The measuring board**: brass, ruled in centimetres, with the Ministry's conversion engraved at the end ("10 cm:
    about one scorecard").
  - **The float**: a quill float with a red tip, drawn in 3D on the water (H1).
- **Palette** (tokens): tackle-box green `#087A56` on mint `#BDF0DC`; brass `#D99700` on sun `#FFC533`; oilcloth green
  `#087A56`; the float's red tip pink `#CC2A5C`; water sky `#CFE6FF`; pages paper `#FFF8E7` and newsprint `#F5EEDB`.
- **Type**: Caveat for Hazard's notes and the player's entries; Newsreader for the printed column heads and the brass
  plate.
- **Signature gesture**: **the float going under.** Everything else waits for it.
- **Sound**: a reel's soft ratchet on the cast, a float's plip as it lands, three tiny plips for nibbles, a deeper
  "gloop" for the pull, a splash when the fish is let go. **Buzz**: a light tick per nibble, a long pull on the bite.
- **Why**: fishing is the one pastime about patience and reading, so its object is a book you read while you wait.
  Nothing else in the layer is green tin and oilcloth.

### 2.2 The loop

Walk to any water you can reach (Puttington's Duck Pond, the Atoll's lagoon, the Canton's millstream, Hazard's
Waters, a generated province's pond) and tap the "Fishing" board on its bank. The citizen sits on the tackle box with
the rod propped, the camera settles low over the water, and the box opens with Hazard's notes beside it: who is biting
here today, and the rhythms of those you know. Tap **Cast**: the float plips down. After a few seconds a fish nibbles
in its own rhythm (twice then a pull; three teases then a wait), and you tap **Strike** on the pull. Too early or too
late and it swims off looking pleased with itself, and you cast again at once. Caught, it lies on the brass board: its
length, its name, Hazard's note; **Photograph** puts it in the log's photo corner and **Let it go** slips it back with a
splash. Every fish goes back. The day's first three catches pay; the log fills forever.

### 2.3 Rules

- **Waters.** Every `water` spot of every district the player can reach (`spotsFor`), Puttington's Duck Pond (H4),
  and Hazard's Waters' stops (section 9). Read from the contract, never a list of ponds.
- **Each water has six fish**, from three or four Polyfork bodies recoloured and resized (rpg-design 13.2). The
  founding waters' fish are written (section 2.9); a generated province's six are dealt from its look and name
  (section 2.10). The 21 new waters (the owner, 2026-11-27) have more: seven at a lake and five at a river, a river's
  last a rare eel (planning doc new-waters-fish-approved-2026-11-27). Ids are append-only (they key the log and the `fishlog` claim).
- **Which fish bite today.** Each fish has conditions read as `contextOn` tags (`weather:showers`, `season:frost`,
  `event:...`); a fish with none bites any time. **No fish waits for a time of day** (the owner, 2026-11-27: the town
  keeps one fair afternoon and has no day and night): the founding and Hazard's fish that waited for an hour bite in a
  weather or a season instead (the tables below), the frontier lakes' became any-time fish, and a generated
  province's are read back without any hour their stored positions name (`noHours` in fishing.js; `FISH_WHENS` and
  `GEN_TIMES` stay as they are, append only). Of those whose conditions hold, the day deals which
  are "about" (`rpg|fish|<day>|<water>`: four of the six on most days, never fewer than two), the same for everyone.
  The box's first page lists them as "Biting today" by their silhouette, named only once caught.
- **A bite.** Seeded by the player, the day and the cast (`rpg|cast|<seed>|<day>|<water>|<n>`): which of today's fish,
  the wait before the first nibble (2 to 6 seconds since 2026-11-28; 3 to 9 before), and the fish's length. Each fish's rhythm is fixed: `N` a nibble
  (a dip of 0.35 s), `·` a short gap (0.6 s), `—` a long gap (1.4 s), `P` the pull (the float goes under and stays).
- **The strike window**: 0.8 s from the pull (TUNING); the Angling knack widens it to 1.0, 1.2 and 1.4 s. A strike
  during a nibble is "too keen"; no strike within the window is "it's off". Either way the line comes in, and **Cast**
  is offered again at once.
- **No one is left out.** Three misses in a row on the same fish in one day, and the next time it bites it "takes
  pity": the pull holds for three seconds. Said on the log in Hazard's hand: "Taken pity on you. Happens to us all."
- **Rarer catches.** A water may have one rare fish (a weight of 1 against the others' 6); each Angling step doubles
  its weight. The coelacanth is the rarest of all (section 2.9).
- **Junk**, about one cast in twelve: a lost golf ball, a rubber duckling, a boot (if Polyfork has one; otherwise a
  teapot). Junk is logged on the log's last page ("Also found") and never pays.
- **Photograph** stands the citizen up holding the fish for a moment and takes the picture with the town's camera
  (H2 `capture`), into the log's photo corner for that species: one per species, the latest, kept in its own store and
  **never among the garden's postcards** (owner, 2026-11-14; 2.8). It reports `photo.taken` with `fish`.
- **Leave any time**: the back key closes the box and the citizen stands up. A cast in the water is simply reeled in.

### 2.4 Discovery and the world

- **Discovery**: the Angler at the Duck Pond, day 4 to 7 (1.5). The first time, the Angler hands over Hazard's notes
  ("Hazard's own notes. Forty years I've been proving him wrong. Not once.") and the player's first cast is at the Duck
  Pond with the Pondmaster guaranteed to bite (and to take pity at once if missed).
- **In the world**: a small painted board, "FISHING", on a post on each water's bank where the player sits (H1, a
  `signpost` model with a painted plate; stand-in from primitives); the propped rod and the tackle box beside the
  sitting citizen (Polyfork `propped-fishing-rod-072978`, `tackle-box-efd0ee`); the float on the water. The Angler
  walks the Big Loop as now and stops at the pond more often in the morning (no change to the walker: an offer line
  only).
- **The pink dot**: never. Fishing is chosen freely.

### 2.5 States

- **First time**: Hazard's notes open on the Duck Pond's page with one margin note in the Angler's hand: "Tap Cast.
  Wait for the float to go right under. Not the little dips. Right under." Shown once.
- **Nothing logged here yet**: the water's page shows six empty ruled lines with Hazard's notes pencilled faint and the
  fish drawn as grey silhouettes.
- **Done for today**: the tin's lid is chalked "Paid for today" when the box opens; the strip under Cast says "3 of 3
  paid today. Fishing on is for the log." Casting is unchanged.
- **A fish new to the log**: the log's page turns to it and Hazard's note writes itself in (calm mode: it is there).
  The `fishlog` claim pays 30 once, shown as a line pencilled under the entry, "+30 to the Ministry's account", never a
  floating number.
- **The coelacanth**: a moment of its own (2.9).
- **Away for weeks**: nothing changes but the season's fish.
- **Two devices**: the log joins (2.8); the photo is on the device that took it, the other shows Hazard's own pen
  sketch of the fish with "Photographed on your other device".
- **No water open**: Puttington's pond is always there.

### 2.6 Screens

Phone first (390 by 844), the busiest also at 360 by 740, and the main one at 1280 by 800. Boards on the canvas, row
"Fishing":

| Board | What it shows |
| --- | --- |
| `FishLook` | The look sheet |
| `FishBox` | At the water: the tackle box open, the brass plate, "Biting today" silhouettes, today's paid count, Cast |
| `FishWait` | The float on the water, nibbling; the log as a narrow strip with the rhythm dots of the fish you know; Strike, large, thumb-reach |
| `FishWait360` | The same on a small phone |
| `FishCaught` | The brass measuring board with the fish, its length and Hazard's note; Photograph, Let it go |
| `FishMissed` | "It's off": the line in, Hazard's comment, Cast again |
| `FishLog` | Hazard's field notes, a water's page: entries, photo corners, rhythms, the ones not yet seen |
| `FishCoelacanth` | The coelacanth on the board at the Mere: "PROVED RIGHT" pencilled across Hazard's page |
| `FishDesk` | Fishing at the lagoon on a computer: the scene left, the box and log docked right (the design system's docked panel). **Superseded (C17, 2026-11-15):** the box and log as a wide board (`DeskBoard`) under the scene's line |

### 2.7 Copy (strings, prefix `fish`)

| Key | Text |
| --- | --- |
| `fishBoard` | Fishing |
| `fishOpen` | Sit down and fish |
| `fishAnglerOffer` | Spare rod. Sit down before you scare them. |
| `fishAnglerHandover` | Hazard's own notes. Forty years I've been proving him wrong. Not once. |
| `fishFirstTip` | Tap Cast. Wait for the float to go right under. Not the little dips. Right under. |
| `fishBiting` | Biting today |
| `fishUnknown` | Not yet caught |
| `fishCast` | Cast |
| `fishStrike` | Strike |
| `fishPaidCount` | {n} of 3 paid today |
| `fishPaidDone` | Paid for today |
| `fishPaidDoneLine` | 3 of 3 paid today. Fishing on is for the log. |
| `fishWaiting` | Waiting. |
| `fishNibble` | Nibble. |
| `fishPull` | It's under. Strike now. |
| `fishTooKeen` | Too keen. It's off, looking pleased with itself. |
| `fishTooLate` | It's off. It'll be back tomorrow, looking pleased with itself. |
| `fishPity` | Taken pity on you. Happens to us all. |
| `fishLength` | {cm} cm |
| `fishScorecards` | About {n} scorecards |
| `fishNew` | New to the log |
| `fishNewPay` | +30 to the Ministry's account |
| `fishBest` | Your best |
| `fishPhoto` | Photograph |
| `fishRelease` | Let it go |
| `fishReleased` | Back it goes. |
| `fishJunkBall` | A golf ball. Somebody's long putt, at last. |
| `fishJunkDuck` | A rubber duckling. Possibly the big one's. |
| `fishJunkBoot` | A boot. Hazard's notes have a column for this. |
| `fishOtherDevice` | Photographed on your other device |
| `fishLogTitle` | From the field notes of Barnaby Hazard |
| `fishLogCount` | {n} of {total} logged |
| `fishAlsoFound` | Also found |
| `fishRhythm` | Its rhythm |
| `fishCoelacanthLine` | Thought extinct. The Ministry has a form for it. |
| `fishProved` | PROVED RIGHT |
| `fishPlaque` | Confirmed by {name}, Newcomer |

Screen-reader names: the float is "Your float"; a rhythm is read as words ("nibble, nibble, pull").

### 2.8 What it records

`save.ministry.fishing` (new field, `src/lib/ministry-record.js`):

```
fishing: {
  log:   { <fishId>: { first: "2026-11-20", best: 312, at: "puttington:duck-pond", n: 4 } },  // best in mm
  junk:  { ball: 2, duckling: 1, boot: 0 },
  pity:  { day: "2026-11-20", <fishId>: 2 },           // misses in a row today, for "taken pity"
  proved: "2026-12-03"                                  // the coelacanth's first catch, or absent
}
```

The photos stay on the device that took them, in the garden postcards' IndexedDB database in a third object store,
**fish**, one picture a species (480 wide, the latest), apart from the garden's 24 and 8 and from the views; about 2 MB
for every fish there is. Registered in `src/lib/device-stores.js` and `docs/player-data.md` 13 with the views store.

Join: `log` by fish, `first` the earlier, `best` the larger, `n` the larger (never the sum: a log can undercount
across devices, never double), `at` the one with the larger `best`; `junk` the larger of each; `pity` only for today,
the larger; `proved` the earlier. Cleaned: fish ids from the list only, at most the list's length; `best` 1 to 2000.
Pay is the claims (1.4): the screen reads the day's `fish_1` to `fish_3` from the save to say "2 of 3 paid".
Facts: `pastime.finished` (`fishing`) for each paid catch, `photo.taken` (`fish`), `item.found` (`junk:<what>`).

### 2.9 The fish of the founding waters (Barnaby Hazard's notes)

Bodies are Polyfork's own, each fish built with its own colours and shape (`src/rpg/pastimes/fish-looks.js`, owner
2026-11-17: "adjust the body shapes and vary the colours and patterns so they feel more distinct"). Every species is
invented, so a freshwater fish may wear a sea fish's body when it reads right: the perches and the Miller's Thumb are
groupers (`grouper-base`), the pikes barracudas (`barracuda-base`, `great-barracuda-8dd12b`), the daces wrasses
(`cleaner-wrasse-base`), the minnow, the whitefish and the Flamingo Chromis chromis (`chromis-base`); the rest of the
fresh water is `koi-base` in four coats (patched, solid, dark-backed, speckled) and different depths, fins and
barbels. The lagoon: `chromis-base`, `yellow-tang-base`, `flame-angelfish-ce502b`, `banggai-cardinalfish-21f6fc`,
`foxface-rabbitfish-6a7006`, `firefish-base`; and `coelacanth-base`. The same look builds the fish held up in 3D and its
picture in the tin (`public/fish/<id>.webp`, rendered by `npm run fish:pictures`). Rhythms: `N` nibble, `·` short
gap, `—` long gap, `P` pull.

**Puttington: the Duck Pond** (under the giant rubber duck)

| Id | Name | Body, colour | Bites | Rhythm | Hazard's note |
| --- | --- | --- | --- | --- | --- |
| `pondmaster` | The Pondmaster | koi, gold | Fair (`weather:fair`) | N · N · P | Large. Self-important. Bites on a fine day. |
| `drizzle-perch` | Drizzle Perch | grouper, slate blue, mottled | Rain (`weather:showers`, `weather:downpour`) | N — N · N · P | Only in the rain. Disapproves of loud hats. |
| `bandstand-bream` | Bandstand Bream | koi, deep, solid brass | Any time | N · P | Hums along to the band. There is no band. |
| `spotted-scorecard` | Lesser Spotted Scorecard | koi, white with ink patches | Any time | N · N · N · P | Keeps its own count. Disputes yours. |
| `moonlit-minnow` | Moonlit Minnow | chromis, midnight blue, silver belly | Fog (`weather:fog`) | N — — N · P | Pale as moonlight. Comes out in the fog. Very shy. |
| `ducks-shadow` | The Duck's Shadow (rare) | koi, solid near black | Fog (`weather:fog`) | — N P | Lives under the duck. Considers it family. |

**Pink-Beak Atoll: the lagoon**

| Id | Name | Body, colour | Bites | Rhythm | Hazard's note |
| --- | --- | --- | --- | --- | --- |
| `flamingo-chromis` | Flamingo Chromis | chromis, pink | Any time | N · N · P | Stands on one fin when nobody is looking. |
| `tribunal-tang` | Tribunal Tang | yellow tang, grey with gold fins | Fair weather | N — N · P | Sits in judgement. Finds you guilty of standing there. |
| `sunset-angelfish` | Sunset Angelfish | flame angelfish | Summer (`season:summer`) | N · N — P | Only in summer. Insists on being photographed from the left. |
| `lifeguard-cardinal` | Lifeguard Cardinal | cardinalfish, red and white | Any time (heat until 2026-11-27, owner) | N · N · N · P | Patrols the shallows. Whistle not included. |
| `foxface` | Suspicious Foxface | foxface rabbitfish | Breeze (`weather:breezy`) | N — — P | Suspicious of the wind, and of you. |
| `arcade-firefish` | Penny Arcade Firefish (rare) | firefish, neon | Showers (`weather:showers`) | N · P · | Hoards bottle tops. Claims they are tokens. |

**Windmill Canton: the millstream**

| Id | Name | Body, colour | Bites | Rhythm | Hazard's note |
| --- | --- | --- | --- | --- | --- |
| `millers-thumb` | Miller's Thumb | grouper, small, mottled brown | Any time | N · N · P | Grumbles about the flour in the water. |
| `turnstone-trout` | Turnstone Trout | koi, slim, stone with dark patches | Any time | N · N · N · N · P | Counts the sails. Loses count. Starts again. |
| `sluice-gudgeon` | Sluice Gudgeon | koi, slim, grey, dark back, long barbels | Downpour (`weather:downpour`) | N — N · P | Goes wherever the sluice says. Has never once disagreed. |
| `breezy-dace` | Breezy Dace | wrasse, silver with a blue line | Breeze | N · — N P | Swims faster when the sails turn. Takes the credit. |
| `lockkeepers-pike` | The Lock Keeper's Pike | barracuda, olive, dark bars | Overcast (`weather:overcast`) | — N — N P | The Lock Keeper says it is his. It says otherwise. |
| `flour-carp` | Flour-Dusted Carp (rare) | koi, deep, cream with tan patches | Harvest (`season:harvest`) | N · N — — P | Dusted white. Nobody knows how. Everybody suspects the mill. |

**Hazard's Waters: the Mere** (the big lake's jetty, section 9)

| Id | Name | Body, colour | Bites | Rhythm | Hazard's note |
| --- | --- | --- | --- | --- | --- |
| `far-rower-perch` | Far Rower's Perch | grouper, green, mottled | Any time | N · N · P | Followed my boat from the first jetty to the last. Loyal, or lost. |
| `plaque-bream` | Plaque Bream | koi, deep, solid bronze | Any time | N — N · P | Lives under my plaque. Has read it. Unimpressed. |
| `mist-char` | Mist Char | koi, slim, lilac with pink marks | Fog | — — N P | Only in fog. Possibly made of it. |
| `mere-monarch` | Mere Monarch | koi, deep, gold with a crimson back, long fins | Summer (`season:summer`) | N · N · N — P | Rules the Mere. Does no work. |
| `snowmelt-whitefish` | Snowmelt Whitefish | chromis, white | Snow (`weather:snow`) | N — N — P | Comes up when it snows, to see what the fuss is. |
| `coelacanth` | **The coelacanth** (legendary) | coelacanth | Fog (`weather:fog`) | N — — N — — P | Saw it once. Nobody believes me. |

**The coelacanth.** It bites only at the Mere, only in the fog, about one cast in fifty (one in thirty-five, twenty-five
and twenty with each Angling step), and it always takes pity (the pull holds three seconds): finding it is the feat, not
the timing. The first catch is a moment: the board shows it whole, "PROVED RIGHT" is pencilled diagonally across
Hazard's page in the player's hand, and Hazard's plaque on the Mere's jetty gains a small brass line, "Confirmed by
{name}, Newcomer", **in that player's own view of the world** (H1, a placed plate on the plaque). It enters the log as
any fish does and pays the `fishlog` 30; its reward is the line, never coins.

**The Duckway** (the river from the Canton to the Atoll; Volume Two races ducks on it, so its fish are about ducks and
speed; bodies in `fish-looks.js`: the roach a silver koi with red fins, the chub an olive koi with red fins, the lane
dace a wrasse with a bold lane stripe, the gudgeon a sandy koi with a navy back, the pike a barracuda with yellow bars,
the carp a yellow and orange koi): `racing-roach` (any time; "Practises for the race. There is no race for fish."), `current-chub` (breeze),
`lane-dace` (breezy; "Keeps to its lane. Signals."), `ferry-gudgeon` (any; "Rides the current both ways for the
company."), `starting-pistol-pike` (overcast; "Bites the moment you look away."), and `golden-duckling-carp` (rare,
spring; "Bright yellow. Swims in a straight line. Suspicious.").

### 2.10 A generated province's six

> Reconciled with milestone 7 (`docs/design/m7-compendium.md` 4.10, R10): a generated province's six fish are dealt
> once at approval into its pack (`fish`, `src/lib/chapters/packs.js`) by these rules and lists, stored as positions;
> fishing reads them from the pack, so a growing list never changes a released province's fish.
> As built (B21, 9.2): seven positions a fish (`src/lib/fish-gen.js`); the colours are the district's own (its accent,
> green and ground), read when the fish are; the rare one's weather is a seeded pick from `FISH_WEATHERS`.

When a generated district offers a `water` spot (section 9.2), its six are dealt once from the province id (the same
for everyone, forever): bodies from `koi-base` (a pond or stream) or the reef bodies (a coast, later); colours from the
province's own palette (`provinceProfile`); names from two append-only word lists, an adjective from the province's
theme words (`docs/economy.md` 13.2 already has them by theme) and a fish noun ("Perch", "Bream", "Roach", "Dace",
"Minnow", "Gudgeon", "Carp", "Char"); conditions from the province's weather and one dealt time of day; rhythms from a
list of twelve; notes from a list of thirty Hazard-voice notes ("Unremarkable. Proud of it."), never two the same in a
water. Ids are `<province>:<n>`; the `fishlog` claim pays only the founding and Hazard's lists by id, and a generated
fish's first entry through a daily `fishlog_new` slot (30, once a day), so a crafted id mints at most 30 a day.

### 2.11 Every player

The float's dips are the information, so each also has a sound, a buzz and a live-region word ("nibble", "it's
under"); a player with sound and buzz off reads the float, and in calm mode the dips are a ring that pulses once,
not a bob. Strike is the whole bottom third of the screen as well as its key (any tap there strikes), so the thumb
need not find a target. "Taken pity" means nobody is left without a catch.


### 2.12 As built (2026-11-16)

Where the build differs from the above, or leaves something for later:

- **Waters open now**: Puttington's Duck Pond, the Atoll's lagoon, the Canton's millstream, **Hazard's Waters**, and
  the frontier provinces' own lakes (2026-11-20, branch `waters`):
  - **Hazard's Waters** are world data (`src/lib/waters.js`): a lake placed at a block corner, a river from one place
    to another along the borders, each shaped by its own seed and kept clear of every green and place. The map's
    ground works out a bridge wherever a lane crosses and a fishing stop at each bridge and at the Mere's jetty
    (where the car parks, the seat, the deck, the board's foot, where the line goes in). The Duckway opens with the
    Canton or the Atoll, the Mere with the first frontier province. Pulled up at a stop, the map's card offers "Sit
    and fish": the bank camera on the map, the citizen on the jetty's end or the bridge's parapet, the same tin; each
    water is one log, `hazard:<water>`, whichever stop.
  - **The frontier provinces' lakes** (Marshmallow Lakes, Soggy Bottom, Far Shore): a `lake` water spot on each
    district's own pools (`lagoon: true`), fished from a bank worked out from them (`lagoonBank`); six fish each,
    dealt once by `dealSix` and written down (`src/rpg/pastimes/province-fish.js`), paid through `fishlog_new`.
  - **Monthly generated provinces** have no water yet: the generator is frozen, and their fish wait for milestone 7's
    `pack.fish`.
- **The board** is a placed thing on the bank, not on the water: placed things take `params.bank`, which the engines
  turn into a point a step to the side of the citizen's place (odd nudges the other side, each pair a step further
  along). The tackle box and the propped rod stand there too while the citizen sits; a caught fish is held up over
  the water for its photograph.
- **The bank camera** looks down past the float, with the citizen to one side (`src/game/framing.js`), so the float
  stays above the middle of the picture and clear of the tin along the bottom.
- **Playing the fish** (the owner's option B, 2026-11-16, from mockups in the session): after the strike, every rare
  fish and any fish in the top tenth of its size range (the top third until 2026-11-28) fights before it lands (`fights`, `fightFor`, `fightStep`).
  It runs left or right and rests in turns dealt from the cast; the player drags the brass knob against the run and
  holds the middle of the pad to reel while it rests (arrow keys and Space on a keyboard). Reeling into a run draws the
  line too tight: it slips and eases once let go. **Nothing ever snaps**, so a hooked fish always lands; a calm camera
  lands it at once. The tin shows line tension and line out, Hazard comments beside it, and the float bobs at each turn.
- **Temperaments and size** (the owner, 2026-11-27, planning doc new-waters-fish-approved-2026-11-27, "Temperaments"):
  a fish's `temper` sets the rhythm of its fight (`TEMPERS` in `src/rpg/pastimes/fishing.js`): steady (the default:
  the rhythm every fish had before, though size now scales it too, so no fight is exactly as before), sprinter (runs
  x1.45, rests x0.6, reeling in a rest x2.35), sulker (runs x0.7, rests x1.6, its rests heavy: reeling x0.6) and
  zigzag (runs x0.6, rests x0.7, a new direction every run). Where the catch sits in its size range (0 to 1) scales
  its runs a little (0.95 to 1.10) and its line out fully (0.85 to 1.25), never its rests (the owner: size counts less
  on runs, fully on the line). Tier strength applies on top. A common fish fights only from 0.9 of its range (2/3
  until 2026-11-28), so its runs are x1.085 to x1.10 and its line x1.21 to x1.25.
- **Tuned to a typical player** (the owner, 2026-11-27: real players, not frame-perfect play). The model answers each
  turn 0.25 s late; every fish that fights, at the top of its range, 200 casts each, at 30 frames a second and at the
  engine's slowest step (0.1 s). Targets: median about 15 s or under for a common fish, 30 for a rare one, 60 for a
  legendary one; the slowest cast in twenty no more than about 1.6 times the median; nothing unlandable
  (`tests/fish-tempers.test.js`, which prints the table). The sprinter's reel is x2.35, where a sprinter takes about
  as long as a steady fish of its tier; the owner's first "about x1.6" left a rare sprinter at 34 s. Its rests were
  not lengthened. With the 126 fish (medians and p95s, 30 frames a second):

  | Tier and temper | Fish | Median | p95 |
  | --- | --- | --- | --- |
  | common steady | 44 | 12.8 s | 16.0 s |
  | common sprinter | 11 | 12.9 s | 15.1 s |
  | common sulker | 21 | 13.2 s | 15.1 s |
  | common zigzag | 23 | 12.3 s | 13.9 s |
  | rare steady | 6 | 24.7 s | 29.2 s |
  | rare sprinter | 8 | 26.0 s | 32.9 s |
  | rare sulker | 5 | 21.7 s | 24.9 s |
  | rare zigzag | 6 | 23.1 s | 27.5 s |
  | the coelacanth (legendary steady) | 1 | 54.7 s | 73.1 s |
  | the Wanderer (legendary sulker) | 1 | 38.0 s | 44.6 s |

- **The feel pass** (the owner, 2026-11-28: planning doc fishing-fun-review-2026-11-28, every item approved). The
  table above was the tuning of 2026-11-27; the fights are now shorter and always end:
  - **The fish tires** (`FIGHT_TIRE`, `tiredAt`): a common fish from 4 s (spent 4 s later), a rare one from 6 s (7 s
    later), a legendary one from 12 s (10 s later). A tiring fish takes less line on its runs and the line slips less
    when tight; a spent one can be reeled in even as it runs, at `TIRED_REEL` (0.35) of a rest's speed, and the pad
    says "It's tiring. Reel it in!". Left alone a fish still never lands. A player 0.8 s behind lands every fish within
    20, 50 and 100 s by tier; one who only ever holds the reel lands it in the end, slower than one who reads it.
  - **Shorter fights** (`FIGHT_LINE`): line out at the strike is 1.2, 2.4 and 3.0 m by tier before size (was
    `2.5 + 2 x strength`), and only the top tenth of a common fish's range fights (`FIGHT_TOP` 0.9). The model player
    is now half a second behind (as a thumb on a phone is); targets about 6, 15 and 30 s (the test allows 6.5, 17 and
    34), the slowest cast in twenty within twice the target. This replaces the 2026-11-27 spread rule (the slowest cast
    in twenty within 1.6 times the median): a fight this short lands in its first rest or its second, so a common
    fish's p95 runs to about 1.8 times its median (5 s against 9 s), and the rule now bounds the time itself. At 30 frames a second: common 4.3 to 5.2 s median by
    temper, rare 12.4 to 16.5 s, the coelacanth 31.5 s and the Wanderer 23.9 s.
  - **The wait** is 2 to 6 s, and a **shadow** comes in to the float `SHADOW_LEAD` (1.6 s) before the first nibble
    (never before 0.6 s), circling in and then round it (`shadowOf`: small under 20 cm, medium, big from 45 cm, huge
    for a legendary; junk is small). It dives with the pull. Drawn by the placing routine (`shape: "shadow"` in
    `src/game/placed-scene.js`); with reduced motion it fades in and keeps still.
  - **Cast again** is on the measuring board: the fish goes back and the line goes out in one tap ("Let it go" stays,
    below, back to the box).
  - **A fish the log knows gets no "Strike now"**: the pad stays tin and only its little float goes under. On every
    pull the 3D float now goes right under and stays there (`sunk` on its placed entry; a nibble still only dips it),
    so the float, the plop, the buzz and the rhythms on the card are the tell.
  - **Guards** (adversarial review the same day): no strike in the first half second of a cast, so a double tap on
    Cast again is not a "too keen" miss; Cast again, Let it go and Photograph wait for a photograph being taken. A new fish, the first cast and a fish taking pity still get the brass "Strike!". Screen readers still hear it.
- **After the catch** (the owner, 2026-11-30: planning doc fishing-catch-review-2026-11-30 and the canvas "Puttlandia:
  after the catch"):
  - **The catch camera** (`kind: "catch"` in `src/game/framing.js`; the map's `frameStop(stop, "catch")`): from a few
    metres out over the water, a little to one side, at the citizen stood holding the fish up. It holds through the
    beat and the board (with `lift` on the board, so the citizen and the fish sit above the panel), goes back to the
    bank on Cast again or Let it go, and the town's building signs stay down while it holds.
  - **The fish is held in front** of the citizen at chest height, side on across them (`handsPoint`, was out to their
    right at the shoulder), at `HELD_LARGER` (1.5) times its length (`heldHeight` in `fish-looks.js`; it was about four
    times). The pikes' slim barracuda bodies are held at their own height (`SLIM_TALL`).
  - **The beat**, by kind of catch (`catchMoment`, `CATCH_BEAT`): a repeat goes straight to the board with the pencil;
    a fish new to the log gets 1.2 s with "Caught!", its name, its length and Hazard's note over a soft scrim at the
    top, a NEW TO THE LOG stamp beside the citizen, and four soft notes (`playMoment("catch")`); a rare one 2 s, a
    RARE SIGHTING stamp and a bright run after (`playMoment("rare")`); a legendary one 3 s, ONE FOR THE BOOKS (the
    coelacanth's first: PROVED RIGHT) and the ace fanfare. A tap, Space or Enter skips it; the board's keys wait
    400 ms after it rises so a second tap never lets the fish go unseen.
  - **The board** draws the fish to scale on a ruler as long as the water's biggest fish, its legendary aside
    (`rulerFor`, at least 30 cm, to the next 10), with a dashed "your best" mark on a smaller catch; the length once
    ("56.6 cm · about 6 scorecards"); what it paid as chips, with "Your best" and "Caught N times". On a computer the
    ruler sits beside the words, and Hazard's notes take the height of the card beside them (no empty stripe).
  - **The photograph** is taken from the catch camera, cropped round the fish held up (`capture(aspect, { centerY,
    tall })`), so the photo corner shows the citizen and their catch, not their back.
- **On the pad** a heavy rest's reel zone is solid and darker and the reel spins slower; a sprinter's is tinted gold
  (seen with reduced motion too) and spins faster. The status says which ("It's sulking. Keep reeling.", "Short rest.
  Reel in fast!"), Hazard's run lines are chosen by temper, and his rest lines by the rest's tone.
- **The wait** reads "Wait for it…" on a tin pad, which turns brass and says "Strike!" only once the float is under;
  beside it, the rhythms already known at this water. The notes go away while the line is in.
- **The strike window runs from when the pull is shown**, not from when it was due: a slow frame never costs the
  player the fish. A strike before the pull is shown is too keen.
- **The day's casts** are dealt from the device, the day, the log's own count and the casts this visit, so sitting
  down again does not deal the same bites.
- **The photographs** are a database of their own (`puttlandia_fish`, `src/lib/fish-pictures.js`), as the views
  are, rather than a third store in the garden's. A fish logged with no picture on this device shows its rendered picture;
  the record does not say which device photographed it, so "Photographed on your other device" is not shown yet.
- **On a computer** (C17): the scene stays in view, so the box and Hazard's notes are one wide oilcloth tin along the
  bottom, side by side, not a board over a scrim. A phone has the tin as a sheet, the notes a page away.
- **The Angler** offers in town only (he walks the Big Loop); taking the offer hands over the notes and sits the
  citizen at the Duck Pond, where the first cast is the Pondmaster.
- **The fish's own looks** (owner, 2026-11-17): the tin shows each fish as its Polyfork body rendered with its look
  (`public/fish/<id>.webp`), the one held up in 3D is built with the same look (`params.model`), and a fish not yet
  caught is its body's grey silhouette. A generated province's fish are the plain koi picture tinted in the page.
  Hazard's sketch is gone: a photograph still takes the photo corner once taken. The photo corner is warm grey
  `#E6DECF` (the owner, 2026-11-27, option A), and a tall catch (the hermit crab) fills the frame rather than
  sitting letterboxed (`pictureOf`'s `tall`).
- **Holding the fish up**: for its photograph the citizen stands and holds the fish out beside them (the engines'
  `holdUp`, a placed thing's `params.hands`).
- **The Angler's stop**: all day he stands by the board at one open water stop on the map, the same for everyone that
  day, with a word on the stop's card about what is about there. (From 6 am to noon only until 2026-11-27, owner: the
  town keeps one fair afternoon.)
- **The coelacanth's brass line** (2026-11-22): a small brass plate in front of Hazard's plaque at the Mere, in that
  player's own view (a placed thing with `params.at: "plaque"`), and `fishPlaque` on the Mere's card, once caught.
  Fish favours shipped separately (5.9, #110).

---

## 3. Postcards: the rack and the franking machine

### 3.1 Look sheet

- **The job**: the picture-postcard publisher and the post office that franks the card.
- **The objects**:
  - **The spinner rack**: a white wire postcard rack that turns, one pocket per view; each province is a tier of the
    rack with its name on a little enamel header. An empty pocket holds a pencil sketch of the view and how to find it
    ("The windmills, at dusk").
  - **The postcard back**: the divided back of a real card: "POST CARD" printed across the top, the message side ruled
    for the caption, the address side with three lines, a stamp box in the corner.
  - **The frank**: the red franking strike across the stamp: a round datestamp ("PUTTINGTON · 20 NOV 26") and five wavy
    lines; the tier is the frank's slogan, set in the wavy lines like a real slogan cancel.
  - **The pouch**: a small brown leather pouch with a brass press-stud, where unfranked cards wait, bound with an
    elastic band, until you carry them to the Post Office.
  - **The franking machine**: Gill's cast-iron counter machine, red with a brass lever, the card slid under its head.
- **Tiers as slogans**: **Postcard** (the plain wavy lines), **Fine Postcard** (the slogan "WISH YOU WERE HERE"),
  **Picture-Perfect** (the slogan "APPROVED VIEW" with the Ministry's small crown, struck in gold over the red).
- **Palette**: card `#FFFFFF` and newsprint `#F5EEDB`, frank red `#C8322B`, sky `#CFE6FF` for the picture's margins,
  pen blue `#2A3F8F` for the address lines, gold sun `#FFC533` for the Approved View crown.
- **Type**: Newsreader for the card's print and captions; Courier Prime for the datestamp; Caveat for the message line.
- **Signature gesture**: **the lever pulled at the counter, and the frank striking across the stamp**, a short downward
  thump with a tiny bounce.
- **Sound**: the franking machine's two-part "clunk-chunk". **Buzz**: one firm press.
- **Why**: the garden's postcards (built in 2.6e) are keepsakes; this pastime is collecting views, so its object is the
  rack you fill and the post office's frank that makes each one official.

### 3.2 The loop

Each province has a handful of views: its landmark, a view from its high place, a person at work, and moments that
exist only at an hour or in a weather (the windmills at dusk, the flamingos in the rain). Tap the camera key in town or
in a province and the world clears to a viewfinder; drag and pinch to frame, and the shutter takes the picture. The game
finds which view it is and judges the framing, and the card slips into your **pouch**, unfranked. Carry the pouch back
to the Post Office (owner, 2026-11-14), where Postmaster Gill slides each card under the franking machine and you pull
the lever: the frank comes down, plain, "Wish you were here" or "Approved view", and the card goes into its pocket in the
rack and onto the province's page of the Census Book. Each morning Gill asks for one view ("The Gazette wants the duck
at noon"); a card of it taken that day pays 30 when it is franked. Every view you never took before pays 20, the first
three taken in a day. Nothing in the pouch goes off: a card pays for the day it was taken, whenever it is franked.

### 3.3 Rules

> Reconciled with milestone 7 (`docs/design/m7-compendium.md` 4.10, R10): a generated province's dealt view is dealt
> once at approval into its pack (`photos`) by these rules, stored as positions; postcards read it from the pack.

- **Views** come from the story-places contract, never special-cased: every place's `landmark`, a `lookout` (or its
  `gathering` where it has no lookout), and a `shop` keeper at work; plus **moments**: hand-written for Puttington and
  the four founding provinces (3.9), one dealt for a generated province (its landmark at a dealt hour, or in its most
  common weather).
- **Moments are conditions** read as `contextOn` tags, as fish are. A moment can only be taken while its condition
  holds; its sketch in the rack says when ("after dark", "in the rain").
- **Which view is in the frame**: the camera asks the engine for the box on screen of each candidate subject in that
  place (H2 `boundsOf`); the biggest one fully or mostly in frame is the view. None: the picture is not a view; it is
  offered as a garden-style postcard instead (the existing 24 recent and 8 kept) and never goes in the pouch.
- **Framing tiers** (TUNING), judged at the shutter, from the subject's box `b` in a frame `f`:
  - **Postcard**: at least 60% of `b` inside `f`, and `b` at least 8% of `f`'s area.
  - **Fine Postcard**: all of `b` inside `f`, `b` 18% to 70% of `f`'s height, its centre inside the middle third.
  - **Picture-Perfect**: Fine, and its centre near a third line or the middle (within 6% of the frame), and, for a
    moment, the moment's condition holds. A person at work must be facing the camera (the engine says).
  The viewfinder shows the tier softly as the frame improves; the slogan is struck only at the counter.
- **The pouch**: a card taken goes into the pouch with its view, tier and the day it was taken. It holds **twelve
  cards**. A second card of a view already in the pouch replaces it if it is a better tier (the latest on a tie); a
  thirteenth different view asks which card to let go. Nothing in the pouch expires.
- **Franking, at the Post Office only** (owner, 2026-11-14). The `post.letters` slot shows the pouch under the round
  when it holds cards: each card in turn under the machine, the player pulls the lever (one tap a card; "Frank them
  all" after the first). Franking files the view in the rack (the best tier kept, the latest on a tie) and pays.
- **Pay belongs to the day a card was taken**, whenever it is franked: the day's view pays `view` (30) filed under the
  day Gill asked for it, if the card was taken that day; a view never franked before pays `view_new_1` to `view_new_3`
  (20 each) filed under its taken day, the first three taken that day. So a player who comes back to the Post Office a
  week later loses nothing, and there is never a rush.
- **The pink dot** goes on the Post Office's sign while the pouch holds cards (`setActivities("rpg", ...)`), so the
  return is found without help.
- **The day's view**: dealt by `pickPlaces` (`rpg|view|<day>`) from views the player can reach whose condition can hold
  today (time conditions always can; weather ones only if today's weather has them), the same for everyone with the
  same places. Gill asks for it at the Post Office, and the Docket lists it.
- **Better later**: a view can be retaken and franked again; the rack keeps the best.
- **Where the camera is**: a round camera key in town and in districts, in the right-hand column under the settings key,
  from the day postcards are met. In the viewfinder: the shutter (gold, centre bottom), "Borrow the hour" (golden hour
  or night, as the garden's Photo does, **but a borrowed hour never meets a moment's condition**), "Me in it", the
  pouch's count, and back.
- **Gifts**: a franked view can be given as a gift once gifts exist (milestone 3, 3.7: a postcard is a gift kind). Views
  and garden postcards are kept apart (owner, 2026-11-14, for fish photos; the same here): a view lives in the rack.

### 3.4 Discovery and the world

- **Discovery**: Postmaster Gill, day 5 to 7 (1.5). The first view asked for is always the Duck from the square
  (Picture-Perfect is easy there), and the Post Office is a few steps away, so the first franking follows at once.
- **In the world**: a white wire postcard rack outside the Post Office (`souvenir-stand-4ab3f6`, recoloured white and
  red; H1, after postcards are met) and the franking machine on Gill's counter (drawn on the card, not in 3D). A
  view's place has nothing added: the world is the subject.

### 3.5 States

- **First time**: the viewfinder's first-time note, in Gill's hand on a sticky label at the frame's corner: "Fill the
  middle with it. The Gazette hates sky." The first card into the pouch adds a second: "Bring it to me. I frank, you
  pull the lever. It's the best part."
- **Nothing in the rack yet**: every pocket holds its pencil sketch, so the empty rack is a list of things to see.
- **Cards waiting**: the pouch's count on the camera key and the viewfinder; the pink dot on the Post Office; the rack's
  pocket says "In your pouch".
- **The pouch full**: the thirteenth card asks which to let go, showing the twelve with their tiers.
- **Done for today**: the day's view is ticked on Gill's slip ("Today's view: franked"); new views taken after the
  first three that day are still franked and racked, with nothing pencilled beside them.
- **A moment out of its condition**: the rack's sketch says when; framing it anyway makes a fine ordinary view of the
  same subject.
- **Two devices**: cards in the pouch stay on the device that took them (they hold the pictures). The record lists
  them (3.8), so the other device's Post Office says "2 cards in your pouch on your other device" and franks nothing.
  Franked views join as before; a pocket filled on the other device shows its sketch, franked, with "Taken on your
  other device".
- **Away for weeks**: the pouch is as it was; each card still pays for its own day.

### 3.6 Screens

| Board | What it shows |
| --- | --- |
| `ViewLook` | The look sheet |
| `ViewAsk` | The Post Office: Gill asks for today's view, on a postcard-back slip under the round |
| `ViewFrame` | The viewfinder in Windmill Canton: corner marks, the subject's name appearing as it is found, "Fine" shown softly as the frame improves, the shutter, the pouch's count |
| `ViewFrame360` | The same on a small phone |
| `ViewPouch` | Just taken: the card face up, sliding into the leather pouch, unfranked, "Gill franks it at the Post Office" |
| `ViewFranked` | At the Post Office counter: the card under the franking machine, the lever pulled, "APPROVED VIEW" struck, the pay for the day it was taken |
| `ViewRack` | The spinner rack: Windmill Canton's tier, pockets filled, one "In your pouch", sketches |
| `ViewDesk` | The viewfinder on a computer, with the rack docked right |

### 3.7 Copy (strings, prefix `view`; the garden's own `postcard*` stay as they are)

| Key | Text |
| --- | --- |
| `viewGillFirst` | The Gazette is short of pictures. Take me a view of the duck and I'll frank it. |
| `viewToday` | Today's view |
| `viewAskLine` | The Gazette wants {view}. |
| `viewAskPays` | Pays 30 if you take it today. Bring it to me to frank, any day. |
| `viewTodayDone` | Today's view: franked |
| `viewCamera` | Camera |
| `viewFirstTip` | Fill the middle with it. The Gazette hates sky. |
| `viewFirstPouch` | Bring it to me. I frank, you pull the lever. It's the best part. |
| `viewShutter` | Take it |
| `viewBorrow` | Borrow the hour |
| `viewBorrowNote` | A borrowed hour makes a lovely card, but not a moment. |
| `viewMeInIt` | Me in it |
| `viewFound` | {view} |
| `viewNothing` | Not one of {place}'s views. Keep it as a garden postcard? |
| `viewIntoPouch` | Into the pouch. Gill franks it at the Post Office. |
| `viewPouchCount` | {n} in the pouch |
| `viewPouchFull` | The pouch holds twelve. Which card goes? |
| `viewPouchOther` | {n} cards in your pouch on your other device |
| `viewPouchHere` | In your pouch |
| `viewFrank` | Pull the lever |
| `viewFrankAll` | Frank them all |
| `viewTierPostcard` | Postcard |
| `viewTierFine` | Fine Postcard |
| `viewTierPerfect` | Picture-Perfect |
| `viewSloganFine` | WISH YOU WERE HERE |
| `viewSloganPerfect` | APPROVED VIEW |
| `viewPaidFor` | Paid for {date}, the day you took it |
| `viewNewPay` | New to the rack: +20 |
| `viewBetter` | A better card than last time. The old one has been let go, gently. |
| `viewRack` | The rack |
| `viewRackCount` | {n} of {total} views |
| `viewWhen` | {when} |
| `viewOtherDevice` | Taken on your other device |

Views' own names and "when" lines are in 3.9.

### 3.8 What it records

`save.ministry.views` (new field):

```
views: {
  rack:  { <place>:<view>: { tier: 2, first: "2026-11-21", day: "2026-11-30" } },   // tier 0 Postcard, 1 Fine, 2 Perfect
  pouch: { <place>:<view>: { tier: 1, day: "2026-12-02", dev: "<device id>" } }      // at most 12, unfranked
}
```

Join: `rack` by key, `tier` the larger, `first` the earlier, `day` the later; `pouch` by key, the better tier (then the
later day), and an entry is dropped when the rack holds that view at that tier or better from that day or later (it was
franked somewhere). Cleaned: keys of the shape `<place>:<view>`, at most 400 in the rack and 12 in the pouch. The
pictures stay on the device that took them, in an IndexedDB database of their own, `puttlandia_views`
(`src/lib/view-pictures.js`; built as its own database rather than a second store in the garden postcards' one, so
neither can disturb the other's version): one picture a view, the best franked, and the pouch's pictures beside them
until franked, small (480 wide), so a full rack of 100 views is about 4 MB. The store is registered in
`src/lib/device-stores.js` (sign-out and delete clear it, as the garden's postcards) and in `docs/player-data.md` 13. Facts: `photo.taken`
(`view`) at the shutter; `pastime.finished` (`postcards`) when the day's view is franked.

### 3.9 The views of the founding places

| Place | View (id) | Kind | Moment | Rack's line |
| --- | --- | --- | --- | --- |
| Puttington | The Duck (`duck`) | landmark | | The duck. All of it. |
| Puttington | The square from the water tower (`square`) | lookout | | From the water tower |
| Puttington | Postmaster Gill at the counter (`gill`) | person at work | | Gill, mid-frank |
| Puttington | The rocket by night (`rocket-night`) | moment | `time:night` | After dark |
| Puttington | The windmill in a breeze (`windmill-breeze`) | moment | `weather:breezy` | On a breezy day |
| Pink-Beak Atoll | The Flamingo Tribunal (`tribunal`) | landmark | | The Tribunal, in session |
| Pink-Beak Atoll | The lagoon from the Lifeguard Tower (`lagoon`) | lookout | | From the tower |
| Pink-Beak Atoll | The Registrar at work (`registrar`) | person at work | | The Registrar, registering |
| Pink-Beak Atoll | Flamingos in the rain (`flamingo-rain`) | moment | `weather:showers` | In the rain |
| Fondant Hills | The Layer Cake (`cake`) | landmark | | The Cake |
| Fondant Hills | The bandstand (`bandstand`) | gathering | | The bandstand |
| Fondant Hills | The tearoom proprietor (`proprietor`) | person at work | | Pouring |
| Fondant Hills | The Cake at golden hour (`cake-gold`) | moment | `time:evening` | At golden hour |
| Windmill Canton | The two windmills (`windmills`) | landmark | | Both mills, if they'll keep still |
| Windmill Canton | The millstream (`millstream`) | gathering | | The millstream |
| Windmill Canton | The Miller at work (`miller`) | person at work | | The Miller, milling |
| Windmill Canton | The windmills at dusk (`windmills-dusk`) | moment | `time:evening` | At dusk |
| Lunar Dairy | The rocket (`rocket`) | landmark | | The Dairy's rocket |
| Lunar Dairy | The pasture (`pasture`) | pasture | | The herd, grazing |
| Lunar Dairy | The milk bar keeper (`milkbar`) | person at work | | A milkshake, mid-shake |
| Lunar Dairy | Cows by moonlight (`cows-moon`) | moment | `time:night` | By moonlight |
| Hazard's Waters | The Far Rower's boat (`rowboat`, key `hazards-waters:rowboat`) | landmark | | "The Far Rower's boat, tied up where he left it." **Built 2026-11-23** (the owner approved the mockups and the line): "Take a postcard" on the Mere jetty's card, once the player has met Gill, opens the town's viewfinder over the map's free frame at the jetty (a drag turns and tips it, a pinch, the wheel or + and - come closer; `frameStop(stop, "view")`). Its subject is the map's own rowboat (`landmark:mere-jetty:rowboat`, `roadside.landmarkBounds`), boxed at least half as tall as the boat is long. A heading of its own in the rack, after the founding provinces, while the Mere is open; never Gill's ask of the day (`dayView` deals from the map's places only) |

---

## 4. The gnome census: the enumerator's clipboard

### 4.1 Look sheet

- **The job**: a census enumerator, counting what the Ministry cannot quite classify.
- **The objects**:
  - **Form G-1, "Return of Garden Gnomes (Ornamental)"**: a printed form in triplicate on a clipboard, one ruled
    line a gnome for today: where (by place, never the exact spot), a box to tick, and a column "Moved by" which is
    always left blank, or scribbled out.
  - **The tally counter**: a chrome hand clicker with four rolling number wheels, clipped to the board.
  - **The register**: a wooden card-index drawer with A to Z tabs; each gnome has an index card with a pencil sketch of
    its pose, its name, its pose in words, the first day registered, sightings, where last seen, and the Ministry's
    deadpan note, stamped "REGISTERED" in purple.
- **Palette**: lilac `#E5DCFF` for the form's tint, pen blue `#2A3F8F` for print, purple stamp ink (lilac's deep
  `#5B4BB0`, checked for contrast on paper), chrome greys from the lip `#E4DCC6` and ink, card `#FFF8E7`.
- **Type**: Courier Prime for the form's typed fields and the card's headings; Caveat for the pencil; Newsreader for
  the form's printed title.
- **Signature gesture**: **the tally counter's click**, the wheel rolling over one.
- **Sound**: the clicker's sharp double click. **Buzz**: one short tick.
- **Why**: Deliveries is a courier's carbon copy; this is a different kind of paperwork, the census form, which the
  layer's whole story is about. The clicker makes counting a thing you do with your thumb.

### 4.2 The loop

Each day five gnomes stand somewhere in the nation (six on Gnome Monday): two in Puttington and three in provinces
the player can reach, each a named character in a pose (reading a newspaper, pretending to be a mushroom). They are
props in the world, the same for everyone; nobody points at them. Tap one when you see it and the clipboard comes up:
the counter clicks over, today's line is ticked, and if this gnome is new its index card is filed with a stamp. Five
ticks and the form is signed off, "Return complete". Who keeps moving them is never answered.

### 4.3 Rules

- **The cast**: 24 named gnomes, append-only (4.9). Each has a pose and a prop. On Polyfork's `frontyard-gnome-997876`
  (four colourways) until the Garden Gnome kit exists (rpg-design 13.3); props from primitives meanwhile.
- **Where** (`rpg|gnomes|<day>`): `pickPlaces` deals two spots in Puttington and one in every province, from kinds
  `landmark`, `gathering`, `quiet`, `shop` and `pasture` (never `water`, never a `hall` on a judging day), with a
  `nudge` so a gnome stands beside the spot, not on it. The player's day is the two in town and the first three of
  their open provinces in the deal's order. Everyone with the same provinces open has the same day.
- **Which gnome where**: dealt from the cast by the same seed, no gnome twice in a day, and **no gnome in the same
  place two days running** (they move; that is the joke).
- **Gnome Monday** (`event:extra_gnomes`): a sixth, in Puttington. The day's event promises gnomes on holes; the town
  gets one more as a nod, said by the Ranger's topical line.
- **Keen Eye**: a gnome glints (a small sparkle on its hat, H1 `glint`) when the player is within 6 m, then 10, 14 and
  18 m with each step. Nothing else changes: you still have to look.
- **Counting**: a tap on a gnome counts it once a day (`item.found`, `gnome:<id>`). A gnome counted is still there,
  and tapping it again shows its card.
- **The first gnome** after the prologue stands on the Records Office steps (1.5): the deal's first Puttington pick
  for that player is replaced by the Records Office's step spot for that one day only.
- **The Ranger's hint**: once a day the Ranger's offer is a hint about one uncounted gnome ("I saw someone with a tiny
  suitcase near the snail."), naming the prop and a neighbouring spot, never the spot itself.

### 4.4 Discovery and the world

- **Discovery**: the gnome on the Records Office steps, day 3 to 5, and the Ranger's line (1.5).
- **In the world**: the gnomes themselves (H1). Nothing else.
- **The mystery**: now and then the player's own copy of the Gazette runs a line ("A gnome was reported in two places
  at once. The Ministry has asked both to explain themselves."), offered through the Gazette's notices
  (`gazette.notices`, `src/lib/gazette-notices.js`) and dealt from the day's seed in its own namespace
  (`rpg|gazette|gnomes|<day>`), words in `strings.js`. Never in the shared paper, never the lead story, at most one layer
  line a day; nothing is written to the Chronicle (owner, 2026-11-15; rpg-design 4.5).

### 4.5 States

- **First time**: Form G-1 arrives on its clipboard with a margin note from the Records Office clerk: "Count each one
  once. Do not engage them in conversation. They will not reply."
- **Nothing registered**: the drawer opens on empty tabs and one card, "Specimen", with the clerk's handwriting: "Your
  first will go here."
- **Done for today**: the form is signed "Return complete" in the clerk's hand and stamped; the clipboard opens on it
  until dawn. Gnomes still stand and their cards still open.
- **A gnome in a province not open to the player**: not on their form at all.
- **Two devices**: the register and today's ticks join (4.8).
- **Away for weeks**: a returning player's slip may say "One of your gnomes was seen in Fondant Hills." if a
  registered gnome stands somewhere today.

### 4.6 Screens

| Board | What it shows |
| --- | --- |
| `GnomeLook` | The look sheet |
| `GnomeNew` | A new gnome: the clipboard up over the town, the counter at 3, the index card sliding out with the REGISTERED stamp |
| `GnomeNew360` | The same on a small phone |
| `GnomeAgain` | A gnome seen before: the counter clicks, the card shows "Sightings: 5", no stamp |
| `GnomeForm` | Form G-1 for today: five lines, three ticked, the Ranger's hint |
| `GnomeDone` | "Return complete" |
| `GnomeRegister` | The card-index drawer with its tabs and cards |
| `GnomeDesk` | The register on a computer |

### 4.7 Copy (strings, prefix `gnome`)

| Key | Text |
| --- | --- |
| `gnomeFormTitle` | Return of Garden Gnomes (Ornamental) |
| `gnomeFormNo` | Form G-1 |
| `gnomeFirstTip` | Count each one once. Do not engage them in conversation. They will not reply. |
| `gnomeToday` | Today's gnomes |
| `gnomeWhere` | {place} |
| `gnomeMovedBy` | Moved by |
| `gnomeCounted` | Counted |
| `gnomeCountOf` | {n} of {total} counted today |
| `gnomeRegistered` | REGISTERED |
| `gnomeNewLine` | New to the register: +25 |
| `gnomeSightings` | Sightings: {n} |
| `gnomeLastSeen` | Last seen: {place} |
| `gnomeFirstDay` | First registered: {date} |
| `gnomeReturnComplete` | Return complete |
| `gnomeRegister` | The register |
| `gnomeRegisterCount` | {n} of {total} registered |
| `gnomeSpecimen` | Your first will go here. |
| `gnomeNote` | Registered. Purely decorative. Under review. |
| `gnomeRangerFirst` | One of the gnomes has moved again. The Ministry likes them counted. |
| `gnomeRangerHint` | I saw someone with {prop} near {near}. |
| `gnomeRangerMonday` | Gnome Monday. There's an extra one in town. There always is. Nobody orders them. |
| `gnomeSlip` | One of your gnomes was seen in {place}. |

### 4.8 What it records

`save.ministry.gnomes` (new field):

```
gnomes: {
  reg:   { <gnomeId>: { first: "2026-11-18", seen: 5, last: "fondant-hills" } },
  today: { day: "2026-11-30", found: ["humphrey", "dimity"] }
}
```

Join: `reg` by gnome, `first` the earlier, `seen` the larger, `last` the one whose device saw it later (by `today`'s
day, else either); `today` the same day's union, a newer day replaces an older. Cleaned: ids from the cast only.
Pay: `gnome_1` to `gnome_6` by the day's count, `gnomereg` once a gnome. Facts: `item.found` per gnome counted;
`pastime.finished` (`gnomes`) once, when the day's return is complete.

### 4.9 The cast (append-only)

| Id | Name | Pose and prop | The Ministry's note |
| --- | --- | --- | --- |
| `humphrey` | Humphrey | Reading a newspaper | Registered. Purely decorative. Under review. |
| `dimity` | Dimity | Pretending to be a mushroom | Convincing from a distance. Less so up close. |
| `old-tuppence` | Old Tuppence | Fishing, with no water in sight | Has caught nothing since records began. Undeterred. |
| `barrow` | Barrow | Pushing an empty wheelbarrow | Transporting nothing, with great purpose. |
| `ottoline` | Ottoline | With binoculars | Watching you back. |
| `fennimore` | Fennimore | With a tiny suitcase | Says he is only passing through. Has been passing for years. |
| `mabel` | Mabel | With a watering can | Waters whatever she stands beside. Including the Garage. |
| `cuthbert` | Cuthbert | Asleep | Do not wake. Not that it has ever worked. |
| `agnes` | Agnes | Holding a teacup | Off duty. Permanently. |
| `percival` | Sir Percival | Saluting | Salutes the duck. Only the duck. |
| `bramble` | Bramble | With a snail on a lead | The snail is also ornamental. |
| `dot` | Dot | Pointing at nothing | Insists there was something. |
| `ignatius` | Ignatius | Reading a map upside down | Lost, confidently. |
| `winifred` | Winifred | With a lantern, at noon | Prepared. |
| `gussie` | Gussie | With a golf club | Claims a handicap. Will not say of what. |
| `pip` | Pip | With a smaller gnome | Says it is his nephew. The Ministry has questions. |
| `wendell` | Wendell | On a tiny ladder | Going up. Has been going up for some time. |
| `thistle` | Thistle | With a bird on her hat | The bird is not on the form either. |
| `morris` | Morris | Playing an accordion | Silent. Thankfully. |
| `nell` | Nell | Sunbathing | Factor fifty. Always. |
| `lumpkin` | Lumpkin | Holding a scorecard | Scored himself a hole in one. Unwitnessed. |
| `barnacle` | Barnacle | In a rowboat, on grass | Rowing to Hazard's Waters. Has been for years. |
| `clod` | Clod | Digging | Looking for something. Will not say what. |
| `marigold` | Marigold | With an umbrella, in all weathers | Was right once. Has not let it go. |

---

## 5. Favours and chains: the corkboard

### 5.1 Look sheet

- **The job**: a good neighbour with a corkboard in the hall.
- **The objects**:
  - **The corkboard**: a framed cork board with a wooden rim and a little brass hook; three notes at most, each on the
    asker's own paper, held by a coloured drawing pin. Paper by person: the Postmaster's is a franked compliment slip,
    the Angler's the back of a bait-shop receipt, the Baker's a flour-dusted recipe card, the Miller's a flour-sack tag,
    the Registrar's lined official paper, a walker's a page torn from a pocket notebook.
  - **A chain**: notes joined by **red string** wound pin to pin, the next note face down until you reach it.
  - **Done**: the note comes off the board with "Thank you!" scrawled across it in the asker's hand and drops into a
    biscuit tin of kept notes (lid: "Favours done").
- **Palette**: cork sepia `#6B4A2B` on sun-warm `#D99700` tints, pins pink `#CC2A5C`, mint `#087A56` and sky, the red
  string `#C8322B`, notes paper `#FFF8E7`, newsprint and white.
- **Type**: Caveat, in several weights and slants, one a person (the hands are a property of the person: their
  temperament picks a slant and weight); Atkinson Hyperlegible Next for names under each note.
- **Signature gesture**: **the pin pushed home** (the note settling against the cork). For a chain, the string drawn
  taut to the next pin.
- **Sound**: a soft "thup" of a pin into cork. **Buzz**: one light tap.
- **Why**: favours are people's own requests, so each looks like the person. A corkboard is the one object that holds
  everyone's handwriting at once.

### 5.2 The loop

Someone in town or a province has a small problem; their speech bubble carries a pinned-note mark. Talk to them and
their note is offered: what they want, in their words, and what it would take ("A photo of the windmills at dusk.
For my sister. She won't believe they turn."). Pin it and it goes on your corkboard, in the Docket. Each favour asks for
something the player already does: a view (postcards), a fish, a vegetable from the garden, a parcel carried carefully
(deliveries), news of a gnome, or a small choice between two people. Do the thing, go back, and they take the note
down with "Thank you!" across it: a heart, a little pay, once. Now and then a favour is a chain: the hammer is with
someone who wants something from someone else, and red string leads you across the town's friendships to a punchline.

### 5.3 Rules

- **Dealt by the day** (`rpg|favours|<day>`): three people in town and one in each province where the player is a
  Regular or better (rpg-design 5.3) carry a favour, the same for everyone. Picked up only by talking to them.
- **At most three open.** Pinning a fourth asks which note to take down (it goes back to its person, who still has it
  tomorrow if it is still dealt; nothing is lost). Declining costs nothing.
- **No timers.** A pinned favour waits until done or taken down.
- **Templates** (5.9): who (the person's tags and role), what they want (a pastime's outcome), how it is checked (a
  fact the game already reports), the thanks. Hand-written people have a few written favours; everyone else templated
  ones filled from their temperament and place.
- **How it is checked**, through the quest engine's shared pastime goal (1.10): a favour names a fact and a subject: `photo.taken` of a named view, `pastime.finished`
  fishing at a named water with a named fish, `item.used` picking a named crop, a delivery with the item level,
  `item.found` a named gnome, `dialogue.chose` for a choice. The thing must happen after the favour was pinned. Then the
  player returns to the person (`town.talked` with them) to hand it over: the note comes down then.
- **Only what can happen**: a favour or a link only asks for a fish, view or crop whose conditions can hold while it is
  open (a season-bound fish only in its season; a weather-bound one is swapped for its water's any-time fish if that
  weather is not forecast within the week, from `weatherAfter`). A written favour that cannot be met is not dealt.
- **A small choice** ("Is the hedge over the line?"): the note sends the player to the parish notice board, where the
  two sides' petitions are pinned (milestone 3's taking sides, m3a 3.7): signing one is the choice, and the side that
  loses cools a little, never a quarrel. Coming back to the asker takes the note down. The corkboard itself never
  holds a choice (1.10).
- **Pay**: 40 to 60 by how far the favour sends you (town 40, a province 50, two places 60), through `favour_a`,
  `favour_b`, `favour_c` under the day it was dealt (so two devices pay it once; final review M5F-02), and one Spare Part (1.10); `favour.done` warms the person
  (weight 4).
- **Chains** (`rpg|chain|<week>`, about one a week, the same for everyone): three or four links, each a different
  person, each the next a tie of the last (`tiesOf`), crossing into provinces the player has open only. A chain counts as
  one of the three open notes. The Docket shows it as a short row of faces. Each link warms its person; the first person
  gets their thing at the end; the last link gives a small keepsake (Catalogue kind `keepsake`) and the `chain` claim
  (150). Nothing is timed; a chain left alone waits for the week after, and the week's new chain is dealt only to
  players without one open.

### 5.4 Discovery and the world

- **Discovery**: day 3, the first pinned-note mark over someone the player has already talked to, and the Docket's line.
- **In the world**: the mark over the person (`speech.mark`, a small drawing pin with a slip of paper; beside, never
  instead of, the heart). No props.
- **The corkboard** lives in the Docket (built, 2.4) as its second tab, "Favours", and in the Post Office's daily slip
  as one line ("Favours pinned: 2").

### 5.5 States

- **First time**: the first note is pinned with the Docket's margin note: "Three at most. They will wait."
- **Nothing pinned**: the cork is bare but for the brass hook and a card in the Clerk's hand: "Nothing pinned. People
  ask when they are ready."
- **Done**: the note's "Thank you!" and its drop into the tin.
- **A favour whose person moved away or died** (the Chronicle): the note stays; a line in the Clerk's hand is added
  ("Moved to the Atoll. Left word that it doesn't matter now, and thank you anyway."), and taking it down pays and warms
  as if done. Never a chore left hanging.
- **Two devices**: pinned notes join (5.8); if both devices pinned three different notes, the three pinned first stay
  and the rest go back to their people, still dealt for that day.
- **Away for weeks**: notes are where they were.

### 5.6 Screens

| Board | What it shows |
| --- | --- |
| `FavLook` | The look sheet |
| `FavOffer` | A person's note offered at their speech bubble: their paper, their hand, "Pin it" and "Not now" |
| `FavBoard` | The corkboard: two notes and a chain of three with red string |
| `FavBoard360` | The corkboard on a small phone |
| `FavChain` | A chain up close: the string, the faces, the next note face down, the drive to the next person |
| `FavThanks` | Done: "Thank you!" scrawled, the heart, the note dropping into the tin |
| `FavChoice` | A small choice: the asker's note pointing to the parish notice board (milestone 3's petitions), "The side you don't sign may cool a little." |
| `FavDesk` | The corkboard on a computer |

### 5.7 Copy (strings, prefix `fav`)

| Key | Text |
| --- | --- |
| `favMarkLabel` | Has a favour to ask |
| `favDocketFirst` | Someone in town has asked after you. |
| `favPin` | Pin it |
| `favNotNow` | Not now |
| `favBoardTitle` | Favours |
| `favFirstTip` | Three at most. They will wait. |
| `favEmpty` | Nothing pinned. People ask when they are ready. |
| `favFull` | The board holds three. Take one down to pin this? |
| `favTakeDown` | Take it down |
| `favTakenDown` | Back to {name}. It'll keep. |
| `favDone` | Thank you! |
| `favTin` | Favours done |
| `favChoiceWarn` | The side you don't choose may cool a little. |
| `favChainNext` | Next: {name} |
| `favChainUnknown` | Someone {name} knows |
| `favChainKeepsake` | A keepsake, for your trouble |
| `favMovedAway` | Moved to {place}. Left word that it doesn't matter now, and thank you anyway. |
| `favPostSlip` | Favours pinned: {n} |

**Hand-written favours (a sample; the build writes about two per hand-made person):**

| Person | Note | Asks for | Thanks |
| --- | --- | --- | --- |
| Postmaster Gill | "A view of the Tribunal for the noticeboard. The Gazette's is from 1987 and the flamingos have changed." | View `pink-beak-atoll:tribunal`, any tier | "Pinned it over the old one. The flamingos look relieved." |
| The Angler | "Seen a Drizzle Perch? Don't catch it. Just tell me how big." | Fishing: `drizzle-perch` at the Duck Pond | "Thirty-one? It was thirty last year. It's showing off." |
| The Tearoom Proprietor | "One perfectly level pie to the Lock Keeper. He says ours arrive tilted. They do not." | A delivery of the pie, level | "Level. As always. I'll be telling him." |
| The Ranger | "If you see Fennimore, the one with the suitcase, count him for me. He's wandered off again." | `item.found` `gnome:fennimore` | "Fondant Hills. Of course he is. Thank you." |
| The Miller | "Our sister in Fondant Hills will not believe the sails turn. A picture, at dusk, please." | View `windmill-canton:windmills-dusk` | "She says it's a painting. We're going to have to visit." |
| A Founding family (the Slowcombes) | "Is our hedge over the line? The Breezes say so. Be honest." | A choice: the Slowcombes or the Breezes | Either: "Thank you for being honest. We think." |

**Templates** (filled from a person's temperament, role and place; the fact checks as above): bring a vegetable you
grew (`item.used` pick), a photo of a named view, a named fish's news, a parcel carried level, a gnome's whereabouts,
a postcard to give (once gifts exist), and "say hello to my friend in {place} for me" (`town.talked` with a tie, a
one-link favour that walks the web). Each template has three wordings per temperament.

**Two written chains** (the generator follows the same shape):

1. **The hammer business** (from the main canvas's first round): the Stallholder needs a hammer for a picture → the
   West Miller has one, but wants his good chair back from the Lock Keeper → the Lock Keeper will part with the chair
   for a photo of the windmills at dusk ("so I can sit and look at them without going outside") → done in reverse. The
   payoff: "The hammer was to hang a picture. Of a hammer." Keepsake: **a small framed picture of a hammer**.
2. **The lost recipe**, along a tie that exists today (`keeper:clubhouse` and the Tearoom Proprietor are kindred,
   "two counters, one opinion about pie"): the Clubhouse keeper has lost the Clubhouse's sponge recipe → the Tearoom
   Proprietor in Fondant Hills has a copy, but first wants proof that the mill is dusting the stream again: news of a
   Flour-Dusted Carp → whoever the Proprietor knows in the Canton (the web decides; the Miller if they are tied) says
   it's nonsense and will settle it only for a photo of the millstream → done, back down the string. The payoff:
   "The secret ingredient was a second sponge." Keepsake: **a recipe card in a frame**.

### 5.8 What it records

`save.ministry.favours` (new field):

```
favours: {
  pinned: [ { id: "2026-11-20.angler", at: 1763600000000, met: "2026-11-21" } ],   // up to three, in pin order;
                                                               // met: the day what it asked for was done (built)
  done:   { "2026-11-20.angler": "2026-11-22" },               // the last 60, oldest dropped
  chain:  { id: "2026-W47", link: 2, done: "" }
}
```

A favour's id is its day and person, so it is the same on every device. Join: `done` by union (the earlier day);
`pinned` by union, minus anything done, kept to the three pinned earliest; `chain` the one with the later link for the
same id, and a newer id only if the older is done. Facts: `favour.done` (`person`), `pastime.finished` (`favour`) for a
chain finished.

### 5.9 As built (2026-11-15)

Where the build differs from the above, or leaves something for later:

- **Asks** (reconciliation C10) are `src/rpg/asks.js`: `view`, `crop`, `gnome`, `carry`, `hello`. The quest
  engine's goal step is `{ goal: { ask, ...params } }`. The small choice (`side`) is dealt from 2026-11-22
  (`SIDE_ASKS_FROM`; 5.10).
- **Fish favours** (built 2026-11-16, dealt from 2026-11-17, `FISH_ASKS_FROM`, so a note dealt before then keeps its
  words): the `fish` ask waits on `item.found` with `fish:<id>`, which every catch reports, paid or not. A template
  asks for an everyday fish of the asker's own waters (never a rare one or the coelacanth) that is about on a day
  within the week; it is offered once Hazard's notes are handed over and the fish's water is open. Three written:
  the Angler's Drizzle Perch (in the rain), the Lock Keeper's pike, and the Flamingo Registrar's Tribunal Tang.
  A fish that bites only at an hour, in a weather or in a season says when on the note's task line ("Catch Drizzle
  Perch at the Duck Pond, in the rain"); the note itself stays in its person's voice.
- **Progress** is the favours record's own, not the quest engine's three: a pinned note keeps `met` (the day its
  thing was done, joined by the earlier day), so a favour never takes a chapter's room on the Docket.
- **"A parcel carried level"**: a delivery round's `pastime.finished` now carries `outcome: "level"` when its
  fragile thing came level; the `carry` ask waits on that, from any round, the day's first or after.
- **Written favours**: fourteen people so far (the sample above, less the Angler's fish and the Slowcombes' choice,
  plus nine more). Everyone else asks from the templates, in their own sort of voice, three wordings each.
- **Generated chains** walk Puttington's own ties only, so a chain never changes when a province opens; the two
  written chains go into the provinces while they are open and unfinished, about one week in two.
- **The keepsake** is left as a story mark (`keepsake:chain:<id>`) until keepsakes can be given (Catalogue kind
  `keepsake`); **Spare Parts** wait for milestone 3's part kind (m3a 3.4).
- **The pin's sound** is the paper stamp until milestone 3's `playPin` exists (the paper kinds are the
  reconciliation's fifteen).
- **The note opens a moment after the bubble** (1.2 s), so the person's words and the pin mark are read first.
- **The pink dot** stands on a keeper's building while their note can be taken down.
- **On a computer, desktop first** (the owner's decision, 2026-11-15, from the mockups in the session): the
  corkboard is one wide board over the town (`FavoursDesk`, about 1120 by 720), the notes side by side with a dashed
  space for each still to come, the chain as a strip along the bottom and the tin in the corner; a note offered,
  thanked, or a chain's link is a landscape card (`Shell`), the note on the left and who, what and the choice on the
  right. This replaces the docked 420 px panel for favours only; whether the rule changes for the other layers'
  screens (the rack, the register, milestones 3, 4 and 6) is the owner's to decide. A phone keeps the sheets.

---

## 6. Passenger rides: the meter and the log book

### 5.10 As built: choice favours (2026-11-18)

- **The ask**: `side { feud }` (src/rpg/asks.js), on `town.sided` (now in the engine's FACT_FIELDS). Keeping out files
  no fact, so a side favour is also met when the board stops asking (`sideSettled`: a side signed by any route, kept out,
  or the feud ended while the note was pinned), read from the Ledger: no new save fields.
- **Who asks** (owner, 2026-11-18): someone in neither side, a keeper or walker in town or a province's local, about
  one asker in three while a feud in their place has two or more days left, from `SIDE_ASKS_FROM` (2026-11-22, which
  must stay on or after the day this ships, so a note already pinned reads as it did). Offered only while the board
  still asks this player. Pays as any favour (town 40, a province 50).
- **The note** (canvas, Side boards): "To the notice board" on the pinned note opens milestone 3's board itself
  (src/rpg/ui/Sides.jsx, `openBoardFromNote`), with the asker's note in place of a side's case and both names on the
  keys. Signing files the same `town.sided`; the side not signed cools as before.
- **The thanks** say how it was answered: `favThanks_side_<sort>` (signed), `favThanksOut_side_<sort>` (kept out,
  paid too: owner, 2026-11-18), `favThanksOver_side` (they made it up first).

### 5.11 As built: keepsakes (2026-11-19)

The owner's calls (2026-11-19): one Rosette Board that gathers the months; the names "A Picture of a Hammer" and "The
Sponge Recipe"; players who finished a string or showed before this get theirs too; a "Put it out" key on the hand-over.

- **Three keepsakes**, Catalogue kind `keepsake` (src/economy/ministry-items.js, appended after Volume One's), worked
  out from the record and never stored twice: `keepsake-m5-hammer-picture` and `keepsake-m5-sponge-recipe` from the
  story marks the two written strings already leave; `keepsake-m5-rosette-board` once a show has been judged (the show
  record). No new save fields.
- **In the garden** (src/game/home-layout.js, src/game/keepsake-dress.js): Polyfork's models, dressed. The art easel
  with a framed, signed painting of a hammer, the hammer itself at its foot; the cake stand with a jam sponge under the
  cloche and the recipe card propped against it; the camp notice board with each month's best rosette pinned on (the
  last six, `boardRosettes`). Each has its own picture for the tray (public/keepsakes, renders of the dressed model).
  **The words painted on them are art** (the owner's decision, 2026-11-19, final review M5F-06): the painting's
  signature "Hammer, 2026", the card's "Clubhouse Sponge" and its recipe lines are drawn in keepsake-dress.js and in
  the pictures, not taken from strings.js, as a sign in a photograph would be. Rule 8's exception is for these words
  only; anything a player reads as the game speaking stays in strings.js.
- **Handed over** on a kraft tag tied with red thread (src/rpg/ui/Keepsakes.jsx): at a written string's end (with
  "Put it out", which opens the garden straight into Arrange: src/rpg/arrange-next.js), and at the show's prize-giving
  (the board the first month, then "December's rosette goes on the Rosette Board").
- **In Arrange** a keepsake waiting to go out comes first in the Garden tab. **Tapping the board** in the garden reads
  its months, newest first, with the room left; "Move it" opens Arrange.

### 6.1 Look sheet

- **The job**: a town cab driver with a mechanical meter.
- **The objects**:
  - **The meter**: a black enamel box with a chrome bezel, a round window of rolling number drums (minutes and
    distance driven, never a fare) and a red **FOR HIRE** flag on a lever on top. Pulling the flag down turns it to
    **HIRED** and starts the drums: the gesture.
  - **The hackney log book**: a narrow ruled ledger: Date, Passenger, From, To, Remarks. The passenger writes the
    remarks themselves, in their own hand, as they get out.
  - **The rank sign**: a little enamel sign by Puttington's road arch, "CAB RANK · MINISTRY RATE", with a chequered
    band.
  - **The fare card**: a printed card on the meter's side: "Ministry rate: 80 a fare, whatever the distance." Exactly
    what happens.
- **Palette**: sun yellow `#FFC533` for the cab's band and the flag's lever, black enamel as ink `#1F1B4D`, a chequered
  band of ink and paper, red flag pink `#CC2A5C`, the log book's ruled paper and pen blue.
- **Type**: Courier Prime on the drums (drawn as art with a spoken name); Newsreader for the log book's print; Caveat
  for each passenger's remark.
- **Signature gesture**: **the flag pulled down**: a clunk, the flag swings to HIRED, the drums start.
- **Sound**: the flag's heavy clunk, then a soft tick of the drums every so often while driving. **Buzz**: one clunk.
- **Why**: deliveries carry things; rides carry people, and the object is about their company: the remarks they write
  are the reward you read.

### 6.2 The loop

Two fares a day. The first waits at the cab rank in Puttington: someone off to see a friend in a province you have
open (the town's social web decides who and where). Pull the flag down and drive. On the way they talk, three bubbles
over the car, and once they ask a small thing ("Could we go by the windmills? I've never seen them turn.") which you
may do or not, and once they ask you something with two kind answers. Drop them off and they write their remark in
your log book: "Arrived. Thank you." for any ride, "A smooth ride." if nothing jolted, "Took the scenic route. Smashing."
if it was smooth and you went their way. The second fare is the return: someone at that province wanting a lift back
to town. Each fare pays 80, the Ministry rate.

### 6.3 Rules

- **The day's fares** (`rpg|rides|<day>`): fare 1 is a Puttington townsperson with a tie (`tiesOf`) to someone in a
  province the player has open, going to that province's district; fare 2 is someone at that province (a local, or
  the tie themselves) going to Puttington. If the player has no province open yet, both fares are town to the Welcome
  Gate and back. The same for everyone with the same provinces open.
- **Taking a fare**: walk to the rank (fare 1) or the province's gate (fare 2) and talk to the person waiting; the meter
  card comes up; pull the flag. Fare 2 is offered once fare 1 is done, or from the start the next day.
- **Driving**: as Deliveries: steer yourself or "Drive me there" (H2's map errand). "Drive me there" is always smooth
  (gentle power) and never scenic (it takes the plain way).
- **Smooth**: Deliveries' `jostleNext` and `levelOf` (shared, not copied), never leaving level 0 while the passenger is
  aboard. The Driving knack settles faster, as it does for the fragile item.
- **Scenic**: the passenger's wish is a place on the way (`pickPlaces` from spots of kind `landmark` or `water` within
  reach, between the two ends); passing within 30 m of it before arriving, while smooth, is scenic.
- **The reply**: once, half-way, two answers, both kind; one may be cheeky (rpg-design 1, decision 23). Shown as two
  keys on the meter card. The full conversation system is milestone 6; this is a bubble and two keys only.
- **Arriving** delivers the passenger. Their remark goes in the log book; `ride.given` with the remark warms them (2,
  3 or 4, plus 1 in the hatchback, the friendly car); `pastime.finished` (`passengers`) feeds Driving. The day's first
  fare gives one Spare Part (1.10). The fare pays
  `ride_1` or `ride_2` (80).
- **Leaving mid-ride**: the passenger gets out where the car is, says "This'll do lovely, thank you," and the ride is
  done as "Arrived" with its pay. Nobody is stranded and nothing is lost.
- **A ride left out at dawn** (the app closed mid-ride): settled the next time it is seen, as "Arrived" for its own
  day (`settleOld`).
- **The school bus** (a car trait, milestone 3): carries both fares' passengers at once on fare 2's way back, if the
  player picks them up together; each is its own ride.

### 6.4 Discovery and the world

- **Discovery**: the Trainspotter under the rank's sign, once the Driving knack's first step is noticed (question 4; 1.5).
- **In the world**: the rank sign by the road arch (`taxi-rank-sign-f5f39d`, H1) with a bench (`station-bench-5f56b4`);
  the waiting passenger stands by it (a walker whose mind is told to wait there: an offer, not a new walker); at fare
  2, the person waits by the district's gate with a suitcase (`suitcase-6c392f`, H1). On the map, the passenger rides
  in the seat (H3) and their suitcase on the roof rack.
- **The pink dot**: on the road arch's sign? No: the rank is not a business. The Docket lists "A fare waiting at the
  rank" as a suggestion when nothing else is.

### 6.5 States

- **First time**: the meter's first-time label on its side, in the Trainspotter's hand: "Pull the flag. That's how
  they know you mean it."
- **Done for today**: the rank's sign has a little hook-on plate, "BACK TOMORROW"; the log book opens on today's two
  entries.
- **No province open**: the Welcome Gate fares (6.3).
- **Away for weeks**: the log book's last page is where you left it.
- **Two devices**: rides join by id (6.8); the same fare done on both pays once (`ride_1` is a day slot).

### 6.6 Screens

| Board | What it shows |
| --- | --- |
| `RideLook` | The look sheet |
| `RideRank` | At the rank: the Trainspotter, the meter with the flag up, the fare card, "Pull the flag" |
| `RideDrive` | On the map: the meter small at the top (HIRED, the drums), the passenger's bubble, the scenic wish as a dotted mark on the map |
| `RideDrive360` | The same on a small phone |
| `RideReply` | The reply: the bubble and two keys on the meter card |
| `RideArrive` | Arrived: the log book's line being written in the passenger's hand, the heart |
| `RideLog` | The hackney log book: a fortnight of rides |
| `RideDesk` | A ride on a computer |

### 6.7 Copy (strings, prefix `ride`)

| Key | Text |
| --- | --- |
| `rideRank` | Cab rank |
| `rideRate` | Ministry rate: 80 a fare, whatever the distance |
| `rideFirstTip` | Pull the flag. That's how they know you mean it. |
| `rideForHire` | FOR HIRE |
| `rideHired` | HIRED |
| `ridePull` | Pull the flag |
| `rideNotNow` | Not today |
| `rideTo` | To {place} |
| `rideDriveMe` | Drive me there |
| `rideScenicAsk` | {line} |
| `rideRemarkArrived` | Arrived. Thank you. |
| `rideRemarkSmooth` | A smooth ride. |
| `rideRemarkScenic` | Took the scenic route. Smashing. |
| `rideEarly` | This'll do lovely, thank you. |
| `rideBackTomorrow` | BACK TOMORROW |
| `rideLogTitle` | Hackney log book |
| `rideLogCols` | Date · Passenger · From · To · Remarks |
| `rideReturnFare` | A return fare, waiting at {place} |
| `rideDocket` | A fare waiting at the rank |

**Hand-written passengers (the build writes the rest from templates by temperament):**

| Passenger | Going to | Scenic wish | The question | Two answers |
| --- | --- | --- | --- | --- |
| The Trainspotter | Windmill Canton, to see the Lock Keeper's lock gates | "Could we go by the windmills? They're like trains that stay put." | "Do you think there'll ever be trains?" | "Any day now." / "I'd come and watch with you." |
| The Angler | Pink-Beak Atoll, to argue with the Registrar about a tang | "The lagoon, the long way. I want to see what's rising." | "You've been fishing. Honestly: is the Pondmaster as big as I say?" | "Bigger." / "Exactly as big as you say." |
| The Tour Guide | Fondant Hills, on a reconnaissance | "Past the Cake, please. Slowly. I'm taking notes." | "On your left: me. What would you say about Puttington, in one line?" | "The duck. All of it." / "Mind the gnomes." |
| The Pirate Captain | Hazard's Mere (once reachable) | "The Duckway! Every captain needs a river." | "Would you crew for me, if I had a ship?" | "Aye." / "Only on land." |
| The Astronaut | Lunar Dairy, to see the rocket | "By the pasture. I like cows. They don't ask about space." | "Is it strange that I've never left the ground?" | "Not at all." / "You've got time." |
| The Holidaymaker | Pink-Beak Atoll, for the beach | "Anywhere with a view. I'm on holiday." | "Is it rude to be on holiday where people live?" | "It's lovely." / "Only if you don't wave." |

Their three travelling bubbles come from `speak` with the `ride` tag (each hand-written passenger has six, the
templated ones three per temperament).

### 6.8 What it records

`save.ministry.rides` (new field):

```
rides: {
  day: "2026-11-30",
  out: { n: 1, who: "walker:trainspotter", to: "windmill-canton", secs: 41, worst: 0, scenic: true, wish: "windmill-canton:windmills" } | null,
  log: [ { id: "2026-11-30.1", who: "walker:trainspotter", from: "puttington", to: "windmill-canton", remark: "scenic" } ]   // the last 30
}
```

Join: `log` by id (one ride per id, the better remark if both devices finished it); `out` the newer day's, and dropped
if its id is in `log`. Pay: `ride_1`, `ride_2`. Facts: `ride.given` (`person`), `pastime.finished` (`passengers`),
`car.arrived` (as the map reports).


### 6.9 As built (2026-11-17, branch `rides`; boards "Rides and pulling over, on milestone 3's car")

- **Rules**: `src/rpg/pastimes/rides.js` (pure); screens `src/rpg/ui/Rides.jsx` (the rank, slot `town.overlay`; the meter
  and its card, slot `world.overlay`, `world.card`, `world.moment`). Pay `ride_1`, `ride_2` (80, `RIDE_PAY`), a Spare
  Part for the day's first fare; facts `ride.given` (new kind, appended) and `pastime.finished` (`passengers`).
  Friendship warms 2, +1 smooth, +1 scenic, +1 in the hatchback (`rideRows` in `src/rpg/runtime.js`).
- **Fare 2's passenger is a townsperson who went visiting**, never a province's local: the record's person check takes
  one colon, and a local's key has two, so this keeps the `rides` field exactly as it shipped (no reshaping).
- **Fare 2 is picked up on the map** where fare 1 went (the arrival card offers it at once; later, the map's card
  offers it when the car is there), not by walking to the district's gate: every province is reachable that way,
  walkable district or not.
- **The words** are on the ride's card, not over the car (the car and the road stay clear on a phone): the wish, three
  things said on the way, and the question half-way with its two answers. The meter alone sits under the top bar.
- **The seat** (milestone 3's `seat`): the passenger's own Polyfork body, sitting (the clips helper's "Sitting", held),
  lower down the side in a tall car; the companion along hops in the back for the fare and still counts as along. The
  roof rack carries the passenger's suitcase (`kit.luggage`). Placed people stand posed too (`params.pose`).
- **The school bus**: the return fare brings a friend, a second line in the log (`<day>.3`), the same 80.
- **Hand-written passengers**: the Trainspotter (always the first fare), the Angler, the Tour Guide, the Astronaut and
  the Holidaymaker, each with their own words; everyone else speaks by the kind of person they are.
- **The Pirate Captain** (close-out, 2026-11-20; lines leaned more pirate by the owner): once Hazard's Mere is open, on
  about one day in five (`PIRATE_ONE_IN`, from the day's own hash, so every other day's fares are unchanged) he is
  fare 1, to the Mere's jetty (`hazard-mere`, a slug in the record's `to`). His wish is the Duckway: over any of its
  bridges, smooth, by hand, is scenic. Fare 2 starts at the Mere.
- **The Docket's line** "A fare waiting at the rank" (slot `town.docket`) while today's first fare waits, once rides
  are open, when the Docket has nothing of its own to say.
- **The Driving knack** settles a jostle a quarter faster each step (`KNACK_SETTLE`), for passengers and parcels alike
  (owner, 2026-11-20). **The meter's drum** ticks as the distance turns over (`playMeterTick`).
- **Where this differs from 6.1-6.8** (review R-11): the wish is drawn from the destination's greens, not from
  landmark spots; passengers come from `pickPeople`, not `tiesOf`; the passengers' words are plain strings, not
  `speak` lines.
- **Accepted, not fixed**: switching car in the Garage mid-ride is allowed (the passenger moves with you, and the
  hatchback warmth counts by the car you arrive in) (R-17). A ride finished on two devices the same day reports its
  facts on each (R-04); the pay and the Spare Part are claimed once, through the day's claims.
- **A companion along stays along with a fare aboard** (in the back), so pulling over with a fare still has them (R-14).

### 6.10 Pulling over (reconciliation O2; as built 2026-11-17)

Any car, stood still for three seconds on the open road (nothing near, driven by hand), shows **Pull over** under the
map's camera keys. The quiet moment is a line from the hour and the weather's band, and what the companion along does
(a gesture, never words). Nothing to win. In the camper, once a day, it counts as the day's care for the companion
along (`companion.cared`, how `quiet`: Bond's day, never a way it loves). Nothing is stored. Rules
`src/rpg/pastimes/pullover.js`, screen `src/rpg/ui/PullOver.jsx`; strings `pull*`.

---

## 7. The car show: the judge's card and the rosette

### 7.1 Look sheet

- **The job**: a village show judge; the player is an exhibitor.
- **The objects**:
  - **The programme**: a folded show programme, "Puttington Motor Show · Puttington Green · Last weekend of
    November", with the class list and the three judges' names and fixed tastes ("Mr Fairway: polish, and a tidy
    trim").
  - **The entry card**: a big card for the windscreen, the exhibitor's number in Courier Prime ("No. 27"), the class
    ("Class 4: Owner-Driven, Any Make").
  - **Three scorecards**: each judge's own card with three tick boxes ("Commended / Very Good / Excellent") and a remark
    in their hand.
  - **Rosettes**: milestone 3's shared `Rosette.jsx` (1.10), its colours: **Highly Commended** (lilac), **Second Prize**
    (sky), **First Prize** (sun), and one tier added here, **Best in Show** (a three-tier rosette, sun centre with pink
    and ink rings).
- **Palette**: the rosette's tokens (lilac `#E5DCFF`, sky `#CFE6FF` with `#2A3F8F`, sun `#FFC533` with `#D99700`, pink
  `#CC2A5C`), programme paper and newsprint, ink.
- **Type**: Newsreader for the programme and rosette centres; Courier Prime for the entry number; Caveat for each
  judge's remark.
- **Signature gesture**: **the rosette pinned** to the entry card on the windscreen: it swings once on its pin and
  settles.
- **Sound**: a polite ripple of applause (`playCrowd`, short), then a soft pin. **Buzz**: one firm press.
- **Why**: the show is the layer's one competition, and it must never feel like losing: a rosette for everyone, and
  the judges' cards, read like letters, are the fun.

### 7.2 The loop

On the last weekend of each month Puttington Green becomes a car show. The Gazette has named the three judges since the
Monday before, and each has said in town what they like. Dress the car for them at the Garage (paint, decals, trim),
give it a wax on the Green, bring your companion along if a judge likes that, and present it: the three cards turn over
one by one with their ticks and remarks, and the rosette is pinned. Everyone gets one; Highly Commended at least. You
may change the car and present it again all weekend; the best rosette counts. Judges who liked the car warm to you, and
a cool judge is curt but fair: taste decides the rosette, never how they feel about you.

### 7.3 Rules

- **When**: the last Saturday and Sunday of the month (UTC) that both fall in it, apart from the 1st (a new province)
  and the 8th to 15th (the ballot) (rpg-design 13.1). The Gazette's notice and the judges' lines from the Monday before.
- **Where**: Puttington Green (H4: `puttington:green`, tags `judging`, `fair`). The Green gets bunting, a judging table
  and three or four townsfolk's cars parked in a row (H1), from the Saturday's dawn to the Sunday's midnight.
- **The judges**: three Puttington townsfolk dealt from the month (`rpg|show|<month>`), one each of three different
  temperaments when the town allows, the same for everyone. Each judge reads the finish by their temperament's fixed
  taste (7.4). A rival entering is milestone 6's: a placed car beside yours with its own rosette, never compared with
  yours on screen.
- **The finish**: paint (economy stage 2, from 2026-11-23), a decal and a trim (economy stage 3, built here: 7.10),
  **waxed** (a tap on your car on the Green: a chamois buffs it; free, once per presentation), and **whether the
  companion is in the seat** (along, from its page).
- **Marks**: each judge gives 0, 1 or 2 (Commended, Very Good, Excellent). The convertible's finish counts double
  (each judge's mark, to at most 2). The sum is 0 to 6.
- **Rosette**: 0 to 1 Highly Commended, 2 to 3 Second Prize, 4 to 5 First Prize, 6 Best in Show. Paid by rosette
  (100, 175, 250, 300) through the four show claims filed under the show's Saturday, upgrades paying the difference.
- **Re-presenting**: as often as you like over the weekend; each presentation is judged afresh, and the best counts
  (owner, 2026-11-14).
- **Rewards**: the rosette as a garden keepsake (one per month shown, dated: "Highly Commended, November"); a decal from
  the month's set and two Spare Parts for First Prize or better (once a month); `show.judged` for each judge, which
  warms only a judge who gave 1 or more.
- **Words by Regard, rosette by taste**: a judge's remark has three variants by how they stand with the player (warm,
  neutral, cool), with the same mark (rpg-design 13.1).

### 7.4 Taste, by temperament (the only table the rosette reads)

| Temperament | Likes (each 1 mark, at most 2) | Remark when 0 |
| --- | --- | --- |
A car carries one paint, one decal and one trim (the economy's slots `car_paint`, `car_decal`, `car_trim`).

| Temperament | Likes (each 1 mark, at most 2) | Before decals and trims are on sale | Remark when 0 |
| --- | --- | --- | --- |
| Proper | Waxed; a trim fitted | Waxed; factory colours or a `quiet` paint | "Adequate. Next." |
| Mischief | A `loud` paint; a `loud` decal | A `loud` paint; any paint at all (not factory) | "Very well behaved. Shame." |
| Sunny | The companion in the seat; a `bright` paint | The same | "Lovely! Lovely. Lovely." (warm, always) |
| Shy | A `quiet` paint; no decal, or a `quiet` one | A `quiet` paint; waxed | "It's... it's fine. Sorry." |
| Prickly | Paint, decal and trim all in one colour family, and waxed: both together give 2, anything less 0 | Factory colours and waxed: both give 2 | "No." |

Paints, decals and trims each carry `loud`, `bright` or `quiet` and a colour family (7.10); the build adds those tags
to the economy's paint list (a data change in `src/economy/`, with the paint counter's owner).

### 7.5 Discovery and the world

- **Discovery**: the Gazette's notice and three judges' topical lines, the last week of the first month (1.5).
- **In the world**: on the show's weekend only, on Puttington Green: bunting from the bandstand, a judging table with a
  cloth (Village Fair kit; fallback `heavy-timber-picnic-table-1ac060` with a cloth from primitives), a row of three or
  four townsfolk's cars (`convertible-60s-b76f89`, `muscle-car-60s-524d46`, `compact-hatchback-386417`,
  `town-car-56eeb6`, recoloured), the player's car parked at the end once entered, rosettes on the winners, the three
  judges standing by the table (walkers told to stand there by an offer).
- **The pink dot** on the Garage's sign during the show week ("Dress your car for the show"): one week a month.

### 7.6 States

- **First time**: the programme opens with the Clerk's note: "Everyone gets a rosette. The judges insist; the
  Ministry pays for the ribbon."
- **Not the show's weekend**: the programme in the Garage shows the next date and, from the Monday before, the judges.
- **Before the paint counter opens**: the show runs; judges mark wax and the companion only, and the programme says
  "Paint and decals from the Garage, when it opens."
- **Before decals and trims are on sale**: the judges use 7.4's "before" column; the programme lists only what the Garage
  sells today.
- **Done**: the best rosette is pinned on the entry card; presenting again is offered as "Present it again".
- **Missed it**: nothing; next month.
- **Two devices**: the month's best joins (7.8); the claims are day slots on the Saturday.

### 7.7 Screens

| Board | What it shows |
| --- | --- |
| `ShowLook` | The look sheet |
| `ShowProgramme` | The programme: date, class, the three judges and their tastes |
| `ShowEnter` | On the Green: your car, the entry card, Wax it, the companion's seat, Present the car |
| `ShowJudge` | The three scorecards turning over, one ticked "Excellent", one "Very Good", one being written |
| `ShowJudge360` | The same on a small phone |
| `ShowRosette` | The rosette pinned to the entry card: First Prize, the pay, the decal |
| `ShowDesk` | Judging on a computer |
| `ShowFinish` | The Garage's Finish tab: the Decals shelf, a sheet tried on the turning car, Trade in |

### 7.8 Copy (strings, prefix `show`)

| Key | Text |
| --- | --- |
| `showTitle` | Puttington Motor Show |
| `showWhere` | Puttington Green |
| `showWhen` | {date} and {date2} |
| `showClass` | Class 4: Owner-Driven, Any Make |
| `showJudges` | The judges |
| `showTaste` | {name}: {taste} |
| `showFirstTip` | Everyone gets a rosette. The judges insist; the Ministry pays for the ribbon. |
| `showWax` | Wax it |
| `showWaxed` | Waxed |
| `showCompanion` | {name} in the seat |
| `showPresent` | Present the car |
| `showAgain` | Present it again |
| `showCommended` | Commended |
| `showVeryGood` | Very Good |
| `showExcellent` | Excellent |
| `showHC` | Highly Commended |
| `showSecond` | Second Prize |
| `showFirst` | First Prize |
| `showBest` | Best in Show |
| `showPays` | {coins} for the rosette |
| `showBetter` | A better rosette. The old one goes in the drawer. |
| `showNextDate` | The next show: {date} |
| `showBeforePaint` | Paint and decals from the Garage, when it opens. |
| `showGazette` | MOTOR SHOW ON THE GREEN. Judges this month: {a}, {b} and {c}. Exhibitors are reminded that the duck is not an entry. |
| `showDot` | Dress your car for the show |

### 7.9 What it records

`save.ministry.show` (new field): `{ <month>: { best: 2, at: "2026-11-28" } }` (`best` 0 Highly Commended to 3 Best in
Show), the last 24 months. Join: the larger `best`, its `at`. The rosette keepsake and decal are Catalogue things
held through `gained`. Facts: `show.judged` per judge per presentation (filed once a day per judge by the Ledger),
`pastime.finished` (`show`) once a weekend.

### 7.10 Decals and trims (built here, as the economy's stage 3 car Finish)

The economy already names both kinds (`src/economy/kinds.js`: `decal` in slot `car_decal`, `trim` in slot `car_trim`,
sold, stage 3; `docs/economy.md` 11.2: "a design from a vetted set, each design once"), and the save already keeps
the two slots (`EQUIP_FINISH` in `src/lib/save.js`). Milestone 3's car work does not include them, so this milestone
makes them (owner, 2026-11-14). They are **golf's Finish, for every player** once stage 3 opens, not a layer item:
the layer only judges them.

**What a decal is.** A design printed onto the car as a canvas texture through `scene-kit.js`'s `decal`, at two
anchors per car (each flank, mirrored) plus the bonnet for designs that want it. Anchors are measured per car once, as
`paintKnob` was (`decalAnchors` in `src/lib/garage.js`: position, normal, size, for all seven cars), which is the
economy's stage 3 proof that decals sit on Polyfork's cars.

**What a trim is.** A small part drawn on the car from primitives or a Polyfork model, at anchors measured the same way
(`trimAnchors`: wheels, sills, bonnet, rear bumper). Nothing a trim adds changes how the car drives.

**The vetted sets** (append-only, `src/economy/finish.js`; ids are stored on devices):

| Id | Kind | Name | Tone | Family | How it is drawn |
| --- | --- | --- | --- | --- | --- |
| `pinstripe` | decal | Pinstripe | quiet | ink | A thin double line along each flank |
| `seven` | decal | The Seven | loud | white | A white roundel with a 7 on each door |
| `racing-stripe` | decal | Racing Stripe | loud | white | Twin stripes over the bonnet |
| `flames` | decal | Flames | loud | warm | Flames licking back from the front wheel |
| `daisies` | decal | Daisies | quiet | garden | A scatter of daisies low on each door |
| `chequers` | decal | Chequers | loud | ink | A chequered band along the sill |
| `sails` | decal | Windmill Sails | quiet | canton | Four sails on each door (with Windmill Canton's collection) |
| `flamingo` | decal | Flamingo | loud | pink | A flamingo on one leg on each door (with Pink-Beak Atoll's) |
| `whitewalls` | trim | Whitewalls | quiet | white | A white ring on each tyre's face |
| `chrome-strip` | trim | Chrome Strip | bright | chrome | A thin chrome bar along each flank |
| `bonnet-duck` | trim | Bonnet Duck | loud | yellow | Polyfork's rubber duck (`rubber-duck-e41831`), tiny, as a mascot |
| `mud-flaps` | trim | Mud Flaps | quiet | ink | Two flaps behind the rear wheels |
| `spotlamps` | trim | Spotlamps | bright | chrome | Two round lamps on the front bumper |

Show prize decals (one a month, for First Prize or better, never sold) join the same list with `source: "show"`, named
for the month's Puttington sight ("The Bandstand", November).

**Where they are sold.** The Garage's Finish tab, beside the paint tins (economy 15.4): a **Decals** shelf of sheets of
transfers and a **Trims** shelf of parts in boxes, "Tap to try it" on the turning car, Trade in at the shop's price,
undone as paint is until you leave the Garage. The permanent shelf keeps one of each (economy 11.1: "1 decal, 1 trim"):
**Pinstripe** and **Whitewalls**, at 150 each (a penny tier added to the `decal` and `trim` rows, the penny shelf's
top); the rest come one decal and one trim with each month's collection (economy's recipe), at 1,000 each, the rows'
typical price and half a paint (owner, 2026-11-14, replacing 600 a decal), so a finish is one to two days of a daily
player's play, never a reason to grind. The Garage's Finish tab shows Paint, Decals and Trims as three shelves behind a
switch, and show prizes hang on the decals' rail with their pink tag (owner, 2026-11-14; mockups: "Ministry Permits:
second round", row 13). The Grand Opening set gains Flames and the Bonnet Duck (economy 13.6).

> **As built (2026-11-14, branch `garage-finish`, built on its own on main's side):** the vetted set is
> `src/economy/finish.js` (append-only, its ids pinned by `tests/fixtures/finish-designs.json`); each decal is drawn once
> in `src/lib/decal-art.js` for both the shelf's transfer sheet and the car's texture; `src/game/car-finish.js` lays
> decals where a ray from outside meets the body, inside a band measured per car (`FINISH_BAND` in `src/lib/garage.js`,
> in place of `decalAnchors` and `trimAnchors`), and builds trims from primitives, whitewalls riding on the wheels so
> they turn. The Garage's Finish tab is `GarageFinish.jsx` (paint, decals, trims behind a switch); the map's car and the
> turntable wear all three. The dealer deals one decal and one trim a month from December 2026, a design not yet dealt
> anywhere; once a kind's designs are all dealt, a month goes one piece short and the desk lets it. Show prizes wait
> for the car show.
>
> **Decals fitted and projected (2026-11-18, branch `decal-fit`):** a flank decal is fitted to the car's side band
> (`fitToBand`: at most 90% of its height, its shape kept, its centre moved to stay inside), so a tall design such as
> The Seven no longer hangs past the belt line. Each decal is projected onto the body with three's `DecalGeometry`
> (a copy served with three.js, `public/vendor/three-<version>/addons/`), so it follows curved flanks and bonnets;
> faces turned away from the projector (the inside of a door) are left out. Until the add-on has arrived, or if it
> never does, a decal is the flat sheet it was, swapped for the projected one when it comes.
>
> **The generator (owner, 2026-11-14; mockups row 14, branch `finish-generator`):** from December 2026 a month's decal
> is a motif (`MOTIFS`: flames, bolt, stars, scallops, a numbered roundel, pinstripe, chequers, polka dots, a heart, a
> crown) in a pair of the month's theme colours that can be told apart, with an outline in ink or white so it reads on
> any paint; its trim is a part (`TRIM_PARTS`: a strip in chrome, brass or copper, wheel rings, mud flaps with an emblem,
> or a bonnet mascot from `MASCOTS`: duck, flamingo, star, rocket, windmill, cow, cupcake) in the month's colours. Both
> are named from the theme's words, as balls and trails are ("Snowglobe Flames", "Igloo Brass Strip"), and each
> combination is dealt once. The thirteen hand-made designs stay the fixed set. Later: monthly provinces' crest emblems
> as a motif source (milestone 7).

**When: 2026-11-23** (owner, 2026-11-14), the day the shop and stage 2 open, ahead of the rest of stage 3. The gate is
its own date, `FINISH_OPENS` in `src/economy/config.js` (set to `"2026-11-23"`), so builder pieces keep stage 3's own
date when it is set. Before it nothing of either is shown or sold, and the show judges by the "before decals and trims"
column of 7.4, which stays as the fallback if step 7a is not on `main` in time.

**Timing.** That leaves nine days. Step 7a needs none of the hooks or the pastimes, so it is built first and on its
own, as a small PR to `main` reviewed with the economy's owner, in parallel with step 0. If the anchors on any of the
seven cars are not right by the 22nd, that car's decals and trims stay hidden (its Finish tab shows paint only) rather
than the date moving.

**Copy** (strings, prefix `finish`): `finishDecals` "Decals", `finishTrims` "Trims", `finishTryDecal` "Tap a sheet to
try it", `finishTryTrim` "Tap a box to try it", `finishNone` "Leave it bare", the names above, and one Garage keeper
line, `finishGarage` "Transfers go on wet. Like a stamp, only bigger and faster."


### 7.11 As built (2026-11-18, branch `car-show`; boards "The car show, on milestone 3's rosette")

- **Rules**: `src/rpg/pastimes/show.js` (pure); screens `src/rpg/ui/Show.jsx` (slot `town.overlay`). The weekend is
  `showWeekend(month)`: the last Saturday whose Sunday is in the month (never the 1st, never the 8th to the 15th).
  Judges: `judgesOf(month)`, three Puttington keepers and walkers of three temperaments (`pickPeople`'s `distinct`),
  the same for everyone.
- **Taste** reads a tone and a colour family from the piece itself (`colourOf`, `tasteOf`): the thirteen hand-made
  designs keep 7.10's table; paints, generated decals and trims take theirs from their colours (quiet: greyish, dark or
  very pale; loud: strong and deep; bright: clear and light; a generated decal's motif can make it loud or quiet).
  Every shop paint is checked, and the shop has all three tones. No data was added to the economy's paint list for this. The judges ask only for
  what is on sale: wax and the companion before the paint counter, 7.4's "before" column before decals and trims.
- **Pay**: `SHOW_PAY` 100, 175, 250, 300 through four day claims `show_0` to `show_3` on the Saturday, each the step up,
  so a better rosette pays the difference and two devices pay once. **The prize**, once, with the claim for First
  Prize: the month's decal (`SHOW_PRIZES` in `src/economy/prizes.js`: November "The Bandstand", December "The Duck
  Pond", appended to `FINISH_DESIGNS` with `source: "show"`) and two Spare Parts through `gained`. The decal is held by
  the First Prize claim itself (`show_2` on that month's Saturday, once that day has come: `playerView`'s `won`), so
  every device's join keeps it once; it goes on the car like a bought one and hangs on the Garage's decal rail with a
  "Show prize" tag. Months without a design give the parts alone, until the owner names the month's sight. The four
  sources are paid only on the show's Saturday (`only` on the source, checked by the wallet; `showWeekend` lives in
  `src/lib/clock.js` for it), so a written save cannot claim them on other days.
- **The record**: the shipped `show` field (`{ <month>: { best, at } }`); nothing added or reshaped.
- **Facts**: `show.judged { person, mark }` (appended to FACT_KINDS after `champion.beaten`), filed under the judge only
  for a mark of 1 or 2, Friendship 2 a day; `pastime.finished` (`show`) on the month's first presentation.
- **Rivals** (owner, 2026-11-18): every agreed rival enters, a car in their own seeded colour in the row with its own
  rosette, judged by the same three by what is on sale that day, as you are (factory colours and no decal before the
  counters open; after, a seeded paint and perhaps a hand-made decal and trim). The row has room for two rivals. A presentation is that day's match with each rival who has not played one today
  (`rival.played`, kind `show`, by rosette); the duel or the race that day is then already played. A rival dealt as a
  judge judges that month instead. The rival's sheet shows their car and rosette only, never both cards together.
- **The Green** (owner, 2026-11-18: your car on the Green): the judging table at Puttington's `green` spot, the three
  judges in front of it, and a row behind it either side of the bandstand path (`params.offset` on placed things, new):
  your car with its paint, decal and trim (`finish` on a placed thing, drawn as the Garage's turntable draws it), two
  townsfolk's cars and up to two rivals'. Tapping the table or a judge opens the programme, your car your entry, a
  rival's car their entry.
- **The sheet**: programme (the weekend, the class, each judge's taste), your entry (the turning car with the entry
  card, Wax it, the companion in the seat when one is along), the cards turning one by one (all at once with reduced
  motion; each read out), and the rosette pinned to the card. On a computer the rosette's screen sets the car and card
  beside the cards and the pay.
- **Rosette**: `Rosette.jsx` gains `place="best"`, three tiers in ink, pink and sun with three tails.
- **Built since** (gap review 2026-11-23, items 4 and 5): the garden keepsake is the Rosette Board (#219). On
  2026-11-24 (#331, the owner's rulings of 2026-11-23 and 24):
  - **The row is an even fan of five** (`ROW_SLOTS` in `src/rpg/pastimes/show.js`, `[side, back, turn]`): your car
    across the bandstand path facing the table, two places on each side turned in towards it. Rivals take the inner
    places, the townsfolk's cars the rest. Laid out as 4.7 x 2.0 m footprints at least 0.9 m apart (a test holds it).
  - **The Green is dressed**: five globe lamps behind the fan with the town's warm bunting between them, and each car's
    ribbon on its bonnet (townsfolk's cars dealt Highly Commended to First Prize, `rowRosette`).
  - **The playground stands aside** for the weekend: the swings, slide, roundabout, seesaw and both picnic tables
    (`GREEN_CLEARS`) are marked `aside` in `TOWN.village` and named in the judging table's `clears`. The bandstand
    stays.
  - **The judges at the table**: walkers judge in person (the judge's placed figure `stands` for them, and the town
    brings them to it); keepers stay at their counters, with the figure standing in at the table (owner, 2026-11-24),
    as it does for a walker the town has not got out. Tapping a judge, in person or not, opens the programme.
  - **Show week** (`noticeOn`, the Monday before to the Sunday): one Gazette line ("the Diner Waitress, the
    Groundskeeper and the Mechanic"; the weekend's own on the day), each judge's taste said in town once a day on the
    first talk (`judgeOffers`; never by a judge cool with the player), the Garage's pink dot until your car has been
    shown that month, and the judges with their tastes on the Garage's Show bill (`BillJudges`).
- **Not built**: the zucchini show (6.x of milestone 6's rival table), later by the owner's decision (2026-11-23).
- **Accepted** (review, 2026-11-18): the two Spare Parts go through `gained`, per device, so First Prize won offline on
  two devices the same month gives the parts twice (the decal once); a new name mid-month draws a new entry number.
- **As a real show** (owner, 2026-11-18, the canvas row "The car show, as a real show"): the sheet follows a show's
  day, with its four steps along the top. **Booking in** (the month's first entry): the marshal's card for the
  windscreen and the dash plaque. **Polishing**: rub along the car or tap the chamois to wax it (the shine fills);
  what the judges will see; the companion in the seat. **The walk-round**: each judge at your car in turn, their sheet
  filled line by line (`sheetOf`, read from the same entry as `markOf`; a test holds the two together, and the
  convertible's double count is a line of its own), and one thing
  asked of the owner (`askOf`: the bonnet, the boot, the lights, the door; it changes nothing). Skippable, and
  skipped with reduced motion. **The sheets** handed back, one at a time on a phone and all three on a computer, with
  what would turn a mark that was not Excellent (`tipKey`). **The judges confer**, then **from the bandstand** the
  class is read with the warmest remark and your number called, and the rosette is pinned on. **Enter again** starts
  over at the polishing; the best counts. Only your own result is read out (C12).
- **The monthly special award** (owner, 2026-11-18): a colour family dealt from the month (`specialOf`: "Best Blue
  Motorcar" and seven more), won by a car painted in it, or in it from the factory (`FACTORY_FAMILY`, each car's
  colourway by eye; a two-tone never wins on it), and waxed, once the paint counter is open. A ribbon on the rosette
  screen and on the programme; no pay and nothing recorded.
- **Dash plaques** (owner, 2026-11-18): every exhibitor's, every month, on the Garage's new Show tab (slot
  `garage.tab`), from the shipped `show` record (`plaquesOf`), with the next show's dates and special award.

---

## 8. `pickPlaces`: where each pastime happens

Board: `PlacesMap`.

### 8.1 What it is

`pickPlaces(seed, { from, kinds, tags, count, spread, avoid })` in `src/lib/places.js`, as the refactor plan designed
(4.9 step 6), built here because the pastimes are the first to need it. Pure; no three.js.

- **`from`**: the places the player can reach, as `[{ place, spots }]`: Puttington's spots (H4) and the districts of
  every province `reachOf` says is open (`spotsFor`), and, once the world session ships them, Hazard's Waters' stops.
  A helper, `placesOpenTo(world)`, builds it once per screen.
- **`kinds`**: the place kinds wanted (`PLACE_KINDS`); **`tags`**: every tag the spot must carry.
- **`count`**: how many.
- **`spread`** (default true): one spot per place before a second in any.
- **`avoid`**: spots not to use (yesterday's gnome spots, a judging day's hall).
- **Returns** `[{ place, spot, kind, nudge }]`; `nudge` is 0 to 7, for the engine to stand a thing beside the spot
  (H1).

**Stable when the world grows**: each candidate gets a key `hash(seed|place|spot)` and the picks are taken in key
order (as `errandsOn` orders storylets), so a province opening or a new spot appearing adds candidates without
reshuffling the rest. Everyone with the same places gets the same picks.

### 8.2 Puttington in the contract (H4)

`PUTTINGTON_SPOTS` in `src/lib/story-places.js`, with `placeSpots(place, district)` returning it for `"puttington"`,
pointing at ids the town already has, checked by `tests/puttington-spots.test.js`. It is kept apart from
`DISTRICT_SPOTS`, whose keys `tests/story-places.test.js` holds to the walkable districts (built in step 0; this doc
first said a `puttington` entry there). Where each is on the ground is `src/game/town/spots.js`:

| Spot | Kind | Tags | Is |
| --- | --- | --- | --- |
| `duck-pond` | water | `pond`, `duck` | The duck's pond (`TOWN.landmarks` `duck`) |
| `fountain` | gathering | `fountain` | The square's fountain |
| `green` | hall | `judging`, `fair`, `bandstand` | Puttington Green (`park`) |
| `water-tower` | lookout | `water-tower` | The water tower |
| `allotment` | quiet | `garden` | The allotment by the Lodging House |
| `library-west`, `library-east` | quiet | `library` | The two little free libraries |
| `school` | gathering | `school` | The schoolhouse |
| `duck`, `rocket`, `donut`, `pineapple`, `windmill`, `gnome`, `dinosaur`, `golfball`, `snail`, `mushrooms`, `hotdog` | landmark | their names | The Big Loop's attractions |
| `post`, `records`, `garage`, ... (the eight) | shop | their names | The businesses |
| `rank` | gathering | `cab-rank` | The road arch, where the rank stands (a point just inside the arch) |

### 8.3 Who asks for what

| Pastime | Asks | Kinds | Count |
| --- | --- | --- | --- |
| Gnomes | `rpg|gnomes|<day>` | landmark, gathering, quiet, shop, pasture | 2 in Puttington, 1 a province |
| Postcards' day view | `rpg|view|<day>` | landmark, lookout, gathering (and the moments of those) | 1 |
| Rides' scenic wish | `rpg|ride|<day>|<n>` | landmark, water, between the two ends | 1 |
| Favours' places | `rpg|favours|<day>` | the template's kind | 1 a favour |
| Fishing | none: every `water` spot is a fishing place | | |
| The car show | none: `puttington:green` | | |

### 8.4 Tests

The same seed gives the same picks; adding a place keeps the earlier picks' order; no spot that was not offered; never
more than `count`; spread honoured; `avoid` honoured; the result is the same on every device (only `+ - * /`, the
string hash and `Math.floor`).

---

## 9. Hazard's Waters, and water in one province in three: what the layer needs

Board: `HazardWaters` (it marks where things are for the contract; the terrain is the world session's).

The waters are **world truth**, owned by the world map and the province engine (rpg-design 13.2). This is the
contract the layer reads, handed to the world and province sessions; it designs none of the terrain.

### 9.1 Hazard's Waters (the world session)

| The layer needs | Shape | Why |
| --- | --- | --- |
| **The waters as data**, append-only ids | `HAZARDS_WATERS = [{ id: "mere", kind: "lake", stops: [...] }, { id: "duckway", kind: "river", from: "windmill-canton", to: "pink-beak-atoll", stops: [...] }]` | Fish tables, views and favours key by these ids |
| **Stops a car can drive to** | Each stop `{ id: "mere-jetty", kind: "water", tags: ["jetty", "hazard"], park, bank, cast }`, a drive target `{ kind: "water", id: "hazard:mere-jetty" }` the map's `errands.drive` accepts. **As built:** the Mere's jetty and a stop at each of the Duckway's bridges with fishing water under it (two today: the river has four bridges, and the two at the Canton's end have none); and the Duckway's two bank stops (built 2026-11-23, the owner: `duckway-bank-upper` and `duckway-bank-lower`, kind `bank`, one on each half of the river from where it rises, off lanes that stay put and clear of the bridges, the jetty and every season's greens; the card says "The Duckway" and which bank; pinned on their own in `tests/fixtures/waters-banks-2026-11.json`, named by their reach so the boating work can move the river without renaming them). The stops keep their ids and places whatever the season's fair, the month's visitor or what a player has open (the provinces and waters review, 2026-11-23; `tests/waters-steady.test.js`) | Fishing at the Mere's jetty; the Duckway's bridges; scenic wishes |
| **When they are reachable** | The Duckway's stops open when the Canton or the Atoll is open; the Mere with the first frontier province open on the frontier itself, not a month's visitor at the Border Crossing. **As built:** `waterOpen` in `src/lib/waters.js`, asked by Fishing and Rides (not `reachOf`, which knows provinces only) | One rule, in one place |
| **A low camera at a stop** | `errands.frame(stop, "bank")` on the map, as H2 in town; `errands.frame("mere-jetty", "view")`, the free frame on the Far Rower's boat (a drag turns and tips it, a pinch, the wheel or + and - come closer), with `errands.boundsOf("landmark:mere-jetty:rowboat")` the map's own boat's box (2026-11-23) | Fishing's view of the float; the Mere's postcard |
| **Placed things at a stop** | H1 with `place: "map"` and a stop id | The float, the "Fishing" board, the plaque's line |
| **Hazard's rowboat and plaque at the Mere's jetty** | Drawn by the map for everyone (`wooden-rowboat-916981`, a plaque on a post, `lake-dock-run-f5380e`) | The canon's landmark (compendium 2.2), the Mere's view, the coelacanth's line |
| **Names** | "Hazard's Mere", "The Duckway", in `strings.js` by the world session | Rack and log headings |

What the layer adds at a stop, only in the player's own view: the "Fishing" board and float while fishing, and the
plaque's brass line after the coelacanth.


**The boating network's first waters, 2026-11-23 (the owner approved the plan: planning doc waterways-2027-draft).**
- **The waters at launch.** The Ring is three channels, Cinder Run, Tumbleweed Wash and Buttermilk Creek, which bow in towards the town. With the Duckway's town stretch and its reach south from the Mere (its `tail`, where it always ran) they make Puttington an island. Cinder Run leaves from the Duckway near its mouth. Cinder Springs sits on the Ring.
- **No fishing there yet.** None of them has stops until its fish and Hazard's lines come.
- **How a river runs.**
  - Its corners are rounded and it winds with a wider seeded meander.
  - A channel's ends run on into the water they meet.
  - The Duckway's course changed with this, once.
- **The Duckway's stops.** It keeps the jetty, two bridge stops (the Great Duck Race's checkpoints; `tests/waters-steady.test.js` holds at least two) and its two bank stops. No stop id is stored in a way a player would miss (fish logs keep the water, not the stop).
- **Bridges.**
  - Bridges are named to the nearest 8 metres. Every bridge is the same in every month and whatever a player has open (the test checks ids, places and covers).
  - The owner's covered bridge stands only on a true crossing (across the water, not along it) of a span up to 28 S, where nobody fishes: every way onto the island over the Ring, the town's own lanes over the Duckway, and about one other crossing in four.
- **Tests re-recorded, by the owner's approval of the plan.** `tests/fixtures/waters-map-2026-11.json` is re-recorded once, with each bridge's cover. `tests/fixtures/waters-banks-2026-11.json` and the map's rows in `tests/fixtures/engine-scene.json` are re-recorded. In `tests/waters.test.js`, two assertions now take the new waters (the waters drawn with no provinces on the map, and the waters a bridge may belong to), and the river's "middle" is now its middle point that no lane crosses (over a lane the ground is the bridge's road).
- **Hazard's jetty** comes down to the Mere clear of any bridge (the owner, 2026-11-23). Its car parks off any bridge, clear of greens and lay-bys, and the jetty turns along the shore away from a bridge if it must, over water the whole way out.

**Boating, step 3: rowing, 2026-11-23 (the owner approved both modes and the RowPhone and RowDesk mockups).**
- **Docks.** Every water stop but a bridge is a dock with a `berth`, where a boat lies: Hazard's jetty, the Duckway's banks, and a landing on each water with no fishing yet (`<water>-landing`, kind `landing`: a timber jetty on a lake, a short one on a river, no plaque, no boat). A landing is drawn from a pinned spot (`landing` in `src/lib/waters.js`), so it stays put whatever lanes a player has open; its car parks on the nearest lane. The Duckway's upper bank is too shallow to row to and is left out of the list.
- **Two ways to row.** Row it yourself, like driving (drag, or the arrow keys and WASD). Or "Row me there": the "Where to?" list of the docks joined to the Mere's jetty by water, with rough times, and "Skip ahead" (straight there with reduced motion). The route is A* on a 2 S water grid, string-pulled, always in water a boat floats in (`src/game/overworld/boat.js`).
- **Getting on and off.** "Take the boat" at a dock once the boat is mended. "Hop off at X" comes up alongside a dock. The car is brought round to that dock's lane ("Your car's been brought round."). While afloat, the Mere's scenery boat is hidden, and the car cannot drive or take a coach.
- **Who mends the boat.** The Angler (the owner, 2026-11-23), once a fish is logged on the Mere and one on the Duckway (`boatMended` in `src/rpg/ui/Boating.jsx`). Nothing is stored; it is read from the fish log. A landing's card says so once it is mended.
- **Docks only** (the owner, 2026-11-23): the boat puts in and lands at a dock, never anywhere along a bank, so the way to and from the water means something. Where a jetty's foot is a long walk from its lane (Cinder Springs' landing, about 53 units), a worn footpath is drawn from the lane down to it (`footpath` in `src/game/overworld/roadside.js`).
- **Fishing from the boat** (built 2026-11-23, the approved "Drop anchor and fish" key on the RowPhone and RowDesk boards). Afloat on a water with fish that is open to the player, and not on a row, "Drop anchor and fish" puts the boat at anchor (`anchor(true)`: still, out of the player's hands, the oars shipped, no bob) and the fishing screens take the water, from the stop `boat` (the citizen sat amidships facing the side with more water, the line 5 S out). The same fish, rhythms and paid limits as from the bank. Never the coelacanth (`biteFor`'s `legend: false`: the roll is still made, so every other cast is the same) and never the Angler's word, which are the jetty's. The back key reads "Weigh anchor" and brings the rowing bar back. The rower is still a stand-in while rowing; at anchor the player's own citizen sits in the boat.
- **Tests.** `tests/boating.test.js` (docks, berths, routes in water, the Angler's rule, the docks' names) and `tests/boat-fishing.test.js` (no coelacanth from the boat, every other cast the same). The landings' stops were added to `tests/fixtures/waters-map-2026-11.json` (additive: no point, lobe, bridge or earlier stop moved). `tests/fixtures/engine-api.json` gains the boating errands and `tests/fixtures/engine-scene.json` the landings' jetties (11 draws).

**Waters that arrive with their provinces, 2026-11-24 (waterways step 4; the approved plan, planning doc waterways-2027-draft).** Each 2027 province brings a water on its arrival day, drawn for everyone from 00:00 UTC on the 1st, its landing open to everyone from that day whether the province is open to them or not (the owner, 2026-11-24):
- December 2026, Tall Timbers: **Timber Run**, a creek down the border to Hazard's Mere.
- January 2027, Chrome Commons: **The Commons Cut**, a straight canal to the Duckway.
- February, Grand Bleachers: **The Bleachers' Overflow** (a lake) and **The Spillway** to the Cut.
- March, Far Shore: **The Far Sound** (a lake), **The Sound Channel** to the Duckway below its upper bank (moved off the Duckway's head so the upper bank stop and its bridge stay put), and **The Millrace** from the Overflow, which closes the east side's loop.
- April, Blossom Prefecture: **The Koi Stream**, south from the Sound.
- May to December 2027: the links planned for those months arrive with that month's province once the province session has placed The Lost Property and Sweater Weather (their arrival moves Midnight Shire and Mistletoe Flats).

Each course and landing is worked out once and stored (`src/lib/water-courses.js`, `npm run waters:courses`), so nothing arriving later can move it; a channel only runs on into waters already there, so an arrival never changes the waters before it. The launch waters are unchanged in every month (tests/waters-steady.test.js compares only them now, and tests/waters.test.js allows `opensWith: "province"`: both changes approved by the owner, 2026-11-24). `tests/waters-arrivals.test.js` holds the rest, bridges included: a bridge over an arriving water is named by where along its stored course it crosses (`<water>-bridge-at<n>`), so it keeps its name and look as lanes shift.

**The water's look and the rowing stroke, 2026-11-24 (the owner approved the prototype video: "super happy with it").** In `src/game/overworld/waterfx.js`, with the sea's own material:
- **Shallows and foam.** A depth map of the inland waters (one texel every 2 m, filled a counted share a frame after a map is drawn, about 2 ms on a desktop; the ground's height is asked only near the water) tints the shallows paler and draws foam at the water's edge, organic like the rings (the owner, 2026-11-24): its width wanders along the shore and breathes in and out, solid against the bank and breaking into lace towards open water, with a fainter broken line washing in and out a little further off. The island's outer coast is not mapped.
- **Shimmer.** Short, faint streaks of light drift across all the water, stronger out in deep water. Two layers and a slow swell on the full tier; one layer on the light tier (phones by default) and with reduced motion; compiled out with high contrast.
- **Rivers.** Flecks drift downstream on every river (one instanced mesh, one draw).
- **Rings.** Each ring is drawn by a small shader as a wobbly band that thins and breaks up as it spreads, so no two are alike. A swirl appears where each blade goes in (counted by the stroke in car.js), crescents are shed behind a moving boat and fall back into a V, and rings spread where a float lands or goes under.
- **The stroke** (car.js `rowOars`). The oars swing on rowlocks: the catch toward the bow, the drive with blades buried, then the recovery with blades lifted. Strokes run from about one every 1.6 s to one a second as the boat speeds up. The rower is the player's own citizen (Polyfork's "Sitting" clip, held), facing the stern and leaning into the stroke; the hands don't grip the oars, as no rowing clip exists.
- **Reduced motion.** The shallows and foam stay; nothing moves (no lapping, shimmer, flecks, rings or stroke).
- **High contrast.** No shallows tint and no shimmer; the foam stays, as it marks the water's edge.
- **Tests.** `tests/waterfx.test.js`.

**The 2027 waters and boat-only jetties, 2026-11-25 (the owner approved the mockup: the plan, the names, and "a boat only jetty").** One water a month with its province, May to December 2027: the Holding Pattern (Gate Seven), the Toasting Pond (Marshmallow Lakes), the Soggy Fen and Fen Creek (the Soggy Bottom), Tuesday Brook (Last Tuesday, closing a loop round Tumbleweed Territory), the Unclaimed Creek (The Lost Property), the Moonpool (the Midnight Shire), the Purl (Sweater Weather) and the Sleigh Run (Mistletoe Flats, closing a loop round Cinder County and the Atoll to the Mere). A water that starts on a river's free end starts a little way up it, where it is full width, since a free end tapers too narrow for the boat. The Holding Pattern and the Toasting Pond are stored as **boat-only jetties**, and the Unclaimed Creek is too when the Midnight Shire's paths leave it no lane-side spot (as of 2026-11-25 it is), where no lane-side landing holds still for every player: the jetty's shore is found from the water's outline (so a province's district nearby cannot shift it for one player and not another). Any landing is boat-only for a player whose nearest lane is further off than a lane-side landing ever is (45 S): the dock list marks it "Boat-only jetty", the boat says "The car meets you at the nearest lane" over "Hop off", and ashore the toast is "Your car's waiting at the nearest lane." Boarding there is from that lane. A landing's car parks clear of every green and of every other stop's parking, and the car is at the stop whose parking is nearest, so each landing is found from its own. The course builder checks every landing for a player with nothing open, one with everything, and a beta player who kept every built-in province; and a water arriving from May 2027 keeps clear of every place a province's landmark stands, in any month, for any player, as a landmark keeps clear of it. A bank stop on a river too narrow for a boat (the Duckway's upper bank, by the spring) ties the boat up at the nearest point with room for one, so every dock can be rowed to.

**Canal locks and the boat's route, 2026-11-25 (the owner, 2026-11-24: "Just those two", the race lock "stays where it is", boats "row straight through").** A lock goes only where a canal or channel meets a river: the Commons Cut (January 2027, where it leaves the Duckway: its last stretch runs inside the Duckway to Buttermilk Creek, and a lock stands clear of every water) and the Sound Channel (March 2027, at its mouth on the Duckway). Never on a natural creek or a lake's outflow (the Millrace, the Spillway). Each is the owner's canal lock (`own-canal-lock`, the `canton` colourway, so it is not mistaken for the race lock's weathered look before its restoration) fitted bank to bank as the race lock is (`spanAcross`), stood on the canal its own half-length and a step back from the river's edge, its mitre gates toward the river and drawn open (`params.rig`), so the boat rows through without stopping. It is world truth, drawn for everyone from its canal's month (`waters.locks`, `locksOf` in `src/game/overworld-ground.js`), not a lens. Volume Two's race lock below the Duckway's spring is unchanged. `tests/waters-locks.test.js`. The way by water is found on a grid marked shape by shape and straightened in cheap looks first (PR #347): the same routes, about five times faster on the 2027 map.

**Bank stops and the Mere's view, 2026-11-23 (built with the owner's approval of the mockups, the names and the rack line).**
- **How the tests were changed.** The pinned waters fixture (`tests/fixtures/waters-map-2026-11.json`) is untouched. `tests/waters-steady.test.js` compares its jetty and bridge stops without the new `bank` kind, and pins the bank stops in their own new fixture. `tests/views.test.js` skips Hazard's Waters in its story-places loop, because the view's subject is the map's own boat, and checks that view on its own instead. This was Claude's call; the owner is asked to confirm it.
- **Where a bank stop goes.**
  - Its car parks well clear of every green and never on a green's own spur lane, so the hole's card never fights it.
  - The map's scatter keeps trees and rocks off the walk from the car to the seat and the water before it.
- **The Angler.** Two more stops change which stop the Angler's daily visit lands on: he deals from every stop's id. Nothing is stored. Each stop now gets about one day in five. (He is there all day since 2026-11-27; it was mornings only.)

### 9.2 Water in one province in three (the province session)

| The layer needs | Shape |
| --- | --- |
| A `water` spot in the district's own `spots` (`district.spots`, read by `spotsFor`) | `{ id: "pond" \| "stream", kind: "water", tags: ["pond" \| "stream"], feature: "pond" }` |
| A bank and a cast point on the feature | `feature.bank` (where the citizen sits, on walkable ground, facing the water) and `feature.cast` (a point on the water two to four metres out) |
| A province's look, to deal its six fish | `provinceProfile(id)`'s palette and theme (already there) |
| Which provinces | About one in three, dealt by the province engine and frozen with the province's deal; the layer only reads `spots` |

The founding waters need the same two points added to their features (the Atoll's lagoon, the Canton's millstream) and
to Puttington's pond: a data change in the district files, by the province session or this track's step 0 (owner, 2026-11-14: step 0).

**As built (milestone 7, 2026-11-20; `docs/design/m7-compendium.md` B21).** A step after the frozen plan
(`src/game/district-waters.js`, applied in `districtFor` and the desk's `previewDistrict` before the cast is joined):
a province released from `WATERS_FROM` (2026-12) on (its approval line's `releases` month) has water when `hashString("district|waters|<id>") % 3 === 0`; its
lake is two to four overlapping pools (`lagoon.lobes`) in a seeded corner, a 16-point `shorePath` ring and a 0.7 shore
margin, kept clear of the plan's solids, the green, the gate paths and every cast stand it had when lakes began (a stand
appended later never moves a lake; `tests/fixtures/waters-golden.json` pins them), its drawn water within `EDGE_REACH`. Its spots are the frozen
plan's plus `{ id: "lake", kind: "water", tags: ["lake"], lagoon: true }`, so the seat is `lagoonBank`'s, as for the
frontier lakes (not a `feature.bank`). Its six are dealt at approval into the pack as positions (milestone 7 R10,
`src/lib/fish-gen.js`) and read back by `fishOf`; its water is named "The {name} Pond".

---

## 10. Assets (matching rpg-design 13.3)

**Already in Polyfork's catalogue** (checked 2026-11-14 with `GET /api/assets`; the fish bodies again on 2026-11-17:
`grouper-base`, `barracuda-base`, `great-barracuda-8dd12b`, `cleaner-wrasse-base`, `chromis-base`,
`yellow-tang-base`, now in use): `koi-base`, `reef-fish-base`,
`flame-angelfish-ce502b`, `banggai-cardinalfish-21f6fc`, `foxface-rabbitfish-6a7006`, `firefish-base`,
`coelacanth-base`; `propped-fishing-rod-072978`, `tackle-box-efd0ee`, `lake-angler-1c4740` (the Angler's body, already
walking); `lake-dock-run-f5380e`, `harbour-jetty-run-bc1c7c`, `wooden-rowboat-916981`, `lily-pad-cluster-457382`,
`cattail-reed-6abbb3`; `frontyard-gnome-997876` (four colourways); `souvenir-stand-4ab3f6` (the postcard rack);
`taxi-rank-sign-f5f39d`, `station-bench-5f56b4`, `suitcase-6c392f`, `yellow-cab-8df4a0`; `convertible-60s-b76f89`,
`muscle-car-60s-524d46`, `compact-hatchback-386417`, `town-car-56eeb6`; `heavy-timber-picnic-table-1ac060`,
`band-stage-bf9117`, `public-notice-board-d21c89`, `signpost-0bf523`, `platform-weighing-scale-f43019`.

**Kits to request** (rpg-design 13.3 already lists them; this milestone is what needs them):

| Kit | Pieces this milestone needs | Fallback |
| --- | --- | --- |
| **Garden Gnome** | One gnome body with many poses or props: newspaper, mushroom hat, fishing rod, wheelbarrow, binoculars, tiny suitcase, watering can, teacup, lantern, umbrella, golf club, map, accordion, ladder, scorecard, a smaller gnome, a snail on a lead, a bird for the hat, a rowboat, a spade | `frontyard-gnome-997876` in four colourways, props from primitives; the cast still reads by name and note |
| **Village Fair** | Rosettes (four colours, the three-tier one), a judging table with a cloth, bunting, a marquee, show-entry cards for windscreens | Rosettes drawn on screen only (no 3D); a picnic table with a primitive cloth; the town's own bunting |

**Single assets to request**

| Asset | For | Fallback |
| --- | --- | --- |
| A fishing float (quill, red tip) | Reading bite rhythms (2.3) | Built from primitives (a thin cylinder, a red cap) |
| A boot | Fishing junk | A teapot (already in the catalogue as a fragile delivery) |
| A pillar box (red, round) | The postcard rack's neighbour (3.4) | Primitives |
| A taxi meter (mechanical, flag on top) | Inside the car on the map, later | Drawn on screen only |
| A bronze plaque on a post | Hazard's plaque (9.1) | Primitives with a canvas texture for the words |

---

## 11. Sound and touch, together

Every sound is synthesised in `src/lib/sound.js` (new methods at the end, silent with sound off); every buzz is a
pattern in `BUZZ` (`src/lib/haptics.js`, new keys at the end). Sounds another milestone defines are used, not
redefined (1.10).

| Pastime | Moment | Sound (in words) | `soundFX` method | Buzz |
| --- | --- | --- | --- | --- |
| Fishing | Cast | A reel's soft ratchet, falling | `playReel` | none |
| Fishing | Float lands, a nibble | A small plip; nibbles smaller still | `playPlip(size)` | `nibble: 6` |
| Fishing | The pull | A low gloop | `playGloop` | `pull: [10, 40, 30]` |
| Fishing | Let it go | A splash (exists) | `playSplash` | none |
| Postcards | Shutter | A soft mechanical click | `playShutter` | `shutter: 8` |
| Postcards | Into the pouch | A soft press-stud snap | `playSnap` | none |
| Postcards | The lever, the frank (at the counter) | Clunk, then chunk | `playFrank` | `frank: 18` |
| Gnomes | The count | A sharp double click | `playClicker` | `click: 6` |
| Gnomes | Registered | The rubber stamp (Deliveries') | (as Deliveries) | (as Deliveries) |
| Favours | Pin | A soft thup (milestone 3's) | `playPin` | `pin: [14, 40, 20]` (milestone 3's) |
| Favours | Thank you | A paper rustle | `playPaper("rustle")` (a kind added to milestone 3's) | none |
| Rides | The flag | A heavy clunk | `playFlag` | `flag: 16` |
| Rides | The drums | A soft tick now and then | `playDrumTick` | none |
| Car show | A card turned | A card's flick | `playPaper("flick")` | none |
| Car show | The rosette | Short applause (exists), then a pin | `playCrowd(1)`, `playPin` | `rosette: [14, 30, 14]` |

The last four stand-ins became their own sounds on 2026-11-24 (#317): `playShutter` (the viewfinder and the fish
photograph), `playSnap`, `playFrank` (struck once for a whole pouch franked at once) and `playFlag` (the rank's flag, a
return fare, and the car show's judging). The rank's flag buzzes `flag: 16`, as the table has it (owner, 2026-11-23).

---

## 12. Questions for the owner

Answered on 2026-11-14 (see "Owner's decisions" at the top): the hooks are built by this track first, after a word with
the peer sessions (1); the Deliveries rule holds for all six (2); postcards are franked at the Post Office (3); present
as often as you like, the best rosette counts (5); fish photos are kept apart from the garden's postcards (6); this
milestone builds decals and trims (7), and they go on sale on 2026-11-23 (8).

Still open (the same list is on the canvas's sticky):

4. **When passenger rides open. Left open for the high-level RPG session** (owner, 2026-11-14): it sets the first
   month's pacing (rpg-design 21.1) and owns the Unlocks table. The owner is aligned with the recommendation below
   (2026-11-14); the RPG session confirms it. My first draft said Grade 2; **on checking the numbers,
   I no longer recommend it.** Grade 2 needs 80 merit (`curve` in `src/rpg/tracks.js`: 40 x g x (g - 1)), and a hole
   pays 10 to 25, so a golfer reaches it in four to eight holes on their first day: it paces nothing. A later grade
   (Grade 7 to 9 is roughly day 10 to 14 for a daily golfer) paces golfers but leaves a player who mostly does the
   layer's pastimes waiting far longer, because grade is mostly golf merit today. **My recommendation: rides open with
   the first step of the Driving knack** ("The newcomer has developed a knack for driving", threshold 10: about three
   delivery rounds and the days driven, so day 3 to 5 for anyone who drives). It is earned by the very thing rides
   are, whatever the player's mix of golf and layer; it arrives as the knack's own moment, so the Trainspotter's first
   line follows something the player just saw; and it needs no new row in the Unlocks table, only a knack's step. If
   the RPG session wants rides later in the month, the second step ("a real knack", 40) is about a fortnight of
   rounds.

## 13. Proposed changes to the design doc

To `docs/rpg-design.md` section 13 (Pastimes), after 13.2c:

> **13.2d Passenger rides** (proposed 2026-11-14, open: when they open is for the high-level RPG session (recommended: the first Driving knack step), `docs/design/m5-pastimes.md` section 6). Two fares a day, the Ministry
> rate of 80 each: out from Puttington's cab rank to someone's friend in an open province (`tiesOf`), and the return
> fare back. Smooth (nothing jolted) and scenic (smooth, and the passenger's wish on the way) change only what the
> passenger writes in the log book and how much they warm; the pay is the same. A meter with a FOR HIRE flag, and a
> hackney log book.

To section 13.2a (Postcards), at the end:

> **Franked at the Post Office** (owner, 2026-11-14): a view taken goes into the pouch unfranked; Postmaster Gill franks
> it at the counter, where the player pulls the lever. A card pays for the day it was taken, whenever it is franked;
> the pouch holds twelve; the Post Office's pink dot shows while it holds any.

To section 8 (The car), at "Finish is a wardrobe":

> Decals and trims are designed in `docs/design/m5-pastimes.md` 7.10 and built with milestone 5, as the economy's stage
> 3 car Finish: one decal and one trim a car, from vetted sets, at the Garage's Finish tab.

To section 13.1 (The car show), at the end:

> **Marks** (2026-11-14): each judge marks 0 to 2 by their temperament's two likes; the sum (0 to 6, the convertible
> doubling each mark to at most 2) gives Highly Commended, Second, First or Best in Show (100, 175, 250, 300). Present
> as often as you like over the weekend; the best counts (owner). A free wax on the Green.

To section 13.2 (Fishing), at "Bite rhythms":

> No player is left without a catch: three misses on one fish in a day and it takes pity, holding the pull three seconds.
> The coelacanth always takes pity: finding it is the feat.

To section 13.2b (The gnome census):

> Five a day, six on Gnome Monday: two in Puttington and three in the player's open provinces. Never in the same place
> two days running.

To section 4.5's table, a row:

> | **Where a layer stands a thing in the world** | `setPlaced(source, list)` (`src/lib/placed.js`), drawn by the town, district and map engines | Props of its own in an engine |

To `docs/rpg-milestones.md` section 3b's tables, rows for: `setPlaced` (main's side); the district stage and the town
errands as one object each, grown by milestones 3, 5 and 6 (section 1.10); `pickPlaces` and `pickPeople`; `holdsNow`
and `canHold`; `tierClaims`; the quest engine's pastime goal (the layer's side); and one line under "Rules for
parallel tracks": a sound or buzz another milestone has defined is used, never redefined.

To `docs/economy.md` decision 10's table, the rows of section 1.4 as built.

---

## 14. Build plan

Milestone 5 is its own track (rpg-milestones 3a, track 2): `src/rpg/pastimes/` (one file a pastime) and its screens in
`src/rpg/ui/`, its own block in `src/rpg/mount.js`, its record fields in `src/lib/ministry-record.js`. Shared files grow
at the end only. Tests by stage: the layer's own tests and the boundary test while a step is built; `test:fast`, lint
and build at each step's end; the full `npm test` before the milestone merges. Each step is played at 390x844, 320x568
and 1280x800 with `?ministry=preview`. About 14 to 17 working days, with decals and trims.

### Step 0: the hooks (2 days; built first, as one small PR to `main`, once the owner has checked with the peer sessions)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 0.1 | `setPlaced`, `usePlaced`, `onPlacedTap` | New `src/lib/placed.js`; the town (`src/game/town.js`), districts and map engines draw a source's list (models from the CDN, stand-ins from primitives, `glint`, `dip`) | `tests/placed.test.js` (replace by source; empty with the flag off); `tests/engines.test.js` unchanged with an empty list, and a case with two placed things (fixtures recorded on purpose, said in the commit) |
| 0.2 | Add `frame(spot, "bank" \| "photo")`, `sitAt`, `capture`, `boundsOf` to **milestone 3's district stage** and **milestone 6's town errands** (1.10), on the `town.overlay` and `district.overlay` slots (C3); neither had landed, so this step built the objects in their shape and they add to them | `src/game/district.js`, `src/game/town/camera.js`, the town and district routes (`tests/fixtures/engine-api.json` gains the methods) | Engine API fixture; the boundary test; the other milestones' own tests unchanged |
| 0.3 | Puttington in the contract; bank and cast points on the founding waters | `src/lib/story-places.js` (`PUTTINGTON_SPOTS` and `placeSpots`: kept apart from `DISTRICT_SPOTS`, whose keys are the walkable districts), the Atoll and Canton district files' features, `src/game/town-layout.js` (the pond's bank and cast points, the rank's point) | `tests/story-places.test.js` (every id real) |
| 0.4 | Three fact kinds, the claim sources, the sounds and buzzes not already defined by milestone 3 or 6 | `src/lib/facts.js` (end), `src/economy/sources.js` (end), `src/lib/sound.js`, `src/lib/haptics.js` | `tests/economy-balance.test.js` gains "a day of every pastime"; the facts test |
| 0.5 | **The six record fields, published dark** (R4): `fishing`, `gnomes`, `views`, `favours`, `rides`, `show` with their sanitize and merge rules and caps (1.10), written by nothing yet | `src/lib/ministry-record.js` | One test per field: cleaning, the join never counts twice, the caps |
| 0.6 | **Shared services**: `holdsNow` and `canHold`; `tierClaims`, with Deliveries moved onto it | New `src/lib/conditions.js`, `src/economy/tiers.js`; `src/rpg/pastimes/deliveries.js` | `tests/conditions.test.js`; `tests/deliveries.test.js` unchanged and passing |

Shared tools used: `setActivities`'s pattern, `src/game/scene-kit.js`, `fitModel`, the existing errands on the map.

### Step 1: `pickPlaces` (1 day)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 1.1 | `pickPlaces`, `placesOpenTo` | New `src/lib/places.js` | `tests/places.test.js` (section 8.4) |
| 1.2 | `pickPeople` (1.10) | `src/lib/places.js` | The same seed, the same people; stable as the town grows; roles, temperaments and ties honoured |

Uses: `spotsFor`, `reachOf`, the seeded hash in `src/game/rng.js`.

### Step 2: the gnome census (2 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 2.1 | The cast, the day's deal, counting, the register, pay | `src/rpg/pastimes/gnomes.js`; `gnomes` in `src/lib/ministry-record.js` with its sanitize and join | `tests/gnomes.test.js`: the same day for everyone; never the same place two days running; Gnome Monday's sixth; counting once a day; joins never count twice; claims |
| 2.2 | Form G-1, the clicker, the index card, the drawer | `src/rpg/ui/Gnomes.jsx`; `mount.js` block (the `town.overlay` and `district.overlay` slots, `setPlaced("rpg-gnomes")`, the Census Book's gnome tab) | Render tests at 390 and 1280; the boundary test |
| 2.3 | The Ranger's lines, the first gnome on the Records Office steps, the slip line | Strings `gnome*`; offers through `setOfferSource` | Voice rules (`src/dialogue/voice.js` tests) |

Uses: H1, H2, `pickPlaces`, `contextOn` (`event:extra_gnomes`), `InkStamp`, the Census Book.

### Step 3: fishing (3 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 3.1 | Waters from the contract, the founding and Hazard's tables, generated sixes, today's biting, a bite's deal, the strike window, pity, junk, pay | `src/rpg/pastimes/fishing.js`; `fishing` in the ministry record | `tests/fishing.test.js`: golden tables for fixed days (as `tests/golden-holes.test.js` pins holes: a deliberate content change says so); every fish reachable under some conditions; the window widens with Angling; pity after three; claims; joins |
| 3.2 | The tackle box, Hazard's notes, the measuring board, the strike area | `src/rpg/ui/Fishing.jsx`; the float through H1 (`dip`), the bank through H2 (`sitAt`, `frame`) | Render tests; calm mode end frames |
| 3.3 | The Angler's offer and hand-over, the boards on the banks, the coelacanth's line | Strings `fish*`; offers | Voice rules |

Uses: H1, H2, `contextOn`, `weatherOn`, the Angling knack (`trackOf`), the postcard camera (`capture`) for fish photos,
kept in their own `fish` object store beside the views (registered with them in step 4.2; build 4.2 first if fishing
lands before postcards).

### Step 4: postcards (2 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 4.1 | Views from the contract, moments, which view is in the frame, tiers, the pouch, franking, the day's view, pay filed under the day taken | `src/rpg/pastimes/views.js`; `views` (`rack`, `pouch`) in the ministry record | `tests/views.test.js`: tiers from boxes; a borrowed hour never meets a moment; the day's view can be met today; a card franked a week later pays its own day once; the pouch holds twelve; a pouch entry franked on one device leaves the other's pouch; claims; joins |
| 4.2 | The views store, with the pouch's pictures | `src/lib/garden-postcards.js` gains a `views` object store; `src/lib/device-stores.js` and `docs/player-data.md` 13 | The device-stores test |
| 4.3 | The camera key with the pouch's count, the viewfinder, the pouch, the franking at Gill's counter, the rack, Gill's slip, the Post Office's pink dot | `src/rpg/ui/Views.jsx` (reuses `Photo.jsx`'s framing and `Postcards.jsx`'s cards); the `post.letters` slot; `setActivities("rpg", ...)` | Render tests |

Uses: H2 (`frame`, `capture`, `boundsOf`), `src/lib/postcard.js`, `pickPlaces`, the `post.letters` slot.

### Step 5: favours and chains (2 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 5.0 | The quest engine's pastime goal (1.10), unless milestone 4 or 7 has built it first | `src/rpg/quests/engine.js`, `validate.js` | `tests/rpg-quests.test.js`: a goal is done only by a fact after the step opened; an unknown fact kind fails validation |
| 5.1 | The day's favours, templates, checks against facts, at most three, chains along `tiesOf`, pay | `src/rpg/pastimes/favours.js` (on the quest engine's storylets where they fit: a favour is a storylet of kind `favour`); `favours` in the ministry record | `tests/favours.test.js`: same day for everyone; three at most across a join; a chain walks real ties; a moved-away person's note pays |
| 5.2 | The pinned-note mark, the offer, the corkboard tab in the Docket, the tin, the choice | `src/rpg/ui/Favours.jsx`; the `speech.mark` slot; `Docket.jsx` gains a tab | Render tests |
| 5.3 | The written favours and two chains | Strings `fav*` | Voice rules; every favour's check is a fact the game reports |

Uses: `src/rpg/quests/` (storylets, offers), `tiesOf`, Regard (milestone 3, for the choice's cooling: waits for 3.7 on
`main`, or ships without the choice favours until then), and milestone 3's notice board for choice favours.

### Step 6: passenger rides (2 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 6.1 | The day's fares, smooth and scenic, leaving early, settling old rides, pay | `src/rpg/pastimes/rides.js` (imports `jostleNext` and `levelOf` from `deliveries.js`); `rides` in the ministry record | `tests/rides.test.js`: fares follow ties; a helped drive is never scenic; leaving early pays; claims; joins |
| 6.2 | The meter, the flag, the log book, the reply keys | `src/rpg/ui/Rides.jsx`; `world.overlay` and `world.card` (as Deliveries); the rank through H1 | Render tests |
| 6.3 | The passengers' lines | Strings `ride*`; offers with the `ride` tag | Voice rules |

Uses: the map's `errands`, H3 (milestone 3's seat; until then the meter card's portrait), the Driving knack, the
hatchback's trait.

### Step 7: the car show (2 days)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 7.1 | The show's dates, the judges, taste by temperament, marks, rosettes, pay | `src/rpg/pastimes/show.js`; `show` in the ministry record; paint tags (`loud`, `bright`, `quiet`, family) in the economy's paint data | `tests/show.test.js`: last weekends that avoid the 1st and the ballot; three temperaments; a cool judge's mark equals a warm one's; the convertible; upgrades pay the difference |
| 7.2 | The programme, the entry card, Wax it, the scorecards, the rosette | `src/rpg/ui/Show.jsx`; the Garage's dot; the Green dressed through H1 on the weekend | Render tests |
| 7.3 | The rosette keepsake and the month's prize decal (`source: "show"`, never sold) | Catalogue entries (kind `keepsake`, `decal`) | The Catalogue's id test |

Uses: `temperamentOf`, Regard for the remark's variant, `useChosenCar`, the paint counter (economy stage 2), the decals
and trims of step 7a, `playCrowd`.

### Step 7a: decals and trims (2 days; first, on its own, on `main` by 2026-11-22)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 7a.1 | The vetted sets, each with tone and family; the paint list gains tone and family | New `src/economy/finish.js` (append-only ids); `src/economy/catalogue.js` entries; the paint data | `tests/finish.test.js`: ids unique and append-only (a fixture), every design drawable on every car, tags from the allowed lists |
| 7a.2 | Decal and trim anchors measured on all seven cars; drawing on the map's car and in the Garage | `src/lib/garage.js` (`decalAnchors`, `trimAnchors`), `src/game/overworld/car.js`, the Garage's preview, through `scene-kit.js`'s `decal` | `tests/engines.test.js` with a decal and a trim fitted (fixtures recorded on purpose, said in the commit); dispose frees the textures |
| 7a.3 | The Decals and Trims shelves in the Garage's Finish tab; the permanent shelf's Pinstripe and Whitewalls; the shop engine dealing the rest | `src/routes/garage.jsx`, `src/economy/` (the shelf; the gate `FINISH_OPENS = "2026-11-23"` in `config.js`) | The economy's shop tests; nothing shown before 2026-11-23; `npm run qa:engines` at the three sizes |

This step touches golf's shared files (the Garage, the car, the economy), not the layer's: it is reviewed with the
economy's owner, and it changes nothing for anyone until 2026-11-23.

### Step 8: Hazard's Waters (1 day, when the world session's data lands)

| # | Do | Touches | Tests |
| --- | --- | --- | --- |
| 8.1 | Read the waters' stops into `placesOpenTo`; fishing on the map (`errands.frame`, H1 on the map); the plaque's line | `src/rpg/pastimes/fishing.js`, `Fishing.jsx`, `places.js` | Fishing's golden tables gain the Mere and the Duckway |

### Step 9: together (1 day)

The first month played through as a tester would (1.5), every pastime at 390x844, 320x568 and 1280x800, calm mode and
high contrast; an independent review of the whole milestone; the full `npm test`.
