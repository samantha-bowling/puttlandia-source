# Ministry Permits, milestone 3, step 3.8: the founding customs as little games

> **Reconciled 2026-11-14** with the other milestone designs in `docs/design/reconciliation.md`. Where this document
> and that one disagree, that one wins once the owner approves it.

A design session's document (2026-11-14), on branch `design-m3b`, for the owner's review. **Design only: no game
code.** The build session builds from what the owner approves, as steps 3.8a, 3.8b and 3.8c.

Canvas: **"Ministry Permits: the founding customs"** (a private design canvas). Rows:
the three look sheets first (`Main` is the Judging's), then one row per game (key moments at 390 by 844, the
interactive board `JudgPlay`, `TurnsPlay`, `SongPlay`, the computer at 1280 by 800, and the Judging's busiest screen
at 360 by 740), then the shared pieces (how a custom starts, a fee already paid, the Census Book strip, calm mode's
end frames). The owner's decisions are on the green sticky beside the look sheets. The 3D shots on the boards are drawings
standing in for the district engine: the session could not load Polyfork's models in a headless browser here, so the
build session checks each shot against the real district (`/district/<province>`).

Read against `main` at `7593dfb`: `docs/rpg-design-sessions.md`, `docs/rpg-milestones.md` (milestone 3 in detail,
3a, 3b), `docs/volumes/volume-one.md` (sections 4, 4a, 4b), `docs/founding-casts.md` (sections 2 to 4),
`src/lib/story-places.js` (`STORY_NEEDS`), `src/game/districts/fondant-hills.js`, `windmill-canton.js`,
`lunar-dairy.js`, `src/rpg/quests/data.js` and `engine.js`, `src/rpg/pastimes/deliveries.js`, `src/lib/facts.js`,
`src/economy/sources.js`, `docs/economy.md` (decision 10), and the main canvas's rows 10 to 12.

## 0. In one page

| | Fondant Hills | Windmill Canton | Lunar Dairy |
| --- | --- | --- | --- |
| **The game** | **The Judging**: test four bakes with the Head Judge's three forks, then pin a rosette on each | **Counting the Turns**: mark a tally each time a sail passes the peg; at the end, say what time it is | **The Song for the Cows**: sing with your thumb; each cow comes in for what she likes |
| **The job and its object** | A show judge: the judge's card, three silver forks on a linen napkin, satin rosettes | The Turn Counter: a mint cloth field book, a pencil, a brass peg with a bell | The Herd Singer: a lilac tune book on a music rest, a lantern, a pen line for your song |
| **Signature gesture** | Pinning the rosette | The fifth stroke across the gate of four | Drawing your melody along the stave |
| **Sound / buzz** | A fork's ting on china / a soft tap; the pin's thump | A sail's wooden creak and the peg's bell / a tick per tally, a double at each five | Your hum, following your thumb on a five-note scale / a tick per scale step |
| **Where** | The bandstand (`v1-fondant-bake`, hall, `judging`) | The great windmill (`v1-canton-windmills`, landmark, `windmills`) | The pasture and the milking green (`v1-dairy-pasture`, `v1-dairy-milking`) |
| **Who** | The Head Judge (custodian) | The Turn Counter (custodian) | The Herd Singer (custodian) |
| **Length** | 60 to 90 seconds | 75 seconds of counting, about 95 in all | Three verses, about 80 seconds in all |
| **Goes beautifully** | The card agrees with the bakes | The count is right, or near enough | All three cows in, or an encore |
| **Goes charmingly wrong** | The Gingerbread Upset, Sentiment Over Sponge, A Bold Reading, The Unanimous Shrug | A Generous Count, A Leisurely Count, The Pigeon Counted | Buttercup's Aria, Clover's Bassline, Primrose's Interval, The Quiet Night |
| **Worth replaying** | A new class every day; seven named verdicts to collect | The day's wind and weather; the book's pages fill; your turns join the Canton's count | Eleven verses, three a night; sing all eleven and the Singer sings the whole song with you |
| **Starts at** | The bandstand's own sign, then the Head Judge | The Turn Counter's chalkboard at the great mill, then the Turn Counter | The tin sign on the milking gate, then the Herd Singer |
| **Pays** | By how it went, once a day: 50 beautifully, 30 charmingly | The same | The same |
| **Records** | `pastime.finished { pastime: "custom:fondant-hills", outcome }`; the chapter step's `custom` choice; the record's `customs` | The same, `custom:windmill-canton` | The same, `custom:lunar-dairy` |

Each is one thumb, never failed, under two minutes, playable by someone who has never putted, and has an end frame
for calm mode. Both endings move the chapter on: the chapter reads which way it went, never whether it was "passed".

## 1. What every custom shares (the custom frame)

Three games, one frame, so each game's build is its own rules and its own object, not its own plumbing. Built once,
with whichever game is built first (section 7, step 0).

### 1.1 How a custom starts

