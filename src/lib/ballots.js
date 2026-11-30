// The town's monthly ballot (milestone 6, rpg-design 19.7; docs/design/m6-companions-conversations-desk.md 4.3).
// Pure data and rules: no storage, no React. Main-side, so the record's cleaning (src/lib/ministry-record.js), the
// layer's slip (src/rpg/ui/Ballot.jsx) and the desk's tally (src/lib/desk-ballot.js) all read the same months.
//
// The ballot opens on the 8th of a month and closes on the 15th at 00:00 UTC; the owner decides around the 20th,
// guided by the votes, and the result lands here as code through the desk's outbox (its BALLOT heading). A vote is
// advisory and lives only in the voter's own save (`save.ministry.ballots`, `{ "<YYYY-MM>": { option, at } }`).
//
// Both lists grow by appending, one entry per month, oldest first; a month's entry is never edited once it is in.
//   QUESTIONS  { month: "YYYY-MM", options: [id, id, (id)] }. The words are strings.js keys: the question
//              `ballotQ_<YYYY>_<MM>`, each option `ballotO_<YYYY>_<MM>_<id>` (the Gazette's register:
//              townsfolk, no cheek, checked by the voice rules in tests/ballots.test.js).
//   RESULTS    { month, option, split: { <id>: whole per cent, ... } }: the option the Ministry backed, and how the
//              town's votes fell (rounded, adding to 100). No result for a month the owner let carry on.

import { cleanMonth, monthKey, monthStart } from "@/lib/clock";

export const QUESTIONS = Object.freeze([]);
export const RESULTS = Object.freeze([]);

export const OPENS_ON = 8;
export const CLOSES_ON = 15;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 3;
export const OPTION_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

const DAY_MS = 86400000;

// When a month's ballot opens and closes (milliseconds, UTC): open from the first, up to but not at the second.
export function windowOf(month) {
  const start = monthStart(month);
  return { opens: start + (OPENS_ON - 1) * DAY_MS, closes: start + (CLOSES_ON - 1) * DAY_MS };
}

// Whether a moment falls inside a month's ballot.
export function isOpenAt(month, at) {
  if (!cleanMonth(month) || !Number.isFinite(at)) return false;
  const { opens, closes } = windowOf(month);
  return at >= opens && at < closes;
}

// A month's question, or null.
export function questionFor(month, questions = QUESTIONS) {
  return questions.find((entry) => entry?.month === month) || null;
}

// A month's result, or null.
export function resultFor(month, results = RESULTS) {
  return results.find((entry) => entry?.month === month) || null;
}

// Whether an option is one the month's question offers.
export function knownOption(month, option, questions = QUESTIONS) {
  return Boolean(questionFor(month, questions)?.options.includes(option));
}

// Where this month's ballot stands at a moment: "none" (no question this month), "soon" (before the 8th), "open",
// "counting" (closed, no result yet) or "decided".
export function phaseAt(now = Date.now(), { questions = QUESTIONS, results = RESULTS } = {}) {
  const month = monthKey(now);
  if (!questionFor(month, questions)) return { month, phase: "none" };
  const { opens, closes } = windowOf(month);
  if (now < opens) return { month, phase: "soon" };
  if (now < closes) return { month, phase: "open" };
  return { month, phase: resultFor(month, results) ? "decided" : "counting" };
}

// The player's ballots with a mark for this month's option: the same object when the ballot is not open or the
// option is not the month's (nothing is written), else a new one. Changeable until it closes.
export function castVote(ballots, option, now = Date.now(), questions = QUESTIONS) {
  const month = monthKey(now);
  if (!isOpenAt(month, now) || !knownOption(month, option, questions)) return ballots;
  if (ballots?.[month]?.option === option) return ballots;
  return { ...(ballots || {}), [month]: { option, at: now } };
}

// The player's mark for a month, or null (a mark for an option the month does not offer, or made outside the window,
// reads as none).
export function markFor(ballots, month, questions = QUESTIONS) {
  const mark = ballots?.[month];
  if (!mark || !knownOption(month, mark.option, questions) || !isOpenAt(month, mark.at)) return null;
  return mark.option;
}

// The strings.js keys for a month's words.
export function questionKey(month) {
  return `ballotQ_${month.replace("-", "_")}`;
}
export function optionKey(month, option) {
  return `ballotO_${month.replace("-", "_")}_${option}`;
}

// What is wrong with the lists, for the data test: [] when every entry is well made.
export function ballotProblems(questions = QUESTIONS, results = RESULTS) {
  const out = [];
  let last = "";
  for (const entry of questions) {
    const month = cleanMonth(entry?.month);
    if (!month) {
      out.push(`question: bad month ${entry?.month}`);
      continue;
    }
    if (month <= last) out.push(`question ${month}: not after ${last}`);
    last = month;
    const options = Array.isArray(entry.options) ? entry.options : [];
    if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) out.push(`question ${month}: ${options.length} options`);
    if (new Set(options).size !== options.length) out.push(`question ${month}: an option twice`);
    for (const option of options) if (typeof option !== "string" || !OPTION_ID.test(option)) out.push(`question ${month}: bad option ${option}`);
  }
  last = "";
  for (const entry of results) {
    const month = cleanMonth(entry?.month);
    if (!month) {
      out.push(`result: bad month ${entry?.month}`);
      continue;
    }
    if (month <= last) out.push(`result ${month}: not after ${last}`);
    last = month;
    const question = questionFor(month, questions);
    if (!question) out.push(`result ${month}: no question`);
    else {
      if (!question.options.includes(entry.option)) out.push(`result ${month}: unknown option ${entry.option}`);
      const split = entry.split && typeof entry.split === "object" ? entry.split : {};
      const keys = Object.keys(split);
      if (keys.some((key) => !question.options.includes(key))) out.push(`result ${month}: split names an unknown option`);
      const values = Object.values(split);
      if (values.some((n) => !Number.isInteger(n) || n < 0 || n > 100)) out.push(`result ${month}: split not whole per cents`);
      if (values.length && values.reduce((a, b) => a + b, 0) !== 100) out.push(`result ${month}: split does not add to 100`);
    }
  }
  return out;
}

// An option's id from its words: the first few words, lower case, joined by hyphens; a number added when it is taken.
export function nextOptionId(words, taken = []) {
  const base = String(words || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .split(/[\s-]+/)
    .filter((word) => word && !["a", "an", "the", "for", "of", "to", "and", "more"].includes(word))
    .slice(0, 3)
    .join("-")
    .slice(0, 32)
    .replace(/-+$/, "");
  const start = OPTION_ID.test(base) ? base : "option";
  let id = start;
  for (let n = 2; taken.includes(id); n += 1) id = `${start}-${n}`;
  return id;
}
