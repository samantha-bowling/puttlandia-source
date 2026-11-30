# The first-time intro

A film of about thirty seconds, shown once to a new citizen in the first round's interlude: after Act I (the entry
hole) and its papers, over Act II while it loads, before the drive card. Anyone can watch it again from the Visitor's
Handbook. Built 2026-11-28 to 2026-11-29 (branch `first-time-intro-playback`). The film itself was made with the capture
rig in `scripts/trailer/` (its `intro-*` shot scripts; `scripts/trailer/README.md`), which came in with this work as
one squashed change from the branch `first-time-intro`; this is its playback.

It was first built to play before the entry hole, between the menu's first tap and the hole. On 2026-11-29 the owner
moved it to the interlude, which the first round (`src/lib/first-round.js`, owner's rulings of 2026-11-28) had left
a place for: nothing stands between a new visitor and their first putt, and the film covers a real wait.

## The owner's rulings (Sam, 2026-11-27, and 2026-11-29 for where it plays)

- **Where**: after the papers, in the first round's interlude, then the drive card and Act II (2026-11-29).
- **Recorded video, not a live scene**, so every device sees the same thing.
- **It ends on a ball dropping into a cup and a fade, then goes straight on.** No closing card.
- **The cards' words**: "Welcome to Puttlandia." / "This is Puttington, capital of Puttlandia." / "People are nice."
  then "(enough)" / "The golf? Also nice." / "Everything else?" / "A shop." / "A garage." / "A companion." / "And so
  much more."
- **Changed with the film (relayed by Sam from the film session, 2026-11-28 and 2026-11-29)**: the stamp reads
  "Nice (enough)"; the montage's three labels are "A home", "A companion", "A shop", in that order and with no full
  stops, and "A garage" is gone; the title and the Puttington card stand over footage, on cream plates with an ink
  outline, and the other four full cards are still blank cream frames.

## The rules the playback keeps

1. **Skip from the first frame**, at least 44px, reachable by keyboard (it takes the focus; Escape skips too). The
   frame with Skip is drawn at once, before the player's own code has arrived. Because the frame can come up by
   itself, Skip takes no pointer for its first 0.4 s (`SKIP_GRACE_MS`), so a tap meant for the papers cannot land on
   it. While it is up the frame hears every key first and keeps them from the screen beneath, and that screen is
   `inert`, including whatever the router puts there while the film plays.
2. **Every way out is the same way.** The film's end, Skip, a missing or broken file, a film that has not shown a
   frame within `LOAD_LIMIT_MS` (4 s from its start), one that stops arriving for `STALL_LIMIT_MS` (4 s), the player's
   code failing to arrive: each moves the interlude on to the drive card (from the handbook: back to the page). Nobody
   is stranded.
3. **Sound needs a tap**, so the `<video>` is made and told to play in the step that leads to the interlude
   (`primeIntro`), before the router moves, and is put on the page at once in a small tree of its own: so it is on
   screen with Skip from that step, and plays on while the router brings Act II in underneath. The interlude's film
   beat only waits for it to be over. There are three such steps (the papers at the cup, the papers in the square,
   and the menu's "Play Act II" key; the last two are taps), and a fourth for a player who asks: the drive card's own
   "Watch the intro" key.
   The papers at the cup carry on by themselves 1.5 s after the Grant tap, which some browsers (Safari on a phone) do
   not count as a tap; so while the film is being fetched ahead, any tap on the entry hole's screen tells it to play
   and stops it in the same breath (`blessFilm`), which lets that same film start with sound a moment later; a try
   the browser refuses (the end of a drag is not a tap to it) is forgotten, and the next tap tries again. This has not
   been tried on a real iPhone. If the browser still refuses sound, the film plays muted with a Sound key. With sound effects off in Settings it starts
   muted, with the same key. Its loudness follows the Music slider, or the sound effects' slider where music is off or
   at nothing (`filmSound`). The game's own music and nature sounds step aside while it plays and come back after.
4. **Calm camera, or the device's reduced-motion setting: it never plays by itself.** The interlude is the drive
   card, with "Watch the intro" as a key on it (`introWay` is `"offer"`). The card waits twice as long as usual (6 s)
   so there is time to choose, and then goes on to Act II by itself, as ever. Taking the offer plays the film and then
   goes straight on. Calm camera is read where the film starts, not passed in (`calmNow`), so a page that is still
   coming to life from the server cannot play it by mistake.
5. **Once.** See "Seen once" below.
6. **Only for the people who will see it.** The two files are static files in `public/intro/`, never imported, so
   nothing of them is in any bundle. The right one, and the player's code, start being fetched while a new visitor
   plays the entry hole (`introAhead`: nobody has played on this device, the film has not been shown, and it will be
   played, not offered), and not on data saver, 2G or 3G, or a modest phone (`canWarm`): there it is fetched when it
   starts. A returning player's browser never asks for either file. The
   player's code (`IntroFilm.jsx`) is its own chunk.
7. **The Free plan**: two static files and browser code. No server, no entity, no key of its own.
8. **Drawing and sound only**: nothing here touches a hole, a score or the save. The hole behind it is held while the
   interlude is up, as the first round already does.

## Where it lives

| What | Where |
| --- | --- |
| Who is due it, which file, how it fits, the cards' table, the limits, starting it in the tap | `src/lib/intro.js` (pure but for `startFilm`, `warmFilm`, `dropFilm`) |
| The frame: the film's cream, Skip, Sound | `src/components/game/intro/IntroShell.jsx` |
| The player: the film on screen, the cards, the reader's line, the limits | `src/components/game/intro/IntroFilm.jsx` (fetched on demand) |
| The first round's film: starting it, the interlude's film beat | `primeIntro`, `IntroInterlude` in `src/components/game/intro/IntroHost.jsx` |
| The handbook's replay | `useIntroFilm`, `IntroHost` in the same file |
| The interlude: film, then drive card; the offer on the drive card | `src/components/game/play/FirstRoundInterlude.jsx` (`FILM`, `DriveCard`'s `onWatch`) |
| The three steps that start it | `toFirstRound` in `src/routes/play.jsx`, the square's papers in `src/routes/town.jsx`, `FirstDay`'s key in `src/routes/index.jsx` |
| Fetching it ahead, and the tap that lets it have sound | the entry hole in `src/routes/play.jsx` (`introAhead`, `warmFilm`, `blessFilm`) |
| The note that a device is past the film | the menu, `introSettled` in `src/routes/index.jsx`; `forgetProgress` in `src/lib/device-stores.js` |
| "Watch the intro" | `WatchIntro` in `src/components/game/handbook/Handbook.jsx` |
| The words (`introCard*`, `intro*`) | `src/lib/strings.js` |
| "Shown on this device" | `introSeen` and `markIntroSeen` in `src/lib/settings.js` |
| The files | `public/intro/first-time-wide.mp4` (16:9), `public/intro/first-time-tall.mp4` (9:16) |
| The check | `tests/intro.test.js` |

## Putting the real film in

1. Export two MP4s (H.264 video, AAC sound, the index at the front: `-movflags +faststart`), 16:9 and 9:16, **at most
   3 MB each** (`INTRO_BUDGET_BYTES`; the target is 2 to 3 MB), and save them over the two files in `public/intro/`
   under the same names. Where a full card stands (every card but the two plates, which are over the picture), the
   film holds a blank frame of its cream (#FFF8E6): the words are drawn by the game, so they are sharp on every screen and the same in both shapes.
2. Set `INTRO_SECONDS` to the film's length.
3. Retime `INTRO_CARDS`: one row a card, `start` and `end` in seconds of the film. Nothing else needs to change. The
   times there now are the final cut's of 2026-11-29. If the two shapes are ever
   cut differently, the table needs a column a shape; today one table serves both.
4. `npm run test:fast` (the budget, the fast-start index, the table's order) and watch it once at 390x844 and
   1280x800.

What is in `public/intro/` today: the **final cut** of 2026-11-29 (branch `first-time-intro`: the wide file at `d544de6`, the tall file at `77d24dd`,
with its shop shelf inset; wide 2.57 MB at 1280x720, tall 2.63 MB at 720x1280, 30.167 s each, carrying music, the student's voice and the game's own
sound effects), with the cards timed from the `first-time-marks.json` that came with it.

## How it sits on the screen

- The tall file for a screen taller than it is wide, the wide one otherwise (`introShape`), chosen at the tap.
- It covers the screen while no more than a fifth of the picture is lost off its edges (`introFit`, `COVER_LOSS`);
  otherwise it is shown whole on the film's cream (a tablet, a nearly square window).
- A phone turned after the film has begun keeps its file and is shown whole; the file is not swapped mid-film.
- Two cards are `plate`s: a cream plate with an ink outline over the picture, centred, its top a set share of the way
  down the film's own frame (`top` in the table, a shape; `filmBox`). The title's is 27% down, so the car sets off
  below it on every screen. Puttington's is at the foot of the frame (84% down in the wide film, one line; 78% in the
  tall, two lines), in smaller words. A plate gives way upwards before it would reach the strip that holds Skip and
  Sound, so it never sits on them. The outline is the film's look for these two cards, asked for by the film session;
  it is not a pattern for the game's screens.
- The stamp stays left of the keeper's speech bubble: in the wide film the bubble's left edge comes no further left
  than 37% of the frame's width (`STAMP_LIMIT`), and the stamp's words shrink to the room there is (`stampRoom`). In
  the tall film the bubble is below the stamp.
- Three more looks of card (`look` in the table): `card` (the words alone on cream, filling the screen), `stamp`
  ("Nice (enough)", tilted, upper left) and `label` (a name at the top, for the montage's three named things). They cut in
  and out as the film does; there are no fades, so there is nothing for Calm camera to still.
- A screen reader is told each card once, in order, through one status line (`spokenAt`); the drawn cards are hidden
  from it. Nobody is speaking the cards, so they are not voiced (`docs/voices.md`).
- While the page is hidden the film is paused and neither limit counts; it carries on when the page is back.

## Seen once

**Where**: `introSeen` in the settings (`puttlandia_settings_v1`). No new key and no change to the save or its format.

**Why there**: it is a fact about the device, not about the player. The settings are the device's own (kept through
sign-out, never carried to the account or the passport file) and already hold a note of the same kind
(`oneTapIntroSeen`). The two other homes were worse fits: the cinema kit's `puttlandia_cinema_seen_v1` is cleared on
sign-out, so a player who signed out would be shown the film again as if new; the save is carried between devices and
changing it needs a format bump, for something no other device needs to know.

**The rule**: uninvited, the film is shown in the first round's interlude when `introSeen` is false and neither Calm
camera nor reduced motion is on (`introWay`). The first round decides who meets the interlude at all
(`firstRoundState`: a new citizen whose only play is the round itself, started today or yesterday), so the film needs
no rule of its own about returning players.

`introSeen` is set as the film **starts**, so a player who leaves halfway is not shown it again. In the step that
starts it the stored note is read afresh (`introSeenNow`), so a second tab does not show it again. It is also set,
with nothing shown, wherever a device turns out to have a player who is past the film: by the menu, once someone has
played here who is not a new citizen with Act II next, or whose passport came from a file or a link (`introSettled`);
and whenever the device forgets a player's progress (`forgetProgress`: sign-out, another account signing in, and a
signed-in player's save found with their sign-in lapsed).

What that means for each player:

| Player | Uninvited? |
| --- | --- |
| A new citizen, after Act I and the papers | Yes, once |
| The same, with Calm camera or reduced motion | Offered on the drive card; never played by itself |
| The same, having closed the tab at the papers and come back by the menu | Yes: from the square's papers, or the menu's Act II key |
| A returning player (anything played but the first round, or an old go at the entry hole) | No: they never meet the interlude, and the menu settles the note |
| Arrived by a challenge link | No: never in the first round |
| A restored passport (file or link) | No |
| Signed out after playing here, or a sign-in that lapsed | No: the device forgetting them sets the note |
| A second new player on a device that has shown it | No: it is once a device |
| After "Delete my data" | Yes, if they play the first round again: the device is wiped |
| The interlude's address opened with no step before it (a new tab), by a new citizen with Act II next | Yes, muted with its Sound key if the browser insists |
| The same address typed by anyone else | No: the drive card |
| A film that was started but never showed a frame (slow, missing) | No again: it is noted as shown when it starts. The handbook has it |

Anyone can watch it whenever they like from the handbook.

## The adversarial reviews

### Of the first build (2026-11-28), when the film played before the entry hole

A second agent, which had not seen the build, reviewed the first commit and tried to break it in Chrome. No way of
stranding a visitor was found. What it found, and what was done (findings 1, 2, 4 and 7 concern the menu's first tap,
which no longer starts the film, and the rule and handler made for them, `introDue` and a `pageshow` listener, went
with it; what remains of their fixes is the note set by `forgetProgress` and `introSeenNow`):

| # | Finding | Done |
| --- | --- | --- |
| 1 | A signed-in player's save, found with the sign-in lapsed, is cleared before the menu sees it, so they looked new and were shown the film | `forgetProgress` sets the note; the menu settles a signed-in player too |
| 2 | A restored passport, or papers stamped with no hole finished, has no hole played and was shown the film | `introDue` takes `progress` and `restored`; the menu settles both |
| 3 | With the player's code slow to arrive, the film's sound ran over a blank screen and the first card was lost | The code is fetched ahead with the file (`warmPlayer`), and as someone reaches for "Watch the intro" |
| 4 | Back from the hole could bring the menu back from the browser's cache under the film's cream | `pageshow` puts the cream away; the plain reload waits 6 s, not 3.5 |
| 5 | Enter held on Play pressed Skip, which had just taken the focus | A repeating Enter or Space is ignored by the frame |
| 6 | The Music switch was ignored, the music's slider at nothing gave silence with no Sound key, nature sounds played under the film | `filmSound`; nature sounds step aside |
| 7 | Two tabs open on the first-visit menu each showed it | `introSeenNow` in the tap |
| 8 | Coming back to the page mid-film, a browser refusing sound without a tap ended the film | It carries on muted, with the Sound key |
| 9 | One failed fetch of the player's code disabled "Watch the intro" until a reload | A failed fetch is forgotten and tried again |
| 10 | The page behind the film was still reachable by a screen reader; focus was lost when the Sound key went away | The page behind is `inert` while the frame is up; focus goes to Skip |
| 11 | Several tests match the source's text rather than run it | The rules themselves (as they then were; `introSettled`, the watch, `startFilm`, `filmSound`, the note) are run; the wiring is still held by text and by the browser check below, because the repository has no DOM test set-up. Said here rather than hidden |
| 12 | Doc claims that were false | Corrected above |

Left as they are, on purpose: a pause the device itself makes (a call, a media key) reads as a stall after four
seconds and the game goes on, since nobody may be stranded; and the cards' sizes are set from the screen's size in the
player rather than from the type tokens, because they are sized to the film, not to the interface. The film's cream
(#FFF8E6) and the `paper` token (#FFF8E7) differ by one step of blue; under high contrast `paper` changes and the
frame round a film shown whole will not match the film's own cream.

### Of the move to the interlude (2026-11-29)

A second agent again, reading the code only. No way of leaving the frame up or a player stranded was found. Its
findings, and what was done:

| # | Finding | Done |
| --- | --- | --- |
| 1 | `blessFilm` counted a refused try as done, so on an iPhone the end of a putt's drag would use it up and the film would start muted | A refused try is forgotten and the next tap tries again; taps (`click`) are listened for as well |
| 2 | A page loaded from the server at the interlude's address could autoplay the film under Calm camera, the screen's copy of the setting not yet being true | `calmNow`, read where the film starts and where the interlude decides |
| 3 | Escape skipped the film and also paused the hole beneath | The frame hears keys first and keeps them from the screen beneath |
| 4 | Writing the shown-once note brought nature sounds straight back under the film | The note is written before the game's sound steps aside |
| 5 | `inert` covered only what was on the page at the tap, not the screen the router put there after | The frame watches the page and puts new arrivals out of reach |
| 6 | Nothing caught the player's code throwing: the interlude would then wait for ever | `FilmGuard`: a throw ends the film like any other way out |
| 7 | The film could start, and sound, while the page was hidden | It is paused as it is taken up if the page is hidden, and carries on when the page is back |
| 8 | Every resize refetched the file | The same file is kept unless the screen's shape changes; and the fetch ahead keeps to faster connections and phones |
| 9 | The interlude is drawn afresh when the hole arrives, forgetting that the offer had been taken, so the drive card showed twice | Remembered with the film (`introInvited`) |
| 10 | A tap aimed at the papers' gold key as they carried on could land on Skip | Skip takes no pointer for its first 0.4 s |
| 11 | The handbook's key could miss getting the focus back after the film ended by itself | Focus returns from an effect, after the frame has gone |
| 12 | The interlude's address typed by hand played the film for anyone; a restored passport reaching the square's papers was not covered | The interlude asks the first round; `primeIntro` asks whether the passport came from outside |
| 13 | Doc claims left over from the old place | Corrected |
| 14 | Much of the wiring is held by tests that read the source, not run it | Still true, and said here: the rules are run (`introWay`, `introSettled`, `introAhead`, the watch, `startFilm`, `blessFilm`, `filmSound`, `filmBox`, `stampRoom`, the note), the wiring is held by text and by the browser check below. The repository has no set-up for mounting screens in a test |

Left as they are: a player who switches away in the moment the papers carry on comes back to a paused film, not a
missed one; a challenge link's newcomer, and a new citizen who comes back after their first two days, never meet the
interlude and so never see the film uninvited.

## Checked (2026-11-29)

In Chrome on the development server, with the real films, by playing the entry hole through its papers each time: the
film over the interlude with sound, Skip focused, then the drive card, then Act II, and nothing again on a reload
(390x844 and 1280x800); the file fetched ahead during the entry hole, tall or wide by the screen; the film's end,
Skip and Escape; the file missing; the file never arriving; sound refused (muted, the Sound key, sound on); Calm
camera at 390x844, 320x568 and 1280x800 (no film, nothing fetched, the offer on the drive card, on by itself after
six seconds, and the offer taken); a calm page loaded at the interlude; a device that has already shown it; the
square's papers; the menu's Act II key; the interlude's address with no step before it; a returning player at the
entry hole (nothing fetched); the new visitor's menu (a plain link); the handbook's replay; keys kept from the hole
beneath. Every card over the film at six screen sizes (the plates clear of the keys, the stamp left of the speech
bubble) was checked the same day, before the move.

Not checked here, and worth a look on real devices before the film goes live: an iPhone and an Android phone (Safari
will not fetch a video ahead of the tap as Chrome does, and asks the host for byte ranges, which Base44's static
hosting has to answer), and a signed-in account (the rule is covered by `tests/intro.test.js`, not by a real sign-in).
