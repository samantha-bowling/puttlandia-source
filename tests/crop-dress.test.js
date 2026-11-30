import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { CROP_DAYS, CROP_FROM, cropAssets, cropKey, cropOf, cropParts, dressCrop } from "@/game/crop-dress";
import { GROW_DAYS, PLANTS, growthOf, plantParams } from "@/game/home-layout";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const DAY = "2026-12-01";
const later = (n) => new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const CROPS = ["carrot", "broccoli", "chilli", "marrow", "eggplant"];
const spot = (plant) => ({ plant, day: DAY });
const ripeDay = (plant, past = 0) => later(PLANTS[plant].days + past);

describe("the vegetables on a garden plant (produce show, phase 1)", () => {
  it("are carried by the five plants that grow as the generic bed plant, each with its own vegetable", () => {
    for (const id of CROPS) {
      expect(PLANTS[id].crop, id).toBe(true);
      expect(PLANTS[id].produce, id).toMatch(/^[a-z-]+-[0-9a-f]{6}$/);
    }
    expect(cropOf(spot("tomato"), later(9))).toBeNull();
    expect(cropOf(spot("pumpkin"), later(9))).toBeNull();
  });

  it("keep the plant leafy once ripe, so the generic plant's gold flower head never shows", () => {
    for (const id of CROPS) expect(plantParams(spot(id), ripeDay(id)).growth, id).toBe("leafy");
  });

  it("show nothing while the plant is young, and small green ones from its leafy stage", () => {
    for (const id of CROPS) {
      const plant = PLANTS[id];
      expect(cropParts(cropOf(spot(id), DAY, "b:0")).parts, id).toEqual([]);
      // The first day the plant is leafy, short of ripe.
      const leafy = Array.from({ length: plant.days }, (_, n) => later(n)).find((day) => growthOf(spot(id), day).growth >= CROP_FROM && !growthOf(spot(id), day).ripe);
      if (!leafy) continue;
      const parts = cropParts(cropOf(spot(id), leafy, "b:0")).parts;
      expect(parts.length, id).toBeGreaterThan(0);
      if (id === "chilli" || id === "eggplant") expect(parts.every((p) => p.green), id).toBe(true);
    }
  });

  it("keep growing, a little each day, for a week after ripe, then stay as they are", () => {
    expect(CROP_DAYS).toBe(7);
    const count = (id, past) => cropParts(cropOf(spot(id), ripeDay(id, past), "b:0")).parts.length;
    const size = (id, past) => Math.max(...cropParts(cropOf(spot(id), ripeDay(id, past), "b:0")).parts.map((p) => p.s));
    expect(count("chilli", 0)).toBe(3);
    expect(count("chilli", 7)).toBe(7);
    expect(cropParts(cropOf(spot("chilli"), ripeDay("chilli", 7), "b:0")).parts.every((p) => !p.green)).toBe(true);
    expect(count("eggplant", 0)).toBe(2);
    expect(count("eggplant", 7)).toBe(3);
    expect(count("marrow", 0)).toBe(1);
    expect(count("marrow", 7)).toBe(2);
    expect(count("carrot", 0)).toBe(3);
    expect(count("carrot", 7)).toBe(4);
    for (const id of CROPS) {
      expect(size(id, 7), id).toBeGreaterThan(size(id, 0));
      // Past the week, nothing changes.
      expect(cropKey(cropOf(spot(id), ripeDay(id, 30), "b:0")), id).toBe(cropKey(cropOf(spot(id), ripeDay(id, 7), "b:0")));
    }
    // Each day of the week looks different from the day before for the chilli and the marrow.
    for (const id of ["chilli", "marrow"]) {
      const keys = Array.from({ length: 8 }, (_, d) => cropKey(cropOf(spot(id), ripeDay(id, d), "b:0")));
      for (let d = 1; d < 8; d += 1) expect(keys[d], `${id} day ${d}`).not.toBe(keys[d - 1]);
    }
  });

  it("grows the carrot as carrots in the soil, in place of the leaves", () => {
    const { hideHost, parts, low } = cropParts(cropOf(spot("carrot"), ripeDay("carrot"), "b:0"));
    expect(hideHost).toBe(true);
    expect(parts.every((p) => p.y < 0)).toBe(true);
    expect(low).toBeGreaterThan(0);
  });

  it("is seeded by the spot and the day sown: the same everywhere, different from plant to plant", () => {
    const a = cropParts(cropOf(spot("chilli"), ripeDay("chilli", 3), "bed-1:0"));
    expect(cropParts(cropOf(spot("chilli"), ripeDay("chilli", 3), "bed-1:0"))).toEqual(a);
    expect(cropParts(cropOf(spot("chilli"), ripeDay("chilli", 3), "bed-1:1"))).not.toEqual(a);
    expect(cropAssets(cropOf(spot("chilli"), ripeDay("chilli", 3), "x"))).toEqual([PLANTS.chilli.produce]);
  });

  it("dresses a model with the vegetables, leaves out any whose model is missing, and takes a carrot's leaves off", () => {
    const veg = { createAsset: () => new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()) };
    const spawn = (mod) => mod.createAsset();
    const plant = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
      return g;
    };
    const chilli = cropOf(spot("chilli"), ripeDay("chilli", 7), "b:0");
    const model = plant();
    const group = dressCrop(THREE, model, chilli, { [PLANTS.chilli.produce]: veg }, spawn);
    expect(group.children).toHaveLength(7);
    expect(model.children).toHaveLength(2);
    expect(dressCrop(THREE, plant(), chilli, {}, spawn)).toBeNull();
    const carrot = plant();
    dressCrop(THREE, carrot, cropOf(spot("carrot"), ripeDay("carrot"), "b:0"), { [PLANTS.carrot.produce]: veg }, spawn);
    expect(carrot.children.map((c) => c.name)).toEqual(["crop"]);
  });

  it("puts the pumpkin on the same week's clock", () => {
    expect(GROW_DAYS).toBe(7);
    expect(growthOf(spot("pumpkin"), later(PLANTS.pumpkin.days + 7)).scale).toBe(PLANTS.pumpkin.grows);
  });
});
