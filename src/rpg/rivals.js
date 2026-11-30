// Rivals (docs/design/m6-companions-conversations-desk.md 3, milestone 6 step 6.8). PURE.
//
// A rival is a relationship kept by the club, with paperwork: who may be one, when they seek the player out, the day's
// challenge, the rival's side (a seeded score or time, the same for everyone, never the robot's line), and the steps,
// which come from matches played, never won: Rival at "You're on", Old Rival after 3, Grudging Respect after 7. Losing
// moves it on as well as winning; there is no fail state, and no coins.
//
// Nothing is stored but two facts: `rival.agreed { person }` and `rival.played { person, kind, result }`, one match a
// day per rival (a day in the Ledger, so two devices count it once), and a "Not today", kept as a story mark
// (`rival:no|<day>|<person>`, forever: the Ledger keeps only a person's last few memories, and chatting would push a
// no out; review A2, 2026-11-17). Older copies kept it as a memory of the person (`rival:no`), still read. No challenge ever touches a ball, a hole or the
// generator: the rival's side is worked out from the day and the person, beside the round.
import { createSeededRng } from "@/game/rng";
import { dayKeyOf, dayNumber, hasStory, memoriesOf, recentDays, subjectsOf, totals } from "@/lib/ledger";
import { isClean, temperamentOf } from "@/people/temperament";

// The steps, by matches played (TUNING).
export const RIVAL_STEPS = Object.freeze([
  { id: "rival", played: 0 },
  { id: "old", played: 3 },
  { id: "respect", played: 7 },
]);
// One or two at a time; a third waits until one reaches Grudging Respect.
export const MAX_RIVALS = 2;
// When they seek the player out: after two days chatting with them, at Grade 4 or more.
export const CHATS_BEFORE = 2;
export const GRADE_BEFORE = 4;
// After a "Not today", they ask again a week later at the soonest; after a second, not at all until the player asks.
export const ASK_AGAIN_DAYS = 7;
export const DECLINED = "rival:no";
export const ASKED_BACK = "rival:ask";

// Whether a person may ever be a rival: prickly or mischief, never anyone clean, and with needles written in the cast
// (`needles`, src/people/cast.js, checked by src/dialogue/voice.js). A person without written needles is never dealt one
// (no needle is made up). `needles` is the registry entry's own list.
export function mayBeRival(personKey, needles) {
  if (typeof personKey !== "string" || !personKey || !Array.isArray(needles) || !needles.length) return false;
  try {
    if (isClean(personKey)) return false;
    return ["prickly", "mischief"].includes(temperamentOf(personKey));
  } catch {
    return false;
  }
}

// A rival's standing: { agreed, played (days a match was played), step: "rival" | "old" | "respect" } or null.
// Who has said "You're on" (subjectsOf gives each subject with its counts).
const agreedOf = (ledger) => subjectsOf(ledger, "rival.agreed").map((entry) => entry.subject);
// Matches are counted over the whole Ledger, folded months and lifetimes too, so a step once reached is never lost to
// a month away (review A1, 2026-11-17).
export function rivalOf(ledger, personKey) {
  if (!agreedOf(ledger).includes(personKey)) return null;
  const played = totals(ledger, "rival.played", personKey).days;
  const step = [...RIVAL_STEPS].reverse().find((s) => played >= s.played).id;
  return { agreed: true, played, step };
}

// Everyone who has agreed, and those still rivals (not yet at Grudging Respect).
export function rivalsOf(ledger) {
  return agreedOf(ledger).map((person) => ({ person, ...rivalOf(ledger, person) }));
}
export function activeRivals(ledger) {
  return rivalsOf(ledger).filter((r) => r.step !== "respect");
}

// Days the player has talked with them.
export function chatsWith(ledger, personKey) {
  return recentDays(ledger, "town.talked", personKey).length;
}

