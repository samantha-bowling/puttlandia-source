import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { WEAR_ASSET, WEAR_KIND, cropAssets, cropKey, cropOf, cropParts, dressCrop } from "@/game/crop-dress";
import { PLANTS, dressSpot, emptyGarden, mergeGarden, sanitizeGarden, sow } from "@/game/home-layout";
import { HYBRIDS, HYBRID_IDS, hybridOf } from "@/game/tonic-list";
import { almanacKey, almanacPage, tonicSuits } from "@/game/tonics";
import { t } from "@/lib/i18n";
import { produceSheetOf, vegOf } from "@/rpg/pastimes/produce";
import { canLend, dressOf } from "@/rpg/dress";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const DAY = "2027-01-02";
const later = (n) => new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const spawn = () => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()));
  return g;
};
const dressed = (crop) => {
  const model = new THREE.Group();
  const group = dressCrop(THREE, model, crop, Object.fromEntries(cropAssets(crop).map((id) => [id, {}])), spawn);
  return { model, group };
};

describe("the named hybrids", () => {
  it("are each two tonics that suit their vegetable, named, described and riddled", () => {
    for (const id of HYBRID_IDS) {
      const { pair, only } = HYBRIDS[id];
      expect(pair).toHaveLength(2);
      const plants = only ? [only] : ["carrot", "broccoli", "chilli", "marrow", "eggplant"].filter((p) => pair.every((x) => tonicSuits(x, p)));
      expect(plants.length, id).toBeGreaterThan(0);
      for (const plant of plants) expect(hybridOf(plant, [...pair].reverse())).toBe(id);
      for (const key of ["hybrid_", "hybridAbout_", "hybridRiddle_"]) expect(t(key + id)).not.toBe(key + id);
    }
    expect(hybridOf("carrot", ["dragon", "glow"])).toBeNull();
    expect(hybridOf("eggplant", ["face"])).toBeNull();
  });

  it("draws their twists", () => {
    const at = (plant, treat, days = 7) => cropOf({ plant, day: DAY, treat }, later(PLANTS[plant].days + days));
    expect(cropParts(at("marrow", ["curl", "stretch"])).parts.every((p) => p.hose)).toBe(true);
    const cheese = cropParts(at("eggplant", ["giant", "face"], 14)).parts;
    const big = Math.max(...cheese.map((p) => p.s));
    expect(cheese.filter((p) => p.s === big)).toHaveLength(1);
    const near = cropParts(at("carrot", ["topsy", "hop"], 1)).parts;
    const far = cropParts(at("carrot", ["topsy", "hop"], 6)).parts;
    expect(Math.hypot(far[0].x, far[0].z)).toBeGreaterThan(Math.hypot(near[0].x, near[0].z));
    const fire = dressed(at("chilli", ["dragon", "glow"]));
    let flames = 0;
    fire.model.traverse((o) => (flames += o.isMesh && o.geometry.type === "ConeGeometry" ? 1 : 0));
    expect(flames).toBeGreaterThan(0);
    expect(typeof fire.model.userData.tick).toBe("function");
    const haunt = dressed(at("eggplant", ["ghost", "face"]));
    const veg = haunt.group.children.find((n) => n.type === "Group");
    const mats = [];
    veg.traverse((o) => o.isMesh && o.material.color?.getHexString() !== "faf6ec" && o.material.color?.getHexString() !== "211f1d" && mats.push(o.material));
    expect(mats.some((m) => m.opacity < 0.1)).toBe(true);
  });

  it("stand on the Almanac's pages as secrets until grown", () => {
    let g = emptyGarden();
    const page = almanacPage(g, "chilli");
    const bonfire = page.named.find((v) => v.hybrid === "bonfire");
    expect(bonfire).toBeTruthy();
    expect(bonfire.grown).toBeNull();
    expect(page.named.some((v) => v.hybrid === "hose")).toBe(false);
    g = { ...g, almanac: { [almanacKey("chilli", ["glow", "dragon"])]: { first: DAY, n: 1 } } };
    const grown = almanacPage(g, "chilli");
    expect(grown.named.find((v) => v.hybrid === "bonfire").grown).toEqual({ first: DAY, n: 1 });
    expect(grown.hybrids.some((v) => v.key === almanacKey("chilli", ["glow", "dragon"]))).toBe(false);
  });
});

