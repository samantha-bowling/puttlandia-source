// Shaped holes (docs/course-pieces.md, Phase A): pads and their edges, slopes, pipes and turned obstacles, in the
// physics and in the robot's route map. Old holes are covered by tests/golden-holes.test.js, which must not change.
import { describe, expect, it } from "vitest";
import { boundsOf, courseOf, deriveEdges, heightOn, onCourse, padAt } from "@/game/course";
import { PHYS, createWorld, puttWorld, stepWorld } from "@/game/physics";
import { cloneWorld, rateHole, routeCost, routeLine, surveyHole } from "@/game/caddie";

function run(world, ticks = 3000, options) {
  const log = [];
  for (let i = 0; i < ticks && world.moving; i++) for (const event of stepWorld(world, options)) log.push(event.type);
  return log;
}

// An L, centred on the origin: up the left-hand leg, then right along the top to the cup.
//   leg   x -5..-0.5, z -7..7       top   x -0.5..5, z -7..-2.5
const L_HOLE = {
  width: 10,
  length: 14,
  pads: [
    { id: "leg", x: -2.75, z: 0, w: 4.5, d: 14, dir: "n" },
    { id: "top", x: 2.25, z: -4.75, w: 5.5, d: 4.5, dir: "e" },
  ],
  tee: { x: -2.75, z: 5 },
  cup: { x: 3, z: -4.75 },
  walls: [],
  blocks: [],
  water: [],
  obstacles: [],
};

// A terrace: low flat (z 2..7), a slope rising toward the cup (z -2..2), the raised green (z -7..-2) 0.6 m up.
const TERRACE = {
  width: 6,
  length: 14,
  pads: [
    { id: "low", x: 0, z: 4.5, w: 6, d: 5, y: 0 },
    { id: "slope", x: 0, z: 0, w: 6, d: 4, y: 0.3, tilt: { x: 0, z: -0.15 } },
    { id: "green", x: 0, z: -4.5, w: 6, d: 5, y: 0.6 },
  ],
  tee: { x: 0, z: 5.5 },
  cup: { x: 0, z: -4.5 },
  walls: [],
  blocks: [],
  water: [],
  obstacles: [],
};

describe("pads and edges", () => {
  it("rounds a single pad with four edges", () => {
    expect(deriveEdges([{ x: 0, z: 0, w: 4, d: 6, minX: -2, maxX: 2, minZ: -3, maxZ: 3, y: 0, tilt: null }])).toHaveLength(4);
  });

  it("joins an L's two pads and leaves the rest of their sides as edges", () => {
    const { edges } = courseOf(L_HOLE);
    expect(edges).toHaveLength(7);
    // The leg's right-hand side is open where the top joins it, walled below that.
    const right = edges.filter((edge) => edge.x1 === -0.5 && edge.x2 === -0.5);
    expect(right).toHaveLength(1);
    expect(Math.min(right[0].z1, right[0].z2)).toBe(-2.5);
    expect(Math.max(right[0].z1, right[0].z2)).toBe(7);
  });

  it("joins a slope to the flats at its two ends, and walls its sides", () => {
    const { edges } = courseOf(TERRACE);
    expect(edges.some((edge) => edge.step)).toBe(false);
    expect(edges.some((edge) => edge.z1 === 2 && edge.z2 === 2)).toBe(false);
    expect(edges.some((edge) => edge.z1 === -2 && edge.z2 === -2)).toBe(false);
    const slope = courseOf(TERRACE).pads[1];
    expect(heightOn(slope, 0, 2)).toBeCloseTo(0);
    expect(heightOn(slope, 0, -2)).toBeCloseTo(0.6);
  });

  it("walls a step between pads at different heights, once", () => {
    const pads = [
      { id: "a", x: 0, z: 2, w: 4, d: 4, y: 0 },
      { id: "b", x: 0, z: -2, w: 4, d: 4, y: 0.5 },
    ];
    const edges = courseOf({ width: 4, length: 8, pads }).edges;
    expect(edges.filter((edge) => edge.step)).toHaveLength(1);
    expect(edges).toHaveLength(7);
  });

  it("knows what is on the course", () => {
    const course = courseOf(L_HOLE);
    expect(padAt(course, 3, 3)).toBe(null);
    expect(onCourse(course, -2.75, 0, 0.3)).toBe(true);
    expect(onCourse(course, 3, 3, 0.3)).toBe(false);
    expect(onCourse(course, -0.7, 2, 0.3)).toBe(false);
    expect(boundsOf(L_HOLE.pads)).toEqual({ width: 10, length: 14, cx: 0, cz: 0 });
  });
});

