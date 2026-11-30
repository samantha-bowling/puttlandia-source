# Ministry Permits, milestone 3: the ground (steps 3.4 to 3.7)

> **Reconciled 2026-11-14** with the other milestone designs in `docs/design/reconciliation.md`. Where this document
> and that one disagree, that one wins once the owner approves it.

A design session's document (`docs/rpg-design-sessions.md`), written 2026-11-14 on branch `design-m3a`, cut from
`main` at `7593dfb`. Design and mockups only: no game code, no tests, no strings in `src/lib/strings.js`. The build
session on `rpg-m3` builds from what the owner approves.

**The canvas**: "Ministry Permits: milestone 3, the ground" (a private design canvas), 49 boards. Four rows, one per step, each
opening with its look sheet, then the screens, the busiest one at 360 by 740 and the main one at 1280 by 800, then a
"why" sticky and an "ask" sticky. The hole, map and town backgrounds are the game's own screenshots
(`qa/baseline/engines/`, every Polyfork model as its understudy, as the engines' check draws them), with the new
pieces drawn over them.

**Read against**: `docs/rpg-design.md` 5.3, 7, 8, 11, 12.1, 19.6, 21.1; `docs/rpg-milestones.md` 3, 3a, 3b; the
owner's canvas "Ministry Permits: second round", rows 10 to 12 (read only); and the code: `src/lib/round.js`,
`src/routes/play.jsx`, `src/game/engine.js`, `src/game/physics.js`, `src/routes/garage.jsx`, `src/lib/garage.js`,
`src/game/overworld/car.js`, `src/rpg/pastimes/deliveries.js`, `src/lib/world.js` (`worldState`),
`src/components/game/world/cards.jsx`, `src/people/web.js`, `src/chronicle/content.js` (`TASTES`), `src/rpg/tracks.js`,
`src/lib/facts.js`, `src/economy/`, and on `rpg-m3` `src/rpg/unlocks.js`, `standing.js` and `progress.js` (step 3.1).

Contents: 1. What the four steps share. 2. Step 3.4, dispensations and Ace on Appeal. 3. Step 3.5, the car.
4. Step 3.6, provinces. 5. Step 3.7, Regard and gifts. 6. Questions for the owner. 7. Proposed changes to the design
doc. 8. Dependencies on other milestones. 9. The build plan. 10. What the build session checks in the code first.

---

## 1. What the four steps share

### 1.1 The look, in one line per step

Each step is dressed as the real object of its job (`docs/rpg-design-sessions.md` 4a). None of the four borrows
another's materials, and none borrows Deliveries' courier kit or the passport office.

| Step | The job | The object | Its signature gesture |
| --- | --- | --- | --- |
| 3.4 Dispensations | A club secretary's indulgence, issued by the Ministry | **A voucher book of perforated tickets** (one book per dispensation, a stub per day's charge), **the scorecard** (pencil, ruled holes, a small ink mark per dispensation), and for an appeal **the Appeals Desk's round court stamp** | A ticket **torn along its perforation**, then a small mark inked on the card |
| 3.5 The car | A village garage's mechanic | **The parts bench**: a pegboard with painted tool outlines, three dashboard gauges of three notches, a carbon-copy **job card**, and the car's **service book**, stamped at each fitting | The ratchet's **zip-zip**, then SERVICED stamped in the book |
| 3.6 Provinces | A county's almanack-maker and its town clerk | **The Provincial Almanack** (a woodcut page: custom, odd thing, pride, weather saying), **the civic roll** of Standing with a crest that fills in, and **the Royal Cartographer's survey papers**, ribboned | The **ribbon snipped** across a new road; a quarter of the crest painted in |
| 3.7 Regard and gifts | Wrapping a present; a parish notice board | **Kraft paper, twine and a handwritten gift tag**; for a feud, **two rival petitions pinned to a notice board** | The **bow pulled tight**; a **signature added** to one petition |

### 1.2 Shared pieces (named once, so the build makes each once)

| Piece | Used by | Proposed home | Note |
| --- | --- | --- | --- |
| **The paperwork sounds**: a stamp's thump, a paper tear, a page turn, a ratchet, scissors, a bow pulled tight, a pencil stroke | 3.4 to 3.7, and every later milestone's paperwork | `src/lib/sound.js`, new methods on `soundFX` (`playPaper(kind)`), synthesised like the rest | `src/lib/sound.js` has golf's sounds only; the layer has none yet. The first track to need one makes the set; others add a kind at the end |
| **The buzzes** | 3.4 to 3.7 | `BUZZ` in `src/lib/haptics.js`: `tear: [6, 30, 6]`, `stamp: 22`, `ratchet: [8, 40, 8, 40, 8]`, `snip: 14`, `bow: [10, 60, 18]` (append only) | All silent with Vibration off, as today |
| **The scorecard strip** (one hole's line on a card, with its marks) | 3.4's result sheet; later the Census Book and rival matches (milestone 6) | `src/rpg/ui/Card.jsx` | Shared |
| **The crest** (a province's shield in five parts, filled by Standing) | 3.6's almanac, the map card, the Census Book folio (2.9 left "Standing's crest" for milestone 3), the passport | `src/rpg/ui/Crest.jsx` | Shared |
| **The gift tag** (Caveat on manila, a punched hole, twine) | 3.7; later favours (milestone 5) and companions' accessories (milestone 6) | `src/rpg/ui/GiftTag.jsx` | Shared |
| `InkStamp`, `VisaPage`, `SceneCard`, the pay slip, the wallet | Reused, never redrawn | `src/rpg/ui/Moments.jsx`, `Scene.jsx`, `Deliveries.jsx` | The appeal's stamp is an `InkStamp` with a smaller size and pen-blue ink |

### 1.2a 3D moments (owner, 2026-11-14)

Where a thing is the point of the moment, the real Polyfork model turns on a lit plinth instead of a drawing of it:
a little flair, never a cost the phone feels. On the pattern the Garage already has (`LiveCar.jsx`, with `LiveBall` and
`LiveCitizen`), and within the economy's turntable rule (`docs/economy.md` 12).

| Moment | What turns | Model |
| --- | --- | --- |
| **A gift chosen** (3.7) | The thing itself, on a plinth at the top of the gift tray, as soon as it is tapped | The garden's crops (`strawberry-crop-6bec33`, `sunflower-80ce15`, `pumpkin-5f977e`, `turnip-crop-a5b3b7`, `corn-crop-b71f2f`, `staked-tomato-crop-588b3d`) and the four souvenirs (5.2) |
| **A gift wrapped** (3.7) | The paper folds over the thing (drawn, a second), then a wrapped present drops onto the plinth with a small bounce and turns once | `wrapped-present-pile-b2ddd9` (one present of the pile, if its knobs allow; else the pile, which reads as generous) |
| **The parts bench** (3.5) | The live car on the Garage's existing turntable, with the parts mounted; after "Fit it" it turns a quarter to show the new part | The car's own model through `LiveCar`, the parts from primitives (3.7) |
| **Freedom of the Province** (3.6) | The province's landmark turns once on a plinth above the crest | The landmark model the district and its map miniature already use (Fondant Hills' great layer cake, `layer-cake-45d142`) |

Not on the hole while the ball is in play (the pillar), and not for every small step: a Standing step below Freedom,
a dispensation and an appeal stay paper.

**Cost, so it stays affordable on a phone**:

- **One live model at a time**, loaded only when its screen opens and let go when it closes (models cached by the
  Polyfork module, so the second gift is quick).
- **The scene behind pauses** while it turns: the town and the districts already have `setPaused` (`src/game/town.js`),
  and the map's engine pauses the same way; the scene keeps its last frame, dimmed, under the sheet. Never two WebGL
  scenes drawing at once.
- **The graphics tier** (`src/lib/graphics-tier.js`): on light, the plinth draws at a pixel ratio of 1.25 without
  antialias and turns at half the frame rate.
- **Calm mode**: still, at its best angle, drawn once. **A lost WebGL context** (iOS drops them) or no Polyfork: the
  flat drawing, as `LiveCar` falls back to a block.
- **Shared tool**: `LiveModel` (`src/components/game/LiveModel.jsx`), any Polyfork asset by id with its knobs, sized by
  `src/game/fit-model.js`, a turn speed and a "turn once" mode; `LiveCar` becomes a thin use of it. On main's side,
  because the Pro Shop's grand prize turntable wants the same thing (economy 12). Sizes and knobs of each model are
  checked at build time in a browser that reaches polyfork.dev.

### 1.3 New slots and hooks on main's side (all empty with the flag off)

| Name | On | What the layer puts there | Step |
| --- | --- | --- | --- |
| `hole.tee` | The hole screen, under the stroke pill | The carried strip (3.3) and the dispensation key | 3.3, 3.4 |
| `hole.overlay` | The hole screen, over the 3D | Survey labels (3.3), the Gimme Ribbon's tape, Preferred Lie's circle, the appeal's stamp | 3.3, 3.4 |
| `hole.card` | The result sheet, under the headline | The scorecard strip with its marks | 3.4 |
| `world.gate` | The map's locked-gate card (`LockedCard` in `world.jsx`) | Both keys: stars or survey papers | 3.6 |
| `world.province` | The map's hole and district cards | The crest and the Almanack key | 3.6 |
| `garage.tab` | The Garage's tabs | The Parts tab and its bench | 3.5 |
| `town.bubbleKeys` | The town's and districts' thumb zone, while a bubble is up | The Give key (and milestone 6's chat key beside it) | 3.7 |

And one **round object** the hole screen hands its `hole.*` slots, on the map's `errands` pattern
(`docs/rpg-milestones.md` 3b): `round = { state(), takeBack(), canPlace(x, z), placeAt(x, z), holeOut(), waive(entry),
onEvent(kind, fn) }`. The layer asks; the hole screen owns the card and the engine. With nobody calling it, nothing
changes.

### 1.4 Facts, record and the economy

- **Facts**: no new kinds are needed. Dispensations use `item.used` (`{ item: "<permit id>", how: "dispensation" }`);
  gifts use `item.given` (subject `to`, with `item`, `tags` and `verdict`); taking a side uses `dialogue.chose`
  (`{ quest: "feud:<id>", choice: "<side>" }`). `round.finished` gains three fields: `card`, `waived` (how many) and
  `appeal`. `FACT_KINDS` stays as it is.
- **Record**: the record's new fields, each with its sanitize and merge rule and a test (`src/lib/ministry-record.js`):
  `keys` (3.5, cars issued by a second key), nothing for 3.6 (papers are worked out), and `regard` is not stored
  (worked out from the Ledger, 3.7). The device block's `charges` counter (reserved for this, `src/lib/save.js`) holds
  3.4's.
- **Prices** sit in `src/economy/prices.js` as new kinds' rows: `permit` (3.3 and 3.4) and `carstat` (3.5), each with
  a floor. Parts are the Catalogue kind `part` (step 3.2).

---

## 2. Step 3.4: dispensations and Ace on Appeal

### 2.1 The rule this step lives by

**A dispensation changes the card, never the ball's physics.** Physics, the generator, the robot and
`GENERATOR_VERSION` are untouched, and the golden-holes test proves it. Two of the four do move the ball's position (a
Mulligan puts it back where it was struck; Preferred Lie moves it up to a metre): that is the ball being placed, as a
referee would, never a change to how it rolls. Question 1 asks the owner to confirm this reading.

The engine keeps counting what really happened: `world.strokes` is every swing and penalty, as today. The **card** is
worked out from that and the round's waived entries, in one place, `scoreCard`:

```
scoreCard({ swung, penalties, waived = [] })
  card   = swung - struck (Mulligan: the stroke and its penalty) - waived water (Water Wings) + given (Gimme: 1)
  ace    = swung === 1 and nothing waived      (the first swing from the tee went in)
  appeal = card === 1 and not ace              (only a Mulligan can make it)
```

Every reader of "an ace" reads `card.ace`, never `strokes === 1`. Today five places read the stroke count instead,
and each would credit an appeal as an ace:

| Where | Today | With the layer |
| --- | --- | --- |
| The Hall of Aces plaque and `devices[d].aces` (the "Hole in one" stamp, `ach-ace`) | `recordRound`: `strokes === 1` | `recordRound` is told `ace: card.ace` |
| The world's `aced` (the ace badge on the stars, the convertible's `acedHoles`) | `recordResult`: `strokes === 1` | `applyWorldResult(..., { ace: card.ace })` |
| Ace coins (100) | `coinsForResult(strokes)` | Paid as the card's result otherwise would be: an appeal on a par 3 pays as under par (60) |
| The result sheet's kind, the Ace Party pick, the postcard | `resultKind(strokes)` | A new kind, `Appeal`, from the card |
| The parade, the letterbox, `ace_provinces` | The engine's `finishHole`: `world.strokes === 1` | Unchanged: an appeal has two swings, so the engine never thinks it is an ace. The Gimme Ribbon's `holeOut` passes `given: true` so a one-swing gimme never starts the parade |

