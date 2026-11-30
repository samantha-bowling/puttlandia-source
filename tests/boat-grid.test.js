import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";
import { afloatAt, waterGrid } from "@/game/overworld/boat";
import { S } from "@/game/overworld/constants";

// The way by water is found on a grid of the waters (src/game/overworld/boat.js). The grid is marked shape by shape
// for speed; it must be the very cells afloatAt gives, for the map as it is now and as each arriving water joins it.

describe("the waters' grid", () => {
  for (const month of ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]) {
    it(`is every cell a boat floats in, and no other, in ${month}`, () => {
      const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date(`${month}-15T12:00:00Z`) })));
      const grid = waterGrid(ground);
      let wet = 0;
      const wrong = [];
      for (let j = 0; j < grid.h; j++) {
        for (let i = 0; i < grid.w; i++) {
          const x = grid.x0 + i * S * 2;
          const z = grid.z0 + j * S * 2;
          const want = afloatAt(ground, x, z) ? 1 : 0;
          wet += want;
          if (grid.wet[j * grid.w + i] !== want) wrong.push([i, j]);
        }
      }
      expect(wet).toBeGreaterThan(100);
      expect(wrong.slice(0, 5)).toEqual([]);
    });
  }
});
