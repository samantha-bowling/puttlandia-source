// Which quick-play hole is next for this player (src/lib/holes.js, `quickSeed`). Kept on the device: a quick hole
// is a pastime, not progress, so it is not part of the save and is not synced.
const KEY = "puttlandia_quick_v1";

export function nextQuickNumber() {
  try {
    const n = Math.floor(Number(window.localStorage.getItem(KEY)));
    return n >= 1 ? n : 1;
  } catch {
    return 1;
  }
}

// After a quick hole is finished, the next visit starts at the one after it.
export function noteQuickPlayed(number) {
  try {
    const n = Math.floor(Number(number)) || 1;
    if (n + 1 > nextQuickNumber()) window.localStorage.setItem(KEY, String(n + 1));
  } catch {
    // Not kept: the player may see this hole again. Finished again the same day it pays a token (docs/economy.md,
    // decision 42); nothing else is lost.
  }
}