The step's adversarial review (milestones 3.4) checks each row with a test.

### 2.2 The four, in play

| Permit | Grade | Charges | When the key offers it | Using it |
| --- | --- | --- | --- | --- |
| **Mulligan Voucher** | 1 | The day's | The ball is at rest, not holed, and a stroke has been taken | Tap to tear (the ticket half-tears: "Take back stroke 3?"), tap again to use. The ball glides back to where stroke 3 was struck from (`world.lastRest`); the stroke and any penalty it took are struck off the card; windmills and bumpers carry on in their own time |
| **Water Wings** | 4 | The day's | Never on the key: it acts by itself | The first water penalty of the hole is waived. The splash happens as today; an armband bobs up where the ball went in and the pill reads "Penalty waived" |
| **Gimme Ribbon** | 7 | The day's | The ball is at rest within 0.9 m of the cup | The key shows the distance ("0.6 m"). Tap: a tailor's tape unrolls from ball to cup. Tap again: the ball is walked in and the card adds one stroke |
| **Preferred Lie** | 9 | The day's | The ball is at rest and a stroke has been taken | Tap: a chalk circle of 1 m appears round the ball and the ball can be dragged in it (arrows move it 10 cm with a keyboard). The circle is mint where the ball may go (on the lane, clear of obstacles, water and the cup, and where a ball would stay at rest) and pink where it may not. "Place it here" uses the charge; "Cancel" costs nothing |

- **One key, at most.** The pillar holds (rpg-design 3: two quiet labels and one button on the hole). The key sits at
  the bottom centre above the hint line, where either thumb reaches it (there is no handedness setting, so the centre
  serves left and right hands alike). It shows only while a dispensation can be used, and goes while the ball moves.
  When two can be used at once (a ball at rest 0.6 m from the cup, with the Mulligan and the Gimme carried), the key
  reads "Dispensations" with a 2, and a tap fans the two tickets above it. Water Wings never needs the key.
- **Two taps, no timer.** The first tap arms ("Tear it off?"), the second uses; a cancel key beside it disarms; putting
  instead also disarms. Nothing counts down. A mistaken tap costs nothing.
- **Charges.** Each dispensation has one charge a day, two from Grade 10, three from Grade 20 (`isOpen("charges:2")`
  and `"charges:3"` from the Unlocks table), refilled at UTC midnight with the daily hole. The ticket book shows the
  day's stubs; a used stub is torn. With no charge left the dispensation is greyed on the tee strip ("Back at dawn")
  and never offered on the key.
- **Where they work**: every hole that counts (daily, weekly, remix, duel, world, quick play, built holes, champions'
  holes). Never on the entry hole, the tester pack, practice from the Hall of Aces or a draft: the strip says nothing
  and the key never shows (rpg-design 7.5).
- **Survey permits** (3.3) leave no mark; dispensations do.
- **In the wallet** (owner, 2026-11-14, `docs/design/reconciliation.md` question 4): a dispensation takes one of the
  wallet's sleeves (one to three, `wallet:1..3`), like a survey permit, so the player chooses what to carry. Water Wings
  acts only while carried.
- **As built** (step 3.4, part 3): a metre is a few pixels on a phone's whole-hole view, so Preferred Lie's circle is
  drawn twice: faintly on the course, and magnified as a chalk card above the buttons, turned as the camera sees the
  hole, where the ghost is dragged and the arrows move it 10 cm as the card shows it. The first-time tip shows once per
  dispensation (the record's `shown`), naming it. The Mulligan's dashed ghost marks where the last stroke was struck.
- **The tee rule** (owner, 2026-11-14, reconciliation C11): before the first putt, `hole.tee` shows the carried strip
  and at most one match line (a rival's or a champion's target, never both); while playing, at most two chips (the
  watch, the range) and this one key. Nothing else joins the strip.

### 2.3 The card's mark

- **On the hole**: the stroke pill counts the card, not the swings. When a dispensation changes it, the pill shows
  the change once: the old number with a pencil line through it and the new one beside it, then settles to the new
  number with a small ink mark in the pill's corner (the ticket's emblem) for the rest of the hole.
- **On the result sheet** (slot `hole.card`): one line of a real scorecard under the headline: the hole's name, the
  card's strokes in a pencilled box, and one small ink mark per dispensation used, each named for a screen reader.
  "Your card: 3. Written with a Mulligan Voucher." Swings are not shown: the card is the score.
