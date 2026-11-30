import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createWorld, stepWorld } from "@/game/physics";
import { ROLL_LIMIT_TICKS, safetyStop } from "@/game/safety-stop";

// The review of 2026-11-25 (G1) found booked holes where a ball out of a pipe bounces between an obstacle and a wall
// for ever. DAILY-2029-04-18's pipe 0 sends it dead square at a flamingo with a planter behind.
function trapHole() {
  const book = JSON.parse(readFileSync("src/game/hole-book/days-2029-04.json", "utf8"));
  return Object.values(book.holes)
    .flat()
    .find((hole) => hole && hole.seed === "DAILY-2029-04-18");
}

function throughPipe(hole) {
  const world = createWorld(hole);
  world.moving = true;
  world.strokes = 1;
  world.ball.pipe = { index: 0, ticks: 1, speed: 0.3 };
  return world;
}

// The engine's own loop, without a renderer: count the ticks rolling, stop at the limit.
function roll(world, { stop }) {
  let rolling = 0;
  for (let t = 0; t < ROLL_LIMIT_TICKS * 3; t++) {
    const was = world.moving;
    rolling = was ? rolling + 1 : 0;
    if (stop && was && rolling >= ROLL_LIMIT_TICKS) safetyStop(world);
    stepWorld(world);
    if (!world.moving || world.sunk) return t + 1;
  }
  return null;
}

describe("the safety stop", () => {
  it("is needed: without it the trapped ball is still rolling long past the limit", () => {
    const world = throughPipe(trapHole());
    expect(roll(world, { stop: false })).toBe(null);
  });

  it("brings the trapped ball to rest just after the limit, on the turf, with the stroke kept", () => {
    const world = throughPipe(trapHole());
    const ticks = roll(world, { stop: true });
    expect(ticks).toBeGreaterThanOrEqual(ROLL_LIMIT_TICKS);
    expect(ticks).toBeLessThanOrEqual(ROLL_LIMIT_TICKS + 2);
    expect(world.moving).toBe(false);
    expect(world.ball.pipe).toBeFalsy();
    expect(world.ball.vx).toBe(0);
    expect(world.ball.vz).toBe(0);
    expect(Number.isFinite(world.ball.x) && Number.isFinite(world.ball.z)).toBe(true);
    expect(world.strokes).toBe(1);
  });

  it("leaves a ball in a pipe, in the air or at rest alone", () => {
    const world = throughPipe(trapHole());
    world.ball.pipe = { index: 0, ticks: 5, speed: 0.3 };
    expect(safetyStop(world)).toBe(false);
    world.ball.pipe = null;
    world.ball.air = 0.2;
    expect(safetyStop(world)).toBe(false);
    world.ball.air = 0;
    world.moving = false;
    expect(safetyStop(world)).toBe(false);
  });

  it("is longer than any roll the robot rates", () => {
    const caddie = readFileSync("src/game/caddie.js", "utf8");
    const limit = Number(caddie.match(/export function roll\([^)]*\) \{[^}]*tick < (\d+)/)?.[1]);
    expect(limit).toBeGreaterThan(0);
    expect(ROLL_LIMIT_TICKS).toBeGreaterThan(limit);
  });
});

describe("the safety stop over the cup", () => {
  it("drops a ball that is over the cup into it, never leaves it resting there", () => {
    const hole = trapHole();
    const world = createWorld(hole);
    world.moving = true;
    world.strokes = 1;
    world.ball.x = hole.cup.x + 0.1;
    world.ball.z = hole.cup.z;
    world.ball.vx = 0.6;
    world.ball.vz = 0;
    expect(safetyStop(world)).toBe(true);
    stepWorld(world);
    expect(world.sunk).toBe(true);
  });
});

describe("the engine", () => {
  it("calls the safety stop from its tick", () => {
    const engine = readFileSync("src/game/engine.js", "utf8");
    expect(engine).toMatch(/rollTicks >= ROLL_LIMIT_TICKS\) safetyStop\(world\)/);
  });
});
