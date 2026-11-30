import { describe, expect, it } from "vitest";
import { BACK_PACE, TURN_RATE, slideMove, steerFrame } from "@/game/steer";
import { canStandInTown, isPlaza, nearTownWalks, townNetwork } from "@/game/town-nav";
import { townObstacles } from "@/game/town-layout";

const open = () => true;
const walk = (opts, seconds, fps = 60) => {
  let at = { ...opts.from };
  let facing = opts.facing ?? 0;
  let moved = 0;
  for (let i = 0; i < seconds * fps; i++) {
    const step = steerFrame({ ...opts, from: at, facing, dt: 1 / fps });
    at = { x: step.x, z: step.z };
    facing = step.facing;
    moved += step.moved;
  }
  return { at, facing, moved };
};

describe("walking by a held way (steer.js)", () => {
  it("looking down, walks away from the camera, and diagonally with two keys at the same speed", () => {
    const up = walk({ hold: { side: 0, forward: 1 }, kind: "screen", heading: 0, from: { x: 0, z: 0 }, speed: 3, canStand: open }, 1);
    expect(up.at.z).toBeCloseTo(-3, 1);
    expect(up.at.x).toBeCloseTo(0, 5);
    const slant = walk({ hold: { side: 1, forward: 1 }, kind: "screen", heading: 0, from: { x: 0, z: 0 }, speed: 3, canStand: open }, 1);
    expect(Math.hypot(slant.at.x, slant.at.z)).toBeCloseTo(3, 1);
    expect(slant.at.x).toBeGreaterThan(2);
    expect(slant.at.z).toBeLessThan(-2);
  });

  it("over the shoulder, left and right turn the citizen and down steps back without turning round", () => {
    const turned = walk({ hold: { side: 1, forward: 0 }, kind: "turn", heading: 0, from: { x: 0, z: 0 }, speed: 3, canStand: open }, 0.5);
    expect(turned.moved).toBe(0);
    expect(turned.facing).toBeCloseTo(-TURN_RATE * 0.5, 2);
    const back = walk({ hold: { side: 0, forward: -1 }, kind: "turn", heading: 0, facing: 0, from: { x: 0, z: 0 }, speed: 3, canStand: open }, 1);
    expect(back.facing).toBe(0);
    expect(back.at.z).toBeCloseTo(-3 * BACK_PACE, 1);
  });

  it("slides along a wall pressed at a slant, and stays in a corner pressed into it", () => {
    const wall = (p) => p.z <= 0;
    const along = slideMove({ x: 0, z: -0.01 }, { x: Math.SQRT1_2, z: Math.SQRT1_2 }, 0.1, wall);
    expect(along).not.toBeNull();
    expect(along.x).toBeGreaterThan(0.05);
    expect(along.z).toBeLessThanOrEqual(0);
    const corner = (p) => p.z <= 0 && p.x <= 0;
    const stuck = slideMove({ x: -0.05, z: -0.05 }, { x: Math.SQRT1_2, z: Math.SQRT1_2 }, 0.1, corner) || { x: -0.05, z: -0.05 };
    expect(corner(stuck)).toBe(true);
  });

  it("walks round a post in the way instead of stopping at it", () => {
    const post = (p) => Math.hypot(p.x, p.z + 2) >= 0.8;
    const past = walk({ hold: { side: 0, forward: 1 }, kind: "screen", heading: 0, from: { x: 0, z: 0 }, speed: 3, canStand: post }, 2);
    expect(past.at.z).toBeLessThan(-2.5);
  });

  it("lets someone standing where they cannot stand walk back, but not further away", () => {
    const inside = (p) => p.x <= 0;
    const near = (p) => p.x <= 1;
    expect(slideMove({ x: 0.5, z: 0 }, { x: -1, z: 0 }, 0.1, inside, near)).not.toBeNull();
    const out = slideMove({ x: 0.95, z: 0 }, { x: 1, z: 0 }, 0.1, inside, near);
    expect(out === null || near(out)).toBe(true);
  });
});

describe("held keys in Puttington (owner, 2026-11-24: stuck using WASD over the shoulder)", () => {
  const obstacles = townObstacles();
  const canStand = (p) => canStandInTown(p, obstacles);
  const { nodes, edges } = townNetwork();
  const starts = nodes.filter((n) => !isPlaza(n)).slice(0, 40);

  it("walks on along a path at full pace, where a held key used to stall", () => {
    let slow = 0;
    for (const n of starts) {
      const m = nodes[edges.get(n.id)[0].to];
      const facing = Math.atan2(m.x - n.x, m.z - n.z);
      const run = walk({ hold: { side: 0, forward: 1 }, kind: "turn", heading: facing + Math.PI, facing, from: n, speed: 3.4, canStand, escape: nearTownWalks }, 1);
      if (run.moved < 3) slow++;
    }
    expect(slow).toBe(0);
  });

  it("never leaves the paths, whichever way is held", () => {
    for (const n of starts.slice(0, 12)) {
      for (const heading of [0, 1.3, 2.6, 3.9, 5.2]) {
        const run = walk({ hold: { side: 1, forward: 1 }, kind: "screen", heading, from: n, speed: 3.4, canStand, escape: nearTownWalks }, 2, 30);
        expect(canStand(run.at)).toBe(true);
      }
    }
  });

  it("keeps clear of the fountain and the furniture in the square", () => {
    // From the south side of the fountain, straight at it, for three seconds.
    const run = walk({ hold: { side: 0, forward: 1 }, kind: "screen", heading: 0, from: { x: 0.3, z: 7 }, speed: 3.4, canStand, escape: nearTownWalks }, 3);
    for (const o of obstacles) expect(Math.hypot(run.at.x - o.x, run.at.z - o.z)).toBeGreaterThanOrEqual(o.r);
    expect(run.moved).toBeGreaterThan(3);
  });
});

describe("what is in front (steer.js nearestAhead)", () => {
  it("picks the nearest thing roughly ahead within reach, and nothing behind or out of reach", async () => {
    const { nearestAhead } = await import("@/game/steer");
    // Facing +z.
    const things = [
      { x: 0, z: -2, reach: 3, id: "behind" },
      { x: 0, z: 5, reach: 3, id: "too far" },
      { x: 2.5, z: 1, reach: 3, id: "off to the side" },
      { x: 0.3, z: 2, reach: 3, id: "ahead" },
    ];
    expect(nearestAhead({ x: 0, z: 0 }, 0, things).id).toBe("ahead");
    expect(nearestAhead({ x: 0, z: 0 }, Math.PI, things).id).toBe("behind");
    expect(nearestAhead({ x: 0, z: 0 }, 0, things.slice(0, 2))).toBeNull();
  });

  it("prefers a door to the keeper beside it", async () => {
    const { nearestAhead } = await import("@/game/steer");
    const things = [
      { x: 0.8, z: 2.7, reach: 3.2, id: "keeper" },
      { x: 0, z: 3.3, reach: 4.5, weight: 0.75, id: "door" },
    ];
    expect(nearestAhead({ x: 0, z: 0 }, 0, things).id).toBe("door");
  });
});
