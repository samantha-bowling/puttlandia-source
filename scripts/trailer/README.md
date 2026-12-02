# scripts/trailer: filming the contest trailer

The rig that films Puttlandia for the Base44 x Nitro contest trailer. The plan (the cut, the beats, the schedule) is the
planning doc trailer.md. Cut on the branch `trailer-capture` (owner, 2026-11-16).

## The rules it keeps

- **Nothing under `src/` changes.** The game is filmed as it is, from a local development server, in headless Chrome.
  Every frame is the real game; title cards are added in the edit.
- **Development builds only.** It uses `window.game` (the hole's console handle, `GameViewport.jsx`) and
  `?ministry=preview`, which exist only on a development server. Nothing here is loaded by the game or shipped to
  players.
- **Polyfork's models are linked, never copied** (AGENTS.md, rule 3). The rig serves two things from this machine that
  the game normally gets from other hosts, for when those hosts cannot be reached: the three.js helper files Polyfork's
  modules import from unpkg.com (from the `three` package of the same version) and the game's fonts (from their
  `@fontsource` packages). Both are fetched once into `node_modules/.cache/puttlandia-trailer/` with `npm pack` and never added to
  `package.json`.
- **Filming leaves no mark.** The device is a throwaway browser profile with a seeded save. Nobody is signed in, so
  nothing is written to an account. Rounds played while filming do reach the hole telemetry a guest's rounds reach, if
  the entities can be reached from where it runs: film from a build that points at no app, or accept a handful of
  extra rounds.

## How a shot is filmed

1. `openRig({ now })` starts the dev server and Chrome with the page's clock faked at `now`, randomness seeded, and the
   stand-ins for unpkg and Google Fonts in place.
2. `seedDevice(page)` (`cast.js`) writes the cast's save and settings with the game's own modules.
3. The shot's page is opened and stepped in small slices of film time, at a small window size, until it is ready.
   An engine's own handle, where a shot needs to ask it for something a tap would (a hello, a walk), is found with
   `rig.engine(mount, methods)`. The camera can be given a move of the rig's own, laid over the engine's and put
   straight back after each draw: `rig.dolly` (a push), `rig.track` (walking alongside the citizen in town) and
   `rig.chase` (riding with the car on the map).
4. `rig.film(folder, frames, each)` moves the clock one thirtieth of a second per frame, sets every CSS animation to
   film time, and saves a JPEG. `encode` joins the frames into one H.264 file per beat, all with the same settings, so
   beats join without re-encoding.

A second of film takes about a minute where rendering is in software (no graphics card), most of it drawing.

## Files

