import { questById } from "@/rpg/quests/index";
import { align, isOpen } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { FOUNDING } from "@/rpg/census";

// Whether a chapter is waiting on a province's custom (milestone 3, step 3.8; m3b 1.1): an open quest whose current
// step is `custom: "<province>"`. Then the custom plays the chapter's run (Fondant Hills: the Open Bake with the feud's
// two bakes), and its finish reports what the chapter keeps.
export function chapterAwaits(quests, province) {
  for (const [id, entry] of Object.entries(quests || {})) {
    if (!isOpen(entry)) continue;
    const quest = questById(id, quests);
    if (quest?.steps?.[entry.s]?.custom === province) return true;
  }
  return false;
}

// Whether a province's custom is open to play (milestone 4; owner, 2026-11-17): from the moment its chapter reaches the
// custom step, and for good after that, whether or not the chapter is finished. Before then the custom's place points
// the player back to the chapter's greeter (CUSTOM_GREETER). A province whose custom no written chapter reaches stays
// open, as it was before Volume One's chapters existed.
export function customOpen(quests, province) {
  let reached = false;
  let written = false;
  for (const quest of QUESTS) {
    const at = quest.steps.findIndex((step) => step.custom === province);
    if (at < 0) continue;
    written = true;
    const entry = align(quests?.[quest.id], quest);
    if (entry && (entry.done || entry.s >= at)) reached = true;
  }
  return reached || !written;
}

// Whether a province's chapter is under way (its quest past the first step, the hello), though not yet at the custom:
// then its place says the day has further to go, not whom to ask (milestone 4's review, M4-04).
export function chapterBegun(quests, province) {
  for (const quest of QUESTS) {
    if (!quest.steps.some((step) => step.custom === province)) continue;
    const entry = align(quests?.[quest.id], quest);
    if (entry && (entry.done || entry.s > 0)) return true;
  }
  return false;
}

// Who to ask first, for each founding custom: the chapter's greeter (the Census Book's founding pages).
export const CUSTOM_GREETER = Object.freeze(Object.fromEntries(FOUNDING.map((page) => [page.place, page.greeter])));
