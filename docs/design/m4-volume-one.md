# Milestone 4: Volume One, written whole (a design)

> **Reconciled 2026-11-14** with the other milestone designs in `docs/design/reconciliation.md`. Where this document
> and that one disagree, that one wins once the owner approves it.

A design session's document for Ministry Permits, milestone 4 (`docs/rpg-milestones.md`): Volume One finished as
writing and as data. Written 2026-11-14 on `design-m4`, cut from `main` at `7593dfb`, following
`docs/rpg-design-sessions.md` exactly, then brought in line the same day with the merged designs for steps 3.4 to 3.8
(`docs/design/m3a-ground.md`, `docs/design/m3b-customs.md`). **Nothing here is code.** The build session builds from what the owner approves.

The canvas is **"Ministry Permits: Volume One"** (a private design canvas: look sheets first, then the finale, a promotion letter and the
Census Book complete, at 390x844 and 1280x800). The owner's decisions are in section 12.

Read against: `docs/compendium.md` (the canon), `docs/volumes/volume-one.md` (the pitch, beat sheet and finale),
`docs/founding-casts.md` and `src/people/cast.js` (who lives where, and their voices), `docs/social-web-2.md` and
`src/lib/relations.js` (the relationship steps and contract), `src/lib/story-places.js` (the places), the built
prologue and Atoll's chapter (`src/rpg/quests/data.js`, the `vo1*` strings), the quest engine and its checks
(`src/rpg/quests/engine.js`, `validate.js`), `src/rpg/census.js`, `src/rpg/moments.js`, `src/rpg/letters.js`, and
`rpg-m3`'s `src/rpg/unlocks.js` and `progress.js` (step 3.1).

## Contents

1. What this delivers, and the rules it keeps
2. How Volume One fits together now
3. Fondant Hills: In Which the Newcomer Is Handed a Fork
4. Windmill Canton: In Which Nobody Knows What Time It Is
5. Lunar Dairy: In Which the Cows Decline
6. Inspector Fold's interludes
7. The finale: In Which the Census Is Filed
8. Afterwards
9. Promotion letters
10. The Census Book, complete
11. Read-through notes: where the writing rules bite
12. Decisions
13. Proposed changes to the design doc
14. Dependencies on milestone 3
15. BUILD PLAN
16. As built

## 1. What this delivers, and the rules it keeps

| Deliverable | Section |
| --- | --- |
| Three founding chapters: beat sheet, steps as data (a table), every line, choices and what they change, stamps and keepsakes, how the player finds each | 3, 4, 5 |
| Four interludes for Inspector Fold, one after each founding chapter | 6 |
| The finale, its steps and every line; mockups of its key screens | 7, canvas rows 2 and 3 |
| Afterwards: the title, the rocket, the satchel, the narrator's new word | 8 |
| Three promotion letters (Grade 3, Grade 10, Grade 20) and the rule for every other grade; mockups | 9, canvas row 4 |
| The Census Book's finished state; mockups | 10, canvas row 5 |
| Read-through notes, decisions, the build plan | 11, 12, 15 |

**Engine steps.** Every step below is one the quest engine runs today and `validateQuest` accepts, or one of the three
additions listed after:
a condition on a fact (`town.talked`, `car.arrived`, `pastime.finished`), a scene at a building (`at`, `scene`,
optionally ending in `choices` with a `reply` and `after`), choices alone, a step's `next`, a line answering an earlier
choice (`say: { choice, lines }`), `requires.done`, and `finish.mark` and `finish.page`. Three things are new:

- **The custom step**, as `docs/design/m3b-customs.md` (section 6) adds it to the engine: `{ id: "custom", custom:
  "<province>", at, docket }`, done on `pastime.finished` with `pastime: "custom:<province>"`, storing how it went
  (`beautifully` or `charmingly`) as the step's choice, `c.custom`. Milestone 3 builds it.
- **A scene line that answers an earlier choice**, the one engine addition this milestone makes
  (section 1.1), so the scene after each custom opens differently by how it went.
- **One scene host on the map**: the finale's two scenes play at the Legation, the Welcome Gate's gatehouse
  (`legation` on the world map). The engine's `sceneAt` already takes any building and district name; the
  Legation's dialog needs the same scene slot a business has (`business.scene.world.legation`). That is a slot on
  main's side, like the ones the districts gained in milestone 2 (section 15, step 3).

### 1.1 The engine addition: a scene line by an earlier choice

Today a step's `say` can answer an earlier choice (`{ choice: "<step id>", lines: { <choice id>: key } }`), but a
scene's lines are fixed. The addition lets one scene line do the same:

```
{ who, key, by: { choice: "<earlier step id>", lines: { <choice id>: key, ... } } }
```

- **On the card**: the line shows `lines[c[<step>]]` for the choice stored at that step, and `key` (the plain line,
  always required) when nothing is stored there. One line, never a branch: the scene is the same length whichever way
  it went.
- **Which steps it may answer**: an earlier step with `choices` (its choice ids) or a `custom` step (its two ways,
  `beautifully` and `charmingly`).
- **Validator**: `by.choice` names an earlier step of the same quest that stores a choice; every key of `lines` is a
  choice that step can store, and every value a string that exists; `key` exists. A test per rule.
- **Nothing else changes**: progress (`c`) already keeps choices and the way, and two devices join it as today.
- **Used in Volume One** by the three scenes that follow a custom (sections 3 to 5); later chapters may use it for
  any choice.
- **A second form**, `by: { story: "<mark>", lines: { has, not } }`, is added by milestone 7
  (`docs/design/m7-compendium.md` 4.6), for a line that answers a story mark rather than a choice.

**The canon kept** (`docs/compendium.md` 2.4): nobody dies, no romance, no villain who wins, nobody humiliated,
nothing sacred or from a real culture's rites, no weapons, nothing that needs golf (no step anywhere waits for
`round.finished`), nothing locked to a real-world day (the Dairy's moonlight is always there; no step asks for a
time or a season), and nothing makes the player's life harder for a choice (people may like them less; that is all).

## 2. How Volume One fits together now

### 2.1 The shape

| Part | Starts | Requires | Steps | About |
| --- | --- | --- | --- | --- |
| Prologue (built) | Given, on the yes | Nothing | 13 | 30 to 40 minutes |
| Pink-Beak Atoll (built) | Given | `prologue` | 11 | 25 minutes |
| **Fondant Hills** | **Talk**: the Village Crier | `prologue` | 10 | 25 to 30 minutes, with the bake |
| **Windmill Canton** | **Talk**: the Lock Keeper | `prologue` | 9 | 25 minutes, with the turns |
| **Lunar Dairy** | **Talk**: the Moonwalk Guide | `prologue` | 6 | 20 to 25 minutes, with the song |
| **Fold's interludes** (four) | Given | One founding chapter each | 1 each | 1 to 2 minutes each |
| **The finale** | Given | `prologue`, all four chapters | 4 | 15 to 20 minutes |

**Why the three new chapters start by talking, not "given" like the Atoll.** A given chapter opens the moment its
`requires` is met. If all four founding chapters were given at the prologue's end, four chapters would open at once;
the Docket holds three (`MAX_OPEN`), so one would be hidden, and no errand could start until two were finished. Started
by talking to the province's greeter (`start: "talk"`, which the engine offers only while the Docket has room), each
chapter opens when the player arrives and says hello, which is also the chapter shape: arrive, meet, the custom, a
small trouble, be counted. The Atoll stays as built and approved.

**Any order.** No chapter reads another's progress; no line names another chapter as done or not done. Each trace
ends at the Records Office with the Clerk reading it, and each reading points "onward, towards the edge of the map",
so whichever order the player takes, the fourth reading lands where the finale begins. The clue map's "any three of
the four point to the Welcome Gate" (`volume-one.md` 4) is kept in the writing and in the Census Book (section 10.3:
the Leads page's margin note at three); the finale opens at four, because filing the Census needs the whole of it.

### 2.2 How the player finds each chapter, with no help

Nothing is found only by reading a document. In order of how soon a player meets them:

| Where | What | When in the first month (rpg-design 21.1) |
| --- | --- | --- |
| **The Census Book's contents** | From the prologue's end, every founding province is listed, its page blank: "Not yet counted. Getting to know you." (built, `censusNotYet`), with one new line under each blank: "Ask for the Village Crier." / "Ask for the Lock Keeper." / "Ask for the Moonwalk Guide." (`censusAskFor`) | Day 1 to 2, the first time the book is opened |
| **The map's province card** (`world.card`) | While the prologue is done and that province's chapter is not begun, its card carries a small endorsement slip in the Ministry's paper: "Census: not yet counted. The greeter is expecting you." Gone once the chapter begins | Day 3: the first time a player taps a founding province |
| **The greeter, at the gate** | Greeters stand where the district's gate opens; the chapter's offer is their line, said when the player talks to them, and the speech bubble carries the layer's mark (`speech.mark`) while it waits | On arrival |
| **The Docket's quiet line** | With nothing on the Docket and a founding page still blank: "The Census Book has blank pages: {places}." in place of `docketEmptyLine` | Whenever the Docket is empty |
| **The hint lines** | The four residents' Peregrine hints (built, `story:volume-one`): the arcade's "P.T.", the east mill's tally marks, the milk bar's regular, the Stargazer's cyclist | From the prologue's end |
| **Each Clerk reading** | Each chapter's last scene ends with the Clerk filing the trace under "leads": a nudge that there is more | After each chapter |

The finale is given: its opening page goes on the Docket and the Records Office's sign carries the pink dot, as the
prologue's steps do (`activitiesFor`). Fold's interludes are given too, each pointing at its own building.

**In a district, the pink dot.** `activitiesFor` today gives a pink dot only to Puttington's buildings (a step `at` a
district building is skipped). The chapters' scenes are at the bandstand, the Mill Kiosk and the Moon Milk Bar, so the
districts' signs need the same cue: `setActivities` places carrying a `district` (section 15, step 4).

### 2.3 Rewards, all chapters

