// The owner's desk: the Ballot box (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md 4.3).
// PURE: saves and marks in, numbers and outbox lines out. Nothing here reads the network, a store or the clock except
// the `now` passed in.
//
// Every save is treated as hostile (a player can write anything into their own): a vote counts only from a record this
// copy of the game reads, of a player who took up the Ministry, for an option the month's question offers, made inside
// the month's window; one per row (rows are already one per account, src/lib/desk.js `playerRows`). The tally is
// counts only, never who voted what, and hidden below MIN_VOTES. A vote is advisory: the owner decides.
//
// What the owner decides is a DeskMark of kind "ballot": the month's result (key the month, status "chosen", data
// { option, split }, option "carry-on" for no result) and next month's question (key the month, status "drafted",
// data { question, options: [{ id, words }] }). Neither reaches a player until the outbox's BALLOT lines are committed
// as code in src/lib/ballots.js and src/lib/strings.js; the desk ticks each off when the code holds it.

import { isCurrentMinistry } from "@/lib/ministry-record";
import { MAX_OPTIONS, MIN_OPTIONS, OPTION_ID, QUESTIONS, RESULTS, markFor, nextOptionId, optionKey, phaseAt, questionFor, questionKey, resultFor } from "@/lib/ballots";
import { monthKey, nextMonth } from "@/lib/clock";
import { findMark } from "@/lib/desk";
import { hasEmoji, lineProblems } from "@/dialogue/voice";

export const MIN_VOTES = 5;
export const CARRY_ON = "carry-on";
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// This month's votes, from signed-in players' saves: { voted, counts: { <option>: n } | null, split | null, shown }.
// Below MIN_VOTES in all, no count is given (`shown` false), only how many voted.
export function ballotTally(saves, month, questions = QUESTIONS) {
  const question = questionFor(month, questions);
  if (!question) return { voted: 0, counts: null, split: null, shown: false };
  const counts = Object.fromEntries(question.options.map((option) => [option, 0]));
  let voted = 0;
  for (const save of saves) {
    const record = save?.ministry;
    if (!isCurrentMinistry(record) || record.optIn !== "accepted") continue;
    const option = markFor(record.ballots, month, questions);
    if (!option || !Object.hasOwn(counts, option)) continue;
    counts[option] += 1;
    voted += 1;
  }
  const shown = voted >= MIN_VOTES;
  return { voted, counts: shown ? counts : null, split: shown ? splitOf(counts) : null, shown };
}

// Whole per cents adding to 100, by the largest remainder (ties to the option listed first).
export function splitOf(counts) {
  const entries = Object.entries(counts);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return null;
  const rows = entries.map(([option, n], index) => ({ option, index, exact: (n * 100) / total }));
  const out = Object.fromEntries(rows.map((row) => [row.option, Math.floor(row.exact)]));
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  for (const row of [...rows].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)) || a.index - b.index)) {
    if (left <= 0) break;
    out[row.option] += 1;
    left -= 1;
  }
  return out;
}

// Where the box stands for this month: "none" (no question), "soon", "open", "closed" (the owner may decide),
// "decided" (the owner chose, not yet in the code), "carried" (the owner let it carry on) or "landed" (the code holds
// the result).
export function ballotBox(now, marks, { questions = QUESTIONS, results = RESULTS } = {}) {
  const at = now instanceof Date ? now.getTime() : now;
  const month = monthKey(at);
  const { phase } = phaseAt(at, { questions, results });
  if (phase === "none" || phase === "soon" || phase === "open") return { month, state: phase, chosen: null };
  if (resultFor(month, results)) return { month, state: "landed", chosen: resultFor(month, results).option };
  const mark = findMark(marks, "ballot", month);
  const chosen = mark?.status === "chosen" ? cleanChoice(mark.data, month, questions) : null;
  if (!chosen) return { month, state: "closed", chosen: null };
  return { month, state: chosen.option === CARRY_ON ? "carried" : "decided", chosen: chosen.option };
}

// A stored choice, checked again: { option, split } or null.
function cleanChoice(data, month, questions) {
  if (data?.option === CARRY_ON) return { option: CARRY_ON, split: null };
  const question = questionFor(month, questions);
  if (!question || !question.options.includes(data?.option)) return null;
  const split = data.split && typeof data.split === "object" ? data.split : null;
  const keys = split ? Object.keys(split) : [];
  const good = split && keys.length === question.options.length && keys.every((key) => question.options.includes(key)) && Object.values(split).every((n) => Number.isInteger(n) && n >= 0 && n <= 100) && Object.values(split).reduce((a, b) => a + b, 0) === 100;
  return { option: data.option, split: good ? Object.fromEntries(question.options.map((option) => [option, split[option]])) : null };
}

