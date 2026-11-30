# Review: arriving by a challenge link, and the Pro Shop

Reviewed 2026-11-10 on `main` at `a6830ee`. Mockups on the "Puttlandia UX Mockups" canvas (boards "Challenge link" and "Pro Shop"). The shop was opened in a local copy only to see it.

## Arriving by a challenge link (built 2026-11-10)

A brand-new guest opened `/play?mode=duel&seed=...&target=3&from=...` on a phone.

| # | Sev | What happened | Built |
| --- | --- | --- | --- |
| C1 | 2 | Nothing said who sent the hole or why until it was over: a fly-over and a "Beat 3" chip | Before the first putt, in the thumb zone: "A challenge from {name}", "Strokes to beat: {n}", the drag hint (`Hud.jsx`; a custom hole with a sender says "A hole from {name}") |
| C2 | 2 | A newcomer by link never got their papers: no photo or name chosen, only the Records Office's badge to find | If the hole was a guest's first ever (no day in their save before it) and they have no citizen, the result's gold key is "On to my papers", with a note above the keys; the papers say "You putted your way in on a challenge." and then lead back to the result, so the player can still reply (`play.jsx`, `ResultSheet.jsx`, `Papers.jsx`). Not for a signed-in player, whose passport may still be on its way from the account |
| C3 | 3 | The reply key said "Challenge" | "Reply" when the hole came from someone, and its copied line says so |

Also: the result sheet's and the stamped passport's sticky keys now sit in the sheet's bottom padding, so no text shows beneath them.

## The Pro Shop (opens 2026-11-23; the economy session's work, handed over)

| # | Sev | What happens | Proposed |
| --- | --- | --- | --- |
| E1 | 2 | A prize not yet affordable shows "890 more" where its price would be; the price is not on the counter, and the grand prize never shows 5,000 | The price always on the tag; "890 to go" under it; solid tag for affordable, dashed for not yet |
| E2 | 2 | Opening a prize not yet affordable shows "2,700 → 0, Yours now, Left after", as if buying it leaves 0; its price is not on the screen | Price, You have, To go; no arrow |
| E3 | 3 | The town's "Go to the prize counter" fills the gold key edge to edge at 390 | "Prize counter" |
