// A gentle routine (Ministry Permits milestone 6, step 6.16; rpg-design 12.2; docs/design/m6-companions-conversations-
// desk.md 1.10). Each companion has a favourite time of day, seeded from its own id. Caring for it in that time on days
// in a row settles it: from the second such day its day of care counts one more, and two more from the fourth
// (TUNING). A missed day loses nothing; the rhythm starts again. PURE.
//
// Discovered, never listed: nothing on screen names the hour. The garden shows it waiting by the gate at its time,
// and settled from the third day; its page gains one line.
//
// How it is counted: a care in its favourite time carries `when` and `rhythm` (how many days in a row, 1 to 4) on
// `companion.cared`, and src/rpg/runtime.js files one row per level reached ("<id>:rhythm:1" to "<id>:rhythm:<n>").
// Bond weighs levels 2 and 4 (src/rpg/tracks.js). The Ledger keeps one key a day per row, so two devices count a day
// once, and the next level is read from yesterday's rows, so nothing about the routine is stored anywhere else.
import { timeOfDay } from "@/dialogue/engine";
import { dayIndex, dayKeyOf, localHour } from "@/lib/clock";
import { hashString } from "@/game/rng";
import { totals } from "@/rpg/ledger";

export const ROUTINE_TIMES = Object.freeze(["morning", "afternoon", "evening", "night"]);
export const RHYTHM_MAX = 4;
export const SETTLED_AT = 3; // the day in a row it shows settled, and its page gains its line

// Its favourite time of day, from its id.
export const favouriteTime = (id) => ROUTINE_TIMES[hashString(`routine|${id}`) % ROUTINE_TIMES.length];

// The time of day now, on the device's own clock.
export const timeNow = (now = new Date()) => timeOfDay(localHour(now));

// The highest level filed for a companion on a day (0 for none).
function levelOn(ledger, id, day) {
  let level = 0;
  for (let n = 1; n <= RHYTHM_MAX; n++) if (totals(ledger, "companion.cared", `${id}:rhythm:${n}`).last === day) level = n;
  return level;
}

// How many days in a row a care in its time today makes: today's level if one is filed, else one more than
// yesterday's, up to RHYTHM_MAX.
export function rhythmLevel(ledger, id, today) {
  const filed = levelOn(ledger, id, today);
  if (filed) return filed;
  return Math.min(RHYTHM_MAX, levelOn(ledger, id, dayKeyOf(dayIndex(today) - 1)) + 1);
}

// Where the routine stands for the garden and the page: { favourite, inTime, level (today's, 0 if not yet),
// settled }. `level` and `settled` read today's rows: they hold only once it has been cared for in its time today.
export function routineOf(ledger, id, today, now = new Date()) {
  const favourite = favouriteTime(id);
  const level = levelOn(ledger, id, today);
  return { favourite, inTime: timeNow(now) === favourite, level, settled: level >= SETTLED_AT };
}

// Whether it has ever been settled: the page's one line stays once earned.
export const everSettled = (ledger, id) => totals(ledger, "companion.cared", `${id}:rhythm:${SETTLED_AT}`).count > 0;

// What a care adds to its fact: `when`, and `rhythm` when it is in its favourite time.
export function routineData(ledger, id, today, now = new Date()) {
  const when = timeNow(now);
  return when === favouriteTime(id) ? { when, rhythm: rhythmLevel(ledger, id, today) } : { when };
}
