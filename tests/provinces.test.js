// The province registry is complete and keeps holes apart from looks (docs/province-registry-handoff.md,
// "Rules that keep the three views in step"). Pure data.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allProvinceProfiles, courseKey, provinceProfile } from "@/lib/provinces";
import { COURSES, emptyCourse } from "@/lib/province-courses";
import { LOOKS } from "@/lib/province-looks";
import { districtAssetIds } from "@/game/district-layout";
import { THEME_SCENERY } from "@/game/asset-manifest";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import catalogue from "./fixtures/district-catalogue.json";
import mapKits from "./fixtures/map-kit-parts.json";
import pins from "./fixtures/province-courses.json";

const SEASONS = [0, 3, 6, 9].map((month) => ({ now: new Date(Date.UTC(2026, month, 15)) }));
const november = { now: new Date(Date.UTC(2026, 10, 8)) };
const KINDS = ["founding", "frontier", "season", "monthly"];
const HEX = /^#[0-9a-f]{6}$/i;

const everyProfile = () => SEASONS.flatMap((options) => allProvinceProfiles(options));

describe("the province registry", () => {
  it("has one profile for every province, in the world's order, with no ids missing or twice", () => {
    for (const options of SEASONS) {
      const ids = allProvinces({ extras: EXTRAS, ...options }).map((p) => p.id);
      const profiles = allProvinceProfiles(options).map((p) => p.identity.id);
      expect(profiles).toEqual(ids);
      expect(new Set(profiles).size).toBe(profiles.length);
    }
  });

  it("finds one province by id, and nothing for an unknown one", () => {
    expect(provinceProfile("pink-beak-atoll", november).identity.words).toEqual(["silly seaside", "pink", "wet"]);
    expect(provinceProfile("nowhere", november)).toBeNull();
  });

  it("gives every province a complete identity, palette, place and district", () => {
    for (const profile of everyProfile()) {
      const { identity, palette, place, district } = profile;
      expect(KINDS).toContain(identity.kind);
      for (const key of ["id", "name", "shortName", "icon", "kitTheme"]) expect(typeof identity[key], `${identity.id} ${key}`).toBe("string");
      if (identity.words !== null) expect(identity.words.length).toBeGreaterThanOrEqual(3);
      for (const key of ["turf", "wall", "floor", "accent", "ground"]) expect(palette[key], `${identity.id} ${key}`).toMatch(HEX);
      if (palette.flag !== null) expect(palette.flag).toMatch(HEX);
      expect(typeof place.terrain).toBe("string");
      expect(place.reach).toBeGreaterThan(0);
      expect(district.id).toBe(identity.id);
      expect(district.landmark.asset).toBeTruthy();
      expect(profile.story.places).toContain("landmark");
      expect(typeof profile.words.championship).toBe("string");
    }
  });

  it("joins the sources rather than copying them", () => {
    for (const profile of allProvinceProfiles(november)) {
      const province = allProvinces({ extras: EXTRAS, ...november }).find((p) => p.id === profile.identity.id);
      expect(profile.palette.turf).toBe(province.theme.turfColor);
      expect(profile.place.landmark).toEqual(province.landmark);
      expect(profile.scenery).toEqual(THEME_SCENERY[province.theme.id] || []);
    }
  });

  it("has hole scenery for every province except a monthly arrival", () => {
    for (const profile of everyProfile()) if (profile.identity.kind !== "monthly") expect(profile.scenery.length, profile.identity.id).toBeGreaterThan(0);
  });

  it("keeps every signature row anchored in the district or on the map", () => {
    for (const [id, look] of Object.entries(LOOKS)) {
      expect(provinceProfile(id, november), id).not.toBeNull();
      const keys = look.signatures.map((row) => row.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const row of look.signatures) expect(Boolean(row.district || row.map), `${id} ${row.key}`).toBe(true);
    }
  });
});

describe("the course block", () => {
  it("is plain JSON for every province", () => {
    for (const { course } of everyProfile()) expect(JSON.parse(JSON.stringify(course))).toEqual(course);
  });

  it("gives every founding and frontier province and every fair its signature (agreed 2026-11-08), and nothing else yet", () => {
    for (const { identity, course } of everyProfile()) {
      if (identity.kind === "monthly") expect(course, identity.id).toEqual(emptyCourse());
      else expect(course.signature?.beat, identity.id).toBeTruthy();
      expect(course.leanings, identity.id).toEqual({});
    }
  });

  it("is a copy, so a caller cannot change another's", () => {
    const a = provinceProfile("lunar-dairy", november);
    a.course.leanings["beat:test"] = 2;
    a.course.signature.beat = "changed";
    expect(provinceProfile("lunar-dairy", november).course.leanings).toEqual({});
    expect(provinceProfile("lunar-dairy", november).course.signature.beat).toBe("milk-geyser");
  });

  it("is filed only under provinces that exist", () => {
    const keys = new Set(SEASONS.flatMap((options) => allProvinces({ extras: EXTRAS, ...options }).map(courseKey)));
    for (const key of Object.keys(COURSES)) expect(keys.has(key), key).toBe(true);
  });

  it("matches its pin, so a change to one is always a new version", () => {
    for (const [key, course] of Object.entries(COURSES)) {
      const pin = pins.courses[key];
      expect(pin, `${key} is filled but not pinned`).toBeTruthy();
      expect(course.version).toBe(pin.version);
      expect(course).toEqual(pin.course);
    }
  });

  it("names only catalogued models of its own, none the district's or the map's", () => {
    const mapModels = new Set(Object.values(mapKits.kits).flat());
    for (const { identity, course, district } of everyProfile()) {
      const own = new Set(districtAssetIds(district));
      for (const item of [...course.dressing, ...course.setPieces]) {
        expect(catalogue.assets[item.asset], `${identity.id} ${item.asset}`).toBeTruthy();
        expect(item.standIn, `${identity.id} ${item.asset} stand-in`).toBeTruthy();
        expect(own.has(item.asset) || mapModels.has(item.asset), `${identity.id} ${item.asset}`).toBe(false);
      }
    }
  });

  it("is never read by the generator or the world's holes", () => {
    for (const file of ["src/game/generator.js", "src/lib/world.js", "src/lib/holes.js"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/@\/lib\/provinces|@\/lib\/province-courses|@\/lib\/province-looks/);
    }
  });
});