import { chapterMarks } from "@/lib/chapters/marks";
import { hasStory } from "@/lib/ledger";

// Survey papers (Ministry Permits, docs/rpg-design.md 11.3, docs/design/m3a-ground.md 4.4): the toll gates' second
// key. Worked out, never held: one set for each chapter of the Census finished, once the prologue is done. A set
// opens the next locked frontier gate (src/lib/world.js `worldState`, option `papers`), never one the stars would
// have opened anyway, so nothing is spent, lost or counted twice, and the count is the same on every device once the
// Ledgers join.
//
// Main's side reads the record, never the layer: so a gate papers opened stays open with the layer off, and with no
// papers every gate opens exactly as before.

// The prologue's mark: no papers before it.
export const PROLOGUE_MARK = "volume-one:prologue";
// The chapters whose finish marks issue a set. Every chapter's mark in the quest data is checked against this list
// (tests/rpg-papers.test.js). APPEND ONLY: a mark is never taken out, or a gate it opened would close. Volume One's four,
// then a dealt chapter's `chapter:<province>` for every pack (milestone 7: one list, `chapterMarks()`).
export const PAPER_MARKS = Object.freeze(chapterMarks());

// The sets of papers this player holds, from the Ministry record in the save (`save.ministry.ledger`).
export function papersOf(save) {
  const ledger = save?.ministry?.ledger;
  if (!ledger || !hasStory(ledger, PROLOGUE_MARK)) return 0;
  return PAPER_MARKS.filter((mark) => hasStory(ledger, mark)).length;
}

// The chapters papers came from, in the order they were filed (the passport's endorsement page): [{ mark }].
export function paperSets(save) {
  const ledger = save?.ministry?.ledger;
  if (!ledger || !hasStory(ledger, PROLOGUE_MARK)) return [];
  return PAPER_MARKS.filter((mark) => hasStory(ledger, mark)).map((mark) => ({ mark }));
}
