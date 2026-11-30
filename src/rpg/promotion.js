// Promotion letters (docs/design/m4-volume-one.md 9): every grade reached has a letter from the Office of Grades and
// Titles, worked out from the Grade track and never stored. PURE.
//
//   - The letter waiting is for the grade the player holds now, and covers every grade since the last one opened
//     (`grade:<n>` in the read list): one letter however many grades landed at once, never one per grade.
//   - A Commission when any grade it covers is a title grade (3, 5, 8, 10, 15, 20, 25, 30, then each new term from
//     40), for the highest title crossed; a Note of Promotion otherwise.
//   - What opens is read from the Unlocks table, row by row, so the letter never promises a rule the game does not
//     keep; a grade that opens nothing says so.
//   - The postal order pays each grade's bonus (promotionBonus) as its own claim, `promotion:<n>`, written when the
//     order is torn off or the letter filed: never twice, never skipped (a grade left unclaimed is paid with the next).
import { CARS } from "@/lib/garage";
import { trackOf } from "@/rpg/tracks";
import { UNLOCKS, promotionBonus } from "@/rpg/unlocks";
import { isPlaying } from "@/rpg/runtime";
import { CLAIM_SOURCES, PROMOTION_PAY } from "@/economy/sources";
import { MOST_ONE_CLAIM } from "@/economy/wallet";

export const LETTER_PREFIX = "grade:";
export const letterId = (grade) => `${LETTER_PREFIX}${grade}`;
export const claimKey = (grade) => `promotion:${grade}`;

// The grades with a title of their own, before the terms (src/rpg/titles.js holds the same steps).
export const TITLE_GRADES = Object.freeze([3, 5, 8, 10, 15, 20, 25, 30]);
export const isTitleGrade = (grade) => TITLE_GRADES.includes(grade) || (grade >= 40 && grade % 10 === 0);
// The Minister's term a grade begins (2 for Grade 40, 3 for Grade 50); 0 for none.
export const termOf = (grade) => (grade >= 40 && grade % 10 === 0 ? 1 + (grade - 30) / 10 : 0);

// How many Note postscripts there are (promoNotePs1 to 24), dealt by the grade: seven apart, so two grades in a row
// never share one, and everyone's Grade 7 note reads the same.
export const NOTE_PS = 24;
export const notePs = (grade) => `promoNotePs${(((grade * 7) % NOTE_PS) + NOTE_PS) % NOTE_PS || NOTE_PS}`;

// Everything the Unlocks table opens at a grade, in the table's order (the `or` rows count by their grade too).
export function opensAtGrade(grade) {
  return UNLOCKS.filter((row) => row.track === "grade" && row.step === grade).map((row) => row.id);
}

// The schedule's line for one id: { key, vars }. A permit names itself, a car its name at the Garage; anything else
// has a line of its own (`promoOpens_<id>`, ':' and '-' as '_').
export function openLine(id) {
  const [head, ...rest] = String(id).split(":");
  const tail = rest.join(":");
  if (head === "permit") return { key: "promoOpensPermit", vars: { permit: { key: `permName_${tail.replace(/-/g, "_")}` } } };
  const car = head === "car" ? CARS.find((entry) => entry.id === tail) : null;
  if (car) return { key: "promoOpensCar", vars: { car: { key: car.name } } };
  return { key: `promoOpens_${String(id).replace(/[:-]/g, "_")}`, vars: {} };
}

// The highest grade whose letter has been opened (1 when none has).
export function lastOpened(read) {
  let last = 1;
  for (const id of read || []) {
    if (typeof id !== "string" || !id.startsWith(LETTER_PREFIX)) continue;
    const n = Number(id.slice(LETTER_PREFIX.length));
    if (Number.isInteger(n) && n > last) last = n;
  }
  return last;
}

// The letter for a grade, covering every grade after `since` (the last opened): { id, grade, grades, kind, title,
// rows, bonuses, total, ps }. `claimed(key)`: whether a claim is already in the save; a grade at or below `since`
// left unclaimed is paid with this letter. Null when there is nothing new.
// A grade's bonus as the wallet pays it: listed in the promotion source, within its cap and one claim's.
export function paidBonus(n) {
  const listed = Number(PROMOTION_PAY[String(n)]) || 0;
  return Math.min(listed, promotionBonus(n), CLAIM_SOURCES.promotion.most, MOST_ONE_CLAIM);
}

