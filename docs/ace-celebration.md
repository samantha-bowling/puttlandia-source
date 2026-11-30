# Ace celebration: the parade, the postcard, the town remembers

Decided 2026-11-06 with Sam; built the same day on the branch `ace-celebration`. Mockups: the artifact "Puttlandia Ace Celebration" (four phone beats, desktop, reduced motion, postcard; the Gazette, the Records Office, the square). `AGENTS.md` ("Holes in One") has the rules in short; this is the reasoning.

## 1. Before

An ace got the same confetti as any sink, a gold crown dropping on the cup, a five-note jingle and one quip. The result sheet rose after the same 1.5 s as every result. Under reduced motion `celebrate()` returned at once, so those players got nothing at all.

## 2. The parade

| Beat | Full | Short | What happens |
| --- | --- | --- | --- |
| Drop | 0 to 0.6 s | 0 to 0.5 s | The putt's last 0.4 s at half speed, the camera pulls up and back to take in the crowd, letterbox bars slide over the HUD, the ace jingle, the crown drops onto the cup |
| Pop-up | 0.6 to 1.2 s | 0.5 to 0.8 s | Citizens spring up from behind the back wall and both side walls, 80 ms apart |
| Cheer | 1.2 to 3.4 s | 0.8 to 1.6 s | Arms up, claps, hops; screen confetti from both sides on top of the equipped celebration; a synthesized crowd cheer. The player's own citizen beside the cup. The postcard picture is taken in the middle |
| Stamp | 3.4 to 4.0 s | 1.6 to 2.1 s | The Ministry of Luck's ACE stamp thumps down with a small camera shake. Then the result sheet rises, with a small seal of the stamp over its title |

A tap anywhere, or any key, skips to the stamp. Up to 10 citizens on a phone, 14 on a wide screen, 6 on a phone running the light graphics.

## 3. Decisions

1. The crowd comes from the back wall and both side walls.
2. The player's citizen appears beside the cup: the one moment a player is seen on a hole.
3. The full parade is for the first ace in each province; later aces there get the short one.
4. Daily, weekly and remix aces count toward the week's province (`provinceForTheme`). World holes use their own province. Challenge links and built holes have none and always get the short one.
5. The postcard is a picture taken by the game at the height of the cheer, with the player beside the cup.
6. The town remembers: Gazette Extra, Hall of Aces and the statue are all in.
7. Replaying a hole from a plaque is practice only: no stars, coins, stamps, streak days or telemetry.
8. The ace line in the square is said by a walker, never a shopkeeper, once per ace.
9. (Owner, 2026-11-28.) The entry hole's ace gets the full parade, the town turning out to welcome a newcomer, though no citizen is chosen yet (the parade draws without one). The entry hole still belongs to no province, so a province's own first ace keeps its full parade (`paradeKind(province, aceProvinces, mode)`). When the parade ends the crowd ducks down and three applicants walk in to the cup for the papers (`src/game/lineup.js`; the same walk-in as a sink in two or more, not three of the crowd stepping down).

## 4. How it is built