// Whether they seek the player out today: may be a rival, not one already, room for one more, chatted twice, Grade 4,
// and not turned down recently (a week after one no; never after two, until the player asks about it).
export function seeksOut(ledger, personKey, { needles, grade = 1, day }) {
  if (!mayBeRival(personKey, needles) || rivalOf(ledger, personKey)) return false;
  if (activeRivals(ledger).length >= MAX_RIVALS) return false;
  if (grade < GRADE_BEFORE || chatsWith(ledger, personKey) < CHATS_BEFORE) return false;
  const noes = noesOf(ledger, personKey);
  const askedBack = memoriesOf(ledger, personKey).some((m) => m.quest === ASKED_BACK && (!noes.count || dayNumber(m.day) >= noes.last));
  if (askedBack) return true;
  if (noes.count >= 2) return false;
  if (noes.count === 1) {
    try {
      return dayNumber(day) - noes.first >= ASK_AGAIN_DAYS;
    } catch {
      return false;
    }
  }
  return true;
}

// The "Not today"s said to someone: { count (days), first, last (day numbers) }, or count 0. Filed as the fact
// `rival.declined` (2026-11-19); older copies kept them as story marks (`declineMark`) or, before that, as memories,
// and both are still read.
export function noesOf(ledger, personKey) {
  const days = new Set(noDays(ledger, personKey));
  for (const row of recentDays(ledger, "rival.declined", personKey)) days.add(row.day);
  const filed = totals(ledger, "rival.declined", personKey);
  if (filed.count > 0) {
    days.add(dayNumber(filed.first));
    days.add(dayNumber(filed.last));
  }
  const list = [...days].sort((a, b) => a - b);
  const first = list.length ? list[0] : null;
  const last = list.length ? list[list.length - 1] : null;
  // One day is one no, however many devices said it there (their rows fold together a day later).
  return { count: first === last ? list.length : Math.max(list.length, filed.days || 0), first, last };
}

// A "Not today" as an older copy's story mark, and the days the player said it to someone (day numbers, oldest first,
// one a day): from those marks and from older copies' memories.
export const declineMark = (personKey, day) => `${DECLINED}|${dayNumber(day)}|${personKey}`;
export function noDays(ledger, personKey) {
  const days = new Set();
  for (const m of memoriesOf(ledger, personKey)) {
    if (m.quest !== DECLINED) continue;
    try {
      days.add(dayNumber(m.day));
    } catch {
      // A day it cannot read is not a no.
    }
  }
  for (const key of Array.isArray(ledger?.story) ? ledger.story : []) {
    if (typeof key !== "string" || !key.startsWith(`${DECLINED}|`)) continue;
    const rest = key.slice(DECLINED.length + 1);
    const bar = rest.indexOf("|");
    const d = Number(rest.slice(0, bar));
    if (bar > 0 && rest.slice(bar + 1) === personKey && Number.isInteger(d) && d >= 0 && hasStory(ledger, key)) days.add(d);
  }
  return [...days].sort((a, b) => a - b);
}

// Whether the player turned them down twice and can raise it again themselves ("About that challenge").
export function mayAskBack(ledger, personKey, { needles }) {
  if (!mayBeRival(personKey, needles) || rivalOf(ledger, personKey)) return false;
  return noesOf(ledger, personKey).count >= 2;
}

// Whether a match with them was played today (on any device).
export function playedToday(ledger, personKey, day) {
  try {
    const d = dayNumber(day);
    return recentDays(ledger, "rival.played", personKey).some((r) => r.day === d);
  } catch {
    return false;
  }
}

// The day's challenge: "duel" (today's daily hole) or "race" (the day's delivery round), dealt from the person and the
// day, the same for everyone. Two duels to one race.
export const CHALLENGE_KINDS = Object.freeze(["duel", "race"]);
export function challengeOf(personKey, day) {
  const rng = createSeededRng(`rival-kind|${personKey}|${day}`);
  return rng() < 2 / 3 ? "duel" : "race";
}

