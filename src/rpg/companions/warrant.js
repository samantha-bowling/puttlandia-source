// A Royal Warrant, drawn up in the player's name (docs/design/m6-companions-conversations-desk.md 1.3, milestone 6
// step 6.10): while a Royal kind is open and not yet in the household, a letter "By special messenger" from the Clerk
// says so, the Records Office has its pink dot, and the Clerk reads the warrant there (src/rpg/ui/Warrant.jsx). Worked
// out, never stored; it goes once the household holds every Royal kind open. Registered as a letter source by the
// mount (src/rpg/letters.js setLetterSource).
import { heldKind, mayAdopt, openKinds } from "@/rpg/companions/care";
import { progressOf } from "@/rpg/progress";

// Who writes, and who reads it aloud: the Clerk at the Records Office.
export const WARRANT_FROM = "keeper:records";

// The Royal kinds a warrant is waiting for: open, and not yet in the household. Ids, in the pool's order.
export function warrantKinds(state, progress = progressOf(state)) {
  if (!mayAdopt(state)) return [];
  return openKinds(progress, "royal")
    .filter((kind) => !heldKind(state, kind.id))
    .map((kind) => kind.id);
}

// The letter while a warrant waits: [{ id: "warrant|<kinds>", day, from: the Clerk, key }], or none. Its id follows the
// kinds waiting, so a warrant for a kind newly open is a new letter.
export function warrantLetters(state, today, progress = progressOf(state)) {
  const kinds = warrantKinds(state, progress);
  if (!kinds.length) return [];
  return [{ id: `warrant|${kinds.join("+")}`, day: today, from: WARRANT_FROM, key: "compWarrantLetter" }];
}

// A Royal companion's arrival at home, once: the garden greets it before any other until the player has seen it.
export const arrivalMark = (id) => `arrived:${id}`;
