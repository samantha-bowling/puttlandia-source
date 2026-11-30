// The hero hazards of generator version 4 (src/game/hazards.js): each one, putted into, does what its card on the
// owner's canvas says.
import { describe, expect, it } from "vitest";
import { buildHazard, withHazard, HAZARD_KINDS } from "@/game/hazards";
import { createWorld, puttWorld, stepWorld } from "@/game/physics";
import { pendulumAt } from "@/game/mechanisms";

const lane = (extra = {}) => ({
  seed: "HAZARD-TEST",
  width: 6.5,
  length: 22,
  tee: { x: 0, z: 9 },
  cup: { x: 0, z: -9.5 },
  walls: [],
  blocks: [],
  water: [],
  obstacles: [],
  ...extra,
});

// Putt from (x, z) at (vx, vz), starting `wait` ticks into the world's clock; play until the ball rests or drops.
function putt(hole, { from, vx = 0, vz, wait = 0 }) {
  const world = createWorld(hole);
  if (from) {
    world.ball.x = from.x;
    world.ball.z = from.z;
  }
  for (let i = 0; i < wait; i++) stepWorld(world);
  puttWorld(world, vx, vz);
  const events = [];
  for (let i = 0; i < 3000 && (world.moving || world.ball.pipe) && !world.sunk; i++) events.push(...stepWorld(world));
  return { world, events, kinds: new Set(events.map((e) => e.type)) };
}

