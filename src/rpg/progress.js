import { championsOf } from "@/rpg/champions";
import { companionKeys, friendships, trackOf } from "@/rpg/tracks";
import { STANDING_STEPS, standings } from "@/rpg/standing";
import { volumesDone } from "@/rpg/compendium/engine";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { QUESTS } from "@/rpg/quests/data";

// Where the player stands on every Track at once, in the shape the Unlocks table reads (src/rpg/unlocks.js isOpen).
// Worked out from the record each time. `provinces` is worldState's provinces ({ id, provinceStars }), for Standing;
// without it, no province has standing yet (`provincesOf` in src/rpg/provinces/ gives it from worldState).
//   freedoms   how many provinces count the player at Freedom, Standing's top step (step 3.6)
//   volumes    volumes finished: each volume's finale's own mark in the Ledger (milestone 7's `volumesDone` over
//              VOLUMES, docs/design/reconciliation.md C14)
//   champions  champions beaten: provinces with the epilogue done and the card matched (src/rpg/champions.js)
const FREEDOM = STANDING_STEPS.indexOf("freedom");
// The finale marks VOLUMES finish by (Volume One's: "volume-one:filed"), kept for readers that list them.
const DEFS = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const VOLUME_MARKS = Object.freeze(VOLUMES.map((v) => DEFS[v.finale.quest]?.finish?.mark).filter(Boolean));

export function progressOf(state, { provinces = [] } = {}) {
  const ledger = state?.ledger;
  if (!ledger) return { grade: 1, standing: {}, friendship: {}, bond: {}, knack: {}, freedoms: 0, volumes: 0, champions: 0 };
  const people = friendships(ledger);
  const standing = Object.fromEntries(Object.entries(standings(ledger, provinces)).map(([id, s]) => [id, s.step]));
  return {
    grade: trackOf(ledger, "grade").step,
    standing,
    friendship: Object.fromEntries(people.map((entry) => [entry.key, entry.step])),
    bond: Object.fromEntries(companionKeys(ledger).map((key) => [key, trackOf(ledger, "bond", key).step])),
    // The knacks' steps by name (the cars' second keys read Driving's, step 3.5).
    knack: { driving: trackOf(ledger, "driving").step },
    freedoms: Object.values(standing).filter((step) => step >= FREEDOM).length,
    volumes: volumesDone(ledger, { volumes: VOLUMES, defs: DEFS }),
    champions: championsOf(ledger).length,
  };
}
