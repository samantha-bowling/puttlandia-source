import { feudIdOf } from "@/rpg/conversation/feuds";
import { feudMark } from "@/rpg/side-marks";

// Volume One's own rules that are not quest data (docs/design/m4-volume-one.md). PURE, and with few imports.

// The bake feud of Fondant Hills (3.4): the founding cast's one written rivalry (CAST.localTies), a feud since the
// founding. Its side is taken once, at the chapter's verdict: `sponge` or `gingerbread` signs that baker's side (the
// same `town.sided` fact the notice board files, so Regard reads it the one way: theirs warms, the other's cools);
// `halves` keeps out of it, remembered as keeping out is. The Judging's ranking never takes it (decision 6).
export const BAKE_FEUD = Object.freeze({ a: "local:fondant-hills:sponge-champion", b: "local:fondant-hills:gingerbread-builder", since: "2026-01-01" });
export const BAKE_FEUD_ID = feudIdOf(BAKE_FEUD);

const VERDICT = Object.freeze({ sponge: BAKE_FEUD.a, gingerbread: BAKE_FEUD.b });

// What a choice in Volume One does to a feud: { sided: { feud, person } }, { keptOut: { feud, people } } or null.
export function feudChoice(quest, step, choice) {
  if (quest !== "fondant" || step !== "verdict") return null;
  if (VERDICT[choice]) return { sided: { feud: BAKE_FEUD_ID, person: VERDICT[choice] } };
  // The memory keeping out leaves (src/rpg/sides.js keptOutQuest: `conv:<feud mark>`).
  if (choice === "halves") return { keptOut: { feud: BAKE_FEUD, quest: `conv:${feudMark(BAKE_FEUD_ID)}`, people: [BAKE_FEUD.a, BAKE_FEUD.b] } };
  return null;
}
