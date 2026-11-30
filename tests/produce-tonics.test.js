import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { GIANT_DAYS, cropOf, cropParts, dressCrop } from "@/game/crop-dress";
import { PLANTS, emptyGarden, mergeGarden, pick, sanitizeGarden, sow } from "@/game/home-layout";
import { TONICS, TONIC_IDS } from "@/game/tonic-list";
import { VEG_PLANTS, almanacKey, almanacPage, almanacTally, logRipened, tend, tendProblem, tonicRoom, tonicSuits, tonicUsed, tonicsLeft } from "@/game/tonics";
import { TONIC_GIFT, TONIC_ROUND, tonicRoundOf, tonicsHeld } from "@/rpg/tonics";
import { t } from "@/lib/i18n";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const DAY = "2027-01-05";
const later = (n, from = DAY) => new Date(Date.parse(`${from}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const HELD = { curl: 2, face: 2, moustache: 1, float: 1, giant: 1, ghost: 1, egg: 1, glitter: 1, frosted: 1 };
const sown = (plant = "marrow") => sow(emptyGarden(), "bed-1", 0, plant, DAY, { [plant]: 1 });
const young = (plant = "marrow") => later(Math.ceil(PLANTS[plant].days / 3));
const leafy = (plant = "marrow") => later(Math.ceil((PLANTS[plant].days * 2) / 3));

describe("the garden's tonics (produce show, phase 2)", () => {
  it("names every tonic and its variant, and keeps a vegetable's own tonic to its vegetable", () => {
    for (const id of TONIC_IDS) {
      expect(t(`tonic_${id}`), id).not.toBe(`tonic_${id}`);
      expect(t(`variant_${id}`), id).not.toBe(`variant_${id}`);
      expect(t(`almanacAbout_${id}`), id).not.toBe(`almanacAbout_${id}`);
      if (TONICS[id].only) expect(PLANTS[TONICS[id].only].crop, id).toBe(true);
    }
    expect([...VEG_PLANTS].sort()).toEqual(["broccoli", "carrot", "chilli", "eggplant", "marrow"]);
    expect(tonicSuits("curl", "marrow")).toBe(true);
    expect(tonicSuits("curl", "chilli")).toBe(false);
    expect(tonicSuits("face", "tomato")).toBe(false);
  });

  it("takes one tonic while young and one more once leafy, never as a sprout, twice, or once ripe", () => {
    const garden = sown();
    const entry = (g, day) => ({ ...g.spots["bed-1:0"] });
    expect(tonicRoom(entry(garden), DAY)).toBe(0);
    expect(tend(garden, "bed-1", 0, "face", DAY, HELD)).toBe(garden);
    expect(tonicRoom(entry(garden), young())).toBe(1);
    const one = tend(garden, "bed-1", 0, "face", young(), HELD);
    expect(one.spots["bed-1:0"].treat).toEqual(["face"]);
    expect(tend(one, "bed-1", 0, "curl", young(), HELD)).toBe(one);
    expect(tendProblem(entry(one), "face", leafy(), tonicsLeft(one, HELD))).toBe("twice");
    const two = tend(one, "bed-1", 0, "curl", leafy(), HELD);
    expect(two.spots["bed-1:0"].treat).toEqual(["face", "curl"]);
    expect(tend(two, "bed-1", 0, "float", leafy(), HELD)).toBe(two);
    expect(tonicRoom(entry(two), later(PLANTS.marrow.days))).toBe(0);
  });

  it("uses tonics up, counts them by spot as well, and keeps Frost Powder to Frost", () => {
    let garden = sown();
    garden = tend(garden, "bed-1", 0, "moustache", young(), HELD);
    expect(tonicsLeft(garden, HELD).moustache).toBe(0);
    expect(tonicUsed({ ...garden, treated: {} }, "moustache")).toBe(1);
    expect(tendProblem({ plant: "marrow", day: "2027-06-01" }, "frosted", "2027-06-03", { frosted: 1 })).toBe("season");
    expect(tendProblem({ plant: "marrow", day: "2027-01-01" }, "frosted", "2027-01-03", { frosted: 1 })).toBeNull();
    expect(tendProblem({ plant: "marrow", day: "2027-01-01" }, "face", "2027-01-03", {})).toBe("none");
  });

  it("comes from Hollis's starter tin and one a month, the same for everyone", () => {
    expect(tonicsHeld("2026-11-30")).toEqual({ ...TONIC_GIFT });
    expect(tonicRoundOf("2026-12")).toBe(TONIC_ROUND[0]);
    expect(tonicRoundOf("2027-01")).toBe(TONIC_ROUND[1]);
    const held = tonicsHeld("2027-02-01");
    expect(held[TONIC_ROUND[0]]).toBe((TONIC_GIFT[TONIC_ROUND[0]] || 0) + 1);
    expect(held.ghost || 0).toBe(0);
    expect(held.giant || 0).toBe(0);
    for (const id of TONIC_ROUND) expect(TONICS[id].earned, id).toBeFalsy();
  });

  it("is kept in the save: sanitized by shape, and joined from two devices without losing a tonic", () => {
    const garden = tend(sown(), "bed-1", 0, "face", young(), HELD);
    const back = sanitizeGarden(JSON.parse(JSON.stringify({ ...garden, spots: { ...garden.spots, "bed-1:1": { plant: "marrow", day: DAY, treat: ["face", "BAD!", "face", "newtonic", "third"] } } })));
    expect(back.spots["bed-1:0"].treat).toEqual(["face"]);
    expect(back.spots["bed-1:1"].treat).toEqual(["face", "newtonic"]);
    expect(back.treated).toEqual({ face: 1 });
    // The untended copy of the same sowing loses to the tended one, either way round.
    expect(mergeGarden(sown(), garden).spots["bed-1:0"].treat).toEqual(["face"]);
    expect(mergeGarden(garden, sown()).spots["bed-1:0"].treat).toEqual(["face"]);
  });

  it("logs each vegetable in the Almanac as it ripens, once a spot, and pages it plain, signature first", () => {
    let garden = tend(sown(), "bed-1", 0, "curl", young(), HELD);
    const ripe = later(PLANTS.marrow.days);
    expect(logRipened(garden, young())).toBe(garden);
    garden = logRipened(garden, ripe);
    expect(garden.almanac[almanacKey("marrow", ["curl"])]).toEqual({ first: ripe, n: 1 });
    expect(logRipened(garden, later(3, ripe))).toBe(garden);
    garden = pick(garden, "bed-1", 0, ripe);
    garden = sow(garden, "bed-1", 0, "marrow", ripe, { marrow: 1 });
    garden = logRipened(garden, later(PLANTS.marrow.days, ripe));
    expect(garden.almanac["marrow|"].n).toBe(1);
    const page = almanacPage(garden, "marrow");
    expect(page.variants[0].treat).toEqual([]);
    expect(page.variants[1].treat).toEqual(["curl"]);
    expect(page.variants.every((v) => v.treat.every((id) => tonicSuits(id, "marrow")))).toBe(true);
    expect(almanacTally(garden).grown).toBe(2);
    const back = sanitizeGarden(JSON.parse(JSON.stringify(garden)));
    expect(back.almanac).toEqual(garden.almanac);
    expect(mergeGarden(back, { ...back, almanac: { "marrow|curl": { first: "2026-01-01", n: 5 } } }).almanac["marrow|curl"]).toEqual({ first: "2026-01-01", n: 5 });
  });
});

describe("what tonics do to the vegetables", () => {
  const spot = (plant, treat) => ({ plant, day: DAY, treat });
  const ripeOn = (plant, past = 0) => later(PLANTS[plant].days + past);
  const parts = (plant, treat, past = 0) => cropParts(cropOf(spot(plant, treat), ripeOn(plant, past), "b:0"));

  it("show only once the plant is ripe", () => {
    expect(cropParts(cropOf(spot("marrow", ["curl"]), leafy(), "b:0")).tonics).toEqual([]);
    expect(parts("marrow", ["curl"]).tonics).toEqual(["curl"]);
  });

  it("curl the zucchini, turn the carrots root up, lift the broccoli head and float the rest", () => {
    expect(parts("marrow", ["curl"]).parts.every((p) => p.curl)).toBe(true);
    expect(parts("carrot", ["topsy"]).parts.every((p) => p.rx === Math.PI && p.y > 0)).toBe(true);
    expect(parts("broccoli", ["cloud"]).parts[0].y).toBeGreaterThan(parts("broccoli", []).parts[0].y + 0.4);
    const floating = parts("chilli", ["float"]).parts;
    expect(floating.every((p, i) => p.y > parts("chilli", []).parts[i].y)).toBe(true);
  });

  it("grow a Giant on for a fortnight, well past a plain week's size", () => {
    const plain = Math.max(...parts("broccoli", [], 30).parts.map((p) => p.s));
    const giant = Math.max(...parts("broccoli", ["giant"], 30).parts.map((p) => p.s));
    expect(cropOf(spot("broccoli", ["giant"]), ripeOn("broccoli", 30), "b").past).toBe(GIANT_DAYS);
    expect(giant / plain).toBeCloseTo(2.5, 1);
  });

  it("are drawn on the vegetables: faces, a moustache, a ghostly fade, a finish, and motion where they move", () => {
    const veg = { createAsset: () => new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), new THREE.MeshStandardMaterial({ vertexColors: false })) };
    const spawn = (mod) => mod.createAsset();
    const host = () => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    const mods = (plant) => ({ [PLANTS[plant].produce]: veg });
    const faced = dressCrop(THREE, host(), cropOf(spot("eggplant", ["face", "moustache"]), ripeOn("eggplant"), "b"), mods("eggplant"), spawn);
    // Two eggplants, each wearing its face: two eyes and two pupils, and a moustache of two halves, fastened to it.
    expect(faced.children.length).toBe(2);
    for (const veg of faced.children) expect(veg.children.filter((n) => n.isMesh && ["faf6ec", "211f1d", "574836"].includes(n.material.color.getHexString())).length).toBe(6);
    const ghost = dressCrop(THREE, host(), cropOf(spot("chilli", ["ghost"]), ripeOn("chilli"), "b"), mods("chilli"), spawn);
    expect(ghost.children.every((node) => node.material.transparent && node.material.opacity < 0.5)).toBe(true);
    const model = host();
    dressCrop(THREE, model, cropOf(spot("chilli", ["float"]), ripeOn("chilli"), "b"), mods("chilli"), spawn);
    expect(typeof model.userData.tick).toBe("function");
    const still = host();
    dressCrop(THREE, still, cropOf(spot("chilli", ["face"]), ripeOn("chilli"), "b"), mods("chilli"), spawn);
    expect(still.userData.tick).toBeUndefined();
    const curled = dressCrop(THREE, host(), cropOf(spot("marrow", ["curl"]), ripeOn("marrow"), "b"), mods("marrow"), spawn);
    expect(curled.children.length).toBe(1);
  });
});
