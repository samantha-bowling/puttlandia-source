# Map holes, back to back

Built 2026-11-10 (owner's request). Mockups on the "Puttlandia UX Mockups" canvas, the "Map holes" boards.

**Before:** after a map hole the result offered only "Back to the map" and "Play again". Back on the map the card was the hole just played (the car still beside it), so the next hole meant driving or Look, then waiting for it to load: five or six steps and two loads a hole, where the weekly's holes take one tap.

**Now:**

- **Next hole on the result.** After a map hole that is not a championship, the gold key is "Next hole" with "{province} · Hole {n}" under it, and starts that hole at once; "Play again" and "Back to the map" sit under it. The next hole is the next open one in the same province (`worldNextAfter` in `src/lib/front-door.js`, read from the progress saved after the round).
- **The last hole of a province:** the gold key is "Back to the map", with a line above the keys: "Every hole in {province} is played. Next on the map: {next}." A championship that has just opened keeps its own key (the summons), as before.
- **The next hole is made while this one is played** (`warmHoles`), so Next hole starts without a wait.
- **The car follows.** "Back to the map" from a map hole carries `?at=<that hole>`; the map sets the car down beside it, parks it there, and drops `at` from the address, so a player who went through several holes by Next hole finds the car at the last one.
