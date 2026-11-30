import { describe, expect, it } from "vitest";
import { MAX_NUDGES, NUDGE, ONE_TAP_POWERS, clampNudges, oneTapShot, powerAt } from "@/game/one-tap";

// One-tap aim and power (src/game/one-tap.js): medium with no nudges is the putt "Putt at the cup" always played.

const ball = { x: 0, z: 6 };
const cup = { x: 0, z: -8 };

describe("oneTapShot", () => {
  it("plays the old one-tap putt at medium on the cup", () => {
    const dist = 14;
    const speed = Math.min(0.44, Math.max(0.18, dist * 0.028 * 1.05));
    const shot = oneTapShot(ball, cup, { factor: powerAt(1).factor, nudges: 0 });
    expect(shot.speed).toBeCloseTo(speed, 10);
    expect(shot.vx).toBeCloseTo(0, 10);
    expect(shot.vz).toBeLessThan(0);
  });

  it("turns right (towards +x, looking up the lane) for a positive nudge, left for a negative one", () => {
    expect(oneTapShot(ball, cup, { nudges: 2 }).vx).toBeGreaterThan(0);
    expect(oneTapShot(ball, cup, { nudges: -2 }).vx).toBeLessThan(0);
    const straight = oneTapShot(ball, cup).angle;
    expect(straight - oneTapShot(ball, cup, { nudges: 3 }).angle).toBeCloseTo(3 * NUDGE, 10);
  });

  it("orders the powers soft < medium < firm wherever there is room, and stays inside the putt's limits", () => {
    for (const far of [{ x: 0, z: 3 }, { x: 0, z: -2 }, { x: 0, z: -30 }]) {
      const [soft, medium, firm] = ONE_TAP_POWERS.map((p) => oneTapShot(ball, far, { factor: p.factor }).speed);
      expect(soft).toBeLessThan(medium);
      expect(firm).toBeGreaterThanOrEqual(medium);
      for (const s of [soft, medium, firm]) {
        expect(s).toBeGreaterThanOrEqual(0.12);
        expect(s).toBeLessThanOrEqual(0.44);
      }
    }
  });

  it("clamps nudges and power choices to what exists", () => {
    expect(clampNudges(99)).toBe(MAX_NUDGES);
    expect(clampNudges(-99)).toBe(-MAX_NUDGES);
    expect(clampNudges("junk")).toBe(0);
    expect(powerAt(7).id).toBe("firm");
    expect(powerAt(-3).id).toBe("soft");
    expect(powerAt(undefined).id).toBe("medium");
  });
});
