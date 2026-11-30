import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { cropAssets, cropOf, dressCrop } from "@/game/crop-dress";
import { PLANTS, emptyGarden } from "@/game/home-layout";
import { produceWeekend } from "@/lib/clock";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { basketEntrants, rosettesOf, withProduce } from "@/rpg/pastimes/produce";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

describe("Produce Show phase 5", () => {
  const show = produceWeekend("2027-03");

  it("enters plain vegetables from the basket, as ripe on the day", () => {
    const garden = { ...emptyGarden(), basket: { carrot: 2, chilli: 1, tomato: 4 } };
    const out = basketEntrants(garden, show.sat);
    expect(out.map((e) => e.spot).sort()).toEqual(["basket:carrot", "basket:chilli"]);
    for (const e of out) {
      expect(e.basket).toBe(true);
      expect(e.veg.plain).toBe(true);
      expect(e.veg.kilos).toBeGreaterThan(0);
    }
    expect(basketEntrants(emptyGarden(), show.sat)).toEqual([]);
  });

  it("keeps the spot a rosette was won with, for its tag, but not a basket entry's", () => {
    const judged = { classes: { heaviest: { rosette: 2 }, peculiar: { rosette: 1 }, dressed: { rosette: 0 } }, best: null };
    const entries = { heaviest: { spot: "bed-1:0", sown: "2027-03-01" }, peculiar: {}, dressed: { spot: "bed-2:1", sown: "2027-03-02" } };
    const state = withProduce({}, { show, day: show.sat, judged, entries });
    expect(state.produce["2027-03"].heaviest).toEqual({ best: 2, at: show.sat, spot: "bed-1:0", sown: "2027-03-01" });
    expect(state.produce["2027-03"].peculiar).toEqual({ best: 1, at: show.sat });
    expect(rosettesOf(state.produce, "bed-1:0", "2027-03-01")).toEqual([{ month: "2027-03", cls: "heaviest", best: 2 }]);
    expect(rosettesOf(state.produce, "bed-1:0", "2027-02-01")).toEqual([]);
    const kept = sanitizeMinistry({ ...emptyMinistry(), produce: JSON.parse(JSON.stringify(state.produce)) });
    expect(kept.produce["2027-03"].dressed).toEqual({ best: 0, at: show.sat, spot: "bed-2:1", sown: "2027-03-02" });
    // A Best in Show from the basket pays but paints no plant.
    const fromBasket = withProduce({}, { show, day: show.sat, judged: { classes: { heaviest: { rosette: 2 } }, best: "heaviest", band: "silver" }, entries: { heaviest: {} } });
    expect(fromBasket.produce["2027-03"].best).toBeUndefined();
  });

  it("draws the Snailchini as its own smooth coil, coloured so the tonics work on it", () => {
    const crop = cropOf({ plant: "marrow", day: "2027-01-02", treat: ["curl"] }, "2027-01-20");
    const model = new THREE.Group();
    const group = dressCrop(THREE, model, crop, Object.fromEntries(cropAssets(crop).map((id) => [id, {}])), () => null);
    expect(group).toBeTruthy();
    const coils = [];
    group.traverse((o) => o.name === "snailchini" && coils.push(o));
    expect(coils.length).toBeGreaterThan(0);
    const mesh = coils[0].children[0];
    expect(mesh.geometry.attributes.color.count).toBe(mesh.geometry.attributes.position.count);
    expect(PLANTS.marrow.crop).toBe(true);
  });
});
