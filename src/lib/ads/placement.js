import { SIGN_SLOT_IDS } from "./slots";

// Where the roadside signs stand. Deterministic from the road network alone: no rng, so the same world always
// puts the same signs in the same places and a sign never jumps between visits.

const MIN_LENGTH = 70; // a sign wants a straight run to be seen from
const SIDE_OFFSET = 9; // from the road centreline
const MIN_SPACING = 120; // between two signs

// `segments`: straight runs of road, each { from, to, ax, az, bx, bz } (src/game/overworld-ads.js straightRuns). `heightAt(x, z)`. `isDry(x, z)` optional.
export function placeBillboards(segments, heightAt, { slotIds = SIGN_SLOT_IDS, isDry = () => true } = {}) {
  const candidates = [];
  for (const seg of segments || []) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const length = Math.hypot(dx, dz);
    if (length < MIN_LENGTH) continue;
    candidates.push({ key: `${seg.from}>${seg.to}`, seg, dx: dx / length, dz: dz / length, length });
  }
  // Longest first, ties broken by name, so the choice is stable.
  candidates.sort((a, b) => b.length - a.length || (a.key < b.key ? -1 : 1));

  const placed = [];
  for (const cand of candidates) {
    if (placed.length >= slotIds.length) break;
    const { seg, dx, dz } = cand;
    // Left-hand normal of the direction of travel; the sign stands on that side and faces the road.
    const nx = -dz;
    const nz = dx;
    const cx = (seg.ax + seg.bx) / 2;
    const cz = (seg.az + seg.bz) / 2;
    const x = cx + nx * SIDE_OFFSET;
    const z = cz + nz * SIDE_OFFSET;
    if (!isDry(x, z)) continue;
    if (placed.some((other) => Math.hypot(other.x - x, other.z - z) < MIN_SPACING)) continue;
    const faceX = -nx;
    const faceZ = -nz;
    placed.push({
      id: `ad:${slotIds[placed.length]}`,
      slot: slotIds[placed.length],
      x,
      z,
      y: heightAt(x, z),
      normal: [faceX, faceZ],
      yaw: Math.atan2(faceX, faceZ),
      road: cand.key,
    });
  }
  return placed;
}
