import { describe, expect, it } from "vitest";
import { CATCH_BEAT, CATCH_MOMENTS, FOUNDING_FISH, RULER_LEAST, catchMoment, fishOf, rulerFor } from "@/rpg/pastimes/fishing";
import { HELD_LARGER, heldHeight, heldScale } from "@/rpg/pastimes/fish-looks";
import { CATCH, catchGoal, cleanFrame, frameRate, FRAME_KINDS } from "@/game/framing";

// After the catch (the owner, 2026-11-30: planning doc fishing-catch-review-2026-11-30 and the canvas "Puttlandia: after
// the catch"): the beat by kind of catch, the board's ruler, the fish held at a little over life size, and the
// camera that faces the citizen holding it up.

describe("the kind of moment a catch is", () => {
  const plain = { id: "plain" };
  it("a repeat, a new one, a rare one, a legendary one", () => {
    expect(catchMoment(plain, false)).toBe("repeat");
    expect(catchMoment(plain, true)).toBe("new");
    expect(catchMoment({ ...plain, rare: true }, true)).toBe("rare");
    expect(catchMoment({ ...plain, rare: true }, false)).toBe("repeat");
    // A legendary one is always its own moment, the first time or the tenth.
    expect(catchMoment({ ...plain, legendary: true }, true)).toBe("legendary");
    expect(catchMoment({ ...plain, legendary: true }, false)).toBe("legendary");
  });
  it("each beat is longer than the one before, and a repeat has none", () => {
    expect(CATCH_MOMENTS.map((m) => CATCH_BEAT[m])).toEqual([0, 1.2, 2, 3]);
  });
});

describe("the measuring board's ruler", () => {
  it("is as long as the water's biggest fish, to the next 10 cm, its legendary aside", () => {
    const water = [
      { id: "a", size: [10, 24] },
      { id: "b", size: [30, 57] },
      { id: "c", size: [80, 190], legendary: true },
    ];
    expect(rulerFor(water, water[0])).toBe(60);
    expect(rulerFor(water, water[1])).toBe(60);
    // The legendary one is measured on a ruler long enough for it.
    expect(rulerFor(water, water[2])).toBe(190);
  });
  it("is never shorter than RULER_LEAST, and copes with nothing", () => {
    expect(rulerFor([{ id: "m", size: [4, 8] }], { id: "m", size: [4, 8] })).toBe(RULER_LEAST);
    expect(rulerFor(null, null)).toBe(RULER_LEAST);
  });
  it("fits every founding fish at the top of its range", () => {
    for (const fish of FOUNDING_FISH) {
      const ruler = rulerFor(fishOf(fish.water), fish);
      expect(fish.size[1], fish.id).toBeLessThanOrEqual(ruler);
    }
  });
});

describe("the fish held up", () => {
  it("is held at HELD_LARGER times its length (a koi stands 0.453 of its length)", () => {
    // A 56.6 cm koi: held 0.85 m long, so 0.385 m tall (it was 0.94 m tall, about 2 m long).
    expect(heldHeight(566)).toBeCloseTo(0.566 * HELD_LARGER * 0.453, 5);
    expect(heldHeight(566, 0.5)).toBeCloseTo(heldHeight(566) * 0.5, 5);
  });
  it("is never smaller than a small fish can be seen, nor taller than a person's reach", () => {
    expect(heldHeight(40)).toBe(0.05);
    expect(heldHeight(5000)).toBe(1.2);
    expect(heldHeight(NaN)).toBe(0.05);
  });
  it("keeps a small fish smaller than a big one, for every founding fish", () => {
    for (const fish of FOUNDING_FISH) {
      const fit = heldScale(fish);
      const [lo, hi] = fish.size;
      expect(heldHeight(lo * 10, fit), fish.id).toBeLessThanOrEqual(heldHeight(hi * 10, fit));
    }
  });
});

describe("the catch camera", () => {
  it("is a framing the cameras keep", () => {
    expect(FRAME_KINDS).toContain("catch");
    expect(cleanFrame({ kind: "catch", from: { x: 1, z: 2 }, look: { x: 1, z: 6 } })).toEqual({ kind: "catch", from: { x: 1, z: 2 }, look: { x: 1, z: 6 }, lift: false, close: false });
    expect(cleanFrame({ kind: "catch", from: { x: 1, z: 2 }, look: { x: 1, z: 6 }, lift: 1 }).lift).toBe(true);
    expect(cleanFrame({ kind: "catch", from: { x: 1 }, look: { x: 1, z: 6 } })).toBeNull();
    expect(frameRate({ kind: "catch" })).toBeGreaterThan(frameRate({ kind: "bank" }));
  });
  it("stands out over the water, in front of the citizen, and looks back at them", () => {
    const at = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; } });
    const pos = at(0, 0, 0);
    const look = at(0, 0, 0);
    // The citizen at the origin, facing +z (out over the water).
    catchGoal({ kind: "catch", from: { x: 0, z: 0 }, look: { x: 0, z: 4 } }, pos, look);
    expect(pos.z).toBeCloseTo(CATCH.out);
    expect(Math.abs(pos.x)).toBeCloseTo(CATCH.side);
    expect(pos.y).toBeCloseTo(CATCH.up);
    // Looking back towards the citizen, aimed low so they sit in the upper part of the picture.
    expect(look.z).toBeLessThan(pos.z);
    expect(look.z).toBeCloseTo(CATCH.lookOut);
    expect(look.y).toBeCloseTo(CATCH.lookY);
    expect(look.y).toBeLessThan(pos.y);
    // With the board up, it looks lower, so the citizen and the fish stand higher in the picture.
    catchGoal({ kind: "catch", from: { x: 0, z: 0 }, look: { x: 0, z: 4 }, lift: true }, pos, look);
    expect(look.y).toBeCloseTo(CATCH.liftY);
    expect(CATCH.liftY).toBeLessThan(CATCH.lookY);
    // On a phone (close), nearer.
    catchGoal({ kind: "catch", from: { x: 0, z: 0 }, look: { x: 0, z: 4 }, close: true }, pos, look);
    expect(pos.z).toBeCloseTo(CATCH.closeOut);
    expect(CATCH.closeOut).toBeLessThan(CATCH.out);
  });
});

describe("the photograph's crop", async () => {
  const { cropTop } = await import("@/game/framing");
  it("is centred, or centred on the catch and kept in the view", () => {
    expect(cropTop(1000, 400)).toBe(300);
    expect(cropTop(1000, 400, 0.3)).toBe(100);
    expect(cropTop(1000, 400, 0.05)).toBe(0);
    expect(cropTop(1000, 400, 0.95)).toBe(600);
    expect(cropTop(1000, 400, NaN)).toBe(300);
  });
});
