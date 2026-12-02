# Milestone 8: Volume Two, the Great Duck Race and the Long Table

The design for Ministry Permits' second volume, from the preproduction (`docs/volumes/volume-two.md`) and the lines
the owner has read through (`docs/volumes/volume-two-lines.md`, rulings of 2026-11-23 in its section 12). Written
2026-11-23 on `volume-two-design`, on top of `volume-two-lines` (PR #289), from `main` at `9370582`. It follows the way Volume One was built
(`docs/design/m4-volume-one.md`), the compendium's volume form and gate (`docs/design/m7-compendium.md` 5), and
AGENTS.md.

**The canvas** is "Ministry Permits: Volume Two" (link in section 11): the drives, the marshal's drive, the hearing's
photograph, the Long Table and the duckling, the keepsakes at home, and race day in town, each on a phone (390x844)
and a computer (1280x800).

**The deadline.** Volume Two opens for players on **13 March 2027**, by date, with no deploy (the volume form: a
`blossom` volume opens on the second Saturday of March). The Base44 downgrade is **5 December 2026**, after which
GitHub sync is gone. So everything below, including the owner's read-through of the built volume and its recorded
`readThrough`, lands on `main` before 5 December. Until `readThrough` is recorded the volume never opens
(compendium gate A9), so each PR can merge to `main` dark.

## Contents

0. What the volume adds, and what it reuses
1. The volume record
2. The chapters as quest data
3. Story drives: rides and deliveries that belong to a chapter
4. The marshal's drive
5. Race day: the tentpole's live day, and the yearly race
6. Rewards: coins, keepsakes, the sash, the decal, the stamp
7. The duckling: a story companion
8. Choices that warm
9. The lens: the course, the Big Loop, afterwards
10. Engine additions, in one list
11. Screens and the canvas
12. Models
13. The build, one PR at a time
14. Checks (14b: the hardening, PR 7a)
15. For the owner: questions this design raised

## 0. What the volume adds, and what it reuses

| Piece | New or reused | Where |
| --- | --- | --- |
| Eight chapters as quest data | New data in the existing quest engine | `src/rpg/quests/volume-two.js` (new) |
| The volume record | New data in the existing volume form | `src/rpg/compendium/volumes/volume-two.js` (new) |
| A chapter's drive: passengers or cargo, from one place to another | **New pastime**, built from the rides' passengers and the deliveries' level meter | `src/rpg/pastimes/story-drives.js` (new, PURE), `src/rpg/ui/StoryDrive.jsx` (new) |
| The marshal's drive along the Duckway | **New pastime**, the country rally's first appearance (rpg-design 13) | the same two files |
| The tentpole's live day and "I was there" | **New engine piece** (milestone 7 left it for this milestone, B15) | `src/rpg/compendium/live.js` (new, PURE) |
| The yearly race | A `standing` quest, re-offered each live day | `src/rpg/quests/volume-two.js` |
| Nine keepsakes, a worn sash, a car decal, a stamp | Rows in existing catalogues | `src/economy/ministry-items.js`, `src/game/wear.js`, `src/lib/decal-art.js`, `src/rpg/moments.js` |
| The duckling | A pool entry with a new way to open it (a story mark) | `src/rpg/companions/pool.js`, `docs/companions.md` |
| Choices that warm | A field on a choice | `src/rpg/quests/engine.js`, `src/rpg/tracks.js` |
| The course, the Big Loop's ribbon and mallard | Lens drawing on the map and in Puttington | `src/rpg/lens/volume-two.js` (new) |
| Strings | About 290 keys, appended | `src/lib/strings.js` |

Nothing here touches the golf: no hole, no stroke, no par, no generator. Every chapter is playable without putting.

## 1. The volume record

`src/rpg/compendium/volumes/volume-two.js`, in the volume form (`src/rpg/compendium/form.js`):

```js
export default Object.freeze({
  id: "volume-two",
  number: 2,
  title: "cmpV2Title",          // "The Great Duck Race"
  question: "cmpV2Question",    // "Who won the Great Duck Race of 1990?"
  answer: "cmpV2Answer",        // "A mallard. Not entered."
  feeling: "cmpV2Feeling",      // "Laughing at ourselves, together."
  kind: "blossom",
  opens: { on: "2027-03-13" },
  opensWhen: { volume: "volume-one" },
  cast: [ { key: "keeper:records", role: "clerk" }, { key: "walker:angler", role: "witness" } ],
  chapters: [
    { quest: "v2-opening", province: "", required: true, beat: "first" },
    { quest: "v2-canton", province: "windmill-canton", required: true, beat: "middle" },
    { quest: "v2-atoll", province: "pink-beak-atoll", required: true, beat: "middle" },
    { quest: "v2-fondant", province: "fondant-hills", required: true, beat: "middle" },
    { quest: "v2-dairy", province: "lunar-dairy", required: true, beat: "middle" },
    { quest: "v2-course", province: "", required: true, beat: "middle" },
    { quest: "v2-race", province: "", required: true, beat: "middle" },
  ],
  clues: [],            // not a search: nothing to find (form allows none)
  traceSlots: [],
  finale: { quest: "v2-table", opensWhen: { chapters: "all" } },
  tentpole: { quest: "v2-race", live: { rule: "summer:second-saturday", stamp: "stamp-v2-there", keepsake: "keepsake-v2-race-ribbons" } },
  afterwards: { title: "chdYouEnumerator", view: ["rpg-v2-course", "rpg-v2-bigloop"], letters: [], storylets: [], relations: ["rel:pink-beak-atoll|windmill-canton"] },
  rewards: { coins: [...the eight claim ids, section 6], keepsakes: [...section 6], stamps: ["stamp-v2-resumed", "stamp-v2-there"], merit: 0 },
  bureaucrat: { scheme: "cmpV2Scheme", where: "records", fails: "cmpV2Fails" },
  landmark: "duck",
  readThrough: null,    // recorded by the last PR, once the owner has read the built volume through (section 13)
});
```

The title stays "the Enumerator": Volume Two promotes nobody. The four `cmpV2` lines and the two bureaucrat lines are
new writing for the read-through (section 15, question 1):

| Key | Line |
| --- | --- |
| `cmpV2Title` | The Great Duck Race |
| `cmpV2Question` | Who won the Great Duck Race of 1990? |
| `cmpV2Answer` | A mallard. Not entered. |
| `cmpV2Feeling` | Laughing at ourselves, together. |
| `cmpV2Scheme` | No race may be held while an appeal is pending. |
| `cmpV2Fails` | The appeal was heard. Both sides attended. |

**Opening.** The opening chapter is `start: "given"` with a new requirement, `requires: { volume: "volume-two" }`:
the compendium engine already works out whether a volume is open for a player (`open` in
`src/rpg/compendium/engine.js`: dated, read through, and Volume One finished); the quest context gets a reader for it,
`volumeOpen(id)` (section 10). So a player who files the Census in 2028 gets the opening the next morning, and nobody
gets it before 13 March 2027.

## 2. The chapters as quest data

`src/rpg/quests/volume-two.js` exports `VOLUME_TWO = { chapters, finale, yearly }` in the same shape as `VOLUME_ONE`
(`src/rpg/quests/data.js`), and `QUESTS` gains them by spread. Helpers as Volume One's (`say`, `canton()`, `atoll()`,
`hills()`, `dairy()`, `RECORDS`). Step ids are stored once released: append only.

The places: `RECORDS` (the Records Office), `{ district: "puttington", spot: "duck" }` (the duck pond, the Big Loop's
landmark), and each district's own spots (`src/lib/story-places.js`): the Canton's `millstream` (the lock),
`windmill-west`, `windmill-east`; the Atoll's `tribunal`, `kiosk`, `lagoon`; the Hills' `bandstand`, `tearoom`; the
Dairy's `pasture`. Where a spot is missing in a district's list, the build adds it there (append), not here.

Every chapter has `kind: "chapter"`, a `page` (its opening narrator lines) and `finish: { mark, page }`. The Docket
line for every step is the `vo2D` key beside it in the lines doc.

### 2.1 v2-opening: A File Is Found

