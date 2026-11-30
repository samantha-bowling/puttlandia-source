import { describe, expect, it } from "vitest";
import { rateHole } from "@/game/caddie";
import { MAP_SCALE, allProvinces, findPoi, getWorldHole, targetParFor } from "@/lib/world";
import { november } from "./world-helpers.js";

// The holes dealt to the map: their size, their par and the curve across the tiers. These make and rate many
// holes, so they are outside `npm run test:fast`.

describe("world holes", () => {
  it("are the same for everyone, finishable, and themed to their province", () => {
    const hole = getWorldHole("pink-beak-atoll:0", 1, november);
    expect(getWorldHole("pink-beak-atoll:0", 1, november)).toEqual(hole);
    expect(hole.theme.id).toBe("flamingo-lagoon");
    expect(hole.world).toMatchObject({ poiId: "pink-beak-atoll:0", provinceId: "pink-beak-atoll", tier: 1, number: 1 });
    expect(hole.terrain.asset).toBe("pirate-cove-terrain-de4636");
    expect(hole.rating.fallback).toBe(false);
    expect(rateHole(hole).ok).toBe(true);
    expect(getWorldHole("nowhere:0", 1, november)).toBeNull();
    expect(getWorldHole("pink-beak-atoll:7", 1, november)).toBeNull();
  });

  // Makes and rates every world hole; slow machines need the room.
  it("get harder with the tier", () => {
    const pars = { 1: [], 2: [], 3: [] };
    for (const province of allProvinces(november).filter((p) => p.kind !== "frontier")) {
      for (const poi of province.pois) {
        for (const tier of [1, 2, 3]) pars[tier].push(getWorldHole(poi.id, tier, november).par);
      }
    }
    const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;
    expect(mean(pars[1])).toBeLessThan(mean(pars[2]));
    expect(mean(pars[2])).toBeLessThan(mean(pars[3]));
    expect(Math.max(...pars[1])).toBeLessThanOrEqual(3);
    expect(Math.min(...pars[3])).toBeGreaterThanOrEqual(3);
  }, 1800000); // version 4: about 10 minutes on a 2-core machine

  it("stand on the chunk of terrain their point of interest is on", () => {
    const { province, poi } = findPoi("lunar-dairy:1", november);
    const hole = getWorldHole(poi.id, 1, november);
    // A founding province drawn on the map as its district has its holes nearer the village than they stood
    // with its kit; they are still played on the terrain under where they always stood (`chunkAt`).
    expect(poi.chunkAt).toBeTruthy();
    expect(Math.hypot(poi.chunkAt.x - poi.x, poi.chunkAt.z - poi.z)).toBeGreaterThan(1);
    const at = poi.chunkAt;
    // The terrain's own metres: the map is drawn MAP_SCALE times larger than the terrain.
    expect(hole.terrain.cx * 64).toBeLessThanOrEqual(at.x / MAP_SCALE);
    expect((hole.terrain.cx + 1) * 64).toBeGreaterThan(at.x / MAP_SCALE);
    expect(hole.terrain.cz * 64).toBeLessThanOrEqual(at.z / MAP_SCALE);
    expect((hole.terrain.cz + 1) * 64).toBeGreaterThan(at.z / MAP_SCALE);
    expect(hole.terrain.asset).toBe(province.terrain);
  });
});

describe("the difficulty curve", () => {
  const november = { now: new Date(Date.UTC(2026, 10, 10)) };
  it("asks harder tiers and farther provinces for higher pars, never lower", () => {
    const provinces = allProvinces(november);
    for (const province of provinces) {
      const pars = [1, 2, 3].map((tier) => targetParFor(province, tier));
      expect(pars[0], province.id).toBeLessThan(pars[2]);
      expect(pars[0]).toBeLessThanOrEqual(pars[1]);
      expect(pars[1]).toBeLessThanOrEqual(pars[2]);
      for (const par of pars) expect(par).toBeGreaterThanOrEqual(2);
      for (const par of pars) expect(par).toBeLessThanOrEqual(5);
    }
    const frontier = provinces.filter((province) => province.kind === "frontier");
    for (let i = 1; i < frontier.length; i++) {
      for (const tier of [1, 2, 3]) expect(targetParFor(frontier[i], tier)).toBeGreaterThanOrEqual(targetParFor(frontier[i - 1], tier));
    }
  });

  it("gives most world holes exactly the par the curve asks for, and the rest within one", () => {
    let exact = 0;
    let total = 0;
    for (const province of allProvinces(november).slice(0, 6)) {
      // The first three places, made here. Every place, the back three included (owner, 2026-11-24), is held to
      // exactly its tier's par in every month of the book by tests/hole-book.test.js; making the back three here too
      // took over half an hour on a two-core machine.
      for (const poi of province.pois.slice(0, 3)) {
        for (const tier of [1, 2, 3]) {
          const hole = getWorldHole(poi.id, tier, november);
          const want = targetParFor(province, tier);
          expect(Math.abs(hole.par - want), `${poi.id} tier ${tier}`).toBeLessThanOrEqual(1);
          total += 1;
          if (hole.par === want) exact += 1;
        }
      }
    }
    expect(exact / total).toBeGreaterThan(0.8);
    // About 15 minutes on a two-core machine: with six places a province, the test above makes more holes than the
    // generator's memory keeps, so these are made again rather than remembered.
  }, 1800000);
});
