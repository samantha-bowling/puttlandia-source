import { describe, expect, it } from "vitest";
import { roomForLocks } from "../src/game/overworld/lock-room";

// A straight canal along x: s from its start at x = 0 (positive) or from its end at x = 100 (negative).
const where = (entry) => {
  const s = entry.params.s;
  return { x: s < 0 ? 100 + s : s, z: entry.z ?? 0 };
};
const lengthOf = (entry) => entry.length ?? 10;
const lock = (id, s, extra = {}) => ({ id, params: { s }, ...extra });

describe("room for the waters' locks (2026-11-26)", () => {
  it("leaves a lock that is already clear where it is", () => {
    const [out] = roomForLocks([lock("a", 30)], [lock("story", 80)], { where, lengthOf });
    expect(out.params.s).toBe(30);
  });

  it("walks a lock back up its canal, away from the end it meets the river at, until clear of a story's lock", () => {
    // Meets the river at its end (s counted from the end): back up is towards the start, |s| grows.
    const [out] = roomForLocks([lock("a", -5)], [lock("story", 90)], { where, lengthOf, gap: 2 });
    expect(out.params.s).toBeLessThan(-5);
    expect(Math.abs(where(out).x - 90)).toBeGreaterThanOrEqual(10 + 2);
    // Meets it at its start: |s| grows the other way.
    const [other] = roomForLocks([lock("b", 5)], [lock("story", 10)], { where, lengthOf, gap: 2 });
    expect(other.params.s).toBeGreaterThan(5);
    expect(Math.abs(where(other).x - 10)).toBeGreaterThanOrEqual(12);
  });

  it("never moves the story's own lock, and keeps the waters' locks clear of one another too", () => {
    const story = lock("story", 50);
    const out = roomForLocks([lock("a", 45), lock("b", 47)], [story], { where, lengthOf, gap: 2 });
    expect(story.params.s).toBe(50);
    const xs = [50, ...out.map((entry) => where(entry).x)];
    for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) expect(Math.abs(xs[i] - xs[j])).toBeGreaterThanOrEqual(12);
  });

  it("steps out of the wide water where its canal meets the river, and gives up past `most` without moving", () => {
    const [out] = roomForLocks([lock("a", 2)], [], { where, lengthOf, wideAt: (entry) => entry.params.s < 9 });
    expect(out.params.s).toBe(9);
    const [stuck] = roomForLocks([lock("a", 2)], [], { where, lengthOf, wideAt: () => true, most: 5 });
    expect(stuck.params.s).toBe(2);
  });

  it("prefers a spot clear of the others in wide water to a crowded one", () => {
    const [out] = roomForLocks([lock("a", 50)], [lock("story", 50)], { where, lengthOf, wideAt: () => true, most: 20 });
    expect(Math.abs(where(out).x - 50)).toBeGreaterThanOrEqual(12);
  });
});