- **Looking ahead.** Physics is deterministic, so on the first putt near the cup the engine plays the same physics on a copy of the world (`ticksToSink`). If the ball will drop within about a second, the crowd is lined up (hidden, below ground) so nobody is late; within 0.4 s, the frame loop feeds the physics at half speed. The ticks are the same; there are only fewer per frame, so how the ball rolls never changes.
- **Only citizens already on the page.** `loadAssetModule` caches per page and now records what has arrived (`assetModuleReady`). The crowd is picked from the approved pool among those, never the player's own, in an order seeded by the hole. With fewer than three, garden gnomes take the back row. Never a grey block. The player's citizen and Polyfork's clips are fetched quietly 2.5 s after the hole is up, so they are ready for the moment. **Owner, 2026-11-22**: a hole reached straight from the map (or a fresh page) had no citizens on the page, so its crowd was all gnomes (Tumbleweed, Lunar Dairy). The warm-up now fetches a seeded six of the pool, with the clips, when fewer are in hand, waiting at most 6 s (`CROWD_FETCH`, `CROWD_FETCH_MS` in `src/game/ace-parade.js`); the figures are lined up at once and cast when the fetch ends, and an ace foreseen meanwhile casts at once with whoever has arrived. Gnomes still cover a CDN that does not answer.
- **No cheer clip.** Polyfork's free clips are Idle, Walk and Run. `src/game/pose.js` turns each upper arm and forearm until it points where the pose wants it, in world space, after the clip has run each frame: no bone names need to be right. Arms are found by name (an "arm" bone that is not a forearm, hand or helper), and by the shape of the skeleton (the chest's two lateral children, then down each chain) if the names say nothing. `tests/pose.test.js` checks both on a test skeleton with the game's own three.js, turned and scaled.
- **Camera.** While the parade is on, the camera stands back far enough to see every spot in the crowd, head to toe, and the cup (`frameParade`), looking down steeply enough that obstacles near the cup do not block it, and swaying gently. The picture does not slide up for the sheet until the parade is done.
- **The snapshot.** A canvas on screen cannot be read back, so the scene is drawn once more into a render target: always 960x720 and framed on the whole parade, whatever shape the screen is, then read into a JPEG. It is kept in IndexedDB on this device (`src/lib/ace-photo.js`), never in the save, and forgotten on sign-out and "Delete my data". Since 2026-11-24 (#321) every ace in the Hall keeps its picture in an album there, shown on the passport's Postcards page: a small copy (`ACE_THUMB`) of each, the full picture for the newest 12 (owner's option A), never more than 90 rows; a row goes only when the Hall is full and the ace older than its oldest plaque. Since 2026-11-20 a signed-in player's account keeps a small 16:9 copy (`AcePhoto`), so the Gazette shows it on their other devices (docs/player-data.md, section 4).
- **The postcard** (`src/lib/postcard.js`): the picture with the stamp in its corner, "Greetings from Puttlandia", a line in the Ministry's voice, the player's name and a postage stamp. Shared with the phone's share sheet, with the hole's challenge link at a target of 1. Where pictures cannot be shared, it is downloaded and the link copied. World and entry holes cannot travel in a link, so they send the game's address and a line that promises no score to beat.
- **Reduced motion.** One cut to the parade shot, the crowd already up with hands raised, the stamp already down, the crowd cheer still heard, the picture taken a second in; the sheet after 350 ms as for every result.

## 5. The town remembers

- **Save fields** (`src/lib/save.js`, with sanitize and merge rules and tests): `aces` (one plaque per hole: key, mode, day, par, title, province, `at` (when it was last aced, in ms), and for a world hole its spot and tier; union of holes, first day kept, latest `at` kept, capped at 60), `ace_provinces` (union; also takes every plaque's province), `gazette_read` (the hole and the time it was aced, `key#at`, so the same hole aced again is news again; whichever copy read the newer ace). The front page, its badge and the walker's remark follow the newest ace by `at` (`latestAce`), never the Hall's first plaque, which is ordered by the first ace and then by name: that mismatch once left the picture off the front page (2026-11-16).
- **Gazette Extra.** For 7 days after an ace the Gazette's dialog leads with a front page: masthead, Extra, a headline naming the player and the hole, the picture (or the stamp, with "No photograph on file", where none has reached this device), and a subhead. Three headlines and three subheads, picked by the ace's seed. An Extra badge on the Gazette's sign until the dialog has been opened (`townDoors`).
- **Hall of Aces.** At the Records Office, the newest three plaques; in the passport, all of them. A crown marks the first ace in a province. A plaque whose hole a link can rebuild (daily, weekly, remix and challenge holes by seed, world holes by spot and tier, the entry hole) replays it with `?practice=1`.
- **Practice rounds** (`/play?…&practice=1`): no world stars, no `recordRound` (coins, holes, streak days, stamps, plaques), no telemetry, no challenge saved, and the picture is not kept. The result sheet says so.
- **The walker.** On the first visit after an ace (while it is on the front page), 2.5 s after the square is up, the walker nearest the player says one of three lines about it, in the ordinary bubble. Remembered on this device (`puttlandia_ace_heard_v1`), so once per ace.
- **The statue.** Once the player has an ace, their citizen in gold, arms up, on a cream and pink plinth west of the fountain (`TOWN.statue`, bearing -100, between the spokes to the Workshop and the Pro Shop, clear of both rings), facing the way into town, with a gold star on the plinth's band for each province aced. Struck from the Idle clip with the arms raised, then never moved. Its understudy is the citizen's own peg figure, gilded. The spot is an obstacle whether or not the statue is up.

## 6. Checked

- `npm test` (263 tests, including `tests/ace.test.js`, `tests/pose.test.js` and the new save tests), `npm run lint`, `npm run build`.
- Headless Chrome at 390x844, 320x568 and 1280x800: an ace from `sinkHoleNow()` runs drop, pop, cheer, stamp, done; the sheet opens on done with the seal over its title; the postcard draws and offers sharing; reduced motion shows the stamp at once and the sheet after 350 ms. Then Puttington: the gilded understudy statue by the fountain, the Extra badge, a walker's remark, the Gazette's front page with the picture, the badge gone once read, and the Hall of Aces with a crowned plaque linking to a practice replay.
- **Not yet checked: the real models.** The sandbox cannot reach polyfork.dev, so no citizen, gnome or clip loaded there and the parade's crowd was empty. Check in a browser that can reach Polyfork: the crowd pops up behind the walls and nobody stands inside a prop; arms go up on every citizen in the pool (if one's arms do something odd, its skeleton is the exception and `findArms` needs a look); the statue's pose; frame rate on a real phone during the cheer.

## 7. Rules that apply (from AGENTS.md)

Citizens only from `CITIZEN_POOL`. three.js injected, Polyfork from the CDN. No emoji. No server code. Generator, caddie and physics untouched, so `GENERATOR_VERSION` does not change and the golden holes test still passes. Copy: the stamp, sheet, postcard and Gazette are the Ministry (dry, never cheeky); the walkers' lines are townsfolk, and these three are clean. Spanish is translated by meaning.
