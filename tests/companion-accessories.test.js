import { describe, expect, it } from "vitest";
import { ACCESSORIES, SLOTS, fits, heldAccessories, slotOpen, wear, wornOf } from "@/rpg/companions/accessories";
import { adopt, dealNames, dealOffer } from "@/rpg/companions/care";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { kindOf as catalogueKind } from "@/economy/kinds";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Accessories (Ministry Permits milestone 6, step 6.15): never better or worse, two slots by Bond, latest wins.

const DAY = "2026-11-11";
const id = "c00000001";
function household() {
  const state = { ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } };
  const offer = dealOffer("device-a", 0)[0];
  return adopt(state, { offer, name: dealNames("device-a", offer)[0], id, today: DAY, seed: "device-a" });
}
const provinces = [{ id: "cinder-parish", name: "Cinder Parish", colors: { accent: "#f97316", wall: "#b91c1c" } }, { id: "soggy-bottom", name: "Soggy Bottom", colors: { accent: "#f59e0b", wall: "#fb7185" } }];
const freedom = (step = 4) => ({ standing: { "cinder-parish": step } });

describe("accessories", () => {
  it("open one slot at Firm friends and a second at Inseparable, through the Unlocks table", () => {
    expect(slotOpen("neck", id, { bond: { [id]: 1 } })).toBe(false);
    expect(slotOpen("neck", id, { bond: { [id]: 2 } })).toBe(true);
    expect(slotOpen("head", id, { bond: { [id]: 2 } })).toBe(false);
    expect(slotOpen("head", id, { bond: { [id]: 3 } })).toBe(true);
    expect(slotOpen("tail", id, { bond: { [id]: 4 } })).toBe(false);
  });

  it("are earned as a province's Freedom scarf in its colours, worked out and never stored", () => {
    expect(heldAccessories(freedom(3), provinces)).toEqual([]);
    expect(heldAccessories(freedom(4), provinces)).toEqual([{ id: "scarf:cinder-parish", accessory: "scarf", colours: ["#f97316", "#b91c1c"], province: "cinder-parish", name: "Cinder Parish" }]);
  });

  it("are worn only in an open slot, held, fitting and in their own slot; taking one off is allowed", () => {
    const held = heldAccessories(freedom(), provinces);
    const progress = { ...freedom(), bond: { [id]: 3 } };
    const state = household();
    const on = wear(state, { companionId: id, slot: "neck", heldId: "scarf:cinder-parish", held, progress, now: 10 });
    expect(on.companions.list[0].worn).toEqual({ neck: "scarf:cinder-parish", head: "", at: 10 });
    expect(wear(state, { companionId: id, slot: "head", heldId: "scarf:cinder-parish", held, progress })).toBe(state);
    expect(wear(state, { companionId: id, slot: "neck", heldId: "scarf:soggy-bottom", held, progress })).toBe(state);
    expect(wear(state, { companionId: id, slot: "neck", heldId: "scarf:cinder-parish", held, progress: freedom() })).toBe(state);
    const off = wear(on, { companionId: id, slot: "neck", heldId: null, held, progress, now: 20 });
    expect(off.companions.list[0].worn).toEqual({ neck: "", head: "", at: 20 });
    expect(wornOf(on.companions.list[0], held)).toEqual([{ slot: "neck", accessory: "scarf", colours: ["#f97316", "#b91c1c"] }]);
    expect(wornOf(on.companions.list[0], [])).toEqual([]);
    // Hats go on the birds (the owner, 2026-11-23); nothing goes where there is nothing to hold it.
    expect(fits({ accessory: "hat" }, "duck")).toBe(true);
    expect(fits({ accessory: "hat" }, "hen")).toBe(true);
    expect(fits({ accessory: "hat" }, "dog")).toBe(true);
    expect(fits({ accessory: "feathered" }, "duck")).toBe(true);
    expect(fits({ accessory: "feathered" }, "dog")).toBe(true);
    expect(fits({ accessory: "hat" }, "shore-crab")).toBe(false);
    expect(fits({ accessory: "bandana" }, "koi")).toBe(false);
    expect(fits({ accessory: "scarf" }, "frog")).toBe(false);
    expect(fits({ accessory: "hat" }, "frog")).toBe(true);
    // Batch 2 (2026-11-23): four more for each slot, appended.
    expect(ACCESSORIES.filter((a) => a.slot === "head").map((a) => a.id)).toEqual(["hat", "feathered", "bobble", "cap", "goggles", "partyhat"]);
    expect(ACCESSORIES.filter((a) => a.slot === "neck").map((a) => a.id)).toEqual(["bandana", "bow", "bell", "scarf", "rosette", "daisies", "bowtie", "tag", "satchel"]);
    expect(fits({ accessory: "goggles" }, "duck")).toBe(true);
    expect(fits({ accessory: "satchel" }, "koi")).toBe(false);
  });

  it("keep what is worn on the household entry: cleaned by shape, the later setting joins", () => {
    const held = heldAccessories(freedom(), provinces);
    const progress = { ...freedom(), bond: { [id]: 3 } };
    const a = sanitizeMinistry(wear(household(), { companionId: id, slot: "neck", heldId: "scarf:cinder-parish", held, progress, now: 100 }));
    const b = sanitizeMinistry(wear(household(), { companionId: id, slot: "neck", heldId: null, held, progress, now: 50 }));
    expect(mergeMinistry(a, b).companions.list[0].worn).toEqual({ neck: "scarf:cinder-parish", head: "", at: 100 });
    expect(mergeMinistry(b, a).companions.list[0].worn).toEqual({ neck: "scarf:cinder-parish", head: "", at: 100 });
    const hostile = household();
    hostile.companions.list[0].worn = { neck: "<script>", head: "hat:a-newer-kind", at: 5, extra: "x" };
    expect(sanitizeMinistry(hostile).companions.list[0].worn).toEqual({ neck: "", head: "hat:a-newer-kind", at: 5 });
    hostile.companions.list[0].worn = { neck: "bow", at: -1 };
    expect(sanitizeMinistry(hostile).companions.list[0].worn).toBeUndefined();
    expect(sanitizeMinistry(household()).companions.list[0].worn).toBeUndefined();
  });

  it("have a Catalogue kind for the counter, words in the voice, and two slots", () => {
    expect(catalogueKind("accessory")).toMatchObject({ sold: true, layer: "ministry" });
    expect(SLOTS).toEqual(["neck", "head"]);
    const en = TRANSLATIONS.en;
    for (const a of ACCESSORIES) expect(en[`compAcc_${a.id}`], a.id).toBeTruthy();
    for (const key of Object.keys(en).filter((k) => k.startsWith("compAcc"))) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
  });
});
