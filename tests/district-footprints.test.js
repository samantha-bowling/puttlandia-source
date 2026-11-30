// Every district's landmark checked against its REAL model, not its understudy: the footprint measured from
// the model at the size the district draws it (tests/fixtures/district-footprints.json, re-measured with
// qa/district-footprints.js when a landmark's model, fit or shape knob changes).
import { describe, expect, it } from "vitest";
import footprints from "./fixtures/district-footprints.json";
import { landmarkKey } from "../qa/district-footprints";
import { DISTRICTS, allDistricts, buildingFootprint, doorPoint, fairDistricts, gateSpawn, inWater, landmarkGround, propPosition } from "@/game/district-layout";
import { yawFor } from "@/game/district/models";

const november = { now: new Date(Date.UTC(2026, 10, 8)) };
// Every season's fair, not only the one on now.
const everyDistrict = () => [...new Set([...Object.values(DISTRICTS), ...allDistricts(november), ...fairDistricts(2026)])];

// A footprint turned and moved to where the engine puts the model (a Polyfork model faces +z).
function place(points, x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return points.map(([px, pz]) => [x + px * c + pz * s, z - px * s + pz * c]);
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

function measured(district) {
  const { landmark } = district;
  const known = footprints.models[landmarkKey(landmark)];
  if (!known) return null;
  const yaw = yawFor(landmark.ry);
  return { all: place(known.all, landmark.x, landmark.z, yaw), body: place(known.body, landmark.x, landmark.z, yaw), size: known.size };
}

describe("every district's landmark, with its real model", () => {
  it("has a measured footprint", () => {
    const missing = everyDistrict()
      .filter((d) => !measured(d))
      .map((d) => `${d.id}: ${landmarkKey(d.landmark)}`);
    expect(missing, "re-measure these (qa/district-footprints.js)").toEqual([]);
  });

  it("has a stand-in the model's real size", () => {
    for (const district of everyDistrict()) {
      const { size } = measured(district);
      district.landmark.size.forEach((v, i) => expect(v, `${district.id} ${i}`).toBeCloseTo(size[i], 1));
    }
  });

  it("is walked round wherever it reaches the ground, or floats wholly in the water", () => {
    for (const district of everyDistrict()) {
      const { all, body } = measured(district);
      if (district.landmark.floats) {
        for (const [x, z] of all) expect(inWater(district, { x, z }), `${district.id} afloat`).toBe(true);
        continue;
      }
      const ground = landmarkGround(district);
      for (const [x, z] of body) expect(Math.hypot(x - ground.x, z - ground.z), `${district.id} body inside its reach`).toBeLessThanOrEqual(ground.r + 1e-6);
      for (const [x, z] of all) expect(Math.max(Math.abs(x), Math.abs(z)), `${district.id} inside the fence`).toBeLessThan(district.walkHalf);
    }
  });

  it("never stands in a building, a prop, a door or a gate", () => {
    const clashes = [];
    for (const district of everyDistrict()) {
      const { all } = measured(district);
      const solid = [
        ...district.buildings.flatMap((b) => buildingFootprint(b).map((c) => ({ id: b.id, ...c }))),
        ...district.props.filter((p) => p.solid).map((p, i) => ({ id: `${p.kind}${i}`, ...propPosition(p), r: p.solid })),
        ...district.buildings.filter((b) => b.label).map((b) => ({ id: `${b.id} door`, ...doorPoint(district, b), r: district.citizenRadius })),
        ...district.gates.map((g) => ({ id: `${g.side} gate`, ...gateSpawn(district, g), r: district.citizenRadius })),
      ];
      for (const c of solid) {
        const d = pointDistance(all, c.x, c.z);
        if (d < c.r) clashes.push(`${district.id}: landmark and ${c.id} (${(c.r - d).toFixed(2)} m)`);
      }
    }
    expect(clashes).toEqual([]);
  });
});