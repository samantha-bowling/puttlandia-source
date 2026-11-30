// Dressing a hand-made district from its own layout (docs/province-lookdev.md): the street's lamps and the
// bunting strung across it, a tree in every other gap along the street, and trees and low greenery scattered
// over the open ground. PURE and deterministic (seeded): the same pieces on every device, so a generated piece
// is as fixed as an authored one. Shared by the founding districts' data (src/game/districts/*.js); first written
// for Pink-Beak Atoll's condensed pass (2026-11-10).
import { coastPoint, insideCoast } from "@/game/coast";
import { pathKeepOut, scatterIn, verges } from "@/game/dressing";

const DEG = Math.PI / 180;
const round = (v) => Math.round(v * 100) / 100;
export const ahead = (ry, d) => ({ x: Math.sin(ry * DEG) * d, z: -Math.cos(ry * DEG) * d });

// A building's ground as circles (district-layout's buildingFootprint, without the import: the districts' data
// is read by district-layout, so it cannot import it back).
export function footprintOf(building) {
  const { w, d } = building.standIn;
  const count = Math.max(1, Math.ceil(w / d - 1e-6));
  const r = Math.hypot(w / count, d) / 2;
  const side = ahead(building.ry + 90, 1);
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * (w / count);
    return { x: building.x + side.x * along, z: building.z + side.z * along, r };
  });
}

// Where a citizen stops to go in (district-layout's doorPoint, likewise).
export function doorOf(place, building) {
  const out = footprintOf(building)[0].r + place.citizenRadius + 0.3;
  const front = ahead(building.ry, out);
  return { x: building.x + front.x, z: building.z + front.z };
}

// What a slim thing (a lamp, a tree's trunk) keeps clear of: the water's wet edge, the shore path, the gate
// lanes, the streets, every building's real footprint and its door, solid props, follies, residents and any
// `keep` circles the district adds (a gathering place to leave open). Kept tight on purpose: a tree's canopy is
// overhead, so it may stand close beside a wall or a lamp.
export function slimKeepOut(place, keep = []) {
  const coast = place.coast;
  const lanes = coast ? place.gates.flatMap((gate) => [coast.fenceInset, 3, 4.5, coast.spawnInset, gate.spawnInset ?? 0].filter(Boolean).map((inset) => ({ ...coastPoint(coast, gate.at, inset), r: 2.1 }))) : [];
  const ring = place.shorePath || [];
  return [
    ...place.lagoon.lobes.map((l) => ({ x: l.x, z: l.z, r: l.r + place.shoreMargin + 0.3 })),
    ...(ring.length ? pathKeepOut([{ width: 1.2, points: [...ring, ring[0]] }]) : []),
    ...lanes,
    ...pathKeepOut(place.streets || []),
    ...place.buildings.flatMap((b) => footprintOf(b).map((c) => ({ ...c, r: c.r + 0.25 }))),
    ...place.buildings.map((b) => ({ ...doorOf(place, b), r: 1 })),
    ...place.props.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, r: p.solid + 0.2 })),
    ...(place.follies || []).map((f) => ({ x: f.x, z: f.z, r: (f.solid || 1) + 0.4 })),
    ...place.residents.map((r) => ({ x: r.x, z: r.z, r: 0.8 })),
    ...(place.features || []).filter((f) => f.solid).map((f) => ({ x: f.x, z: f.z, r: f.r + 0.5 })),
    ...(place.landmark && !place.landmark.floats ? [{ x: place.landmark.x, z: place.landmark.z, r: Math.max(place.landmark.reach || 0, place.landmark.pedestal?.r || 0) + 0.5 }] : []),
    ...keep,
  ];
}
function polylineDistance(points, p) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(p.x - ax - dx * t, p.z - az - dz * t));
  }
  return best;
}
export const clearOf = (list, p, r) => list.every((c) => Math.hypot(c.x - p.x, c.z - p.z) >= c.r + r);