Coins are `QUEST_REWARDS` rows (`src/economy/sources.js`, append only; chapters 300 to 500): **fondant 400, canton 400,
dairy 400, finale 500**; the interludes pay nothing (they are a minute each, and pure story). Merit is the Grade
table's chapter weight (100), from `rpg-m3`'s step 3.1. Each chapter's finish also earns, all worked out from the
record, never stored twice: the province's Census Book page counted (`COUNTED_BY_MARK`), its visa stamp
(`CHAPTER_STAMPS`), one set of travel papers (papers count chapters finished, rpg-design 11.3), and one garden
keepsake (a Catalogue `keepsake`, granted once by the chapter's mark).

| Chapter | Mark | Stamp (words, sub, ink, shape) | Garden keepsake | Lead for the Census Book |
| --- | --- | --- | --- | --- |
| Pink-Beak Atoll (built) | `volume-one:atoll` | Pink-Beak Atoll, Welcomed, teal, rect | A flamingo registration certificate, framed | The undelivered postcard |
| Fondant Hills | `volume-one:fondant` | Fondant Hills, Judged, red `#C8322B`, circle | A sprinkle jar (`keepsake-v1-sprinkle-jar`) | The recipe card, sticky |
| Windmill Canton | `volume-one:canton` | Windmill Canton, On Time, navy `#1B2F5E`, rect | A sail scrap on a post, turning in the wind (`keepsake-v1-sail-scrap`) | The rubbing of the tally marks |
| Lunar Dairy | `volume-one:dairy` | Lunar Dairy, Sung Home, plum `#7A3FA0`, circle | A moon-milk bottle, empty, catching the light (`keepsake-v1-moon-milk-bottle`) | The photograph on the moon |
| The finale | `volume-one:filed` | Census Filed, Enumerator of the Realm, pink `#E0457B`, double | Peregrine's pencil (`keepsake-v1-pencil`), kept on the cottage's windowsill | The four leads, filed |

The satchel (`keepsake-v1-satchel`) is the finale's own: a keepsake the player's citizen wears, earned only, never sold
(owner, 2026-11-14: `accessory` is milestone 6's kind for companions; `docs/design/reconciliation.md` C7, C8).

## 3. Fondant Hills: In Which the Newcomer Is Handed a Fork

### 3.1 Beat sheet

| Beat | What happens | Where |
| --- | --- | --- |
| Arrive | The Village Crier proclaims the Enumerator, and the news that the bake cannot be judged | The green, by the gate |
| Meet | The Head Judge and the Bandmaster: two finalists, a perfect tie, every year. The rules say a tie is judged by a visitor, and nobody in the Hills is uncounted except the newcomer. The newcomer is handed the fork for emergencies | The bandstand |
| Meet | The two finalists, each sure of themselves: the Sponge Champion (prickly) and the Gingerbread Builder (mischief), rivals for forty years | The green, the gingerbread house |
| The custom | **`custom:fondant-hills`**: the Judging, Class 1, the Open Bake, with the two finalists among its entries (milestone 3.8a). However it goes, the ribbon is still to give | The bandstand |
| The trouble | The card is in, but by the old rules the ribbon is given by word of mouth. One ribbon, two finalists. The visitor decides | The bandstand |
| Choice | The sponge, the gingerbread, or cut the ribbon in half (the third door: footnote seven) | |
| Consequence | The finalist who did not win takes it in their own way; with halves, they agree to hate it together | The green |
| Counted | The Crier announces it, in the way the verdict deserves | The green |
| Trace | The rules were written on a recipe card, long ago, in a hand nobody knows, every sprinkle counted in the footnotes, signed P. The Clerk reads it | Records Office |

### 3.2 Steps, as the quest data holds them

Quest `fondant`, kind `chapter`, title `vo1FondantTitle`, start `talk`, giver `local:fondant-hills:village-crier`,
offer `vo1F0`, requires `{ done: ["prologue"] }`, page `vo1F1`, `vo1F2`, `vo1F3`. Places: the bandstand is
`{ building: "bandstand", district: "fondant-hills" }`, the Records Office `{ building: "records" }`. People are
`local:fondant-hills:<id>`.

| # | Step id | Waits for | Who speaks | Lines | Next | Docket |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `judge` | Scene at the bandstand | head-judge, bandmaster, narrator | `vo1F4` to `vo1F9`, `vo1F34`, `vo1F10` | | `vo1D18` |
| 2 | `champion` | `town.talked`, person `sponge-champion` | to the Sponge Champion | `vo1F11` | | `vo1D19` |
| 3 | `builder` | `town.talked`, person `gingerbread-builder` | to the Gingerbread Builder | `vo1F12` | | `vo1D20` |
| 4 | `custom` | The custom step, `custom: "fondant-hills"` (stores `c.custom`) | | | | `vo1D21` |
| 5 | `verdict` | Scene at the bandstand, ending in choices; `replyBy` head-judge | head-judge, then the reply, then `after` | `vo1F13` by `custom` (`beautifully` `vo1F13`, `charmingly` `vo1F35`), `vo1F14`; choices below; after `vo1F21` to `vo1F23` | by choice | `vo1D22` |
| 6 | `loserBuilder` | `town.talked`, person `gingerbread-builder` | to the Gingerbread Builder | `vo1F24` | `crier` | `vo1D23` |
| 7 | `loserChampion` | `town.talked`, person `sponge-champion` | to the Sponge Champion | `vo1F25` | `crier` | `vo1D24` |
| 8 | `halves` | `town.talked`, person `sponge-champion` | to the Sponge Champion | `vo1F26` | (falls through) | `vo1D25` |
| 9 | `crier` | `town.talked`, person `village-crier` | to the Village Crier | `say: { choice: "verdict", lines: { sponge: vo1F27, gingerbread: vo1F28, halves: vo1F29 } }` | | `vo1D26` |
| 10 | `read` | Scene at the Records Office | the Clerk | `vo1F30` to `vo1F32` | | `vo1D27` |

Choices at `verdict`: `sponge` (`vo1F15`, reply `vo1F18`, next `loserBuilder`), `gingerbread` (`vo1F16`, reply
`vo1F19`, next `loserChampion`), `halves` (`vo1F17`, reply `vo1F20`, next `halves`).

Finish: `{ mark: "volume-one:fondant", page: [vo1F33] }`.

### 3.3 Every line

The offer and the opening page:

| Key | Who | Line |
| --- | --- | --- |
| `vo1FondantTitle` | (title) | Fondant Hills |
| `vo1F0` | Village Crier (offer) | Hear ye! The Enumerator, at last! Hear ye: the bake cannot be judged. Hear ye, also: that is the news. |
| `vo1F1` | narrator | Chapter. In Which the Newcomer Is Handed a Fork. |
| `vo1F2` | narrator | Fondant Hills judges a bake every season, with three forks and great ceremony. The Ministry has never been invited, and has noticed. |
| `vo1F3` | narrator | The Census Book's page for the Hills was blank, and very slightly sticky. |

At the bandstand (`judge`):

| Key | Who | Line |
| --- | --- | --- |
| `vo1F4` | Head Judge | Welcome to the bandstand. Mind the tuba. There is a sponge in it, for reasons of space. |
| `vo1F5` | Head Judge | Two cakes have reached the final: the Sponge Champion's sponge and the Gingerbread Builder's gingerbread. |
| `vo1F6` | Bandmaster | Again. They reach the final every year. The band has played the same waltz forty times. |
| `vo1F7` | Head Judge | And every year the forks cannot part them. The rules say that when the forks are stuck, a visitor judges. |
| `vo1F8` | Head Judge | We have not had a visitor in some time. Visitors keep turning out to be somebody's cousin. |
| `vo1F9` | Head Judge | You are counted nowhere in the Hills, which makes you a visitor of the purest kind. Here. The fork for emergencies. |
| `vo1F34` | Head Judge | Judge the Open Bake first, so the Hills can see your forks. Then the ribbon. |
| `vo1F10` | narrator | The fork was silver, heavy and older than the bandstand. The newcomer held it the way one holds a responsibility. |

Meeting the finalists:

| Key | Who | Line |
| --- | --- | --- |
| `vo1F11` | Sponge Champion | You are the judge? Then judge. I shan't influence you. My sponge will do that by itself. |
| `vo1F12` | Gingerbread Builder | A judge! Come and see my entry. It's the bandstand, in gingerbread. The tuba's a biscuit. Don't tell the Bandmaster. |

The verdict (`verdict`), after the bake:

| Key | Who | Line |
| --- | --- | --- |
| `vo1F13` | Head Judge (it went beautifully) | Thank you. Your card is in, and the Hills trust your forks. But the ribbon is given by word of mouth. Always has been. |
| `vo1F35` | Head Judge (it went charmingly) | Thank you. Your card is in, and the Hills adore it. But the ribbon is given by word of mouth. Always has been. |
| `vo1F14` | Head Judge | There is one ribbon. The visitor decides. The Hills will abide by it, and talk about it until spring. |
| `vo1F15` | (choice) | The sponge |
| `vo1F16` | (choice) | The gingerbread |
| `vo1F17` | (choice) | Cut the ribbon in half |
| `vo1F18` | Head Judge (reply) | The sponge. It sprang back when pressed. So, I suspect, will the Gingerbread Builder. Eventually. |
| `vo1F19` | Head Judge (reply) | The gingerbread. Forty years of sponges, undone by a biscuit tuba. The Hills will need a sit-down. |
| `vo1F20` | Head Judge (reply) | Halves. That has never been done. Let me look. Ah. Footnote seven. It has been done exactly once. |
| `vo1F21` | Head Judge (after) | The rules were written on a card, long before my time. Every sprinkle on the winning cake is counted in the footnotes. |
| `vo1F22` | Head Judge (after) | Nobody knows the hand. I have always felt it belonged to the Ministry. You are the Ministry, more or less. Take it. |
| `vo1F23` | narrator (after) | The card was signed with a single letter. The newcomer had seen that letter before, in a margin. |

How the finalists take it, and the Crier:

| Key | Who | Line |
| --- | --- | --- |
| `vo1F24` | Gingerbread Builder (sponge won) | The sponge won. Fine. Fine! I am building a gingerbread ribbon. It will be bigger. It will also be edible. |
| `vo1F25` | Sponge Champion (gingerbread won) | Gingerbread. Gingerbread! Forty years. I shall bake a sponge so light it needs a permit. Leave me to my eggs. |
| `vo1F26` | Sponge Champion (halves) | Half a ribbon. The Builder has the other half. We have agreed to dislike it together. It is almost pleasant. |
| `vo1F27` | Village Crier (sponge) | Hear ye! The sponge has it! Again! Hear ye: the Gingerbread Builder is fine and asks not to be looked at! |
| `vo1F28` | Village Crier (gingerbread) | Hear ye! Gingerbread wins, the first time in forty years! Hear ye: somebody please sit with the Sponge Champion! |
| `vo1F29` | Village Crier (halves) | Hear ye! A tie, cut in half! Two champions, neither pleased! Hear ye: the Hills have not been this happy in years! |

At the Records Office (`read`), and the closing page:

| Key | Who | Line |
| --- | --- | --- |
| `vo1F30` | the Clerk | A recipe card, for the Census Book? It is sticky. The Census Book will not like that. I shall not tell it. |
| `vo1F31` | the Clerk | “Sprinkles on the winning cake: one thousand, four hundred and twelve. Counted twice. Onward. P.” |
| `vo1F32` | the Clerk | The same hand as the margin. He counted every sprinkle and did not stay for the cake. That is dedication. Filed under “leads”. |
| `vo1F33` | narrator (closing) | The Hills' page was stamped, a little crookedly, by someone still holding a fork. Past the last hill, P. had counted the sprinkles and kept going. |

The Docket:

| Key | Line |
| --- | --- |
| `vo1D18` | Go to the bandstand. |
| `vo1D19` | Meet the Sponge Champion. |
| `vo1D20` | Meet the Gingerbread Builder. |
| `vo1D21` | Judge the Open Bake at the bandstand. |
| `vo1D22` | Give the verdict at the bandstand. |
| `vo1D23` | See how the Gingerbread Builder is taking it. |
| `vo1D24` | See how the Sponge Champion is taking it. |
| `vo1D25` | See how the finalists are taking it. |
| `vo1D26` | Let the Village Crier announce the verdict. |
| `vo1D27` | Take the recipe card to the Records Office. |

### 3.4 The choice, and what it changes

The Hills' feud is the founding cast's one written rivalry (`CAST.localTies`: sponge-champion and
gingerbread-builder, `rival`). The verdict is **taking a side** (rpg-design 19.6), remembered under the feud's id:

| Choice | Warms | Cools (never labelled, fades in a week or two) | Remembered |
| --- | --- | --- | --- |
| The sponge | The Sponge Champion, as a loved gift does | The Gingerbread Builder | The Census Book's margin: "Verdict: the sponge." |
| The gingerbread | The Gingerbread Builder, as a loved gift does | The Sponge Champion | "Verdict: the gingerbread." |
| Halves | Nobody | Nobody | "Verdict: halves (footnote seven)." |

So halves is the kind door and the sides are the warm ones: a real trade. Nothing
else differs: the same chapter, the same stamp, the same papers, the same coins.

**The verdict is the only place a side is taken.** It is reported once, under the feud's id, as m3a's Regard
reads every side: `dialogue.chose { quest: "feud:fondant-bake", choice }`, with `sponge`, `gingerbread`, or `out` for
halves ("I'll keep out of it", which costs nothing). It is final for this feud: nothing later signs it again.

**The Judging's ranking never takes a side**, in the chapter or in any daily Judging after. The card's order is kept
(`c.feud`) for the Census Book's margin and for flavour: in a daily Judging, the baker ranked higher has a pleased line
and the other a grumble, and Regard does not move. The Head Judge's line after the card (`vo1F13`, `vo1F35`) is the
reason in the story: the card is the card, and the ribbon is given by word of mouth.

The cooled finalist is short with the player for a while and comes round; their friendship steps, once earned, never
go down. How Regard reads the verdict is section 14's dependency.

### 3.5 In the world, sound and touch

- **Places**: the green (the Crier), the bandstand (scenes and the bake; `STORY_NEEDS` `v1-fondant-bake`, `hall`
  tagged `judging`), the gingerbread house by the green (the Builder), the Tea Room (the Champion sits there or on
  the green). The Records Office in Puttington. No new prop: the bake's table and entries are the custom's own.
- **The fork** is a word in the story only (no item); the recipe card is the chapter's lead (section 10.3).
- **Sound and buzz**: the scene card's own (a page tap, the card's soft paper sound). The verdict's choice lands with
  a single bandstand cymbal tap, synthesised (a short bright noise burst with a quick fall), and one light buzz; both
  silent with sound or vibration off.

## 4. Windmill Canton: In Which Nobody Knows What Time It Is

### 4.1 Beat sheet

| Beat | What happens | Where |
| --- | --- | --- |
| Arrive | The Lock Keeper: welcome; does the newcomer have the time? Nobody does: the great mill has stopped | The mill green, by the gate |
| Meet | The Turn Counter: four million and twelve turns, and then nothing | By the great windmill |
| Meet | Tea at the Mill Kiosk: the small mills still turn; someone must count them so the Turn Counter can work out the time (he cannot look at another mill; it would feel unfaithful). The clock tower says twenty past four, as it has since 1890 | The Mill Kiosk |
| The custom | **`custom:windmill-canton`**: counting the turns (milestone 3.8b); the time called is chalked on the Turn Counter's board | The windmills |
| The trouble | The time is roughly known; the great mill must turn. Someone must look at it | The Mill Kiosk |
| Choice | Ask the West Miller (prickly, brisk: grease and a firm word) or the East Miller (shy: it only needs asking nicely) | |
| Fixed | The great sail turns. Four million and thirteen | The Mill Kiosk |
| Choice | The Canton prefers a visitor to declare what time it is, so the counting can begin again: "Lunchtime", "Ten past something", "It is now" | |
| Trace | The East Miller's sails carry old tally marks with a little bicycle. A rubbing for the Census Book | The east mill |
| Counted | The Clerk reads the rubbing | Records Office |

### 4.2 Steps

Quest `canton`, kind `chapter`, title `vo1CantonTitle`, start `talk`, giver `local:windmill-canton:lock-keeper`,
offer `vo1W0`, requires `{ done: ["prologue"] }`, page `vo1W1`, `vo1W2`, `vo1W3`. The Mill Kiosk is
`{ building: "stall", district: "windmill-canton" }` (the district's one business; the windmills are scenery, so the
scenes play at the kiosk, where the Turn Counter has come over for tea).

| # | Step id | Waits for | Who speaks | Lines | Next | Docket |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `counter` | `town.talked`, person `turn-counter` | to the Turn Counter | `vo1W4` | | `vo1D28` |
| 2 | `tea` | Scene at the Mill Kiosk | stallholder, turn-counter | `vo1W5` to `vo1W8` | | `vo1D29` |
| 3 | `custom` | The custom step, `custom: "windmill-canton"` (stores `c.custom`) | | | | `vo1D30` |
| 4 | `who` | Scene at the Mill Kiosk, ending in choices (no reply) | turn-counter | `vo1W9` by `custom` (`beautifully` `vo1W9`, `charmingly` `vo1W30`), `vo1W10`; choices `west` (`vo1W11`, next `west`), `east` (`vo1W12`, next `east`) | by choice | `vo1D31` |
| 5 | `west` | `town.talked`, person `west-miller` | to the West Miller | `vo1W13` | `turned` | `vo1D32` |
| 6 | `east` | `town.talked`, person `east-miller` | to the East Miller | `vo1W14` | (falls through) | `vo1D33` |
| 7 | `turned` | Scene at the Mill Kiosk, ending in choices; `replyBy` turn-counter | narrator, turn-counter; reply; after | `vo1W15` to `vo1W17`; choices below; after `vo1W24` | | `vo1D34` |
| 8 | `sail` | `town.talked`, person `east-miller` | to the East Miller | `vo1W25` | | `vo1D35` |
| 9 | `read` | Scene at the Records Office | the Clerk | `vo1W26` to `vo1W28` | | `vo1D36` |

Choices at `turned`: `lunch` (`vo1W18`, reply `vo1W21`), `tenPast` (`vo1W19`, reply `vo1W22`), `now` (`vo1W20`,
reply `vo1W23`).

Finish: `{ mark: "volume-one:canton", page: [vo1W29] }`.

### 4.3 Every line

| Key | Who | Line |
| --- | --- | --- |
| `vo1CantonTitle` | (title) | Windmill Canton |
| `vo1W0` | Lock Keeper (offer) | Welcome to the Canton. Do you have the time? Nobody here does. The great mill has stopped, and we are all guessing politely. |
| `vo1W1` | narrator | Chapter. In Which Nobody Knows What Time It Is. |
| `vo1W2` | narrator | Windmill Canton tells the time by counting the turns of its windmills. It has a clock tower too, which it keeps for decoration. |
| `vo1W3` | narrator | The Census Book's page for the Canton was blank, and had been folded into a very small windmill. |
| `vo1W4` | Turn Counter | The great sail has stopped. Four million and twelve turns, and then nothing. Without it, the Canton has no time at all. |
| `vo1W5` | Stallholder | Tea? It is either breakfast or supper. Nobody can say. I have made both, to be safe. |
| `vo1W6` | Turn Counter | The small mills still turn. If someone counts them for a while, I can work out the time from their turns. Roughly. |
| `vo1W7` | Turn Counter | I cannot count them myself. I have counted the great mill all my life. If I look at a small one, I feel unfaithful. |
| `vo1W8` | Stallholder | The clock tower says twenty past four. It has said so since 1890. Nobody holds it against it. |
| `vo1W30` | Turn Counter (it went charmingly) | Thank you. By your count it is either dawn or Thursday. I have decided to find that charming. |
| `vo1W9` | Turn Counter (it went beautifully) | Thank you. By your count it is somewhere between lunch and the next lunch. That will do for now. |
| `vo1W10` | Turn Counter | But the great mill must turn, or the Canton will spend all day being roughly on time. Someone must look at it. |
| `vo1W11` | (choice) | Ask the West Miller |
| `vo1W12` | (choice) | Ask the East Miller |
| `vo1W13` | West Miller | The great mill? A sail's caught on its own brake. It wants grease and a firm word. I shall supply both. |
| `vo1W14` | East Miller | I think it is only stuck. Mills like to be asked. I asked it nicely and leaned on it a little. It is thinking about it. |
| `vo1W15` | narrator | Somewhere above the Canton, with a creak like a long sentence ending, the great sail began to turn. |
| `vo1W16` | Turn Counter | Four million and thirteen. Thirteen! I could shake the brake by the hand. |
| `vo1W17` | Turn Counter | Now someone must say what time it is, so the count can begin again. The Canton prefers a visitor. It keeps things fair. |
| `vo1W18` | (choice) | Lunchtime |
| `vo1W19` | (choice) | Ten past something |
| `vo1W20` | (choice) | It is now |
| `vo1W21` | Turn Counter (reply) | Lunchtime. A popular choice. The Stallholder has already put the kettle on. |
| `vo1W22` | Turn Counter (reply) | Ten past something. Precise, and committed to nothing. The Canton approves deeply. |
| `vo1W23` | Turn Counter (reply) | It is now. Yes. It always was. Forty years of counting and nobody has put it so well. |
| `vo1W24` | narrator (after) | All over the Canton, people set their windmills by the newcomer's word. Several were wrong, but they were wrong together. |
| `vo1W25` | East Miller | Before you go: the tally marks on my sails. Someone carved them long ago, with a little bicycle. Would you take a rubbing? |
| `vo1W26` | the Clerk | A rubbing, from a windmill. The Census Book has never been rubbed. It is taking it well. |
| `vo1W27` | the Clerk | Three hundred and eleven tally marks, and under them: “Turns while I waited for the wind. Onward. P.” |
| `vo1W28` | the Clerk | The bicycle is drawn facing away from the Canton, towards the edge of the map. Filed under “leads”. It is a thicker folder now. |
| `vo1W29` | narrator (closing) | The Canton's page was stamped at, as far as anyone could tell, the right time. Past the last mill, P. had waited for the wind, then gone on without it. |

| Key | Docket line |
| --- | --- |
| `vo1D28` | Find the Turn Counter by the great windmill. |
| `vo1D29` | Have tea at the Mill Kiosk. |
| `vo1D30` | Count the turns of the small mills. |
| `vo1D31` | Decide who to ask about the great mill. |
| `vo1D32` | Ask the West Miller about the great mill. |
| `vo1D33` | Ask the East Miller about the great mill. |
| `vo1D34` | Go back to the Mill Kiosk. |
| `vo1D35` | Look in on the East Miller at the east mill. |
| `vo1D36` | Take the rubbing to the Records Office. |

### 4.4 The choices, and what they change

- **Who to ask** is not a side: the two millers are golf rivals and friends (`golf-rival`), not a feud. Whoever is
  asked is talked to (friendship moves as talking does); nobody cools. The Census Book's margin keeps it: "The great
  mill: freed with grease and a firm word." or "...freed by asking nicely."
- **The time declared** changes only words: the reply, and the margin ("Time declared: lunchtime."). It is the
  chapter's naming-a-flamingo: a small mark of the player's own. It is not the custom's called time (m3b's Canton
  Time, chalked on the board for the day and worked out from the small mills): this one restarts the great mill.

