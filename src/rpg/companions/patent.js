// Letters Patent, for a fantasy companion (docs/design/m6-companions-conversations-desk.md 1.3, milestone 6 step
// 6.10): while a fantasy kind is open (a volume finished, Freedom of a Province, or from milestone 7 a champion
// beaten) and not yet in the household, a rolled scroll waits at the Post Office (src/rpg/ui/Patent.jsx), with the
// Post Office's pink dot. Unrolled and named there, the creature is found asleep in a teacup on the shelf by the
// cottage door. Worked out, never stored.
import { heldKind, mayAdopt, openKinds } from "@/rpg/companions/care";
import { progressOf } from "@/rpg/progress";

// The fantasy kinds whose patents wait: open, and not yet in the household. Ids, in the pool's order.
export function patentKinds(state, progress = progressOf(state)) {
  if (!mayAdopt(state)) return [];
  return openKinds(progress, "fantasy")
    .filter((kind) => !heldKind(state, kind.id))
    .map((kind) => kind.id);
}
