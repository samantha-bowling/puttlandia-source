# Ministry Permits: design sessions

How a design session works on Ministry Permits, the optional RPG layer in Puttlandia: what it reads, what it makes,
what it must never do, and the look and voice it designs in. Written 2026-11-14 for parallel sessions that start cold:
read all of this before anything else. The prompts for each session are in section 6.

A design session designs and mocks up. **It writes no game code.** The build session (on `rpg-m3`, then each
milestone's branch) builds from what the owner approves.

## 1. What the layer is (one paragraph)

Puttlandia is a 3D mini-golf web game (React 19, TanStack Start, plain JavaScript, three.js, Base44 on its Free plan).
Ministry Permits is an optional, cosy RPG layer over it: the player is a Newcomer the Ministry of Putting has invited to
help with the Census, the long record of who lives where. They get a cottage and garden, a companion, pastimes
(deliveries first), friendships with the townsfolk, a passport that wears with play, permits that are comfort tools
(never power), and a story told in volumes and chapters, one per province. Golf stays sacred: the layer never changes a
ball's physics, the generator or the holes, and with the flag off nobody sees any of it. The whole layer is released in
one go when milestones 1 to 7 are done.

## 2. Read first, in this order

1. `AGENTS.md`, the Working Contract (the rules every change keeps).
2. `docs/rpg-design.md` sections 1 (the owner's decisions), 3 (pillars), 4 (shape), 5 (progress), then the sections
   your prompt names. Lines marked "As built" say what exists; "proposed" means not yet settled.
3. `docs/rpg-milestones.md`: the plan, milestone 2's progress notes, and milestone 3 in detail (with the owner's
   decisions of 2026-11-13).
4. `docs/compendium.md` (how the story is built: the canon, voices, what never happens) and `docs/volumes/` for any
   story work.
5. `docs/economy.md` for anything with a price or a reward, and `docs/companions.md` for companions.
6. `src/rpg/README.md` for what lives where, and the code the prompt names, to design against what is really there.
7. The design canvas, **"Ministry Permits: second round"** (a private design canvas):
   read `project/canvas.json`, then the boards of rows 10 to 12 (`DelivPost`, `DelivSlip`, `PassFront`, `PassStamp`,
   `Census29`, `PermCounter`, `PermForm`, `PermDoc`, `PermWallet`, `PermTee`) to learn the look. Never write to it.

## 3. The rules for a design session

- **Your own branch, documents only.** Cut `design-m<N>` (your prompt names it) from the latest `main`. Write one new
  document, `docs/design/m<N>-<topic>.md`, and nothing else in the repository. Never edit `docs/rpg-design.md`,
  `docs/rpg-milestones.md` or any other existing file: other sessions are working beside you. Put proposed changes to
  them in your document under "Proposed changes to the design doc", quoted, with the section they belong to.
- **Your own canvas.** Make one new Design canvas titled as your prompt says. Never publish to another session's canvas
  or the owner's main canvas. The owner can copy boards across later.
- **Open a pull request, never merge.** Push your branch and open a documents-only PR to `main` (through
  `gh api repos/samantha-bowling/puttlandia/pulls`, as GraphQL is blocked), titled "Design: milestone N, ...". The
  owner merges.
- **No code, no tests, no new device keys, no strings in `src/lib/strings.js`.** Copy lives in your document and on
  the boards; the build session moves it into `strings.js`.
- **Ask, do not assume, on a real fork.** Collect questions for the owner in your document's "Questions" section and on
  a sticky beside your rows (as `ask12` on the main canvas). Keep to the ones whose answer changes what gets built; for
  the rest, choose, say what you chose and why.
- **Stay inside your milestone.** If your design needs something another milestone owns, name it as a dependency;
  do not design it.

## 4. The look

The game's look is bright, chunky and friendly; the layer's own things are **real objects with charm**: a passport
office, a courier's kit, a laminated wallet, ledgers, forms in triplicate, rubber stamps and wax seals. Every pastime
gets its own themed look, so no two feel generic (owner). Draw against the real game where you can: a screenshot of
the hole screen is on the main canvas (`/_blob/3e85c869fccf57255c8d8c21a33f8391` there; upload your own to your canvas).

- **Sizes.** A phone at 390 by 844 first, then each screen on a computer at 1280 by 800. Touch targets at least 44.
- **Colours** (`src/design/tokens.js`): ink `#1F1B4D`, paper `#FFF8E7`, lip `#E4DCC6`, sun `#FFC533` with lip
  `#D99700`, pink `#CC2A5C`, mint `#BDF0DC` / `#087A56`, sky `#CFE6FF`, lilac `#E5DCFF`, newsprint `#F5EEDB`, pen
  blue `#2A3F8F`, sepia `#6B4A2B`. Text on any colour passes 4.5 to 1.
- **Type.** DynaPuff for display and buttons; Atkinson Hyperlegible Next for body; Newsreader for documents and the
  Ministry's print; Caveat for handwriting (signatures, margin notes); Courier Prime for typed serials and forms. No
  new font sizes beyond what the boards show.
- **Buttons.** The primary key is sun with a 6 px lip; secondary keys are white with a lip; round icon keys for back
  and close, each with a label for screen readers.
- **Never**: emoji, gradients as decoration, left-border cards, fake status bars, a bar or "+10" for progress (progress
  lands as a moment and leaves a mark, rpg-design 5.4), timers that punish, a fail state in a pastime.
- **Motion** settles to its end frame in calm mode (reduced motion); design the end frame first.

## 4a. The design bar: dress each thing as the real object of its job

What makes the layer's screens work is not a style guide; it is that each one is **the real object of the job it
belongs to**, made with charm. The Post Office's letters are airmail envelopes with a franking mark. Deliveries is a
courier's kit: a luggage-tag manifest, a waybill, a spirit level for fragile parcels, a pay slip. The passport is a navy
cloth booklet with a data page, a gold-foil grade seal, a machine-readable line, and wear from use. The Census Book is a
leather ledger with a stitched spine, ruled pages and a ribbon. A permit is a foil document with a serial, a wax seal
and fine print that does nothing. Each brings its own materials, its own type (typewriter for forms, a serif for print,
handwriting for a signature) and one signature gesture (the stamp coming down, the page turning, the tag folding).

Reach that bar by method, not by copying:

1. **Find the job.** For each pastime, place or system, ask who would do this in the real world and what they would
   hold: an angler's tackle box and catch log, a census-taker's clipboard, a show judge's scorecard and rosette, a
   taxi's meter and log book, a lighthouse keeper's ledger. List the objects, their materials, their printing and their
   wear. Prefer the old, the hand-made and the official-but-kindly.
2. **Make a look sheet first.** Before any screen, put one board on your canvas per pastime or system: its objects,
   materials, palette (drawn from the game's tokens, section 4), type, and signature gesture, with one line on why. The
   owner reviews looks before screens.
3. **Make the screen the object.** The manifest is the luggage tag, not a card that mentions one. Controls live on the
   object where they can (a stamp to press, a tag to fold, a dial to turn), and stay real buttons underneath.
4. **Keep the game's frame.** The objects sit inside Puttlandia's bright, chunky frame: the same keys, back and close
   buttons, coin chip and sizes, so the player always knows how to leave and what is tappable.
5. **Check it against the rest.** Could this screen belong to any other pastime? If yes, it is generic: find what only
   this job would have. Set it beside the main canvas's rows 10 to 12 and ask whether it is as particular as those.
6. **Detail with restraint.** One or two touches of wear, one joke in the fine print, one flourish per moment. Charm
   never costs legibility, contrast or the 44-point targets.

## 4b. Design all of it, not only the happy screen

What earlier rounds learned the hard way. For every pastime or system, design each of these, or say plainly why it does
not apply:

- **How the player finds it, with no help.** Testers play days 1 to 7 without being told anything (planning doc playtest),
  so discovery is design: the pink dot, a letter, a Docket line, a sign or someone saying so in town. Say which, and
  where it falls in the first month (rpg-design 21.1). Nothing is found only by reading a document.
- **In the world, not only on a screen.** Where it shows in the town or a province (a sign, a prop, a marker, a person
  standing somewhere), from what the 3D already has (`src/lib/story-places.js`; Polyfork models from the CDN only,
  never copied in). List any model or prop it needs (rpg-design 13.3).
- **The states around it.** The first time, nothing there yet, locked ("Opens at ..."), finished for today, coming back
  after weeks away, a phone with no signal, and two devices joining (whatever it records must join without paying or
  counting twice). And with the flag off: nothing at all.
- **Sound and touch.** The game makes its own sounds (`src/lib/sound.js`, synthesised, no audio files) and buzzes
  (`src/lib/haptics.js`). Give each look its one sound and one buzz, described in words (a rubber stamp's thump, a
  reel's click), and silence when the player has turned sound off.
- **Every player.** Screen reader order and labels, calm mode's end frame, high contrast (Settings has it: ink and paper
  swap), large text not breaking the layout, one thumb, and a left-handed player.
- **Small phones and computers.** The 390 by 844 phone is the first size; check the busiest screen at 360 by 740 too,
  and every main screen at 1280 by 800.
- **Shared objects stay shared.** The layer already has a stamp (`InkStamp`), a visa page, letters, the scene card, the
  pay slip and the wallet. Reuse them; if a new object would serve other milestones too (a certificate, a ribbon),
  name it as shared in your document so the build session makes it once.
- **Cost on a phone.** Moments are short and cheap to draw: no full-screen effects over the 3D, nothing that runs
  every frame unless it must.

## 5. The voice

- Wry, warm and a little absurd, never corny and never sanitised. The Ministry is a kindly, self-serious bureaucracy;
  its paperwork is the joke, never the player.
- **Nothing that feels anti-immigrant or like immigration enforcement**: "Visitor Centre", not "Border control"; a
  WELCOME stamp; a visitor's pass; provinces join, they are never admitted. "Your papers, please" is fine.
- Never promise a rule the game does not implement. Words say exactly what happens.
- Stories end when they end: no character's story is stretched past its natural close; new stories over sequels.
- Plain English, short sentences, no jargon on screen. The player is never told they are behind.

## 6. The prompts

Each prompt below is self-contained: paste it whole into a new session that has this repository. They can all run at
the same time. Each names its branch, its document and its canvas, so none collide.

### M3a: Volume One's ground, the systems (steps 3.4 to 3.7)

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly: it says what to read, the rules (documents only, your own branch, your own canvas, a PR the
> owner merges), the look and the voice.
>
> **Your scope: milestone 3, steps 3.4 to 3.7** (`docs/rpg-milestones.md`, "Milestone 3 in detail"). Step 3.1 is
> built and step 3.3 (the permit wallet, the issuing ceremony, the survey permits on the tee) is designed on the main
> canvas, row 12: match it. Design and mock up:
>
> 1. **Dispensations and Ace on Appeal (3.4, rpg-design 7.3 and 7.5)**: the Mulligan Voucher, Water Wings, Gimme
>    Ribbon and Preferred Lie in play (the button that stays after the first putt, using one, the card's mark on the
>    result sheet), the day's charges (1, 2 at Grade 10, 3 at 20), how a challenge link shows them (`&d=`), and Ace on
>    Appeal with its smaller stamp (never an ace anywhere: not the Hall of Aces, cars or stamps). Read
>    `src/lib/round.js` (`scoreCard`, `settleRound`) and the hole screen (`src/routes/play.jsx`) to design against
>    them. The rule: a dispensation changes the card, never the ball.
> 2. **The car (3.5, rpg-design 8)**: Engine, Tyres and Boot at three levels, the Garage's parts bench (coins and
>    parts), each car's trait, the second keys that earn cars without golf, and what changes in deliveries (the Boot
>    carries one more parcel). Read `src/routes/garage.jsx` and the car (`src/game/overworld/car.js`).
> 3. **Provinces (3.6, rpg-design 11)**: a province pack's almanac page, its delegate, its flavour permit; Standing's
>    five steps (Visitor to Freedom of the Province, `src/rpg/standing.js`) and where the player sees them; travel
>    papers as the frontier gate's second key, and the gate's dialog offering both keys. Gates that are open stay open.
> 4. **Regard and gifts (3.7, rpg-design 12.1 and 19.6)**: giving a gift at a speech bubble, a loved gift and a
>    puzzling one (two loved tags, one puzzling, per person), coolness never labelled, and taking sides in a feud.
>
> Prices must sit in the economy (`docs/economy.md`, `src/economy/prices.js`: a penny item is 100 to 150 coins, a
> typical one 1,000, a grand one 5,000; a daily player earns about 700 a day). Unlocks come from the Unlocks table
> (`src/rpg/unlocks.js`): show "Opens at Grade N" from it.
>
> Branch `design-m3a`. Document `docs/design/m3a-ground.md`. Canvas title "Ministry Permits: milestone 3, the
> ground". For each step: the flow in words, every screen at phone size and the main one at computer size, the copy,
> what it reads and writes in the record (by name, against the real code), and its questions. End with a short list of
> what the build session must check in the code before building.

