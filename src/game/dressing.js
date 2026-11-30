// Generated neighbourhood variety: homes and street dressing set along a district's paths from a seed
// (docs/province-builder.md). PURE and deterministic: the same seed and the same paths give the same pieces on
// every device, so a generated piece is as fixed as an authored one. Shared by the districts' data
// (src/game/districts/*.js) and the Province Builder (src/lib/province-builder/scene.js).
import { createSeededRng } from "@/game/rng";
import { primitiveRadius } from "@/game/primitive-kinds";

const round = (v) => Math.round(v * 100) / 100;

// Spots `offset` metres either side of each path, every `spacing` metres along it, each facing the path.
// A path is { points: [[x, z], ...] }. Each spot is { x, z, ry } (ry: degrees clockwise from north).
export function verges(path, { offset, spacing }) {
  const pts = path.points.map(([x, z]) => ({ x, z }));
  const out = [];
  let carried = spacing / 2;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < 1e-6) continue;
    const tx = (b.x - a.x) / l;
    const tz = (b.z - a.z) / l;
    let s = carried;
    for (; s <= l; s += spacing) {
      for (const side of [-1, 1]) {
        const nx = tz * side;
        const nz = -tx * side;
        const facing = Math.atan2(-nx, nz) * (180 / Math.PI);
        out.push({ x: a.x + tx * s + nx * offset, z: a.z + tz * s + nz * offset, ry: Math.round((facing + 360) % 360) });
      }
    }
    carried = s - l;
  }
  return out;
}

// Circles every two metres along each path, as wide as the path: generated things keep off them.
export function pathKeepOut(paths) {
  const out = [];
  for (const path of paths) {
    for (let i = 0; i + 1 < path.points.length; i++) {
      const [ax, az] = path.points[i];
      const [bx, bz] = path.points[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
      for (let k = 0; k <= steps; k++) out.push({ x: ax + ((bx - ax) * k) / steps, z: az + ((bz - az) * k) / steps, r: path.width / 2 + 0.3 });
    }
  }
  return out;
}

// The heart of both: shuffle the spots with the seed, then keep each one whose piece (`make`) is inside, clear
// of every keep-out circle and of what was kept before, until there are `count`.
function placeAlong({ seed, paths, count, offset, spacing, keepOut = [], inside = () => true, gap = 0.4, make }) {
  if (!count) return [];
  const rng = createSeededRng(seed);
  const spots = paths.flatMap((path) => verges(path, { offset: offset(path), spacing }));
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const placed = [];
  for (const spot of spots) {
    if (placed.length >= count) break;
    const item = make(spot, rng, placed.length);
    const r = primitiveRadius(item);
    if (!inside(spot, r)) continue;
    const clear = (c) => Math.hypot(c.x - spot.x, c.z - spot.z) >= c.r + r + gap;
    if (!keepOut.every(clear) || !placed.every((p) => clear({ ...p, r: primitiveRadius(p) }))) continue;
    placed.push({ ...item, x: round(spot.x), z: round(spot.z), ry: spot.ry, generated: true });
  }
  return placed;
}

const WALLS = ["#FF9E8A", "#BDF0DC", "#CFE6FF", "#FFE9A8", "#FFD0DB", "#FFF8E7"];
const ROOFS = ["#F0527A", "#1F1B4D", "#087A56"];

// Cottages set back from the paths.
export function homesAlong({ seed, paths, count, keepOut, inside, walls = WALLS, roofs = ROOFS }) {
  return placeAlong({
    seed,
    paths,
    count,
    keepOut,
    inside,
    gap: 1.2,
    spacing: 8,
    offset: (path) => path.width / 2 + 5,
    make: (spot, rng, i) => ({
      id: `gen-home-${i + 1}`,
      kind: "cottage",
      w: round(3.8 + rng() * 1.4),
      d: round(3.6 + rng() * 1),
      h: round(3.8 + rng() * 1.2),
      wall: walls[Math.floor(rng() * walls.length)],
      roof: roofs[Math.floor(rng() * roofs.length)],
    }),
  });
}

// Things scattered over open ground rather than along a path: trees, bushes and tufts, from a seed. Candidate
// spots are a jittered grid `step` metres apart over the square `half` metres either side of the middle,
// shuffled with the seed; each `make(spot, rng, i)` piece is kept if it is `inside`, clear of every keep-out
// circle and of what was kept before (each piece's own `solid`, or `r`, plus `gap`), until there are `count`.
// Pieces get `x`, `z` and a seeded `ry`. PURE and deterministic, like the rest of this file.
export function scatterIn({ seed, count, half, step = 2.5, keepOut = [], inside = () => true, gap = 0.6, make }) {
  if (!count) return [];
  const rng = createSeededRng(seed);
  const spots = [];
  for (let x = -half; x <= half; x += step) {
    for (let z = -half; z <= half; z += step) spots.push({ x: x + (rng() - 0.5) * step * 0.8, z: z + (rng() - 0.5) * step * 0.8 });
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const placed = [];
  const reach = (item) => item.solid || item.r || 0.4;
  for (const spot of spots) {
    if (placed.length >= count) break;
    const item = make(spot, rng, placed.length);
    if (!item) continue;
    const r = reach(item);
    if (!inside(spot, r)) continue;
    const clear = (c) => Math.hypot(c.x - spot.x, c.z - spot.z) >= c.r + r + gap;
    if (!keepOut.every(clear) || !placed.every((p) => clear({ x: p.x, z: p.z, r: reach(p) }))) continue;
    placed.push({ ...item, x: round(spot.x), z: round(spot.z), ry: item.ry ?? Math.round(rng() * 360), generated: true });
  }
  return placed;
}

// Lamps, planters, letterboxes and benches on the verges.
export function dressStreets({ seed, paths, count, kinds, keepOut, inside, colours = {} }) {
  return placeAlong({
    seed,
    paths,
    count,
    keepOut,
    inside,
    spacing: 3.4,
    offset: (path) => path.width / 2 + 1.3,
    make: (spot, rng, i) => {
      const kind = kinds[Math.floor(rng() * kinds.length)];
      return { id: `gen-${kind}-${i + 1}`, kind, colour: colours[kind] || "#F0527A", solid: primitiveRadius({ kind }) };
    },
  });
}