// The rival's card on today's daily hole: par minus one to par plus one, weighted to par, from the person and the day.
export function duelCard(personKey, day, par) {
  const rng = createSeededRng(`rival-duel|${personKey}|${day}`);
  const roll = rng();
  const p = Math.max(1, Math.round(Number(par) || 3));
  return roll < 0.25 ? Math.max(1, p - 1) : roll < 0.75 ? p : p + 1;
}

// The rival's time on the day's round, in seconds: a little under the round's good-time target.
export function raceTime(personKey, day, target) {
  const rng = createSeededRng(`rival-race|${personKey}|${day}`);
  return Math.max(1, Math.round((Number(target) || 0) * (0.86 + rng() * 0.11)));
}

// A match's result for the player: lower wins (strokes or seconds). { result: "won" | "halved" | "lost", by }.
export function resultOf(mine, theirs) {
  const a = Math.round(Number(mine));
  const b = Math.round(Number(theirs));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a === b) return { result: "halved", by: 0 };
  return a < b ? { result: "won", by: b - a } : { result: "lost", by: a - b };
}

// The match, from a finished daily round (rivals keep playing at Grudging Respect: it is a step, not an ending): the player's card (as dispensations wrote it) against the rival's.
//   facts: the `rival.played` facts to report, one per rival whose challenge today is the duel and not yet played.
export function duelsFrom(ledger, round, { day }) {
  if (!round || round.mode !== "daily" || !Number.isFinite(round.strokes)) return [];
  return rivalsOf(ledger)
    .filter((r) => challengeOf(r.person, day) === "duel" && !playedToday(ledger, r.person, day))
    .map((r) => {
      const theirs = duelCard(r.person, day, round.par);
      return { person: r.person, kind: "duel", theirs, mine: round.strokes, ...resultOf(round.strokes, theirs) };
    });
}

// The race, from a finished delivery round: its seconds against the rival's (a round driven for the player is never
// in good time, so it is never a win).
export function racesFrom(ledger, round, { day }) {
  if (!round || !(round.target > 0) || !Number.isFinite(round.secs)) return [];
  return rivalsOf(ledger)
    .filter((r) => challengeOf(r.person, day) === "race" && !playedToday(ledger, r.person, day))
    .map((r) => {
      const theirs = raceTime(r.person, day, round.target);
      const mine = round.helped ? Math.max(round.secs, theirs + 1) : round.secs;
      return { person: r.person, kind: "race", theirs, mine, ...resultOf(mine, theirs) };
    });
}

// A step reached by this match: "old" or "respect", or null.
export function stepReached(before, after) {
  if (!after || before === after) return null;
  return after === "rival" ? null : after;
}

// The needle for a rival's slip or card: one of their written needles (line keys), dealt from the person and the day.
export function needleOf(needles, personKey, day) {
  if (!Array.isArray(needles) || !needles.length) return null;
  const rng = createSeededRng(`rival-needle|${personKey}|${day}`);
  return needles[Math.floor(rng() * needles.length) % needles.length];
}

// A rival's grudging postcard: a week after the match that reached Grudging Respect, waiting a fortnight, worked out
// from the Ledger and never stored. [{ id, day, from }]
export const POSTCARD_AFTER = 7;
export const POSTCARD_WAITS = 14;
export function rivalPostcards(ledger, today) {
  let now;
  try {
    now = dayNumber(today);
  } catch {
    return [];
  }
  const out = [];
  for (const r of rivalsOf(ledger)) {
    if (r.step !== "respect") continue;
    const days = recentDays(ledger, "rival.played", r.person)
      .map((d) => d.day)
      .sort((a, b) => a - b);
    // The match that reached it, among the recent days: matches folded away came before them. Reached before the
    // recent days, the postcard's time has passed.
    const older = Math.max(0, r.played - days.length);
    const reached = days[RIVAL_STEPS.find((s) => s.id === "respect").played - 1 - older];
    if (reached == null) continue;
    const due = reached + POSTCARD_AFTER;
    if (now < due || now - due >= POSTCARD_WAITS) continue;
    out.push({ id: `rival-postcard|${r.person}`, day: dayKeyOf(due), from: r.person });
  }
  return out;
}