### M3b: the three founding customs, as little games (step 3.8)

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly.
>
> **Your scope: milestone 3, step 3.8**: the three founding provinces' customs as fuller little games, about two to
> three days of building each (owner, 2026-11-13): **Fondant Hills' bake judging**, **Windmill Canton's counting the
> turns**, and **Lunar Dairy's song that brings the cows in**. Read `docs/volumes/volume-one.md` (the beat sheet,
> where the province people are, the rewards), `docs/founding-casts.md`, `src/lib/story-places.js` (`STORY_NEEDS`), and the three provinces'
> districts in `src/game/districts/` to place each game where it belongs. Play the Atoll's chapter in the code
> (`src/rpg/quests/data.js`) to see how a chapter hands over to a scene.
>
> Each game: one thumb; never failed (it can go beautifully or charmingly wrong, and both move the story on); worth
> replaying for its own sake; under two minutes; playable by someone who never putts; calm mode friendly. Give each its
> own look, as distinct from the other two as Deliveries' courier kit is from the passport. For each: the rules in a
> paragraph, how it feels second to second, how it starts and ends inside its chapter, what it records (a fact or a
> story mark, by name), replay and what it pays (inside `docs/economy.md`), and accessibility. Mock up the key moments
> at phone size, one at computer size, and make one **interactive board per game** (a clickable prototype on the
> canvas, `is_interactive`) so the owner can feel it.
>
> Branch `design-m3b`. Document `docs/design/m3b-customs.md`. Canvas title "Ministry Permits: the founding customs".