- **Stars, bests, challenge targets, championship finishes** are the card's strokes (the one rule, rpg-design 7.5).
- **Telemetry stays the ball's**: the hole's play report (`report` in `play.jsx`) sends what the ball did (the
  engine's strokes), so dispensations never teach the generator or move a robot's par. Today the two are the same
  number, so with the flag off nothing changes.

### 2.4 Ace on Appeal

- **What it is**: a Mulligan on the first swing, then the second swing holed. The card says 1 and stars count it.
- **The moment**: the ball drops with the ordinary hole-in sound and confetti (the engine sees two swings). Then, over
  the hole, the Appeals Desk's stamp comes down: round, pen-blue, about 60% of the ace stamp's size, "APPEAL UPHELD /
  Ministry of Luck · Appeals Desk / Par 3", with a softer thump. No letterbox bars, no parade, no postcard. If a
  companion is by the tee (whichever step builds the seat by the tee), it does its short cheer.
- **The sheet**: the headline "Ace on Appeal", the sub "1 on the card, on appeal. The Ministry of Luck has reviewed
  the footage.", the card's line with the Mulligan mark, stars as earned (three: under par), and the ace badge on the
  stars is not shown.
- **Never an ace anywhere** (the owner's rule): no Hall of Aces plaque, no ace counter, no "Hole in one" stamp, no
  `aced` on the world (so no credit toward the convertible), no ace coins, no Ace Party pick, no province's first-ace
  parade, no Gazette front page. Grade merit is the under-par row (+15), not the ace's +25.
- **Counted on its own**: `round.finished` carries `result: "Appeal"`, so the Ledger counts appeals by that subject
  with no new field. The passport's visa page shows a small Appeals Desk stamp once one has been won, with the count
  ("Upheld on appeal: 2").

### 2.5 Challenge links: `&d=`

- A link made from a round that used dispensations carries their count: `&d=2` (0 to 9; `validateSearch` keeps
  anything else out). The sender's own `challengeUrl` adds it.
- **The receiver sees it** under the hole's challenger chip: "Beat 3 from Gallant Turnip, set with 1 dispensation",
  with a small ticket mark. A tap explains: "A Ministry permit that changes the card, never the ball." On the result
  sheet the duel line says the same. Today's board and the Post Office show the mark beside the target
  (`save.challenges[key].d`, a new field with its sanitize and merge rule: the lower `target` wins, and its `d` with
  it).
- **The sender's best keeps its count too** (owner, 2026-11-15): `results[seed].d`, the dispensations on the card that
  set the best (the cleaner card at the same best), so the Post Office's "Copy challenge link" carries `&d=` like the
  result sheet's, and today's board marks the player's own row. Same format, 7.
- **The receiver may use their own**, and their reply link carries their own count.
- **With the layer off for the receiver**: question 2 (my choice: the mark shows anyway, in plain words, because it is
  about the score's honesty, not the story).

### 2.6 Screens (row 1 of the canvas)

| Board | What |
| --- | --- |
| `DispLook` | The look sheet: the voucher book, the scorecard, the tape, the chalk circle, the armband, the Appeals Desk stamp; palette, type, the gesture |
| `DispTee` | On the tee: the carried strip with the Spirit Level and the Mulligan Voucher (one stub left today) |
| `DispKey` | The ball at rest after stroke 3: the key, "Mulligan · 1 today" |
| `DispArmed` | Armed: the ticket half-torn, "Take back stroke 3?", where the ball would go shown as a dashed ghost; Cancel beside |
| `DispStruck` | After: the ball back at the strike spot, the pill "~~4~~ 3" with the voucher's mark |
| `DispWings` | Water Wings: the splash, the armband, "Penalty waived" on the pill |
| `DispGimme` | The Gimme Ribbon: the tape from ball to cup, "0.6 m · Gimme" armed |
| `DispLie` | Preferred Lie: the chalk circle, mint where allowed, the ball dragged, "Place it here" and "Cancel" |
| `DispFan` | Two at once: the key fanned into the Mulligan and the Gimme |
| `DispCard` | The result sheet with the scorecard strip |
| `AppealStamp` | The Appeals Desk's stamp over the hole |
| `AppealSheet` | The Ace on Appeal sheet |
| `DispLink` | A challenge received: "set with 1 dispensation" and its explanation |
| `DispWallet` | The wallet's dispensations: stubs, one done for today ("Back at dawn"), one "Opens at Grade 7" |
| `DispFan360` | The busiest, at 360 by 740 |
| `DispDesk` | On a computer: Preferred Lie, with the strip and the key |

### 2.7 Copy (`disp*`, `appeal*`; drafts for the owner's read-through)

| Key | Words |
| --- | --- |
| `dispMulligan` | Mulligan Voucher |
| `dispWings` | Water Wings |
| `dispGimme` | Gimme Ribbon |
| `dispLie` | Preferred Lie |
| `dispKeyMulligan` | Mulligan |
| `dispKeyGimme` | Gimme · {m} m |
| `dispKeyLie` | Preferred Lie |
| `dispKeyMany` | Dispensations |
| `dispToday` | {n} today |
| `dispArmMulligan` | Take back stroke {n}? |
| `dispArmGimme` | Take the gimme? One stroke. |
| `dispTear` | Tear it off |
| `dispCancel` | Keep playing |
| `dispPlace` | Place it here |
| `dispPlaceNo` | Not there. On the lane, clear of everything. |
| `dispStruck` | Stroke {n} struck off the card. |
| `dispWaived` | Penalty waived |
| `dispGiven` | Given. One stroke. |
| `dispDawn` | Back at dawn |
| `dispOpens` | Opens at Grade {n} |
| `dispCardLine` | Your card: {n}. |
| `dispCardWith` | Written with {list}. |
| `dispFirstTip` | Your {name}: one a day, two from Grade 10. It changes the card. The ball, as ever, is on its own. |
| `dispFine1` | Not valid on Sundays in leap years. This has never come up. |
| `dispFine2` | Voucher must be torn, not cut. The Ministry can tell. |
| `dispFine3` | The armbands are inflated by the Ministry's own lungs. |
| `dispFine4` | 0.9 metres, measured by the Ministry's own tailor, who rounds generously. |
| `dispFine5` | A lie is preferred, never insisted upon. |
| `appealHead` | Ace on Appeal |
| `appealSub` | 1 on the card, on appeal. The Ministry of Luck has reviewed the footage. |
| `appealStampTop` | APPEAL UPHELD |
| `appealStampDesk` | Ministry of Luck · Appeals Desk |
| `appealCount` | Upheld on appeal: {n} |
| `dispLinkSet` | set with {n} dispensation / set with {n} dispensations |
| `dispLinkWhat` | A Ministry permit that changes the card, never the ball. Fair is fair. |

The fine print is one dealt clause per permit, the same for every holder that season (rpg-design 7.7), from the same
deal as 3.3's.

### 2.8 Discovery, states, sound, every player

- **Found by**: the Records Office's permit counter (3.3) lists the dispensations with "Opens at Grade N" from the
  Unlocks table; the Mulligan Voucher is buyable at Grade 1. The first time a carried dispensation can be used, the
  key wobbles once and the first-time tip shows above it (once ever, kept in the record's `seen`). The clerk
  gains one layer line about vouchers (`layerOffers`; the fixed cast's own quips are frozen) once a player holds a permit. In the first month (rpg-design 21.1)
  this lands at day 7 ("the first permit used").
- **First time**: the tip above. **Locked**: the wallet's tile says "Opens at Grade 4" (Unlocks). **Done for today**:
  greyed on the strip, "Back at dawn", never on the key. **Away for weeks**: nothing to catch up; charges are simply
  full. **No signal**: all on the device. **Two devices**: each device counts its own uses in its block
  (`charges["<permit>:<day>"]`), and the day's charges left are the allowance minus the sum over devices; two
  devices offline on the same day might each use the last one (a comfort tool: accepted, never repaired by taking
  anything back). **Flag off**: no strip, no key, no card marks; scoreCard with no waived entries is today's.
- **Sound and buzz**: the tear (a short noise burst, high-passed, falling) and `BUZZ.tear`; the card's mark a soft
  stamp at half volume; the Gimme's tape a quick ratcheting whirr; the appeal's stamp the stamp at full with
  `BUZZ.stamp`. Silence with sound off.
- **Screen readers**: the key reads "Mulligan Voucher, 1 left today. Take back stroke 3." Armed, it says "Press again
  to take back stroke 3, or Keep playing." The card's change is said once through the hole's live region. **Calm
  mode**: the ball appears at once at its new spot; the tear and the stamp show their end frames. **High contrast**:
  the tickets keep their ink outline; the chalk circle uses ink and paper. **Large text**: the key grows to two lines
  before it shrinks a word. **Keyboard**: D opens the key's choice, Enter arms and uses, Escape cancels; Preferred Lie
  moves with the arrows.
- **In the world**: nothing new. The ball and the course are as they are.

### 2.9 What it reads and writes

| Reads | Writes |
| --- | --- |
| The wallet's carried permits (3.3's record) | `devices[d].charges["<permit>:<YYYY-MM-DD>"]`, +1 per use; the layer drops other days' keys from its own device's block when it writes |
| Grade (`progressOf`, `isOpen("charges:2" / "charges:3")`) | The round's `waived` list, held by the hole screen and passed to `keepRound`, so `settleRound` and `scoreCard` see it |
| `world.lastRest`, the ball, the cup, water and obstacles through the round object | `item.used` `{ item, how: "dispensation" }` per use; `round.finished` with `card`, `waived`, `appeal` |
| | `save.challenges[key].d` from a link's `&d=` |

### 2.10 Prices

Bought once at the Records Office (rpg-design 7.6), beside 3.3's survey permits: **Mulligan Voucher 300, Water Wings
300, Gimme Ribbon 300, Preferred Lie 500** (question 8; owner, 2026-11-14: the three on the typical tier, Preferred Lie
grand, like the Rangefinder). Each sits in the band of the survey permits, near the
penny end of `prices.js`, about half a day for a daily player.

---

## 3. Step 3.5: the car

> **Added (owner, 2026-11-14, `docs/design/reconciliation.md` O1)**: a companion coming along is this step's last
> sub-step, promised by step 2.7 "with the car and the town in milestone 3". The switch on the companion's page
> ("Comes along", one at a time); the seat on the map engine as drawing only (`errands.seat(body)`, which takes a person
> too, for milestone 5's passenger rides); at the citizen's heels in town and the districts; `companion.along` (exists)
> reported once a day. Milestone 6's "Sits by the tee" reads the same switch. Designed in the build's mockup pass.

> **As built (2026-11-16, step 3.5).** `src/rpg/car/stats.js`; the map engine's `setTune({ top, accel, grass,
> straight, kit })` and `seat(body)`; the town's and districts' `setFollower(spec)`; the Garage's slots `garage.tab`,
> `garage.ticket` and `garage.car`; `save.ministry.keys` and `companions.along` (no format change). Choices made in the
> build: the roof rack is drawn at Boot 1 too (empty, as the table says) for a player in the layer; no bonnet scoop on a
> car with no bonnet (the vans, the bus); the convertible carries its load in the back seats; "Comes along" is its own
> switch beside "Sits by the tee" (owner, 2026-11-16); parts come from the day's first round and its first First class,
> and two devices offline on one day may each earn them (accepted, as charges are).

### 3.1 The stats and what they do

The Garage's keeper is the prickly one (`CAST.keepers.garage`, temperament `prickly`), and the bench is his.

| Stat | Level 1 (every car today) | Level 2 | Level 3 (opens at Grade 10, `car:level-3`) | You see it |
| --- | --- | --- | --- | --- |
| **Engine** | `TOP_SPEED` 40, `ACCELERATION` 34 | 44, 38 | 48, 42 | A louder purr; a puff from the exhaust; a bonnet scoop at 3 |
| **Tyres** | Off the road at 0.72 of the speed; the fragile item's jostle on grass 0.9 | 0.82; 0.6 | 0.92; 0.3 | Chunkier tyres; less dust and wobble on grass |
| **Boot** | 3 parcels | 4 | 5 | A roof rack: empty at 1, one parcel at 2, two and a suitcase at 3 |

- **Upgrades belong to the player**, not the car: switching cars keeps them. The car engine takes them through one new
  call, `setTune({ top, accel, grass })`, from the world screen, only with the layer on and the player playing.
  With the layer off (or switched off in Settings) every car drives exactly as today.
- **Gentle drives** ("Drive me there") use `GENTLE_POWER` of the tuned top speed, so a better Engine makes them quicker
  too. The good time a round is judged by stays worked out from road lengths at a fixed speed
  (`GOOD_TIME.gentleSpeed`), so an Engine makes First class easier: that is what it is for.
- **The Boot in Deliveries**: `PARCELS` becomes the Boot's level plus two (3, 4, 5), and the kei van's trait adds one
  more. The extra parcels go to people like the others; the round still pays by class (question 4: my choice is that
  pay stays 150 to 250, and each extra parcel's recipient warms to the player as a small kindness in Regard, 3.7).
  The manifest grows a row per parcel; the luggage tags over the stops are the same.

### 3.2 Each car's trait

A trait shows only what the game does today (the voice rule). Each car has its nickname always, and its effect line
only once the system behind it exists.

| Car | Nickname (always) | Effect (shown when live) | Live in milestone 3? |
| --- | --- | --- | --- |
| Hatchback | The friendly car | Passengers warm to you a little more | No: passenger rides are milestone 5 |
| Kei van | The parcel van | One more parcel on a round | **Yes** |
| Camper | The one for pulling over | A quiet moment pulled over counts as companion care | No: pulling over is not in a milestone 3 step (see 8) |
| Rover | The moon car | No slowing on rough ground, anywhere | **Yes** (the Tyres' grass factor is 1 for the rover) |
| School bus | The big yellow one | Carries passengers in groups | No: milestone 5 |
| Convertible | The show's darling | Its finish counts double at the car show | No: milestone 5 |
| Wedge | The quick one | A little quicker on long roads (+2 top speed above 30 m of straight) | **Yes** |

### 3.3 The second keys: every car earned without golf

The golf keys in `CARS` stay as they are. With the layer on, each car gains a second key as a row in the Unlocks
table (`car:<id>`), whichever comes first. The cars a second key has opened are written to the record
(`save.ministry.keys`, a union set) the first time the layer sees them open, so a car once issued stays issued with
the layer off, as a gate does. `carStatus` reads that set beside its own rule (question 6 has the table to approve).

| Car | Golf key (today) | Second key (proposed) |
| --- | --- | --- |
| Kei van | 40 lost balls | Already a non-golf key (lost balls are found driving) |
| Camper | 25 rounds on the map | Driving knack, step 2 (deliveries) |
| School bus | 60 stars | Grade 6 |
| Convertible | Aces on 3 holes | Grade 8 |
| Wedge | 10 perfect holes | Grade 12 |
| Rover | Every hole in Lunar Dairy | Freeholder of Lunar Dairy |

The motor pool's ticket for a car not yet issued shows both, golf's on top: "12 of 60 stars" and under it, in the
Ministry's type, "or Grade 6".

### 3.4 The parts bench: prices

Bought at the Garage's Parts tab with coins and parts. Each level is one purchase, keyed `carstat-<stat>-<level>`
(economy 6.2), so two devices never buy the same level twice.

| Level | Coins | Parts | Opens | A daily player |
| --- | --- | --- | --- | --- |
| 2 | 800 | 4 | Grade 1 | A few days of deliveries (economy decision 8) |
| 3 | 2,500 | 8 | Grade 10 | Two to three weeks for all three |

Parts are the Catalogue kind `part` (step 3.2), held as gained minus used per device. Question 3: **one part**,
"Spare Parts, Assorted" (my choice), or three. With one, any part fits any stat, and the bench's charm is in what the
mechanic finds in the crate, not in collecting three piles. Deliveries pay them (step 3.2 sets how many; this design
assumes one for the day's first round and one more at First class).

### 3.5 Screens (row 2 of the canvas)

| Board | What |
| --- | --- |
| `CarLook` | The look sheet: pegboard, gauges, job card, service book, the crate; palette, type, the gesture |
| `CarBench` | The Parts tab: the live car on the Garage's turntable (1.2a), the three gauges, the pegboard of what's held, the job card for the stat chosen, "Fit it" |
| `CarFitted` | The fitting: the ratchet, the gauge's needle moving a notch, SERVICED stamped in the service book |
| `CarShort` | Not yet: short of parts, and level 3 "Opens at Grade 10" |
| `CarPool` | The motor pool with second keys on the tickets |
| `CarTrait` | A car's plate with its trait (the kei van) |
| `CarManifest` | Deliveries: the manifest with four parcels, the fourth "in the rack" |
| `CarMap` | The car on the map with its roof rack loaded, and the bonnet scoop |
| `CarBench360` | The busiest, at 360 by 740 |
| `CarDesk` | The bench on a computer |

### 3.6 Copy (`bench*`, `carTrait*`)

| Key | Words |
| --- | --- |
| `benchTab` | Parts |
| `benchEyebrow` | The parts bench |
| `benchKeeper` | Engine, tyres, boot. Pick one. I don't do "a bit of everything". |
| `benchEngine` / `benchTyres` / `benchBoot` | Engine / Tyres / Boot |
| `benchEngineDoes` | Quicker off the line, faster on long roads. |
| `benchTyresDoes` | Grips on grass and sand. Fragile things ride steadier. |
| `benchBootDoes` | One more parcel on a round. |
| `benchLevel` | Level {n} of 3 |
| `benchCost` | {coins} coins and {parts} parts |
| `benchFit` | Fit it |
| `benchShort` | You hold {have} of {need} parts. Deliveries bring them. |
| `benchShortCoins` | {n} coins to go. |
| `benchOpens` | Level 3 opens at Grade 10. |
| `benchDone` | Fitted. Level {n}. |
| `benchServiced` | SERVICED |
| `benchYours` | Fitted to you, not the car. Whatever you drive, it drives like this. |
| `benchHeld` | Spare Parts, Assorted · {n} |
| `benchCrate1` | One crate. In it: a spring, a sprocket, half a horn and a note saying "sorry". |
| `benchCrate2` | One crate. Smells of oil and ambition. |
| `carKeyOr` | or {rule} |
| `carIssuedMinistry` | Issued by the Ministry |
| `carTraitKei` | One more parcel on a round. |
| `carTraitRover` | No slowing on rough ground. |
| `carTraitWedge` | A little quicker on long roads. |
| `carNickHatch` … `carNickWedge` | The nicknames above |

### 3.7 Discovery, states, sound, every player

- **Found by**: the Garage's sign carries the pink dot (`setActivities`, source `"rpg"`) the first time the player
  holds enough for a level, once; the Parts tab is there from the first visit after the layer is taken up. Deliveries'
  pay slip names the part ("And one crate of spare parts"). The mechanic gains two layer lines about the bench (`layerOffers`). In the
  first month this lands at days 7 to 14.
- **First time**: the keeper's line, and the bench opens on the Boot (the one with an effect a new player can feel at
  once in Deliveries). **Locked**: level 3's notch has a padlock, "Opens at Grade 10". **Short**: the job card says
  what is missing, never "you can't afford". **All done**: three full gauges, the keeper's grudging line ("Nothing
  left to fit. Go and drive it."). **Before the shop opens** does not arise (the layer releases after 23 November).
  **Away for weeks**: nothing changes. **Two devices**: a level is a purchase by key; parts used are per device and
  summed. **Flag off**: no Parts tab; every car drives as today; cars issued by a second key stay issued.
- **Sound and buzz**: the ratchet (four quick clicks) and `BUZZ.ratchet`; the service book's stamp; the engine's purr
  on the map is a pitch shift of the existing drive, if there is one (no new audio files).
- **Every player**: each gauge is a real `meter`-like readout with a spoken label ("Boot, level 2 of 3"); the job card
  is a dialog with focus; the turntable keeps its description. Calm mode: the needle jumps.
- **In the world**: the roof rack, the scoop and the chunkier tyres are drawn from primitives on top of the Polyfork
  car (`src/game/overworld/car.js`'s `mountCar`), sized from its measured box, so they fit any car; to check at
  build time against each of the seven models.

### 3.8 What it reads and writes

| Reads | Writes |
| --- | --- |
| The wallet's balance (`wallet`), parts held (`gained` minus `used` of `part:*`) | `purchases`: `carstat-<stat>-<level>` with its price; `devices[d].used["part:spare"]` += the parts |
| Grade (`isOpen("car:level-3")`, `car:<id>` rows), the Driving knack, Standing | `save.ministry.keys` (cars a second key opened) |
| The car's measured size, for the parts drawn on it | The car's tune, set on the map engine each load (never stored: worked out from purchases) |

---

## 4. Step 3.6: provinces

### 4.1 A province pack (`src/rpg/provinces/`)

The founding four are written by hand (below); later ones are dealt at approval (milestone 7). The pack holds only
what the RPG adds (rpg-design 11.1): the almanac, the delegate, the flavour permit, and fields milestones 5 to 7 fill
(the Provincial companion, the champion's epilogue, photo subjects, the fish table).

| | Fondant Hills | Windmill Canton | Pink-Beak Atoll | Lunar Dairy |
| --- | --- | --- | --- | --- |
| **Custom** | The village bake, judged with three forks | Telling the time by counting the turns | Every flamingo named and registered at the Tribunal | Milking by moonlight; the cows come in only for a song |
| **The odd thing** | The great cake has never been cut. It is mostly plaster | Two mills, one argument, several centuries | A hat was once registered as a flamingo. It has its papers | A toy rocket nobody remembers launching |
| **Pride** | The bandstand, which is mostly band | The west mill's flour, or the east mill's, depending who you ask | The pink paths | The milk, which is pale and faintly luminous |
| **Weather saying** | "Icing on the hills by morning, crumbs by noon." | "Wind from the west, the bread will be best." | "Pink sky at night, flamingos' delight. Pink sky at morning, flamingos regardless." | "When the moon is full, so is the pail." |
| **Delegate** (the greeter, `docs/founding-casts.md`) | The Village Crier | The Lock Keeper | The Beach Warden | The Moonwalk Guide |
| **Champion** (golf's) | The Sugar Tax Audit | The Annual Spin Cycle | The Flamingo Tribunal | The Full Moon Milk Run |
| **Flavour permit** (at Freeholder) | **The Iced Cup**: the cup is iced for the day | **The Courtesy Bow**: windmills bow as you pass | **The Standing Ovation**: flamingos applaud a good putt | **The Moon Dust**: the flag floats and the ball leaves a pale trail (question 7) |

The delegate is the province's greeter: already a person (`local:<province>:<greeter>`), already where visitors
arrive, and the one the Enumerator meets at the Welcome Gate after Volume One (`docs/volumes/volume-one.md` 4). The
delegate stands in the Legation (`Legation.jsx`) as the delegations already listed there do, and is named on the
almanac page.

### 4.2 The almanac page

The Provincial Almanack: one woodcut page per province, opened from the map's province card ("Almanack", slot
`world.province`), from the province's folio in the Census Book, and from the delegate's bubble at the Legation.
Top: the province's name in Newsreader capitals with the year's ornament, a woodcut vignette of its landmark (an
SVG engraving drawn once per founding province, in sepia on newsprint). Then four short entries (Custom, The Odd
Thing, Pride, Weather Saying), the delegate's name and where to find them, the champion's name, and at the foot
**the civic roll** (4.3). Nothing on it can be bought.

### 4.3 Standing: five steps, and where the player sees them

`standingOf` (step 3.1) works it out: Visitor, Regular, Local, Freeholder, Freedom of the Province. No numbers and no
bar: the **crest** fills in.

- **The crest**: the province's shield divided into four quarters and a crown. Visitor: the outline. Regular: one
  quarter painted. Local: two. Freeholder: three. Freedom: four and the crown, with a ribbon reading "Freedom of the
  Province". Each quarter is the province's own tincture and charge (a whisk, a sail, a flamingo, a crescent).
- **Where**: beside the province's name on the map's hole and district cards (small); on the almanac page (large, with
  the roll); on the Census Book folio (2.9 left the crest for this step); on the passport's visa page when Freedom is
  reached (a full-colour seal).
- **The civic roll** under the crest: the five steps as lines in a ledger, each reached one signed in Caveat with the
  day, the next one saying in a sentence what it brings, only if that is built. Today's table (Unlocks): Regular,
  favours (milestone 5: until then the line reads "The province knows your face"); Local, the province's collection
  stays on the shop shelf for you (economy, live); Freeholder, the flavour permit (this step) and the Provincial
  companion (milestone 6: shown once built); Freedom, a town change and a keepsake, and a garden spot in its style.
- **Freedom of the Province** is the rarest step, so it gets the 3D moment (1.2a): the landmark turns once on a
  plinth above the full crest, then the stamp.
- **A step reached is a moment**: the existing stamp moment (`InkStamp` on the visa page) with the crest's new
  quarter painting itself in, and one line ("Fondant Hills counts you a Local."). Never mid-hole: after the result
  sheet or the scene, like a promotion.
- **Freeholder's flavour permit** arrives as a permit in 3.3's look (a document, a serial, a seal, a fine-print joke),
  but **framed in the passport**, never in the wallet (it takes no slot), with an On/Off switch on its frame.

### 4.4 Travel papers: the gate's second key

Papers are worked out, never held: **survey papers = chapters finished** (each chapter's `finish.mark`, the
prologue's not counted), once the prologue is done. The frontier opens in order, as today; papers open **the next
locked gates**, one set each:

```
gates open = the gates open by stars  +  the sets of papers        (in the frontier's order)
frontierOpen(k) = frontierOpen(k - 1) and (stars >= unlockStars(k)  or  k < starsGates + papers)
```

So the first frontier gate needs the prologue and one founding chapter (rpg-design 11.3), each later gate one more
chapter, and papers are never "spent" on a gate stars would have opened anyway. Nothing is stored; nothing can be
lost or counted twice; the count is the same on every device once the Ledgers join.

- **Main's side reads the record, never the layer**: a small shared reader, `papersOf(save)` in
  `src/lib/ministry-record.js` (or a new `src/lib/papers.js`), counts the chapter marks in `save.ministry.ledger` with
  the shared `hasStory`, and `worldState` takes it as an option. So **a gate opened by papers stays open with the
  layer off**, and with no papers every gate opens exactly as today (rpg-design 3.1 and 11.3). Which marks count is
  a list on main's side that the quest data is tested against (`tests/rpg-volume-one.test.js` checks every chapter's
  mark is in it).
- **The gate's dialog** (slot `world.gate`, layer on): the toll gate's card shows both keys. "Unsurveyed. The Royal
  Cartographer will survey it at 23 stars (you hold 15), or for an enumerator with survey papers in order, which the
  Ministry insists on honouring." With no papers: "Finish a chapter of the Census and the Records Office issues
  papers." With the layer off it is today's card, word for word.
- **When papers open a gate** (question 5: worked out, so it opens as soon as the chapter is finished; my choice):
  the chapter's closing page says so in one line ("Survey papers issued for the Marshmallow Lakes."), the passport
  gains an endorsement, and the first time the car reaches the gate a moment plays over the map (`world.moment`): the
  Cartographer's ribbon across the road, the scissors, the snip, the province's name painted on the signpost. No
  checkpoint, no stamp of entry: a road opened with a ribbon.
- **The papers in the passport**: an endorsement page, "Survey Papers", one ribboned line per set and the province it
  opened, and "Good for the next unsurveyed province" while a set waits for a gate the frontier has not shown yet.
- **Locked greens inside a province** still open by playing (unchanged). Check at build time: no chapter step sends
  the player to a green the car cannot reach.

### 4.5 Screens (row 3 of the canvas)

| Board | What |
| --- | --- |
| `ProvLook` | The look sheet: the almanack page, the crest in five states, the civic roll, the survey papers, the ribbon and scissors |
| `ProvAlmanac` | Fondant Hills' almanac page with the crest at Local and the roll |
| `ProvMapCard` | The map's hole card with the small crest and the Almanack key |
| `ProvStanding` | A step reached: the crest's new quarter, the stamp, the line |
| `ProvGateNone` | The gate's dialog with no papers yet |
| `ProvGateRibbon` | Papers opened it: the ribbon moment at the gate |
| `ProvPapers` | The passport's Survey Papers endorsement |
| `ProvFlavour` | The Iced Cup, framed in the passport with its switch |
| `ProvDelegate` | The Legation with the four delegates |
| `ProvFreedom` | Freedom of the Province: the landmark turning once on a plinth |
| `ProvAlmanac360` | The busiest, at 360 by 740 |
| `ProvDesk` | The almanac page on a computer, as a spread |

### 4.6 Copy (`prov*`, `papers*`)

| Key | Words |
| --- | --- |
| `provAlmanack` | Almanack |
| `provAlmanackTitle` | The Provincial Almanack |
| `provCustom` / `provOdd` / `provPride` / `provSaying` | Custom / The odd thing / Pride / Weather saying |
| `provDelegate` | Delegate: {name}, at the Legation |
| `provChampion` | Champion: {name} |
| `provStandingVisitor` … `provStandingFreedom` | Visitor / Regular / Local / Freeholder / Freedom of the Province |
| `provStepLine` | {province} counts you a {step}. |
| `provNextRegular` | Next: Regular. The province knows your face. |
| `provNextLocal` | Next: Local. Its collection stays on the shop's shelf for you. |
| `provNextFreeholder` | Next: Freeholder. A permit in the province's own spirit. |
| `provNextFreedom` | Next: Freedom of the Province. Something changes in Puttington, and something for your garden. |
| `provFlavourOn` | On |
| `provFlavourIced` | The Iced Cup |
| `provFlavourIcedDoes` | The cup is iced for the day. It changes nothing but the cup. |
| `papersGateLine` | The Royal Cartographer will survey it at {total} stars (you hold {have}), or for an enumerator with survey papers in order, which the Ministry insists on honouring. |
| `papersGateNone` | Finish a chapter of the Census and the Records Office issues papers. |
| `papersIssued` | Survey papers issued for {province}. |
| `papersTitle` | Survey Papers |
| `papersWaiting` | Good for the next unsurveyed province. |
| `papersRibbon` | Opened by survey papers, {date}. |
| `papersCartographer` | Splendid. I'll fetch the big pencil. |

### 4.7 Discovery, states, sound, every player

- **Found by**: the crest on the map card the first time the car arrives in a province with the layer on; the
  delegate's line at the Legation ("Our almanack, if you'd like it. Nobody ever would."); the Census Book folio's
  crest links to the page. The first frontier gate's dialog is met by every player who drives to it (day 3 to 14 in
  21.1), and the RPG-first player learns papers there.
- **States**: a Visitor's crest is an outline, never empty-looking (a fine engraved border). A province with no pack
  yet (a monthly one before milestone 7) shows its almanac's "Not yet written up. The almanack-maker is on holiday."
  and the crest still fills. Away for weeks: crests and gates as they were. Two devices: Standing and papers are worked
  out from the joined Ledger and stars. Flag off: no crest, no Almanack key, today's gate card; gates papers opened
  stay open; the flavour permit is off (it lives in the layer).
- **Sound and buzz**: the crest's paint is a short brush swish; the ribbon a scissors' snip and `BUZZ.snip`; the
  almanac page turns with the page-turn sound.
- **Every player**: the crest has a spoken label ("Fondant Hills crest: Local, two of four quarters"); the roll is a
  list. Calm mode: the quarter appears painted; the ribbon shows cut.
- **In the world**: the gate's ribbon and the painted signpost are drawn once at the gate (primitives on the map's
  existing gate) and only for the moment; the delegates stand in the Legation (no new models: their district bodies).

### 4.8 What it reads and writes

| Reads | Writes |
| --- | --- |
| `standingOf`, `standings` (3.1); worldState's provinces and stars | Nothing for Standing or papers (both worked out) |
| Chapter marks in the Ledger (`hasStory`) for papers | The flavour permit's switch: `save.ministry.flavour` `{ "<province>": false }` when switched off (absent means on; merged later-change-wins) |
| The pack (`src/rpg/provinces/`), `provinceProfile`, the greeter's person key | `world.moment` seen once per gate (the record's `seen`) |

---

## 5. Step 3.7: Regard and gifts

### 5.1 Regard, in brief

`src/rpg/regard.js`: one scale per person, never shown. The warm side is the friendship steps (`friendships` in
`src/rpg/tracks.js`, which already counts `item.given`); the cool side is never labelled and shows only in how people
talk (rpg-design 19.6).

- **Worked out from signed facts** in the Ledger: a talk, a liked gift and a kindness warm; a puzzling gift, siding
  against someone and (later) a broken promise cool. **Cool fades** to neutral over about ten days after the last cool
  fact; warmth never decays; a warm fact on a cool person counts double until they are back to neutral.
- **Friendship steps never go down.** A friend who is cool is "strained": shorter lines, the same title.
- **Joins across devices like the Ledger**: each fact is filed once by its day and key, so a falling-out or a gift is
  never counted twice.
- **The cool lines** are a register, not a label: curt, formal, never cruel ("Afternoon." "Yes. Hello." "Mm. The
  weather."). Each temperament has three, and a strained friend has their own two.

### 5.2 Gifts

- **Where**: at a speech bubble, in Puttington and the districts. When the player has something to give and has not
  given this person anything today, a **Give key** appears in the thumb zone with the person's small portrait and
  name ("Give the Head Judge something"), as the chat key will (milestone 6; the two share `town.bubbleKeys`). It goes
  with the bubble.
- **The gift tray** (a bottom sheet in kraft paper): what the player holds that can be given, as small tiles with
  their names. Tap one: the thing itself turns on a lit plinth at the top of the tray (1.2a), with a line about it.
  "Wrap it": the paper folds over it, the bow pulls tight, and the wrapped present drops onto the plinth and turns once,
  with a tag, "To: the Head Judge. From: Gallant Turnip." Then "Hand it over". The sheet closes back to the bubble, which speaks the reaction.
- **Once a day a person**, as talking (3.2 of the design). Gifts are never sold: coins buy only the player's own looks.
- **What can be given in milestone 3**:

  | Thing | From | Tags |
  | --- | --- | --- |
  | Tomato, turnip, sweetcorn | The garden's basket | (none: always liked, never loved) |
  | Strawberries | The basket | `sweet` |
  | A sunflower | The basket | `flowers` |
  | A pumpkin | The basket | `pie` |
  | A cupcake (`cupcake-827a79`) | Deliveries' souvenir from Fondant Hills | `sweet` |
  | A toy windmill (`windmill-3aad49`, small) | From Windmill Canton | `windmills` |
  | A little flamingo float (`flamingo-pool-float-be0902`, small) | From Pink-Beak Atoll | `flamingos` |
  | A churn of moon milk (`milk-churn-895735`, pale) | From Lunar Dairy | `moon` |

  The souvenirs are chosen from models the game already links, so each can turn on the plinth (1.2a).
  Deliveries' souvenir is one a day, from the last stop's province (a Catalogue `gift` row, step 3.2). Milestone 5
  adds the rest (a photo of a fish: `pond`; a gnome sketch: `gnomes`; a postcard: `postcards`; and so on), so every
  taste in `TASTES` can be met.

- **Tastes**: a Chronicle resident already has two `likes` and a `puzzle` (`src/chronicle/chronicle.js`). Everyone
  else (the fixed cast, province people) gets theirs from the pack where it is written by hand, else dealt once from
  `TASTES` by seed (`regard|taste|<person key>`), two loved and one puzzling, never overlapping. A sample written for
  the packs: the Head Judge loves `sweet` and `pie`, is puzzled by `flamingos`; the West Miller loves `windmills` and
  `pie`, is puzzled by `moon`; the Beach Warden loves `flamingos` and `flowers`, is puzzled by `rain`.
- **The reaction**: a **loved** gift (a tag in their two) is said with delight, files `verdict: "loved"`, and warms
  faster (the friendship feed counts it three times, as a loved care counts in Bond); if that moves a step, the heart
  rises (2.9's rule: a heart only when a step moves). The first time someone's love is found, the Census Book notes
  it in the margin in pencil ("fond of pie"). A **puzzling** gift (their puzzle tag) gets a bemused line and cools a
  little; never a label, never noted as a dislike. Anything else is liked: a warm thanks.

### 5.3 Taking sides in a feud

- **Where it comes from**: the social web's live feuds (`feudsOn`, `districtFeudsOn`, `src/people/web.js`), each with
  its id (`feud:<a>|<b>|<since>`), and the chapters' own feuds (Fondant Hills' cake-judging feud is one, written in
  milestone 4). A person in a live feud carries the envelope over their bubble (a `speak` offer through
  `layerOffers`), and the Docket lists it as "A quarrel on the green" at most once a week.
- **The scene** (the shared `SceneCard`, dressed as the parish notice board): the two petitions pinned side by side,
  each in its author's voice ("THE SPONGE MUST SPRING: sign here" / "GINGERBREAD IS ARCHITECTURE: sign here"), the
  person's case in a line, and three choices: sign theirs, sign the other's, or "I'll keep out of it" (always there,
  and costs nothing).
- **Signing**: the player's signature is added in Caveat (the dealt name), with a pen scratch and `BUZZ.bow`'s little
  cousin. Remembered once, under the feud's id (`dialogue.chose`, quest `feud:<id>`): the side signed warms, the other
  cools (and fades as any coolness does), and their friends lean a touch the same way (the web's ties, one step out,
  half the weight). Temperament colours it: a mischief person minds less, a proper person more.
- **When the feud ends** (made up, forgotten or settled), the side the player signed has a line of thanks, and the
  other, if they made up, a line that lets it go ("We've buried the whisk. You can stop signing things.").
- **As built (2026-11-16, step 3.7).** The way in is a "Read the petitions" key at the person's bubble (slot
  `town.bubbleKeys`), not an envelope over their head: the envelope is left for the playtest to ask for. A side is filed
  as `town.sided { feud, person }` (the conversation's own fact, so Regard reads one thing) rather than
  `dialogue.chose`, and remembered with the person as `side:<mark>`, where a feud's mark is its first day and a hash of
  its id (`f:<since>:<hash>`), so two quarrels of one pair are never one memory. The Docket's quarrel is Puttington's
  only, chosen on the week's first day (weeks counted from the Ledger's day 0). Ending lines are said for a week after.

### 5.4 Screens (row 4 of the canvas)

| Board | What |
| --- | --- |
| `GiftLook` | The look sheet: kraft paper, twine, the tag, the petitions, the notice board, pencil margin notes |
| `GiftKey` | Puttington: a bubble up, the Give key in the thumb zone |
| `GiftTray` | The gift tray: the chosen thing turning on its plinth |
| `GiftWrap` | Wrapped: the present on the plinth, the tag, "Hand it over" |
| `GiftLoved` | A loved gift: the delighted line and the heart |
| `GiftPuzzled` | A puzzling gift: the bemused line, no label |
| `SideBoard` | Taking sides: the notice board with two petitions |
| `SideCool` | Later, the other side's cool line |
| `GiftCensus` | The Census Book: "fond of pie" in the margin |
| `GiftTray360` | The busiest, at 360 by 740 |
| `GiftDesk` | Giving on a computer |

### 5.5 Copy (`gift*`, `side*`, `regard*`; lines are drafts for the read-through and pass `src/dialogue/voice.js`)

| Key | Words |
| --- | --- |
| `giftKey` | Give {name} something |
| `giftTrayTitle` | Something for {name} |
| `giftTrayEmpty` | Nothing to give yet. The garden and the deliveries bring things. |
| `giftTagTo` / `giftTagFrom` | To: / From: |
| `giftWrap` | Wrap it |
| `giftHand` | Hand it over |
| `giftToday` | You've given {name} something today. Tomorrow, perhaps. |
| `giftLovedSunny` | Oh! {item}! You've no idea. Well, you have now. |
| `giftLovedProper` | {item}. How thoughtful. I shall put it somewhere important. |
| `giftLovedShy` | For me? I... yes. Thank you. Very much. |
| `giftLovedPrickly` | Hm. {item}. Fine. It's perfect. Don't tell anyone. |
| `giftLovedMischief` | {item}! You've been asking around. Good. |
| `giftLikedSunny` | How kind! Thank you. |
| `giftLikedProper` | Thank you. Most courteous. |
| `giftPuzzledSunny` | A {item}. For me. Lovely. What is it for? |
| `giftPuzzledProper` | How... specific. I shall find it a drawer. |
| `giftPuzzledPrickly` | Why would I want a {item}? Never mind. Thank you. |
| `giftPuzzledShy` | Oh. Thank you. I'll... keep it safe. |
| `giftPuzzledMischief` | A {item}! You're a mystery. I like it, mostly. |
| `giftMargin` | fond of {taste} |
| `sideBoardTitle` | Parish notices |
| `sideSign` | Sign {name}'s |
| `sideOut` | I'll keep out of it |
| `sideSigned` | Signed. They'll remember. |
| `regardCoolSunny` | Oh. Hello again. |
| `regardCoolProper` | Afternoon. |
| `regardCoolPrickly` | Yes. You. Hello. |
| `regardCoolShy` | Mm. |
| `regardCoolMischief` | Ah, the petition-signer. |
| `regardThanksSide` | You signed. I won't forget that. In a good way. |

### 5.6 Discovery, states, sound, every player

- **Found by**: the Give key itself, the first time a bubble shows while the player holds something (that is usually
  the first ripe pick, day 3 to 7 in 21.1), with a one-line tip once ("Everyone has a favourite. Some things puzzle
  people. You'll find out."). The petitions by the envelope and the Docket.
- **States**: holding nothing, no Give key (never a key that opens an empty tray, except the first time, which shows
  the empty line so the player learns where gifts come from); given today, no key for that person; a person who has
  left the town (the Chronicle), their keepsakes and the margin notes stay. Away for weeks: coolness has faded; nothing
  waits. Two devices: gifts and sides are facts by day and key; the same gift given on both devices the same day counts
  once (the day key), and each device's item is spent from its own block. Flag off: no Give key, no envelope, no
  petition; townsfolk speak as today.
- **Sound and buzz**: paper crinkle and the bow pulled tight (`BUZZ.bow`) on wrapping; the pen scratch on signing.
- **Every player**: the tray is a list of buttons with each thing's name; the tag is read as "To the Head Judge, from
  Gallant Turnip". The reaction line goes through the town's live region, as every bubble does. The petitions are two
  buttons with their full titles. Calm mode: wrapped at once.
- **In the world**: nothing new; the notice board is a card, not a prop (milestone 5's favours may want a real one in
  town: a Polyfork noticeboard, to request then).

### 5.7 What it reads and writes

| Reads | Writes |
| --- | --- |
| `friendships`, the Ledger's `item.given`, `town.talked`, `dialogue.chose`; the web's ties and feuds; temperament (`src/people/temperament.js`); tastes (Chronicle, pack, or dealt) | `item.given` `{ to, item, tags, verdict }`; `devices[d].used["<gift id>"]` (Catalogue) or the garden's basket for produce |
| The garden basket, Catalogue gifts held | `dialogue.chose` `{ quest: "feud:<id>", choice }`; a person's memory (`remember`) of the gift and the side |
| | Nothing stored for Regard itself (worked out) |

---

## 6. Questions for the owner

Only ones whose answer changes what is built. For each, my choice if you have no view.

1. **"Never the ball" and placing it.** The Mulligan puts the ball back where it was struck, and Preferred Lie moves it
   up to a metre. Neither changes how it rolls (physics, the generator and the robot are untouched), but both move it,
   which needs the engine to gain a `placeBall` call. Is that the right reading of the rule? *My choice: yes.*
2. **A challenge's mark for a receiver without the layer.** "Set with 1 dispensation" under the target, in plain
   words, for everyone, or only for receivers who have taken up the Ministry? *My choice: everyone, since it is about
   the score being honest.*
3. **Parts: one kind or three?** "Spare Parts, Assorted" for every stat, or an engine part, a tyre and a rack bracket?
   *My choice: one.* **Owner: one (reconciliation, `part-spare`).**
4. **The Boot's extra parcels.** Pay stays 150 to 250 by class and each extra parcel's recipient warms to you, or each
   extra parcel adds 25 coins (the delivery band becomes 150 to 300)? *My choice: pay stays; warmth.* **Owner (2026-11-16): pay
   stays; warmth.** As built, the warmth has nobody to land on yet: Deliveries' recipients (Mrs E. Pemberton, the
   Miller) are not townspeople with a Regard scale. It lands if they are ever tied to residents.
5. **Papers: automatic or handed over?** A finished chapter's papers open the next gate at once (worked out, nothing
   stored, the ribbon moment on arrival), or the player hands them over at the gate (a stored "used" per gate)?
   *My choice: automatic.*
6. **The second keys for cars**: camper at Driving step 2, school bus at Grade 6, convertible at Grade 8, wedge at
   Grade 12, rover at Freeholder of Lunar Dairy. Approve, or change? *My choice: as listed.* **Owner (2026-11-16): as listed.**
7. **Lunar Dairy's flavour permit.** "A slow-motion, low-gravity replay of the putt" needs the hole engine to record
   and replay the ball's path, a real engine change (drawing only). Keep it, or swap for something drawn without a
   replay (the flag floats as on the moon, and the ball leaves a pale moon-dust trail)? *My choice: the swap.* **Owner
   (2026-11-16): the swap, built as the Moon Dust.**
8. **Dispensation prices**: Mulligan Voucher 300, Water Wings 400, Gimme Ribbon 400, Preferred Lie 500? *My choice:
   as listed.*

---

## 7. Proposed changes to the design doc

For `docs/rpg-design.md`, to be applied by the owner or the build session, never by this branch.

- **7.3, after the table**: "> A dispensation may place the ball (the Mulligan puts it back where it was struck;
  Preferred Lie moves it up to 1 m) but never changes how it moves. The engine counts every swing; the card is worked
  out from those and the round's waived entries in `scoreCard`, which alone says whether a round is an ace
  (`card.ace`) or an appeal (`card.appeal`). Nothing reads `strokes === 1` for an ace."
- **7.5, "An ace is the first swing"**: add "An appeal pays coins as its card's result otherwise would, earns Grade's
  under-par merit, and is counted by the Ledger as the result `Appeal`."
- **8, "Cars themselves can be earned without golf"**: replace the list with the table in this document's 3.3, and
  add "A car issued by a second key is kept in the record (`keys`) and stays issued with the layer off."
- **8, "Every car has one trait"**: add "A trait's effect is shown only once its system exists; until then the car
  shows its nickname."
- **11.3, the code line**: replace `papers.has(id)` with the count-based rule of this document's 4.4
  (`k < starsGates + papers`), matching the owner's decision of 2026-11-08.
- **12.1, "Gifts matter"**: add "Tastes come from the Chronicle for residents, from the province pack for its
  anchors, and are dealt once by seed for everyone else."
- **`docs/rpg-milestones.md` 3b, the slots row**: add `world.gate`, `world.province`, `garage.tab` and
  `town.bubbleKeys`, and the round object the hole screen hands its slots.

## 8. Dependencies on other milestones

- **3.2** (not designed here): the Catalogue kinds and rows this design names: `permit` prices for the four
  dispensations; `part:spare`; the four souvenir gifts; Deliveries paying parts and a souvenir.
- **3.3** (row 12 of the owner's canvas): the wallet, the carried strip, `hole.tee` and `hole.overlay`, the permit
  document. The dispensations ride in the same wallet and strip.
- **3.8** (session M3b): none.
- **Milestone 4**: the chapters' feuds and their sides; promotion letters naming dispensations at Grades 4, 7, 9, 10
  and 20.
- **Milestone 5**: passenger rides (the hatchback's and the bus's traits), the car show (the convertible's), favours
  (Standing's Regular), more gifts; pulling over (the camper's trait) is in rpg-design 8 but in no step's list: it
  needs a home, 3.5 or milestone 5.
- **Milestone 6**: the chat key beside the Give key; the Provincial companion at Freeholder; the companion's short
  cheer by the tee if the seat by the tee is built there.
- **Milestone 7**: dealt packs for monthly provinces (almanac, delegate, flavour permit, tastes).

## 9. Build plan

Each step lands as its own commit with its tests, behind `isMinistryOn()`, in this order (the hole first, because it
needs its own adversarial review). The shared tools named are `docs/rpg-milestones.md` 3b's.

1. **The card in one place** (main's side, no layer code). `scoreCard({ swung, penalties, waived })` returns `card`,
   `ace` and `appeal`; `settleRound` passes `card.ace` to `recordRound` (Hall of Aces, `aces`), to
   `applyWorldResult` (`aced`), and to coins; `resultKind` gains `Appeal`; `round.finished` gains `card`, `waived`,
   `appeal`; play's telemetry reports the engine's strokes. Touches `src/lib/round.js`, `src/lib/save.js`
   (`recordRound` takes `ace`), `src/lib/world.js` and `world-progress.js` (`recordResult` takes `ace`),
   `src/economy/sources.js` (`coinsForResult` by kind), `src/lib/holes.js`. **Tests**: with no waived entries every
   output is byte-for-byte today's (the golden holes, the round tests, the economy balance); a table test of every
   card case (a Mulligan on swing 1 then holed: card 1, appeal, no plaque, no `aces`, no `aced`, coins as under par,
   kind `Appeal`; a gimme after one swing: no ace; Water Wings then holed with the second swing: card 2).
2. **The round object and the hole's slots** (main's side). `hole.tee`, `hole.overlay`, `hole.card` (with 3.3, if it
   has not made them); the engine gains `placeBall(x, z)` (sets the resting ball, clears `inside`, keeps `world.time`),
   `canPlace(x, z)` (on a pad, clear of obstacles, water, the cup and pipes by a margin, and a dry run on a copy of the
   world that the ball stays at rest for 60 ticks), and `holeOut({ given })`; `world.lastRest` is read through
   `round.state()`; the play screen keeps the round's `waived` list and passes it to `keepRound`. Touches
   `src/routes/play.jsx`, `src/components/game/play/Hud.jsx` (the pill counts the card), `src/game/engine.js`,
   `src/game/physics.js` (pure helpers only, no rule changes). **Tests**: `tests/engines.test.js` with the API fixture
   re-recorded on purpose (said in the commit); placing on shaped holes (pads, tilt, pipes, timed water) never starts
   the ball rolling; golden holes unchanged.
3. **Dispensations in the layer**. `src/rpg/permits/dispensations.js` (pure: which applies now, charges left from
   `charges` across devices and Grade, the waived entry), the key and the fan (`src/rpg/ui/Dispensation.jsx`), the
   tape and the circle through `hole.overlay`, the card strip (`src/rpg/ui/Card.jsx`, shared), the paperwork sounds
   and buzzes (shared, `src/lib/sound.js`, `src/lib/haptics.js`), Water Wings on `onEvent("water")`. Uses
   `fillSlot`, `isOpen`, `progressOf`, `reportFact` (`item.used`). **Tests**: charges per day and grade; two devices'
   uses summed; keys of other days dropped from the writing device; no key on entry, tester pack, practice, draft;
   flag off renders nothing.
4. **Ace on Appeal's moment and the visa stamp**. The smaller `InkStamp`, the sheet's kind, the passport's Appeals
   Desk stamp from the Ledger's `Appeal` count; Grade's merit table gains `Appeal` at the under-par weight
   (`src/rpg/tracks.js`). **Tests**: the stamp shows only for `appeal`; Grade counts an appeal as under par.
5. **`&d=` on challenge links**. `validateSearch` keeps `d` (0 to 9); `challengeUrl` adds it; `withChallenge` stores it
   with its sanitize and merge rule; the challenger chip, the duel line, today's board and the Post Office show it.
   Touches `src/routes/play.jsx`, `src/lib/save.js`, the board and Post Office screens. **Tests**: a bad `d` is
   dropped; the lower target keeps its own `d` in a merge; with no `d` everything reads as today.
6. **The step's adversarial review** (milestones 3.4): a reviewer who has not seen the work, against the card table
   in 2.1 and the rule "never the ball's physics". Fixes with a test each.
7. **The car's tune and the bench**. `src/rpg/car/stats.js` (pure: levels from `purchases`, the tune, the Boot's
   parcels), the map engine's `setTune` (`src/game/overworld/car.js`, the API fixture re-recorded on purpose),
   `garage.tab` with the Parts screen (`src/rpg/ui/Bench.jsx`), the parts drawn on the car from primitives, the price
   rows (`carstat` in `src/economy/prices.js`, `kinds.js`), the balance check with the new rows, Deliveries'
   `PARCELS` from the Boot and the kei van. **Tests**: a level is one purchase on two devices; parts spent per device
   and summed; flag off, the car's numbers are today's; four and five parcel rounds deal and pay as three do.
8. **Second keys for cars**. Unlocks rows `car:<id>`; `save.ministry.keys` with its sanitize and merge rule (a union
   of known car ids) and test; `carStatus` reading it through a shared reader on main's side; the motor pool's tickets.
   **Tests**: a car opened by a second key stays issued with the layer off; golf keys unchanged.
9. **Province packs and the almanac**. `src/rpg/provinces/` (the founding four, the pack's shape, tastes for anchors),
   the almanac page and the crest (`src/rpg/ui/Almanac.jsx`, `Crest.jsx`, shared), `world.province` on the map cards,
   the Census folio's crest, Standing's moment, the delegates in the Legation. **Tests**: every founding pack's person
   keys exist in the registry (`personByKey`); every line passes the voice rules; each Standing step's line promises
   only what is built.
10. **Flavour permits**. The four effects as drawing only (the cup's material through `hole/models.js`, the windmills'
    bow and the flamingos' applause through the existing obstacle and scenery visuals, Lunar Dairy's per question 7),
    the passport frame and switch (`save.ministry.flavour`). **Tests**: golden holes and the engine fixtures with each
    effect on; nothing reaches physics.
11. **Papers and the gate**. `papersOf(save)` on main's side; `worldState(progress, { papers })` with the count rule;
    `world.gate` with both keys; the ribbon moment on `world.moment`; the passport's endorsement; the chapter page's
    line. **Tests**: a story-only player opens the first gate with the prologue and one chapter; papers never spent on
    a gate stars opened; an opened gate stays open with the layer off; no papers, every gate as today; the marks list
    covers every chapter in the quest data.
12. **Regard**. `src/rpg/regard.js` (pure: signed weights, cool fading, strained friends), the cool lines through
    `layerOffers` and the town's own `speak` offers. **Tests**: friendship steps never go down; cool fades in about ten
    days; a fact on two devices counts once; siding moves the other side cool and their friends half as much.
13. **Gifts**. `LiveModel` first (shared, main's side, step 1.2a: from `LiveCar`, with `LiveCar` rebuilt on it and the
    engines' and the Garage's tests unchanged); `town.bubbleKeys` on the town and district screens; the gift tray and the tag (`src/rpg/ui/Gift.jsx`,
    `GiftTag.jsx` shared); tastes dealt by seed; `item.given` with `verdict`; the margin note in the Census Book; gift
    rows and Deliveries' souvenir (with 3.2); the tray pauses the town's scene while the plinth turns. **Tests**: once a
    day a person; the town is paused while a live model is up and resumes on close; calm mode draws it once; loved, liked, puzzled by tag; the basket
    and Catalogue spend; flag off, no key.
14. **Taking sides**. Feud storylets from the web's feuds through the quest engine (offers, the Docket, `SceneCard`
    as the notice board), `dialogue.chose` under the feud's id, the end-of-feud lines. **Tests**: one choice per feud;
    "keep out of it" changes nothing; at most one feud on the Docket a week.
15. **Played through** at 390 by 844, 320 by 568 and 1280 by 800 (and the busiest screens at 360 by 740), the words
    to the owner's read-through, `npm run test:fast`, lint, build; the full `npm test` with milestone 3's merge.

## 10. What the build session checks in the code first

- That nothing else reads `strokes === 1` for an ace (search `=== 1` across `src/lib/`, `src/game/`, `src/economy/`,
  `src/rpg/`, the Gazette's ace news and `src/lib/first-ace.js`) before step 1.
- `world.lastRest` after a timed pond moves the ball ashore (`src/game/physics.js`): a Mulligan after that should put
  the ball where it was struck, not where the tide left it. Decide which and test it.
- That the Gimme Ribbon's `holeOut` from `sinkNow` cannot set `world.strokes` to 1 (it does when strokes are 0) and so
  never reaches the parade.
- That `canPlace`'s dry run is deterministic and cheap enough to run on every drag frame (or throttle it).
- Each 3D moment's model in a browser that reaches polyfork.dev: its real size and knobs (can `wrapped-present-pile`
  show one present? does `windmill-3aad49` read as a toy at plinth size?), and that `LiveModel` on a light-tier phone
  holds a steady frame with the town paused behind it.
- Whether the three map additions (rack, scoop, tyres) fit each of the seven Polyfork cars' measured boxes.
- That `cleanCounts` (`src/lib/save.js`) accepts `<permit>|<YYYY-MM-DD>` keys for `charges`, or what key shape it
  wants.
- That `worldState`'s callers can all be handed `papers` (the play screen's province-opened card and `worldNext` too),
  so the map and the result sheet never disagree about a gate.
- How the Legation lists delegations today (`Legation.jsx`), so the delegates join it without a second list.
- That the web's feuds are stable for a day (so a petition never vanishes mid-scene) and how a feud's end is read.
