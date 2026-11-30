// Whether a dated volume's opening day has come, for what a player holds from its marks and claims (docs/design/
// m8-volume-two.md 14b). PURE. The quest engine already keeps a closed volume's chapters from starting
// (`requires.volume`); this keeps what is worked out from marks (keepsakes, stamps, the duckling) from being held before
// the volume's `opens.on`, by the reading device's clock, as the wallet counts the volume's coins (claimDueOn in
// src/economy/sources.js). A device whose clock ran forward, or a save that came from one, holds nothing early: it is
// all there once the day comes. A volume forced open on a development server (src/rpg/dev-volumes.js) counts as come.
//
//   volumeDated(id, day)        the volume's opening day has come (true for an undated volume, or one not in VOLUMES)
//   rewardDated(id, day)        a keepsake or stamp listed in a volume's `rewards` may be held
//   markDated(mark, day)        a chapter's or finale's mark (`volume-two:resumed`) may give what it gives

import { dayKey } from "@/lib/clock";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { QUESTS } from "@/rpg/quests/data";
import { forcedOpen } from "@/rpg/dev-volumes";

export function volumeDated(id, day = dayKey()) {
  const volume = VOLUMES.find((v) => v.id === id);
  if (!volume?.opens?.on) return true;
  return forcedOpen(id) || String(day) >= volume.opens.on;
}

let byReward = null;
const rewardVolumes = () => {
  if (byReward) return byReward;
  byReward = new Map();
  for (const volume of VOLUMES) {
    for (const id of [...(volume.rewards?.keepsakes || []), ...(volume.rewards?.stamps || [])]) byReward.set(id, volume.id);
  }
  return byReward;
};
export function rewardDated(id, day = dayKey()) {
  const volume = rewardVolumes().get(id);
  return !volume || volumeDated(volume, day);
}

let byMark = null;
const markVolumes = () => {
  if (byMark) return byMark;
  const defs = Object.fromEntries(QUESTS.map((quest) => [quest.id, quest]));
  byMark = new Map();
  for (const volume of VOLUMES) {
    for (const id of [...(volume.chapters || []).map((c) => c.quest), volume.finale?.quest]) {
      const mark = defs[id]?.finish?.mark;
      if (mark) byMark.set(mark, volume.id);
    }
  }
  return byMark;
};
export function markDated(mark, day = dayKey()) {
  const volume = markVolumes().get(mark);
  return !volume || volumeDated(volume, day);
}
