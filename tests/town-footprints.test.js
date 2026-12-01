import { describe, expect, it } from "vitest";
import footprints from "./fixtures/town-footprints.json";
import { TOWN, TOWN_BALL, doorPoint, keeperSpot, landmarkPosition, placedModels, shapeKey, townBallSpot } from "@/game/town-layout";
import { townNetwork } from "@/game/town-nav";

// The layout checked against the REAL models, not their understudies. A Polyfork model is often far bigger than
// its stand-in (the Pro Shop is 8 m square, the ice cream kiosk 4 m deep), so without this a layout change can
// put a tree through a roof or a fence across a path and every other test still passes. The footprints were
// measured from the models themselves (tests/fixtures/town-footprints.json); re-measure when a model, its size
// or one of its shape knobs changes (AGENTS.md, Hub Town).

const models = footprints.models;
const depthOf = (building) => {
  const fit = building.height ? { height: building.height } : { maxWidth: building.maxWidth };
  const known = models[shapeKey({ asset: building.asset, fit, params: building.params })];
  return known ? known.depth : building.standIn.d;
};
const placed = placedModels(depthOf);

// A footprint turned and moved to where the engine puts the model (a Polyfork model faces +z; slot.rotation.y).
function place(points, x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return points.map(([px, pz]) => [x + px * c + pz * s, z - px * s + pz * c]);
}
function circle(x, z, r) {
  return Array.from({ length: 16 }, (_, i) => [x + Math.cos((i * Math.PI) / 8) * r, z + Math.sin((i * Math.PI) / 8) * r]);
}
function segmentDistance(px, pz, a, b) {
  const ex = b[0] - a[0];
  const ez = b[1] - a[1];
  const l2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * ex + (pz - a[1]) * ez) / l2));
  return Math.hypot(a[0] + ex * t - px, a[1] + ez * t - pz);
}
// Signed distance from a point to a convex polygon: negative inside.
function pointDistance(poly, x, z) {
  let inside = true;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    best = Math.min(best, segmentDistance(x, z, a, b));
    if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) inside = false;
  }
  return inside ? -best : best;
}
// How far two convex polygons overlap (0 when they do not), by separating axes.
function overlap(p, q) {
  let depth = Infinity;
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      let nx = -(b[1] - a[1]);
      let nz = b[0] - a[0];
      const l = Math.hypot(nx, nz);
      if (l < 1e-9) continue;
      nx /= l;
      nz /= l;
      const range = (pp) => pp.reduce(([lo, hi], v) => [Math.min(lo, v[0] * nx + v[1] * nz), Math.max(hi, v[0] * nx + v[1] * nz)], [Infinity, -Infinity]);
      const [a0, a1] = range(p);
      const [b0, b1] = range(q);
      const o = Math.min(a1, b1) - Math.max(a0, b0);
      if (o <= 0) return 0;
      depth = Math.min(depth, o);
    }
  }
  return depth;
}
// Points as a closed hull (the fixture's are already convex, but rounding can leave a repeated corner).
function hull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  const upper = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

const GREEN = new Set(["tree", "bush"]);
const things = placed.map((model) => {
  const known = models[shapeKey(model)];
  return {
    ...model,
    known: Boolean(known),
    all: known ? hull(place(known.all, model.x, model.z, model.yaw)) : [],
    body: known ? hull(place(known.body, model.x, model.z, model.yaw)) : [],
  };
});
// What the engine draws itself: the golf ball on its tee, pedestals and ponds, the arch posts, the daily exhibit.
for (const landmark of TOWN.landmarks) {
  const at = landmarkPosition(landmark);
  const r = landmark.shape === "golfball" ? landmark.ball : landmark.pond ? landmark.pond.r + 0.35 : landmark.pedestal ? landmark.pedestal.r : 0;
  if (r) things.push({ id: `${landmark.id} (ground)`, kind: "drawn", known: true, all: circle(at.x, at.z, r), body: circle(at.x, at.z, r) });
}
for (const side of [-1, 1]) {
  const post = circle(side * TOWN.arch.halfSpan, TOWN.arch.z, TOWN.arch.post / 2);
  things.push({ id: `arch post ${side}`, kind: "drawn", known: true, all: post, body: post });
}
{
  const ex = TOWN.daily.exhibit;
  const plinth = circle(ex.x, ex.z, ex.plinth.radius + 0.4);
  things.push({ id: "daily exhibit", kind: "drawn", known: true, all: plinth, body: plinth });
}

// Pairs that are meant to touch.
const TOGETHER = [["cafe-parasol-61a313", "cafe-table-set-1868d1"]];
const together = (a, b) => TOGETHER.some(([x, y]) => (a.asset === x && b.asset === y) || (a.asset === y && b.asset === x));

