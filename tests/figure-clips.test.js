import { describe, expect, it } from "vitest";
import { LOCOMOTION, withLocomotion } from "@/game/figures";

// Polyfork's clips helper replaces its Idle, Walk and Run with whatever list it is given, so a figure asked only for
// the garden's extras stood about in the first of them ("Sitting"), in the air (2026-11-17).
describe("a figure's clips", () => {
  it("always include Idle, Walk and Run ahead of any extras, once each", () => {
    expect(withLocomotion(["Sitting", "Planting"])).toEqual(["Idle", "Walk", "Run", "Sitting", "Planting"]);
    expect(withLocomotion(["Walk", "Sitting"])).toEqual(["Idle", "Walk", "Run", "Sitting"]);
    expect(withLocomotion(["Sitting"]).slice(0, 3)).toEqual(LOCOMOTION);
  });

  it("asks for nothing extra when there are no extras (the helper's own defaults)", () => {
    expect(withLocomotion(null)).toBeNull();
    expect(withLocomotion([])).toBeNull();
  });
});
