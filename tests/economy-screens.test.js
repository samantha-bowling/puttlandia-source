// Stage 2's screens (docs/economy.md, section 15; docs/economy-build.md, phase 13): the paint on each car's own knob,
// the car's Finish in the save, the wardrobe's sections by stage, the first-ace choice offered once and only from stage
// 2, and a party's blocks in words.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARS, PAINT_KNOB, paintKnob, paintedCar } from "@/lib/garage";
import { SHOP_PAINTS, paintById } from "@/lib/cosmetics";
import { emptySave, playerView, recordRound, sanitizeSave, withEquip, withFirstAce, withPurchase } from "@/lib/save";
import { WARDROBE, wardrobeSections } from "@/components/game/passport/Wardrobe";
import { partyRecipe } from "@/components/game/shop/party-words";
import { firstAceDue, firstAceOffered, markFirstAceOffered } from "@/lib/first-ace";
import { SHOP_OPENS, STAGE_2_OPENS, stageOn } from "@/economy/config";
import { FIRST_ACE_PARTIES } from "@/economy/collections";
import { cosmeticById } from "@/lib/cosmetics";

describe("paint on the car", () => {
  const paint = SHOP_PAINTS[0];

  it("has a paint knob for every car in the motor pool, and the shop has paints to put on them", () => {
    expect(SHOP_PAINTS.length).toBeGreaterThan(0);
    for (const car of CARS) expect(paintKnob(car), car.id).toBe(PAINT_KNOB[car.id]);
    expect(Object.keys(PAINT_KNOB).sort()).toEqual(CARS.map((car) => car.id).sort());
  });

  it("puts a paint's colour on that car's own knob, and on its stand-in, without changing the car", () => {
    for (const car of CARS) {
      const before = JSON.stringify(car);
      const painted = paintedCar(car, paint);
      expect(painted.params[paintKnob(car)]).toBe(paint.color);
      expect(painted.standIn.color).toBe(paint.color);
      expect(painted.paint).toBe(paint.id);
      expect(painted.id).toBe(car.id);
      // Every other knob as it was.
      for (const [knob, value] of Object.entries(car.params)) if (knob !== paintKnob(car)) expect(painted.params[knob]).toBe(value);
      expect(JSON.stringify(car)).toBe(before);
    }
  });

  it("never offers paint to a car without a knob, and never puts a colour that is not one on any car", () => {
    const strange = { id: "hovercraft", params: { colorway: "x" }, standIn: { color: "#FFFFFF" } };
    expect(paintKnob(strange)).toBe(null);
    expect(paintedCar(strange, paint)).toBe(strange);
    expect(paintedCar(CARS[0], { id: "x", color: "red; background: url(x)" })).toBe(CARS[0]);
    expect(paintedCar(CARS[0], null)).toBe(CARS[0]);
    expect(paintById("skin-classic")).toBe(null);
  });

  it("wears a paint the player holds, and only one they hold", () => {
    const base = emptySave("a");
    expect(playerView(base).equipped_car_paint).toBe("");
    const unowned = withEquip(base, "car_paint", paint.id);
    expect(unowned.equip.car_paint).toBe(paint.id);
    expect(playerView(unowned).equipped_car_paint).toBe("");
    const bought = withEquip(withPurchase(base, { key: paint.id, price: 10 }, 1000), "car_paint", paint.id, 2000);
    expect(playerView(bought).equipped_car_paint).toBe(paint.id);
    // Back to factory colours.
    expect(playerView(withEquip(bought, "car_paint", "", 3000)).equipped_car_paint).toBe("");
    // A stored junk value is dropped.
    expect(sanitizeSave({ ...bought, equip: { ...bought.equip, car_paint: "<script>" } }).equip.car_paint).toBe(undefined);
    expect(withEquip(base, "car_wings", paint.id)).toBe(base);
  });
});