### M4: Volume One, complete

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly.
>
> **Your scope: milestone 4** (`docs/rpg-milestones.md`): Volume One written whole. The prologue and Pink-Beak
> Atoll's chapter are built (`src/rpg/quests/data.js`, `docs/volumes/volume-one.md`); design and draft **Fondant
> Hills', Windmill Canton's and Lunar Dairy's chapters and the finale**, plus **promotion letters** and **the Census
> Book complete** (rpg-design 5.3, 5.4, 10). Read `docs/compendium.md` (the canon, voices, what never happens),
> `docs/founding-casts.md`, `docs/social-web-2.md`, `src/lib/relations.js` and the Atoll's chapter in full, so the
> new chapters use the same engine steps (`talk`, `visit`, `bring`, scenes, choices, `finish.mark`) and nothing the
> engine lacks. Each chapter uses its province's custom as a little game (designed in parallel by another session:
> treat it as a step called by name, `custom:<province>`).
>
> Deliver: each chapter's beat sheet, its steps as the quest data would hold them (in your document, as a table, not
> code), every line of dialogue and every letter in the voice, the choices and what they change, the stamps and
> keepsakes. The finale. Three promotion letters (an early grade, Grade 10, Grade 20) and the rule for the rest. The
> Census Book's finished state. Mock up the finale's key screens, a promotion letter and the complete Census Book at
> phone and computer size. Read-through notes: where the writing rules (rpg-design 10.5) bite.
>
> Branch `design-m4`. Document `docs/design/m4-volume-one.md`. Canvas title "Ministry Permits: Volume One".

