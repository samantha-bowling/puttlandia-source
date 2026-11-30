// The house rules for how much advertising there is at once. One live ad at a time, with a rest between, and
// never while the player is mid-action. Time is injected so tests need no clock.

export function createAdGovernor({ now = () => Date.now(), gapMs = 20000, maxLive = 1 } = {}) {
  const live = new Set();
  let lastReleasedAt = -Infinity;
  return {
    // True when `slotId` may show a live ad now. A slot that already holds the right keeps it.
    acquire(slotId, { idle = true } = {}) {
      if (live.has(slotId)) return true;
      if (!idle) return false;
      if (live.size >= maxLive) return false;
      if (now() - lastReleasedAt < gapMs) return false;
      live.add(slotId);
      return true;
    },
    release(slotId) {
      if (live.delete(slotId)) lastReleasedAt = now();
    },
    liveCount: () => live.size,
  };
}
