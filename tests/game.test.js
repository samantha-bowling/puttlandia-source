import { describe, expect, it } from "vitest";
import { generateHoleFromSeed, generateWeeklyTourHoles } from "@/lib/holes";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { IMPORT_MAP, POLYFORK_CDN_BASE, THREE_MODULE_URL, THREE_VERSION } from "@/game/cdn";
import { OBSTACLE_MODELS, THEME_SCENERY, assetIdsForHole, resolveParams } from "@/game/asset-manifest";
import { PHYS, createWorld, dragToVelocity, puttWorld, stepWorld } from "@/game/physics";

const theme = SEASONAL_THEMES[0];

function playOut(hole, putts) {
  const world = createWorld(hole);
  const log = [];
  for (const [vx, vz] of putts) {
    puttWorld(world, vx, vz);
    for (let i = 0; i < 2000 && world.moving; i++) {
      for (const event of stepWorld(world)) log.push(event.type);
    }
    if (world.sunk) break;
  }
  return { world, log };
}

describe("seeded content", () => {
  it("builds the identical hole from the same seed", () => {
    const a = generateHoleFromSeed("DAILY-2026-11-05", { theme });
    const b = generateHoleFromSeed("DAILY-2026-11-05", { theme });
    expect(a).toEqual(b);
    expect(generateHoleFromSeed("DAILY-2026-11-06", { theme })).not.toEqual(a);
  });

  it("keeps every obstacle on the turf", () => {
    for (let day = 1; day <= 28; day++) {
      const hole = generateHoleFromSeed(`DAILY-2026-02-${day}`, { theme });
      for (const obs of hole.obstacles) {
        expect(Math.abs(obs.x)).toBeLessThan(hole.width / 2);
        expect(Math.abs(obs.z)).toBeLessThan(hole.length / 2);
      }
    }
  }, 300000); // version 4's holes take longer to make and rate

  it("generates three weekly holes", () => {
    expect(generateWeeklyTourHoles("WEEKLY-2026-W45")).toHaveLength(3);
  });
});

describe("physics", () => {
  const hole = generateHoleFromSeed("DAILY-2026-11-05", { theme });

  it("replays identically for every player", () => {
    const putts = [
      [0.05, -0.4],
      [-0.1, -0.3],
      [0.02, -0.2],
    ];
    const a = playOut(hole, putts);
    const b = playOut(hole, putts);
    expect(a.world.ball).toEqual(b.world.ball);
    expect(a.log).toEqual(b.log);
  });

  it("always brings the ball to rest inside the walls", () => {
    const { world } = playOut(hole, [[0.46, -0.1]]);
    expect(world.moving).toBe(false);
    expect(Math.abs(world.ball.x)).toBeLessThanOrEqual(hole.width / 2 - PHYS.wallInset + 1e-9);
    expect(Math.abs(world.ball.z)).toBeLessThanOrEqual(hole.length / 2 - PHYS.wallInset + 1e-9);
  });

  it("sinks a putt rolled gently at an open cup", () => {
    // An open lane: nothing in it (a version 4 hole has its hero's walls, planters and pipes too).
    const open = { ...hole, obstacles: [], walls: [], blocks: [], water: [], pipes: [], mechanisms: [], tee: { x: 0, z: 0 }, cup: { x: 0, z: -3 } };
    const { world, log } = playOut(open, [[0, -0.12]]);
    expect(world.sunk).toBe(true);
    expect(world.strokes).toBe(1);
    expect(log).toContain("sunk");
  });

  it("ignores a putt too soft to count as a stroke", () => {
    const world = createWorld(hole);
    expect(puttWorld(world, 0.001, 0.001)).toBe(false);
    expect(world.strokes).toBe(0);
  });

  it("keeps a sliding bumper on the course", () => {
    const wide = { ...hole, obstacles: [{ id: "b", type: "bumper", x: hole.width / 2 - 1.2, z: 0, speed: 2 }] };
    const world = createWorld(wide);
    for (let i = 0; i < 600; i++) {
      stepWorld(world);
      expect(Math.abs(world.obstacles[0].x)).toBeLessThanOrEqual(hole.width / 2 - 0.55);
    }
  });

  it("pulling straight back shoots straight up the course", () => {
    const v = dragToVelocity(0, -150);
    expect(v.power).toBe(1);
    expect(v.vx).toBeCloseTo(0);
    expect(v.vz).toBeCloseTo(-PHYS.maxPuttSpeed);
  });
});

describe("asset manifest", () => {
  it("has a Polyfork model for every obstacle in the catalogue", () => {
    for (const obstacle of OBSTACLE_CATALOG) expect(OBSTACLE_MODELS[obstacle.id]?.asset).toBeTruthy();
  });

  it("has scenery for every seasonal theme", () => {
    for (const t of SEASONAL_THEMES) expect(THEME_SCENERY[t.id]?.length).toBeGreaterThan(0);
  });

  it("lists the assets a hole needs, without duplicates", () => {
    const ids = assetIdsForHole(generateHoleFromSeed("DAILY-2026-11-05", { theme }));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("corner-flag-0b43b0");
  });

  it("swaps palette tokens and drops unknown ones", () => {
    expect(resolveParams({ hat: "$wall", size: 2, cap: "$nope" }, { wall: "#f43f5e" })).toEqual({ hat: "#f43f5e", size: 2 });
  });
});

describe("cdn wiring", () => {
  it("points the import map at the same three.js build the engine imports", () => {
    expect(IMPORT_MAP.imports.three).toBe(THREE_MODULE_URL);
    expect(IMPORT_MAP.imports["three/addons/"].endsWith("/")).toBe(true);
    expect(POLYFORK_CDN_BASE).toMatch(/^https:\/\/polyfork\.dev\/c\/[0-9a-f]+\/$/);
  });

  it("serves three.js from the game's own site, the exact release Polyfork expects", () => {
    // public/ is served at the site's root, so /vendor/... is public/vendor/...
    expect(THREE_MODULE_URL).toBe(`/vendor/three-${THREE_VERSION}/three.module.min.js`);
    const dir = join(import.meta.dirname, "..", "public", "vendor", `three-${THREE_VERSION}`);
    const module = readFileSync(join(dir, "three.module.min.js"), "utf8");
    const core = readFileSync(join(dir, "three.core.min.js"), "utf8");
    expect(readFileSync(join(dir, "LICENSE.txt"), "utf8")).toMatch(/MIT License/);
    // The module pulls in the core from beside it, and the core says which release it is.
    expect(module).toContain('from"./three.core.min.js"');
    expect(core).toContain(`"${THREE_VERSION.split(".")[1]}"`);
    // Only one release is kept: an old folder left behind would be a second three.js to drift from.
    expect(readdirSync(join(import.meta.dirname, "..", "public", "vendor")).filter((name) => name.startsWith("three-"))).toEqual([`three-${THREE_VERSION}`]);
  });
});
