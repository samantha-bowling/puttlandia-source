// The short footpaths out to greens no path reaches (owner, 2026-11-25; docs/province-continuity.md 26): drawn only,
// so nothing checks them by walking. These check what the drawing promises: short, clear of what stands, dry.
import { describe, expect, it } from "vitest";
import { DISTRICTS, buildingFootprint, greenPathPoints, inWater, propPosition } from "@/game/district-layout";

const near = (a, b, c) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(c.x - a.x - dx * t, c.z - a.z - dz * t);
};

const spurs = Object.values(DISTRICTS).flatMap((district) =>
  district.features.filter((f) => f.colour && !f.ice).map((feature) => ({ district, feature, points: greenPathPoints(district, feature) })).filter((s) => s.points),
);

describe("paths out to greens", () => {
  it("are drawn for the greens no path reached, and the same every time", () => {
    expect(spurs.map((s) => `${s.district.id}/${s.feature.id}`).sort()).toMatchInlineSnapshot(`
      [
        "blossom-prefecture/green",
        "cinder-parish/green",
        "far-shore/green",
        "grand-bleachers/green",
        "lunar-dairy/milking-green",
        "marshmallow-lakes/green",
        "midnight-shire/green",
        "tall-timbers/green",
        "upper-air/green",
        "x-airport-terrain-0871f3/green",
      ]
    `);
    for (const s of spurs) expect(greenPathPoints(s.district, s.feature)).toEqual(s.points);
  });

  it("are short, dry, and clear of buildings and solid props", () => {
    for (const { district, feature, points: [a, b] } of spurs) {
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(16 + feature.r);
      for (let k = 1; k < 10; k++) expect(inWater(district, { x: a.x + ((b.x - a.x) * k) / 10, z: a.z + ((b.z - a.z) * k) / 10 })).toBe(false);
      for (const building of district.buildings) for (const c of buildingFootprint(building)) expect(near(a, b, c)).toBeGreaterThanOrEqual(c.r + 0.6);
      for (const prop of [...district.props, ...(district.follies || [])]) if (prop.solid) expect(near(a, b, propPosition(prop))).toBeGreaterThanOrEqual(prop.solid + 0.6);
    }
  });

  it("ends a little onto its green, or at its fence", () => {
    for (const { district, feature, points: [, b] } of spurs) {
      const fenced = district.props.some((p) => p.kind === "rail" && Math.abs(Math.hypot(p.x - feature.x, p.z - feature.z) - feature.r) < 0.8);
      expect(Math.hypot(b.x - feature.x, b.z - feature.z)).toBeCloseTo(fenced ? feature.r + 0.5 : feature.r - 0.4, 5);
    }
  });
});
