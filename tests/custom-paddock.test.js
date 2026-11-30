import { describe, expect, it } from "vitest";
import { GATE_OUT, HOLD, HOP_HIGH, STRAGGLER, faceAlong, layOf, planAt, songSpot, walkPlan } from "@/rpg/customs/paddock";

// Lunar Dairy's three cows and its milking green (the district's own places).
const HOMES = [
  { x: 13, z: 7.5 },
  { x: 17, z: 9 },
  { x: 14, z: 11.5 },
];
const GREEN = { x: -13, z: 11 };
const near = (a, b, d = 1e-6) => Math.hypot(a.x - b.x, a.z - b.z) < d;

describe("the paddock's lay", () => {
  const lay = layOf(HOMES, GREEN);
  it("puts the far gate between the herd and the green", () => {
    expect(Math.hypot(lay.gate.x - lay.middle.x, lay.gate.z - lay.middle.z)).toBeCloseTo(GATE_OUT);
    expect(lay.v.x).toBeLessThan(0); // the green is west of the herd
    expect(Math.hypot(lay.v.x, lay.v.z)).toBeCloseTo(1);
  });
  it("stands the cows side by side, apart, at the gate and on the green", () => {
    for (const row of [lay.gates, lay.greens]) {
      expect(row).toHaveLength(3);
      for (let i = 1; i < 3; i += 1) expect(Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z)).toBeGreaterThan(1);
    }
    const middleGreen = lay.greens[1];
    expect(Math.hypot(middleGreen.x - GREEN.x, middleGreen.z - GREEN.z)).toBeLessThan(1.5);
  });
});

describe("a cow during the song", () => {
  const lay = layOf(HOMES, GREEN);
  it("grazes at home, facing her own way, until she starts", () => {
    const spot = songSpot(HOMES[0], lay.gates[0], 0, 3);
    expect(near(spot, HOMES[0])).toBe(true);
    expect(spot.face).toBeNull();
    expect(spot.lift).toBe(0);
  });
  it("walks toward her gate place as far as she has come, never past it", () => {
    const half = songSpot(HOMES[0], lay.gates[0], 0.5, 3);
    expect(near(half, { x: (HOMES[0].x + lay.gates[0].x) / 2, z: (HOMES[0].z + lay.gates[0].z) / 2 })).toBe(true);
    expect(near(songSpot(HOMES[0], lay.gates[0], 1.4, 3), lay.gates[0])).toBe(true);
  });
  it("does not bob in calm mode", () => {
    for (let t = 0; t < 3; t += 0.1) expect(songSpot(HOMES[1], lay.gates[1], 0.5, t, true).lift).toBe(0);
  });
});

describe("the walk home", () => {
  const lay = layOf(HOMES, GREEN);
  it("ends every cow on her place on the green, standing", () => {
    const plan = walkPlan(lay, lay.gates, [false, false, false]);
    plan.legs.forEach((legs, i) => {
      const end = planAt(legs, plan.length);
      expect(near(end, lay.greens[i], 1e-6)).toBe(true);
      expect(end.lift).toBe(0);
    });
  });
  it("hops the fence once, no higher than the hop", () => {
    const plan = walkPlan(lay, lay.gates, [false, false, false]);
    for (const legs of plan.legs) {
      expect(legs.filter((leg) => leg.hop)).toHaveLength(1);
      let top = 0;
      for (let t = 0; t < plan.length; t += 0.02) top = Math.max(top, planAt(legs, t).lift);
      expect(top).toBeGreaterThan(HOP_HIGH * 0.9);
      expect(top).toBeLessThanOrEqual(HOP_HIGH + 1e-9);
    }
  });
  it("sings in a cow still out: she sets off later and walks to the gate first", () => {
    const at = [lay.gates[0], lay.gates[1], songSpot(HOMES[2], lay.gates[2], 0.3)];
    const plan = walkPlan(lay, at, [false, false, true]);
    const straggler = plan.legs[2];
    expect(straggler[0].t0).toBeGreaterThanOrEqual(STRAGGLER);
    expect(straggler[0].hop).toBe(false);
    expect(near(straggler[0].to, lay.gates[2])).toBe(true);
    // Before she sets off she stands where the song left her.
    expect(near(planAt(straggler, 0), at[2])).toBe(true);
    expect(plan.length).toBeGreaterThan(Math.max(...plan.legs.map((legs) => legs.at(-1).t1)));
    expect(plan.length - Math.max(...plan.legs.map((legs) => legs.at(-1).t1))).toBeCloseTo(HOLD);
  });
  it("is over in a short scene, even with everyone still out", () => {
    const plan = walkPlan(lay, HOMES, [true, true, true]);
    expect(plan.length).toBeGreaterThan(5);
    expect(plan.length).toBeLessThan(20);
  });
  it("faces each cow the way she walks", () => {
    const plan = walkPlan(lay, lay.gates, [false, false, false]);
    const leg = plan.legs[0].at(-1);
    expect(planAt(plan.legs[0], (leg.t0 + leg.t1) / 2).face).toBeCloseTo(faceAlong({ x: leg.to.x - leg.from.x, z: leg.to.z - leg.from.z }));
  });
});
