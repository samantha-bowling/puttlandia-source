// The frontier provinces' own lakes (milestone 5 section 9.2; the owner, 2026-11-20: frontier waters now): a water spot
// on Marshmallow Lakes, Soggy Bottom and Far Shore, fished from a bank worked out from each lake's pools, with six fish
// dealt once and written down. Pure arithmetic.
import { describe, expect, it } from "vitest";
import { DISTRICTS, districtObstacles, districtRoute, gateSpawn, inWater, lagoonBank, standable } from "@/game/district-layout";
import { districtPlacedPoint, districtSpotPoint } from "@/game/district/spots";
import { spotsFor } from "@/lib/story-places";
import { TRANSLATIONS } from "@/lib/strings";
import { FISH_LOG_IDS, dealSix, fishById, fishOf, landCatch, noHours } from "@/rpg/pastimes/fishing";
import { PROVINCE_FISH, PROVINCE_FISH_DEALT } from "@/rpg/pastimes/province-fish";

const LAKES = ["marshmallow-lakes", "soggy-bottom", "far-shore"];
const pools = (d, p) => Math.min(...d.lagoon.lobes.map((l) => Math.hypot(p.x - l.x, p.z - l.z) - l.r));

describe("a province's own lake", () => {
  for (const id of LAKES) {
    const district = DISTRICTS[id];
    describe(id, () => {
      const spot = spotsFor(district).find((s) => s.kind === "water");

      it("offers a water spot on its lagoon", () => {
        expect(spot).toMatchObject({ id: "lake", lagoon: true });
        expect(TRANSLATIONS.en[`fishWater_${id}_lake`], "the water's name").toBeTruthy();
      });

      it("seats the citizen on dry, standable bank facing open water", () => {
        const bank = lagoonBank(district);
        expect(bank).toBeTruthy();
        expect(standable(district, bank.stand, districtObstacles(district))).toBe(true);
        expect(inWater(district, bank.stand)).toBe(false);
        expect(pools(district, bank.cast)).toBeLessThan(-1.4);
        // Close to the water: no further than a couple of metres from its edge.
        expect(pools(district, bank.stand)).toBeLessThan(2.5);
        // And the same every time.
        expect(lagoonBank(district)).toBe(bank);
      });

      it("can be walked to from every gate", () => {
        const at = districtSpotPoint(district, "lake");
        expect(at).toBeTruthy();
        for (const gate of district.gates) {
          const route = districtRoute(district, gateSpawn(district, gate), at);
          expect(route?.length, `from the ${gate.side} gate`).toBeGreaterThan(0);
        }
      });

      it("puts the board and the box on the bank, and the float on the water", () => {
        for (const nudge of [0, 1, 3]) {
          const thing = districtPlacedPoint(district, "lake", nudge, { bank: true });
          expect(inWater(district, thing), `nudge ${nudge}`).toBe(false);
        }
        const float = districtPlacedPoint(district, "lake", 0);
        expect(inWater(district, float)).toBe(true);
      });

      it("has six fish of its own, written down, that pay as any generated fish does", () => {
        const six = fishOf(`${id}:lake`);
        expect(six).toHaveLength(6);
        expect(six.map((f) => f.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `${id}:${n}`));
        expect(six.filter((f) => f.rare)).toHaveLength(1);
        for (const f of six) {
          expect(f.water).toBe(`${id}:lake`);
          expect(fishById(f.id)).toBe(f);
          expect(FISH_LOG_IDS).not.toContain(f.id);
          expect(TRANSLATIONS.en[`fishGenNote_${f.generated.note}`], f.id).toBeTruthy();
        }
        // A first catch pays through the daily slot, not a claim of its own.
        const { claims } = landCatch({ fishing: { log: {}, junk: {}, pity: { day: "" } } }, { fish: six[0], water: `${id}:lake`, mm: 120, day: "2026-11-20" });
        expect(claims.once).toEqual([]);
        expect(claims.day.map(([source]) => source)).toContain("fishlog_new");
      });

      it("is what dealSix dealt from the recorded palette and weather", () => {
        // If this fails, dealSix has changed how it deals: that would change every generated province's fish too.
        // Put dealSix back; never re-deal these (their ids key players' logs).
        const how = PROVINCE_FISH_DEALT[id];
        // The one change since (the owner, 2026-11-27): a fish dealt an hour bites any time, so its hour is left out.
        const strip = (list) => list.map((f) => ({ ...f, water: null }));
        expect(strip(PROVINCE_FISH[`${id}:lake`])).toEqual(strip(dealSix(id, how).map(noHours)));
      });
    });
  }
});