`start: "given"`, `requires: { volume: "volume-two" }`, page `vo2O1` to `vo2O4`, finish mark `volume-two:opened`,
page `vo2O27`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `file` | scene | `RECORDS` | Clerk `vo2O5` to `vo2O10`, narrator `vo2O11` |
| `angler` | talk | `walker:angler` | says `vo2O12`, `vo2O13`, `vo2O14` (a `say` of three, as the Angler's bubble plays them in turn) |
| `fold` | scene + choices | `RECORDS` | narrator `vo2O15`, Fold `vo2O16` to `vo2O18`; choices `vo2O19` to `vo2O21`, replies `vo2O22` to `vo2O24` (`replyBy` Fold); after: Fold `vo2O25`, Clerk `vo2O26` |

### 2.2 v2-canton: Windmill Canton

`start: "given"`, `requires: { done: ["v2-opening"] }`, page `vo2W1`, `vo2W2`, finish mark `volume-two:canton`,
page `vo2W23`, `vo2W24`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `lock` | scene | Canton `millstream` | Lock Keeper `vo2W3` to `vo2W6` |
| `sides` | `all` (both, any order) | `west-miller`, `east-miller` | West `vo2W7`, `vo2W8`; East `vo2W9`, `vo2W10` |
| `persuade` | scene + choices | Canton `windmill-west` | West `vo2W11`; choices `vo2W12` to `vo2W14` with `warms` (section 8), replies `vo2W15` to `vo2W17`; after `vo2W18` |
| `ride` | **drive** `v2-delegation` | from the Canton to the Atoll | section 3; lines `vo2W19` to `vo2W22` |

### 2.3 v2-atoll: Pink-Beak Atoll

`requires: { done: ["v2-canton"] }`, page `vo2A1`, `vo2A2`, finish mark `volume-two:atoll`, page `vo2A31`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `architect` | talk | `sandcastle-architect` | `vo2A3`, `vo2A4` |
| `hearing` | scene | Atoll `tribunal` | `vo2A5` to `vo2A16`; the photograph card at `vo2A10` (section 11, the Photograph) |
| `course` | scene + choices | Atoll `tribunal` | `vo2A17` to `vo2A19`; choices `vo2A20` to `vo2A22`, replies `vo2A23` to `vo2A25` (`replyBy` the Clerk of the Tribunal); after `vo2A26` |
| `pineapple` | talk | `kiosk-keeper` | `vo2A27`, then the East Miller `vo2A28` on the same bubble (the East Miller stands at the kiosk while this step is open: section 9) |
| `read` | scene | `RECORDS` | Clerk `vo2A29`, `vo2A30` |

### 2.4 v2-fondant and v2-dairy: either order

Both `requires: { done: ["v2-atoll"] }`, given together. The Docket holds both plus room for one errand
(`MAX_OPEN` is 3).

**v2-fondant**, page `vo2F1`, `vo2F2`, finish mark `volume-two:fondant`, page `vo2F18`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `crier` | talk | `village-crier` | `vo2F3` |
| `judge` | scene | Hills `bandstand` | Head Judge `vo2F4`, `vo2F5`, Bandmaster `vo2F6`, Head Judge `vo2F7` |
| `bunting` | scene + choices | Hills `tearoom` | `vo2F8`; choices `vo2F9` to `vo2F11`, replies `vo2F12` to `vo2F14` |
| `cake` | **drive** `v2-cake` (cargo, carried level) | Hills `bandstand` to the Atoll's `lagoon` | `vo2F15` at the start; at the end the Sandcastle Architect by outcome: `level` `vo2F16`, `tilted` `vo2F17` |

**v2-dairy**, page `vo2L1`, `vo2L2`, finish mark `volume-two:dairy`, page `vo2L15`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `guide` | talk | `moonwalk-guide` | `vo2L3` |
| `signal` | scene + choices | Dairy `pasture` | Herd Singer `vo2L4` to `vo2L6`; choices `vo2L7` to `vo2L9`, replies `vo2L10` to `vo2L12` |
| `bell` | talk | `moon-farmer` | `vo2L13` |
| `carry` | **drive** `v2-bell` (cargo, plain) | the Dairy to the Canton's `millstream` | Lock Keeper `vo2L14` at the end |

### 2.5 v2-course: The Course

`requires: { done: ["v2-fondant", "v2-dairy"] }`, page `vo2C1`, `vo2C2`, finish mark `volume-two:course`, page
`vo2C21`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `plans` | scene | `RECORDS` | Clerk `vo2C3` to `vo2C5` |
| `parts` | `all` of two **drives** | `v2-sluice` (Post Office to the Canton's lock), `v2-buoys` (Post Office to the Atoll's lagoon) | `vo2C6`, `vo2C7` at each end |
| `inspect` | scene + choices | Canton `millstream` | Fold `vo2C8`, `vo2C9`; choices `vo2C10` to `vo2C12`, replies `vo2C13` to `vo2C15` |
| `trade` | talk | `east-miller` | `vo2C16`, `vo2C17` |
| `register` | scene | `RECORDS` | Clerk `vo2C18` to `vo2C20` |

### 2.6 v2-race: Race Day (the tentpole)

`requires: { done: ["v2-course"] }`, page `vo2R1`, `vo2R2`, finish mark `volume-two:raced`, page `vo2R21`.
Playable any day; the live day is section 5.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `start` | scene | Canton `millstream` | Fold `vo2R3`, Lock Keeper `vo2R4`, then by the cow chosen (`by: { choice: "signal", quest: "v2-dairy" }`, section 10): `vo2R5`, `vo2R6`, `vo2R7`, plain `vo2R9`; narrator `vo2R8` |
| `marshal` | **drive** `v2-marshal` | the Duckway, lock to lagoon | section 4; roadside `vo2R10`, `vo2R11`, `vo2R13`, `vo2R14` |
| `finish` | scene | Atoll `lagoon` | `vo2R15` to `vo2R20` |

### 2.7 v2-table: The Long Table (the finale)

`requires: { done: ["v2-race"] }` (the volume's `finale.opensWhen` is all chapters, which is the same thing here),
page `vo2T1` to `vo2T3`, finish mark **`volume-two:resumed`** (the volume's own "finished", R4), page `vo2T41` to
`vo2T43`.

| Step | Kind | At or who | Lines |
| --- | --- | --- | --- |
| `invite` | scene + choices | `RECORDS` | Clerk `vo2T4`, `vo2T5`; choices `vo2T6` (with `gives`, section 8) to `vo2T8`, replies `vo2T9` to `vo2T11` |
| `chili` | **drive** `v2-chili` (cargo, carried level) | the Canton's mills, across the Hills, to the table | West Miller `vo2T12` at the start; `level` `vo2T13`, `tilted` `vo2T14` |
| `guest` | **drive** `v2-angler` (a passenger) | Puttington's duck pond to the table | `vo2T15`, `vo2T16` |
| `fold` | scene | the table | Fold `vo2T17`, narrator `vo2T18`, Fold `vo2T19`, Peregrine `vo2T20` |
| `cookoff` | scene | the table | `vo2T21` to `vo2T29`; `vo2T30` is `optional`, `by: { grown: "pinkpineapple" }` (section 10; the seed is on the Summer seed rack from 1 June 2027) |
| `hatch` | scene + choices | the table's lagoon end | `vo2T31` to `vo2T33`; choices `vo2T34` to `vo2T36` (the duckling's name), replies `vo2T37` to `vo2T39`; after the Clerk `vo2T40` |

`chili` and `guest` are an `all` of two drives, either order. **The table** is a story place on the map, not in a
district: the Duckway's middle bridge (the bend both sides call theirs). Its scenes play on the map's own scene card
(the overlay the rides' arrival already uses), with the long table drawn along the banks (section 9).

### 2.8 v2-yearly: the race, every year

`kind: "standing"`, `start: "talk"`, giver the Lock Keeper, `offer` a new line (section 15, question 1:
`vo2Y1` "Race day! The lock's open and the ducks are waiting. Marshal?"), `requires: { story: ["volume-two:resumed"],
live: "summer:second-saturday" }`. One step, the marshal's drive again, then finish with the year's ribbon
(section 5). It is re-offered each live day; a standing quest's progress is keyed by year (`v2-yearly:2028`), as the
compendium's dated marks are. From 2028 (preproduction: "from the second year").

## 3. Story drives: rides and deliveries that belong to a chapter

*Built in PR 4 (section 3.5).*

A chapter's drive is not one of the day's fares or rounds. It has its own start, end, people or cargo, and lines,
and it never takes a fare or a round from the player's day.

### 3.1 The registry

`src/rpg/pastimes/story-drives.js`, PURE:

```js
export const DRIVES = Object.freeze({
  "v2-delegation": { kind: "passengers", who: [canton("west-miller"), canton("lock-keeper")], from: { district: "windmill-canton" }, to: { district: "pink-beak-atoll" },
                     lines: { start: "vo2W19", along: ["vo2W20", "vo2W21"], arrive: "vo2W22" }, outcomes: ["arrived"] },
  "v2-cake":       { kind: "cargo", cargo: "trophy-cake", level: true, from: { district: "fondant-hills", spot: "bandstand" }, to: { district: "pink-beak-atoll", spot: "lagoon" },
                     lines: { start: "vo2F15" }, outcomes: ["level", "tilted"] },
  "v2-bell":       { kind: "cargo", cargo: "cow-bell", level: false, from: { district: "lunar-dairy" }, to: { district: "windmill-canton", spot: "millstream" }, outcomes: ["arrived"] },
  "v2-sluice":     { kind: "cargo", cargo: "sluice-gate", level: false, from: { building: "post" }, to: { district: "windmill-canton", spot: "millstream" }, outcomes: ["arrived"] },
  "v2-buoys":      { kind: "cargo", cargo: "buoys", level: false, from: { building: "post" }, to: { district: "pink-beak-atoll", spot: "lagoon" }, outcomes: ["arrived"] },
  "v2-chili":      { kind: "cargo", cargo: "chili-pots", level: true, from: { district: "windmill-canton" }, via: { district: "fondant-hills" }, to: { water: "duckway", stop: "middle" },
                     lines: { start: "vo2T12" }, outcomes: ["level", "tilted"] },
  "v2-angler":     { kind: "passengers", who: ["walker:angler"], from: { district: "puttington", spot: "duck" }, to: { water: "duckway", stop: "middle" },
                     lines: { start: "vo2T15", arrive: "vo2T16" }, outcomes: ["arrived"] },
  "v2-marshal":    { kind: "marshal", route: { water: "duckway", from: "lock", to: "lagoon" }, outcomes: ["alongside", "ahead", "behind"] },
});
```

Drive ids are stored (the quest step names one, the fact carries one): append only.

### 3.2 How one plays

1. **Where it starts.** The step's Docket line says where ("Carry the trophy cake to the Atoll's lagoon. Level.").
   At the start place the player finds a slip on the ground, as the deliveries' Post Office counter and the rides'
   taxi stand do: "The trophy cake. Four tiers. To the lagoon." with one button, **Set off**. Tapping it puts the
   cargo or the passengers in the car and opens the map at the start, the car facing the way to go.
2. **On the way.** The map's drive card (section 11) shows what is aboard and where it is going. Passengers speak
   as a ride's passengers do: the start line as the car sets off, each `along` line once, spread by distance, never
   over another bubble. Cargo carried `level` shows the deliveries' level meter (`levelOf` in
   `src/rpg/pastimes/deliveries.js`, the same jostle from the same car motion, the Tyres' grass number, the Driving
   knack's smoothness): its three levels are "level", "jostled", "rattled", and the worst so far decides how it
   travelled. A plain cargo has no meter.
3. **The end.** Arriving at the place (the same arrival radius as a delivery's stop) ends it: the arrival line plays,
   the fact is reported, and the chapter's step moves on. A `level` cargo arrives `level` if its worst was level,
   `tilted` otherwise. Nothing is ever failed or lost.
4. **Leaving.** Leaving the map, or the day turning, keeps the drive as it was (`out` in the record, section 3.3), so
   the player picks it up where they left the car. Abandoning is a button on the drive card ("Set it down for now"),
   which puts the cargo or passengers back at the start with no penalty.
5. **Only one at a time.** While a story drive is aboard, the day's delivery round and fares cannot be taken (their
   counters say "Your car is full: you are carrying the trophy cake." in the counter's voice), and the other way
   round. The two never mix in one car.

**Reduced motion.** The level meter is drawn still and reads its level as a word ("Level", "Jostled", "Rattled");
the car's motion is the same.

**Pay.** A story drive pays nothing itself and counts for no day claim; the chapter's coins are its pay
(section 6). It is not a fare: the rides' log book does not list it, the rides' Friendship feed does not count it, and
the delivery round's "First class" is not affected.

### 3.3 The record

A new field in the Ministry record (`src/lib/ministry-record.js`), `drives`: `{ out: { id, quest, step, at, worst,
said } | null }`. `worst` is the level meter's worst so far, `said` the `along` lines already spoken (a bitmask),
`at` the day it set off. Read with defaults, so an older save reads `out: null`. The save format's version moves
by one (no live users of the RPG need migrating: the layer opened 23 November with nobody holding a drive).

### 3.4 What it reports

`pastime.finished` with `{ pastime: "drive:<id>", outcome, chapter: "<quest id>" }`. A quest step `{ id, drive:
"<id>" }` waits for that fact with that chapter (section 10), and keeps the outcome as its choice (`c[<step id>]`), so
a later line can `by` it, as Volume One's custom steps keep `c.custom`.

### 3.5 Built in PR 4 (2026-11-23)

**Built in PR 4** (`volume-two-drives`): `src/rpg/pastimes/story-drives.js` (pure), `src/rpg/ui/StoryDrive.jsx`, the
record field, one thing in the car, `tests/story-drives.test.js`. No chapter offers a drive yet: a slip opens only from
`openStartSlip({ id, quest, step })` (PR 5's chapter steps; in development, `window.ministryDrives`). Where it differs
from the above, and why:

- **The registry carries more than 3.1 shows**: `by` (who says each line, for the voices and the bubbles), `arrive`
  keyed by outcome for cargo (the lines doc has an arrival line for the cake, the bell, the sluice gate, the buoys and
  the chili, which 3.1 left out), `notes` (the delegation card's two notes), and the marshal's `from`/`to` for its
  slip. Ids, kinds, places and outcomes are 3.1's. `CARGO_MODELS` names each cargo's model for the computer's tall
  tag (the sluice gate is the owner's canal lock, `own-canal-lock`).
- **The record** (3.3) keeps one more key for the marshal only, `pack: { s, k, t }` (the metres the ducks have
  floated, the checkpoints passed, the tally), so a race picked up after leaving the map goes on where it was. The
  save's format is `SAVE_FORMAT` 10 (`src/lib/save.js`; the Ministry record's own `MINISTRY_FORMAT` stays 1, as for
  every record field since the release). Two copies join to the later day's drive, then the one further along; a
  copy with nothing aboard never drops the other's drive: one finished elsewhere is dropped by the layer once its
  chapter's step has moved on (`liveDrive` in `src/lib/ministry-record.js`), and one set down elsewhere comes back
  with nothing lost. A drive id this copy does not know (a later volume's) is kept but never fills the car: the Post
  Office and the taxi rank ask `outOf` in `story-drives.js`, which reads only live drives it knows.
- **The words.** The level meter's words are the deliveries' own (`delivLevel_0` to `_2`: "Level", "A little
  jostled", "Rattled"), not new keys. The build adds the lines doc's drive lines and its section 13 words, and (the
  review of 2026-11-23) the cargo's names (`drvCargo_<cargo>`: "The trophy cake", "The cows' bell", "The new sluice
  gate", "Buoys for the finish", "Two pots of chili"), which head the slip and the card with where to under them,
  the marshal's "Leave the race for now" (`drvLeaveRace`) and the badge's "Marshal" (`drvMarshalName`). A passenger set down early is "Drop them back at the mills" for the delegation and the rides' "Let them out
  here" for the Angler.
- **The card** keeps the rides' "Drive me there" key (gentle, so a level cargo driven for the player arrives level),
  with the set-down key under it; the canvas shows the set-down key alone. On a phone the cargo is its icon on the
  tag (a second live 3D view over the map costs a phone too much, as the rides' meter found); on a computer the tall
  tag shows the cargo's model. Nothing is drawn in the car.
- **Set off** opens the map where the car is parked (the start, when the slip is found there); it does not turn the
  car. The start line is said on the slip, not again on the map.
- **Arriving** at a province's place is the rides' rule (at one of its greens, or its district on the map); at the
  Duckway's `middle` (the chili, the Angler) it is the middle of the river's bridges, within 12 m of where the car
  parks for it.

## 4. The marshal's drive

*Built in PR 4 (section 4.6).*

The race, from the car. The country rally's first appearance (rpg-design 13: "a route across provinces"), kept to
the gentlest form: no ghost, no clock, no losing.

### 4.1 The route

The Duckway from the Canton's lock to the Atoll's lagoon, upstream to downstream: its stops are the lock, each of the
Duckway's bridges in order (`waterStops()` with `water: "duckway"`, `kind: "bridge"`, which the rides' Pirate Captain
already reads), and the lagoon. Each stop is a checkpoint, drawn on the map as a small marshal's flag on its bank, and
on the drive card as a dot on a strip of the river.

### 4.2 The ducks

The pack of rubber ducks floats down the Duckway at a steady pace (TUNING: about two-thirds of the hatchback's
cruising speed on a road, so a player keeps up easily and has to slow down now and then), drawn on the water as a
cheerful yellow crowd of `rubber-duck-e41831` at map scale (one model, instanced, 24 of them). The pack is on the
drive card's strip too.

The pack never outruns the car by much: when the car is more than a checkpoint behind, the pack slows in an eddy and
waits (the narrator says nothing; the ducks bob), so a player who stops for a look round is never left behind for
good. When the car is ahead, the pack keeps its pace.

### 4.3 The roadside

At each checkpoint, someone stands at the bank: the East Miller at the first bridge, the Village Crier at the bend,
the Herd Singer at the bridge after, the Kiosk Keeper at the lagoon. Their line (`vo2R10`, `vo2R11`, `vo2R13`,
`vo2R14`) plays as a roadside bubble when the car passes, once. Where the Duckway has more bridges than speakers,
the extra bridges have townsfolk waving and no line; where it has fewer, the lines are given to the bridges in order
and the last line is always the lagoon's.

### 4.4 The finish

The drive ends when both the car and the pack have reached the lagoon. The outcome is how the car kept them company:
`alongside` if it was within a checkpoint of the pack at most checkpoints, `ahead` if it was mostly in front, `behind`
if mostly behind. **No line reads it in Volume Two**: it is kept for the yearly race (a line in a later year, "You
kept them company all the way") and for the rally when it comes. Then the chapter's `finish` scene plays at the
lagoon.

### 4.5 The sash

The marshal wears the sash (section 6) from the moment Inspector Fold hands it over at the start (`vo2R3`), shown on
the citizen on the drive card's portrait. It is the player's to keep only once the chapter is done.

### 4.6 Built in PR 4 (2026-11-23)

**Built in PR 4**: the course (`courseOf`: the Duckway's line from the lock, each bridge in order by where it stands
along the river, the lagoon), the pack (`packStep`), the roadside (`roadsideDue`) and the outcome (`marshalOutcome`)
in `src/rpg/pastimes/story-drives.js`; the ducks and the flags drawn by the map (`src/game/overworld/pack.js`: 24
copies of `rubber-duck-e41831`, instanced, a yellow stand-in until it arrives; a `checkered-flag-81784a` on the bank at
each checkpoint), handed to the layer as `errands.waterLine(id)` and `errands.pack(spec)` (the map engine's
`waterLine` and `setPack`, recorded in `tests/fixtures/engine-api.json`; nothing else in the engine's scene changes).
Where it differs, and why:

- **Where the car is on the course** is the point of the river nearest the car (the car drives the lanes, never the
  water), in checkpoints: 1.5 is half-way between the first and second bridges.
- **The outcome.** The pack waits when the car is more than one checkpoint behind (`MARSHAL.eddy`), so a car is never
  more than a checkpoint behind when the ducks reach one: "within a checkpoint" is read as **within half of one**
  (`MARSHAL.alongside`). The ducks sample where the car is as they pass each bridge and the lagoon (not the lock,
  where everyone starts): alongside at half or more of them, else ahead if more often in front than behind, else
  behind.
- **The roadside** line is said once, as the car comes within 20 m (`MARSHAL.passing`) of its checkpoint along the
  river, in the bubble; the computer's list keeps it under the stop.
- **The strip's words**: the course is headed "The Duckway" with "Keep them company" (the course's own name is the
  player's choice in PR 5). On a phone the marshal's badge is the canvas's: the citizen's portrait in the sash,
  "Marshal", "Keep them company", on manila, with nothing on it to press; "Leave the race for now" under it sets the
  drive down (nothing lost: it starts again from the lock). The lock and the lagoon are named as the fishing waters name them ("The Millstream", "The
  Lagoon") and the bridges by who stands there. On a phone the strip sits between the map's left keys and its camera
  keys, under the top bar, and the bank's bubble above the badge, clear of the road ahead.

## 5. Race day: the tentpole's live day, and the yearly race

### 5.1 The live day

`src/rpg/compendium/live.js`, PURE: `liveDay(rule, year)` gives a day key for a rule; one rule now,
`"summer:second-saturday"` (the second Saturday of the first summer month, `SEASON_MONTHS` in `src/lib/clock.js`:
**12 June 2027**, 10 June 2028, 9 June 2029). The form's check A10 gains: a tentpole's `live.rule` is one `liveDay`
knows.

**Being there.** A player for whom Volume Two is open, with the layer on, who visits Puttington, a district or the
map on the live day, is there: the layer marks `there:volume-two:<year>` once, and the "I was there" stamp lands
(`stamp-v2-there`, section 6) the next time they open the passport. Being there is never progress: it opens no step,
pays no coins, and missing it costs nothing. The race chapter is played whenever the player reaches it; on the live
day it plays exactly the same.

**What the town does that day**, for everyone the volume is open for, through the lens:

- **Puttington**: bunting on the Big Loop's lamp posts (`bunting-run-2ac207`, the course's colours by the player's
  own bunting choice, or white for a player who has not chosen yet); Peregrine's line from his rocket (`vo2Z8`); the
  Angler's race-day line (`vo2Z2`) once Volume Two is done.
- **The map**: the course drawn on the Duckway for everyone, whether or not they have built it in their copy
  (bunting, buoys, the marshal's flags), and townsfolk along its banks.
- **The Gazette**: the race-day note (`vo2Z6`) on the day, and the result (`vo2Z7`) the day after.

### 5.2 The yearly race

From the second live day (10 June 2028), a player who has finished the volume can marshal again: the Lock Keeper
offers `v2-yearly` (section 2.8), which is one marshal's drive and the finish scene's last two lines (`vo2R17`, then a
new yearly line from the West Miller, section 15, question 1). Its reward is **that year's ribbon** on the race
ribbons rack (section 6). It pays a small sum (TUNING: 150 coins, the economy's "a yearly event" row). Missed, it
comes back next year.

### 5.3 The anniversary

28 June: the Gazette's "on this day" note (`vo2Z5`) for players who have finished the volume. Marked, not raced, as
preproduction 1b says.

### 5.4 Built in PR 6 (2026-11-23)

**Built in PR 6** (`volume-two-raceday`): `src/rpg/lens/race-day.js` (pure), `src/rpg/ui/RaceDay.jsx`, the yearly race
in `src/rpg/quests/volume-two.js`, the stamp's years (`src/rpg/moments.js`), the ribbons rack (`src/rpg/keepsakes.js`,
`HOME.ribbons` in `src/game/home-layout.js`, drawn by `src/game/home.js`), the Gazette's source (`rpg-v2-race` in
`src/rpg/mount.js`), the race-day lines appended to `src/lib/strings.js`, and `tests/live-day.test.js`. Everything here
asks the compendium engine whether the volume is open for the player (`volumeOpenFor` in `src/rpg/quests/runtime.js`),
so with `readThrough: null` none of it reaches anyone. Where it differs from the above, and why:

- **The yearly race's id.** The engine keeps one progress entry per quest id and never begins a quest twice, so the
  standing quest is one entry in the data (`v2-yearly`, with `from: 2028`) played under each year's id
  (`v2-yearly:2028`): `offeredOn(day)` offers that year's copy (`standingFor`) from its first year, `questById` and the
  drives (`stepDrives`, `drivesDue`) resolve a year's id. Its pay is `QUEST_REWARDS["v2-yearly"]` (150), claimed per
  year as `yearly:v2-yearly:<year>`, a claim source of its own (`STANDING_REWARDS` in `src/economy/sources.js` lists
  2028 to 2077, so a made-up year pays nothing; every id in QUEST_REWARDS stays a quest the layer has, as
  `tests/rpg-volume-one.test.js` holds). Its steps are the marshal's drive and the finish at the Atoll's
  lagoon (the Tribunal's `vo2R17`, then the West Miller's `vo2Y2`), as 5.2 has it; the Docket's lines are the race
  chapter's (`vo2D28`, `vo2D29`) and its title the race's ("Race Day"). The start slip opens as the Lock Keeper's offer
  begins it (`slipForEvents` now answers a quest begun on a drive, too).
- **Being there** is filed by a piece in `town.overlay`, `district.overlay` and `world.overlay` (`RaceDayThere`): any of
  the three screens on race day, once a year, never progress (the quest engine is not told).
- **The stamp** stays one stamp, `stamp-v2-there`, dated the first race day, carrying `years`; the visa page writes the
  latest three under "Race Day" (all of them for screen readers). It lands once, as every stamp does.
- **The ribbons rack** counts every year with a `there` mark, and from 2028 every year whose `v2-yearly:<year>` is
  done (owner, 2026-11-23). It hangs on the cottage's front wall under the porch, above the shelf by the door, at
  `HOME.ribbons`: the owner's prize rosette in its `board` form (five to a board, `count` and `colors` in the Canton's
  navy and the Atoll's pink by turns), a second board over the first after five years, the latest ten kept. The model
  imports `three/addons`, so where unpkg cannot be reached its primitive understudy (a framed board with discs and
  tails) stands in.
- **The Big Loop's bunting.** The Big Loop has no lamp posts of its own, and bunting never hangs across open air
  (AGENTS.md), so race day stands a row of the square's own globe lamp (five, 15 degrees apart, on the loop's inner verge
  either side of the duck pond) and strings Polyfork's bunting between them exactly as the square's is strung: tied on
  at 3.05 m, stretched to the posts (`params.hung` on a placed thing, fitModel's own `hung`), in
  `buntingColours(state, { fallback: white })`. Placed things in Puttington can now stand at a point (`params.xz`),
  which is how the row follows the loop's curve.
- **The map on race day.** The course is drawn whole for everyone the volume is open for (`courseStage(state, { day })`:
  the new sluice gate, the bunting in their colours or white, the buoys, and the Sandcastle Architect's finish); the
  lock's sign names a course only once the player has named one. Puttington's walkers stand along the Duckway's banks
  (a pair either side of each bridge, at the lock and at the lagoon), and a checkered flag stands at each bridge (left
  out while a marshal's drive is aboard, whose pack draws its own).
- **The roadside speakers** (left by PR 4 and PR 5) stand at their bridges while the marshal's drive is aboard, any day:
  the East Miller, the Village Crier and the Herd Singer in the bridges' order (a bridge beyond them has a walker), the
  Kiosk Keeper at the lagoon, as `roadsideDue` gives their lines.
- **Peregrine's line** (`vo2Z8`) is his rocket card's line on race day (the card his things at the rocket open).
  **The Angler's** (`vo2Z2`) is his afterwards line on race day every year, the first thing he says that day.
  **Inspector Fold** (`vo2Z9`) stands at the Canton's millstream on the first race day after the day the volume was
  finished, for a player whose inspection choice was the buoy; a tap opens his line on a card.
- **The Gazette.** `vo2Z6` on race day and `vo2Z7` the day after for everyone the volume is open for; `vo2Z5` every 28
  June for a player who finished the volume. They are ordinary layer lines, so on a day another layer source also
  offers one, the paper's day seed picks one of them (the one-line-a-day cap is the paper's rule, unchanged).

## 6. Rewards

### 6.1 Coins

Claims through the economy (`src/economy/sources.js`, one row each, `story_v2_<part>`), with the Grade merit for a
chapter that Volume One's chapters get (section 4b there):

| Part | Coins |
| --- | --- |
| The opening | 300 |
| Windmill Canton | 400 |
| Pink-Beak Atoll | 400 |
| Fondant Hills | 300 |
| Lunar Dairy | 300 |
| Building the course | 400 |
| Race day | 500 |
| The Long Table | 500 |
| **The volume** | **3,100** |

Volume One paid about the same across its prologue, four chapters and finale; preproduction 1d set each in 300 to 500.

### 6.2 Keepsakes

Earned once by a chapter's mark, never sold (`KEEPSAKE_ITEMS`, `src/economy/ministry-items.js`). Each has a place
at the cottage (`src/game/home-layout.js`) that its line in the closing page names:

| Id | From | What | Where it goes |
| --- | --- | --- | --- |
| `keepsake-v2-case-file` | the opening | The case file, a manila folder stamped SUSPENDED, under appeal | **The shelf by the door**: a new small wall shelf beside the door (`shelf`, a new home-layout spot), holding up to four small keepsakes in a row |
| `keepsake-v2-lock-key` | the Canton | The Lock Keeper's spare key, on a cork float | The shelf by the door |
| `keepsake-v2-photo` | the Atoll | The ruling's photograph, framed, signed in pink | On the cottage's front wall, left of the door, above the windowsill's pencil |
| `keepsake-v2-bunting` | Fondant Hills | A string of bunting in the colours chosen | Along the garden fence's front run, either side of the gate |
| `keepsake-v2-bell` | Lunar Dairy | A miniature of the cows' starting bell | The shelf by the door |
| `keepsake-v2-buoy` | the course | A course buoy, slightly sandy | At the pond's edge (preproduction's "pond-edge spot": the pond's east bank, on the stones, never on the water) |
| `keepsake-v2-sash` | race day | The marshal's sash | **Worn** by the citizen (`wear: "sash"`), as the satchel is; both can be worn together. Also a garden piece on its stand (`piece: "sashstand"`, the owner's `ministry-props` `sash`; owner, 2026-12-01) |
| `keepsake-v2-recipe` | the Long Table | The East Miller's recipe card (`vo2T44`) | The shelf by the door, propped; tapping it reads the card |
| `keepsake-v2-race-ribbons` | the live day, each year | A rack of dated ribbons, one per race day the player was there for or marshalled | Inside the front door's porch, on the wall; first ribbon at the first live day |

The shelf holds four: the case file, the lock key, the bell and the recipe card, in the order earned.

### 6.3 The decal

A car decal, **The Marshal**: a hand-made design in `src/lib/decal-art.js` (a checkered flag crossed with a duck's
silhouette, ink and gold), held from the race chapter's claim (`quest:v2-race`, from the volume's opening day: 14b), chosen in the Garage like any decal and never sold
(`source: "ministry"` in the finish catalogue, as other earned finishes). Every car can wear it.

### 6.4 The stamps

In `src/rpg/moments.js`, beside Volume One's:

| Id | Words | Ink | When |
| --- | --- | --- | --- |
| `stamp-v2-resumed` | RACE RESUMED, sub "Enumerator of the Realm" | pink (the file's ribbon) | The finale's finish |
| `stamp-v2-there` | I WAS THERE, sub "Race Day <year>" | navy (the Canton's ribbon) | The first live day the player was there; one stamp, with each year added under it |

## 7. The duckling: a story companion

`COMPANION_POOL` gains one entry at its end, under the Companion Contract (`docs/companions.md`: a home animal, a
story companion "opened by a story instead of a grade, earned and never sold: Volume Two's mallard"):

```js
{ id: "mallard", asset: "duck-base", class: "home", tier: "story", opens: { story: "volume-two:resumed" }, size: 0.5,
  voice: { hello: "compSay_mallard_hello", glad: "compSay_mallard_glad", polite: "compSay_mallard_polite" },
  coats: [{ id: "mallard", word: "compCoat_mallard", params: { plumage: "#8A6A48", wing: "#6E5236" } }],
  lines: ["compLine_mallard_1", "compLine_mallard_2", "compLine_mallard_3"],
  care: { feed: choices("mallard", "feed", ["peas", "oats", "lettuce"]), brush: ..., play: choices("mallard", "play", ["splash", "puddle", "paddle"]) },
  standIn: { body: "#8A6A48", light: "#E7741B" } }
```

- **A new tier, `story`**: never shown in the Register of Kinds' tiers to choose from, never dealt; it arrives by its
  story. The pool's checks gain: a `story` entry has `opens.story`, and no grade.
- **It arrives at the finale**: when `volume-two:resumed` is marked, the duckling is the player's, named as they
  chose (`vo2T34` to `vo2T36`: "Photo Finish", "Pending", "Number Two Hundred and Fourteen"; a companion's name can
  be changed later in its card, as any companion's). It goes to the cottage's garden pond first, and can take the
  seat by the tee and come along like any companion. It counts towards nothing a grade gate checks.
- **Its colouring**: `duck-base`'s plumage and wing at mallard browns, at a duckling's size. The build checks the
  model's knobs (preproduction 1b: "mallard colouring and its clips to check at build time"); a mallard drake's green
  head is not needed, since she is a duckling.
- **Its lines**: hello, glad and polite, three everyday lines, and the care words, in the companions' voice rules.
  Proposed (for the read-through, section 15, question 1): hello "A small, decided quack.", glad "She paddles a
  victory lap of the pond.", polite "She looks at you, then at the water, then at you."; everyday "She has never
  once looked at a camera.", "She lines her peas up before eating them. All of them.", "She waits by the gate on
  Saturdays. Nobody told her why."
- **Never the nesting mallard**: the guest of honour nests by the Big Loop's duck as scenery (section 9), never a
  companion, as the contract says.

## 8. Choices that warm

Owner, 2026-11-23: choices warm and never cool. Two do:

1. **The persuasion** (`v2-canton`, step `persuade`): a choice gains an optional `warms: "<person key>"`. Choosing it
   files, beside the usual `dialogue.chose`, a warm feed on that person: the runtime files `dialogue.chose` with the
   subject `<person>:spoke`, and the Friendship track gains one feed, `feed("dialogue.chose", "days", 2, "key:spoke")`
   ("spoke up for them": 2 points, between a talk's 1 and a gift's 3). `vo2W12` and `vo2W13` warm the West Miller;
   `vo2W14` the East Miller.
2. **The dish** (`v2-table`, step `invite`): a choice gains an optional `gives: { to, item }`. Choosing "Something
   from my garden" (`vo2T6`) files `item.given` `{ item: "dish:garden", to: <east miller> }`: a gift, as the
   Friendship track and Regard already count (3 points). It takes nothing from the garden basket, and it goes in the
   gift log as "A dish from your garden, for the Long Table", so the log tells the truth.

Neither can cool anyone; no Volume Two choice files `town.sided`. The other five choices are flavour, each read later
by a `by: { choice }` line (the starting cow) or drawn (the bunting's colours, the course's name on the course's
registration sign), or by Inspector Fold's line on the next live day (`vo2Z9`, `by` the course chapter's `inspect`
choice).

## 9. The lens: the course, the Big Loop, afterwards

Everything here is drawn in the player's own copy only (the lens, milestone 7), from their quests' progress; the
world stays the same for everyone else.

**The course on the map** (`rpg-v2-course`), growing as the player builds it:

| Once | Drawn |
| --- | --- |
| `v2-canton` done | The old start line at the lock, silted (a sandbar of the lock's own colour) |
| `v2-fondant` done | Bunting on the Duckway's bridges, in the chosen colours |
| `v2-course`'s `parts` done | The new sluice gate at the lock; the buoys at the lagoon (`lifebuoy-on-a-post-57421b` until a racing buoy model exists, section 12) |
| `v2-course` done | The course's name on a sign at the lock ("The Long Paddle", "The Mallard Mile", "Course Number One"); the Sandcastle Architect's finish in the lagoon |
| `v2-table` open, until done | The long table on one bank below the middle bridge: one long table of four `heavy-timber-picnic-table-1ac060` end to end and two lanterns on posts (`lantern-post-f47665`), set back off the road and clear of its signs and the trees (2026-11-25) |
| after | The course stays; the table goes |

**The Big Loop** (`rpg-v2-bigloop`), once the volume is done: a winner's ribbon pinned on the giant rubber duck (a
flat ribbon decal on the landmark, gold and pink), and the guest of honour, nesting in the pond beside it
(`duck-base` at mallard colours, adult size, its sitting clip). Owner, 2026-11-23: both mallards are Puttington's
now; the duckling is the player's at home.

**Where people stand.** While `v2-atoll`'s `pineapple` step is open, the East Miller stands at the Atoll's kiosk
beside the Kiosk Keeper (a story placement, as Volume One placed people for its scenes). During the marshal's drive
the four roadside speakers stand at their bridges on the map.

**Afterwards lines**, through the lens, once `volume-two:resumed` is marked (each a person's topical line, said once
a day at most, never in place of their everyday lines more than one in four):

| Line | Who, where, when |
| --- | --- |
| `vo2Z1` | The Angler, by the duck pond, any day |
| `vo2Z2` | The Angler, on the live day each year |
| `vo2Z3` | The West Miller, in the Canton |
| `vo2Z4` | The Sandcastle Architect, at the Atoll |
| `vo2Z5` | The Gazette, 28 June |
| `vo2Z6`, `vo2Z7` | The Gazette, the live day and the day after (for everyone the volume is open for) |
| `vo2Z8` | Peregrine, at his rocket, on the live day (for everyone the volume is open for) |
| `vo2Z9` | Inspector Fold, at the Canton's lock, on the next live day, if he named a buoy |

**The rivalry stays twinned**: the social web's `rel:pink-beak-atoll|windmill-canton` is the town's shared web and is
not changed by one player's story; the afterwards' `relations` names it so the West Miller's and the Sandcastle
Architect's lines (`vo2Z3`, `vo2Z4`) read as the player's copy of a thaw.

## 10. Engine additions, in one list

Each with its test, in the first build PR (section 13). **Built in PR 3** (2026-11-23, `volume-two-engine`) marks
what that PR built; the `drives` record field moved to PR 4, beside the drives it keeps (below).

| Addition | Where | What | Built |
| --- | --- | --- | --- |
| `requires.volume` | `engine.js`, `runtime.js` | `{ volume: "<id>" }`: that volume is open for the player, from the context's `volumeOpen(id)` (the compendium engine's `open`, through `isVolumeOpen` in `src/rpg/compendium/engine.js`) | Built in PR 3 |
| `requires.live` | `engine.js` | `{ live: "<rule>" }`: today (the context's `day`) is that rule's live day (`isLiveDay`) | Built in PR 3 |
| A drive step | `engine.js` | `{ id, drive: "<drive id>" }`: done on `pastime.finished` with `pastime: "drive:<id>"` and `chapter` this quest; keeps `c[<step id>] = outcome` (an outcome the store keeps, a short id; any other leaves the step waiting) | Built in PR 3 |
| A choice's `warms` and `gives` | `engine.js` (data), `runtime.js` (files the facts: `choiceFacts`, `questChoice`), `tracks.js` (the `:spoke` feed) | Section 8. Filed straight into the Ledger on the device, as a finish is; a reported `dialogue.chose` that would pass for a `:spoke` row is not filed (`src/rpg/runtime.js`) | Built in PR 3 |
| `by: { choice, quest }` | `engine.js` `BY_FORMS.choice` | A line picked by a choice made in **another** quest (the race's start reads the Dairy's cow), read from the context's `progress` (`sceneAt` hands it on). The form today reads only the line's own quest; `quest` is optional, so every existing line reads as before | Built in PR 3 |
| `BY_FORMS.grown` | `engine.js` | `{ grown: "<plant id>" }` on an `optional` line: shown when the player has ever grown that plant (the context's `grown(id)`, `hasGrown` in `runtime.js`: the garden's basket, which counts every plant picked, or a bed's spot picked) | Built in PR 3 |
| `liveDay`, `there` marks | `src/rpg/compendium/live.js`, the layer's day start | Section 5. PR 3 built `liveDay`, `isLiveDay` and the pure `thereToday` (once a year); filing the mark at the day's start is PR 6 | Built in PR 3 (the helpers) |
| A tentpole's live rule checked | `form.js` A10 | Section 5 | Built in PR 3 |
| A `story` companion tier | `pool.js` and its checks (`tierProblems`, `storyMarkOf`; `openKinds` in `care.js` never opens one) | Section 7 | Built in PR 3 (the tier; the mallard is PR 5) |
| `drives` in the record | `src/lib/ministry-record.js` | Section 3.3 | PR 4 |
| `validate.js` | quests | A drive step names a drive id (`driveKnown`, a hook PR 5 points at `DRIVES`); a `warms` names a person in the cast; a `gives` is exactly `{ to, item }`; a `by: { choice, quest }` names a step with choices in that quest (`questOf`); a `grown` line is `optional` and names a plant (`plantKnown`, `PLANTS`); `requires.live` is a rule `liveDay` knows; no quest requires a `there:` mark | Built in PR 3 |

**For PR 5, as built.** The context readers are `volumeOpen(id)`, `grown(id)` and `day` (`contextFor` in
`src/rpg/quests/runtime.js`). The rpg UI's scene card builds its own context for lines (`src/rpg/ui/Scene.jsx`, `{ story }`),
so a `grown` line needs `grown` added there. An `all` of two drives is written as plain conditions,
`{ fact: "pastime.finished", pastime: "drive:<id>", chapter: "<quest id>" }`, which keep no outcome. The gift log
(`withGiftGiven` in `src/lib/ministry-record.js`) keeps a gift id per person per day and no line of text, and its ids
cannot hold `dish:garden`, so "A dish from your garden, for the Long Table" needs a gift log entry kind of its own in PR 5.
`tests/companions.test.js` lists the five tiers an entry may have, so the mallard's entry needs `story` added to that
list beside it (`tierProblems` in `src/rpg/companions/pool.js` is the story tier's own check).

### 10.1 Built in PR 5 (2026-11-23)

**Built in PR 5** (`volume-two-content`): the lines (strings.js, appended), the eight chapters
(`src/rpg/quests/volume-two.js`, in `QUESTS`), the volume record (`src/rpg/compendium/volumes/volume-two.js`, dark:
`readThrough: null`), the rewards, keepsakes, sash, decal and stamps (section 6), the duckling (section 7), the lens
(section 9: `src/rpg/lens/volume-two.js`, `src/rpg/ui/VolumeTwoLens.jsx`) and `tests/volume-two.test.js`. Where it
differs from the sections above, and why:

- **Lines said in turn.** The Angler's three lines (2.1), the Sandcastle Architect's two (2.3) and the East Miller's
  trade (2.5) are a `say` of two to four keys, one a talk, the step done with the last; the millers' sides (2.2) are an
  `all` with `says`, each part's lines said in turn, either miller first. Both are engine additions with their checks
  (`engine.js`, `validate.js`, the walker), so a talk's lines stay in their speaker's own bubble.
- **The pineapple** (2.3) is a scene at the Atoll's kiosk (`{ district, spot: "kiosk" }`), not a talk: the East
  Miller's line is then his own, with his photograph and voice, while he stands there (section 9's placement).
- **The course's parts** (2.5) list their two deliveries on the Docket under `vo2D23` as `vo2D23a`, `vo2D23b` (the
  cargo's own words: a key cannot carry the cargo ids' hyphens). The Long Table's chili and Angler (2.7) are one `all`
  step, `bring`, with `vo2D31` and `vo2D32`. Both are plain `pastime.finished` conditions (10, "For PR 5");
  `stepDrives` and `drivesDue` in `story-drives.js` let a slip set off either part still to do.
- **The slips.** A chapter moved onto a drive (by a scene, a reply or a talk) opens its start slip there and then
  (`slipForEvents`); the Docket's open chapter has **Set off** for a drive still to do; an `all`'s second drive opens
  its slip as the first's arrival card is put away.
- **The hearing's photograph** (11) is a line's `picture` on the scene card (`src/rpg/ui/Photograph.jsx`): face down
  with its pencil and FILED UNDER P, turned with one gold key ("Turn it over"), then the narrator's line under it. On
  the cottage wall the same picture is painted on the framed card's face.
- **Coins** are claims by quest id (`quest:v2-opening` and so on, `QUEST_REWARDS`), as Volume One's, not
  `story_v2_<part>`: the claim engine pays by quest id. The Marshal decal is held from race day's claim
  (`quest:v2-race`, `STORY_PRIZES` in `src/economy/prizes.js`), which is filed when its mark is.
- **The stamps** are the layer's own (`STORY_STAMPS` in `src/rpg/moments.js`), not Catalogue rows; the volume form's
  reward check knows them (`compendiumContext`). Volume Two's chapters before the finale stamp nothing of their own.
- **The gift log** keeps the garden's dish as `dish-garden` (its ids are plain words), worded "a dish from your
  garden, for the Long Table" in the gift words' own pattern (shown capitalised); a gift `from: "story"` is never
  held and takes nothing from the basket.
- **The pink pineapple** is not yet in `PLANTS` on main (the owner's Home & Garden branch adds it): `vo2T30` is kept,
  and validate.js knows the plant through `PLANTS_ON_THE_WAY` until it lands; nobody can have grown it before then.
- **A dark volume is kept off the Records Office shelf** (`shelfOf`), so its day is never named before its
  read-through; the shelf now hands `volumeState` the volumes and every volume's quests (PR 3's note).
- **Narrator lines on a scene card** are read on paper, as pages are: `tests/rpg-quests.test.js` holds them to 180
  characters (four of the lines doc's run between 130 and 180).
- **The course on the map** stands along the Duckway's line (`at: "river"` in `src/game/overworld/waterside.js`): the
  canal lock at its start, the buoys and the sandcastle finish at its end, the bunting on each bridge's parapet, the
  one long table (four 2.4 m tables end to end in a straight line) and two lanterns on one bank below the middle bridge, set back off the road (2026-11-25). The lock's sign is painted by the placed scene
  (`params.sign`); the ribbon is lifted onto the duck's chest (`params.lift`). The table's scenes play on the map's
  card once the car is parked at the middle bridge. The marshal's roadside speakers on the map are not drawn yet.
- **Afterwards** (`vo2Z1`, `vo2Z3`, `vo2Z4`) are `low` offers, one day in four and only the first talk that day.
- **New words**, approved by the lines doc's rule (they name what the design draws): the photograph's back, stamp and
  key, the table's name, the course parts' Docket lines, the case file's SUSPENDED, the stamps' words, the Garage's
  "Earned" tag, the gift's words, and the duckling's care words, kind, greeting, coat and three names.

## 11. Screens and the canvas

The canvas: **"Ministry Permits: Volume Two"**, a private design canvas (14 artboards in
five rows, as below). Phone first in each row, then the computer. Every screen in the paper look (`docs/paper-look.md`), DynaPuff
for headers and names, Atkinson Hyperlegible for what people say, Newsreader italic for the narrator, Courier for
forms and stamps, as Volume One's canvas.

| Row | Artboards | Notes |
| --- | --- | --- |
| 1. Story drives | The cake aboard, carried level (`Main`); the start slip at the bandstand; the delegation aboard, the West Miller speaking; a story drive on a computer | The drive card is a manila tag docked at the bottom of the map on a phone, tied with a ring like a luggage tag: what is aboard, where to, the level meter for cargo carried level, and one way to set it down. On a computer it docks top left as a tall tag with the cargo in 3D, never across the road ahead. The start slip is a consignment note in Courier with one gold key, **Set off** |
| 2. The marshal's drive | Marshalling at the bend; marshalling on a computer | On a phone the course strip runs along the top (the lock, the bridges, the lagoon; the ducks and the car on one gold dot), so the road below stays clear, with the marshal's badge bottom left. On a computer the course is a list down the left edge, each stop with what happened there, the course's name (the player's choice) in its eyebrow |
| 3. The hearing | Face down: "Kindly hold it up"; turned: a third duck; the hearing on a computer | The photograph is the scene's one picture: a square print, pencil on the back ("Finish line, 28 June 1990", FILED UNDER P), the mallard a clear length ahead on the front. The player turns it with one gold key. On a computer the building scenes' desk panel (Track E, direction A): the photograph left, the narrator and the speaker's photograph right |
| 4. The Long Table | The duckling chooses; RACE RESUMED; the duckling on a computer | The duckling turns slowly in 3D above the Clerk of the Tribunal's line; the three names are the usual choice buttons. The stamp lands on the case file, which still wears its grey SUSPENDED mark |
| 5. At home, and race day in town | The shelf by the door; race day in Puttington | At home: the shelf's four keepsakes, the photograph left of the door above the pencil, the bunting either side of the gate in the chosen colours, the buoy on the pond's stones with the duckling in the water, the citizen in the sash. Race day: bunting between the Big Loop's lamp posts, Peregrine's line from the rocket, the Gazette's note, and I WAS THERE in the passport |

Not drawn, since they reuse screens already built: the cook-off (a scene card like any other, with its lines), the
decal in the Garage (the Garage's own decal picker), and the drive's counters ("Your car is full") in the Post Office
and at the taxi stand.

**Desktop.** Desktop-first where it matters (owner, 2026-11-15): the drive card is a wide tag docked left, the
scenes are the building scenes' desk panel with the speaker's photograph beside it (Track E, direction A), and the
naming card is landscape with the duckling large on the left. Phones keep their sheets.

## 12. Models

From Polyfork first; anything missing is a brief for Gemini Antigravity (owner, 2026-11-20), consistent with its
use, never hand-drawn props beside Polyfork models.

Audited against Polyfork's catalogue and the owner's own models on 2026-11-23 (`docs/models/brief-volume-two.md`):
**everything is covered but two**. The canvas's mockups are 2D sketches of screens; in the game every 3D thing is a
model from the list below, and the paper pieces (slips, the photograph's print, stamps) are the UI's paper look, as
in Volume One.

- **New, made by the owner in Gemini Antigravity (delivered 2026-11-23, `models/volume-two/`):** the **canal lock**
  (`own-canal-lock`: the race's start line, the Lock Keeper's lock, and the "new sluice gate" delivered in the course
  chapter; 870 triangles, 3.7 m across) and the **case file** (`own-case-file`, 552 triangles; the game passes
  `ribbonA: "#e98aa6"` and `ribbonB: "#2a3f8f"` for the Atoll's pink and the Canton's navy).
- **Reused:** Polyfork's rubber duck, `duck-base` at mallard colours, layer cake, hand bell, chest key, dive marker
  buoy, sandcastle, checkered flag, kitchen shelf (empty), bunting, picnic tables and lantern posts; the owner's
  `fete-kit` (chili pot, entry card, trophy cup), `prize-rosette` (pinned on the Big Loop duck; the board for the
  ribbons rack), `framed-card` and `ministry-props` (plaque post).
- **Drawn on the citizen:** the marshal's sash, from primitives like the satchel's strap (`src/game/wear.js`), so it
  fits every humanoid.

## 13. The build, one PR at a time

Each PR is cut from the latest `main`, rebased onto `main` before it merges (`src/lib/strings.js` is append-only and
other branches add to it too), and merges dark: nothing a player sees changes until the volume's `readThrough` is
recorded, and even then nothing before 13 March 2027.

| PR | What | Checks |
| --- | --- | --- |
| 1. The lines | `docs/volumes/volume-two-lines.md` (PR #289) | The line checker |
| 2. This design | This doc, the canvas link | Lint, fast suite |
| 3. The engine | Section 10: `requires.volume`, `requires.live`, drive steps, `warms` and `gives`, `by: { choice, quest }`, `BY_FORMS.grown`, `live.js`, the form's A10, the `story` tier; tests for each (built 2026-11-23: `tests/quest-engine-volume-two.test.js`, `tests/live-day.test.js`, `tests/companion-story-tier.test.js`). The `drives` record field goes with PR 4 | Lint, fast suite |
| 4. Story drives and the marshal's drive | `story-drives.js`, `StoryDrive.jsx`, the map's drive card, the start slips, the marshal's route and pack; screenshots at 390x844, 1280x800 and 360x740 | Lint, fast suite, screenshots, an adversarial review of the save field |
| 5. The volume's content | Strings (appended), `volume-two.js` quests, the volume record (dark), keepsakes, sash, decal, stamps, the duckling, the lens (course, Big Loop), afterwards lines, the Gazette lines; the model briefs | Lint, fast suite, `tests/compendium.test.js`, a played-through test of the whole volume from the facts (as Volume One's), screenshots of every scene |
| 6. Race day | The live day's town, the "I was there" mark, the yearly race (built 2026-11-23, section 5.4) | Lint, fast suite, the live day faked by the dev clock |
| 7. The read-through, signed | The owner reads the built volume through on screenshots; fixes; `readThrough: { by: "owner", on: <day> }` | **The full suite** (once for the milestone, owner's rule), an adversarial review of the whole volume, security (no admin path, nothing writable from the client that opens the volume early) |

**Dates.** PR 2 on 23 November; PR 3 by 25 November; PR 4 by 28 November; PR 5 by 1 December; PR 6 by 2 December;
the owner's read-through on 2 and 3 December; PR 7 on 4 December. One day in hand before the downgrade.

## 14. Checks

- `tests/compendium.test.js`: the volume passes the form (A1 to A10), including the new live rule and a read-through
  before its opening day.
- `tests/volume-two.test.js` (new): the whole volume played from facts, in order, on a fresh layer: every step opens
  and closes, every Docket line is a key, every choice's reply is said, both orders of Fondant and the Dairy work, a
  drive picked up after leaving the map finishes, the warm choices warm the right person and cool nobody, the
  finale's mark gives the duckling, the keepsakes, the stamp and the decal, and nothing opens before 13 March 2027 or
  without Volume One filed.
- `tests/story-drives.test.js` (new): each drive's outcomes from given motion, the level meter shared with
  deliveries, one thing in the car at a time, the marshal's pack waiting, the record read with defaults.
- `tests/live-day.test.js` (new): `liveDay` for 2027 to 2030, the `there` mark once per year, never progress.
- The voice checks: every new line through `lineProblems`, by the strings' existing test.
- Screens at 390x844, 1280x800 and 360x740, reduced motion and high contrast, as AGENTS.md asks.

## 14b. Hardening (PR 7a)

An adversarial review of the built volume (2026-11-23), before the read-through, found seven things; each is fixed on
`volume-two-hardening` with its test (`tests/volume-two-hardening.test.js` unless named). The volume stays dark
(`readThrough: null`).

1. **The yearly race's coins ignored the date.** The wallet paid any `yearly:<id>` claim in `STANDING_REWARDS`
   (2028 to 2077) whatever today was, so a forward clock or a crafted save paid 150 a year, up to 7,500. A one-off
   claim with a day of its own now counts only once that day has come by the reading device's clock, as day slots do
   (`claimDueOn` in `src/economy/sources.js`, read by `claimedCoins`): a year from its race day (`liveDay`, with the
   rule in `STANDING_LIVE`, held to the quest's `requires.live`), and never before the volume opens. Forgiveness still
   counts every claim (`ANY_DAY`), as before. The yearly quest also asks `requires.volume`. To read the live day
   without importing the layer, the live rules moved to `src/lib/live-days.js`; `src/rpg/compendium/live.js` hands them
   on unchanged.
2. **A stale unfinished delivery round dropped a story drive at every save merge.** `carFull` blocks a drive only for
   today's round, but `mergeMinistry` dropped the drive for any unfinished round. The join now drops it only for an
   unfinished round dated on or after the drive's own day (`at`), the same rule (`tests/story-drives.test.js`).
3. **A forward device clock could open the volume early, and everything played stayed** (inert until the
   read-through is recorded). Volume Two's chapter coins (`quest:v2-*`) count from the volume's opening day by the
   reading device's clock (`claimDueOn` again), and every chapter, the finale and the yearly race ask
   `requires: { volume: "volume-two" }` beside what else they need. What the volume's marks and claims give is held only
   from that day too (`src/rpg/compendium/opens.js`: `volumeDated`, `rewardDated`, `markDated`): its keepsakes (and so
   the sash and the ribbons rack), its stamps, the duckling (never brought home before, and one already in the
   household not shown before, `companionsOf`), and The Marshal (`storyPrizesIn` reads `claimDueOn`). There is one
   opening day: `VOLUME_OPENS` in `src/lib/live-days.js`, which the volume record's `opens.on` reads, so the layer
   (through the record) and the wallet share one value. A volume forced open on a development server counts as come.
   The finale's rewards tests in `tests/volume-two.test.js` now set the clock to the day they play.
4. **An orphan claim id.** `QUEST_REWARDS["v2-yearly"]` made `quest:v2-yearly` a valid claim the game never files. The
   row stays (append only), and the quest source's `unpaid` list makes the wallet never pay it: the race pays only by
   its years' `yearly:` claims. (Building `STANDING_REWARDS` from the row and skipping it there would still leave
   `quest:v2-yearly` payable through the quest source's `ids`, so the wallet is where it is refused.)
5. **The dev opener reached Base44's builder preview.** `forceVolumeOpen` worked wherever `import.meta.env.DEV` is
   true, which includes the builder's preview (`src/lib/flags.js`). It now also needs `location.hostname` to be
   `localhost` or `127.0.0.1`, and forcing a volume holds the account's sync for the rest of the page's life
   (`src/lib/account-hold.js`): `pushNow` sends nothing, and a sign-in reads the account without writing it back
   (`tests/account.test.js`). The race-day tests stub the page's address to `localhost`.
6. **A full Docket silently hid the yearly race's offer on race day.** The rule stays (at most three open), but a
   talk-started quest may carry a `full` line, said by its giver instead of its offer while the Docket has no room,
   beginning nothing (`offerId.full`); the yearly race's is `vo2Y3` (the lines doc's section 13).
7. **A comment.** `src/economy/finish.js` said The Marshal is held from the race's mark; it is held from the race
   chapter's claim, and the comment (and 6.3 here) now say so.

## 15. The owner's rulings (2026-11-23)

1. ~~New lines to read~~ **Approved**, where they align with the story: they are in the lines doc's section 13.
2. ~~The ribbons rack~~ **From the first live day**, 12 June 2027, for being there; from 2028 marshalling the yearly
   race adds that year's ribbon too (section 6.2).
3. ~~The recipe~~ **A keepsake card** for now. The dish waits for a potluck (section 16).
4. ~~The read-through~~ **On screenshots**, 2 and 3 December: every scene in order, at 390x844, then the computer.

## 16. Later: the potluck

Not in this milestone. What a potluck would need, for when it is wanted:

- **Four occasions a year** (owner, 2026-11-23: quarterly, one tied to the Summer Fete, the others at other times of
  the year). One at the close of each season's fair, so each has the season's own feel: the Spring Faire, the Summer
  Fete (the Long Table), the Autumnal Festival and the Winter Revels (`FAIR_LOOKS`, `src/lib/game-data/province-looks.js`).
  Each falls on **the first Saturday after the 16th of the season's last month** (May, August, November, February):
  between the 17th and the 23rd, so never on the 1st, the ballot week, the shop's day or the car show's last weekend,
  and never on race day. In 2027: 22 May, 21 August, 20 November; then 19 February 2028. Each is a standing quest,
  open once Volume Two is done, missed with no cost.
- **Where each is held** (owner, 2026-11-23: approved): spring, a picnic on Puttington's Big Loop green; summer, the Long Table on the
  Duckway's banks; autumn, a harvest supper at Fondant Hills' bandstand; winter, a soup supper in Lunar Dairy's milk
  bar. Each reuses a place already built, and a different province hosts each season.
- **A dish to bring.** The recipe card becomes a dish the player cooks at the cottage from what they have grown: a
  new kind of garden item, "cooked", made from a few crops (the pink pineapple and beans for the East Miller's
  chili; other recipes later from other keepsakes or townsfolk). It is given like a gift, so the Friendship track and
  the gift log already count it.
- **Somewhere to bring it.** The table on the Duckway's banks again (the lens already draws it), or the Big Loop's
  green for a town potluck, with townsfolk seated who each say something about what was brought (one line per dish
  kind, in their voice).
- **Nothing to judge.** Bringing something is the point; no score. A cook-off could come back as its own custom
  later, but nobody loses at a potluck.

About one milestone step: one standing quest dealt four times a year, one new item kind with recipes, the four
tables, and lines for each occasion.
