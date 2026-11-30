// The player's cottage (docs/home.md): when it is theirs, and where the story's places for it are in Puttington.
// Pure, apart from reading the quests' definitions.
import { align } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { isPlaying } from "@/rpg/runtime";

const PROLOGUE = QUESTS.find((quest) => quest.id === "prologue");
// The step where the Clerk hands the key over; from the one after it, the cottage is the player's.
const HANDED_OVER = PROLOGUE.steps.findIndex((step) => step.id === "home");

// Whether the cottage is the player's: they play the layer, and the prologue has reached the step where they go and
// see it (or is done). Once theirs, it stays theirs; a player who stops playing keeps it for when they come back.
export function hasHome(state) {
  if (!isPlaying(state)) return false;
  const entry = align(state.quests?.prologue, PROLOGUE);
  if (!entry) return false;
  return Boolean(entry.done) || entry.s >= HANDED_OVER;
}

// Where a quest's place is in Puttington, for walking there: the story calls the plot behind the golf ball "the
// cottage"; the town knows it as "plot" (TOWN.plot).
export function townPlaceOf(building) {
  return building === "cottage" ? "plot" : building;
}
