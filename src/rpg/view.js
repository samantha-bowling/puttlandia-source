import { align, isOpen } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { isPlaying } from "@/rpg/runtime";

// The player's own view of the world, as Ministry Permits changes it (step 2.9, the owner's read-through of
// 2026-11-10), through src/lib/world-view.js and src/dialogue/layer-tags.js:
//   floatMissing(state)   Pink-Beak Atoll's flamingo float has drifted off: from the chapter's start until it is
//                         brought home at the Tribunal (the step "bring"), it is not on the lagoon
//   volumeOneOpen(state)  the prologue is done, so the four residents' hints of the first enumerator are said

const ATOLL = QUESTS.find((quest) => quest.id === "atoll");
const BRING = ATOLL ? ATOLL.steps.findIndex((step) => step.id === "bring") : -1;

export function floatMissing(state) {
  if (!isPlaying(state) || BRING < 0) return false;
  const entry = align(state.quests?.atoll, ATOLL);
  return Boolean(entry && isOpen(entry) && entry.s <= BRING);
}

export function volumeOneOpen(state) {
  return isPlaying(state) && Boolean(state.quests?.prologue?.done);
}

// The Atoll without its float, while it is missing.
export function viewFor(state) {
  const missing = floatMissing(state);
  return (district) => {
    if (!missing || district?.id !== "pink-beak-atoll" || !Array.isArray(district.follies)) return district;
    return { ...district, follies: district.follies.filter((folly) => folly.kind !== "flamingo-float") };
  };
}
