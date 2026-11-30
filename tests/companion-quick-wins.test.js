import { describe, expect, it } from "vitest";
import { NECK_BOND_STEP, REGISTER_TAG, fits, heldAccessories, registerTagHeld, slotOpen, wear, wornOf } from "@/rpg/companions/accessories";
import { adopt, dealNames, dealOffer, setAlong } from "@/rpg/companions/care";
import { COMPANION_POOL } from "@/rpg/companions/pool";
import { NOTICE_LINES, companionOffers, nameOf, notices } from "@/rpg/companions/town-notice";
import { LOVABLE_WEATHER, lovedWeather, lovesWeather } from "@/rpg/companions/weather-likes";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { recordFact } from "@/rpg/ledger";
import { KINDS } from "@/weather/weather";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { dozeOf } from "@/game/companion-ride";
import { opensAt } from "@/rpg/unlocks";

// The companions' quick wins (owner, 2026-11-30): the Register tag at Firm friends, townsfolk who notice the companion,
// a weather it loves. (The car's doze and the tee's droop at a splash are drawing only; tests/engines.test.js covers
// the engines.)

const { en } = TRANSLATIONS;
const DAY = "2026-11-30";
const id = "c00000001";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });
function household() {
  const offer = { ...dealOffer("device-a", 0)[0], kind: "dog", coat: "golden" };
  return adopt(playing(), { offer, name: dealNames("device-a", offer)[0], id, today: DAY, seed: "device-a" });
}

describe("the Register tag", () => {
  it("opens with the neck slot, at the bond step its moment names", () => {
    expect(opensAt(`accessory:1:${id}`)?.step).toBe(NECK_BOND_STEP);
    expect(slotOpen("neck", id, { bond: { [id]: NECK_BOND_STEP } })).toBe(true);
    expect(slotOpen("neck", id, { bond: { [id]: NECK_BOND_STEP - 1 } })).toBe(false);
  });

  it("is held once any companion reaches Firm friends, worked out and never stored", () => {
    expect(registerTagHeld({ bond: { [id]: 1 } })).toBe(false);
    expect(heldAccessories({ bond: { [id]: 1 } })).toEqual([]);
    expect(heldAccessories({ bond: { [id]: 1, c00000002: 2 } })).toEqual([{ id: "tag:register", accessory: "tag", colours: ["#D9B36C", "#1F1B4D"], register: true }]);
    // Never mutable from outside.
    heldAccessories({ bond: { [id]: 2 } })[0].colours.push("#000000");
    expect(REGISTER_TAG.colours).toHaveLength(2);
  });

  it("goes round the neck of any companion with one, and survives the save's cleaning", () => {
    const held = heldAccessories({ bond: { [id]: 2 } });
    const progress = { bond: { [id]: 2 } };
    const on = wear(household(), { companionId: id, slot: "neck", heldId: "tag:register", held, progress, now: 10 });
    expect(on.companions.list[0].worn).toEqual({ neck: "tag:register", head: "", at: 10 });
    expect(wornOf(on.companions.list[0], held)).toEqual([{ slot: "neck", accessory: "tag", colours: ["#D9B36C", "#1F1B4D"] }]);
    expect(sanitizeMinistry(on).companions.list[0].worn.neck).toBe("tag:register");
    expect(fits(REGISTER_TAG, "dog")).toBe(true);
    expect(fits(REGISTER_TAG, "shore-crab")).toBe(false);
    expect(fits(REGISTER_TAG, "frog")).toBe(false);
  });

  it("has its words", () => {
    for (const key of ["compAccRegisterTag", "compFitRegister", "compBondIssued"]) expect(en[key], key).toBeTruthy();
  });
});