### 4.5 In the world, sound and touch

- **Places**: the mill green (the Lock Keeper), the great windmill (the Turn Counter; `STORY_NEEDS`
  `v1-canton-windmills`), the Mill Kiosk (`stall`), the west and east mills. The **clock tower** is already in the
  district (`clock-tower`, "founded 1890"): the lines make it the joke; nothing is built for it.
- **The great mill stopped**: while `custom` and `who` are open, the player's own view stills the great windmill's
  sails (a view rule, as the Atoll's float is hidden: `setWorldView`). To check at build time: whether stilling a
  model's spin is a filter the world view can express; if not, the lines carry it alone and nothing is drawn
  differently (no promise in the words depends on it).
- **Sound and buzz**: the sail's long creak as it turns again (a slow, falling filtered noise, about a second), one
  soft buzz. Silent with sound or vibration off.

## 5. Lunar Dairy: In Which the Cows Decline

### 5.1 Beat sheet

| Beat | What happens | Where |
| --- | --- | --- |
| Arrive | The Moonwalk Guide: walk slowly; the Herd Singer would like a word, quietly | The milking green |
| Meet | The Herd Singer (shy): the cows will not come in. All eleven verses, sung; they listened politely and stayed | By the pasture |
| Meet | The Moon Farmer (prickly, fond): thirty years of the same song. Primrose has filed a complaint. They want a new verse | The pasture fence |
| The trouble, solved together | Warm milk at the Milk Bar: nobody has added a verse in the Singer's time. The newcomer offers the first line of a twelfth | The Moon Milk Bar |
| Choice | The first line: "The Earth comes up over the fence", "The grass is silver and so are you", "Primrose, we have heard your complaint" | |
| The custom | **`custom:lunar-dairy`**: the song that brings the cows in, sung beside the Singer (milestone 3.8c). However it goes, the cows come in, in their own time | The milking green |
| Trace | The photo behind the Milk Bar's counter: the regular who never drank a drop, with his bicycle on the far pasture. On the back, in pencil, signed P. | The Moon Milk Bar |
| Counted | The Clerk reads the photograph. The map stops at the Welcome Gate | Records Office |

The Dairy's custom is the solution, not the setting: the little game is where the new verse is sung. A custom never
fails (m3b's rule), so the story never needs it to.

### 5.2 Steps

Quest `dairy`, kind `chapter`, title `vo1DairyTitle`, start `talk`, giver `local:lunar-dairy:moonwalk-guide`, offer
`vo1L0`, requires `{ done: ["prologue"] }`, page `vo1L1`, `vo1L2`, `vo1L3`. The Moon Milk Bar is
`{ building: "milkbar", district: "lunar-dairy" }`.

| # | Step id | Waits for | Who speaks | Lines | Next | Docket |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `singer` | `town.talked`, person `herd-singer` | to the Herd Singer | `vo1L4` | | `vo1D37` |
| 2 | `farmer` | `town.talked`, person `moon-farmer` | to the Moon Farmer | `vo1L5` | | `vo1D38` |
| 3 | `verse` | Scene at the Moon Milk Bar, ending in choices; `replyBy` herd-singer | milkbar-keeper, herd-singer; reply; after | `vo1L6` to `vo1L8`; choices below; after `vo1L15` | | `vo1D39` |
| 4 | `custom` | The custom step, `custom: "lunar-dairy"` (stores `c.custom`) | | | | `vo1D40` |
| 5 | `photo` | Scene at the Moon Milk Bar | narrator, milkbar-keeper | `vo1L16` by `custom` (`beautifully` `vo1L16`, `charmingly` `vo1L25`), `vo1L17` to `vo1L20` | | `vo1D41` |
| 6 | `read` | Scene at the Records Office | the Clerk | `vo1L21` to `vo1L23` | | `vo1D42` |

Choices at `verse`: `earth` (`vo1L9`, reply `vo1L12`), `silver` (`vo1L10`, reply `vo1L13`), `primrose` (`vo1L11`,
reply `vo1L14`). The line chosen is also handed to the song (section 14: the custom may read the choice to show the
player's line in its verse; it never has to).

Finish: `{ mark: "volume-one:dairy", page: [vo1L24] }`.

### 5.3 Every line

| Key | Who | Line |
| --- | --- | --- |
| `vo1DairyTitle` | (title) | Lunar Dairy |
| `vo1L0` | Moonwalk Guide (offer) | Welcome to the Lunar Dairy. Walk slowly. And if you can sing at all, the Herd Singer would like a word. Quietly. |
| `vo1L1` | narrator | Chapter. In Which the Cows Decline. |
| `vo1L2` | narrator | The Lunar Dairy milks by moonlight, and its cows come in only for a song. The Ministry has a form for most things, but not for that. |
| `vo1L3` | narrator | The Census Book's page for the Dairy was blank, and seemed to weigh a little less than the others. |
| `vo1L4` | Herd Singer | The cows won't come in. I sang all eleven verses. They listened very politely and stayed exactly where they were. |
| `vo1L5` | Moon Farmer | Thirty years of the same song. Primrose has filed a complaint. They want a new verse, and frankly so do I. |
| `vo1L6` | Milk Bar Keeper | Sit down, both of you. Warm milk for the Singer. And for you? We have whole, half and moon. |
| `vo1L7` | Herd Singer | A twelfth verse. Nobody has added one in my time. I wouldn't know how to start. I only know how to sing them. |
| `vo1L8` | Milk Bar Keeper | Then the Enumerator starts it and you finish it. Go on. A first line. Something about the moon. |
| `vo1L9` | (choice) | The Earth comes up over the fence |
| `vo1L10` | (choice) | The grass is silver and so are you |
| `vo1L11` | (choice) | Primrose, we have heard your complaint |
| `vo1L12` | Herd Singer (reply) | The Earth comes up over the fence. Oh. Buttercup will like that. She watches it every night. |
| `vo1L13` | Herd Singer (reply) | The grass is silver and so are you. Clover will think it is about her. It is, now. |
| `vo1L14` | Herd Singer (reply) | Primrose, we have heard your complaint. She will come in for that. She likes to be taken seriously. |
| `vo1L15` | Herd Singer (after) | I can finish it from there. Will you sing it with me, on the milking green? I sing better beside someone. |
| `vo1L25` | narrator (it went charmingly) | The cows came in eventually, in an order of their own devising. Primrose came in backwards, to make a point. |
| `vo1L16` | narrator (it went beautifully) | The cows came in, in their own time, which is the only time cows keep. Primrose came in last, to make a point. |
| `vo1L17` | Milk Bar Keeper | Lovely. You've earned a mug. And you'll want to see this: the photo behind the counter. Our old regular. |
| `vo1L18` | Milk Bar Keeper | Never drank a drop. Came for the view. Had his picture taken on the far pasture with his bicycle. Nobody knows how it got up here. |
| `vo1L19` | narrator | On the back of the photograph, in small careful pencil: “Cows: three. Stars: too many, so I counted them anyway. Onward. P.” |
| `vo1L20` | Milk Bar Keeper | Take it. He'd want it to go somewhere. He was always going somewhere. |
| `vo1L21` | the Clerk | A photograph of a man, a bicycle and the moon. Two of those I can file. |
| `vo1L22` | the Clerk | “Onward. P.” He is cycling away from the camera, towards the edge of the picture. The edge of the picture is the edge of the map. |
| `vo1L23` | the Clerk | I begin to think we will find him where the map stops. And the map, as far as the Ministry knows, stops at the Welcome Gate. |
| `vo1L24` | narrator (closing) | The Dairy's page was stamped by moonlight, which on the Dairy is most of the time. Past the far pasture, P. had counted the stars and kept pedalling. |

| Key | Docket line |
| --- | --- |
| `vo1D37` | Find the Herd Singer by the pasture. |
| `vo1D38` | Ask the Moon Farmer about the cows. |
| `vo1D39` | Go to the Moon Milk Bar. |
| `vo1D40` | Sing the cows in on the milking green. |
| `vo1D41` | Go back to the Moon Milk Bar. |
| `vo1D42` | Take the photograph to the Records Office. |

### 5.4 The choice, and what it changes

The first line of the twelfth verse changes the Singer's reply, the Census Book's margin ("The twelfth verse begins:
'Primrose, we have heard your complaint.'") and, if milestone 3.8c wants it, the line shown in the song. It never
changes whether the cows come in.

### 5.5 In the world, sound and touch

- **Places**: the milking green (the Guide; `v1-dairy-milking`, `moonlight`), the pasture and its fence (the Singer
  stands by it, the Farmer outside it; `v1-dairy-pasture`, `cows`), the Moon Milk Bar. The cows are scenery; they
  never speak (canon), and the Singer mentions them by name.
- **The photograph** is drawn on the scene card for the `photo` scene (the shared scene card gains a picture line: see
  section 15, step 5; until then the narrator's line carries it).
- **Moonlight is always there**: the Dairy is moonlit by design; no step waits for the player's own night.
- **Sound and buzz**: the scene card's own. The cows coming in belongs to the custom (m3b).

## 6. Inspector Fold's interludes

Fold, of the Office of Tidiness, tries to tidy something in Puttington after each founding chapter; each attempt fails
gently, undone by his own paperwork, and the town shrugs (`volume-one.md` 4, "the bureaucrat's beats"). Each is one
scene, in any order, a minute long, and pays nothing. Kind `interlude`, start `given`, no giver. Fold speaks in the
Ministry's register (never cheeky); he is disagreeable, never cruel, never humiliated, and always leaves with dignity.

| Quest | Requires | Scene at | Docket |
| --- | --- | --- | --- |
| `fold-flamingos` | `atoll` | Records Office | `vo1D47` |
| `fold-gazette` | `fondant` | Gazette (`gazette`) | `vo1D48` |
| `fold-numbers` | `canton` | Post Office (`post`) | `vo1D49` |
| `fold-pie` | `dairy` | Clubhouse (`clubhouse`) | `vo1D50` |

Each has one step, `visit`, a scene at its building; its title is `vo1FoldTitle` ("Inspector Fold, again").

| Key | Who | Line |
| --- | --- | --- |
| `vo1FoldTitle` | (title) | Inspector Fold, again |
| `vo1I1` | Fold | Inspector Fold. Further to my previous visit, I have alphabetised the Atoll's flamingo register. A copy, for your files. |
| `vo1I2` | the Clerk | They are numbered, Inspector, not lettered. Well. Named and numbered. |
| `vo1I3` | Fold | Quite. Number Two Hundred and Seven now files under N. As does every flamingo. The register is one very long N. |
| `vo1I4` | Fold | I shall take it away and think about it. Good day. Mind the laminator. |
| `vo1I5` | the Clerk | He has left the copy behind. I shall file it under N. |
| `vo1I6` | the Gazette's editor | He's laminated this morning's paper. Every copy. They're very shiny. Nobody can read them in the sun. |
| `vo1I7` | Fold | A laminated newspaper keeps. News, as a rule, does not. I am improving it. |
| `vo1I8` | the Gazette's editor | Try folding one, Inspector. |
| `vo1I9` | Fold | I fold everything. I shall fold this. I. Hm. It does not fold. |
| `vo1I10` | Fold | A newspaper that will not fold is untidy. I shall withdraw them. Further to this, I was never here. |
| `vo1I11` | the Courier | He's renumbered the Big Loop. In order of tidiness. Number one is the fountain. Nobody lives in the fountain. |
| `vo1I12` | Fold | Inspector Fold. A memo for the Office of Tidiness. Please deliver it at once. |
| `vo1I13` | the Courier | Happy to. Which number is the Office of Tidiness now? |
| `vo1I14` | Fold | It is number. Ah. I renumbered it, to somewhere tidier. I do not recall where. |
| `vo1I15` | Fold | Restore the old numbers. Temporarily. Until I have found my office. Good day. |
| `vo1I16` | Fold | Inspector Fold. The Clubhouse pie is to be cut into slices of equal size, by order. I have brought a protractor. |
| `vo1I17` | the Clubhouse's keeper | He's been measuring for an hour. People have been eating the slices as he goes. It's lovely pie. |
| `vo1I18` | Fold | There is no pie. Where is the pie? I had it to three decimal places. |
| `vo1I19` | the Clubhouse's keeper | Have a slice, Inspector. On the house. It's the last one, so it's not equal to anything. |
| `vo1I20` | Fold | I shall accept it as evidence. Good day. |

| Key | Docket line |
| --- | --- |
| `vo1D47` | Call in at the Records Office. The Clerk has a visitor. |
| `vo1D48` | Look in at the Gazette. |
| `vo1D49` | Call in at the Post Office. |
| `vo1D50` | Look in at the Clubhouse. |

The keepers' lines are spoken through the scene card in their own voices; their existing lines are untouched (canon:
the fixed cast's lines are frozen, `townsfolk-golden.json`; these are new scene lines, not quips).

## 7. The finale: In Which the Census Is Filed

### 7.1 Beat sheet

| Beat | What happens | Where |
| --- | --- | --- |
| The leads | The Clerk lays out four leads, each saying "onward". Onward from all four is the edge of the map, and the edge of the map is the Welcome Gate. The Courier says the old bicycle at the gatehouse has company | Records Office |
| Found | By the gatehouse, beside the spare bicycle with its old sign, a second bicycle, much mended, and a man counting cars. He could walk in; nobody would stop him. But he would like to be counted coming home, and the Gate's arrivals register cannot count him: his appointment is void while the Census is an unfinished matter | The Welcome Gate |
| Choice | How the newcomer greets him: "Are you P.?", "Back presently, then?", "You are very hard to catch up with" | |
| The filing | Back at the Records Office the Census is filed. Inspector Fold arrives, slightly early as ever but this once a moment late, to archive it as unfinished. The newcomer brings the stamp down: CENSUS FILED. Fold is left holding the only unfinished matter in the building, his own notice of intent, and leaves to archive it, with dignity | Records Office |
| Home | The register reads the filing twice and signs him in. He opens the old book to its first page, stuck to the second since the founding: "Enumerator: Peregrine Tally." The handover: his satchel. "You go. I'll keep count from home." | The Welcome Gate |
| Choice | "Welcome home", "Where will you live?", "You've been counted" | |
| Afterwards | He moves into the toy rocket. The newcomer is appointed Enumerator of the Realm, by the Crown's letter | Section 8 |

### 7.2 Steps

Quest `finale`, kind `chapter`, title `vo1FinaleTitle`, start `given`, giver the Clerk (`keeper:records`), requires
`{ done: ["prologue", "atoll", "fondant", "canton", "dairy"] }`, page `vo1X1` to `vo1X3`. The Welcome Gate's
gatehouse is `{ building: "legation", district: "world" }` (section 1).

Two new speakers in `SPEAKERS` (data.js), not people in the registry, as Fold is: **`stranger`**, named "A man
counting cars" (`speakerStranger`), and **`peregrine`**, named "Peregrine Tally" (`speakerPeregrine`), both wearing
the same body: an adult from the approved citizen pool, chosen at build time (`volume-one.md` 2). The card names him
by what the newcomer knows: a stranger until the first page is read.

| # | Step id | Waits for | Who speaks | Lines | Docket |
| --- | --- | --- | --- | --- | --- |
| 1 | `leads` | Scene at the Records Office | the Clerk | `vo1X4` to `vo1X7` | `vo1D43` |
| 2 | `gate` | Scene at the gatehouse, ending in choices; `replyBy` stranger | narrator, stranger; reply; after | `vo1X8` to `vo1X12`; choices below; after `vo1X19`, `vo1X20` | `vo1D44` |
| 3 | `file` | Scene at the Records Office | the Clerk, narrator, Fold | `vo1X21` to `vo1X28` | `vo1D45` |
| 4 | `home` | Scene at the gatehouse, ending in choices; `replyBy` peregrine | narrator, peregrine; reply; after | `vo1X29` to `vo1X34`; choices below; after `vo1X41` | `vo1D46` |

Choices at `gate`: `p` (`vo1X13`, reply `vo1X16`), `presently` (`vo1X14`, reply `vo1X17`), `catchUp` (`vo1X15`,
reply `vo1X18`). Choices at `home`: `welcome` (`vo1X35`, reply `vo1X38`), `where` (`vo1X36`, reply `vo1X39`),
`counted` (`vo1X37`, reply `vo1X40`).

`replyBy` names who says a reply. The validator checks it as a person when it is not a speaker: the build session
checks `replyBy` accepts a key in `SPEAKERS` (Fold has never replied to a choice, so nothing has tested it yet). If it
does not, that is a one-line fix in the validator and the card, made with a test (section 15, step 2).

Finish: `{ mark: "volume-one:filed", page: [vo1X42, vo1X43] }`. The appointment letter follows from the mark
(section 8.2).

### 7.3 Every line

| Key | Who | Line |
| --- | --- | --- |
| `vo1FinaleTitle` | (title) | The Welcome Gate |
| `vo1X1` | narrator | Finale. In Which the Census Is Filed. |
| `vo1X2` | narrator | Four provinces had counted the newcomer, and the newcomer had counted them back. The Census Book was very nearly full of something. |
| `vo1X3` | narrator | On the Clerk's desk lay four leads: a postcard, a recipe card, a rubbing and a photograph. Every one of them said the same word. |
| `vo1X4` | the Clerk | Do sit down. I have laid out the leads. I have never laid out leads before. I bought a pin for it. |
| `vo1X5` | the Clerk | The Atoll, the Hills, the Canton, the Dairy. Four places, one word. Onward. Every time, onward. |
| `vo1X6` | the Clerk | Onward from all four is the edge of the map. And at the edge of the map there is only the Welcome Gate. |
| `vo1X7` | the Clerk | The Courier came in this morning, very calm, which is never a good sign. The old bicycle at the gatehouse has company. |
| `vo1X8` | narrator | By the gatehouse, beside the old bicycle and its sign, leaned a second bicycle, much mended, and a man sat counting cars. |
| `vo1X9` | stranger | Two thousand and six! A blue one! Hello. Are you a car? No. A person. Even better. People are harder to count. |
| `vo1X10` | stranger | I could walk straight in. Nobody would stop me. But I'd like to be counted coming home, and the register can't count me. |
| `vo1X11` | stranger | It says my appointment is void while the Census is unfinished. Fair. Each time I finished a province, another turned up. |
| `vo1X12` | stranger | So I went to count that one. And the next. It was wonderful. I'm not a bit sorry. Two thousand and seven! Red! |
| `vo1X13` | (choice) | Are you P.? |
| `vo1X14` | (choice) | Back presently, then? |
| `vo1X15` | (choice) | You are very hard to catch up with |
| `vo1X16` | stranger (reply) | I am! Or I was. I've been P. so long I'd have to look up the rest. It's written down somewhere. Most things are. |
| `vo1X17` | stranger (reply) | Presently! Yes. I did say that. It's a very elastic word. I've been stretching it for some time. |
| `vo1X18` | stranger (reply) | Am I? I'm always just over the next hill. It's a lovely place to be. You'd like it. You've been following me there. |
| `vo1X19` | stranger (after) | The old bicycle? My spare. I left it here so I'd remember to come back. It worked. It took a while, but it worked. |
| `vo1X20` | narrator (after) | The newcomer had come a very long way to find someone who had never once been lost. All that was missing was the paperwork. |
| `vo1X21` | the Clerk | He is at the Gate? Then we file. Puttington and four provinces, counted. A census is finished when it is filed. |
| `vo1X22` | narrator | At this point there was a knock, which, as usual, arrived slightly before the person knocking. |
| `vo1X23` | Fold | Inspector Fold, Office of Tidiness. Further to my previous visits, I am here to archive the Census, an unfinished matter. |
| `vo1X24` | the Clerk | For once you are a moment late, Inspector. It is being filed. Now. By the Enumerator. |
| `vo1X25` | narrator | The newcomer brought the stamp down. CENSUS FILED. The ink was the colour of a matter concluded. |
| `vo1X26` | Fold | Filed. Then it is finished, and then it is tidy, and then I have nothing to archive but my notice of intent to archive it. |
| `vo1X27` | Fold | Which is now the only unfinished matter in the building. I shall have to archive it myself, and leave with it. Good day. |
| `vo1X28` | the Clerk | He will be back, with a new box. Be it known, by Decree of the Realm, that the Census is filed. I may need to sit down. |
| `vo1X29` | narrator | The register at the gatehouse read the filing twice, as registers do, and then counted him in with a small, satisfied click. |
| `vo1X30` | Peregrine | In! Counted! Hello, Puttlandia. You've grown. Is that the old book? May I? I always meant to finish the first page. |
| `vo1X31` | narrator | He opened the Census Book at its first page, which had been stuck to the second since the founding, and smoothed it flat. |
| `vo1X32` | Peregrine | There. “Enumerator: Peregrine Tally.” That's the rest of me. I knew it was written down somewhere. |
| `vo1X33` | Peregrine | I could go on. There's always another hill. But I've counted a great many. I'd like to sit somewhere and count the evenings. |
| `vo1X34` | Peregrine | So here: my satchel. It's rather full. You'll empty it and fill it again. That's the job. You go. I'll keep count from home. |
| `vo1X35` | (choice) | Welcome home |
| `vo1X36` | (choice) | Where will you live? |
| `vo1X37` | (choice) | You've been counted |
| `vo1X38` | Peregrine (reply) | Home! I'd forgotten the word came with a place attached. Puttington, then. Somewhere near something odd. |
| `vo1X39` | Peregrine (reply) | Somewhere by the rocket, I think. It reminds me of the Dairy. The Dairy, sadly, no longer agrees with me. Dairy rarely does. |
| `vo1X40` | Peregrine (reply) | Counted! At last. One. A good number. Write it down before I wander off again. I won't. But write it down. |
| `vo1X41` | narrator (after) | And so the first enumerator came home, and the newcomer stopped being new. |
| `vo1X42` | narrator (closing) | Peregrine Tally moved into the toy rocket on the Big Loop, because it reminded him of the moon, and because nobody else had asked. |
| `vo1X43` | narrator (closing) | The Census was filed. The Crown, which reads almost nothing, read it. And the Enumerator to the Crown was made Enumerator of the Realm. |

| Key | Docket line |
| --- | --- |
| `vo1D43` | Call in at the Records Office. The Clerk has laid something out. |
| `vo1D44` | Go to the Welcome Gate. |
| `vo1D45` | Take the news to the Records Office. |
| `vo1D46` | Take the filed Census to the Welcome Gate. |

| Key | Who | Words |
| --- | --- | --- |
| `speakerStranger` | (card name) | A man counting cars |
| `speakerPeregrine` | (card name) | Peregrine Tally |

### 7.4 The choices, and what they change

Both finale choices change their reply and the Census Book's frontispiece margin (section 10.2: "First words at the
Gate: 'Back presently, then?'"). Nothing else. The finale has no side to take and no one to cool: it is the volume's
warm landing.

### 7.5 The finale's key screens (canvas row 2 and 3)

| Board | What it shows |
| --- | --- |
| `FinLeads` | The Records Office scene card over the counter: the four leads pinned to a cork strip above the Clerk's lines |
| `FinGate` | The Welcome Gate on the map, dimmed behind; the scene card with the stranger's line and the three choices; the two bicycles drawn in the card's header strip |
| `FinFile` | The filing: the Clerk's card, then the CENSUS FILED stamp coming down on the docket (the stamp moment's end frame), Fold's archive box beside it |
| `FinPage` | The first page smoothed flat: "Enumerator: Peregrine Tally", tally columns, the newcomer's line beneath |
| `FinSatchel` | The handover: the satchel on the card, the reply, then the closing page |
| `FinAppoint` | The Crown's Letters of Appointment: Enumerator of the Realm (the promotion letter's look, section 9.1) |
| `FinDeskGate`, `FinDeskFile` | The gate and the filing on a computer: the scene card as the docked 420 px panel, the map or the Records Office behind. **Superseded (C17, 2026-11-15):** a landscape card (`DeskCard`) over the map or the Records Office |

### 7.6 States around the finale

- **Not yet**: until all four chapters are done, nothing of the finale shows. The gatehouse has only the old bicycle
  and its sign (section 8.3).
- **Coming back after weeks**: the Docket holds the finale's step; the slip (While You Were Out) adds nothing new for
  it. Every scene can be read in any session, in any weather.
- **No signal**: the finale is all local; nothing waits on the network. Polyfork faces fall back to the plain tile.
- **Two devices**: progress is quest progress, joined as every quest's is (the later step wins; a step is never done
  twice). The mark, the stamp, the letter, the satchel and the keepsake are all worked out from the record.
- **Flag off**: nothing. The Legation's dialog is exactly as today.

## 8. Afterwards

### 8.1 What changes for the player who finishes Volume One

| What | How | Where it shows |
| --- | --- | --- |
| **The title**: Enumerator of the Realm | An appointment line on the passport's data page, under the Grade title ("Appointment: Enumerator of the Realm"), from the `volume-one:filed` mark | The passport's data page (`passport.data`, which replaced `passport.front` on 2026-11-16) |
| **The narrator's word**: "the Enumerator" | Every narrator line written after Volume One uses the title, never "the newcomer". Volume One's own lines stay as written (a reread of the volume reads as it did) | Later chapters and volumes |
| **Peregrine at home** | His door, a lit window and his bicycle by the rocket's pedestal, through the lens, for this player only (`volume-one.md` 3a). Tapping the rocket opens a small card with one of his lines, by the town's own rotation (section 8.4) | Puttington's Big Loop |
| **The Gate** | The spare bicycle and its sign leave the gatehouse for this player; it now leans by the rocket | The map, the Big Loop |
| **The satchel** | Worn by the player's citizen: in town, on the map's car door (a strap over the seat), in the ace celebration, in garden photos | Everywhere the citizen is drawn |
| **The Census Book** | Filed: the first page restored, the Leads filed, the last page stamped, a new blank folio waiting (section 10) | The passport |
| **The one who welcomes** | When a province arrives each month, the Enumerator may meet its delegate at the Welcome Gate; when a Chronicle resident moves into Puttington, the Enumerator may welcome them. Both optional, neither expires. **Designed by milestone 7** (dealt monthly chapters); this design only names the hook: the `volume-one:filed` mark | The Gate, the town |

### 8.2 The appointment letter

The finale's mark sends the Crown's **Letters of Appointment** to the Post Office: the promotion letter's look
(section 9.1) with the appointment in place of a grade, and the Clerk's compliments slip clipped to it. It is derived
from the mark like a promotion letter is from the grade (section 9.3), id `appointment:volume-one`.

| Key | Words |
| --- | --- |
| `apptHeading` | Letters of Appointment |
| `apptTo` | To {name}, Enumerator to the Crown |
| `apptBody` | By command of the Crown, and on the evidence of a Census filed, you are hereby appointed Enumerator of the Realm. The Realm has looked into it and finds that it is, on the whole, counted. |
| `apptDuties` | Duties: to count whoever arrives, to welcome them while counting, and to keep the satchel full of the right sort of paper. |
| `apptRule` | This appointment does not expire, need renewing or come with a hat. |
| `apptSlip` | (the Clerk's slip, handwritten) With compliments. I have made a folder called “Done”. It has one thing in it. I keep looking at it. The Clerk. |
| `apptFile` | File it in the passport |

### 8.3 Before and after at the Welcome Gate

- **The spare bicycle and its sign** ("Gone to count something. Back presently.") are the prologue's hint, at the
  gatehouse since scene 7. They are not built yet (no bicycle on the map today). **They are shared world flavour, seen
  by everyone, with or without the layer** (it is a sign on a bicycle; it promises nothing). So it
  is a change to the map on main's side: a bicycle model from the Polyfork catalogue (found at build time, never copied
  in) and a small sign, beside the gatehouse in `src/game/overworld/constants.js`'s Border Crossing set, with the
  map engine's fixtures recorded again on purpose. Its words are the map's (`strings.js`, main's block), never the
  layer's.
- **The second, mended bicycle and Peregrine** stand there only for this player, while the finale's `gate` and `home`
  steps are open (the player's own view).
- **After the finale**, for this player, both bicycles leave the gatehouse: the spare by the rocket, the mended one
  with him. A world view filter can take the gatehouse's bicycle away (it is a filter); drawing one by the rocket is an
  addition through the lens, as his door and window are (`volume-one.md` 3a's build check).

### 8.4 Peregrine, visited (his story has ended)

He can be visited; no thread is kept going (`volume-one.md` 1, owner, 2026-11-07). Tapping the rocket's door gives a
card with one line, picked by the day from a short list that never runs a story, and **one letter**, a week after the
finale, then no more: the old adventurer's last letter home, written by someone who has finished
his travels and is glad of it. Its gift is the pencil, already on the windowsill; the letter only gives it his
blessing.

| Key | Line |
| --- | --- |
| `pereHome1` | Evening forty-one since I came home. A good one. The fountain was in excellent form. |
| `pereHome2` | I counted the Big Loop this morning. Twelve oddities. Thirteen if you count me. Some days I do. |
| `pereHome3` | The rocket's very comfortable. It's never been anywhere either. We get on. |
| `pereHome4` | Don't let me keep you. There's someone new at the Gate, I expect. There usually is. |
| `pereHome5` | I've stopped counting cars. I count the evenings now. Fewer of them, and each one longer. |
| `pereLetter` | (a week after the finale, from the rocket) Dear Enumerator, I am writing to say that I have nothing to report, which is the first time in forty years, and I find I like it very much. I have unpacked. The rocket has a kettle now. I have begun writing it all down, though it comes out mostly as numbers. The evenings are coming along nicely, one at a time. I hope the satchel is heavy and the roads are long. Don't come back too often; come back when there is a story. Yours, from home at last, P. Tally. P.S. Keep the pencil. It knows the way, and I shan't be needing it where I'm sitting. |

The letter is the one thing here the engine does not do yet: a letter from a speaker who is not in the people registry.
The cheapest honest route is to derive it like the appointment letter (from the mark and seven days), in `letters.js`,
not through a quest's `finish.letter` (section 15, step 9).

## 9. Promotion letters

### 9.1 The look: a commission from the Crown

Who would do this in the real world: a government office sending letters patent, a commission, a warrant. What they
hold: a long official envelope "On the Crown's Service" with a franking mark; heavy laid paper with a deckle edge,
folded in three; a blind-embossed crest; the title set in a serif in capitals; a gold-foil seal with two ribbon
tails, the same seal as the passport's grade seal; a typed schedule, as if from the Office's typewriter; a postal order
for the coin bonus, perforated, to tear off; a signature in ink.

- **Materials and palette**: paper `#FFF8E7` with a laid-line texture and the lip `#E4DCC6`; ink `#1F1B4D`; the seal
  sun `#FFC533` with lip `#D99700` and pink `#CC2A5C` ribbon tails; the postal order in mint `#BDF0DC` with `#087A56`
  print (the colour of money orders, and of the Post Office's own counter); sepia `#6B4A2B` for the typed schedule's
  rule lines.
- **Type**: Newsreader for the letter (capitals for the title), Courier Prime for the schedule, the serial and the
  postal order, Caveat for the signature and the postscript in the margin, DynaPuff only on the game's own key.
- **The signature gesture**: the letter unfolds from its thirds (the creases stay faintly), then the postal order is
  **torn off along its perforation** to collect the coins: the tear is the button (a real button underneath, 44 px
  tall, labelled "Tear off the postal order: {n} coins"). In calm mode the letter is already open and the stub is
  already torn, the coins counted in.
- **Sound and buzz**: the paper's unfold (a soft, short rustle of filtered noise, two beats), the tear (a quick
  crisp noise sweep) with one short buzz, the coin chime the shop already uses. Silent with sound off.
- **One joke per letter**, in the postscript; none in the schedule (it says exactly what opens, from the Unlocks
  table, so it never promises a rule the game does not keep).
- **The frame**: the letter sits over the Post Office, dimmed; the round close key top right, the one gold key under
  the letter: "File it in the passport". A computer gets the same letter, larger, beside the passport's data page
  showing the seal it updates.

### 9.2 Three letters, in full

Every letter: the envelope (`promoEnvelope` "On the Crown's Service", `promoFrank` "Office of Grades and Titles ·
Puttington"), the heading `promoHeading` "By command of the Crown", the addressee `promoTo` "To {name}", the body, the
schedule `promoSchedule` "This grade entitles the holder to:", one row per thing the Unlocks table opens at that grade
(`promoOpens_<id>`), the postal order (`promoOrder` "Postal order. Pay the bearer {n} coins", `promoOrderTear` "Tear
here"), the signature `promoSigned` "For the Office of Grades and Titles" with the printed `promoSignedBy` "The
Under-Clerk, who has asked not to be named", and the postscript.

**Grade 3: Junior Clerk of the Green** (an early grade; opens the second wallet sleeve; bonus 100)

| Key | Words |
| --- | --- |
| `promoTitle3` | Junior Clerk of the Green |
| `promoBody3` | The Office of Grades and Titles is pleased to inform you that you have been promoted to Grade 3, and are henceforth Junior Clerk of the Green. The Office has checked, and the green does not mind. |
| `promoOpens_wallet_2` | A second sleeve in the permit wallet |
| `promoPs3` | A Junior Clerk may now be asked for directions. You are not obliged to know them. |

**Grade 10: Undersecretary for Windmills** (a second charge on every dispensation; level 3 of any car part; bonus 200)

| Key | Words |
| --- | --- |
| `promoTitle10` | Undersecretary for Windmills |
| `promoBody10` | The Office is delighted to inform you that you have reached Grade 10, and are appointed Undersecretary for Windmills. You will not be required to do anything about windmills. Windmill Canton has been told, and asks us to say it is managing very well on its own. |
| `promoOpens_charges_2` | A second charge, each day, on every dispensation |
| `promoOpens_car_level-3` | The third level of every part, at the Garage's parts bench |
| `promoPs10` | Undersecretaries are entitled to a slightly firmer handshake. Use it sparingly. |

**Grade 20: Keeper of the Royal Scorecard** (a third charge on every dispensation; bonus 300)

| Key | Words |
| --- | --- |
| `promoTitle20` | Keeper of the Royal Scorecard |
| `promoBody20` | The Office has the honour to inform you that you have reached Grade 20, and are appointed Keeper of the Royal Scorecard. The Royal Scorecard is kept in a drawer at the Records Office. It is blank, and always has been. Keeping it so is the whole of the honour, and the Crown can think of nobody it would rather trust with nothing. |
| `promoOpens_charges_3` | A third charge, each day, on every dispensation |
| `promoPs20` | You may now sign your letters “Keeper”. Several Keepers do. Nobody has ever asked them what of. |

### 9.3 The rule for every other grade

- **Every grade reached has a letter**, worked out from the Grade track, never stored: id `grade:<n>`, waiting at the
  Post Office with the pink dot from the moment the grade is reached. Read letters are kept in the read list
  (`readLetter`), as every letter is. Never on a hole, never over a result sheet: it waits for the Post Office
  (rpg-design 5.3, 5.4).
- **A title grade gets a Commission** (the full letter above): Grades 3, 5, 8, 10, 15, 20, 25, 30, and every new term
  (40, 50, ...). Each has its own body and postscript; the rest are written in the same pattern from these
  occasions:

  | Grade | Title | The body's one turn | Postscript |
  | --- | --- | --- | --- |
  | 5 | Licensed Scorekeeper | You may now keep score officially, which is the same as keeping it, with a licence | The licence is for keeping score, not for disputing it. Disputes need a separate licence, which nobody has |
  | 8 | Assistant Registrar of Fairways | Every fairway in the Realm is now, in some small way, your concern. They have been told to behave | You will hear about it if a fairway misbehaves. You will not be able to do anything. That is the job |
  | 15 | Deputy Commissioner of Par | Par will now consult you, informally, on matters it has already decided | Par has asked us to say it is not personal |
  | 25 | Minister Without Portfolio | The Ministry looked for a portfolio for you and could not find one it thought good enough | A portfolio may be issued later. Nobody in the history of the post has asked for one |
  | 30 | Minister of Putting | The highest post in the Ministry. It comes with an office, which is the Records Office, which is the Clerk's | The Clerk has moved a chair for you. It is the good chair. Do not tell the Clerk we told you |
  | 40, 50, ... | Minister of Putting, {n} term | Re-appointed unopposed, there being no election, nor any wish for one | Each term the chair is moved a little closer to the window |

- **Every other grade gets a Note of Promotion**: the same paper, folded once, no seal, the heading `promoNoteHeading`
  "Note of Promotion", one sentence (`promoNoteBody` "You have reached Grade {n}. Your title is unchanged, which the
  Office regards as a sign of stability."), the schedule if anything opens at that grade, the postal order, and a
  postscript dealt from a pool of 24 (`promoNotePs1` to `promoNotePs24`), seeded by the grade, so no two notes in a
  row share one and everyone's Grade 7 note reads the same. The pool, in the Ministry's voice (never cheeky):

  1. The Office notes your progress and has filed it under "progress".
  2. A copy of this note has been sent to nobody, in case.
  3. The Office would like to say well done. It has said so now.
  4. Please do not reply. The Office has no tray for replies.
  5. This note was typed twice. The first one was too enthusiastic.
  6. Your previous grade has been archived with honours.
  7. The Office's typewriter sends its regards. It has a sticky "e".
  8. No action is required. The Office simply wished to write.
  9. You are now further along than you were. The Office checked.
  10. Should you lose this note, another will not be issued, but you will still be the grade.
  11. The Under-Clerk signed this standing up, out of respect.
  12. Kept on file: one grade, slightly used, in good order.
  13. The Office regrets it has no hat to give you. It looked.
  14. This note is valid in light drizzle and on alternate Tuesdays.
  15. The Office has updated its records. The records were thrilled.
  16. A small cheer went up in the filing room. It was the Under-Clerk.
  17. Congratulations are enclosed. They are the words above.
  18. The Office reminds you that grades go up and never down. It finds this very restful.
  19. Your seal has been polished. You may not have noticed. It has.
  20. This is the Office's favourite kind of letter to write.
  21. The Ministry has been informed. It has asked to be informed again later.
  22. One more grade in the ledger. The ledger is very proud of you.
  23. The Office advises a cup of tea. This is not an entitlement, only advice.
  24. Filed, stamped and sent. In that order, for once.

- **Several grades at once** (a chapter's merit and a run of holes landing on the same day, or coming back after
  weeks): **one letter**, for the highest grade reached since the last letter was opened. Its schedule lists
  everything opened at every grade in between; its postal order pays every grade's bonus, each its own claim, so
  nothing is paid twice and nothing is skipped. A Commission if any grade crossed is a title grade (the highest such
  title), otherwise a Note.
- **The coin bonus** is `promotionBonus(grade)` (`rpg-m3`'s `src/rpg/unlocks.js`: 100, plus 100 for each ten grades),
  paid once per grade as a claim (`promotion:<n>`), written when the postal order is torn (or when the letter is filed without tearing), from a new claim source, counted by the wallet from the shop's
  opening like every claim. Before the shop opens, the order reads "Cashable when the Pro Shop opens on 23 November".
- **What opens** is read from the Unlocks table (`nextGradeOpens` and the rows at each grade): the letter never says
  anything the table does not, and a grade that opens nothing says so: `promoNothing` "Nothing new opens at this grade.
  The Office has enclosed a postal order by way of apology."
- **The seal**: the passport's grade seal shows the grade as soon as it is reached; the letter is the occasion, not
  the gate.
- **Two devices**: letters are derived from the grade, and grades from the joined Ledger, so both devices show the same
  letter; read on one, read on both once joined. Claims join as claims do.
- **Flag off**: no letters.

## 10. The Census Book, complete

### 10.1 The look (continuing row 11 of the main canvas)

A leather ledger with a stitched spine, ruled pages, a red margin line and a ribbon (built:
`src/rpg/ui/Census.jsx`). What finishing it adds, as a census-taker's real ledger would carry at the end of its
count: a restored first page in faded ink, a **Leads** page with four things pinned or held in photo corners, margin
notes in two hands (the Clerk's neat pen blue `#2A3F8F`; P.'s faded pencil, sepia `#6B4A2B`), a last page with the
filing stamp and the date, a gilt word tooled on the cover, and **blank ruled pages after it**, because the census goes
on. The signature gesture is the page turn (built), with one new one: on the first opening after the finale, the
cover's gilt "FILED" catches the light once.

### 10.2 Its pages, in order, once Volume One is done

| Page | What it holds |
| --- | --- |
| **The cover** | Brown leather, "THE CENSUS OF PUTTLANDIA" tooled in gilt, and, after the finale, "FILED" beneath it with the year |
| **The first page** (new; shown once the finale is done) | The founding page, restored: "Census of the Realm of Puttlandia, begun at the Founding", "Enumerator: Peregrine Tally" in faded copperplate, columns of tally marks, the margin note "Back presently. P." Beneath, in the player's hand: "Continued by {name}, Enumerator of the Realm". The finale's margin: "First words at the Gate: '...'" |
| **The Leads** (new; from the first trace) | Four places for the four leads: the postcard (Atoll), the recipe card (Fondant), the rubbing (Canton), the photograph (Dairy). Each found one is pinned with its lead line typed under it; each not found yet is an empty photo-corner pair. With three found, the Clerk's margin note: "Three leads, all onward. Onward from here is the Welcome Gate." After the finale, a pink FILED stamp across the page |
| **The Enumerator's page** (built) | Knack lines and contents. The contents now reads: Leads, Puttington, the four provinces, then "Filed", with the counted date beside each |
| **A folio per place** (built, now complete) | The pen sketch, the custom in a line, the crest for Standing, Persons Enumerated with a ribbon per friendship step, postcards in photo corners, and the chapter's stamp. New on each founding folio: P.'s margin note in faded pencil (below) and the player's choice as the Clerk's margin note |
| **The last page** (new; after the finale) | "CENSUS FILED", the day, the Clerk's signature and the Office of Tidiness's own archive ticket, stamped VOID and initialled F. |
| **Blank folios** | One blank folio ruled and waiting after the last page: "Folio {n}. Not yet counted." The next province to arrive fills it, and another blank appears behind it |

**P.'s margin notes** (`censusPNote_<province>`, faded pencil, shown once that province is counted):

| Province | Note |
| --- | --- |
| Puttington | Back presently. P. (built, the prologue's) |
| Pink-Beak Atoll | Flamingos: 206 and one float. |
| Fondant Hills | Sprinkles: 1,412. Twice. |
| Windmill Canton | Waited for wind: 311 turns. |
| Lunar Dairy | Cows: 3. Stars: yes. |

**The player's choices, as the Clerk's margin notes** (`censusChose_<quest>_<choice>`): Atoll "Named: Pinkerton." /
"Named: Lady Lagoon." / "Named: Number Two Hundred and Seven."; Fondant "Verdict: the sponge." / "Verdict: the
gingerbread." / "Verdict: halves (footnote seven)."; Canton "The great mill: freed with grease and a firm word." /
"...freed by asking nicely." and "Time declared: lunchtime." / "...ten past something." / "...now."; Dairy "The
twelfth verse begins: '{line}'."; the finale "First words at the Gate: '{line}'." All read from the quest's `c`, never
stored again.

### 10.3 States

- **Before the finale**: the first page is not there (the book opens on the Leads once there is a lead, otherwise on the Enumerator's page, as built); the Leads
  page fills as traces are read; folios fill as chapters finish; a founding province not yet begun shows its blank
  folio with "Ask for the {greeter}." (section 2.2).
- **Long after**: new provinces' folios join in the order they count the player; the volume's pages never change again.
- **Two devices**: everything is worked out from the record (marks, choices, friendships), so both show the same book.
- **Every player**: the reading order is the page order; each pinned lead is an image with its lead line as its
  label; P.'s and the Clerk's notes are text, read after the folio's persons; high contrast swaps ink and paper and
  drops the paper textures; large text lets a folio scroll inside the page rather than shrink; the page-turn keys are
  44 px at the bottom, reachable by either thumb.
- **Flag off**: no book.

### 10.4 The Census Book screens (canvas row 5)

`CensusCover` (closed, filed), `CensusFirst` (the restored first page), `CensusLeads` (the Leads, filed: the book's second page, so on a computer the first page and the Leads are one spread),
`CensusFolio` (Fondant Hills complete), `CensusLast` (the filed last page and the blank folio behind), and
`CensusDesk` (a computer: the first page and the Leads as a spread).

## 11. Read-through notes: where the writing rules bite

rpg-design 10.5 and `docs/compendium.md` 2.3 and 2.4, against every line above. Every bubble line (an offer, a step's
`say`) was checked at 130 characters or fewer (`MAX_LINE_LENGTH`) and against the blocklist (`BLOCKLIST` in
`src/dialogue/voice.js`); scene lines, pages and letters are not bubbles, but were kept to the same length where they
are spoken, so the card reads the same in every chapter.

1. **The narrator is never cheeky.** Kept. The narrator's jokes are deadpan ("which is the only time cows keep").
   "Very slightly sticky" and "seemed to weigh a little less" are the pages' running gag: each blank page is in the
   province's character.
2. **Townsfolk may be cheeky once in their set.** No chapter line is cheeky: none needs to be, and each chapter's
   people are new to the player. If the owner wants one per chapter, candidates that work as clean golf jokes and stay
   in character: the Sponge Champion "My sponge has never needed a handicap." (prickly), the West Miller "Grease and a
   firm grip. Same as my putting." (prickly), the Moon Farmer "Primrose has a very short putt to the barn and still
   takes the long way." (prickly). None for anyone who could read as a child.
3. **The Stargazer and the student are never cheeky.** The Stargazer (a student's body, `clean`) has no line in the
   Dairy's chapter; the hint line built earlier stays as it is.
4. **Never about the player.** No line comments on the player, their body or their name. The cooled finalist's
   coolness is in tone only, from milestone 3's Regard; no line needles the player (the needling rule is milestone 6).
5. **Nothing that feels like immigration enforcement.** The finale is where this bites hardest: a man who cannot be
   "signed in" at a gate. It is written so nobody stops him: "I could walk straight in. Nobody would stop
   me. But I'd like to be counted coming home." The register is a book of arrivals for welcoming people, the trouble
   is a census's paperwork, and he waits because he wants to be counted, by choice and happily. No line says "allowed",
   "admitted", "entry", "refused" or "papers" about him. The Gate is "the Welcome Gate" everywhere; the gatehouse,
   never a booth or a checkpoint.
6. **No romance.** "Clover will think it is about her. It is, now." is fondness for a cow. "I could shake the brake by
   the hand" replaced a draft that kissed it.
7. **No alcohol.** The Milk Bar's "whole, half and moon" is milk; the Clubhouse is pie.
8. **Peregrine's intolerance is comedy, never sympathy** ("The Dairy, sadly, no longer agrees with me. Dairy rarely
   does."), said once, as a joke at his own expense, and only if the player asks where he will live.
9. **Fold always loses and is never humiliated.** Each interlude ends with him leaving with a formula ("Good day"),
   his dignity intact; the town wins by shrugging, never by mocking him. In the finale he archives his own notice and
   leaves with it: undone by his own paperwork, as the canon has it.
10. **Never promise a rule the game does not implement.** The letters' schedules read only the Unlocks table; the
    appointment's "does not expire, need renewing or come with a hat" is true; nothing says a choice changes more than
    it does.
11. **Every chapter works for a player who never putts.** No step waits for `round.finished`; each custom is a
    one-thumb game designed to be played by someone who never putts (m3b's rule).
12. **The budget** (`docs/compendium.md` 5: 20 to 40 minutes a chapter). Fondant: about 600 words to read, 10 steps,
    two drives on foot in the district and one to Puttington, plus the bake (under two minutes): about 25 minutes.
    Canton: about 620 words, 9 steps: about 25 minutes. Dairy: about 560 words, 6 steps: about 20 minutes. The
    finale: about 820 words, 4 steps, two trips to the Gate: about 15 to 20 minutes.
13. **Stories end when they end.** Peregrine's story closes at the Gate. The rocket's lines say nothing new about him
    and his one letter says he has nothing to report. No new thread is opened for him.
14. **Any order.** Read in all 24 orders of the four chapters: no line assumes another chapter is done. The Clerk's
    readings say "the edge of the map" in each; only the Dairy's names the Welcome Gate, and it reads as a guess
    ("as far as the Ministry knows"), so it lands whether the Dairy is the first chapter or the last.
15. **Fit and tone, culturally.** Nothing ceremonial or sacred: a bake, a windmill clock and a cow song are village
    customs of the game's own invention. No real holiday, no real rite.

## 12. Decisions

Settled by the owner on 2026-11-14 and written into the sections above:

1. **The three new chapters open when the player says hello to the province's greeter** (`start: "talk"`), so the
   Docket is never filled by four chapters at once (section 2.1).
2. **How a custom went changes the game's own end card, and the chapter's next scene answers it** with the engine
   addition of section 1.1: the first line after each custom (`vo1F13` and `vo1F35`, `vo1W9` and `vo1W30`, `vo1L16`
   and `vo1L25`).
3. **Everyone sees the spare bicycle and its sign** at the Welcome Gate, layer or not (section 8.3).
4. **One letter from Peregrine**, a week after the finale, then no more: the old traveller's last letter home
   (section 8.4).
5. **Fondant's verdict is a trade**: a side warms the winner and cools the other; halves changes nobody (section 3.4).
6. **The verdict is the only place the bake feud's side is taken**, once and for good; the Judging's ranking never
   takes a side. This replaces the third decision of `docs/design/m3b-customs.md` (section 8) for Fondant Hills
   (section 3.4; the change to that document is in section 13).

## 13. Proposed changes to the design doc

For `docs/volumes/volume-one.md`, quoted, with the section they belong to:

- Section 3, the finale, after "He is camped by the gatehouse": "He could walk straight in and nobody would stop him;
  he waits because he wants to be counted coming home, and the register cannot count him while the Census is
  unfinished (design m4, 2026-11-14)."
- Section 3, the handover: "The old bicycle at the gatehouse is his spare, left there so he would remember to come
  back. He travels on a second, much-mended one."
- Section 4, the clue map: "Any three of the four point to the Welcome Gate in the writing (each trace says onward,
  towards the edge of the map) and on the Census Book's Leads page (a margin note at three); the finale opens at four."
- Section 4, the bureaucrat's beats: "One interlude after each founding chapter, in any order: the Atoll's flamingos
  alphabetised (Records Office), the Gazette laminated (after Fondant Hills), the Big Loop renumbered (Post Office,
  after the Canton), the Clubhouse pie cut equal (after the Dairy)."
- Section 4b, rewards: "Fondant Hills, Windmill Canton and Lunar Dairy pay 400 each, the finale 500 (`QUEST_REWARDS`)."

*Applied to `m3b-customs.md` on 2026-11-14 (`docs/design/reconciliation.md` C1).* For `docs/design/m3b-customs.md`, section 2.4, replacing "Whichever of the two the player ranks higher is stored with
the custom (`c.feud`), so milestone 4 can play the consequences through Regard":

> "The order the player gives the two is stored with the custom (`c.feud`) for the Census Book's margin and the
> bakers' lines. It never takes a side: the chapter's verdict does (`docs/design/m4-volume-one.md`, section 3.4)."

and in its section 8, decision 3: "Ranking the feud's two bakes is flavour only; the side is taken at the chapter's
verdict (2026-11-14)."

For `docs/rpg-design.md`:

- Section 10, "As built" (once built): "Milestone 4: the three founding chapters start by talking to the province's
  greeter; the finale is given once all four are done; Fold's four interludes are given after each chapter."
- Section 5.3, after "A promotion is a letter from the Crown...": "Every grade has a letter, derived from the grade:
  a Commission at a title grade, a Note of Promotion otherwise; several grades at once make one letter for the
  highest; the postal order pays each grade's bonus once (design m4, section 9)."

## 14. Dependencies on milestone 3

Named, not designed here.

| Needs | From | Used for |
| --- | --- | --- |
| The `custom` step in the engine, storing the way as `c.custom` (`docs/design/m3b-customs.md` section 6); each custom reports `pastime.finished` with `pastime: "custom:<province>"` and its outcome | 3.8 (merged design) | The chapters' three `custom` steps, and the scene lines that answer them |
| The Judging's ranking of the two finalists is kept in `c.feud` and never takes a side; in a daily Judging it chooses only the bakers' pleased and grumbling lines | 3.8a | Section 3.4 |
| The Dairy's song may read the chapter's `verse` choice (`c.verse`) to show the player's first line; it never has to (not in the merged design: a small ask of the 3.8c build) | 3.8c | The twelfth verse |
| Each custom is started from its sign at the place, where the custodian speaks (`docs/design/m3b-customs.md` 1.1), while its chapter step is open, and is replayable after for its own sake | 3.8 | Discovery, replay |
| Regard takes the verdict as the side: the chapter reports `dialogue.chose { quest: "feud:fondant-bake", choice }`, `sponge`, `gingerbread` or `out` for halves; the first is final | 3.7 (merged design) | Section 3.4 |
| The person-scale story relation: a `STORY_RELATIONS` entry for the bake feud between `local:fondant-hills:sponge-champion` and `...:gingerbread-builder`, kind `rival`, for `volume-one` (the contract allows person-scale needs; check `tests/relations.test.js` reads that shape) | 3.7 with `src/lib/relations.js` | Keeping the cast's rivalry in step with the story |
| Papers counted from chapters finished; the frontier gate's dialog | 3.6 | Each chapter's papers |
| The Unlocks table, `nextGradeOpens`, `promotionBonus` | 3.1 (built on `rpg-m3`) | Promotion letters |
| The Catalogue's `keepsake` and `accessory` kinds and append-only ids | 3.2 and the economy | Keepsakes and the satchel |

## 15. BUILD PLAN

Built on `rpg-m4`, cut from `main` once milestone 3 has landed. Each step is its own commit with its tests;
`npm run test:fast`, lint and build at the end of each step; the full `npm test` once, before the milestone merges.

| # | Step | Touches | Tests |
| --- | --- | --- | --- |
| 1 | **The words**: every key in sections 3 to 10 (`vo1F*`, `vo1W*`, `vo1L*`, `vo1X*`, `vo1I*`, `vo1D18` to `vo1D50`, the titles, `speakerStranger`, `speakerPeregrine`, `appt*`, `pere*`, `promo*`, `census*` additions, the stamp words) as one `vo1`/`promo` block appended in `src/lib/strings.js` | `src/lib/strings.js` | The voice rules over every new line (`tests/rpg-quests.test.js` already runs them over quests; add the letters and the Census notes); bubble lines at 130 characters or fewer; no emoji; the blocklist |
| 2a | **The engine addition**: a scene line by an earlier choice (`by: { choice, lines }`, section 1.1), on the card and in the validator | `src/rpg/quests/engine.js` (`sceneAt` hands the choices), `validate.js`, `src/rpg/ui/Scene.jsx` | A line answers a choice step and a `custom` step; the plain `key` shows when nothing is stored; the validator refuses a later step, a step that stores no choice, an unknown choice id and a missing key; the existing quests' checks unchanged |
| 2 | **The quests as data**: `fondant`, `canton`, `dairy`, the four `fold-*` interludes and `finale` appended to `QUESTS`; `stranger` and `peregrine` appended to `SPEAKERS`; `QUEST_REWARDS` rows (fondant 400, canton 400, dairy 400, finale 500). If `replyBy` refuses a speaker key, the validator and `SceneCard` accept one | `src/rpg/quests/data.js`, `src/economy/sources.js`, perhaps `validate.js` | `validateQuest` passes for every quest; `tests/rpg-volume-one.test.js` plays each new chapter end to end, the customs stood in by a `pastime.finished` fact, each played both ways (`beautifully` and `charmingly`) to see both first lines; **all 24 orders** of the four chapters reach the finale; no step waits for `round.finished`; the Docket never holds more than three; every choice's branch reaches the end; the balance check with the new claims |
| 3 | **The Gate's scene host**: the Legation dialog gains `<Slot name="business.scene.world.legation" />` (main's side, empty with the flag off), and the Docket's place for a `world` scene opens the map at the Legation | `src/components/game/world/Legation.jsx`, `src/rpg/mount.js` (its own block), `src/rpg/ui/Docket.jsx` | The slot renders nothing with the flag off; the boundary test; a scene at `{ building: "legation", district: "world" }` plays in preview |
| 4 | **Finding the chapters**: the Census Book's blank founding folios with "Ask for the {greeter}"; the map card's endorsement slip (`world.card`); the Docket's quiet line; the pink dot on district signs for district scenes (`activitiesFor` with a `district`, drawn by the district's own cue) | `src/rpg/census.js`, `src/rpg/ui/Census.jsx`, `src/rpg/mount.js`, `src/routes/district.$districtId.jsx` (the cue only), `src/lib/activities.js` if a place needs a district field | A test per cue: shown while the chapter is unbegun and the prologue done, gone once begun; nothing with the flag off |
| 5 | **Marks, stamps and the scene card's picture line**: `COUNTED_BY_MARK` and `CHAPTER_STAMPS` rows for `fondant`, `canton`, `dairy`, `filed`; a scene line may carry a picture (the four leads, the photograph, the satchel), drawn from a named SVG in the layer, with a spoken label | `src/rpg/census.js`, `src/rpg/moments.js`, `src/rpg/ui/Scene.jsx` | `tests/moments.test.js`: one stamp per mark, joined across devices once; a picture line has a label; the validator refuses a picture name that does not exist |
| 6 | **Sides and the story relation**: the Fondant verdict as a side (with step 3.7's `regard.js`), the `STORY_RELATIONS` person-scale entry | `src/rpg/regard.js`, `src/lib/relations.js` | `tests/relations.test.js` holds the entry against `CAST.localTies`; a regard test: a side warms one and cools the other, halves neither, the verdict is final for the feud, a daily Judging's ranking never moves Regard, coolness fades, friendship steps never go down |
| 7 | **Keepsakes and the satchel**: Catalogue rows (append only) for the three keepsakes, the pencil and the satchel, granted once by each mark; the satchel drawn on the citizen through the lens (town, map, ace celebration, garden photos); the garden pieces for the keepsakes | `src/economy/catalogue.js`, `src/game/home-layout.js` (pieces), the citizen's drawing | Granted once per mark across two devices; never on sale; with the flag off nothing draws |
| 8 | **Promotion letters**: derived letters `grade:<n>` in `letters.js`; the Commission and the Note; the rollup for several grades; the postal order's claims (`promotion:<n>`, a new claim source); the screen | `src/rpg/letters.js`, `src/economy/sources.js`, `src/rpg/ui/` (a `Promotion.jsx`) | One letter per run of grades; every grade's bonus paid once across two devices; never during a round; the schedule matches the Unlocks table row for row; a grade that opens nothing says so; the balance check |
| 9 | **The appointment and afterwards**: the appointment letter from the `volume-one:filed` mark; the passport's appointment line; Peregrine's one letter at seven days; the spare bicycle and sign at the gatehouse for everyone (main's map, step 9 lands it as its own commit); the rocket's door, window and bicycle, the mended bicycle and Peregrine at the Gate, and the spare leaving the gatehouse for a player who has finished, through the lens and the player's view; the rocket's card with his lines | `src/rpg/letters.js`, `src/rpg/ui/Passport.jsx`, `src/rpg/view.js`, the town's lens drawing | The letter appears once, a week after; nothing at the rocket for a player who has not finished; the spare bicycle drawn with the flag off; the footprint test with the door and window; the engines' safety net (a deliberate change to what the town draws, recorded on purpose) |
| 10 | **The Census Book, complete**: the first page, the Leads page, P.'s and the Clerk's margin notes, the last page, the blank folio, the gilt on the cover | `src/rpg/census.js`, `src/rpg/ui/Census.jsx` | `tests/census.test.js`: the pages in order before and after the finale; notes from choices; the Leads' note at three; two devices give the same book |
| 11 | **Read through and played through**: the owner reads every line; testers play the four chapters and the finale at 390x844, 320x568 and 1280x800 without help; an independent review; the full `npm test`, lint and build | Nothing new | The release-candidate checks of `docs/rpg-milestones.md` 3a |

## 16. As built (on `rpg-m4`, merged as #193 on 2026-11-18)

Where the build differs from the sections above, and why. The sections above are left as designed.

| # | Section | As built |
| --- | --- | --- |
| B1 | 1, R4 | **No new `save.ministry` field and no new device-store key.** The day a Commission is filed lives in the read list as `promoted:<grade>@<day>`; the appointment and Peregrine's letter are `appointment:volume-one` and `peregrine:home` there too. Everything else is worked out from facts and marks the published game already keeps |
| B2 | 2.2, 4 | **Owner, 2026-11-17:** a founding custom opens only once its chapter reaches the custom step, and stays open after (`customOpen` in `src/rpg/customs/chapter.js`). Before that the custodian's sign says whom to ask |
| B3 | 7 | Holes, physics and the generator are untouched. The one change in the hole folder is the satchel on the citizen in `src/game/hole/celebration.js` (owner, 2026-11-17) |
| B4 | 8.3, 8.4, 15 step 9 | **Owner, 2026-11-17: Polyfork's models wherever they fit.** The spare bicycle and its sign stand at the Welcome Gate for everyone (`BORDER_MODELS` in `src/game/overworld/constants.js`); Peregrine and his mended bicycle are drawn lazily through `setBorderView` (`src/lib/border-view.js`). At the rocket, Polyfork's bicycle, lantern and letterbox stand in for the door and lit window, which are not built. The map's engine fixtures were re-recorded on purpose (owner-approved): only the world entries change |
| B5 | 9 | **Owner, 2026-11-17: the promotion fanfare, all four parts.** The Commission arrives wax-sealed with a fanfare; filing it presses the seal into the passport; the Gazette prints a Court Circular (a new boxed notice kind, `circular`, on main's side) for two days; townsfolk greet the new title through the offers hook. Each grade's bonus is its own claim, `promotion:<n>` (`PROMOTION_PAY`, grades 2 to 100). Before the Pro Shop opens, the postal order is held |
| B6 | 7, 15 step 7 | Keepsakes use Polyfork's survey flag (sail scrap), bottle (moon milk) and pencil (on the windowsill, an engine creation option so the home engine's fixture stands). The sprinkle jar is a stand-in until Polyfork has a sweet jar. The satchel is Polyfork's leather satchel, worn through `src/lib/citizen-wear.js` in town, the districts, the garden and the ace parade, not on the map's car door |
| B7 | Carried from 3 | Parts and gifts spent twice across devices are forgiven once with the same credit on every device (`src/rpg/forgive.js`): parts through a pseudo device block `forgiven`, produce by the basket's most. The founding provinces are in the Census from the start |
| B8 | 15 step 5 | The scene card's picture line was not built (optional). Grade 30's Records Office scene: built 2026-11-22 (quest `minister`, given at Grade 30 through the quests' context answering `grade:30`; the Clerk's four lines `minScene1` to `minScene4`, approved by the owner) |

| B9 | 9 | **Owner, 2026-11-18: no letter before the prologue is done** (`promotionWaiting`). The fanfare waits for the player's whole attention, as the rest of the layer does; the first letter then covers the grades climbed meanwhile |
| B10 | 9 | **Owner, 2026-11-18: a letter that covers several grades pays every bonus in it.** Each is its own earned claim. Checked against the shop: Grades 2 to 15 come to 2,000 coins (100 a grade to 9, 200 from 10), three to five days of a daily player's coins (400 to 700 a day, `docs/economy.md` 8), which buys a few typical items (1,000 each) or a car stat at level 2 (800), short of a showpiece (5,000). It moves pay earlier; it does not add any |
