import { describe, expect, it } from "vitest";
import { TOWN } from "@/game/town-layout";
import { BASELINE, PLACE_KINDS, PUTTINGTON, PUTTINGTON_SPOTS, placeSpots } from "@/lib/story-places";

// Puttington in the story-places contract (milestone 5, H4): every spot points at something the town really has.
describe("Puttington's places", () => {
  it("each points at something in the town's layout", () => {
    for (const spot of PUTTINGTON_SPOTS) {
      expect(Object.keys(PLACE_KINDS), spot.id).toContain(spot.kind);
      if (spot.building) expect(TOWN.buildings.some((b) => b.id === spot.building), spot.id).toBe(true);
      else if (spot.attraction) expect(TOWN.landmarks.some((l) => l.id === spot.attraction), spot.id).toBe(true);
      else if (spot.village) expect(TOWN.village.some((v) => v.id === spot.village), spot.id).toBe(true);
      else expect(Boolean(spot.fountain || spot.arch), spot.id).toBe(true);
    }
  });

  it("has unique ids, meets the baseline, and is what placeSpots gives for the town", () => {
    expect(new Set(PUTTINGTON_SPOTS.map((s) => s.id)).size).toBe(PUTTINGTON_SPOTS.length);
    const kinds = new Set(PUTTINGTON_SPOTS.map((s) => s.kind));
    for (const kind of BASELINE) expect(kinds.has(kind)).toBe(true);
    expect(placeSpots(PUTTINGTON)).toBe(PUTTINGTON_SPOTS);
  });

  it("names the duck's pond as water, for fishing", () => {
    const pond = PUTTINGTON_SPOTS.find((s) => s.id === "duck-pond");
    expect(TOWN.landmarks.find((l) => l.id === pond.attraction).pond).toBeTruthy();
  });
});
