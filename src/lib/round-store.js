// A finished round, settled and kept on this device. The rules are `src/lib/round.js` (pure); this is the one place
// their answer meets the stores, so the play screen cannot get the order wrong.
//
// The round is settled on the save and the world as they are stored now, never as this tab last saw them. Another tab
// may have played on since, and a tab that slept (a phone's, in the background) has missed hearing of it. Settling on
// the tab's own copy and storing the answer put that copy back, and lost the other tab's rounds and stars.
import { refreshSave, updateSave } from "@/lib/player-store";
import { settleRound } from "@/lib/round";
import { dayKey, playerView } from "@/lib/save";
import { totalStars } from "@/lib/world-progress";
import { saveWorldProgress, takeInStoredWorld } from "@/lib/world-store";

// `round` is what `settleRound` takes, without the save and the world. Returns what `settleRound` returns, and
// `before`: the save as it stood before this round (for "was this their first hole?"), and `from`: the streak and the
// map's star total before this round, which the result sheet counts up from (src/lib/tally.js).
export function keepRound(round) {
  const before = refreshSave();
  const worldProgress = takeInStoredWorld(before);
  let settled = null;
  const settle = (save) => (settled = settleRound({ ...round, save, worldProgress }));
  // Inside the store's own change, so the save the round is built on is the one its answer replaces.
  updateSave((save) => settle(save).save);
  // The store made no change of its own (this build is older than the save it found, and must not write it): the round
  // is still shown, from the save as it stands, and nothing of it is kept, the world's stars included.
  const from = { streak: playerView(before, dayKey(round.now ?? Date.now())).current_streak, stars: totalStars(worldProgress) };
  if (!settled) return { ...settle(before), before, from };
  // A world hole's stars are kept on this device first, so they count for a guest and when offline.
  if (settled.worldProgress !== worldProgress) saveWorldProgress(settled.worldProgress);
  return { ...settled, before, from };
}
