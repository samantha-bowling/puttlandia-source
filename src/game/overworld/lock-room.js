// Room for each canal lock (the owner, 2026-11-26): a lock the waters set where a canal meets a river walks back up
// its canal until it stands clear of every other lock (the Sound Channel's had stood across Volume Two's race lock
// at the Duckway, 13 m off) and out of the wide water where the two meet (the Commons Cut's had stood in the
// Duckway's water, open water either side of it).
//
//   roomForLocks(locks, fixed, { where, lengthOf, wideAt, step, most })
//     locks     the waters' lock entries (`params.s` along their canal: positive from its start, negative from its
//               end; "back up the canal" is away from the end it meets the river at, so |s| grows)
//     fixed     the other things built across a water that stay where they are (a story's own lock)
//     where     (entry) => { x, z } | null
//     lengthOf  (entry) => its length along the water, map metres
//     wideAt    (entry) => true where the water as drawn runs much wider than the canal (a confluence); looked out of
//               for `wideMost` at most, so a lock stays near where its canal meets the river
//     fixed may hold anything else across the water it must stand clear of, each with its own length (a bridge)
//   returns the lock entries, each moved back up its canal as far as it needs (never more than `most`): to the first
//   spot both clear and out of the wide water, else the first spot clear of the others, else where it was.
export function roomForLocks(locks, fixed, { where, lengthOf, wideAt = () => false, step = 1, most = 60, wideMost = most, gap = 2 } = {}) {
  const standing = fixed.map((entry) => ({ entry, at: where(entry), length: lengthOf(entry) })).filter((f) => f.at);
  const out = [];
  for (const lock of locks) {
    const s0 = Number(lock.params?.s) || 0;
    const sign = s0 < 0 ? -1 : 1;
    let good = null;
    let clear = null;
    for (let moved = 0; moved <= most && !good; moved += step) {
      const next = moved ? { ...lock, params: { ...lock.params, s: s0 + sign * moved } } : lock;
      const at = where(next);
      if (!at) break;
      const length = lengthOf(next);
      if (standing.some((f) => Math.hypot(f.at.x - at.x, f.at.z - at.z) < (f.length + length) / 2 + gap)) continue;
      clear = clear || next;
      if (moved <= wideMost && !wideAt(next)) good = next;
    }
    const placed = good || clear || lock;
    out.push(placed);
    const at = where(placed);
    if (at) standing.push({ entry: placed, at, length: lengthOf(placed) });
  }
  return out;
}
