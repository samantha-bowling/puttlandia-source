// A volume's checks as plain sentences, for the owner's desk (docs/design/m7-compendium.md 5.6): the same list the
// tests hold, so the desk's Volume tab can show what is left before a volume can open. Read through the layer-filled
// slot `surveyor.story` (src/lib/desk-slots.js), which the desk draws only after its admin check. PURE.

import { PUTTINGTON_SPOTS } from "@/lib/story-places";
import { TRANSLATIONS } from "@/lib/strings";
import { catalogueItem } from "@/economy/catalogue";
import { QUEST_REWARDS } from "@/economy/sources";
import { QUESTS } from "@/rpg/quests/data";
import { volumeProblems } from "@/rpg/compendium/form";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { STORY_STAMPS } from "@/rpg/moments";

export const LANDMARKS = Object.freeze(PUTTINGTON_SPOTS.filter((s) => s.attraction).map((s) => s.attraction));

export function compendiumContext(volumes = VOLUMES, quests = QUESTS) {
  return {
    volumes,
    quests: Object.fromEntries(quests.map((q) => [q.id, q])),
    hasKey: (key) => Object.hasOwn(TRANSLATIONS.en, key),
    // A volume's stamps are the layer's own (src/rpg/moments.js), never Catalogue rows.
    rewardKnown: (id) => Boolean(catalogueItem(id)) || Object.hasOwn(QUEST_REWARDS, id) || Object.hasOwn(STORY_STAMPS, id),
    landmarks: LANDMARKS,
  };
}

// { id, inForm, problems: [{ check, text }], opens } for one of the desk's volumes (by id).
export function volumeReport(id, { volumes = VOLUMES, quests = QUESTS } = {}) {
  const volume = volumes.find((v) => v.id === id);
  if (!volume) return { id, inForm: false, problems: [], opens: null };
  return { id, inForm: true, problems: volumeProblems(volume, compendiumContext(volumes, quests)), opens: volume.opens?.on || null };
}