describe("the physics on a shaped hole", () => {
  it("keeps a ball off the ground the L does not cover", () => {
    const world = createWorld(L_HOLE);
    puttWorld(world, PHYS.maxPuttSpeed, 0);
    const log = run(world);
    expect(log).toContain("wall");
    expect(world.ball.x).toBeLessThanOrEqual(-0.5 - PHYS.wallInset + 1e-9);
  });

  it("stops a ball in the air at an edge, too", () => {
    const world = createWorld(L_HOLE);
    puttWorld(world, PHYS.maxPuttSpeed, 0);
    world.ball.air = 400;
    for (let i = 0; i < 60; i++) {
      stepWorld(world);
      expect(world.ball.x).toBeLessThanOrEqual(-0.5 - PHYS.wallInset + 1e-9);
    }
  });

  it("lets the ball round the corner", () => {
    const world = createWorld(L_HOLE);
    world.ball.x = -2.75;
    world.ball.z = -4.75;
    puttWorld(world, 0.2, 0);
    run(world);
    expect(world.ball.x).toBeGreaterThan(1);
  });

  it("rolls a weak putt back down a slope, and lets a firm one up it", () => {
    const weak = createWorld(TERRACE);
    puttWorld(weak, 0, -0.09);
    run(weak);
    expect(weak.moving).toBe(false);
    expect(weak.ball.z).toBeGreaterThan(2);

    const firm = createWorld(TERRACE);
    puttWorld(firm, 0, -0.3);
    run(firm);
    expect(firm.ball.z).toBeLessThan(-2);
  });

  it("curls a slow putt across a sidehill toward the low side", () => {
    const side = { ...TERRACE, pads: [{ id: "side", x: 0, z: 0, w: 6, d: 14, y: 0.3, tilt: { x: 0.08, z: 0 } }] };
    const flat = { ...TERRACE, pads: [{ id: "flat", x: 0, z: 0, w: 6, d: 14 }] };
    const roll = (hole) => {
      const world = createWorld(hole);
      puttWorld(world, 0, -0.12);
      run(world);
      return world.ball.x;
    };
    expect(roll(flat)).toBeCloseTo(0, 6);
    expect(roll(side)).toBeLessThan(-0.4);
  });

  it("never lets a ball roll for ever on a slope", () => {
    const bowl = {
      ...TERRACE,
      pads: [
        { id: "a", x: 0, z: 3.5, w: 6, d: 7, y: 0.35, tilt: { x: 0, z: 0.1 } },
        { id: "b", x: 0, z: -3.5, w: 6, d: 7, y: 0.35, tilt: { x: 0, z: -0.1 } },
      ],
    };
    const world = createWorld(bowl);
    puttWorld(world, 0, -0.05);
    run(world, 5000);
    expect(world.moving).toBe(false);
  });

  it("carries the ball through a pipe", () => {
    const hole = { ...TERRACE, pads: [{ id: "flat", x: 0, z: 0, w: 6, d: 14 }], pipes: [{ in: { x: 0, z: 3 }, out: { x: 2, z: -3 }, dir: { x: 0, z: -1 }, delay: 30 }] };
    const world = createWorld(hole);
    puttWorld(world, 0, -0.1);
    const log = [];
    let hidden = 0;
    for (let i = 0; i < 2000 && world.moving; i++) {
      for (const event of stepWorld(world)) log.push(event.type);
      if (world.ball.pipe) hidden += 1;
    }
    expect(log).toContain("pipe-in");
    expect(log).toContain("pipe-out");
    expect(hidden).toBeGreaterThanOrEqual(29);
    expect(world.ball.x).toBeCloseTo(2);
    expect(world.ball.z).toBeLessThan(-3.5);
  });

  it("keeps a trial shot's pipe count out of the real world", () => {
    const hole = { ...TERRACE, pads: [{ id: "flat", x: 0, z: 0, w: 6, d: 14 }], pipes: [{ in: { x: 0, z: 5 }, out: { x: 2, z: -3 }, dir: { x: 0, z: -1 }, delay: 30 }] };
    const world = createWorld(hole);
    puttWorld(world, 0, -0.1);
    for (let i = 0; i < 20 && !world.ball.pipe; i++) stepWorld(world);
    const ticks = world.ball.pipe.ticks;
    const trial = cloneWorld(world);
    for (let i = 0; i < 10; i++) stepWorld(trial);
    expect(world.ball.pipe.ticks).toBe(ticks);
  });

  it("turns a windmill's tunnel and a bumper's beat", () => {
    const base = { width: 10, length: 10, tee: { x: -4, z: 0 }, cup: { x: 4, z: 4 }, walls: [], blocks: [], water: [] };
    const across = (axis) => {
      const world = createWorld({ ...base, obstacles: [{ id: "m", type: "windmill", x: 0, z: 0, ...(axis ? { axis } : {}) }] });
      puttWorld(world, 0.2, 0);
      run(world, 3000, { animate: false });
      return world.ball.x;
    };
    expect(across("x")).toBeGreaterThan(1);
    expect(across()).toBeLessThan(0);

    const world = createWorld({ ...base, obstacles: [{ id: "b", type: "bumper", x: 2, z: 0, axis: "z", speed: 1 }] });
    for (let i = 0; i < 90; i++) stepWorld(world);
    expect(world.obstacles[0].x).toBe(2);
    expect(world.obstacles[0].z).not.toBe(0);
  });
});