### M5: the town's pastimes

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly.
>
> **Your scope: milestone 5** (`docs/rpg-milestones.md`; rpg-design 13): **fishing** (13.2), **postcards** (13.2a,
> built as a keepsake viewer in milestone 2: design the pastime around it), **the gnome census** (13.2b), **townsfolk
> favours and chains** (13.2c), **passenger rides**, **the car show** (13.1), `pickPlaces` (where each pastime
> happens, through `src/lib/story-places.js`), and **Hazard's Waters** (water in one in three provinces, handed to the
> world and province sessions: design what the layer needs from it, not the terrain). Deliveries is the model: read
> `src/rpg/pastimes/deliveries.js`, `src/rpg/ui/Deliveries.jsx` and the main canvas's row 10 to see how a pastime is
> designed, paid and felt.
>
> Each pastime gets its own themed look (owner: no two generic), a daily rhythm without chores (rpg-design 3.2), no
> fail state, pay inside `docs/economy.md`, and what it records. For each: the loop in a paragraph, every screen at
> phone size and the main one at computer size, the copy, and its questions. Asset needs go in a list matching
> rpg-design 13.3.
>
> Branch `design-m5`. Document `docs/design/m5-pastimes.md`. Canvas title "Ministry Permits: the town's pastimes".

### M6: companions, conversations and the desk

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly.
>
> **Your scope: milestone 6** (`docs/rpg-milestones.md`): **the companion pool** beyond Common (Eccentric at Grade 5,
> Provincial at a province's Freeholder standing, Royal at Grade 15 or a champion beaten; `docs/companions.md`,
> rpg-design 12.2 and the Companion Contract, `src/rpg/companions/`); **the conversation system** (rpg-design 19: the
> two camera languages, the conversation shot, the engine, tension); **rivals and their challenges** with the needling
> voice rule (moved here from milestone 3: rpg-design 19.6 and 20, question 3; a rival's sting is needling, never
> cruelty); and **the owner's desk areas** (Pacing, story, Ballot box, prompt packs: `docs/owners-desk.md`, rpg-design
> 21). Read the companion screens on the main canvas (row 9, "A first companion") and `src/rpg/ui/Companion.jsx` to continue their look.
>
> The desk is the owner's only: design nothing a player could reach, and name every admin-side action so the build
> session can lock it down (the owner wants no admin feature reachable by a bad actor). For each part: the flow, every
> screen at phone and computer size (the desk at computer size first), the copy, what it reads and writes, and its
> questions.
>
> Branch `design-m6`. Document `docs/design/m6-companions-conversations-desk.md`. Canvas title "Ministry Permits:
> companions, conversations and the desk".

