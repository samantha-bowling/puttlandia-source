import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDMARKS } from "@/lib/game-data/landmarks";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { PUTTINGTON, plateOf } from "@/rpg/census";

// The Provincial Almanack's plates (owner, 2026-12-01): each place's own district as an engraving, with its landmark's
// sketch in front (src/rpg/ui/Almanac.jsx), made by `npm run almanac:plates`.
describe("the Almanack's plates", () => {
  it("has a plate and a sketch for every place with a landmark, each small", () => {
    for (const place of Object.keys(LANDMARKS)) {
      const plate = plateOf(place);
      expect(plate, place).toBeTruthy();
      expect(existsSync(`public${plate.plate}`), `${plate.plate} (npm run almanac:plates -- ${place})`).toBe(true);
      expect(existsSync(`public${plate.sketch}`), plate.sketch).toBe(true);
      expect(statSync(`public${plate.plate}`).size, plate.plate).toBeLessThan(60 * 1024);
    }
  });

  it("finds a plate for every province in the world, a season's fair by its season, in any year", () => {
    for (const now of ["2026-12-15", "2027-04-15", "2027-07-15", "2027-10-15", "2028-01-15"]) {
      for (const province of allProvinces({ extras: EXTRAS, now: new Date(`${now}T12:00:00Z`) })) {
        expect(plateOf(province.id), `${province.id} on ${now}`).toBeTruthy();
      }
    }
  });

  it("has none for Puttington, an unknown place or nothing, so the page keeps its woodcut", () => {
    expect(plateOf(PUTTINGTON)).toBeNull();
    expect(plateOf("nowhere-in-particular")).toBeNull();
    expect(plateOf("summer-fair")).toBeTruthy();
    expect(plateOf("")).toBeNull();
    expect(plateOf(undefined)).toBeNull();
    expect(plateOf("../summer-fair-2027")).toBeNull();
  });
});