- **In its chapter**: a step called by name, `custom: "<province>"`, at its story place. The chapter's scene card plays
  at the place (the custodian's lines, written in milestone 4), and its last key is the custom's own ("Take the
  forks", "Open the book", "Take the tune book"). The step is done when the custom reports its finish (1.4).
- **From a sign at the place, then the custodian** (owner, 2026-11-14): each custom has a sign where it happens, and
  tapping it starts a conversation with the custodian there, so the player sees that the custodian and the activity
  belong together.
  - **The signs.** Fondant Hills: the bandstand's own sign ("Where the village bake is judged"), already a business,
    with a show board on an easel by its steps. Windmill Canton: **the Turn Counter's chalkboard**, an A-frame board at
    the foot of the great mill facing the mill green; it is also where Canton Time is chalked (3.6). Lunar Dairy: a
    tin sign on the pasture's milking gate. Each shows as a sign pill like a business's ("The bake", "The Turn
    Counter's board", "The milking gate") with the layer on; with it off the props are plain scenery with blank faces
    and no pill, so nothing promises a custom that is not there.
  - **The walk and the conversation.** Tap the pill or the prop: the citizen walks to it, the district pauses, the
    camera takes the conversation shot on the custodian beside the sign (rpg-design 19.1), and the custodian's scene
    card (`SceneCard`) says the day's line: today's class, today's wind, tonight's cows ("Today's class is Anything
    Architectural. The forks are polished."). Two keys: the custom's own (**Take the forks**, **Open the book**,
    **Take the tune book**) and **Not today**. The object then rises under the same shot, and the custodian has the
    last word on the same card at the end (1.3).
  - **Tapping the custodian anywhere else** gives a line that points to the sign ("The bake is judged at the
    bandstand. The forks are waiting."), through `layerOffers`, so either way leads to the same place.
  - Before the chapter reaches its custom, the sign pill is not there and the custodian says only their everyday
    lines.
- **Never pushed**: no pop-up, no timer, no daily nag. The pink dot shows on the sign only while the chapter's custom
  step is open (as Deliveries' first parcel did), never for the daily replay.

### 1.2 The shot and the object

- **The shot**: the district pauses walking and the camera eases into the custom's shot (rpg-design 19.1, the
  conversation shot's language: in close, slightly low, the place filling the top half). The 3D does what only 3D
  can (the cakes on the bandstand table, the great mill's sails, the cows on the pasture); everything the player
  touches is the object over the lower part of the screen.
- **The object** rises from the bottom on a phone (the courier's clipboard's motion) and docks as a 420 px panel on
  the right on a computer (the main canvas's "On desktop" rule), the scene keeping the room on the left.
  **Superseded (owner, 2026-11-15; reconciliation C17):** on a computer the object is desktop first, a landscape card
  (`DeskCard`) or a wide board (`DeskBoard`) over the scene; the phone's motion is unchanged.
- **The game's frame stays**: the round close key top left, in the same place as every sheet ("Leave"), the coin
  chip top right. Leaving mid-custom loses nothing and records nothing; the custodian says a line ("The cakes will
  keep. Most of them.").
- **Cost**: one 3D scene the district already draws, plus a handful of models placed into it for the custom and
  removed after (section 6, `stage`). No full-screen effects over the 3D; the object is DOM, drawn once a frame only
  while something on it moves.

### 1.3 How a custom ends

Every custom ends the same three beats, each in its own object's dress:

1. **The verdict**: the moment the game resolves (the card read out, the time called, the gate latched).
2. **The name**: the outcome's name, printed on the object in its own type ("The Gingerbread Upset"), with one line
   from the custodian. A name not seen before gets a small "new" mark (the object's own, never a badge), and joins
   the collection.
3. **The fee**: written on the object by how it went (section 5): "Judge's fee: 50 coins" for a verdict that went
   beautifully, 30 for one that went charmingly; a later round the same day that goes better tops it up ("Topped up:
   20 coins"), and once the day's best is paid, "Today's fee is paid. Judge again for the love of it." Then one gold
   key: **Lovely**.

The first finish ever marks the custom's own object, never the visa page (owner, 2026-11-14,
`docs/design/reconciliation.md` C6: the province's one visa stamp is its chapter's): the rosette pinned on the province's
Census Book strip for Fondant Hills, the first gate of five inked in the field book for the Canton, the first bar of the
song written into the tune book for the Dairy.

### 1.4 What it records

- **The fact**: `reportFact("pastime.finished", { pastime: "custom:<province>", outcome: "<outcome id>" })`, the
  kind and fields that exist (`FACT_FIELDS["pastime.finished"]`). The Ledger counts it under its pastime.
- **The story mark**: the chapter's custom step stores **which way it went** as the step's choice
  (`c.custom = "beautifully" | "charmingly"`), so milestone 4's lines answer it with the engine's own
  `say: { choice: "custom", lines: { beautifully, charmingly } }`. Nothing new in the engine but the `custom` step
  field (section 6). Fondant Hills also stores who the player ranked higher of the feud's two bakers
  (`c.feud = "sponge" | "gingerbread"`), for the Census Book's margin and the bakers' lines. The ranking never takes a
  side: the chapter's verdict does (`docs/design/m4-volume-one.md` 3.4; reconciled, `docs/design/reconciliation.md` C1).
- **The record**: `save.ministry.customs`, one entry per province:
  `{ seen: ["ages", "upset", ...], day: "2026-11-20", n: 14, extra }`: outcomes seen (append, never removed), the
  last day played, how many times finished, and one small field of the custom's own (the Canton's turns counted, the
  Dairy's verses heard as a bit set). Sanitized and joined in `src/lib/ministry-record.js` with a test, in the same
  change: `seen` and `extra`'s bits join by union, `n` and the turns by the larger of the two (never summed, so two
  devices never count twice), `day` by the later.
- **Pay**: a day claim per custom (section 5), so a custom played on two devices on one day pays once.

### 1.5 Never failed, and never a score

- No timer the player can lose to. The Canton's 75 seconds and the Dairy's verses are the length of the thing, like
  a song's; nothing runs out on the player.
- No number for how well. The outcome is a name; the Canton's count is a time of day, the Dairy's result is who
  came in, and the Judging's is the card.
- Every outcome moves the chapter on, and every outcome pays the same.

### 1.6 Dealt by the day

Each day's content is dealt from a seed, `CUSTOM-<province>-<day>` through `createSeededRng`, so everyone judges the
same class, counts the same wind and sings the same verses on a day, like the daily hole. The play itself is the
player's own; the outcome is a pure function of the dealt day and what the player did, so the rules are testable
with recorded inputs.

## 2. Fondant Hills: The Judging

### 2.1 The look (canvas, `LookJudging`)

**The job**: a judge at a village show. **What they hold**: the judge's card on a board, three silver forks laid on
a linen napkin, a numbered tent card in front of each entry, a box of rosettes, a guest judge's sash.

| | |
| --- | --- |
| **Materials** | Heavy cream card with a deckled edge and pink ruled lines; white linen with a pink check border; silver forks with a little tarnish; pleated satin rosettes with forked tails; a paper doily under each cake |
| **Palette** | Paper `#FFF8E7`, the card's rules pink `#CC2A5C`, icing `#FFD6E5` (the district's), sun `#FFC533` for First, sky `#CFE6FF` for Second, mint `#BDF0DC` for Third, lilac `#E5DCFF` for Highly Commended; silver drawn in ink tints |
| **Type** | Newsreader for the card's print ("VILLAGE BAKE · CLASS 7"); Caveat for the judge's notes written as you test ("Springs back with dignity"); DynaPuff on the keys |
| **Signature gesture** | **Pinning the rosette**: it drops onto the entry's tent card, the pin goes in with a thump, the tails flutter once and settle |
| **Wear and the one joke** | A tiny jam fingerprint on the card's corner. The card's fine print: "Judges are reminded that the bandstand is for the band." |
| **Sound** | A fork's ting on china (two high partials, quick decay) for each test; a cloth thump and a small brass tick for the pin; a polite round of applause from the green at the verdict (the crowd sound at a third of its volume) |
| **Buzz** | 8 ms on each fork; `[14, 40, 20]` for the pin |

Why: it is the only one of the three in daylight, on cloth and card, with something to taste. The rosette is the car
show's too (rpg-design 13.1): **a shared object**, built once (section 6).

### 2.2 The rules, in a paragraph

Today's class (dealt from twelve: Victoria Sponge, Anything Architectural, Something Seasonal, The Tallest Thing,
Upside Down, and so on) has four entries on the bandstand table, each from a baker of the Hills. The Head Judge hands
over the three forks: **the Tasting Fork** (tap an entry: the judge's note for its flavour is written on your card),
**the Thinking Fork** (press and hold on an entry: it sinks under the fork; let go and it springs back, as far as it
springs), and **the Emergency Fork**, which wakes only when something happens to an entry (the meringue leans, the
gingerbread roof slides, a wasp lands): tap it and the entry is steadied. Every fork can be used on every entry, once.
Then you pin the four rosettes, First, Second, Third and Highly Commended: **every entry gets one**. The Head Judge
reads your card aloud and the Village Crier proclaims it. How it went is named by what you did (2.5).

### 2.3 How it feels, second to second

- **0 to 5 s**: the camera eases in over the bandstand's table, four cakes under the striped canopy; the napkin
  unrolls under the card and the three forks lie on it. The Head Judge: "One to taste, one to think, one for
  emergencies."
- **5 to 60 s**: pick an entry (tap its cake in the scene or its row on the card); it lifts a little on its stand.
  Tap **Taste**: ting, and a note writes itself in the entry's row in Caveat ("Bright. Lemon, then more lemon.").
  Hold **Think**: the cake squashes under the fork as long as you hold (a third of a second to a second and a half);
  let go: it springs back, high, middling or not at all, and a note says so ("Springs back with dignity", "Remains
  pressed. Thinking about it."). Somewhere in the minute the dealt emergency happens to one entry: it starts to
  lean, slide or buzz, and **Emergency** glows on the napkin; tap it and the entry is steadied ("Saved. The meringue
  is grateful."). If not, it settles somewhere funny ("The meringue has lain down. It looks comfortable.") and
  nothing is lost.
- **Any time**: the Award key is always there; testing is optional (The Unanimous Shrug is for anyone who skips it).
- **60 to 80 s**: the rosette box opens on the card. Tap an entry, then a rosette (or drag the rosette onto the
  cake): it pins. Tap a pinned one to take it back. Four pinned, the key turns gold: **Read the card**.
- **80 to 90 s**: the Head Judge reads, the Crier proclaims, applause, the name, the fee.

### 2.4 Its place in the chapter

The chapter's step at `v1-fondant-bake` (the bandstand). The cake-judging feud (volume-one 4): in the chapter's run
the class is always **Class 1, The Open Bake**, and two of the four entries are the Sponge Champion's sponge and the
Gingerbread Builder's house. The order the player gives the two is stored with the custom (`c.feud`) for the Census
Book's margin and the bakers' lines. It never takes a side: the chapter's verdict does (`docs/design/m4-volume-one.md`,
section 3.4).
The other two entries are dealt. Whatever the verdict, the Head Judge has something to say, and the trace (the old
recipe card with footnotes counting every sprinkle) is milestone 4's to place.

### 2.5 Outcomes (ids are stored: append only)

Each entry is dealt three things: a **flavour** (1 to 3, shown by the Tasting Fork's note), a **spring** (1 to 3,
shown by the Thinking Fork), and whether it is in the day's **emergency**. Its merit is flavour plus spring; the
dealt order breaks ties. Checked in this order, first match wins:

| Id | Name | When | Way | The Head Judge says (draft) |
| --- | --- | --- | --- | --- |
| `shrug` | The Unanimous Shrug | No fork used on any entry | charmingly | "Not a single fork lifted. Either a genius or a guest. The village has decided genius." |
| `upset` | The Gingerbread Upset | First goes to an architectural entry in a class that is not Anything Architectural | charmingly | "Gingerbread, first, in sponges. I will need to sit down. I will need a slice." |
| `sentiment` | Sentiment Over Sponge | First goes to the entry the player saved in the emergency, and it is not the best | charmingly | "You crowned the one you rescued. Unsound. Entirely lovely." |
| `bold` | A Bold Reading | The best entry gets Highly Commended | charmingly | "The finest bake on the table, Highly Commended. They will talk about this at the Tea Room. They are already." |
| `ages` | The Judgement of the Ages | First is the best, and every entry was tested with at least two forks | beautifully | "That is a card I would sign. In fact I shall." |
| `steady` | A Steady Hand | First is the best | beautifully | "Correct, and briskly. The Hills approve." |
| `fair` | A Fair Day's Judging | Anything else | beautifully | "Not my card, but a fair one. Nobody is throwing anything." |

Seven to collect. "Beautifully" and "charmingly" are only what the chapter reads (1.4); the player sees the name.

### 2.6 Replay

- **A new class each day**, with its own four bakers (the Hills' residents and dealt locals) and its own emergency,
  so the Judging is a small daily show, not the same cake again.
- **The judge's ribbons**: each outcome first seen pins a small ribbon on the province's page of the Census Book
  (section 6, the Census strip); seven to find, some only by playing against your own taste.
- **The Head Judge remembers**: after ten finishes the custodian's offer line changes ("The forks know your hand
  now.") (a line, through `layerOffers`, nothing more).

### 2.7 States

| State | What the player sees |
| --- | --- |
| First time (the chapter) | The scene card at the bandstand, then the forks; a one-line tip on the card the first time only ("Tap a cake, then a fork. Or don't. It's your card.") |
| Before the chapter reaches it | The Head Judge's everyday lines; nothing to tap |
| Open, today's fee not yet paid | The bandstand's sign pill; at the bandstand, the Head Judge's card with **Take the forks** |
| Today's best already paid | The same sign and card; the end card says "Today's fee is paid. Judge again for the love of it." A charming verdict earlier can still be topped up by a beautiful one. The class is the same until dawn (UTC) |
| Back after weeks away | Nothing waits and nothing is owed; the class is today's |
| No signal | Plays in full: the day is dealt on the device; the cakes are their stand-ins if Polyfork does not answer |
| Two devices | `seen` joins by union; the fee is a day claim (paid once); the chapter's step is the quest engine's |
| Layer off | Nothing: no sign pill (the show board is plain scenery), no stage, no record written |

### 2.8 Every player

- **Screen reader order**: the shot's one line ("The bandstand table: four entries"), the card's rows top to bottom
  (each a button: "Entry 2, the Sponge Champion's Victoria sponge. Tasted: bright, lemon. Not yet thought about."),
  the three forks (buttons with their state), the rosettes, Read the card. Notes are read as they are written
  (polite live region). The Thinking Fork is also a press for a screen reader: press once to press in, again to let
  go.
- **One thumb, either hand**: the card's rows and the napkin span the width; the forks sit in a row the thumb crosses,
  centred, never in a corner. Dragging a rosette is never needed (tap, tap).
- **Calm mode**: the cake does not squash and spring; the note appears with its height ("Springs back: high"); the
  rosette appears pinned, no flutter; the emergency is a still lean with its glow.
- **High contrast**: ink on paper; the rosettes keep a dark outline and their place words (1st, 2nd, 3rd, H.C.), so
  colour never carries the meaning.
- **Large text**: notes wrap under each entry's name; the card scrolls inside itself, the forks stay put.
- **Sound off**: the notes and the cake's movement carry everything; the buzz still marks each test.
- **360 by 740**: the card shows three entries at once and scrolls to the fourth; forks and Award stay in view.

## 3. Windmill Canton: Counting the Turns

### 3.1 The look (canvas, `LookTurns`)

**The job**: the Turn Counter, who tells the Canton's time by the great mill's sails. **What they hold**: a tall,
narrow field book with a mint cloth spine and a weatherproof cover, ruled in columns; a short pencil with a worn
rubber; the peg (a brass pointer at the top of the mill's turning circle with a tiny bell that rings when a sail
passes); a pennant on a stick for the wind.

| | |
| --- | --- |
| **Materials** | A green-grey waterproof cover, cream pages ruled in mint, graphite tallies, a brass peg and bell, the larch of the mill |
| **Palette** | Mint `#BDF0DC` and deep mint `#087A56` (the Canton's), paper, ink for graphite (so tallies pass contrast), sky `#CFE6FF`, brass drawn in sun `#FFC533` with lip `#D99700` |
| **Type** | Newsreader for the printed column heads ("MILL · WIND · TURNS · REMARKS"); the tallies are drawn strokes; Caveat for the remarks and the time called ("A quarter past something, roughly") |
| **Signature gesture** | **The fifth stroke**: four uprights, then the fifth slashes across them, the gate closing |
| **Wear and the one joke** | A rubbed-out smudge where someone corrected a count. Printed at the foot of every page: "Clocks are very accurate. Windmills are very honest." |
| **Sound** | Each sail passing the peg: a wooden creak and the peg's bell; each tap: a pencil scratch; the gate of five a longer scratch; the end: the Turn Counter closes the book with a soft clap |
| **Buzz** | 6 ms per tally; `[10, 30, 10]` for each gate of five |

Why: outdoors and breezy, graphite on mint, counted, not judged: nothing like the bandstand's card or the Dairy's
night. The tally marks are Peregrine's trace in this province (volume-one 4: tally marks carved on a sail), so the
look carries the story without a word.

### 3.2 The rules, in a paragraph

The great mill turns at the day's wind. Every time a sail passes the peg, the peg's bell rings: that is a quarter
of a Canton minute, and you mark it with a tally (tap anywhere on the page). Make a mistake and you can rub out the
last mark. The wind is dealt for the day: steady stretches, a gust (the sails race), a lull (the sails crawl, and
once a sail stops just short of the peg, creaking, and may or may not go over), and a pigeon who rides a sail round
once (it is not a sail). After 75 seconds the Turn Counter says "Time," and you read your count out: your tallies
become the time of day, Canton fashion ("Eleven minutes and three quarters past the noon bell"). The Turn Counter
counted too, and says how it went.

### 3.3 How it feels, second to second

- **0 to 8 s**: the camera rises to the great mill, the peg at the top of the sails' circle; the field book opens
  on a clean column headed with today's mill and wind ("The great mill · Breezy"). The Turn Counter: "One sail past
  the peg, one mark. I shall be counting too. No pressure. A little pressure."
- **8 to 83 s**: the sails turn; each passes the peg with a creak and a ring, and the peg's lamp flicks. Tap: a
  stroke is scratched in the column, slightly crooked; every fifth slashes the gate. The gust comes: three or four
  passes in two seconds, the strokes come fast and wobbly. The lull: the sail eases toward the peg, slows, stops a
  finger's width short, creaks... and goes over (or doesn't). The pigeon rides round once; the peg does not ring for
  it. A tap that came too soon is just an extra stroke; **Rub out** (the pencil's end, top right of the page) takes
  the last one off, leaving the smudge.
- **83 s**: the Turn Counter: "Time." The column is totalled in Caveat at its foot; you tap **Call the time**.
- **83 to 95 s**: the time is called, the Turn Counter's own tally appears beside yours in another hand, the name,
  the fee.

### 3.4 Its place in the chapter

The chapter's step at `v1-canton-windmills`. The trouble is a windmill that will not turn (volume-one 4); milestone
4 decides which, and the custom takes the mill to count as an argument (`mill: "landmark" | "windmill-west" |
"windmill-east"`), so the chapter's run can be the east mill once it turns again, the one with the old tally marks
on a sail. A suggestion for milestone 4, not designed here: the field book's first page already has tallies in an
older hand, with "P." in the margin.

### 3.5 Outcomes (append only)

The count is the passes that really happened (`truth`), against the player's marks less rubbings-out (`marks`).

| Id | Name | When | Way | The Turn Counter says (draft) |
| --- | --- | --- | --- | --- |
| `pigeon` | The Pigeon Counted | A mark made during the pigeon's pass, with no sail passing, and `marks > truth` | charmingly | "You counted the pigeon. He will be insufferable." |
| `honest` | Honest to a Fault | `marks == truth`, and the rubber was used | beautifully | "Rubbed out and right. That is the whole job, really." |
| `toTheTurn` | To the Turn | `marks == truth` | beautifully | "Exactly so. The Canton may set its watches by you. It won't, but it may." |
| `nearEnough` | Near Enough, Canton Style | Within two | beautifully | "Within a sail or two. That is how we tell the time here: honestly and roughly." |
| `generous` | A Generous Count | Three or more over | charmingly | "By your count the day is running fast. Lunch was at ten." |
| `leisurely` | A Leisurely Count | Three or more under | charmingly | "By your count it is still this morning. I envy you." |

### 3.6 Replay

- **The day's wind and the day's weather**: the wind profile is dealt; the nation's weather (`src/weather/`) leans
  on it (breezy: more gusts; fog: the sails are hard to see, so the peg's bell and lamp carry the count; snow:
  slower sails). The same day, everyone counts the same wind.
- **The book fills**: each finish is a new column, dated; the book shows the last eight. The record keeps the
  player's turns counted in all (`extra.turns`), added to the Turn Counter's "four million and twelve", so their line
  grows with you ("Four million, two hundred and nine. Some of those are yours.").
- **Canton Time** (owner, 2026-11-14: yes, for the player's game only): the player's called time is chalked on the
  Turn Counter's board at the foot of the great mill for the rest of the UTC day ("Canton Time, by order: eleven and
  a half past the noon bell"), seen only in their game, and the Turn Counter's offer line quotes it. Before they have
  counted, the board says "Not yet counted today". Other players see their own board, never this one.
- Six outcomes to find.

### 3.7 States

As 2.7, with: the offer line names the day's wind ("Breezy today. The sails are in a hurry."); a stuck mill in the
chapter's trouble is the chapter's, and the daily custom counts the great mill; in fog the shot draws the peg's lamp
brighter.

### 3.8 Every player

- **Not a reflex test**: a mark counts for the pass it follows until the next pass, so a slow tap is never wrong;
  only extra marks are. The peg rings, flicks its lamp and buzzes, three cues for one event.
- **Screen reader**: the shot's line ("The great mill. Mark each sail as it passes the peg."), the page as one big
  button ("Mark a tally. 23 so far."), Rub out, and each pass announced as "Past the peg" (polite, one word), so the
  game can be played by ear. Space or Enter marks with a keyboard.
- **Calm mode**: the sails turn slowly and evenly, without blur or camera sway; each pass still flicks the lamp;
  tallies appear without the scratch's wobble. Calm mode does not slow the count's truth: the dealt passes are the
  same, drawn gently.
- **Left-handed**: the whole page is the target; Rub out mirrors to the top left with the game's left-handed setting
  (where it exists) and never sits under a resting thumb.
- **Sound off**: the lamp and the buzz carry the pass.
- **High contrast and large text**: tallies are drawn in ink on paper, thick enough at any size; the remarks wrap.

## 4. Lunar Dairy: The Song for the Cows

### 4.1 The look (canvas, `LookSong`)

**The job**: the Herd Singer, who sings the cows in for the moonlight milking. **What they hold**: a small oblong
tune book on a music rest, a lantern on a hook, a cowbell, a milking stool.

| | |
| --- | --- |
| **Materials** | A lilac cloth cover stamped in silver ("Tunes for the Herd · Eleventh Edition"), cream pages with five-line staves, the player's song drawn as a pen-blue line, a brass lantern, the pasture's white picket gate |
| **Palette** | Night ink `#1F1B4D`, lilac `#E5DCFF`, moon paper `#FFF8E7`, pen blue `#2A3F8F`, the lantern's sun `#FFC533`; the cows' own colours from the 3D |
| **Type** | Newsreader italic for the printed verse under the stave; Caveat for the Singer's pencilled hints in the margin ("softer for Primrose"); DynaPuff on the keys |
| **Signature gesture** | **Your melody drawn along the stave**: as your thumb slides, a pen line follows it across the page, verse by verse, and stays |
| **Wear and the one joke** | A ring from a warm mug on the cover. The title page: "Eleventh Edition. Ten were eaten." |
| **Sound** | Your hum: a soft voice following your thumb, snapped to a five-note scale so no note is ever wrong; the lantern's creak as the page turns; the gate's latch at the end |
| **Buzz** | 4 ms as your thumb crosses each step of the scale; `[8, 60, 8]` as a cow reaches the milking green |

Why: night, lilac and silver, sung rather than tapped or judged; the sound is the game. The cows never speak (the
Companion Contract); the Herd Singer speaks about them.

### 4.2 The rules, in a paragraph

Three cows graze across the moon pasture: **Buttercup likes the high notes, Clover likes the low ones, and Primrose
likes it when you stop** (the Herd Singer's own words, `docs/founding-casts.md`). Hold your thumb on the tune book and
slide it up and down to sing; lift it to rest. A cow who hears what she likes ambles toward the milking green; a cow
who hears the middle of the scale listens and wanders a little closer; nobody ever walks away. Tonight's song is three
verses of the eleven; at the end of the third the cows on the green come in through the gate, and the Herd Singer
sings anyone still out there in with the last verse. Nobody is left on the moon.

### 4.3 How it feels, second to second

- **0 to 8 s**: the camera settles low over the pasture fence; the Earth sits on the horizon; the lantern lights the
  tune book on its rest. The Herd Singer: "Buttercup likes the high notes. Clover likes the low ones. Primrose likes
  it when I stop. Begin when you like."
- **8 to 70 s, three verses of about 20 seconds**: touch the page and you hum; the pen line follows your thumb along
  the stave and the verse's words light as the line passes them. Slide up: Buttercup lifts her head and lollops
  toward the green (low gravity: a slow bound). Slide down: Clover turns. Lift your thumb after singing a while:
  Primrose, who has been ignoring everything, takes a few steps in the quiet. Between verses the page turns. Once a
  night, Earthrise: the Earth comes up over the pasture and all three cows stop to watch for a few seconds (the
  cast's own line); singing does nothing, and that is the joke.
- **70 to 80 s**: the verse ends; the cows on the green walk in under the lantern; the gate latches. Anyone still out
  is sung in by the Herd Singer with the last verse. The name, the fee.

### 4.4 Its place in the chapter

The chapter's steps at `v1-dairy-pasture` and `v1-dairy-milking`. The trouble is that the cows will not come in
(volume-one 4): the song must be found again. The custom takes its verses as an argument, so the chapter's run sings
the verse milestone 4 writes as the found one; the trace (the photo of Peregrine with his bicycle on the pasture) is
milestone 4's.

### 4.5 Outcomes (append only)

| Id | Name | When | Way | The Herd Singer says (draft) |
| --- | --- | --- | --- | --- |
| `encore` | An Encore | All three on the green by the end of the second verse | beautifully | "They want an encore. That makes three in thirty years." |
| `harmony` | All Three, in Harmony | All three on the green by the end of the third | beautifully | "All in, and nobody sulking. Even Primrose." |
| `aria` | Buttercup's Aria | Not all in; Buttercup first | charmingly | "Buttercup came in on the high notes. The others will want a word." |
| `bassline` | Clover's Bassline | Not all in; Clover first | charmingly | "Clover came in on the low notes. She has always liked a bassline." |
| `interval` | Primrose's Interval | Not all in; Primrose first | charmingly | "Primrose came in during the quiet bits. She thinks that was her song." |
| `quiet` | The Quiet Night | Nobody on the green by the song's end | charmingly | "A very quiet song. They came in for my last verse. I'll take it." |
| `wholeSong` | The Whole Song | Any finish once all eleven verses have been heard: the Singer sings all eleven with you, once (a longer ending, about a minute, skippable) | beautifully | "Eleven verses. I have not sung it whole since I was young. Thank you." |

### 4.6 Replay

- **Eleven verses, three a night**: dealt so that four nights of play hear all eleven (the record keeps which, as a
  bit set). The tune book shows heard verses in full and unheard ones as staves with no words yet.
- **The cows' moods**: dealt by the day ("Primrose is feeling contrary"), changing how far each comes for what she
  likes, so the same song plays differently.
- **The Whole Song**, once, for having heard all eleven.

### 4.7 The eleven verses (placeholder lyrics, original, for milestone 4 to rewrite)

1. Come in, come in, the moon is high; the grass is silver, so am I.
2. Buttercup, the gate is wide; there's clover, and there's Clover, inside.
3. The Earth is up, the stars are out; the pail is warm, so walk about.
4. Primrose, Primrose, take your time; I'll stop to rest, and so will rhyme.
5. The fence posts float, they always do; they'll float back down, and so will you.
6. A long way off, a small green town is looking up while we look down.
7. The milk is moon, the moon is milk; the night is soft as Clover's silk.
8. One more verse and one more after; save your moos, and save your laughter.
9. Low for Clover, high for Butter; Primrose wants the quiet clutter.
10. The lantern's lit, the stool is set; the gate is open. Not shut yet.
11. And here's the last, and here's the gate; come in, my dears. It's getting late.

### 4.8 States

As 2.7, with: the custom is played under moonlight whatever the hour (the Dairy's shot borrows night, as the garden's
Photo mode borrows golden hour); in fog the Herd Singer's line says they will sing louder, and the cows' outlines are
drawn stronger.

### 4.9 Every player

- **Never off key**: the hum snaps to a five-note scale, so any slide sounds like a tune.
- **Screen reader and keyboard**: the stave is a slider ("Your note: high. Buttercup is coming."), Up and Down sing a
  step higher or lower, Space rests; each cow's progress is said in words when it changes a step ("Clover is halfway
  to the green."). Tapping, not sliding, works too: a tap sings a short note at that height.
- **Calm mode**: cows walk without bounding; the pen line draws without its glow; Earthrise is a still frame of the
  Earth risen.
- **Sound off**: the line and the cows carry the song, and the scale-step ticks carry its shape under the thumb.
  Nothing is lost but the hum; the end card says so once ("The song is lovelier with sound on.").
- **Left-handed**: the stave is the page's whole width; the rest gesture is lifting the thumb, which is the same in
  either hand.
- **High contrast**: the pen line thickens; the cows' progress is also printed in the margin ("B: green, C: near,
  P: grazing").

## 5. Replay and pay (inside `docs/economy.md`)

- **Pay by how it went** (owner, 2026-11-14), on Deliveries' pattern: a custom that went **charmingly pays 30**, one
  that went **beautifully pays 50**, once a day each, through two day claims per custom: the base (`custom_fondant`,
  `custom_canton`, `custom_dairy`, 30 each) and the top-up (`custom_fondant_fine`, `custom_canton_fine`,
  `custom_dairy_fine`, 20 each), appended at the end of `DAILY_SOURCES` and paid with `withDayClaim`. A later round
  the same day that goes beautifully after a charming one pays only the 20; two devices join without paying twice
  (each claim is written once a day).
- **Charmingly is never nothing**: every finish pays at least the 30, because nothing fails; the difference rewards
  reading the bakes, counting true and singing to the cows, and the end card names the fee without calling it less.
- **The size**: all three beautifully in a day is 150, a delivery round's lowest class and inside decision 10's day of
  450 to 650 from quests and pastimes; a custom is shorter than a delivery round (150 to 250).
- **Past the day's best**: nothing more, as Deliveries (the owner, 2026-11-12), and the end card says so plainly. The
  custom is always fully playable.
- **No parts**: parts come from pastimes, errands and favours (economy decision 7); the customs are a province's
  ceremony, not work. The chapter pays its 300 to 500 and its keepsake as volume-one 4b says.
- **The balance check** (`tests/economy-balance.test.js`) gains the six rows; a daily Ministry player who does all
  three adds 90 to 150 to the day.

## 6. Shared tools: what the customs use, and the few they add

Reused, from `docs/rpg-milestones.md` 3b: `reportFact` and `pastime.finished`; the quest engine's steps, `scene`,
`at` and `choices`; `withDayClaim` and the claim sources; `sanitizeMinistry` and `mergeMinistry`; `layerOffers` for
the custodian's offer line; `setActivities` for the chapter's pink dot; `InkStamp` and the stamp moment; `SceneCard`;
`focusMain` and `useCardFocus`; `createSeededRng`; `src/lib/clock.js` and the weather; `src/lib/sound.js` and
`src/lib/haptics.js`; the district's people and story places.

**Added on main's side** (usable with the layer off, nothing drawn with it off):

| What | Where | Why |
| --- | --- | --- |
| **Signs at a story spot**: a layer adds a sign pill for a district spot that has no business sign (`setSpotSigns(source, list)`, each `{ district, spot, text, icon }`, replacing only its own source, like `setActivities`); the engine walks to a spot (`walkToSpot`) and reports arriving (`reached(spot)`); a slot per spot, `district.spot.<district id>.<spot id>`, on the pattern of `business.scene.*` | `src/lib/spot-signs.js` (new, shared), `src/game/district.js`, `src/routes/district.$districtId.jsx` | How the Canton's and the Dairy's customs start (Fondant's uses the bandstand's business dialog and its existing `business.scene.fondant-hills.bandstand` slot). **Shared**: any later pastime at a place that is not a business (fishing at the millstream, milestone 5) uses the same |
| Three props as plain scenery, faces blank: a show board on an easel by the bandstand, an A-frame chalkboard at the great mill, a tin sign on the pasture's gate | Appended to `fondant-hills.js`, `windmill-canton.js`, `lunar-dairy.js` (append only; the district tests' fixtures move by one prop each, said in the commit) | The signs in the world. The layer writes on them only through the stage (a canvas-texture face from `scene-kit.js`): the class, Canton Time |
| A district **stage**: the engine frames a story spot in the custom shot and places, moves and removes a few models there, then hands back the scene as it was. Handed to a `district.custom` slot as the map hands `errands` to `world.*` | `src/game/district.js` (`stage(spotId)` returning `{ frame, place, move, remove, release }`), the slot in `src/routes/district.$districtId.jsx` | The cakes on the table, the mill's sail speed and peg, the cows' walk to the green. Nothing else in the district changes |
| The activity cue at a district spot (`setActivities` with `{ place: "<district>:<spot>" }`) | `src/lib/activities.js`, drawn by the district's cue | The chapter's custom step shows its pink dot and arrow at the place |
| Five synthesised sounds: `playTing`, `playPin`, `playCreak` (with the peg's bell), `playScratch`, and a `hum` voice (`start`, `pitch(0..1)`, `stop`, snapped to a five-note scale) | `src/lib/sound.js` | Each custom's one sound; the hum is the Dairy's game |
| Buzzes appended: `fork: 8`, `pin: [14, 40, 20]`, `tally: 6`, `gate: [10, 30, 10]`, `step: 4`, `cow: [8, 60, 8]` | `BUZZ` in `src/lib/haptics.js` | One place for every buzz, the Vibration setting covering them |

**Added on the layer's side** (`src/rpg/customs/`, a folder of milestone 3's, proposed):

| What | Where |
| --- | --- |
| The registry: each custom's province, story need, custodian, claim source, stamp | `src/rpg/customs/index.js` |
| Pure rules, one file a custom: `deal(day, province)`, `step(state, input, t)`, `outcomeOf(run)` | `judging.js`, `turns.js`, `song.js` |
| The custom frame: the shot, the object's sheet (phone) and dock (computer), Leave, the three end beats | `src/rpg/ui/customs/CustomFrame.jsx` |
| The three objects | `src/rpg/ui/customs/Judging.jsx`, `Turns.jsx`, `Song.jsx` |
| **The rosette**, a shared object (the car show's in milestone 5, rpg-design 13.1) | `src/rpg/ui/Rosette.jsx` |
| The `custom` step in the quest engine: `{ id, custom: "<province>", at, docket }`, done on `pastime.finished` with `pastime: "custom:<province>"`; the outcome's way stored as the step's choice | `src/rpg/quests/engine.js`, `validate.js` |
| The record's `customs` field, with its sanitize and merge rules and a test | `src/lib/ministry-record.js` |
| The first finish's mark on each custom's own object (no visa stamp, reconciliation C6) | The Census Book strip, `src/rpg/ui/Census.jsx` |
| The Census Book strip: each province page's custom (the ribbons, the book's columns, the verses) | `src/rpg/ui/Census.jsx`, a block milestone 4's complete book keeps |

Dependencies, named not designed: the custodians' chapter lines and the scene cards (milestone 4); Regard's
`taking sides` (step 3.7) for the Fondant feud.

### 6.1 Models the customs need (rpg-design 13.3)

All from Polyfork's CDN, each with a stand-in from primitives:

| Custom | Model | Have it? |
| --- | --- | --- |
| Judging | Cakes: the layer cake, cupcake, donut, gingerbread house (all in the district already); a plain sponge, a meringue tower, a pie | The first four yes; **ask Polyfork** for a sponge cake, a meringue and a pie, or stand in with the cupcake recoloured |
| Judging | A trestle table with a cloth, cake stands | **Ask** (a trestle table; a cake stand); stand-ins are a box and a cylinder |
| Judging | A rosette on a tent card | Drawn by the overlay at the entry's spot (it is the object's, not the scene's) |
| Turns | The great mill with sails the stage can turn at a set speed | The landmark's `windmill-3aad49`; the build checks its sails are a separate part it can turn. The peg and bell: a small stand-in |
| Turns | A pigeon | **Ask** (Polyfork has birds? the build searches `bird`, `pigeon`); stand-in: a small grey shape |
| Judging | A show board on an easel (the bandstand's sign in the world) | **Ask** (an easel board); stand-in: a board on three legs |
| Turns | The Turn Counter's A-frame chalkboard at the great mill (the sign, and Canton Time) | **Ask** (an A-frame chalkboard); stand-in: a board on legs |
| Song | A tin sign on the milking gate | **Ask**, or a plain plate drawn on the gate's stand-in |
| Song | The three cows walking | `cow-base`, rigged with a walk (the build checks) |
| Song | The pasture gate, a lantern on a post, a music rest | The picket fence run has a gate piece? **Ask** for a field gate and a lantern post; the beacon lamp stands in |

## 7. Build plan

Three builds of two to three days each (owner, 2026-11-13), plus the frame, built with whichever game goes first
(about a day). Each is a branch off `rpg-m3` (the milestone's integrator), merged into it, never to `main` alone.
`npm run test:fast` and lint per step; the full `npm test` once for the milestone (the owner's rule).

### 3.8.0 The custom frame (with the first game)

1. **The record field.** `save.ministry.customs` in `src/lib/ministry-record.js`: shape, sanitize, merge (union,
   larger-of, later day). Test: `tests/ministry-record.test.js` gains two devices joining a custom's record without
   counting twice, and a malformed entry dropped.
2. **The claim sources.** `custom_fondant`, `custom_canton`, `custom_dairy` (30 each) and their `_fine` top-ups (20
   each) appended to `DAILY_SOURCES` (`src/economy/sources.js`). Tests: the balance check with the rows; a charming
   round then a beautiful one the same day pays 30 then 20; two beautiful rounds pay 50 once; two devices join
   without paying twice.
3. **The `custom` step.** The quest engine's new step field, its validation, the choice it stores. Test:
   `tests/rpg-quests.test.js`, a quest whose custom step completes on its `pastime.finished` and stores the way; a
   custom step naming an unknown province fails validation.
4. **Spot signs and the district stage** (main's side): `src/lib/spot-signs.js`, `walkToSpot` and `reached`, the
   `district.spot.*` slots, the three blank-faced props, the engine's `stage` and the `district.custom` slot, the cue
   at a spot. Tests: `tests/spot-signs.test.js` (a source replaces only its own signs; no pill with the flag off); `tests/engines.test.js` builds the district with a stage
   framed and released, and `dispose()` still frees every model placed; the slots are empty with the flag off
   (`tests/rpg-boundary.test.js`, `tests/slots.test.js`). The fixtures move only by what the stage adds when used;
   unused, the engine snapshot is unchanged.
5. **The frame.** `src/rpg/customs/index.js`, `CustomFrame.jsx` (shot, sheet and dock, Leave, the end beats, the
   stamp), the sign pills, the custodian's scene card at the sign with the custom's key and Not today, the
   custodian's pointer line through `layerOffers`. Test: a custom's finish reports one fact, writes its claims by its
   way, adds the outcome to `seen` once.
6. **Sounds and buzzes**: the five sounds, the buzz entries. Test: none play with sound off (the sound manager's
   muted path).

### 3.8a Fondant Hills: The Judging (two to three days)

1. **Rules** (`src/rpg/customs/judging.js`): the twelve classes, `deal` (four entries, flavours, springs, the
   emergency and its moment), forks used, rosettes pinned, `outcomeOf` in the order of 2.5. Tests:
   `tests/custom-judging.test.js`: the same day deals the same class everywhere; each of the seven outcomes from a
   recorded run; every entry always gets a rosette; the chapter's run always has the two feud entries.
2. **The stage**: the bandstand framed, the trestle table, the four cakes on stands, the lift, the squash and spring,
   the emergency's lean. Uses the stage (3.8.0, step 4). Test: the engine harness places and removes the cakes.
3. **The object** (`Judging.jsx`): the card, the napkin and forks, the rosette box, Read the card; the Rosette made
   shared (`src/rpg/ui/Rosette.jsx`). Test: the screen reader order and labels (a render test), calm mode's end
   frames.
4. **The chapter's hook**: the `c.feud` choice, flavour only (reconciled with milestone 4, 2026-11-14). Test: ranking
   the sponge above the gingerbread stores `sponge`; Regard does not move (the side is taken at the chapter's verdict,
   milestone 4's step 6).
5. **Strings** (`judg*` block in `src/lib/strings.js`): the classes, the notes, the outcomes, the Head Judge's lines;
   the voice rules' test passes.
6. **Checked**: played start to finish at the bandstand at 390 by 844, 360 by 740 and 1280 by 800; replayed the same
   day (no second fee); with the flag off, nothing.

### 3.8b Windmill Canton: Counting the Turns (two to three days)

1. **Rules** (`turns.js`): the wind profile dealt by day and leaned by the weather (gusts, lulls, the tease, the
   pigeon), the passes as times, marks and rubbings-out, `outcomeOf` as 3.5, the called time in words. Tests:
   `tests/custom-turns.test.js`: the same day the same passes; a mark late but before the next pass is never extra;
   each outcome from a recorded run; the pigeon is never a pass.
2. **The stage**: the great mill framed with the peg, its sails driven by the dealt profile (the stage's `move`), the
   peg's lamp, the pigeon. Test: the harness turns the sails at a set speed and stops them.
3. **The object** (`Turns.jsx`): the field book, the column, tallies and gates, Rub out, the last eight columns, Call
   the time. Test: render, labels, the keyboard's Space.
4. **Canton Time** (owner, 2026-11-14): the called time chalked on the Turn Counter's board through the stage's
   canvas-texture face, for this player and this UTC day only, and the Turn Counter's line quoting it. Test: the
   board's words on the day it was called, "Not yet counted today" the next day, and nothing with the flag off.
5. **Strings** (`turn*`), the voice rules.
6. **Checked**, as 3.8a, plus fog (the lamp carries it) and calm mode (the passes unchanged).

### 3.8c Lunar Dairy: The Song for the Cows (two to three days)

1. **Rules** (`song.js`): the verses dealt so four nights hear all eleven, the cows' moods, each cow's progress per
   tick from pitch and rest, Earthrise, the Singer's last verse, `outcomeOf` as 4.5. Tests:
   `tests/custom-song.test.js`: no cow ever moves away; nobody is left out at the end; each outcome from a recorded
   run; The Whole Song only once all eleven are heard.
2. **The hum** (`src/lib/sound.js`'s voice): pitch from 0 to 1 snapped to the scale, attack and release, silent with
   sound off. Test: the snap table; muted means no oscillator.
3. **The stage**: the pasture framed at night, the cows walked toward the milking green and through the gate, the
   Earth risen. Test: the harness walks a cow to the green and back to her place on release.
4. **The object** (`Song.jsx`): the tune book, the stave as a slider, the pen line, the verse lit as it passes, page
   turns, the heard and unheard verses. Test: the slider's keys and labels; calm mode's frames.
5. **Strings** (`song*`), the eleven verses, the voice rules.
6. **Checked**, as 3.8a, with sound off, a screen reader, and the keyboard alone.

## 8. The owner's decisions (2026-11-14)

1. **Pay depends on how it went**: 50 coins for a custom that went beautifully, 30 for one that went charmingly, once
   a day, a better round topping up the difference (section 5).
2. **A custom starts from a sign at its place, and the custodian carries the conversation**, so the player sees that
   the custodian and the activity belong together (section 1.1). The speech-bubble key (`speech.action`) is dropped.
3. **Ranking the feud's two bakes is flavour only**; the side is taken at the chapter's verdict (2026-11-14, replacing
   the first wording, which had the ranking take the side; `docs/design/m4-volume-one.md` 12, decision 6).
4. **Canton Time**: the player's called time is chalked on the Turn Counter's board for the rest of the day, in their
   game only (3.6).

No questions remain open.

## 9. Proposed changes to the design doc

For `docs/rpg-milestones.md`, "Milestone 3 in detail", the 3.8 row's "Done when", to add:

> "...and works for a player who never putts. **Each custom is one of `src/rpg/customs/`, started from its chapter's
> `custom` step or its sign at the place (the custodian then speaks), pays 30 or 50 coins a day by how it went
> (`custom_*` day claims), and records its outcome
> in `save.ministry.customs` and the step's choice (`docs/design/m3b-customs.md`).**"

For `docs/rpg-milestones.md` 3b, the main side's table, to add a row:

> "| A sign at a district spot that is not a business; a custom's stage in a district | `setSpotSigns`
> (`src/lib/spot-signs.js`), `walkToSpot` and the `district.spot.*` slots; the district engine's `stage` through the
> `district.custom` slot (`docs/design/m3b-customs.md`, section 6) |"

For `docs/rpg-design.md` 13.1 (the car show), a line:

> "The rosettes are the shared `Rosette` (`src/rpg/ui/Rosette.jsx`), made first for Fondant Hills' Judging."

For `docs/volumes/volume-one.md` 4, under the beat sheet:

> "Each founding chapter's custom is a little game, a step by name (`custom:<province>`), designed in
> `docs/design/m3b-customs.md`: the chapter reads which way it went (`beautifully` or `charmingly`), never whether it
> passed."
