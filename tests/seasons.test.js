import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import OPTIONS from "./fixtures/season-options.json";
import { GARDEN_LOOKS, SEASONAL_PLACES, SEASONS, SEASON_LOOKS, fallingLeaves, followsYear, grassy, placeSeason, rimeColour, seasonalParams } from "@/game/seasons";
import { SEASON_LOOKS as GARDEN_TABLE, seasonalParams as gardenParams } from "@/game/home-layout";
import { DISTRICTS } from "@/game/district-layout";

// The year on the nation's models (src/game/seasons.js, docs/seasons.md). The options each model was checked against
// on polyfork.dev (2026-11-28) are kept in tests/fixtures/season-options.json, so a value no model offers fails here.

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const looksOf = (entry) => [...SEASONS.filter((s) => entry[s]).map((s) => entry[s]), ...Object.values(entry.inGarden || {})];

describe("the season table", () => {
  it("leaves every model exactly as it was in summer, and with no season", () => {
    for (const id of Object.keys(SEASON_LOOKS)) {
      const params = { colorway: "anything", leaf: "#123456" };
      expect(seasonalParams(id, params, "summer")).toBe(params);
      expect(seasonalParams(id, params, null)).toBe(params);
      expect(seasonalParams(id, params, "monsoon")).toBe(params);
      expect(SEASON_LOOKS[id].summer, id).toBeUndefined();
    }
    expect(seasonalParams("not-in-the-table-000000", { a: 1 }, "frost")).toEqual({ a: 1 });
  });

  it("uses only options the model really has, and only knobs it really has", () => {
    for (const [id, entry] of Object.entries(SEASON_LOOKS)) {
      const checked = OPTIONS.models[id];
      expect(checked, `${id} was never checked`).toBeTruthy();
      for (const look of looksOf(entry)) {
        for (const [knob, value] of Object.entries(look)) {
          expect(checked[knob], `${id} has no ${knob}`).toBeTruthy();
          if (value === null) continue;
          expect(checked[knob].options, `${id}.${knob}`).toContain(value);
          // Never the default: a season that sets the default changes nothing and is a mistake in the table.
          expect(value, `${id}.${knob} sets its own default`).not.toBe(checked[knob].default);
        }
      }
    }
  });

  it("never uses the oak's blighted colorway", () => {
    for (const entry of Object.values(SEASON_LOOKS)) for (const look of looksOf(entry)) expect(look.colorway).not.toBe("dead-oak");
  });

  it("drops a model's own leaf colours so the season's colorway shows", () => {
    expect(seasonalParams("oak-tree-50ee7c", { leaf: "#6FB55E", leafHi: "#9BD37A", ridge: "#8c6a4a" }, "harvest")).toEqual({ colorway: "autumn-oak", ridge: "#8c6a4a" });
  });

  it("never reaches what the player grows, people, terrains or kits", () => {
    for (const id of ["flower-bed-708e73", "sunflower-80ce15", "pumpkin-crop-7de137", "strawberry-crop-6bec33", "park-ranger-c1697e", "lake-angler-1c4740", "backpacker-f56207", "campground-lake-terrain-b5f899"]) expect(SEASON_LOOKS[id], id).toBeUndefined();
  });

  it("keeps the garden exactly as PR #406 built it", () => {
    expect(Object.keys(GARDEN_TABLE).sort()).toEqual([...GARDEN_LOOKS].sort());
    // A tree in the player's own garden keeps its leaves in the frost.
    expect(gardenParams("apple-tree-ef0ba0", { colorway: "orchard-red", season: "summer" }, "frost", { inGarden: true }).season).toBe("autumn");
    // A model the wider table added never changes at the cottage.
    expect(gardenParams("plum-tree-565179", { season: "summer" }, "frost", { inGarden: true })).toEqual({ season: "summer" });
    expect(gardenParams("tool-shed-f61f49", {}, "frost")).toEqual({});
  });
});

describe("which places follow the year", () => {
  const themed = ["pink-beak-atoll", "lunar-dairy", "cinder-parish", "tumbleweed-territory", "far-shore", "blossom-prefecture", "midnight-shire", "x-christmas-village-terrain-662c58", "x-medieval-village-terrain-60051b", "marshmallow-lakes", "fondant-hills", "upper-air", "autumnal-festival", "winter-revels", "spring-faire", "summer-fete"];

  it("names only Puttington and real walkable provinces", () => {
    for (const id of SEASONAL_PLACES) expect(id === "puttington" || Object.hasOwn(DISTRICTS, id), id).toBe(true);
  });

  it("never gives a themed province a season", () => {
    for (const id of themed) {
      expect(followsYear(id), id).toBe(false);
      for (const season of SEASONS) expect(placeSeason(id, season), `${id} in ${season}`).toBeNull();
    }
    // Nor anything unknown (a generated district, a province still to come).
    expect(placeSeason("constructor", "frost")).toBeNull();
    expect(placeSeason(undefined, "frost")).toBeNull();
  });

  it("gives a temperate place the day's season", () => {
    expect(placeSeason("puttington", "frost")).toBe("frost");
    expect(placeSeason("windmill-canton", "harvest")).toBe("harvest");
    expect(placeSeason("windmill-canton", null)).toBeNull();
  });
});

describe("the frost's rime and the harvest's leaves", () => {
  it("rimes grass a shade paler in the frost only, never under snow or in high contrast", () => {
    const grass = "#7FBF5A";
    const rimed = rimeColour(THREE, grass, { season: "frost" });
    expect(rimed).not.toBe(grass);
    const lum = (hex) => new THREE.Color(hex).getHSL({}).l;
    expect(lum(rimed)).toBeGreaterThan(lum(grass));
    // A shade, not a blanket: still green, and well short of white.
    expect(grassy(rimed)).toBe(true);
    expect(lum(rimed)).toBeLessThan(0.75);
    for (const season of ["harvest", "blossom", "summer", null]) expect(rimeColour(THREE, grass, { season })).toBe(grass);
    expect(rimeColour(THREE, grass, { season: "frost", snowy: true })).toBe(grass);
    expect(rimeColour(THREE, grass, { season: "frost", highContrast: true })).toBe(grass);
  });

  it("rimes only grass", () => {
    expect(grassy("#7FBF5A")).toBe(true);
    expect(grassy("#E9D49A")).toBe(false); // the Atoll's sand
    expect(grassy("#C9D3DC")).toBe(false); // Chrome Commons' paving
    expect(grassy("nonsense")).toBe(false);
  });

  it("lets the leaves fall in the harvest only, where the place follows the year, on a day with nothing else falling", () => {
    const fair = { fall: null };
    expect(fallingLeaves("puttington", "harvest", fair)).toBe(true);
    expect(fallingLeaves("puttington", "frost", fair)).toBe(false);
    expect(fallingLeaves("pink-beak-atoll", "harvest", fair)).toBe(false);
    expect(fallingLeaves("puttington", "harvest", { fall: "rain" })).toBe(false);
    expect(fallingLeaves("puttington", "harvest", { leaves: true })).toBe(false);
    expect(fallingLeaves("puttington", "harvest", { bubbles: true })).toBe(false);
  });
});