// A street's lamps on both verges, at least `spacing` metres apart on a side, wherever the buildings leave a gap;
// bunting strung across the street from each lamp on one side to the nearest lamp opposite (3.5 to 6.4 m off, the
// lengths Polyfork's run is made in); and, if `tree(spot, i)` is given, a tree in every other gap, so the street
// is lined with them (`treeSpacing` metres apart at least). `lamp` is { asset, height, params }; `bunting` is { asset, at, sag, params, lengthKnob } or null (`lengthKnob: false` for a run with no `length` knob).
export function streetFurniture(place, street, { lamp, bunting = null, tree = null, spacing = 6.5, treeSpacing = 5, keep = [] }) {
  // Its own street is left out (the lamps stand on its verges); every other street is kept clear (paths review,
  // 2026-11-25: a lamp stood in a gate's lane where it met a street).
  const blockers = slimKeepOut({ ...place, streets: (place.streets || []).filter((s) => s.id !== street.id) }, keep);
  const spots = verges(street, { offset: street.width / 2 + 0.55, spacing: 1.2 });
  // verges() gives the two sides alternately: even indices on one side, odd on the other.
  const sides = [spots.filter((_, i) => i % 2 === 0), spots.filter((_, i) => i % 2 === 1)];
  const lamps = [[], []];
  for (const [k, side] of sides.entries()) {
    for (const spot of side) {
      if (!clearOf(blockers, spot, 0.3)) continue;
      // Not on its own street where it bends back past itself (Soggy Bottom's Puddle Lane before).
      if (polylineDistance(street.points, spot) < street.width / 2 + 0.45) continue;
      if (lamps[k].some((l) => Math.hypot(l.x - spot.x, l.z - spot.z) < spacing)) continue;
      lamps[k].push(spot);
    }
  }
  const out = lamps.flat().map((spot) => ({ kind: "lamp", asset: lamp.asset, x: round(spot.x), z: round(spot.z), ry: spot.ry, height: lamp.height, solid: 0.3, params: lamp.params }));
  if (bunting) {
    for (const a of lamps[0]) {
      const b = lamps[1].map((l) => ({ l, d: Math.hypot(l.x - a.x, l.z - a.z) })).filter(({ d }) => d >= 3.5 && d <= 6.4).sort((p, q) => p.d - q.d)[0]?.l;
      if (!b) continue;
      const span = round(Math.hypot(b.x - a.x, b.z - a.z) - 0.4);
      // The run lies along its own x: turn it so x points from one lamp to the other.
      const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      out.push({ kind: "decor", asset: bunting.asset, x: round((a.x + b.x) / 2), z: round((a.z + b.z) / 2), ry: round((Math.PI - yaw) / DEG), width: span, hung: { span, at: bunting.at, sag: bunting.sag }, params: { ...bunting.params, ...(bunting.lengthKnob === false ? {} : { length: Math.min(6, Math.max(2, Math.round(span * 2) / 2)) }) } });
    }
  }
  if (tree) {
    const taken = [...blockers, ...out.filter((p) => p.kind === "lamp").map((p) => ({ x: p.x, z: p.z, r: 1.6 }))];
    const trees = [];
    for (const spot of spots) {
      if (!clearOf(taken, spot, 0.4) || trees.some((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < treeSpacing)) continue;
      trees.push({ ...tree(spot, trees.length), x: round(spot.x), z: round(spot.z) });
    }
    out.push(...trees);
  }
  return out;
}

// Trees, then low greenery, scattered over the open ground from a seed: out to the fence (between the citizens'
// walk and the fence is fair game for a tree). `trees` and `low` are { count, make(spot, rng, i), step, gap }.
// `clear`: ways ({ points: [[x, z]...], width }) nothing is left standing on: what the scatter put there is taken
// out afterwards, so nothing else moves (a gate's way in, paths review 2026-11-25).
export function greenery(place, { seed, trees, low, keep = [], clear = [] }) {
  const coast = place.coast;
  const inside = (spot, r) => (coast ? insideCoast(coast, spot, coast.fenceInset + 0.6 + r) : Math.max(Math.abs(spot.x), Math.abs(spot.z)) + r < place.walkHalf + 1);
  const half = Math.ceil(place.half - 2);
  const tall = trees ? scatterIn({ seed: `${seed}:trees`, count: trees.count, half, step: trees.step ?? 2.2, gap: trees.gap ?? 1.6, keepOut: slimKeepOut(place, keep), inside, make: trees.make }) : [];
  const short = low ? scatterIn({ seed: `${seed}:low`, count: low.count, half, step: low.step ?? 1.8, gap: low.gap ?? 0.25, keepOut: [...slimKeepOut(place, keep), ...tall.map((p) => ({ x: p.x, z: p.z, r: 0.5 }))], inside, make: low.make }) : [];
  const onWay = (p) => clear.some((way) => polylineDistance(way.points, p) < way.width / 2 + (p.solid || p.r || 0.3) + 0.3);
  return [...tall, ...short].filter((p) => !onWay(p));
}
