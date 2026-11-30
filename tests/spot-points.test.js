import { describe, expect, it } from "vitest";
import { PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { allDistricts } from "@/game/district-layout";
import { townPlacedPoint, townSpotPoint } from "@/game/town/spots";
import { districtPlacedPoint, districtSpotPoint } from "@/game/district/spots";
import { cleanFrame } from "@/game/framing";
import { nudged } from "@/game/placed-scene";

// Every story place a layer can name is somewhere on the ground (Ministry Permits milestone 5, step 0).
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z);

describe("story places on the ground", () => {
  it("in Puttington, each spot has a place to stand, a thing to look at and a place beside it", () => {
    for (const spot of PUTTINGTON_SPOTS) {
      const at = townSpotPoint(spot.id);
      expect(finite(at) && finite(at.look) && Number.isFinite(at.face), spot.id).toBe(true);
      expect(finite(townPlacedPoint(spot.id, 3)), spot.id).toBe(true);
    }
    expect(townSpotPoint("nowhere")).toBe(null);
  });

  it("in every district, the same", () => {
    for (const district of allDistricts()) {
      for (const spot of spotsFor(district)) {
        const at = districtSpotPoint(district, spot.id);
        expect(finite(at) && finite(at.look), `${district.id}:${spot.id}`).toBe(true);
        expect(finite(districtPlacedPoint(district, spot.id, 5)), `${district.id}:${spot.id}`).toBe(true);
      }
    }
  });

  it("nudges step round a spot, each a different way", () => {
    const base = { x: 1, z: 2 };
    expect(nudged(base, 0)).toEqual(base);
    const points = [1, 2, 3, 4, 5, 6, 7].map((n) => nudged(base, n));
    expect(new Set(points.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`)).size).toBe(7);
  });
});

describe("frames", () => {
  it("keep only what the cameras can use", () => {
    expect(cleanFrame(null)).toBe(null);
    expect(cleanFrame({ kind: "talk" })).toBe(null);
    expect(cleanFrame({ kind: "bank", from: { x: 0, z: 0 } })).toBe(null);
    expect(cleanFrame({ kind: "bank", from: { x: 0, z: 1 }, look: { x: 2, z: 3 }, extra: 1 })).toEqual({ kind: "bank", from: { x: 0, z: 1 }, look: { x: 2, z: 3 } });
    expect(cleanFrame({ kind: "photo", around: { x: 4, z: 5 } })).toEqual({ kind: "photo", around: { x: 4, z: 5 }, r: 1 });
    expect(cleanFrame({ kind: "photo", around: { x: 4, z: 5 }, r: 6 }).r).toBe(6);
  });
});

describe("on the bank", () => {
  it("a board at a water spot stands on the bank, nearer the citizen than the float", () => {
    const waters = PUTTINGTON_SPOTS.filter((spot) => spot.kind === "water");
    expect(waters.length).toBeGreaterThan(0);
    for (const spot of waters) {
      const stand = townSpotPoint(spot.id);
      const board = townPlacedPoint(spot.id, 0, { bank: true });
      const float = townPlacedPoint(spot.id, 0);
      expect(finite(board), spot.id).toBe(true);
      const gap = (p) => Math.hypot(p.x - stand.x, p.z - stand.z);
      expect(gap(board)).toBeLessThan(2);
      expect(Math.hypot(board.x - float.x, board.z - float.z)).toBeGreaterThan(1);
    }
    for (const district of allDistricts()) {
      for (const spot of spotsFor(district).filter((s) => s.kind === "water")) {
        expect(finite(districtPlacedPoint(district, spot.id, 1, { bank: true })), `${district.id}:${spot.id}`).toBe(true);
      }
    }
  });
});
