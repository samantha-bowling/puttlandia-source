// The drawing of shaped holes (src/game/hole/shaped.js): the one pure part, the playing surface's height, which
// the ball, tee, cup, obstacles and camera all stand on. The scene itself is checked in tests/engines.test.js.
import { describe, expect, it } from "vitest";
import { surfaceOf } from "@/game/hole/shaped";

describe("the playing surface", () => {
  it("is flat at 0 on a hole without pads, as the old lane always was", () => {
    const at = surfaceOf({ width: 8, length: 20 });
    expect(at(0, 0)).toBe(0);
    expect(at(3, -9)).toBe(0);
  });

  it("is each pad's own height, tilt and all, and 0 off the turf", () => {
    const hole = {
      width: 12,
      length: 6,
      pads: [
        { id: "a", x: -3, z: 0, w: 6, d: 6, y: 0 },
        { id: "b", x: 3, z: 0, w: 6, d: 6, y: 0.3, tilt: { x: 0.1, z: 0 } },
      ],
    };
    const at = surfaceOf(hole);
    expect(at(-3, 1)).toBe(0);
    expect(at(3, 0)).toBeCloseTo(0.3, 9);
    expect(at(5, 2)).toBeCloseTo(0.5, 9);
    expect(at(20, 20)).toBe(0);
  });
});

describe("the tells of timed mechanisms (src/game/hole/devices.js)", () => {
  it("agrees with the physics on when a thing is on", async () => {
    const { tellOf } = await import("@/game/hole/devices");
    const { isOn } = await import("@/game/mechanisms");
    const timed = { period: 4, share: 0.4, phase: 0.1 };
    for (let tick = 0; tick < 1000; tick++) {
      const time = tick * 0.016;
      expect(tellOf(timed, time).on).toBe(isOn(timed, time));
    }
  });

  it("builds over the last second before each change, and is quiet otherwise", async () => {
    const { tellOf, TELL_LEAD } = await import("@/game/hole/devices");
    const timed = { period: 6, share: 0.5 };
    // On from 0 to 3 s, off from 3 to 6 s.
    expect(tellOf(timed, 1).warn).toBe(0);
    expect(tellOf(timed, 3 - TELL_LEAD / 2).warn).toBeCloseTo(0.5, 6);
    expect(tellOf(timed, 4).warn).toBe(0);
    expect(tellOf(timed, 6 - 0.1).warn).toBeCloseTo(0.9, 6);
  });

  it("puts a launcher's landing ring where its throw carries the ball", async () => {
    const { landingOf } = await import("@/game/hole/devices");
    expect(landingOf({ x: 1, z: 2, throw: { x: 0, z: -0.2 }, air: 30 })).toEqual({ x: 1, z: -4 });
  });
});