| File | What it is |
| --- | --- |
| `rig.js` | The server, the browser, the stepped clock, animation sync, filming, encoding |
| `cast.js` | Who is filmed (citizen, name, companion), the fair day shots are filmed on, the seeded device, and the Ministry layer taken up with the companion adopted (`seedMinistry`, through the layer's own rules) |
| `find.js` | Scouting: which days are fair, and which daily holes have an ace line that drops whatever the moving obstacles are doing |
| `beat6-ace.js` | The ace parade: the capture test. With `ministry`, the layer is on: the companion sits by the tee and stands beside the citizen in the parade. With `gazette` as well, the ace is played and then the Gazette is opened in Puttington and its front page filmed: the Extra, with the headline and the picture the game took of the parade |
| `beat2-keyart.js` | The key art island with the menu hidden: beat 2 (a push in, the island kept in the middle of the frame) and, with `end`, beat 10 (the same island from further back, pulling away). Both use `rig.dolly`, a camera move laid over the engine's own camera, which can start from an offset (`from`) |
| `beat8-workshop.js` | Beat 8, the Workshop: a hole named and furnished on the blueprint, its new pieces slid aside with the arrow keys, then test-played. Laid out at 1280x720 and drawn at 1.5x (`scale`), so a screen of controls fills the film and can be read |
| `beats-holes.js` | The golf beats on province holes, opened by their address on the map: `open` (one putt pulled back and let go, no HUD), `provinces` (a putt on a hole in each founding province), `boss` (The Flamingo Tribunal's entrance, filmed from the moment the hole is up) and `shot <hole> <vx> <vz>` (the show-off putt: a line `find-shot.js` found, on a hole whose province already has an ace on the device, so the game plays its short celebration) |
| `find-shot.js` | Scouting: on the founding provinces' holes, the putts that drop for a hole in one by the longest way round (walls, boost pads, obstacles), whatever the moving obstacles are doing. `line` prints what one putt meets and when, for the sound |
| `beat3-districts.js` | The founding provinces on foot: the citizen walks to the middle of each district, and the camera, drawn back and up from the district's own, drifts across it. `look` saves stills from several places first |
| `beat9-ministry.js` | Beat 9, Ministry Permits, from `?ministry=preview`: `garden` (the cottage, a stroll, the companion), `talk` (a conversation in Puttington: the notebook and the two-shot), `heels` (the duck at the citizen's heels across the square, filmed by a camera walking alongside), `car` (the duck at the passenger window, filmed by a camera riding ahead of the car), `road` (the same on a longer road, eight seconds without arriving), `map` (the car on the road while the map's own zoom draws out from the car to the whole country, the signs left showing) and `fishing` (a first cast at the Duck Pond: the box, the float, the strike, the Pondmaster) |
| `titles.js` | The title cards, drawn in Chrome with the game's fonts and colours (the wordmark style, the paper pill, the gold button) and saved with a clear background, one picture per part of a card |
| `cut.js` | The edit: which frames of which shot make each beat, which cards lie over it and when, which of the game's sounds fall where, and how each beat arrives (a cut, a dissolve, a flash through white). Every scene change falls on a beat of the music. One file per beat, with a few frames to spare at each end where it meets its neighbour in a transition; the join mixes or cuts them and encodes the trailer once, with the sound set to YouTube's loudness (-14 LUFS). The picture is converted from the filmed JPEGs' colour to HD video's (BT.709) and tagged, so the game's colours stay the game's. Cards ease in: they rise a little as they fade. `still` draws one frame per beat with its cards, to look at before a render |
| `mix.py` | The sound, on the timeline `cut.js` writes: the game's lofi loop as the bed, the chip fanfare, chime, crowd and stamp from `scripts/music/ace-audition.py` on the frames the parade was filmed at, and the putt, wall, boost and herald sounds as `src/lib/sound.js` builds them. The bed ducks under the ace and the herald, as it does in the game |
| `../almanac-plates.mjs` | Not the trailer's: the Provincial Almanack's plates (`npm run almanac:plates`) film each district with this rig. Its pictures, `public/almanac/`, are committed; the trailer's frames never are |
| `scout.js` | One full-size still of each screen named, with the cast's device and the layer on, to choose what to film |
| `out/` | Frames and files. Not committed |
| `export/first-time-marks.json` | The first-time intro's final marks (2026-11-29): each card's start and end, in seconds. The two films made from them are the game's own copies, `public/intro/first-time-wide.mp4` and `first-time-tall.mp4`, kept there only; the game's card table (`INTRO_CARDS` in `src/lib/intro.js`, `docs/intro.md`) is timed from this file |

## Running it

```
node scripts/trailer/find.js 2026-11-17 17      # fair days and ace lines
node scripts/trailer/beat6-ace.js look          # one frame before the putt, out/beat6-look.jpg
node scripts/trailer/beat6-ace.js               # out/beat6/*.jpg and out/beat6.mp4
node scripts/trailer/beat2-keyart.js            # out/beat2.mp4, the push in
node scripts/trailer/beat2-keyart.js end        # out/beat10.mp4, the pull away under the end card
node scripts/trailer/titles.js sheet            # out/titles/*.png, and sheet.jpg to look at
node scripts/trailer/cut.js still               # out/cut/stills.jpg: a frame of each beat with its cards
node scripts/trailer/cut.js                     # out/puttlandia-trailer.mp4 and its thumbnail, from the beats already filmed
node scripts/trailer/cut.js 6 9                 # the sixth and ninth beats again, the rest kept, and the join
```

Needs Chrome (`CHROME_PATH`, or `/usr/bin/google-chrome`) and `ffmpeg`. `TRAILER_ROOT=<folder>` films another
checkout (a branch in its own folder) with these scripts, to see a fix before it is merged. The music comes from `scripts/music/`
(`putt-lofi.py` for the bed, `ace-audition.py` for the fanfare over it): `mix.py` reads `out/audio/loop.wav`
(`python3 scripts/music/putt-lofi.py scripts/trailer/out/audio/loop.wav 78 7`) and needs `numpy` and `scipy`.
