// The drawn lagoon (src/game/district/lagoon-shape.js): one smooth edge round a district's pools. The pools stay
// the truth for walking, so these check that the drawn water keeps to them: it never reaches past EDGE_REACH (under
// the shore margin, where citizens stop), never covers the shore path, still holds every pool, and is the same
// every time it is drawn.
import { describe, expect, it } from "vitest";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import { DISTRICTS, FAIRS, buildingFootprint, propPosition, shorePath } from "@/game/district-layout";
import { EDGE_REACH, area, inDrawnWater, lagoonField, lagoonOutline } from "@/game/district/lagoon-shape";

const WET = [...Object.values(DISTRICTS), ...Object.entries(FAIRS).map(([season, fair]) => fair(`lagoon-test-${season}`))].filter((d) => d.lagoon.lobes.length);
// Whether two segments of an outline cross (so the triangulation would fail).
function selfCrossings(loop) {
  const cut = (a, b, p, q) => {
    const d = (b.x - a.x) * (q.z - p.z) - (b.z - a.z) * (q.x - p.x);
    if (!d) return false;
    const t = ((p.x - a.x) * (q.z - p.z) - (p.z - a.z) * (q.x - p.x)) / d;
    const u = ((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / d;
    return t > 0 && t < 1 && u > 0 && u < 1;
  };
  let n = 0;
  for (let i = 0; i < loop.length; i++) {
    for (let j = i + 2; j < loop.length; j++) {
      if (i === 0 && j === loop.length - 1) continue;
      if (cut(loop[i], loop[(i + 1) % loop.length], loop[j], loop[(j + 1) % loop.length])) n++;
    }
  }
  return n;
}
const pools = (d, x, z) => Math.min(...d.lagoon.lobes.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));

describe("the drawn lagoon", () => {
  it("covers every district with water", () => {
    expect(WET.map((d) => d.id)).toEqual(expect.arrayContaining(["marshmallow-lakes", "soggy-bottom", "far-shore", "pink-beak-atoll", "windmill-canton"]));
  });

  for (const d of WET) {
    describe(d.id, () => {
      const shapes = lagoonOutline(d, 0);

      it("is one or more closed outlines", () => {
        expect(shapes.length).toBeGreaterThan(0);
        for (const s of shapes) expect(s.outer.length).toBeGreaterThan(20);
      });

      it(`never reaches more than ${EDGE_REACH} m past its pools, under the shore margin`, () => {
        expect(EDGE_REACH).toBeLessThan(d.shoreMargin);
        for (const s of shapes) for (const p of s.outer) expect(pools(d, p.x, p.z), `${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBeLessThanOrEqual(EDGE_REACH);
        // And inside: a grid over the water, every wet point near a pool.
        const lobes = d.lagoon.lobes;
        for (let x = Math.min(...lobes.map((l) => l.x - l.r)) - 1; x < Math.max(...lobes.map((l) => l.x + l.r)) + 1; x += 0.5) {
          for (let z = Math.min(...lobes.map((l) => l.z - l.r)) - 1; z < Math.max(...lobes.map((l) => l.z + l.r)) + 1; z += 0.5) {
            if (inDrawnWater(d, x, z)) expect(pools(d, x, z)).toBeLessThanOrEqual(EDGE_REACH);
          }
        }
      });

      it("keeps the shore path dry", () => {
        for (const p of shorePath(d)) expect(inDrawnWater(d, p.x, p.z, 0.45), `${p.x},${p.z}`).toBe(false);
      });

      it("still holds every pool, and about as much water as before", () => {
        for (const l of d.lagoon.lobes) expect(inDrawnWater(d, l.x, l.z), `${l.x},${l.z}`).toBe(true);
        // The pools' area by counting, against the drawn area.
        let wet = 0;
        const lobes = d.lagoon.lobes;
        const cell = 0.25;
        for (let x = Math.min(...lobes.map((l) => l.x - l.r)); x < Math.max(...lobes.map((l) => l.x + l.r)); x += cell) {
          for (let z = Math.min(...lobes.map((l) => l.z - l.r)); z < Math.max(...lobes.map((l) => l.z + l.r)); z += cell) if (pools(d, x, z) < 0) wet += cell * cell;
        }
        const drawn = shapes.reduce((sum, s) => sum + Math.abs(area(s.outer)) - s.holes.reduce((h, hole) => h + Math.abs(area(hole)), 0), 0);
        expect(drawn / wet).toBeGreaterThan(0.85);
        expect(drawn / wet).toBeLessThan(1.25);
      });

      it("never crosses itself at any level, so it triangulates", () => {
        for (const level of [0, 0.45, d.shoreMargin]) for (const s of lagoonOutline(d, level)) expect(selfCrossings(s.outer), `level ${level}`).toBe(0);
      });

      it("puts nothing that stood dry by the pools into the drawn water or its shallows", () => {
        const things = [
          ...d.props.map((p) => ({ what: p.asset || p.kind, ...propPosition(p) })),
          ...(d.follies || []).map((f) => ({ what: f.kind, ...propPosition(f) })),
          ...d.residents.map((r) => ({ what: "resident", ...propPosition(r) })),
          ...d.buildings.flatMap((b) => buildingFootprint(b).map((c) => ({ what: b.id, x: c.x, z: c.z }))),
        ];
        for (const t of things.filter((t) => pools(d, t.x, t.z) >= 0.45)) expect(inDrawnWater(d, t.x, t.z, 0.45), `${t.what} at ${t.x},${t.z}`).toBe(false);
      });

      it("is the same every time it is drawn", () => {
        const a = lagoonField(d);
        const b = lagoonField(d);
        for (const l of d.lagoon.lobes) expect(a(l.x + 0.37, l.z - l.r)).toBe(b(l.x + 0.37, l.z - l.r));
      });

      it("rings the water with shallows and a wet edge, each wholly outside the last", () => {
        for (const s of lagoonOutline(d, 0)) for (const p of s.outer) expect(inDrawnWater(d, p.x, p.z, 0.45)).toBe(true);
        for (const s of lagoonOutline(d, 0.45)) for (const p of s.outer) expect(inDrawnWater(d, p.x, p.z, d.shoreMargin)).toBe(true);
      });
    });
  }

  it("keeps the Atoll's flamingo floats on the drawn water", () => {
    for (const folly of ATOLL.follies.filter((f) => f.kind === "flamingo-float")) expect(inDrawnWater(ATOLL, folly.x, folly.z)).toBe(true);
  });

  it("keeps pools a metre apart as two waters, and joins touching ones cleanly", () => {
    const apart = { id: "apart", shoreMargin: 0.7, lagoon: { lobes: [{ x: 0, z: 0, r: 2 }, { x: 3.4, z: 3.4, r: 2 }] } };
    expect(lagoonOutline(apart, 0)).toHaveLength(2);
    const touching = { ...apart, id: "touching", lagoon: { lobes: [{ x: 0, z: 0, r: 2 }, { x: 2.8, z: 2.8, r: 2 }] } };
    expect(lagoonOutline(touching, 0)).toHaveLength(1);
    for (const s of lagoonOutline(touching, 0)) expect(selfCrossings(s.outer)).toBe(0);
  });

  it("leaves built water without the wobble", () => {
    const built = { ...DISTRICTS["far-shore"], lagoon: { ...DISTRICTS["far-shore"].lagoon, edge: "built" } };
    const plain = { ...built, id: "another-name" };
    const l = built.lagoon.lobes[0];
    // With no wobble the field does not depend on the district's name.
    expect(lagoonField(built)(l.x, l.z - l.r - 0.3)).toBe(lagoonField(plain)(l.x, l.z - l.r - 0.3));
  });
});
