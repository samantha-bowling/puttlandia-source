import { describe, expect, it } from "vitest";
import { screenTerrain, terrainsFromCatalogue } from "@/lib/terrain-screen";

describe("the first look at a new terrain", () => {
  it("turns down war, flags real cultures and observances for a person, and waves the rest through", () => {
    expect(screenTerrain({ id: "world-war-ii-terrain-df5f03", title: "World War II Terrain" }).verdict).toBe("likely_misfit");
    expect(screenTerrain({ title: "Trench Line Terrain" }).verdict).toBe("likely_misfit");
    expect(screenTerrain({ title: "Hotel Casino Terrain", kit: "casino-3dd029" }).verdict).toBe("likely_misfit");
    expect(screenTerrain({ title: "Día de Muertos Terrain" }).verdict).toBe("needs_a_look");
    expect(screenTerrain({ title: "Easter Island (Rapa Nui) Terrain" }).verdict).toBe("needs_a_look");
    expect(screenTerrain({ title: "Dungeon & Crypt Terrain" }).verdict).toBe("needs_a_look");
    expect(screenTerrain({ title: "Alpine and Snow Terrain", kit: "alpine-and-snow-092f66" })).toEqual({ verdict: "likely_fit", reasons: [] });
    expect(screenTerrain({ title: "Coast and Boardwalk Terrain" }).verdict).toBe("likely_fit");
    expect(screenTerrain({ title: "Warm Meadow Terrain" }).verdict).toBe("likely_fit");
  });

  it("reads Polyfork's catalogue whatever it is wrapped in, and keeps only terrain", () => {
    const rows = [
      { id: "alpine-and-snow-terrain-aaaaaa", title: "Alpine and Snow Terrain", class: "terrain", kit: "alpine-and-snow-092f66" },
      { id: "oak-tree-50ee7c", title: "Oak Tree", class: "prop" },
      { id: "Bad Id", title: "Nope Terrain", class: "terrain" },
      { id: "coast-terrain-bbbbbb", name: "Coast Terrain", type: "terrain", kit: { id: "coast-and-boardwalk-d883fd" } },
    ];
    const expected = [
      { id: "alpine-and-snow-terrain-aaaaaa", title: "Alpine and Snow Terrain", kit: "alpine-and-snow-092f66" },
      { id: "coast-terrain-bbbbbb", title: "Coast Terrain", kit: "coast-and-boardwalk-d883fd" },
    ];
    expect(terrainsFromCatalogue(rows)).toEqual(expected);
    expect(terrainsFromCatalogue({ assets: rows })).toEqual(expected);
    expect(terrainsFromCatalogue({ items: rows })).toEqual(expected);
    expect(terrainsFromCatalogue("nonsense")).toEqual([]);
    expect(terrainsFromCatalogue(null)).toEqual([]);
  });
});
