// The district in miniature on the map, worked out from the district itself (docs/province-lookdev.md,
// docs/province-builder.md). PURE. Each signature piece keeps its real place in the order round the landmark,
// so what stands left of the float on foot stands left of it on the map; the pieces are spread evenly over
// `arc` (degrees from the landmark's front), the side of the pond away from the road.
import { bearingOf } from "@/game/coast";

const round1 = (v) => Math.round(v * 10) / 10;

// `items` are { x, z, piece }: where the real thing stands in the district, and what the map draws for it.
export function miniaturePieces(landmark, items, arc = [104, 230]) {
  if (!items.length) return [];
  const seen = items.map((item) => ({ item, b: bearingOf({ x: item.x - landmark.x, z: item.z - landmark.z }) })).sort((a, b) => a.b - b.b);
  // Start just after the widest empty stretch, so neighbours stay neighbours.
  let widest = 0;
  let start = 0;
  for (let i = 0; i < seen.length; i++) {
    const next = i + 1 < seen.length ? seen[i + 1].b : seen[0].b + 360;
    if (next - seen[i].b > widest) {
      widest = next - seen[i].b;
      start = (i + 1) % seen.length;
    }
  }
  const ordered = [...seen.slice(start), ...seen.slice(0, start)];
  const step = ordered.length > 1 ? (arc[1] - arc[0]) / (ordered.length - 1) : 0;
  return ordered.map(({ item }, i) => ({ ...item.piece, at: round1(ordered.length > 1 ? arc[0] + i * step : (arc[0] + arc[1]) / 2) }));
}

// What the map draws for one of a district's follies, at the miniature's scale.
function follyPiece(folly, scale) {
  if (folly.kind === "cottage") {
    const w = round1(folly.w * scale);
    const d = round1(folly.d * scale);
    return { kind: "cottage", w, d, h: round1(folly.h * scale), wall: folly.wall, roof: folly.roof, radius: Math.max(w, d) / 2 };
  }
  if (folly.kind === "parasol") return { kind: "parasol", height: round1(folly.height * 0.85), canopy: folly.canopy, stripe: folly.stripe };
  if (folly.kind === "beach-ball") return { kind: "beach-ball", radius: 1 };
  return { kind: folly.kind };
}

// A district's miniature from its signature list: { building } or { folly } ids, each a real piece of it.
export function signaturePieces(district, refs, arc) {
  const items = refs.map((ref) => {
    if (ref.building) {
      const building = district.buildings.find((b) => b.id === ref.building);
      return { x: building.x, z: building.z, piece: { of: building.id } };
    }
    const folly = district.follies.find((f) => f.id === ref.folly);
    return { x: folly.x, z: folly.z, piece: follyPiece(folly, district.preview.scale) };
  });
  return miniaturePieces(district.landmark, items, arc);
}