describe("the robot on a shaped hole", () => {
  it("finds the way round the L's corner and rates it", () => {
    const line = routeLine(L_HOLE);
    expect(line.every((point) => onCourse(courseOf(L_HOLE), point.x, point.z, 0.3) || point === line[0])).toBe(true);
    const verdict = rateHole(L_HOLE);
    expect(verdict.ok).toBe(true);
    expect(verdict.legs).toBeGreaterThanOrEqual(2);
  });

  it("climbs a terrace and rates it", () => {
    const verdict = rateHole(TERRACE);
    expect(verdict.ok).toBe(true);
    expect(verdict.par).toBeGreaterThanOrEqual(2);
  });

  it("charges for the climb", () => {
    const flat = { ...TERRACE, pads: TERRACE.pads.map((pad) => ({ ...pad, y: 0, tilt: undefined })) };
    expect(routeCost(surveyHole(TERRACE), 0, 5.5)).toBeGreaterThan(routeCost(surveyHole(flat), 0, 5.5));
  });

  it("takes a pipe when the pipe is the only way", () => {
    // A wall right across: the pipe under it is the only way to the cup.
    const hole = {
      width: 6,
      length: 14,
      pads: [{ id: "flat", x: 0, z: 0, w: 6, d: 14 }],
      pipes: [{ in: { x: 1.5, z: 2 }, out: { x: -1.5, z: -2 }, dir: { x: 0, z: -1 }, delay: 24 }],
      walls: [{ x1: -3, z1: 0, x2: 3, z2: 0 }],
      tee: { x: 0, z: 5.5 },
      cup: { x: 0, z: -5 },
      blocks: [],
      water: [],
      obstacles: [],
    };
    expect(routeCost(surveyHole({ ...hole, pipes: [] }), 0, 5.5)).toBeGreaterThan(1e8);
    expect(routeCost(surveyHole(hole), 0, 5.5)).toBeLessThan(1e8);
    expect(rateHole(hole).ok).toBe(true);
  });

  it("gives the same verdict every time", () => {
    expect(rateHole(L_HOLE)).toEqual(rateHole({ ...L_HOLE }));
  });
});
