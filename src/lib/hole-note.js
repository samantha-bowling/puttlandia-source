// A note about the hole just played (owner, 2026-11-17): a few tags and a short line, from the Feedback tab on the
// result. It travels as a letter of kind "hole", filed with the hole's layout, so it reaches the owner's desk beside
// that hole's "how hard" answers (desk/HoleFeedback.jsx) by the road every letter takes: a signed-in player's own save,
// or, during the beta, a guest's posted letter (src/lib/guest-letters.js). The same limits apply as to any letter.

export const HOLE_NOTE_TAGS = [
  ["fun", "noteTagFun"],
  ["confusing", "noteTagConfusing"],
  ["unfair", "noteTagUnfair"],
  ["broken", "noteTagBroken"],
];
export const MAX_NOTE_CHARS = 200;

// The letter's words: the tags as written in the game's words, then the note. "Fun · Confusing: the windmill…".
export function noteText(tags, note, translate) {
  const named = HOLE_NOTE_TAGS.filter(([id]) => tags.includes(id)).map(([, key]) => translate(key));
  const line = [...String(note || "").trim()].slice(0, MAX_NOTE_CHARS).join("");
  if (!named.length) return line;
  return line ? `${named.join(" · ")}: ${line}` : named.join(" · ");
}

// The letter itself, or null when there is nothing to say or no hole to file it with.
export function holeNoteLetter({ tags, note, layout }, translate) {
  const text = noteText(tags, note, translate);
  if (!text || !layout) return null;
  return { kind: "hole", text, layout };
}
