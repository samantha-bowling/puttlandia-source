import { describe, expect, it } from "vitest";
import { worldState } from "@/lib/world";
import { emptyProgress, recordResult, totalStars } from "@/lib/world-progress";
import { standingOf, standings } from "@/rpg/standing";
import { emptyLedger } from "@/lib/ledger";
import { november, play } from "./world-helpers.js";

// An Encore (the endless tiers after tier III, version 4) never gives stars, so it never moves a province's Standing
// (src/rpg/standing.js: stars there are one of what feeds it).
describe("Standing and Encore", () => {
  const thirdInPar = (poi) => {
    let progress = emptyProgress();
    for (const tier of [1, 2, 3]) progress = recordResult(progress, poi, tier, 3, 3).progress;
    return progress;
  };
  const provinceStars = (progress, id) => worldState(progress, november).provinces.find((p) => p.id === id).provinceStars;

  for (const poi of ["fondant-hills:0", "fondant-hills:4"]) {
    it(`an Encore result at ${poi} gives no stars and changes the province's Standing by nothing`, () => {
      const ledger = emptyLedger();
      const before = thirdInPar(poi);
      const stars = provinceStars(before, "fondant-hills");
      expect(stars).toBeGreaterThan(0);
      const standingBefore = standingOf(ledger, "fondant-hills", { stars });
      // An ace on Encore IV (par 5), then a card over par on Encore V.
      const ace = play(before, poi, 4, 1, 5);
      expect(ace).toMatchObject({ stars: 0, gained: 0 });
      expect(ace.news.encoreOpened).toBe(5);
      const over = play(ace.progress, poi, 5, 9, 5);
      expect(over).toMatchObject({ stars: 0, gained: 0 });
      for (const after of [ace.progress, over.progress]) {
        expect(totalStars(after)).toBe(totalStars(before));
        expect(provinceStars(after, "fondant-hills")).toBe(stars);
        expect(standingOf(ledger, "fondant-hills", { stars: provinceStars(after, "fondant-hills") })).toEqual(standingBefore);
        const all = (progress) => standings(ledger, worldState(progress, november).provinces);
        expect(all(after)).toEqual(all(before));
      }
    });
  }
});