describe("townsfolk notice the companion", () => {
  const folk = () => Array.from({ length: 30 }, (_, n) => `walker:test-${n}`);

  it("says nothing with no companion along", () => {
    expect(companionOffers(household(), DAY, "en", folk)).toEqual([]);
  });

  it("has about a third of those on foot greet it by name, low, once a day each", () => {
    const state = setAlong(household(), id, true, 5);
    const offers = companionOffers(state, DAY, "en", folk);
    const name = nameOf(state.companions.list[0], "en");
    expect(offers.length).toBeGreaterThan(3);
    expect(offers.length).toBeLessThan(20);
    for (const offer of offers) {
      expect(notices(offer.to, DAY)).toBe(true);
      expect(offer.low).toBe(true);
      expect(offer.text).toContain(name);
      expect(offer.id).toBe(`comp-notice:${id}:${offer.to}:${DAY}`);
    }
    // The same day, the same people; another day, others.
    expect(companionOffers(state, DAY, "en", folk)).toEqual(offers);
    expect(companionOffers(state, "2026-12-01", "en", folk).map((o) => o.to)).not.toEqual(offers.map((o) => o.to));
    // Talked to today: their first line was said.
    const person = offers[0].to;
    const ledger = recordFact(state.ledger, { fact: { kind: "town.talked", data: { person } }, device: "a", day: DAY, at: 2 });
    expect(companionOffers({ ...state, ledger }, DAY, "en", folk).some((offer) => offer.to === person)).toBe(false);
  });

  it("says nothing once the player has switched the layer off, though the companion was set along", () => {
    const state = setAlong(household(), id, true, 5);
    expect(companionOffers({ ...state, optIn: "off" }, DAY, "en", folk)).toEqual([]);
    expect(companionOffers({ ...state, optIn: "declined" }, DAY, "en", folk)).toEqual([]);
  });

  it("keeps every line to the townsfolk's rules", () => {
    for (let n = 1; n <= NOTICE_LINES; n++) {
      const line = en[`compNotice${n}`];
      expect(line, `compNotice${n}`).toContain("{name}");
      expect(lineProblems(line.replace("{name}", "Commodore Waffle")), line).toEqual([]);
    }
    expect(en[`compNotice${NOTICE_LINES + 1}`]).toBeUndefined();
  });
});

describe("a weather it loves", () => {
  it("is one worth loving, the same each time, and only ever a kind the weather has", () => {
    for (const w of LOVABLE_WEATHER) expect(KINDS).toContain(w);
    for (const kind of COMPANION_POOL) {
      const loved = lovedWeather({ id: "c12345678", kind: kind.id });
      expect(LOVABLE_WEATHER, kind.id).toContain(loved);
      expect(lovedWeather({ id: "c12345678", kind: kind.id })).toBe(loved);
    }
    expect(lovedWeather(null)).toBe(null);
  });

  it("is a wet day for the wet kinds, and spread across the lot for the rest", () => {
    for (let n = 0; n < 20; n++) expect(["showers", "downpour"]).toContain(lovedWeather({ id: `cduck000${n}`, kind: "duck" }));
    const dogs = new Set(Array.from({ length: 60 }, (_, n) => lovedWeather({ id: `cdog${String(n).padStart(5, "0")}`, kind: "dog" })));
    expect(dogs.size).toBeGreaterThan(3);
  });

  it("holds only on a day of that weather", () => {
    const entry = { id: "c12345678", kind: "dog" };
    const loved = lovedWeather(entry);
    expect(lovesWeather(entry, { kind: loved })).toBe(true);
    expect(lovesWeather(entry, { kind: "fair" })).toBe(false);
    expect(lovesWeather(entry, null)).toBe(false);
  });
});

describe("the doze in a parked car", () => {
  it("is full depth for most, gentler for the antlered two, whose antlers tip at full depth", () => {
    expect(dozeOf("dog")).toBe(1);
    expect(dozeOf("nobody-at-all")).toBe(1);
    expect(dozeOf("royal-hart")).toBeLessThan(1);
    expect(dozeOf("spectral-stag")).toBeLessThan(1);
    expect(dozeOf("royal-hart")).toBeGreaterThan(0);
  });
});
