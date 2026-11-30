import { describe, expect, it } from "vitest";
import { DISTRICTS, allDistricts, districtFor } from "@/game/district-layout";
import { allProvinceProfiles } from "@/lib/provinces";
import { BASELINE, DISTRICT_SPOTS, GENERATED_SPOTS, PLACE_KINDS, STORY_NEEDS, spotsFor, spotsMeeting } from "@/lib/story-places";

// The story-places contract (docs/story-places.md): the places the story needs, the places each district offers,
// in one vocabulary. This test is the lock step between the province system and the RPG layer: a district that
// renames or removes a place the story uses, or a story need no district meets, fails here.

const KINDS = Object.keys(PLACE_KINDS);

// Whether a spot points at something the district really has.
function resolves(district, spot) {
  if (spot.landmark) return Boolean(district.landmark && district.landmark.id === "landmark");
  if (spot.building) return district.buildings.some((building) => building.id === spot.building);
  if (spot.feature) return (district.features || []).some((feature) => feature.id === spot.feature);
  if (spot.lagoon) return district.lagoon.lobes.length > 0;
  return false;
}

describe("the vocabulary", () => {
  it("defines every kind the baseline, the spots and the needs use", () => {
    for (const kind of BASELINE) expect(KINDS).toContain(kind);
    for (const spots of [...Object.values(DISTRICT_SPOTS), GENERATED_SPOTS]) for (const spot of spots) expect(KINDS, spot.id).toContain(spot.kind);
    for (const need of STORY_NEEDS) expect(KINDS, need.id).toContain(need.kind);
  });
});

describe("every hand-made district", () => {
  it("has its places listed in the contract", () => {
    expect(Object.keys(DISTRICT_SPOTS).sort()).toEqual(Object.keys(DISTRICTS).sort());
  });

  it("really has every place the contract says it has", () => {
    for (const [id, spots] of Object.entries(DISTRICT_SPOTS)) {
      const district = DISTRICTS[id];
      const missing = spots.filter((spot) => !resolves(district, spot)).map((spot) => spot.id);
      expect(missing, `${id}: rename these in src/lib/story-places.js, or put them back in the district`).toEqual([]);
      expect(new Set(spots.map((spot) => spot.id)).size, `${id}: spot ids are unique`).toBe(spots.length);
    }
  });

  it("meets the baseline", () => {
    for (const district of Object.values(DISTRICTS)) {
      const kinds = new Set(spotsFor(district).map((spot) => spot.kind));
      for (const kind of BASELINE) expect(kinds.has(kind), `${district.id} needs a ${kind}`).toBe(true);
    }
  });
});

describe("every generated district", () => {
  // Every built-in province and the season's fair have hand-made districts; a monthly arrival is still generated.
  const arrival = { assetId: "gingerbread-terrain-000000", title: "Gingerbread", name: "Gingerbread Gully", slotIndex: 0 };
  const generated = allDistricts({ extras: [arrival] }).filter((district) => district?.generated);

  it("exists for the provinces with no hand-made district", () => {
    expect(generated.length).toBeGreaterThan(0);
  });

  it("has the frozen plan's places, and meets the baseline", () => {
    for (const district of generated) {
      const missing = GENERATED_SPOTS.filter((spot) => !resolves(district, spot)).map((spot) => spot.id);
      expect(missing, `${district.id}: the generated plan lost these`).toEqual([]);
    }
    const kinds = new Set(GENERATED_SPOTS.map((spot) => spot.kind));
    for (const kind of BASELINE) expect(kinds.has(kind)).toBe(true);
  });
});

describe("any district that declares its own places", () => {
  it("really has them, and meets the baseline", () => {
    for (const district of allDistricts().filter((d) => Array.isArray(d?.spots))) {
      const missing = district.spots.filter((spot) => !resolves(district, spot)).map((spot) => spot.id);
      expect(missing, `${district.id}: its spots name places it does not have`).toEqual([]);
      const kinds = new Set(district.spots.map((spot) => spot.kind));
      for (const kind of BASELINE) expect(kinds.has(kind), `${district.id} needs a ${kind}`).toBe(true);
      for (const spot of district.spots) expect(KINDS, spot.id).toContain(spot.kind);
    }
  });
});

describe("the story's needs", () => {
  it("have unique ids, each naming a story", () => {
    expect(new Set(STORY_NEEDS.map((need) => need.id)).size).toBe(STORY_NEEDS.length);
    for (const need of STORY_NEEDS) expect(need.for, need.id).toMatch(/^volume-/);
  });

  it("are each met by the district of their province", () => {
    const unmet = STORY_NEEDS.filter((need) => spotsMeeting(districtFor(need.province), need).length === 0).map((need) => need.id);
    expect(unmet, "a district lacks a place the story needs (docs/story-places.md)").toEqual([]);
  });
});

describe("the province registry", () => {
  it("carries each district's places by kind, and every one is among its story places", () => {
    for (const profile of allProvinceProfiles()) {
      expect(profile.story.spots, profile.id).toEqual(spotsFor(profile.district));
      for (const spot of profile.story.spots) {
        const id = spot.landmark ? "landmark" : spot.lagoon ? "lagoon" : spot.building || spot.feature;
        expect(profile.story.places, `${profile.id}: ${spot.id}`).toContain(id);
      }
    }
  });
});
