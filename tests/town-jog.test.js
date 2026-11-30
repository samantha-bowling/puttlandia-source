// Getting about Puttington (owner, 2026-11-16): a long walk to a door picked by name breaks into a jog, easing in and
// out; a walk tapped on the ground stays a stroll (`walkPace` in src/game/town.js).
import { expect, it } from "vitest";
import { walkPace } from "@/game/town";

const STROLL = 3.4;

it("strolls unless the walk is a long one to a door picked by name", () => {
  expect(walkPace(10, 20, false)).toBe(STROLL);
});

it("jogs at a bit over twice the stroll in the middle of the walk", () => {
  expect(walkPace(10, 40, true)).toBeCloseTo(STROLL * 2.2);
});

it("eases in from the first step and out before the door", () => {
  expect(walkPace(0, 40, true)).toBe(STROLL);
  expect(walkPace(1.5, 40, true)).toBeCloseTo(STROLL * 1.6);
  expect(walkPace(10, 1.5, true)).toBeCloseTo(STROLL * 1.6);
  expect(walkPace(10, 0, true)).toBe(STROLL);
});

it("brings the longest walk in town, the far side of the Big Loop to a shop (about 70 m), to about ten seconds", () => {
  let walked = 0;
  let time = 0;
  const total = 70;
  while (walked < total) {
    const dt = 1 / 60;
    walked += walkPace(walked, total - walked, true) * dt;
    time += dt;
  }
  expect(time).toBeLessThan(11);
  expect(time).toBeGreaterThan(8);
});