export function letterFor(grade, since = 1, claimed = () => false) {
  const g = Math.floor(Number(grade) || 1);
  const from = Math.max(1, Math.floor(Number(since) || 1));
  if (g <= from) return null;
  const grades = [];
  for (let n = from + 1; n <= g; n++) grades.push(n);
  const titled = grades.filter(isTitleGrade);
  const title = titled.length ? titled[titled.length - 1] : null;
  // This grade's own rows first, then everything since the last letter, oldest first.
  const rows = [
    ...opensAtGrade(g).map((id) => ({ grade: g, id, ...openLine(id), own: true })),
    ...grades.slice(0, -1).flatMap((n) => opensAtGrade(n).map((id) => ({ grade: n, id, ...openLine(id), own: false }))),
  ];
  const owed = [];
  for (let n = 2; n <= g; n++) if (!claimed(claimKey(n))) owed.push(n);
  // Priced at what the wallet will pay, never more (milestone 4's review, M4-02): the source lists Grades 2 to 100 and
  // caps one claim, so past Grade 100 a promotion brings its title and its rows, and no postal order.
  const bonuses = owed.map((n) => ({ grade: n, key: claimKey(n), coins: paidBonus(n) })).filter((bonus) => bonus.coins > 0);
  return {
    id: letterId(g),
    grade: g,
    grades,
    kind: title ? "commission" : "note",
    title,
    term: title ? termOf(title) : 0,
    rows,
    bonuses,
    total: bonuses.reduce((sum, bonus) => sum + bonus.coins, 0),
    ps: title ? (termOf(title) ? "promoPsTerm" : `promoPs${title}`) : notePs(g),
  };
}

// The letter waiting for this player, or null: none without the Ministry, none before Grade 2, none once the
// letter for the grade they hold has been opened, and none before the prologue is done (owner, 2026-11-18): the
// fanfare waits for the player's whole attention, and the first letter then covers the grades climbed meanwhile.
export function promotionWaiting(state, { claimed = () => false } = {}) {
  if (!isPlaying(state) || !state?.ledger || !state.quests?.prologue?.done) return null;
  const grade = trackOf(state.ledger, "grade").step;
  return letterFor(grade, lastOpened(state.read), claimed);
}

// --- The fanfare after a Commission (the owner, 2026-11-17) ---
//
// The day after a Commission is filed and the day after that, the Gazette prints its Court Circular in the player's own
// copy, and townsfolk greet the player by the new title in their first line of the day. Worked out from the read list
// (the day each Commission was filed, by its title's grade: PROMOTED).
export const NEWS_DAYS = Object.freeze([1, 2]);

// When a Commission was filed: a dated entry in the read list beside the letter's own id (`promoted:<grade>@<day>`),
// so nothing new is stored in the save (the read list already keeps ids of this shape, on every copy of the game, and
// joins two copies by union). Exported for the letter, which writes it as it is filed.
export const PROMOTED = /^promoted:(\d{1,3})@(\d{4}-\d{2}-\d{2})$/;
export const promotedId = (grade, day) => `promoted:${grade}@${day}`;

// Each Commission's filing day, by its title's grade: the earliest day either copy filed it.
export function promotedDays(read) {
  const out = {};
  for (const id of read || []) {
    const m = typeof id === "string" ? PROMOTED.exec(id) : null;
    if (!m) continue;
    if (!out[m[1]] || m[2] < out[m[1]]) out[m[1]] = m[2];
  }
  return out;
}

// The newest Commission in the news on `today`: { grade, term, day } or null.
export function commissionNews(state, today, dayNumber) {
  if (!isPlaying(state)) return null;
  let best = null;
  for (const [key, day] of Object.entries(promotedDays(state.read))) {
    const grade = Number(key);
    if (!isTitleGrade(grade)) continue;
    let gap;
    try {
      gap = dayNumber(today) - dayNumber(day);
    } catch {
      continue;
    }
    if (!NEWS_DAYS.includes(gap)) continue;
    if (!best || grade > best.grade) best = { grade, term: termOf(grade), day };
  }
  return best;
}

// The title's short form, as townsfolk say it ("Registrar"): one key per title, the terms sharing the Minister's.
export const shortKey = (grade) => (termOf(grade) ? "promoShortTerm" : `promoShort${grade}`);
export const circularKey = (grade) => (termOf(grade) ? "promoCircularTerm" : `promoCircular${grade}`);
// How many greetings there are (promoGreet1 to 6), dealt by the person, so each greets the same way both days.
export const GREETINGS = 6;