describe("Puttington with its real models", () => {
  it("has a measured footprint for every model it places", () => {
    const missing = things.filter((thing) => !thing.known).map((thing) => `${thing.id}: ${shapeKey(thing)}`);
    expect(missing, "re-measure these (AGENTS.md, Hub Town)").toEqual([]);
  });

  it("never puts one model through another", () => {
    const clashes = [];
    for (let i = 0; i < things.length; i++) {
      for (let j = i + 1; j < things.length; j++) {
        const a = things[i];
        const b = things[j];
        if (together(a, b)) continue;
        // An attraction stands on its own pedestal or in its own pond.
        if (a.id === b.id.replace(" (ground)", "") || b.id === a.id.replace(" (ground)", "")) continue;
        // Trees and shrubs may touch leaves, as they do; their trunks and stems may not meet, nor may their leaves
        // reach into anything else.
        const leafy = GREEN.has(a.kind) && GREEN.has(b.kind);
        const depth = leafy ? overlap(a.body, b.body) : overlap(a.all, b.all);
        if (depth > 0.1) clashes.push(`${a.id} and ${b.id}: ${depth.toFixed(2)} m`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("keeps every path clear at body height", () => {
    const { nodes } = townNetwork();
    const blocked = [];
    for (const thing of things) {
      if (!thing.body.length) continue;
      // Half a walker's width, and the step a walker takes to the right of the line.
      const hits = nodes.filter((node) => pointDistance(thing.body, node.x, node.z) < 0.3);
      if (hits.length) blocked.push(`${thing.id} at ${hits[0].x.toFixed(1)}, ${hits[0].z.toFixed(1)}`);
    }
    expect(blocked).toEqual([]);
  });

  it("leaves every door and every keeper's spot standing room", () => {
    const crowded = [];
    for (const building of TOWN.buildings) {
      for (const [what, at] of [["door", doorPoint(building)], ["keeper", keeperSpot(building)]]) {
        for (const thing of things) {
          if (!thing.body.length) continue;
          const d = pointDistance(thing.body, at.x, at.z);
          if (d < TOWN.citizenRadius) crowded.push(`${building.id} ${what} and ${thing.id}: ${d.toFixed(2)} m`);
        }
      }
    }
    expect(crowded).toEqual([]);
  });

  // The village's houses keep a garden's width between them. Each is placed by bearing and distance, so a
  // home set behind its neighbours can meet one corner to corner while staying under "through" (the player's
  // cottage did, by 5 cm, until 2026-11-30; owner's ruling: set it back).
  it("keeps the village's homes a garden apart", () => {
    const VILLAGE_GAP = 5;
    const houses = things.filter((thing) => ["home", "plot", "school", "park"].includes(thing.kind));
    const close = [];
    for (let i = 0; i < houses.length; i++) {
      for (let j = i + 1; j < houses.length; j++) {
        const a = houses[i];
        const b = houses[j];
        let gap = overlap(a.all, b.all) > 0 ? 0 : Infinity;
        if (gap) {
          for (const [x, z] of a.all) gap = Math.min(gap, pointDistance(b.all, x, z));
          for (const [x, z] of b.all) gap = Math.min(gap, pointDistance(a.all, x, z));
        }
        if (gap < VILLAGE_GAP) close.push(`${a.id} and ${b.id}: ${gap.toFixed(2)} m`);
      }
    }
    expect(close).toEqual([]);
  });

  it("keeps the Big Loop and the road out of town clear", () => {
    const onIt = [];
    for (const thing of things) {
      for (const [x, z] of thing.body) {
        const r = Math.hypot(x, z);
        const onLoop = Math.abs(r - TOWN.loop.radius) < TOWN.loop.width / 2;
        const onRoad = z > TOWN.plazaRadius && Math.abs(x) < TOWN.road.halfWidth - 0.2 && !thing.id.startsWith("arch");
        if (onLoop || onRoad) {
          onIt.push(`${thing.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
          break;
        }
      }
    }
    expect(onIt).toEqual([]);
  });

  it("leaves room on the grass for every day's golden ball", () => {
    const crowded = new Set();
    for (let d = 0; d < 400; d++) {
      const spot = townBallSpot(new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10));
      for (const thing of things) {
        if (!thing.body.length) continue;
        const gap = pointDistance(thing.body, spot.x, spot.z);
        if (gap < TOWN_BALL.radius + 0.3) crowded.add(`${spot.landmark} ball and ${thing.id}: ${gap.toFixed(2)} m`);
      }
    }
    expect([...crowded]).toEqual([]);
  });
});
