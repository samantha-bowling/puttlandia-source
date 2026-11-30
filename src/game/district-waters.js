// Water in about one generated province in three (docs/design/m5-pastimes.md 9.2; the Hazard's Waters handoff,
// 2026-11-20): a small lake of two to four pools, a shore path round it, and a `lake` spot to fish from.
//
// The frozen plan (src/game/district-generate.js) is never touched: this is a step after it, applied where districtFor
// joins the cast, so the cast stands clear of the water. Only a province approved through the surveyor's office and
// released from WATERS_FROM on can have one, so no province already out ever changes; which ones do is decided by the province id
// alone (one in three), and where the lake lies by a seed of it. The same for everyone, every visit. Pure.

import { createSeededRng, hashString } from "@/game/rng";
import { EXTRAS } from "@/lib/world-register";
import { allProvinces } from "@/lib/world";
import { GENERATED_SPOTS } from "@/lib/story-places";
import { EDGE_REACH, lagoonOutline } from "@/game/district/lagoon-shape";

// The first release month whose provinces can have water (YYYY-MM). Every province out before it stays dry.
export const WATERS_FROM = "2026-12";
// The fishing spot a lake adds (lagoonBank in district-layout.js finds its seat).
export const LAKE_SPOT = Object.freeze({ id: "lake", kind: "water", tags: Object.freeze(["lake"]), lagoon: true });

const SHORE_MARGIN = 0.7;
const RING_POINTS = 16;
// The gate paths run along both axes, from the middle out: a pool keeps this far from either.
const GATE_CLEAR = 2.4;
// Every stand the cast may take (district-cast.js STANDS), so no one is dealt into the water.
const STAND_CLEAR = 1.2;

// The approval line a province came from (or the one the desk is previewing), or null for any other province.
function approvalOf(province) {
  if (!province?.id?.startsWith("x-")) return null;
  return province.arrival || EXTRAS.find((entry) => `x-${entry.assetId}` === province.id) || null;
}

// Whether a province has water: an approved terrain released from WATERS_FROM on, and one in three by its id.
export function hasWaters(province) {
  const line = approvalOf(province);
  const month = /^\d{4}-\d{2}$/.test(line?.releases || "") ? line.releases : "";
  if (!month || month < WATERS_FROM) return false;
  return hashString(`district|waters|${province.id}`) % 3 === 0;
}

const round = (n) => Math.round(n * 100) / 100;

// The pools for one try at one corner: the first in the corner, each next overlapping one already placed.
function poolsAt(rng, corner) {
  const count = 2 + Math.floor(rng() * 3);
  const lobes = [{ x: round(corner.x + (rng() - 0.5) * 3), z: round(corner.z + (rng() - 0.5) * 3), r: round(2.6 + rng() * 0.8) }];
  while (lobes.length < count) {
    const from = lobes[Math.floor(rng() * lobes.length)];
    const r = 2 + rng() * 0.9;
    const a = rng() * Math.PI * 2;
    const d = (from.r + r) * 0.55;
    lobes.push({ x: round(from.x + Math.sin(a) * d), z: round(from.z + Math.cos(a) * d), r: round(r) });
  }
  return lobes;
}

// The shore path: a ring round the pools, a step out from the wet edge.
function ringRound(lobes) {
  const cx = lobes.reduce((t, l) => t + l.x, 0) / lobes.length;
  const cz = lobes.reduce((t, l) => t + l.z, 0) / lobes.length;
  const reach = Math.max(...lobes.map((l) => Math.hypot(l.x - cx, l.z - cz) + l.r)) + SHORE_MARGIN + 1.4;
  return Array.from({ length: RING_POINTS }, (_, i) => {
    const a = (i * Math.PI * 2) / RING_POINTS;
    return [round(cx + Math.cos(a) * reach), round(cz + Math.sin(a) * reach)];
  });
}

// The lake for a frozen plan, or null: { lobes, shorePath } clear of everything the plan has (`obstacles`: its
// solid circles, from districtObstacles), the green, the gate paths and the cast's stands (`stands`: points).
export function lakeFor(plan, { obstacles = [], stands = [] } = {}) {
  const rng = createSeededRng(`district|lake|${plan.id}`);
  const corners = [
    { x: -13, z: -13 },
    { x: 13, z: -13 },
    { x: -13, z: 13 },
    { x: 13, z: 13 },
  ];
  for (let i = corners.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [corners[i], corners[j]] = [corners[j], corners[i]];
  }
  const keepOff = [...obstacles, ...plan.features.map((f) => ({ x: f.x, z: f.z, r: f.r })), ...stands.map((s) => ({ x: s.x, z: s.z, r: STAND_CLEAR }))];
  const edge = plan.walkHalf - 1;
  for (const corner of corners) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const lobes = poolsAt(rng, corner);
      const wet = lobes.map((l) => ({ x: l.x, z: l.z, r: l.r + SHORE_MARGIN }));
      const dryLand = wet.every(
        (w) =>
          Math.abs(w.x) - w.r > GATE_CLEAR &&
          Math.abs(w.z) - w.r > GATE_CLEAR &&
          Math.abs(w.x) + w.r < edge &&
          Math.abs(w.z) + w.r < edge &&
          keepOff.every((o) => Math.hypot(w.x - o.x, w.z - o.z) >= o.r + w.r + 0.6),
      );
      if (!dryLand) continue;
      const shorePath = ringRound(lobes);
      const walkable = shorePath.every(
        ([x, z]) => Math.abs(x) < plan.walkHalf - 0.6 && Math.abs(z) < plan.walkHalf - 0.6 && obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + plan.citizenRadius),
      );
      // The drawn water (src/game/district/lagoon-shape.js) must keep within EDGE_REACH of the pools, as every lake does.
      const drawn = lagoonOutline({ id: plan.id, lagoon: { ...plan.lagoon, lobes } }, 0);
      const pools = (x, z) => Math.min(...lobes.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));
      const tidy = drawn.every((shape) => shape.outer.every((p) => pools(p.x, p.z) <= EDGE_REACH));
      if (walkable && tidy) return { lobes, shorePath };
    }
  }
  return null;
}

// The plan with its lake, if it has one: pools, the shore path and margin, and its own spots (the frozen plan's and
// the lake). A province without water, or whose lake would not fit, gets its plan back unchanged.
export function withWaters(province, plan, { obstacles = [], stands = [] } = {}) {
  if (!hasWaters(province)) return plan;
  const lake = lakeFor(plan, { obstacles, stands });
  if (!lake) return plan;
  return {
    ...plan,
    lagoon: { ...plan.lagoon, lobes: lake.lobes },
    shoreMargin: SHORE_MARGIN,
    shorePath: lake.shorePath,
    spots: [...GENERATED_SPOTS, LAKE_SPOT],
  };
}

// The name a generated province's lake goes by when it has no string of its own ("The {name} Pond"): the province's
// name, or null for a place that is not a generated province with a lake.
const names = new Map();
export function lakeProvinceName(place, provinces = null) {
  if (!String(place || "").startsWith("x-")) return null;
  if (provinces) return provinces.find((p) => p.id === place)?.name || null;
  if (!names.has(place)) {
    const name = allProvinces({ extras: EXTRAS }).find((p) => p.id === place)?.name || null;
    if (!name) return null; // not arrived yet: asked again later, never remembered as nameless
    names.set(place, name);
  }
  return names.get(place);
}
