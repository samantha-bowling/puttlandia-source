# First-time player review

Status: **decided and built 2026-11-10** (the last section). Reviewed on `main` at `f38417d`. Mockups are on the "Puttlandia UX Mockups" canvas, the row of boards numbered 1 to 5.

## How it was reviewed

A brand-new guest was played from the landing page through the entry hole, the papers, the first menu, today's hole, the map and Puttington, at 390x844, 320x568, 375x667 and 1280x800, with the game's real fonts. The entry hole was played three ways: sunk first time, sunk in 2, and sunk in 7 after deliberate misses. The code behind each step was read. The time a newcomer spends on the wrong menu was measured on a production build served locally, with the phone's CPU slowed 4x and a slow 4G connection.

**Not seen here:** Polyfork's real models, real Base44 load times, a real account.

## Working well, so leave it alone

- The Visitor Centre: one hole, a clear promise ("About a minute"), and it keeps it. Papers in 23 to 30 seconds when sunk in 1 or 2.
- The entry coach line before the first putt: "Pull back from the ball. Let go to putt."
- The papers: photo and name dealt, never typed. "Three more". The stamp. "Decide later" never blocks.
- The result sheet teaches stars on its own: 1 for finishing, 2 for par, 3 under par.
- Puttington greets a newcomer: a citizen mentions their first hole ("Heard you got it in one").

## Findings, worst first

Severity: 1 loses progress or trust. 2 gets in a new player's way. 3 is polish.

| # | Sev | Where | What happened | Evidence |
| --- | --- | --- | --- | --- |
| 1 | 2 | Landing | Until the page woke up, every visitor got a returning player's menu: "Citizen Putter, 0 days", today's hole as the gold Play, the Provinces and Puttington open, with working links. A newcomer who tapped Play went to today's hole, and having putted, never saw the Visitor Centre or the papers. Measured: 0.3 s on desktop, 7.4 s on a slowed phone | `playerDay`: `loaded ? menuState(...) : "today"`; the server sent `menu-today` with `href="/play?mode=daily"` |
| 2 | 2 | Entry hole | The game taught once. The coach line showed only before the first putt; after a miss there was nothing on screen. No stroke limit, so a struggling player could not reach their papers except by sinking it | `Hud.jsx`: coach only at `strokes === 0` |
| 3 | 2 | First menu after the papers | Five choices at once, and the gold key sent a brand-new citizen to today's themed hole, with an event perk about coins they had never seen. Nothing said what stars or provinces are for | `menuState` "today" |
| 4 | 2 | First visit to the map | Three instructions pointing two ways: the walk-in tip about the "Autonomous Atoll of Pink Beaks", "Drag anywhere to drive", and the card's next hole. The two counts at the top had no words on a phone | `useWalkTip`, `world-balls` |
| 5 | 2 | Papers at 320x568 | The name choice sat under the Stamp it bar, and a name chip showed through below the bar | Sheet: 714px of content in 534px |
| 6 | 3 | Entry hole, keyboard | The coach line spoke only of pulling; the arrow keys and Enter were told to screen readers only | `hudCanvasLabel` vs `entryCoach` |
| 7 | 3 | Puttington, first visit | Eight round icon signs, only the Starter's Booth named | Quiet signs, chosen in pass 4 |

## Decided (2026-11-10) and built

- **Finding 3: option A.** For a new citizen's first three holes, until the first star, the menu leads with the first province hole ("Your first hole", "Up to 3 stars a hole. Stars open new provinces.", Drive there). Today's hole and Puttington are rows; the day's event perk and quick play wait for the first star. `isFirstDay` in `src/lib/front-door.js`, read beside `menuState`, which is unchanged.
- **Finding 2: the clerk waves them through.** It is an introduction, not a punishment, and the entry hole can be retried as often as the player likes. After a miss the coach says how aiming works; from 6 strokes the clerk offers the papers ("On to my papers" or "Keep putting"); turned down, a key to the papers stays on screen (and the offer comes again after a restart). Only for a player with no hole played yet. The round counts at the strokes taken, never fewer than 6 (so never an ace or under par), and the papers say "Waved through by the clerk. Welcome all the same." Restart hole is never limited. `src/components/game/play/EntryCoach.jsx`.
- **Finding 1:** `src/lib/visitor.js`, written into the page head by `src/lib/import-map-middleware.js`; the hiding rules are at the end of `src/index.css`. A device whose save holds a day played is "returning"; anything unreadable is "returning", as before. Measured on a slowed phone: a newcomer's first painted menu is the Visitor Centre.
- **Finding 4:** the walk-in tip waited for the first star (the map's Walk in key and its tip were then removed on 2026-11-10, owner's call: the card beside a district and fast travel cover it); `NextCard` takes `first`; the map's two counts carry "Stars" and "Lost balls".
- **Finding 5:** on a short phone (`short`: 700px tall or less) the photo tiles are 56px and Stamp it sits after the names instead of over them; on taller phones the bar is stuck into the sheet's bottom padding, so nothing shows beneath it.
- **Finding 6:** on a computer (a fine pointer) the first coach line adds "Or aim with the arrow keys and putt with Enter."
- **Finding 7:** built 2026-11-10: each sign is named until its business has been visited once (`puttlandia_town_visited_v1`), except under 380px wide.
