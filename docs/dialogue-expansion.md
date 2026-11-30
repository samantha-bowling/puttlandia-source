# Dialogue expansion (2026-11-23)

The owner asked for more dialogue where players would hear repeats soonest, reaching everyone in every province, old and new. The audit behind it is (planning doc dialogue-audit-2026-11-23).

## What changed

| Who | Before | Now |
|---|---|---|
| Generated provinces' locals (16 provinces, 96 people) | 3 everyday lines from a pool of 17, no topical lines | 6 everyday lines and 2 topical lines each, from pools of 51 and 41 |
| Shared conversation lines (135 people without a set of their own) | 1 line per temperament for each greeting, answer and reaction | 2 or 3 to choose from: 56 shared lines gained 66 variants |
| Puttington's keepers | 3 or 4 everyday lines | 5 or 6 |
| Puttington's walkers | no line on a whimsical day, few on rare weather | 8 new topical lines (the four whimsical days, snow, downpour, overcast, fog) |
| Founding households | 3 everyday lines, no topical lines | 2 topical lines each (weather and the whimsical days) |

## How it works

- **Later batches for generated locals**: `LINE_BATCHES` in `src/people/local-lines.js`.
  - A person's first three lines are still dealt as of their province's cast date, so a released cast never changes.
  - Each batch is dealt after those three, from its own seed. A batch added later never moves an earlier pick.
  - A batch reaches everyone from its `since` day.
  - The list is append-only: add a new batch at the end, never edit an old one.
  - A later batch never deals a tag the person already has a line for.
  - Without a day, a batch counts from today, so a future-dated batch stays hidden everywhere until its day.
  - Pinned by `tests/district-cast.test.js`.
- **Conversation variants**: `VARIANTS` in `src/dialogue/conversation-lines.js`.
  - A shared line and the keys that may stand in for it.
  - `variantOf` picks one per person per day, so a reopened chat reads the same.
  - Only the person's words vary, never the player's replies or asks, and never a hand-written set.
- **Town lines**: added to `src/people/cast.js` as ordinary quips and topical lines. The words are in `src/lib/strings-dialogue.js`.
  - Keepers' new quips go at the end of their lists.
  - `tests/people.test.js` holds that nobody loses a line or has one reordered, and still replays everyone with the lines the golden recorded, so the rotation stays pinned.

## Rules the new lines keep

- **Voice:** every line passes `src/dialogue/voice.js`. Generated and shared lines are always clean, and nobody gained a cheeky line in this pass. (Later, owner 2026-11-28: each dealt province gets one hand-written cheeky line, given to one of its locals on the day, `src/people/province-lines.js`; docs/district-touches.md.)
- **Truthfulness:** a topical line stays true whenever its tag holds.
  - Every district draws the day's weather, its rainbow, bubbles and leaves, so province lines speak of them as here and now.
  - Only the Lost Windmill is Puttington's, so province lines mention it as news from town.
  - Districts never go dark and their people stay out, so no province line says it is night or that people have gone in.
  - A province's look is fixed (desert, sky, frost and so on) while the season is not, so no new province line is about the season.
- **Shared lines name no place:** anyone may say them, anywhere.
- **Content:** townsfolk are grown-ups; nothing religious or culturally borrowed; no British words, though British spelling is fine.
- **No daily repeats:** a topical line is said first on every day its tag holds, so new topical lines use weather and the whimsical days, which change day to day, never a season, a time of day or "not played today".
