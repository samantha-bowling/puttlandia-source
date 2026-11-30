// Mechanisms (src/game/mechanisms.js): what each does to the ball, that it keeps time the same on every run, and
// that the robot can play holes with them. docs/themed-challenges.md.
import { describe, expect, it } from "vitest";
import { cyclePart, isOn, spinnerAt } from "@/game/mechanisms";
import { PHYS, createWorld, puttWorld, stepWorld } from "@/game/physics";
import { cloneWorld, rateHole } from "@/game/caddie";

// An open lane, 6 wide and 20 long, tee at the bottom, cup at the top.
const lane = (more = {}) => ({ width: 6, length: 20, tee: { x: 0, z: 8 }, cup: { x: 0, z: -8.5 }, walls: [], blocks: [], water: [], obstacles: [], ...more });

function roll(hole, vx, vz, { ticks = 4000, from } = {}) {
  const world = createWorld(hole);
  if (from) Object.assign(world.ball, from);
  puttWorld(world, vx, vz);
  const events = [];
  for (let i = 0; i < ticks && world.moving; i++) for (const e of stepWorld(world)) events.push(e.type);
  return { world, events };
}

describe("the clock", () => {
  it("tells a timed thing's moment by arithmetic alone", () => {
    expect(cyclePart({ period: 2 }, 3)).toBeCloseTo(0.5, 12);
    expect(cyclePart({ period: 2, phase: 0.25 }, 3)).toBeCloseTo(0.75, 12);
    expect(isOn({ period: 2, share: 0.4 }, 0.5)).toBe(true);
    expect(isOn({ period: 2, share: 0.4 }, 1)).toBe(false);
    expect(isOn(undefined, 1)).toBe(true);
  });
});

describe("drives", () => {
  it("a conveyor carries a resting ball off its end, at its own speed", () => {
    const belt = { kind: "conveyor", x: 0, z: 0, w: 6, d: 6, drift: { x: 0.05, z: 0 } };
    const { world } = roll(lane({ mechanisms: [belt] }), 0, -0.016, { from: { x: 0, z: 2.5 } });
    expect(world.moving).toBe(false);
    expect(world.ball.x).toBeGreaterThan(2);
  });

  it("a current pushes one way, then the other, on its cycle", () => {
    const current = { kind: "current", x: 0, z: 0, w: 6, d: 20, drift: { x: 0.02, z: 0 }, period: 4 };
    const xs = [];
    for (const wait of [0, 125]) {
      const world = createWorld(lane({ mechanisms: [current] }));
      for (let i = 0; i < wait; i++) stepWorld(world);
      puttWorld(world, 0, -0.12);
      for (let i = 0; i < 60; i++) stepWorld(world);
      xs.push(world.ball.x);
    }
    expect(Math.sign(xs[0])).not.toBe(Math.sign(xs[1]));
  });

  it("a gust blows only while it blows, and blows a flying ball too", () => {
    const gust = { kind: "wind", x: 0, z: 0, w: 6, d: 20, drift: { x: 0.03, z: 0 }, period: 4, share: 0.5 };
    const blown = createWorld(lane({ mechanisms: [gust] }));
    puttWorld(blown, 0, -0.1);
    blown.ball.air = 30;
    for (let i = 0; i < 30; i++) stepWorld(blown);
    expect(blown.ball.x).toBeGreaterThan(0.05);
    // Three-quarters of the way round its cycle, it is still.
    const calm = createWorld(lane({ mechanisms: [gust] }));
    for (let i = 0; i < 188; i++) stepWorld(calm);
    puttWorld(calm, 0, -0.1);
    for (let i = 0; i < 20; i++) stepWorld(calm);
    expect(calm.ball.x).toBe(0);
  });

  it("a magnet bends a passing ball toward it", () => {
    const magnet = { kind: "attractor", x: 2, z: 0, reach: 3, pull: 0.004 };
    const { world } = roll(lane({ mechanisms: [magnet] }), 0, -0.2, { ticks: 90 });
    expect(world.ball.x).toBeGreaterThan(0.15);
  });
});

describe("every ball comes to rest", () => {
  it("on a gentle sidehill, even with a magnet steering it off the rail", () => {
    const hole = lane({ pads: [{ id: "side", x: 0, z: 0, w: 6, d: 20, y: 0.3, tilt: { x: 0.035, z: 0 } }], mechanisms: [{ kind: "attractor", x: -2.4, z: 0, reach: 3, pull: 0.0034 }] });
    for (const [vx, vz] of [[0.05, -0.1], [-0.08, -0.05], [0.02, 0.04]]) {
      const world = createWorld(hole);
      world.ball.z = 1;
      puttWorld(world, vx, vz);
      for (let i = 0; i < 1500 && world.moving; i++) stepWorld(world);
      expect(world.moving).toBe(false);
    }
  });
});

