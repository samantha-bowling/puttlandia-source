import { useSyncExternalStore } from "react";
import { hashString } from "@/game/rng";

// The Gazette's notices: what an optional layer may put in the player's own copy of the paper (docs/rpg-design.md 4.5;
// owner, 2026-11-15). The paper is shared, so the rule is strict:
//   - A layer offers notices as data; the paper places and styles them (src/components/game/gazette/Notices.jsx).
//     A layer draws nothing on the paper itself.
//   - Only in the player's own copy, and only while the layer is on: a source exists while its layer is mounted, and
//     nothing is written to the Chronicle or the shared town. With no source, the paper is as it always was.
//   - Never the lead story: notices sit after the Town Pages, on today's edition only.
//   - The cap: one line a day (if several sources offer one, the day's seed picks it), and one ballot while a ballot
//     is open.
//
// A source is `give({ day })` returning a list of notices:
//   { id, kind: "line", text }                         a line of news, in the paper's words (strings.js); a source
//                                                       deals its own line from the day's seed, in its own namespace
//   { id, kind: "ballot", question, options: [{ id, text }], chosen, onChoose(optionId), note? }
//                                                       a ballot in its window (milestone 6), drawn as the paper's form
//   { id, kind: "circular", head, office, text, aside? }
//                                                       a Court Circular (milestone 4): an appointment printed in a ruled
//                                                       box with the crest, above In Brief; at most one a day
// Kept in memory only.

const sources = new Map();
const listeners = new Set();
let version = 0;

function changed() {
  version += 1;
  listeners.forEach((listener) => listener());
}

// Register a source. Returns the way to remove it.
export function setGazetteNotices(source, give) {
  sources.set(source, give);
  changed();
  return () => {
    if (sources.get(source) === give) {
      sources.delete(source);
      changed();
    }
  };
}

// A source's notices changed (a ballot chosen, a line now due): the open paper asks again.
export const refreshGazetteNotices = changed;

const isLine = (n) => n && n.kind === "line" && typeof n.id === "string" && typeof n.text === "string" && n.text.trim();
const isCircular = (n) => n && n.kind === "circular" && typeof n.id === "string" && typeof n.head === "string" && typeof n.text === "string" && n.text.trim();
const isBallot = (n) => n && n.kind === "ballot" && typeof n.id === "string" && typeof n.question === "string" && Array.isArray(n.options) && n.options.length >= 2 && typeof n.onChoose === "function";

// The notices for a day's paper, capped: { line, ballot, circular }, each a notice or null.
export function noticesFor(day) {
  const lines = [];
  const ballots = [];
  const circulars = [];
  for (const [source, give] of sources) {
    let offered = [];
    try {
      offered = give({ day }) || [];
    } catch (error) {
      if (typeof console !== "undefined") console.error(`The Gazette notices of "${source}" failed`, error);
    }
    for (const notice of offered) {
      if (isLine(notice)) lines.push({ ...notice, source });
      else if (isBallot(notice)) ballots.push({ ...notice, source });
      else if (isCircular(notice)) circulars.push({ ...notice, source });
    }
  }
  const pick = (list, salt) => (list.length ? [...list].sort((a, b) => hashString(`gazette|notices|${day}|${salt}|${a.source}|${a.id}`) - hashString(`gazette|notices|${day}|${salt}|${b.source}|${b.id}`))[0] : null);
  return { line: pick(lines, "line"), ballot: pick(ballots, "ballot"), circular: pick(circulars, "circular") };
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useGazetteNotices(day) {
  const seen = useSyncExternalStore(subscribe, () => version, () => 0);
  // `seen` changes whenever a source does; each render asks the sources afresh for the day.
  return seen >= 0 ? noticesFor(day) : { line: null, ballot: null, circular: null };
}

// For tests.
export function resetGazetteNotices() {
  sources.clear();
  changed();
}
