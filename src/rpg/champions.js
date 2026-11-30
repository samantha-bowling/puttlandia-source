// Champions as epilogues (docs/design/m7-compendium.md 6, milestone 7 step 11): each province's champion is met after
// its chapter in a short epilogue that ends for everyone. Matching their card on the championship (par or better,
// owner 2026-11-14) is golf, optional, never a step. PURE.
//
// A champion beaten is a province with both its epilogue done (quest `champion-<province>`) and a finish on its
// championship (`championFinishes`, src/lib/world-progress.js), in either order. The layer files it once, as a
// `champion.beaten` fact, so it reads from the Ledger like every other Track: Grade's 150 merit, and progressOf's
// `champions` (Royal companions, `companions:royal`). Counted by province, never by how often, so it counts once
// however many devices file it or however many times the championship is played (check J4). No story mark is
// written: the Ledger's story list is capped (MAX_STORY) and kept for chapters and volumes.

import { subjectsOf } from "@/lib/ledger";
import { championBallId, championFinishes } from "@/lib/world-progress";

export const CHAMPION_MERIT = 150; // TUNING (rpg-design 5.2)
const PROVINCE = /^[a-z0-9][a-z0-9-]{0,80}$/;

// The epilogue's quest id for a province.
export const epilogueIdOf = (province) => `champion-${province}`;
// The province an epilogue's quest id is for, or null.
export function provinceOfEpilogue(questId) {
  const m = /^champion-(.+)$/.exec(String(questId || ""));
  return m && PROVINCE.test(m[1]) ? m[1] : null;
}

// The provinces whose champion this player has beaten, sorted.
export function championsOf(ledger) {
  return subjectsOf(ledger, "champion.beaten")
    .map((s) => s.subject)
    .filter((p) => PROVINCE.test(String(p || "")))
    .sort();
}

// Grade's merit from champions: 150 each, once per province.
export function championMerit(ledger) {
  return championsOf(ledger).length * CHAMPION_MERIT;
}

// Whether a province's card has been matched: a silver, gold or holographic finish on its championship.
export function cardMatched(world, province) {
  return Boolean(championFinishes(world)[championBallId(province)]);
}

// The provinces whose champion is beaten now but not yet filed: the epilogue done (from the quests' progress) and the
// card matched (from world progress). The layer reports a `champion.beaten` fact for each; nothing else writes one.
export function championsDue({ quests = {}, world = null, ledger = null } = {}) {
  const filed = new Set(championsOf(ledger));
  return Object.entries(quests || {})
    .filter(([id, entry]) => entry?.done && provinceOfEpilogue(id))
    .map(([id]) => provinceOfEpilogue(id))
    .filter((province) => !filed.has(province) && cardMatched(world, province))
    .sort();
}
