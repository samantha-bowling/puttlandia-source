// The room a district takes on the world map (src/game/district-map.js): each province's own, from its
// district, so the road and the greens come round just outside the village (owner, 2026-11-10).
import { describe, expect, it } from "vitest";
import { MAP_MARGIN, districtMapReach } from "@/game/district-map";
import { coastRange } from "@/game/coast";
import { DISTRICTS, fairDistricts } from "@/game/district-layout";
import { districtMapPieces } from "@/game/overworld/district-place";
import { BLOCK, MAP_SCALE, allProvinces, getWorldHole, mapReachOf, terrainAt } from "@/lib/world";
import { GREEN_RADIUS } from "@/game/overworld-ground";
import pinned from "./fixtures/world-hole-chunks.json";
import { EXTRAS } from "@/lib/world-register";
import { monthStart, nextMonth } from "@/lib/clock";

const november = { now: new Date(Date.UTC(2026, 10, 10)) };
// Every season's fair, not only the one on now.
const onMap = [...Object.values(DISTRICTS), ...fairDistricts(2026)].filter((d) => d.onMap);

describe("a district's room on the map", () => {
  it("is its coast and a little sand, unless the district says otherwise", () => {
    expect(onMap.length).toBeGreaterThanOrEqual(5);
    for (const district of onMap) expect(districtMapReach(district), district.id).toBe(district.map?.reach ?? Math.ceil(coastRange(district.coast).max + MAP_MARGIN));
    expect(districtMapReach({ ...onMap[0], map: { reach: 40 } })).toBe(40);
  });

  it("is what the province list says: every district drawn on the map has its number written down, and it matches", () => {
    for (const district of onMap) expect(mapReachOf(district.id), `${district.id}: set mapReach in src/lib/world.js FOUNDING`).toBe(districtMapReach(district));
    // A province still on its kit's place (or the generated plan) keeps its kit's room.
    const kitOnly = allProvinces(november).find((p) => p.kind === "frontier" && !onMap.some((d) => d.id === p.id));
    if (kitOnly) expect(mapReachOf(kitOnly.id), kitOnly.id).toBeNull();
    expect(mapReachOf("no-such-province")).toBeNull();
  });

  it("holds everything the map draws of the district, so it is drawn at the map's scale, not shrunk", () => {
    for (const district of onMap) {
      const reach = districtMapReach(district);
      const { buildings, props, follies } = districtMapPieces(district);
      for (const piece of [...buildings, ...props, ...follies]) expect(Math.hypot(piece.x, piece.z), `${district.id} ${piece.id || piece.asset}`).toBeLessThan(reach);
    }
  });

  it("puts the road outside the coast and every green, the championship's too, inside its own block", () => {
    // A fair's province exists only in its season: look for it in a month of that season.
    const SEASON_MONTH = { harvest: 9, frost: 11, blossom: 3, summer: 6 };
    // An approved terrain's province exists from its month: look for it the month after, once it has settled.
    const provinceOf = (id) => {
      const fair = /^([a-z]+)-fair-(\d{4})$/.exec(id);
      const line = EXTRAS.find((entry) => `x-${entry.assetId}` === id);
      const settled = line ? { extras: EXTRAS, now: new Date(monthStart(nextMonth(line.releases)) + 10 * 86400000) } : null;
      const when = fair ? { now: new Date(Date.UTC(Number(fair[2]), SEASON_MONTH[fair[1]], 10)) } : settled || november;
      return allProvinces(when).find((p) => p.id === id);
    };
    for (const district of onMap) {
      const province = provinceOf(district.id);
      expect(province.reach).toBe(districtMapReach(district) * MAP_SCALE);
      expect(province.ring).toBeGreaterThan(coastRange(district.coast).max * MAP_SCALE);
      for (const poi of [...province.pois, province.boss]) expect(Math.max(Math.abs(poi.x - province.centre.x), Math.abs(poi.z - province.centre.z)) + GREEN_RADIUS, poi.id).toBeLessThan(BLOCK / 2);
    }
  });
});

describe("the ground a hole is played on", () => {
  it("never changes: every hole's terrain chunk is the one it had before any province moved its road", () => {
    // Read from where each hole stood (`terrainAt`), which is all a hole's ground depends on: making every hole
    // in full only to read its chunk took most of a minute.
    for (const province of allProvinces(november)) {
      for (const poi of [...province.pois, province.boss]) {
        if (!pinned.chunks[poi.id]) continue; // a province added since the record
        const { cx, cz } = terrainAt(province, poi);
        expect([cx, cz], poi.id).toEqual(pinned.chunks[poi.id]);
      }
    }
    // And a hole made in full, an ordinary one and a championship, is played on that very chunk.
    const first = allProvinces(november).find((province) => pinned.chunks[province.pois[0].id] && pinned.chunks[province.boss.id]);
    for (const poi of [first.pois[0], first.boss]) {
      const { cx, cz } = getWorldHole(poi.id, 1, november).terrain;
      expect([cx, cz], poi.id).toEqual(pinned.chunks[poi.id]);
    }
    // The record covers every founding and built-in frontier hole.
    expect(Object.keys(pinned.chunks).length).toBeGreaterThanOrEqual(allProvinces(november).filter((p) => !p.id.startsWith("x-")).length * 4);
  });
});
