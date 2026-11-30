// The memories taking sides leaves with a person (milestone 3 step 3.7). PURE, and with no imports, so the runtime,
// the conversation and the notice board can all read them without a cycle.
//
//   side:<mark>    the player signed this person's petition in that feud
//   ended:<mark>   this person has said their line for that feud's ending
//   conv:<mark>    the player kept out of that feud with this person (the conversation's memory, src/dialogue)
//
// A memory's quest is at most 80 characters (the Ledger's), and a district feud's id runs past that: cut to fit, two
// feuds of the same pair would share one memory (adversarial review). So a feud is remembered by a short mark of its
// whole id instead: its first day and a hash of the id, "f:2026-12-01:1a2b3c4d".

const FEUD_ID = /^(feud|spat):[\w:.|-]{3,160}$/;
const SAID = /^side-end:((?:feud|spat):[\w:.|-]{3,160})#[\w:.-]{1,120}$/;

// FNV-1a, 32 bits, as eight hex digits.
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// A feud's mark, or null for anything that is not a feud's id.
export function feudMark(feudId) {
  if (typeof feudId !== "string" || !FEUD_ID.test(feudId)) return null;
  const since = feudId.slice(feudId.lastIndexOf("|") + 1);
  return `f:${/^\d{4}-\d{2}-\d{2}$/.test(since) ? since : "-"}:${fnv(feudId)}`;
}

export const sideQuestOf = (feudId) => {
  const mark = feudMark(feudId);
  return mark ? `side:${mark}` : null;
};
export const endedQuestOf = (offerId) => {
  const match = typeof offerId === "string" ? SAID.exec(offerId) : null;
  const mark = match ? feudMark(match[1]) : null;
  return mark ? `ended:${mark}` : null;
};
export const endingOfferId = (feudId, person) => `side-end:${feudId}#${person}`;
