# Review: when things go wrong, and day two

Reviewed 2026-11-10 on `main` at `e3039b0`, on a phone (390x844), the offline checks on a production build. Mockups on the "Puttlandia UX Mockups" canvas ("No 3D", "No signal", "Day two"). F1, F2 and D1 built on `failure-and-day-two`.

## When things go wrong

**Working well:** the menu works with no 3D (the island simply does not draw); a round finished with no signal is counted and kept on the device, and the result says so; with no signal, places whose code is already on the device still open; models that fail to load are covered by stand-ins with a line saying so.

| # | Sev | What happened | Built |
| --- | --- | --- | --- |
| F1 | 1 | When 3D could not start, the hole, the map and Puttington showed one line and "Try again", which failed the same way, with no way back (the top bar is not drawn; a home-screen game has no browser Back) | `EngineError` (`src/design/scene.jsx`): "3D would not start" and, when the browser cannot draw 3D at all, what usually fixes it (hardware acceleration, Chrome or Safari); otherwise a plain line to check the connection; Try again, and Back to menu. With no signal it says "No signal" instead |
| F2 | 2 | With no signal, going somewhere whose code was not yet on the device (the map) made the router reload the page, and the browser's offline page replaced the game | The menu fetches the code for the other places once it settles (`WARM_PLACES` in `src/routes/index.jsx`; `scheduleWarm(..., { light: true })` in `src/lib/warm.js`, which goes ahead on a modest phone and only data saver or 2G holds back). Where the 3D itself is still missing, the panel above says "No signal" with Back to menu. The catch-all error page says "No signal" when offline |
| F3 | 3 | Opening the game with no signal at all, or loading a page from scratch offline, shows the browser's offline page: there is no offline shell | Not built: a service worker, after launch. Also left: on data saver or 2G nothing is fetched ahead, so the map with no signal can still reload |

## Day two

**Working well:** the newcomer still gets the first-day menu; the player with stars gets today's hole first; Puttington cues the Starter's Booth; the Gazette has fresh news.

| # | Sev | What happened | Built |
| --- | --- | --- | --- |
| D1 | 2 | The streak, the main reason to come back on day two, was a "1 day" chip in the corner; nothing said what playing today keeps | On both the first-day and today's menus, while the streak is alive and no hole has been played today: "Play today and your streak is {n} days.", and "A stamp waits at {n} days." when the next streak stamp is not yet held (`StreakKeep` in `src/routes/index.jsx`) |