describe("lending an accessory", () => {
  const held = [
    { id: "partyhat:a1", accessory: "partyhat", colours: ["#E98AA6", "#F9F5EC"] },
    { id: "bandana:b2", accessory: "bandana", colours: ["#E04B5A", "#3B6FD8"] },
  ];

  it("lends hats, bows and bow ties only, and draws what is still held", () => {
    expect(canLend(held[0])).toBe(true);
    expect(canLend(held[1])).toBe(false);
    expect(dressOf({ dress: { id: "partyhat:a1", at: 1 } }, held)).toEqual({ accessory: "partyhat", colours: ["#E98AA6", "#F9F5EC"] });
    expect(dressOf({ dress: { id: "partyhat:gone", at: 1 } }, held)).toBeNull();
    expect(dressOf({ dress: { id: "", at: 1 } }, held)).toBeNull();
    for (const id of Object.keys(WEAR_KIND)) expect(t(`compAcc_${id}`)).not.toBe(`compAcc_${id}`);
  });

  it("keeps it on the spot through a save, and the later choice when two devices meet", () => {
    let g = sow(emptyGarden(), "bed-1", 0, "marrow", DAY, { marrow: 1 });
    g = dressSpot(g, "bed-1:0", "partyhat:a1", 100);
    expect(g.spots["bed-1:0"].dress).toEqual({ id: "partyhat:a1", at: 100 });
    expect(dressSpot(g, "bed-1:0", "partyhat:a1", 200)).toBe(g);
    expect(dressSpot(g, "bed-9:0", "partyhat:a1", 200)).toBe(g);
    expect(sanitizeGarden(JSON.parse(JSON.stringify(g))).spots["bed-1:0"].dress).toEqual({ id: "partyhat:a1", at: 100 });
    expect(sanitizeGarden({ spots: { "bed-1:0": { ...g.spots["bed-1:0"], dress: { id: "BAD ID", at: 1 } } } }).spots["bed-1:0"].dress).toBeUndefined();
    const off = dressSpot(g, "bed-1:0", null, 300);
    expect(off.spots["bed-1:0"].dress).toEqual({ id: "", at: 300 });
    expect(mergeGarden(g, off).spots["bed-1:0"].dress.id).toBe("");
    expect(mergeGarden(off, g).spots["bed-1:0"].dress.id).toBe("");
  });

  it("puts the accessory on the biggest vegetable, and counts it at the show", () => {
    const entry = { plant: "marrow", day: DAY, treat: ["face"], dress: { id: "partyhat:a1", at: 1 } };
    const crop = { ...cropOf(entry, later(PLANTS.marrow.days + 7)), dress: dressOf(entry, held) };
    expect(cropAssets(crop)).toContain(WEAR_ASSET);
    expect(cropKey(crop)).toContain("partyhat");
    const { group } = dressed(crop);
    let worn = 0;
    group.traverse((o) => (worn += o.name === "dress" ? 1 : 0));
    expect(worn).toBe(1);
    const v = vegOf(entry, later(PLANTS.marrow.days + 7));
    expect(v.dress).toBe("partyhat");
    expect(produceSheetOf("prickly", "dressed", vegOf({ ...entry, treat: [] }, later(PLANTS.marrow.days + 2))).every((l) => l.ok)).toBe(true);
    expect(produceSheetOf("prickly", "dressed", vegOf({ plant: "marrow", day: DAY }, later(PLANTS.marrow.days + 2))).some((l) => l.ok)).toBe(false);
  });
});
