// A tentpole's live day (docs/design/m8-volume-two.md 5.1, milestone 8): the one day a year a volume's big moment is
// held for everyone it is open for, and the "I was there" mark of a player who came. PURE: no storage, no React.
//
// A live rule is a name, kept in a volume's `tentpole.live.rule` (src/rpg/compendium/form.js, check A10) and in a
// quest's `requires.live` (src/rpg/quests/engine.js). Rules are stored by name: append only, never renamed.
//
//   summer:second-saturday   the second Saturday of the first summer month (SEASON_MONTHS in src/lib/clock.js):
//                            12 June 2027, 10 June 2028, 9 June 2029, 8 June 2030
//
// Being there is never progress: the mark opens no step, pays no coins, and missing it costs nothing. A quest may not
// wait for it (src/rpg/quests/validate.js).

// The rules themselves live in src/lib/live-days.js (shared, so the wallet can date the yearly race's claims without
// importing the layer); they are handed on here unchanged.
import { isLiveDay } from "@/lib/live-days";

export { LIVE_RULES, isLiveDay, isLiveRule, liveDay } from "@/lib/live-days";

// --- Being there ---

const VOLUME_ID = /^[a-z][a-z0-9-]{0,40}$/;
const THERE = /^there:([a-z][a-z0-9-]{0,40}):(\d{4})$/;

// The Ledger's story mark for a player who was there on a volume's live day: `there:<volume>:<year>`.
export function thereMark(volume, year) {
  return VOLUME_ID.test(String(volume)) && Number.isInteger(year) && year >= 1970 && year <= 9999 ? `there:${volume}:${year}` : null;
}

// Whether a story mark is a "there" mark ({ volume, year }), or null.
export function parseThere(mark) {
  const match = THERE.exec(String(mark || ""));
  return match ? { volume: match[1], year: Number(match[2]) } : null;
}
export const isThereMark = (mark) => parseThere(mark) !== null;

// The mark to file for a player on `day`, once a year: the volume's mark for that year when `day` is the rule's live
// day and `marks` (the story marks already kept, or a function `has(mark)`) does not hold it yet; otherwise null.
// The layer files it when the player comes into Puttington, a district or the map that day (milestone 8, PR 6).
export function thereToday(volume, rule, day, marks = []) {
  if (!isLiveDay(rule, day)) return null;
  const mark = thereMark(volume, Number(day.slice(0, 4)));
  if (!mark) return null;
  const has = typeof marks === "function" ? marks : (m) => Array.isArray(marks) && marks.includes(m);
  return has(mark) ? null : mark;
}

// The years a player was there for a volume, oldest first, from their story marks.
export function yearsThere(volume, marks = []) {
  return (Array.isArray(marks) ? marks : [])
    .map(parseThere)
    .filter((there) => there && there.volume === volume)
    .map((there) => there.year)
    .sort((a, b) => a - b);
}