// The words of a question or option as the owner typed them, on one line.
const oneLine = (value, max = 200) => [...String(value || "").replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("");

// A draft as typed, cleaned: { question, options: [{ id, words }] }. Ids come from the words, never typed.
export function cleanDraft(raw) {
  const question = oneLine(raw?.question);
  const words = (Array.isArray(raw?.options) ? raw.options : []).map((option) => oneLine(typeof option === "string" ? option : option?.words)).filter(Boolean).slice(0, MAX_OPTIONS);
  const ids = [];
  for (const text of words) ids.push(nextOptionId(text, ids));
  return { question, options: words.map((text, index) => ({ id: ids[index], words: text })) };
}

// What is wrong with a draft, as problem codes for the desk's strings ([] when it can go out): the Gazette's register,
// held to the voice rules as typed.
export function draftProblems(draft) {
  const out = [];
  if (!draft.question) out.push("question-missing");
  else if (lineProblems(draft.question).length || hasEmoji(draft.question)) out.push("question-voice");
  if (draft.options.length < MIN_OPTIONS) out.push("options-few");
  for (const option of draft.options) if (lineProblems(option.words).length || hasEmoji(option.words)) out.push(`option-voice:${option.id}`);
  if (new Set(draft.options.map((option) => option.words.toLowerCase())).size !== draft.options.length) out.push("options-same");
  return out;
}

const text = (value) => JSON.stringify(String(value));

// Every ballot decision the code should hold, each knowing whether it does (the outbox's BALLOT heading). Rebuilt from
// the desk's own marks and checked again, so nothing a save holds reaches the message.
export function ballotDecisions(marks, { questions = QUESTIONS, results = RESULTS } = {}) {
  const out = [];
  const rows = marks.filter((mark) => mark.kind === "ballot" && MONTH.test(mark.key)).sort((a, b) => (a.key < b.key ? -1 : 1));
  for (const mark of rows) {
    const month = mark.key;
    if (mark.status === "chosen") {
      const choice = cleanChoice(mark.data, month, questions);
      if (!choice || choice.option === CARRY_ON) continue;
      // Below five votes there is no split to print: the result goes out without one.
      const split = choice.split ? `, split: { ${Object.entries(choice.split).map(([option, n]) => `${text(option)}: ${n}`).join(", ")} }` : "";
      out.push({
        id: `ballot-result:${month}`,
        heading: "BALLOT",
        label: month,
        month,
        landed: Boolean(resultFor(month, results)),
        lines: [`- Ballot result for ${month}: add this line at the end of RESULTS in src/lib/ballots.js, unless this month is already there: { month: ${text(month)}, option: ${text(choice.option)}${split} }`],
      });
    } else if (mark.status === "drafted") {
      const draft = cleanDraft(mark.data);
      if (draftProblems(draft).length || draft.options.some((option) => !OPTION_ID.test(option.id))) continue;
      out.push({
        id: `ballot-question:${month}`,
        heading: "BALLOT",
        label: draft.question,
        month,
        landed: Boolean(questionFor(month, questions)),
        lines: [
          `- Ballot question for ${month}: add this line at the end of QUESTIONS in src/lib/ballots.js, unless this month is already there: { month: ${text(month)}, options: [${draft.options.map((option) => text(option.id)).join(", ")}] }`,
          `  And at the end of the ballot strings in src/lib/strings.js (after the last ballot key), these words exactly as quoted: ${questionKey(month)}: ${text(draft.question)}, ${draft.options.map((option) => `${optionKey(month, option.id)}: ${text(option.words)}`).join(", ")}`,
        ],
      });
    }
  }
  return out;
}

// The checklist's two ballot steps (DESK_STEPS 1 and 6), from the box and next month's draft.
//   decide: this month's result, from the day it closes; draft: next month's question, from the 16th
export function ballotFacts(now, marks, data = {}) {
  const box = ballotBox(now, marks, data);
  const next = nextMonth(box.month);
  const draft = findMark(marks, "ballot", next);
  const drafted = draft?.status === "drafted" && !draftProblems(cleanDraft(draft.data)).length;
  return { box: box.state, next, drafted, queued: Boolean(questionFor(next, data.questions || QUESTIONS)) };
}