### M7: the Compendium engine

> You are a design session for Puttlandia's Ministry Permits layer. First read `docs/rpg-design-sessions.md` in full
> and follow it exactly.
>
> **Your scope: milestone 7** (`docs/rpg-milestones.md`): **dealt monthly chapters** (`docs/compendium.md` 3a,
> `docs/monthly-provinces.md`), **the volume engine** (compendium 3 and 4: how a volume is preproduced and checked),
> **champions as epilogues** (a province's champion, met after its chapter), and **the compendium checks** (compendium
> 5). Read `docs/volumes/volume-two.md` for the next volume's shape, and `src/rpg/quests/` for the engine the volumes
> run on.
>
> This is more system than screens: deliver the engine's design in words (what is dealt, from what, with which seed,
> and what the hero touch is), the data shapes in a table, the checks as a list a test could run, and the player's side
> mocked up (a dealt chapter arriving, a champion's epilogue, the passport and Census Book after a few months) at phone
> and computer size. Stories end when they end: an epilogue closes a story, it never stretches one.
>
> Branch `design-m7`. Document `docs/design/m7-compendium.md`. Canvas title "Ministry Permits: the Compendium".

## 7. After the sessions

The owner reads each PR and canvas, answers the questions, and merges what she approves. The build session then
scopes each milestone in `docs/rpg-milestones.md` from the merged design, as milestone 3 was.
