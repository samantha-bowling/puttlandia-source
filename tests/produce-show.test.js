import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { cropAssets, cropOf, cropParts, dressCrop, setCropWatcher } from "@/game/crop-dress";
import { createModelFitter } from "@/game/fit-model";
import { PLANTS, emptyGarden, sow } from "@/game/home-layout";
import { tend } from "@/game/tonics";
import { produceWeekend, showWeekend } from "@/lib/clock";
import { DAILY_SOURCES, PRODUCE_BEST_PAY, PRODUCE_PAY } from "@/economy/sources";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { t } from "@/lib/i18n";
import {
  CLASSES,
  PRIZE_TONICS,
  classRosette,
  entrantsOf,
  judgeShow,
  prizeTonics,
  produceBand,
  produceClaimsFor,
  produceJudgesOf,
  produceOn,
  produceRemarkKey,
  produceRivalEntry,
  produceRivalResult,
  produceSheetOf,
  produceTasteKey,
  produceTipKey,
  vegOf,
  withProduce,
} from "@/rpg/pastimes/produce";
import { tonicsHeld } from "@/rpg/tonics";
import { firstPicks, platePicture } from "@/rpg/ui/Produce";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const DAY = "2027-01-02";
const later = (n, from = DAY) => new Date(Date.parse(`${from}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const HELD = { curl: 2, face: 2, moustache: 2, float: 1, giant: 1, ghost: 1, glitter: 1, frosted: 1 };
const TEMPERAMENTS = ["proper", "mischief", "sunny", "shy", "prickly"];

// A garden with ripe vegetables: a marrow grown on, a curled marrow, a broccoli with a face and a moustache.
function garden() {
  let g = emptyGarden();
  g = sow(g, "bed-1", 0, "marrow", DAY, { marrow: 3, broccoli: 1 });
  g = sow(g, "bed-1", 1, "marrow", DAY, { marrow: 2, broccoli: 1 });
  g = sow(g, "bed-1", 2, "broccoli", DAY, { marrow: 2, broccoli: 1 });
  const young = later(Math.ceil(PLANTS.marrow.days / 3));
  g = tend(g, "bed-1", 1, "curl", young, HELD);
  g = tend(g, "bed-1", 2, "face", later(Math.ceil(PLANTS.broccoli.days / 3)), HELD);
  g = tend(g, "bed-1", 2, "moustache", later(Math.ceil((PLANTS.broccoli.days * 2) / 3)), HELD);
  return g;
}

describe("the produce show's calendar", () => {
  it("falls on the middle weekend, never the car show's", () => {
    for (let m = 1; m <= 24; m += 1) {
      const month = `2027-${String(((m - 1) % 12) + 1).padStart(2, "0")}`;
      const show = produceWeekend(month);
      expect(show, month).not.toBeNull();
      const d = Number(show.sat.slice(8));
      expect(d).toBeGreaterThanOrEqual(11);
      expect(d).toBeLessThanOrEqual(17);
      expect(new Date(`${show.sat}T00:00:00Z`).getUTCDay()).toBe(6);
      expect(showWeekend(month)?.sat).not.toBe(show.sat);
      expect(produceOn(show.sat)).toEqual(show);
      expect(produceOn(show.sun)).toEqual(show);
      expect(produceOn(later(-1, show.sat))).toBeNull();
    }
    expect(produceWeekend("nope")).toBeNull();
  });

  it("pays a class by the step and Best in Show once, on the Saturday only", () => {
    const show = produceWeekend("2027-03");
    for (const cls of CLASSES)
      for (let r = 0; r < 3; r += 1) {
        const src = DAILY_SOURCES[`produce_${cls}_${r}`];
        expect(src, `${cls}_${r}`).toBeTruthy();
        expect(src.only(show.sat)).toBe(true);
        expect(src.only(show.sun)).toBe(false);
      }
    expect(DAILY_SOURCES.produce_best.only(show.sat)).toBe(true);
    const judged = { classes: { heaviest: { rosette: 2 }, peculiar: { rosette: 0 }, dressed: null }, best: "heaviest" };
    const claims = produceClaimsFor(show, judged);
    const total = claims.reduce((n, [, , c]) => n + c, 0);
    expect(total).toBe(PRODUCE_PAY[2] + PRODUCE_PAY[0] + PRODUCE_BEST_PAY);
    expect(claims.every(([, day]) => day === show.sat)).toBe(true);
  });
});

describe("the judges and the judging", () => {
  it("deals three different judges a month, the same for everyone", () => {
    const a = produceJudgesOf("2027-03");
    expect(a).toHaveLength(3);
    expect(new Set(a.map((j) => j.person)).size).toBe(3);
    expect(produceJudgesOf("2027-03")).toEqual(a);
  });

  it("weighs and reads a vegetable as it has grown", () => {
    const g = garden();
    const ripe = later(PLANTS.marrow.days + 7);
    const plain = vegOf(g.spots["bed-1:0"], ripe);
    expect(plain.plain).toBe(true);
    expect(plain.kilos).toBeGreaterThan(0);
    expect(plain.kilos).toBeGreaterThan(vegOf(g.spots["bed-1:0"], later(PLANTS.marrow.days)).kilos);
    const curled = vegOf(g.spots["bed-1:1"], ripe);
    expect(curled.signature).toBe(true);
    expect(curled.strange).toBe(true);
    const dressed = vegOf(g.spots["bed-1:2"], ripe);
    expect(dressed.face && dressed.moustache && dressed.onlyDressed).toBe(true);
    expect(vegOf({ plant: "tulip", day: DAY }, ripe)).toBeNull();
  });

  it("lists the ripe vegetables to enter and picks one a class", () => {
    const g = garden();
    expect(entrantsOf(g, later(1))).toEqual([]);
    const ripe = later(PLANTS.marrow.days + 7);
    const entrants = entrantsOf(g, ripe);
    expect(entrants.map((e) => e.spot).sort()).toEqual(["bed-1:0", "bed-1:1", "bed-1:2"]);
    const picks = firstPicks(entrants);
    expect(picks.peculiar).toBe("bed-1:1");
    expect(picks.dressed).toBe("bed-1:2");
    expect(picks.heaviest).toBe("bed-1:0");
    expect(firstPicks(entrants.slice(0, 1)).dressed).toBeNull();
  });

  it("writes every judge's sheet two lines a class, in words the screens have", () => {
    const v = vegOf(garden().spots["bed-1:2"], later(PLANTS.broccoli.days + 7));
    for (const temperament of TEMPERAMENTS) {
      expect(t(produceTasteKey(temperament))).not.toBe(produceTasteKey(temperament));
      for (let m = 0; m < 3; m += 1) expect(t(produceRemarkKey(temperament, m))).not.toBe(produceRemarkKey(temperament, m));
      for (const cls of CLASSES) {
        const lines = produceSheetOf(temperament, cls, v);
        expect(lines).toHaveLength(2);
        for (const l of lines) expect(t(l.look), l.look).not.toBe(l.look);
        expect(t(produceTipKey(temperament, cls))).not.toBe(produceTipKey(temperament, cls));
        expect(t(`produceClass_${cls}`)).not.toBe(`produceClass_${cls}`);
      }
    }
  });

  it("gives a class its rosette by the marks, and Best in Show for three Excellents", () => {
    expect([0, 1, 2, 3, 4, 6].map(classRosette)).toEqual([0, 0, 1, 1, 2, 2]);
    const judges = [
      { person: "a", temperament: "sunny" },
      { person: "b", temperament: "mischief" },
      { person: "c", temperament: "sunny" },
    ];
    const v = vegOf({ plant: "broccoli", day: DAY, treat: ["face", "glitter"] }, later(PLANTS.broccoli.days + 3));
    const judged = judgeShow(judges, { heaviest: null, peculiar: null, dressed: v });
    expect(judged.classes.heaviest).toBeNull();
    expect(judged.classes.dressed.sum).toBe(6);
    expect(judged.best).toBe("dressed");
    expect(judged.band).toBe("silver");
  });
});

describe("the record, the prizes and the band", () => {
  const show = produceWeekend("2027-03");
  const judged = { classes: { heaviest: { rosette: 2 }, peculiar: { rosette: 1 }, dressed: { rosette: 2 } }, firsts: 2, best: "dressed", band: "gold" };
  const entries = { heaviest: { spot: "bed-1:0", sown: DAY }, peculiar: { spot: "bed-1:1", sown: DAY }, dressed: { spot: "bed-1:2", sown: DAY } };

  it("keeps the better rosette a class, wins a tonic a First Prize, and paints Best in Show's plant", () => {
    const state = withProduce({}, { show, day: show.sat, judged, entries });
    expect(state.produce["2027-03"].heaviest).toEqual({ best: 2, at: show.sat, spot: "bed-1:0", sown: DAY });
    const worse = withProduce(state, { show, day: show.sun, judged: { classes: { heaviest: { rosette: 0 } } }, entries });
    expect(worse).toBe(state);
    expect(prizeTonics(state.produce)).toEqual({ [PRIZE_TONICS.heaviest]: 1, [PRIZE_TONICS.dressed]: 1 });
    expect(tonicsHeld(show.sat, state.produce)[PRIZE_TONICS.dressed]).toBeGreaterThanOrEqual(1 + (tonicsHeld(show.sat)[PRIZE_TONICS.dressed] || 0));
    expect(produceBand(state.produce, "bed-1:2", DAY)).toBe("gold");
    expect(produceBand(state.produce, "bed-1:2", later(1))).toBeNull();
  });

  it("survives the Ministry record's save and merge", () => {
    const a = { ...emptyMinistry(), produce: withProduce({}, { show, day: show.sat, judged, entries }).produce };
    const clean = sanitizeMinistry(JSON.parse(JSON.stringify(a)));
    expect(clean.produce["2027-03"].best).toEqual({ spot: "bed-1:2", sown: DAY, band: "gold", at: show.sat });
    const b = { ...emptyMinistry(), produce: { "2027-03": { peculiar: { best: 2, at: show.sun }, best: { spot: "bed-1:1", sown: DAY, band: "holo", at: show.sun } } } };
    const merged = mergeMinistry(a, b);
    expect(merged.produce["2027-03"].peculiar.best).toBe(2);
    expect(merged.produce["2027-03"].heaviest.best).toBe(2);
    expect(merged.produce["2027-03"].best.band).toBe("holo");
    const junk = sanitizeMinistry({ ...emptyMinistry(), produce: { "2027-03": { heaviest: { best: 9, at: "2027-04-01" }, best: { spot: "x", sown: DAY, band: "plaid", at: show.sat } } } });
    expect(junk.produce?.["2027-03"]).toBeUndefined();
  });
});

describe("the rivals and the plate", () => {
  it("enters a rival's vegetables the same for everyone, and scores the match", () => {
    const show = produceWeekend("2027-03");
    const judges = produceJudgesOf(show.month);
    const a = produceRivalEntry("walker:test", show, judges);
    expect(produceRivalEntry("walker:test", show, judges)).toEqual(a);
    for (const cls of CLASSES) expect(a.entries[cls]).toBeTruthy();
    expect(produceRivalResult(a.result, a.result)).toBe("halved");
    const better = { classes: { heaviest: { rosette: 2 }, peculiar: { rosette: 2 }, dressed: { rosette: 2 } }, best: "heaviest" };
    expect(produceRivalResult(better, a.result)).toBe(a.result.best && CLASSES.every((c) => a.result.classes[c].rosette === 2) ? "halved" : "won");
  });

  it("lays a vegetable on a show plate, off its plant", () => {
    const g = garden();
    const ripe = later(PLANTS.marrow.days + 7);
    const spec = platePicture(g.spots["bed-1:1"], ripe);
    expect(spec.crop.plate).toBe(true);
    const parts = cropParts(spec.crop);
    expect(parts.hideHost).toBe(true);
    expect(parts.plate).toBe(true);
    const model = new THREE.Group();
    model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    const spawn = () => {
      const g2 = new THREE.Group();
      g2.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()));
      return g2;
    };
    const crop = dressCrop(THREE, model, spec.crop, Object.fromEntries(cropAssets(spec.crop).map((id) => [id, {}])), spawn);
    expect(crop).toBeTruthy();
    let plate = false;
    model.traverse((o) => (plate ||= o.name === "plate"));
    expect(plate).toBe(true);
    expect(cropOf(g.spots["bed-1:1"], ripe)).toBeTruthy();
  });

  it("keeps a floating plate bobbing wherever it is fitted, the town's tables too", () => {
    const tickers = [];
    const fit = createModelFitter(THREE, tickers);
    const crop = { ...cropOf({ plant: "broccoli", day: DAY, treat: ["float"] }, later(PLANTS.broccoli.days + 2)), plate: true };
    const model = new THREE.Group();
    model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    const spawn = () => {
      const g2 = new THREE.Group();
      g2.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()));
      return g2;
    };
    dressCrop(THREE, model, crop, Object.fromEntries(cropAssets(crop).map((id) => [id, {}])), spawn);
    const holder = fit(model, { fixedScale: 1 });
    expect(tickers).toHaveLength(1);
    expect(holder.userData.ticker).toBe(tickers[0]);
    const veg = model.getObjectByName("crop").children.find((n) => n.type === "Group");
    const before = veg.position.y;
    tickers[0](0.9, 0.016);
    expect(veg.position.y).not.toBe(before);
  });

  it("ducks Hush Powder's vegetables while the citizen is near, and brings them back once they go", () => {
    const crop = cropOf({ plant: "eggplant", day: DAY, treat: ["shy"] }, later(PLANTS.eggplant.days + 2));
    const model = new THREE.Group();
    const spawn = () => {
      const g2 = new THREE.Group();
      g2.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()));
      return g2;
    };
    const group = dressCrop(THREE, model, crop, Object.fromEntries(cropAssets(crop).map((id) => [id, {}])), spawn);
    const veg = group.children.find((n) => n.type === "Group");
    model.updateMatrixWorld(true);
    setCropWatcher({ x: 10, z: 10 });
    for (let i = 0; i < 60; i += 1) model.userData.tick(0.3 + i / 60, 1 / 60);
    const away = veg.position.y;
    setCropWatcher({ x: 0, z: 0.3 });
    for (let i = 0; i < 60; i += 1) model.userData.tick(1.3 + i / 60, 1 / 60);
    expect(veg.position.y).toBeLessThan(away - 0.05);
    setCropWatcher({ x: 10, z: 10 });
    for (let i = 0; i < 180; i += 1) model.userData.tick(2.3 + i / 60, 1 / 60);
    expect(veg.position.y).toBeCloseTo(away, 2);
    setCropWatcher(null);
  });
});
