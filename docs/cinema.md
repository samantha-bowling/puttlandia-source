# Cinematic moments

The polish pass of 2026-11-27: small camera moves, title cards and staged beats at moments in golf and in the town,
the provinces and the map. Sam chose twelve of the sixteen proposed (2026-11-27). This doc is the contract every one
of them keeps, and the list of what is built.

## The rules (owner, 2026-11-27)

1. **Always skippable.** A tap, or any key (`SkipLayer` in `src/design/cinema.jsx`).
2. **Calm camera never moves the camera.** Each moment says what Calm camera does with it: `cut` to its end shot, or
   `skip` it (`MOMENTS` and `playStyle` in `src/lib/cinema.js`; `createShot({ calm })` in `src/game/shot.js` is a cut).
   Title cards simply stand (no slide or fade) and the moment removes them; letterbox bars are left out
   (`Letterbox`'s `calm`), as the hole in one has always done.
3. **Sound sits only a little above the music.** `soundFX.playMoment(kind)` (`MOMENT_SOUND_KINDS` in
   `src/lib/sound.js`), at or under the paper sounds' levels, never ducking the music.
4. **Drawing only.** No moment changes where a ball goes, a score, a star, a coin or the save (AGENTS.md, rule 4). The
   one thing stored is which once-only moments this device has shown.
5. **One at a time.** Every moment on a screen claims that screen's one stage: `stageFor("play")`, `stageFor("town")`
   and so on (`src/lib/cinema.js`). A moment that cannot claim it is dropped. The hole in one is a moment too (`ace`)
   and claims "play"'s stage, so a championship putt that drops never runs `stakes` over the parade.
6. **Polyfork is not needed.** Every moment reads the same with stand-ins.

## The kit

| Need | Use |
| --- | --- |
| Which moments exist, and how Calm camera plays one | `MOMENTS`, `momentOf`, `playStyle` in `src/lib/cinema.js` (append only: ids are stored) |
| One moment at a time on a screen | `stageFor(screen)` in `src/lib/cinema.js` (one stage per screen, shared by every stream) |
| A moment shown once per device and subject (a district, a chapter, the statue) | `due`, `markSeen`, `hasSeen` in `src/lib/cinema.js`; stored in `puttlandia_cinema_seen_v1` (cleared on sign-out; never carried) |
| A camera move: from a pose to a pose, eased, held, curving through a third | `createShot`, `poseOf`, `applyPose` in `src/game/shot.js` (pure; poses are plain `{ x, y, z }`) |
| Letterbox bars | `Letterbox` in `src/design/cinema.jsx` (the hole in one's bars are these) |
| A title card: a broadcast lower-third, a storybook heading (over a soft scrim; `place` high or low), or a roadside sign (`band` in the province's colour) | `TitleCard` in `src/design/cinema.jsx`, with `seconds` set to the moment's length; drawn for the eye only, so say its words with `Announce` (one mounted per screen). The caller removes it when the moment ends (Calm camera keeps it standing) |
| A tap or any key skips | `SkipLayer` in `src/design/cinema.jsx`: `form="screen"` for moments that stop play (the whole screen is a key, and keys skip); `form="pill"` for moments during play (only the pill is a key, no keyboard listener) |
| A moment's sound | `soundFX.playMoment("groan" \| "claps" \| "stakes" \| "card" \| "arrive" \| "swish")` |

## The twelve

| # | Moment | id | Stream |
| --- | --- | --- | --- |
| 1 | Lip-out: a near miss gets a short push-in and the crowd's "ohh" | `lipout` | Hole camera |
| 2 | Instant replay of a long sink, from low by the cup | `replay` | Replay |
| 3 | Ghost ball of the player's mark on a retry | `ghost` | Replay |
| 4 | Birdie: a flag wiggle, a settle, a few claps | `birdie` | Hole camera |
| 5 | Pipe and tunnel exit: a cut to where the ball comes out | `pipe-exit` | Hole camera |
| 6 | A district's establishing shot, with its name, the first time | `establish` | Town and RPG |
| 7 | Photo mode in town, the garden and the districts | `photo` | Town and RPG |
| 8 | A chapter closed: the camera draws back, a page turns | `chapter-close` | Town and RPG |
| 9 | A championship's winning putt: bars and a slow push-in | `stakes` | Hole camera |
| 10 | The hole's broadcast card during the fly-over | `hole-card` | Hole camera |
| 11 | The gold statue unveiled | `unveil` | Town and RPG |
| 12 | The map: the camera widens at speed, a sign card at each border | `border` | Map |

Not chosen (2026-11-27): gift and bond reactions, the morning opener, the monthly arrival scene, the Garage and prize
counter reveals.

## The owner's decisions (Sam, 2026-11-27, on the storyboard)

1. **Birdie**: claps only, no pop-up figures; the pop-up crowd stays the ace's.
2. **Hole card**: the broadcast lower-third on holes without a fly-over; on shaped holes it is merged into the
   fly-over's own card (never a second card). The small hole-name pill hides while a card shows.
3. **Lip-out**: only on a putt heading for the cup from at least 1.5 m, so tap-ins that rattle round never trigger it.
4. **Replay**: "Watch it again" (draft words) on a sink that rolled 6 m or more, came off a wall or went through a
   hero; on aces too, after the parade. The last stroke only; nothing stored.
5. **Ghost ball**: plays the mark's strokes in step with the player's; a Ghost switch in the pause menu. The mark's
   strokes are a new stored field, with its sanitize and merge rules and a test (AGENTS.md rules 6 and 7).
6. **Photo mode**: postcards go into Ministry Permits' postcards when the layer is on; otherwise download or share.
   Nothing new stored; an album is a later choice.
7. **Statue**: the town gains a small ability to send walkers to a spot, so they gather for the unveiling.
8. **Map**: the speed pull rises to 22% (from 16%) with a 3 degree lower pitch; after 4 s at rest the camera eases out
   a further 8% over 1.5 s, and any key or touch brings it back in 0.4 s. Each province gets a short motto for its
   sign (new words).
9. **Words**: every card's wording is drafted in the build for the owner's read-through.

Storyboard: the design canvas "Puttlandia cinematic moments storyboard". Builds run in two waves (the machine they were
built on has 8 GB): hole camera with town and RPG, then replay and ghost with the map.

## The hole camera's moments (built 2026-11-27)

- **The camera's shot** (for every hole moment, and the replay): `engine.playShot(shot, onDone)` hands the hole camera a
  `createShot`; it is drawn instead of the follow camera's goal until it runs out or `engine.stopShot()`, then the follow
  camera eases back from wherever it was left. `onDone` is called once either way. Calm camera's overview takes one too
  (a calm shot is a cut and a hold) and returns to its fixed frame after it; the menu's turning diorama never does
  (`play` returns false). `src/game/hole/camera.js` (`play`, `stopShot`, `playing`).
- **What a putt earns** is seen a little ahead of the ball: as a putt from 1.5 or more is struck, a copy of the world
  is stepped 45 ticks ahead (90 on a championship putt that could win the ball), then one step per real tick
  (`createLookahead` in `src/game/hole/moment-rules.js`): the same cost as the ball itself, never a whole roll in the
  input handler (review of 2026-11-27). A putt from under 1.5 looks at nothing. The pure rules read it (`mayEarn`,
  `isLipOut`, `isStakes`, `isBirdie`, the poses); `forecast`, the whole roll at once, is kept for tests, which hold it to
  the real roll tick for tick on a hole with a windmill, a bumper, a pipe and a timed wall, and the lookahead to it.
- **The moments** are `src/game/hole/moments.js`: each claims `stageFor("play")`, plays its shot and sound, and tells
  the screen with a `moment` event (`{ id, phase: "start" | "end" }`); `engine.skipMoment()` ends it, and the rest of
  that putt's moments with it. A moment ends when the ball stops, and when it drops (so the ace's or the birdie's claim
  always gets the stage). The screen (`src/routes/play.jsx`) draws the stakes' bars and the skip: a tap anywhere or any
  key for the lip-out, the pipe's exit and the birdie, which play while the ball rolls or after it drops; the pill form
  (no key listener), set above the bars, for the stakes. It speaks the words for screen readers, and holds the result
  sheet 1.4 s longer on a birdie (a skip lets it come at once). The Overview camera option plays every moment as Calm
  camera does.
  - **Lip-out**: a putt struck from 1.5 or more that passes on the ground within the cup's rim plus half a ball (a
    ball's radius: its edge reaches the lip) and is still rolling after (`LIP_REACH`, `MIN_PUTT_DISTANCE`,
    `LIP_PAST_TICKS`); never when the lookahead has since seen it drop. The push-in starts half a second before the closest pass:
    about 1.3 up and 4 back on the line to the cup (a little wider than the storyboard, for phones), held, then handed
    back; the groan as it passes. Calm camera: the groan only.
  - **Birdie**: under par, not an ace, a gimme or a champion's parade. A settle shot about 5.5 off and 1.6 up, looking up
    at the flag's middle (lower than the storyboard's, so the flag stands whole), and the claps; the cup's existing pin
    bend is the flag's wiggle. Calm camera: a cut to it.
  - **Pipe's exit**: when the ball goes into a pipe whose exit is off screen, a cut to about 7 past the exit and 5 up,
    looking back at the mouth, held while it is inside and half a second after. Most exits are already on screen from
    behind the ball, so it is rare. Calm camera: left out.
  - **Stakes**: on a championship, a putt struck from 1.5 or more whose card would be at or under par, that drops or
    grazes the cup. It starts as the lookahead sees that, up to a second and a half before the cup. Bars, the held note,
    and a curve from the camera through low behind the ball to a low side angle on
    the cup, until the ball drops or stops. Calm camera: the note only (no bars, as the kit's rule says).
- **The hole card**: `holeCardEyebrow` and `showsLowerThird` in `src/components/game/play/hole-card.js`. A broadcast
  lower-third for three seconds on a hole without a fly-over (not the entry hole, not a championship), in place of the
  hole-name pill; the first aim, a putt or any key puts it away. On a shaped hole the same line sits at the top of the
  fly-over's own card. It claims the stage while it shows, and lets go as soon as it goes.

## Status
- 2026-11-27, town and RPG stream (branch `cinema-town`): moments 6, 7, 8 and 11.
  - **The camera's override**: `createShotHolder` in `src/game/camera-shot.js`, asked each frame by the town's and the
    districts' cameras (`src/game/town/camera.js`, `src/game/district/camera.js`); a shot starts where the camera is
    (or a `from` it is given) and the usual view eases back from wherever it ended. The engines gain `playShot`,
    `stopShot`, `cameraPose` and `hideCitizen`; the town also `setStatueSheet`, `unveilStatue` and `gatherWalkers`.
    The scene errands gain `shot`, `stopShot` and `pose`. The moves themselves are data in
    `src/components/game/cinema/shots.js`.
  - **6, the establishing shot** (`src/components/game/cinema/Establish.jsx`): bars, a cut to about 70 m over the
    landmark, a crane down through a mid point to the usual view behind the citizen (3.6 s and a hold), a storybook card
    with the province's line (`cinemaEstablishSub_<province>`, a general line for the rest). Once per district.
  - **7, photo mode** (`src/components/game/cinema/PhotoMode.jsx`): a camera key in town (under the view key) and in a
    district (in the thumb zone). The frame shown is exactly the picture's crop; Hide me; the shutter makes a postcard
    in the ace postcard's frame. With Ministry Permits on it goes into the passport's Postcards
    (`keepGardenPostcard`); otherwise Send the postcard shares or saves it. Nothing new is stored. The garden keeps its
    own Photo at the cottage (`src/rpg/ui/Photo.jsx`), which already was photo mode there.
  - **8, a chapter closed** (`src/rpg/ui/ChapterClose.jsx`, in the `town.overlay` and `district.overlay` slots):
    `announce` queues it for a chapter whose mark counts the player in a place (`COUNTED_BY_MARK`) while a host is on
    screen; the camera draws back over 3 s, bars and the card, a page turns over the scene, then the Census Book opens
    at that place's folio (`openCensus({ place, onClose })`) and the chapter's closing page follows when it is shut.
    Anywhere else, or once shown, the closing page opens as before.
  - **11, the statue unveiled** (`src/components/game/cinema/Unveil.jsx`): the sheet (primitives) goes on as soon as
    the statue is up; walkers gather (`gatherWalkers`), the camera pushes in from the way into town, the sheet lifts and
    falls away, a low storybook card names the player. Once per device.
  - The review's fixes (2026-11-27): photo mode holds the citizen (the engines' `holdWalk`: taps, keys and the stick
    walk nobody; drag, pinch and wheel still frame), and its frame is measured from the canvas (`cropBox`); Hide me is
    one label with `aria-pressed`; the postcard's line is plain without the layer and the Ministry's (never cheeky)
    with it. Chapter closes wait in a list and only for their own place's screen (`src/rpg/chapter-close-queue.js`);
    leaving mid-moment opens the chapter's page all the same. The unveiling waits for the town's stage rather than
    leaving the sheet on; a skip sends the gathered walkers back (`releaseWalkers`); the ring never goes more than 1.4
    radians round from straight behind the statue (`gatherRing`, accepting fewer). A moment is its own screen state
    (the errands' `moment`), apart from a layer's framing.
  - During a moment the screen's HUD, signs and stick step back. Calm camera: no moves, the cards stand for their time,
    the statue is already unveiled, no page turn.

- 2026-11-27: the replay's review (an independent agent; no path from the replay or the ghost to a live ball, score or
  save). Fixed: the score to beat is the card (`n`, water's penalty strokes included), not the swings; the Overview
  camera plays the replay as Calm does (the engine says which in its "replay" event, and the bars and words follow);
  the Calm replay's line has its own group, so it shows with the Ghost switch off; each ghost keeps its hole's layout
  (`h`, `layoutOf`), and a round of another layout, or a kept round the engine could not play again (`replace`), never
  stands in the way of the next; the ghost is rebuilt in slices over frames (`rebuildGhostSteps`, at most about 6 ms a
  frame) and a ghost's last stroke must fall within 15 minutes of the hole being made (was an hour); with motion the
  ace's parade holds the stage until its own end, letting go when the sheet opens only under Calm camera.
- 2026-11-27: the replay and the ghost ball (moments 2 and 3), checked in the browser at 390x844 and 1280x800 with
  stand-in models, and under Calm camera.
  - **Replay**: "Watch it again" on the result sheet for a sink that rolled 6 units or more, came off a wall, or went
    through the hole's hero (a pipe or tunnel, a launch, or a hit, on a hole with a hero); every ace, once the parade is
    done. The stroke is played again on a copy of the world taken just before it was struck (`src/game/hole/replay.js`),
    and the hole is drawn from that copy while it plays (the windmills turn as the replayed ball met them; the engine's
    `drawn` world). The camera sits low beside the cup, a little up the line the ball came in on, turned round the cup
    until no wall, planter or obstacle stands in its view, and follows the ball with the cup kept in frame. Bars while
    it plays; a tap or any key ends it, and the sheet comes back. Calm camera: no move, the putt's line drawn dashed to
    the cup, held until tapped away. Nothing is stored.
  - **Ghost ball**: the hole's kept round (`ghosts` in the save, src/lib/ghosts.js) is rebuilt from a fresh world a
    moment after the hole is up and drawn only if it ends exactly where it was kept. A pale lilac ball with a dotted trail
    strikes its stroke when the player strikes theirs, and fades once it drops. Calm camera: its strokes as faint dashed
    lines with a ring where each stopped. A Ghost switch in the pause menu (on by default, the device's setting `ghost`),
    shown only on a hole with a ghost.
  - Under Calm camera the ace's parade let go of the stage only when it ended, which it never does there; it now lets
    go once the result sheet is up (play.jsx), so a replay can start.

- 2026-11-27: the hole camera's review: the moving-window lookahead in place of the whole roll; moments end when the
  ball stops or drops; the stakes' skip is the pill above the bars; Overview plays as Calm; the lip's reach is a
  ball's radius past the rim, on the ground; the weekly card says "Hole n of 3"; the card's spoken line is one string.
- 2026-11-27: the hole camera's moments (lip-out, birdie, pipe's exit, stakes, the hole card) and the camera's shot,
  checked in the browser at 390x844 and 1280x800 with stand-in models.
- 2026-11-27: moment 12, the map (branch `cinema-map`). The camera draws back 22% (was 16%) and 3 degrees lower at
  top speed; after 4 s parked and untouched it eases out a further 8% over 1.5 s, and any tap, wheel, key or movement
  brings it back in 0.4 s (`src/game/overworld/drive-camera.js`). The engine emits `province` when the car has been
  inside a place for 1.5 s (`border-watch.js`: not again within a minute, never the place the visit starts in, never
  a locked block); the world screen shows the roadside sign (`TitleCard look="sign"`, band in the province's accent
  colour) for 2.5 s with the `card` sound, on the map's stage, never while a layer has the screen, and says it through
  `Announce`. Mottos for Puttington, the Welcome Gate, the four founding provinces, the four seasonal fairs, the twelve
  built-in frontier provinces and the five approved arrivals (`signMotto_*`, drafts for the owner's read-through); a
  province without one shows its name alone. The sign's board is capped at 26rem with side padding, so a long name
  (Autonomous Atoll of Pink Beaks) wraps inside a phone's width. Nothing stored. The engines' world scene fixture was
  re-recorded: only the labels' screen positions moved (the camera's new width). `qa:engines` baselines were not
  refreshed here (no Chrome baseline run on this machine).
- 2026-11-27: moment 12's review (all findings taken, the owner's call). The map's own camera keys (zoom, turn, look
  round) wake the rest pull-back too. Being set down is not crossing a border: the watch starts again after fast
  travel and the delegation's coach, an instant drive under Calm camera, and whenever the land is redrawn (a province
  opened, the fair's season rolling over); rowing across a border or landing at another province's dock still names
  the place. A layer taking the screen mid-sign ends it and lets the stage go at once. Six mottos redrafted. Checked
  on a phone at speed: the sign sits clear below the car with the wider pull.

- 2026-11-27: the kit's review (an independent agent): one stage per screen (`stageFor`) and the ace as a moment;
  no in-memory copy of the seen list (another tab's sign-out stays honoured); Calm camera leaves bars out; `Announce`
  for the cards' words; card length from `seconds`; the pill form of `SkipLayer`; `poseOf` reads an up-to-date
  matrix; a missing subject is refused; the stakes note raised to carry on a phone.
- 2026-11-27: the kit (this doc, `src/lib/cinema.js`, `src/game/shot.js`, `src/design/cinema.jsx`, the moments'
  sounds). The hole in one's letterbox and skip moved onto it, unchanged.
