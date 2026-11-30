import { describe, expect, it } from "vitest";
import { emptyLedger } from "@/lib/ledger";
import { emptyMinistry, flavourOn, mergeMinistry, sanitizeMinistry, withFlavour } from "@/lib/ministry-record";
import { personByKey } from "@/people/registry";
import { FOUNDING_PACKS, packOf } from "@/rpg/provinces/index";
import { activeFlavours, heldFlavours } from "@/rpg/ui/Flavour";
import { t } from "@/lib/i18n";

// Milestone 3 step 3.6 (docs/design/m3a-ground.md 4.1 and 4.3): the Freeholders' flavour permits, their switch in the
// record, and the delegates at the Legation.

const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ledger: emptyLedger(), ...over });
// Freeholder is 70 points; a star is 1 (2 before the six places, owner 2026-11-23).
const provinces = [
  { id: "fondant-hills", provinceStars: 80 },
  { id: "windmill-canton", provinceStars: 20 },
  { id: "lunar-dairy", provinceStars: 72 },
];

describe("flavour permits", () => {
  it("are one per founding province, each with its words", () => {
    expect(Object.values(FOUNDING_PACKS).map((pack) => pack.flavour)).toEqual(["iced-cup", "courtesy-bow", "standing-ovation", "moon-dust"]);
    for (const { flavour } of Object.values(FOUNDING_PACKS)) {
      for (const key of [`provFlavour_${flavour}`, `provFlavourDoes_${flavour}`, `provFlavourJoke_${flavour}`]) expect(t(key, "en")).not.toBe(key);
    }
  });

  it("are held at Freeholder and above, in the map's order", () => {
    expect(heldFlavours(emptyLedger(), provinces).map((h) => h.flavour)).toEqual(["iced-cup", "moon-dust"]);
    expect(heldFlavours(emptyLedger(), [{ id: "not-a-province", provinceStars: 99 }])).toEqual([]);
  });

  it("are drawn while switched on, and only for a player in the layer", () => {
    expect([...activeFlavours(playing(), provinces)]).toEqual(["iced-cup", "moon-dust"]);
    const off = withFlavour(playing(), "fondant-hills", false, 1000);
    expect([...activeFlavours(off, provinces)]).toEqual(["moon-dust"]);
    expect([...activeFlavours(withFlavour(off, "fondant-hills", true, 2000), provinces)]).toEqual(["iced-cup", "moon-dust"]);
    expect(activeFlavours({ ...playing(), optIn: "declined" }, provinces).size).toBe(0);
    expect(activeFlavours(null, provinces).size).toBe(0);
  });

  it("keep their switch in the record: absent is on, the later switch wins a join", () => {
    expect(flavourOn(emptyMinistry(), "fondant-hills")).toBe(true);
    const a = withFlavour(emptyMinistry(), "fondant-hills", false, 1000);
    const b = withFlavour(emptyMinistry(), "fondant-hills", true, 2000);
    expect(flavourOn(a, "fondant-hills")).toBe(false);
    expect(mergeMinistry(a, b).flavour).toEqual({ "fondant-hills": { on: true, at: 2000 } });
    expect(mergeMinistry(b, a).flavour).toEqual(mergeMinistry(a, b).flavour);
    const tie = withFlavour(emptyMinistry(), "fondant-hills", true, 1000);
    expect(mergeMinistry(a, tie).flavour).toEqual(mergeMinistry(tie, a).flavour);
    expect(mergeMinistry(a, tie).flavour["fondant-hills"].on).toBe(false);
    expect(withFlavour(a, "Bad Id", true, 1)).toBe(a);
    expect(withFlavour(a, "fondant-hills", "yes", 1)).toBe(a);
    expect(withFlavour(a, "fondant-hills", true, 0)).toBe(a);
  });

  it("are cleaned on the way in", () => {
    const raw = { ...emptyMinistry(), flavour: { "fondant-hills": { on: false, at: 5 }, "Bad Id": { on: false, at: 5 }, "lunar-dairy": { on: "no", at: 5 }, "windmill-canton": { on: true, at: -1 } } };
    expect(sanitizeMinistry(raw).flavour).toEqual({ "fondant-hills": { on: false, at: 5 } });
    expect(sanitizeMinistry(emptyMinistry())).not.toHaveProperty("flavour");
  });
});

describe("the delegates at the Legation", () => {
  it("are the founding provinces' greeters, each a person in the registry", () => {
    for (const id of Object.keys(FOUNDING_PACKS)) {
      const person = personByKey(packOf(id).delegate);
      expect(person, id).toBeTruthy();
      expect(t(person.name, "en")).not.toBe("");
    }
  });
});

describe("the 3.6 record fields under hostile keys", () => {
  it("merge the same either way round, even for keys Object has", () => {
    for (const key of ["constructor", "tostring", "valueof"]) {
      const a = { ...emptyMinistry(), flavour: { [key]: { on: false, at: 5 } }, ribbons: { [key]: "2026-11-15" }, standingAt: { [key]: { 0: "2026-11-15" } } };
      const b = emptyMinistry();
      const ab = mergeMinistry(a, b);
      const ba = mergeMinistry(b, a);
      expect(ab.flavour).toEqual(ba.flavour);
      expect(ab.ribbons).toEqual(ba.ribbons);
      expect(ab.standingAt).toEqual(ba.standingAt);
    }
    const c = { ...emptyMinistry(), flavour: { constructor: { on: false, at: 5 } } };
    expect(mergeMinistry(c, emptyMinistry()).flavour).toEqual({ constructor: { on: false, at: 5 } });
  });
});