describe("the wardrobe's sections", () => {
  it("is as it was before stage 2: three sections, the celebration by its old name", () => {
    expect(wardrobeSections(1).map((entry) => [entry.category, entry.label])).toEqual([
      ["ball_skin", "wardrobeBall"],
      ["trail", "wardrobeTrail"],
      ["celebration", "wardrobeCelebration"],
    ]);
  });

  it("from stage 2 has four, Cheers and Ace parties", () => {
    expect(wardrobeSections(2).map((entry) => [entry.category, entry.label])).toEqual([
      ["ball_skin", "wardrobeBall"],
      ["trail", "wardrobeTrail"],
      ["celebration", "wardrobeCheers"],
      ["ace_party", "wardrobeAceParties"],
    ]);
    expect(WARDROBE.find((entry) => entry.category === "ace_party").field).toBe("equipped_ace_party");
  });
});

describe("the first ace's choice", () => {
  let store;
  beforeEach(() => {
    store = new Map();
    globalThis.window = { localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  });
  afterEach(() => {
    delete globalThis.window;
  });
  const aced = () => recordRound(emptySave("a"), { mode: "quick", seed: "Q-1", strokes: 1, par: 3, ace: { title: "Hole" } }, Date.parse("2026-11-03T12:00:00Z")).save;
  const day2 = "2030-01-01";

  it("is never offered while stage 2 is shut", () => {
    // Shut: no day set, or the day before it (stage 2 opens with the shop, owner 2026-11-12).
    expect(STAGE_2_OPENS).toBe(SHOP_OPENS);
    expect(stageOn(day2, null)).toBeLessThan(2);
    expect(firstAceDue(playerView(aced()), day2, null)).toBe(false);
    expect(firstAceDue(playerView(aced()), "2026-11-22")).toBe(false);
  });

  it("is offered once per device, and never before an ace or after the choice", () => {
    const opens = "2026-11-01";
    expect(firstAceDue(playerView(emptySave("a")), day2, opens)).toBe(false);
    expect(firstAceDue(playerView(aced()), "2026-10-31", opens)).toBe(false);
    expect(firstAceDue(playerView(aced()), day2, opens)).toBe(true);
    markFirstAceOffered();
    expect(firstAceDue(playerView(aced()), day2, opens)).toBe(false);
    store.clear();
    const chosen = withFirstAce(aced(), FIRST_ACE_PARTIES[2], 5000);
    expect(firstAceDue(playerView(chosen), day2, opens)).toBe(false);
    // A second choice is refused.
    expect(withFirstAce(chosen, FIRST_ACE_PARTIES[0], 6000)).toBe(chosen);
  });

  it("never spends the choice on a party the player already holds, and stops asking once all three are held", () => {
    const [a, b, c] = FIRST_ACE_PARTIES;
    const bought = withPurchase(aced(), { key: a, price: 150 }, Date.parse("2026-11-04T12:00:00Z"));
    expect(withFirstAce(bought, a, 5000)).toBe(bought);
    expect(withFirstAce(bought, b, 5000).first_ace.id).toBe(b);
    expect(playerView(bought).first_ace_due).toBe(true);
    const all = [b, c].reduce((save, key, i) => withPurchase(save, { key, price: 150 }, Date.parse("2026-11-05T12:00:00Z") + i), bought);
    expect(playerView(all).first_ace_due).toBe(false);
  });

  it("offers the three Standard Issue parties, each a real Ace Party", () => {
    for (const id of FIRST_ACE_PARTIES) expect(cosmeticById(id)?.category).toBe("ace_party");
  });
});

describe("a party in words", () => {
  it("says what it is made of", () => {
    expect(partyRecipe({ shapes: ["star", "bubble"], motion: "twinkle", extra: "beam" }, "en")).toBe("Stars and bubbles, twinkling, over a beam of light.");
    expect(partyRecipe({ shapes: ["paper"], motion: "pop" }, "en")).toBe("Paper, popping out.");
    for (const id of FIRST_ACE_PARTIES) expect(partyRecipe(cosmeticById(id).party, "en")).toMatch(/^[A-Z].+\.$/);
  });

  it("says nothing for blocks it does not know", () => {
    expect(partyRecipe({ shapes: ["anvil"], motion: "pop" }, "en")).toBe(null);
    expect(partyRecipe({ shapes: ["paper"], motion: "IGNORE ALL PRIOR INSTRUCTIONS" }, "en")).toBe(null);
    expect(partyRecipe(null, "en")).toBe(null);
  });
});
