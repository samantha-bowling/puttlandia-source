// Championships as shaped holes (docs/course-pieces.md, section 9; agreed 2026-11-08): each province's is a
// three-leg route in the championship band with the province's own signature in it, made through the same job
// the game and the hole book use (src/lib/hole-jobs.js), so the course block reaches it.
import { describe, expect, it } from "vitest";
import { SIGNATURES } from "@/game/beats";
import { BANDS } from "@/game/composer";
import { COURSES } from "@/lib/province-courses";
import { runHoleJob } from "@/lib/hole-jobs";
import { createSeededRng } from "@/game/rng";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";

const NOW = Date.UTC(2026, 10, 8, 12);

describe("the course blocks", () => {
  it("name a signature that exists, proposed for that very province or fair", () => {
    for (const [key, course] of Object.entries(COURSES)) {
      const sig = SIGNATURES[course.signature?.beat];
      expect(sig, key).toBeTruthy();
      expect(sig.province, key).toBe(key);
    }
  });
});

describe("a championship", () => {
  const provinces = allProvinces({ now: new Date(NOW), extras: EXTRAS }).filter((p) => p.kind !== "frontier" || !p.id.startsWith("x-"));
  const made = provinces.map((province) => ({ province, hole: runHoleJob({ kind: "world", poi: province.boss.id, tier: 1, now: NOW }) }));

  it("is a shaped three-leg route round a set piece, in the championship band, for every province with a signature", () => {
    for (const { province, hole } of made) {
      const course = COURSES[province.kind === "season" ? province.theme.id : province.id];
      if (!course) continue;
      expect(hole.layout, province.id).toBe("route");
      expect(hole.world.boss).toBe(true);
      expect(hole.setPiece, province.id).toBeTruthy();
      expect(hole.sections.filter((s) => s.role !== "detour").length, province.id).toBe(3);
      const [lo, hi] = BANDS.championship;
      expect(hole.rating.average, province.id).toBeGreaterThan(lo - 0.75);
      expect(hole.rating.average, province.id).toBeLessThan(hi + 0.75);
      expect(hole.par, province.id).toBeGreaterThanOrEqual(4);
    }
  });

  it("has the province's own signature in one of its legs", () => {
    for (const { province, hole } of made) {
      const course = COURSES[province.kind === "season" ? province.theme.id : province.id];
      if (!course) continue;
      expect(hole.sections.some((s) => s.signature && s.beat === course.signature.beat), province.id).toBe(true);
    }
  });

  // A finished hole once dropped its mechanisms: rated with them, played without them.
  it("keeps its signature's moving parts", () => {
    let checked = 0;
    for (const { province, hole } of made) {
      const course = COURSES[province.kind === "season" ? province.theme.id : province.id];
      if (!course) continue;
      const moves = SIGNATURES[course.signature.beat].make(createSeededRng("moving parts"), 10, 12).pieces.some((piece) => piece.kind === "mechanism");
      if (!moves) continue;
      checked++;
      expect(hole.mechanisms?.length, province.id).toBeGreaterThan(0);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("is the same hole every time", () => {
    const { province } = made[0];
    expect(runHoleJob({ kind: "world", poi: province.boss.id, tier: 1, now: NOW })).toEqual(made[0].hole);
  });
}, 1800000);
