# Review: milestones

Reviewed 2026-11-10 on `main` at `369ec39`, on a phone (390x844) and a desktop for the ace. Mockups on the "Puttlandia UX Mockups" canvas ("Milestone" boards).

| # | Sev | Moment | What happened | Done |
| --- | --- | --- | --- | --- |
| M1 | 2 | A championship opens | "Answer the summons" drove to the championship, but the map's pennant moment also opened fast travel on the province, whose card offers only its first hole | Fixed: when the map is opened by "Answer the summons" (`drive` is that championship), the pennant still rises but fast travel stays shut, so the drive and the championship's own card follow (`src/routes/world.jsx`) |
| M2 | 2 | Arriving at any green | A drive ends within 2.6 of the green's stop (10.6 from its middle) and the car rolls on, so it could stop just over the 13 the map counted as "beside", with no card. Seen at a championship after "Answer the summons" | Fixed: `NEAR_GREEN` 15 (owner's OK, 2026-11-10) |
| M3 | 2 | A province opens | One line, "Province surveyed: The Cinder Parish.", among the stamps, the sign-in line and the feedback question; nothing on the map or the menu points to it | Built (owner's OK): a card of its own on the result, "A new province · {n} stars" and "{name} is open", with "See it on the map" opening fast travel on it (`/world?look=<province>`) |
| M4 | 3 | A first ace on the entry hole | The celebration and the Ministry of Luck stamp play; the papers then say "Sunk in 1 stroke", as for any score | Built (owner's OK): "In with one stroke. The clerk has written it down twice, to be sure." |
| M5 | 3 | The first stamp | Shown on the result as it should be; the result can run long (stamps, sign-in, feedback) | Built (owner's OK, 2026-11-12): the way on was already stuck to the sheet's bottom edge; now two or more new stamps share one card, and a round asks one thing: the sign-in line waits a hole when the how-hard question is asked (`ResultSheet.jsx`, `src/routes/play.jsx`) |

## A session by keyboard and screen reader

Played 2026-11-10 at 1280x800 with the keyboard only: the menu, the entry hole, the papers, the menu again, the map (drive and arrive), a business in Puttington, the passport. Every place was reachable; no focus ring was missing; nothing was announced off screen.

| # | Sev | What happened | Done |
| --- | --- | --- | --- |
| K1 | 2 | A hole did not take the keyboard until Tab was pressed, though the coach line says to aim with the arrow keys and putt with Enter | Fixed: the hole takes focus when it is ready and nothing else has it (`src/routes/play.jsx`) |
| K2 | 2 | After "Stamp it", focus sat on the sheet itself: Enter did nothing until Tab reached Continue | Fixed: Continue takes focus (`Papers.jsx`) |
| K3 | 3 | The map's card was a live region and focus now moves into it, so it could be read twice | Fixed: only the card's heading is announced, from a hidden line (`src/routes/world.jsx`) |
| K4 | 3 | Closing a business returns focus to the page, not to its sign | Fixed 2026-11-12: its sign takes focus (`src/routes/town.jsx`) |
| K5 | 3 | The papers' photos and names are each a Tab stop rather than one group moved through with the arrow keys | Fixed 2026-11-12: one Tab stop a group, the arrow keys move the choice (`src/design/radio.js`) |

Also: a challenge's "Beat {n}" chip waits until the first putt, while the challenge card says the same (it was shown twice).