describe("surfaces", () => {
  const putt = (surface) => roll(lane({ mechanisms: surface ? [surface] : [] }), 0, -0.16).world.ball.z;
  it("slick ground lets a ball run further, sticky ground stops it short", () => {
    const area = { x: 0, z: 0, w: 6, d: 20 };
    const plain = putt(null);
    expect(putt({ kind: "surface", ...area, friction: 0.99 })).toBeLessThan(plain - 3);
    expect(putt({ kind: "surface", ...area, friction: 0.94 })).toBeGreaterThan(plain + 2);
  });

  it("raked gravel lets a ball run along the grain and stops it across", () => {
    const rake = { kind: "surface", x: 0, z: 0, w: 6, d: 20, friction: PHYS.friction, grain: { x: 0, z: 1 }, across: 0.9 };
    const along = roll(lane({ mechanisms: [rake] }), 0, -0.12).world;
    const across = roll(lane({ mechanisms: [rake] }), 0.12, 0, { from: { x: -2.5, z: 0 } }).world;
    expect(8 - along.ball.z).toBeGreaterThan(4);
    expect(across.ball.x + 2.5).toBeLessThan(1.5);
  });
});

describe("timed walls and ponds, and cushions", () => {
  it("a phantom wall stops a ball while it stands, and lets it through while it is gone", () => {
    const wall = { x1: -3, z1: 0, x2: 3, z2: 0, timed: { period: 6, share: 0.5 } };
    const standing = roll(lane({ walls: [wall] }), 0, -0.2).world;
    expect(standing.ball.z).toBeGreaterThan(0);
    const gone = createWorld(lane({ walls: [wall] }));
    for (let i = 0; i < 200; i++) stepWorld(gone);
    puttWorld(gone, 0, -0.2);
    for (let i = 0; i < 4000 && gone.moving; i++) stepWorld(gone);
    expect(gone.ball.z).toBeLessThan(0);
  });

  it("the tide only wets a ball while it is in", () => {
    const tide = { x: 0, z: 0, w: 6, d: 3, timed: { period: 6, share: 0.5 } };
    expect(roll(lane({ water: [tide] }), 0, -0.3).events).toContain("water");
    // Out from three seconds to six: a firm putt is across and gone before it turns.
    const out = createWorld(lane({ water: [tide] }));
    for (let i = 0; i < 190; i++) stepWorld(out);
    puttWorld(out, 0, -0.3);
    const events = [];
    for (let i = 0; i < 4000 && out.moving; i++) for (const e of stepWorld(out)) events.push(e.type);
    expect(events).not.toContain("water");
  });

  it("a marshmallow bank keeps less of the ball's speed than a board, taffy more", () => {
    const bank = (k) => {
      const wall = { x1: -3, z1: 0, x2: 3, z2: 0, ...(k === undefined ? {} : { k }) };
      const world = createWorld(lane({ walls: [wall] }));
      world.ball.z = 2;
      puttWorld(world, 0, -0.2);
      for (let i = 0; i < 40; i++) stepWorld(world);
      return world.ball.vz;
    };
    const board = bank();
    expect(bank(0.4)).toBeLessThan(board);
    expect(bank(1.15)).toBeGreaterThan(board);
  });
});

describe("the geyser", () => {
  const geyser = { kind: "launcher", x: 0, z: 2, r: 0.7, throw: { x: 0, z: -0.25 }, air: 40, period: 3, share: 0.3 };
  const pool = { x: 0, z: -1, w: 6, d: 4 };

  it("throws a ball over the pool when it erupts under it", () => {
    const world = createWorld(lane({ mechanisms: [geyser], water: [pool] }));
    world.ball.z = 4;
    puttWorld(world, 0, -0.06);
    const events = [];
    for (let i = 0; i < 4000 && world.moving; i++) for (const e of stepWorld(world)) events.push(e.type);
    expect(events).toContain("launch");
    expect(events).not.toContain("water");
    expect(world.ball.z).toBeLessThan(-3);
  });

  it("does nothing while it is quiet: a slow ball rolls on into the pool", () => {
    const world = createWorld(lane({ mechanisms: [geyser], water: [pool] }));
    for (let i = 0; i < 70; i++) stepWorld(world);
    world.ball.z = 3.2;
    puttWorld(world, 0, -0.08);
    const events = [];
    for (let i = 0; i < 4000 && world.moving; i++) for (const e of stepWorld(world)) events.push(e.type);
    expect(events).not.toContain("launch");
    expect(events).toContain("water");
  });

  it("keeps time in a copy of the world exactly as in the world", () => {
    const world = createWorld(lane({ mechanisms: [geyser], water: [pool] }));
    for (let i = 0; i < 37; i++) stepWorld(world);
    const copy = cloneWorld(world);
    puttWorld(world, 0, -0.1);
    puttWorld(copy, 0, -0.1);
    for (let i = 0; i < 300; i++) {
      stepWorld(world);
      stepWorld(copy);
    }
    expect(copy.ball).toEqual(world.ball);
  });
});

