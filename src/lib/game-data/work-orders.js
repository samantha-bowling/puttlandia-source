// Every work order that has landed in the game (planning doc feedback-loop, sections 5 and 6), one line each, oldest first.
// APPEND ONLY: add a line at the end and never edit, reorder or remove one. The owner's desk reads this list to know
// which changes are live, so a line that changes would tell the desk something false. No emoji in this file.
//
// Each line is written by the desk and copied here exactly as a work order gives it:
//   id       "WO-YYYY-MM-NN", the order's own id
//   day      "YYYY-MM-DD", the day the order was written
//   class    "words", "numbers" or "screen" (AGENTS.md, "Work orders")
//   themes   the desk's theme ids the order answers ("t-" and eight letters or digits)
//   letters  the letters it answers, each as eight hex digits worked out from its id (letterRef in src/lib/feedback.js),
//            never the id itself: a player chooses their own ids
//   gazette  the string key of the line players read when it lands, or null
//
// A change the owner makes by hand in Base44's editor is written down here too, as an order of its own, so the next
// paid month's reconciling does not miss it (planning doc feedback-loop, section 9).
export const WORK_ORDERS = [];
