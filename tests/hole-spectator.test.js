import { describe, expect, it } from "vitest";
import { getDailyHole } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/i18n";
import { allProvinces, getWorldHole } from "@/lib/world";
import { courseOf as jobCourse } from "@/lib/hole-jobs";
import { courseOf } from "@/game/course";
import { cleanSpectator, offTheCourse, spectatorSpot } from "@/game/hole/spectator";

// The companion beside the tee (Ministry Permits milestone 6, step 6.17): drawing only, and always off the course.
// (The golden-holes test and every hole test are untouched: the spectator is not in the physics at all.)

const at = (y, m, d) => getDeterministicCalendar(new Date(Date.UTC(y, m - 1, d)));
const holes = [...Array.from({ length: 12 }, (_, d) => getDailyHole(at(2026, 11, 1 + d * 3)))];
for (const province of allProvinces().slice(0, 3)) for (const poi of province.pois.slice(0, 2)) holes.push(getWorldHole(poi.id, 2, { courseOf: jobCourse }));

describe("the spectator's spot", () => {
  it("is off every pad, by a clear margin, and faces the cup, on daily and province holes alike", () => {
    let placed = 0;
    for (const hole of holes.filter(Boolean)) {
      const spot = spectatorSpot(hole);
      if (!spot) continue;
      placed += 1;
      expect(offTheCourse(hole, spot.x, spot.z), hole.seed).toBe(true);
      for (const pad of courseOf(hole).pads) {
        const inside = spot.x >= pad.minX - 1 && spot.x <= pad.maxX + 1 && spot.z >= pad.minZ - 1 && spot.z <= pad.maxZ + 1;
        expect(inside, hole.seed).toBe(false);
      }
      const facing = Math.atan2(hole.cup.x - spot.x, hole.cup.z - spot.z);
      expect(spot.ry).toBeCloseTo(facing);
    }
    expect(placed).toBeGreaterThan(holes.length / 2);
  });

  it("keeps off the scenery, and is not drawn when there is nowhere free", () => {
    const hole = holes[0];
    const first = spectatorSpot(hole);
    const second = spectatorSpot(hole, (x, z) => Math.hypot(x - first.x, z - first.z) > 0.5);
    expect(second).not.toEqual(first);
    expect(spectatorSpot(hole, () => false)).toBe(null);
  });
});

describe("the spectator off a shaped hole's plots", () => {
  it("never stands in a garden bed or on the set piece's plot, over every pre-made hole", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    let checked = 0;
    for (const file of readdirSync("src/game/hole-book").filter((name) => name.endsWith(".json"))) {
      const book = JSON.parse(readFileSync(`src/game/hole-book/${file}`, "utf8"));
      for (const hole of Object.values(book.holes || book)) {
        if (!hole?.pads || !(hole.offCourse?.length || hole.setPiece)) continue;
        const spot = spectatorSpot(hole);
        if (!spot) continue;
        checked += 1;
        for (const p of [...(hole.offCourse || []), ...(hole.setPiece ? [hole.setPiece] : [])]) {
          const inside = Math.abs(spot.x - p.x) < p.w / 2 + 0.7 && Math.abs(spot.z - p.z) < p.d / 2 + 0.7;
          expect(inside, `${file} ${hole.seed}`).toBe(false);
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe("the spectator's spec", () => {
  it("is cleaned: an asset, a size, colours; anything else is nothing", () => {
    expect(cleanSpectator({ asset: "dog-base", size: 0.9, atTee: true, pose: "twirl" })).toMatchObject({ asset: "dog-base", size: 0.9, atTee: true, pose: "twirl", standIn: { body: "#C98B3E" } });
    expect(cleanSpectator({ asset: "dog-base", size: 0.9, atTee: "yes", pose: "moonwalk" })).toMatchObject({ atTee: false, pose: null });
    expect(cleanSpectator({ asset: "../evil", size: 0.9 })).toBe(null);
    expect(cleanSpectator({ asset: "dog-base", size: 40 })).toBe(null);
    expect(cleanSpectator(null)).toBe(null);
  });
});

describe("drawing only", () => {
  it("never writes to the world, the physics or the ball, and is reached by one engine call", async () => {
    const { readFileSync } = await import("node:fs");
    const code = readFileSync("src/game/hole/spectator.js", "utf8").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/world\.[A-Za-z.]+\s*=(?!=)/);
    expect(code).not.toMatch(/from "\.\.\/physics"|from "@\/game\/physics"/);
    expect(code).not.toMatch(/\bwalls\b|\bobstacles\b|\bblocks\b/);
    const engine = readFileSync("src/game/engine.js", "utf8");
    expect(engine.match(/spectator\.set\(/g)).toHaveLength(1);
    expect(engine).toMatch(/setSpectator: \(spec\) => spectator\.set\(spec\)/);
  });
});