describe("the robot", () => {
  it("plays a hole with a conveyor and a phantom wall, and every round finishes", () => {
    const hole = lane({
      mechanisms: [{ kind: "conveyor", x: 0, z: 3, w: 6, d: 3, drift: { x: 0.03, z: 0 } }],
      walls: [{ x1: -3, z1: -2, x2: 1.2, z2: -2, timed: { period: 5, share: 0.5 } }],
    });
    const verdict = rateHole(hole);
    expect(verdict.ok).toBe(true);
    expect(verdict.par).toBeGreaterThanOrEqual(2);
  });

  it("plays a geyser hole, and the geyser makes it easier than the dry way round", () => {
    // A pool across most of the lane, a dry channel on the right, a geyser in front of the pool.
    const pool = { x: -1.3, z: -1, w: 3.4, d: 4 };
    const withGeyser = lane({ water: [pool], mechanisms: [{ kind: "launcher", x: -1.3, z: 2.2, r: 0.7, throw: { x: 0, z: -0.25 }, air: 40, period: 3, share: 0.3 }] });
    const dryWay = lane({ water: [pool] });
    const a = rateHole(withGeyser);
    const b = rateHole(dryWay);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(a.average).toBeLessThanOrEqual(b.average);
  }, 120000);
});

describe("things that move", () => {
  it("a tumbleweed rolls across the lane and back, and bounces the ball", () => {
    const weed = { kind: "rover", path: [{ x: -2.2, z: 0 }, { x: 2.2, z: 0 }], radius: 0.6, period: 4 };
    const hit = [];
    for (const wait of [0, 62, 125, 187]) {
      const world = createWorld(lane({ mechanisms: [weed] }));
      for (let i = 0; i < wait; i++) stepWorld(world);
      world.ball.z = 3;
      puttWorld(world, 0, -0.12);
      const events = [];
      for (let i = 0; i < 4000 && world.moving; i++) for (const e of stepWorld(world)) events.push(e.type);
      hit.push(events.includes("hit"));
    }
    // Sometimes it is in the way, sometimes not.
    expect(hit).toContain(true);
    expect(hit).toContain(false);
  });

  it("a cog's arm sweeps the ball aside, and lets it through between sweeps", () => {
    const cog = { kind: "spinner", x: 0, z: 0, arm: 2.4, arms: 2, period: 6 };
    const outcomes = new Set();
    for (let wait = 0; wait < 190; wait += 10) {
      const world = createWorld(lane({ mechanisms: [cog] }));
      for (let i = 0; i < wait; i++) stepWorld(world);
      // Off the pivot, where the bar is only some of the time.
      world.ball.x = 1.6;
      world.ball.z = 3;
      puttWorld(world, 0, -0.3);
      const events = [];
      for (let i = 0; i < 4000 && world.moving; i++) for (const e of stepWorld(world)) events.push(e.type);
      outcomes.add(events.includes("hit") ? "swept" : "through");
    }
    expect([...outcomes].sort()).toEqual(["swept", "through"]);
  });

  it("turns by a table that keeps the arm its length all the way round, and comes back where it began", () => {
    const cog = { kind: "spinner", x: 1, z: 2, arm: 1.5, arms: 1, period: 1 };
    for (let t = 0; t < 1; t += 0.0137) {
      const { tip } = spinnerAt(cog, t);
      expect(Math.sqrt((tip.x - 1) * (tip.x - 1) + (tip.z - 2) * (tip.z - 2))).toBeCloseTo(1.5, 12);
    }
    expect(spinnerAt(cog, 0).tip.x).toBe(spinnerAt(cog, 1).tip.x);
    // A quarter turn on is exactly a quarter turn round.
    const quarter = spinnerAt(cog, 0.25).d;
    expect(quarter.x).toBeCloseTo(0, 12);
    expect(quarter.z).toBeCloseTo(1, 12);
  });

  it("the robot plays round a turning cog", () => {
    expect(rateHole(lane({ mechanisms: [{ kind: "spinner", x: 0, z: 0, arm: 2.4, arms: 2, period: 4 }] })).ok).toBe(true);
  }, 120000);
});
