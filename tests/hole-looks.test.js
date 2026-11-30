import { describe, expect, it } from "vitest";
import { LATER_LOOKS, builtHoleToHole, cleanBuiltHole, lookById, themeById } from "@/lib/holes";
import { SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { allProvinces } from "@/lib/world";

// The hole builder's looks (owner, 2026-11-16): each province's, once it is open on the map.
describe("a built hole's look", () => {
  it("keeps a later province's look, so the link draws it the same for whoever opens it", () => {
    const hole = cleanBuiltHole({ title: "Ash and Embers", par: 3, themeId: "cinder-parish", obstacles: [] });
    expect(hole.themeId).toBe("cinder-parish");
    expect(builtHoleToHole(hole).theme.wallColor).toBe(lookById("cinder-parish").wallColor);
    expect(lookById("harvest-fair").shortName).toBe("Autumnal Festival");
  });

  it("leaves the founding four as they were, and an unknown look as the first", () => {
    for (const theme of SEASONAL_THEMES) expect(lookById(theme.id)).toBe(themeById(theme.id));
    expect(cleanBuiltHole({ title: "Odd", themeId: "no-such-place" }).themeId).toBe(SEASONAL_THEMES[0].id);
  });

  it("has a look for every frontier and fair province, drawn in the same colours as its holes", () => {
    const provinces = allProvinces({ now: new Date("2026-11-16T12:00:00Z") }).filter((province) => province.kind !== "founding");
    for (const province of provinces) {
      const look = LATER_LOOKS.find((entry) => entry.id === province.theme.id);
      expect(look, province.id).toBeTruthy();
      expect(look.turfColor).toBe(province.theme.turfColor);
    }
  });
});