describe("hazards: building", () => {
  it("builds every kind in every direction, inside the lane", () => {
    for (const kind of HAZARD_KINDS) {
      for (const dir of ["n", "s", "e", "w"]) {
        const parts = buildHazard({
          kind,
          x: 0,
          z: 0,
          dir,
          lane: 6.5,
          period: 3,
          down: 0.4,
          open: 0.4,
          dry: 1.2,
          side: 1,
          gate: 0.27,
          exit: { x: 0, z: -6, dir: { x: 0, z: -1 } },
          exits: [0, 1, 2].map((i) => ({ x: i - 1, z: -6, dir: { x: 0, z: -1 } })),
        });
        const all = [...parts.blocks, ...parts.water];
        for (const r of all) {
          expect(r.w).toBeGreaterThan(0);
          expect(r.d).toBeGreaterThan(0);
          expect(Math.abs(r.x) + r.w / 2).toBeLessThanOrEqual(4.6);
          expect(Math.abs(r.z) + r.d / 2).toBeLessThanOrEqual(4.6);
        }
      }
    }
  });

  it("uses no trigonometry or randomness", async () => {
    const { readFileSync } = await import("node:fs");
    const text = readFileSync(new URL("../src/game/hazards.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    expect(text).not.toMatch(/Math\.(sin|cos|tan|atan2|hypot|pow|random|exp|log)\b|\*\*/);
  });
});

describe("hazards: playing", () => {
  it("drawbridge: down, a straight putt rolls through the castle; up, the gate turns it back", () => {
    const down = withHazard(lane(), { kind: "drawbridge", x: 0, z: 0, lane: 6.5, period: 1000, down: 0.999, dry: 1.2, side: 1, phase: 0.5 });
    const through = putt(down, { vz: -0.3 });
    expect(through.world.penalties).toBe(0);
    expect(through.world.ball.z).toBeLessThan(-0.9);
    const up = withHazard(lane(), { kind: "drawbridge", x: 0, z: 0, lane: 6.5, period: 1000, down: 0.001, dry: 1.2, side: 1, phase: 0.5 });
    const shut = putt(up, { vz: -0.3 });
    expect(shut.world.penalties).toBe(0);
    expect(shut.world.ball.z).toBeGreaterThan(2.9);
  });

  it("drawbridge: a ball on the deck when the bridge rises is never caught in the moat", () => {
    // Bridge down for the first part of a short cycle, then up: a ball left on the strip plays on.
    const hole = withHazard(lane(), { kind: "drawbridge", x: 0, z: 0, lane: 6.5, period: 2, down: 0.5, dry: 1.2, side: 1, phase: 0.5 });
    const world = createWorld(hole);
    world.ball.x = -0.4;
    world.ball.z = 1.8;
    for (let i = 0; i < 90; i++) stepWorld(world);
    for (let stroke = 0; stroke < 3; stroke++) {
      puttWorld(world, 0, -0.2);
      for (let i = 0; i < 2000 && (world.moving || world.ball.pipe) && !world.sunk; i++) stepWorld(world);
    }
    expect(world.penalties).toBe(0);
    expect(world.ball.z).toBeLessThan(-0.9);
  });

  it("pendulum: a full-power putt never passes through the bob", () => {
    const hole = withHazard(lane(), { kind: "pendulum", x: 0, z: 0, lane: 6.5, period: 2.4 });
    for (let wait = 0; wait < 200; wait += 1) {
      const world = createWorld(hole);
      world.ball.x = 0;
      world.ball.z = 3;
      for (let i = 0; i < wait; i++) stepWorld(world);
      puttWorld(world, 0, -0.46);
      let crossed = false;
      for (let i = 0; i < 400 && world.moving; i++) {
        const before = world.ball.z;
        stepWorld(world);
        const at = pendulumAt(hole.mechanisms[0], world.time);
        // Crossing the bob's line while the bob covers the ball's x is a pass straight through it.
        if (before > 0 && world.ball.z <= 0 && Math.abs(world.ball.x - at.x) < 0.65) crossed = true;
      }
      expect(crossed, `wait ${wait}`).toBe(false);
    }
  });

  it("drawbridge: the dry edge is a way round", () => {
    const up = withHazard(lane(), { kind: "drawbridge", x: 0, z: 0, lane: 6.5, period: 1000, down: 0.001, dry: 1.2, side: 1, phase: 0.5 });
    const round = putt(up, { from: { x: 2.6, z: 5 }, vz: -0.3 });
    expect(round.world.penalties).toBe(0);
    expect(round.world.ball.z).toBeLessThan(-0.9);
  });

  it("frog: open, the ball is swallowed and comes out at the exit; shut, it bounces back", () => {
    const exit = { x: 2, z: -7, dir: { x: 0, z: -1 } };
    const open = withHazard(lane(), { kind: "frog", x: 0, z: 0, lane: 6.5, period: 1000, open: 0.999, exit, phase: 0.5 });
    const fed = putt(open, { vz: -0.25 });
    expect(fed.kinds.has("pipe-in")).toBe(true);
    expect(fed.kinds.has("pipe-out")).toBe(true);
    expect(fed.world.ball.z).toBeLessThan(-6.5);
    const shut = withHazard(lane(), { kind: "frog", x: 0, z: 0, lane: 6.5, period: 1000, open: 0.001, exit, phase: 0.5 });
    const bounced = putt(shut, { vz: -0.25 });
    expect(bounced.kinds.has("pipe-in")).toBe(false);
    expect(bounced.world.ball.z).toBeGreaterThan(1);
  });

  it("tunnels: each door goes to its own exit, every time", () => {
    const exits = [
      { x: -2, z: -7, dir: { x: 0, z: -1 } },
      { x: 0, z: -8, dir: { x: 0, z: -1 } },
      { x: 2, z: 6, dir: { x: 0, z: 1 } },
    ];
    const hole = withHazard(lane(), { kind: "tunnels", x: 0, z: 0, lane: 6.5, exits });
    const doors = [-1.95, 0, 1.95];
    doors.forEach((x, i) => {
      const run = putt(hole, { from: { x, z: 4 }, vz: -0.2 });
      const out = run.events.find((e) => e.type === "pipe-out");
      expect(out?.pipe.out).toEqual({ x: exits[i].x, z: exits[i].z });
    });
  });

  it("loop: firm enough goes round; too soft rolls back out", () => {
    const hole = withHazard(lane(), { kind: "loop", x: 0, z: 0, lane: 6.5, gate: 0.2 });
    const firm = putt(hole, { from: { x: -0.7, z: 5 }, vz: -0.4 });
    expect(firm.kinds.has("pipe-out")).toBe(true);
    expect(firm.world.ball.z).toBeLessThan(-2.2);
    const soft = putt(hole, { from: { x: -0.7, z: 4 }, vz: -0.17 });
    expect(soft.kinds.has("pipe-refused")).toBe(true);
    expect(soft.world.ball.z).toBeGreaterThan(2.2);
  });

  it("turntable: a straight putt across it curls, and the other way when it turns the other way", () => {
    const one = withHazard(lane(), { kind: "turntable", x: 0, z: 0, period: 3 });
    const other = withHazard(lane(), { kind: "turntable", x: 0, z: 0, period: 3, spin: -1 });
    const a = putt(one, { from: { x: 0, z: 4 }, vz: -0.22 });
    const b = putt(other, { from: { x: 0, z: 4 }, vz: -0.22 });
    expect(Math.abs(a.world.ball.x)).toBeGreaterThan(0.3);
    expect(Math.sign(a.world.ball.x)).toBe(-Math.sign(b.world.ball.x));
  });

  it("pendulum: some moments it blocks, some it lets the ball through", () => {
    const hole = withHazard(lane(), { kind: "pendulum", x: 0, z: 0, lane: 6.5, period: 2.4 });
    let through = 0;
    let blocked = 0;
    for (let wait = 0; wait < 150; wait += 6) {
      const run = putt(hole, { from: { x: 0, z: 4 }, vz: -0.3, wait });
      if (run.world.ball.z < -0.5) through += 1;
      else blocked += 1;
    }
    expect(through).toBeGreaterThan(2);
    expect(blocked).toBeGreaterThan(2);
  });
});
