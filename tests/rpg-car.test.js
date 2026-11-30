import { describe, expect, it } from "vitest";
import { heldCount, mergeSaves, sanitizeSave, withGained, withPurchase, withUsed } from "@/lib/save";
import { catalogueItem } from "@/economy/catalogue";
import { floorOf, priceOf } from "@/economy/prices";
import { CARSTAT_ITEMS } from "@/economy/ministry-items";
import { ACCELERATION, OFF_ROAD, TOP_SPEED } from "@/game/overworld/car";
import { JOSTLE, PARCELS, dealRound, finish, jostleNext, signFor, deliver, drove } from "@/rpg/pastimes/deliveries";
import { PART, PLAIN_TUNE, grassJostle, levelsOf, nextFit, parcelsFor, partsHeld, tuneFor } from "@/rpg/car/stats";
import { emptyMinistry } from "@/lib/ministry-record";
import { t } from "@/lib/i18n";

// Milestone 3 step 3.5 (docs/design/m3a-ground.md 3): the car's stats, the parts bench's rows, spare parts.

const rich = () => sanitizeSave({ devices: { a: { coins: 50000, holes: 900 } } }, "a");
const buy = (save, stat, level) => withPurchase(save, { key: `carstat-${stat}-${level}`, price: priceOf("carstat", level === 3 ? "grand" : "typical") });

describe("the car's stats", () => {
  it("drive exactly as today at level 1, whichever car", () => {
    expect(PLAIN_TUNE).toEqual({ top: TOP_SPEED, accel: ACCELERATION, grass: OFF_ROAD, straight: 0 });
    for (const car of ["hatchback", "kei-van", "camper", "convertible", "school-bus"]) expect(tuneFor(levelsOf(rich()), car)).toMatchObject(PLAIN_TUNE);
    // What the map draws: an empty rack, no scoop, today's tyres.
    expect(tuneFor(levelsOf(rich()), "hatchback").kit).toEqual({ rack: 1, scoop: false, tyres: 1 });
    expect(parcelsFor(levelsOf(rich()), "hatchback")).toBe(PARCELS);
    expect(grassJostle(levelsOf(rich()))).toBe(JOSTLE.grass);
  });

  it("go up a level a purchase, and only with the level below", () => {
    let save = buy(rich(), "engine", 2);
    expect(levelsOf(save)).toEqual({ engine: 2, tyres: 1, boot: 1 });
    save = buy(save, "engine", 3);
    expect(tuneFor(levelsOf(save), "hatchback")).toMatchObject({ top: 48, accel: 42 });
    // A level 3 with no level 2 (a crafted save) reads as level 1.
    expect(levelsOf(buy(rich(), "boot", 3)).boot).toBe(1);
  });

  it("give the Boot's parcels, the kei van one more, the rover no slowing and the wedge its straight", () => {
    const save = buy(buy(rich(), "boot", 2), "boot", 3);
    expect(parcelsFor(levelsOf(save), "hatchback")).toBe(5);
    expect(parcelsFor(levelsOf(save), "kei-van")).toBe(6);
    expect(tuneFor(levelsOf(rich()), "rover").grass).toBe(1);
    expect(tuneFor(levelsOf(rich()), "wedge").straight).toBe(2);
  });

  it("are Catalogue rows priced by the economy, never below the floor", () => {
    expect(CARSTAT_ITEMS.map((row) => row.id)).toEqual(["carstat-engine-2", "carstat-engine-3", "carstat-tyres-2", "carstat-tyres-3", "carstat-boot-2", "carstat-boot-3"]);
    for (const row of CARSTAT_ITEMS) expect(catalogueItem(row.id)?.kind).toBe("carstat");
    expect(catalogueItem(PART)?.kind).toBe("part");
    expect([priceOf("carstat", "typical"), priceOf("carstat", "grand"), floorOf("carstat")]).toEqual([800, 2500, 800]);
  });

  it("says what the next fit takes, and why not yet", () => {
    let save = rich();
    expect(nextFit({ save, stat: "boot", balance: 5000 })).toMatchObject({ level: 2, coins: 800, parts: 4, why: "parts" });
    save = withGained(save, PART, 4);
    expect(nextFit({ save, stat: "boot", balance: 100 }).why).toBe("coins");
    expect(nextFit({ save, stat: "boot", balance: 5000 }).why).toBeNull();
    save = buy(save, "boot", 2);
    expect(nextFit({ save, stat: "boot", balance: 5000, open: (level) => level < 3 }).why).toBe("grade");
    save = buy(save, "boot", 3);
    expect(nextFit({ save, stat: "boot", balance: 5000 }).why).toBe("top");
    expect(nextFit({ save, stat: "wheels", balance: 5000 })).toBeNull();
  });
});

describe("spare parts", () => {
  it("are held as every device's gained less every device's used, added up once", () => {
    const a = withGained(sanitizeSave({}, "a"), PART, 5);
    const b = withUsed(withGained(sanitizeSave({}, "b"), PART, 1), PART, 4);
    const merged = mergeSaves(a, b);
    expect(partsHeld(merged)).toBe(2);
    expect(partsHeld(mergeSaves(merged, a))).toBe(2);
    expect(heldCount(sanitizeSave(JSON.parse(JSON.stringify(merged)), "a"), PART)).toBe(2);
    // Never below nothing, and never a bad id.
    expect(partsHeld(withUsed(sanitizeSave({}, "c"), PART, 3))).toBe(0);
    const clean = sanitizeSave({}, "c");
    expect(withGained(clean, "__proto__", 3)).toBe(clean);
    expect(withGained(clean, PART, -2)).toBe(clean);
  });

  it("come from Deliveries: one for the day's first round, one more for its first First class", () => {
    const DAY = "2026-12-01";
    const places = [{ kind: "town" }, { kind: "poi", id: "fondant-hills:1" }, { kind: "poi", id: "lunar-dairy:2" }, { kind: "poi", id: "windmill-canton:3" }, { kind: "poi", id: "pink-beak-atoll:1" }];
    let state = { ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 9, done: DAY } } };
    const play = (s, n, fast) => {
      const round = dealRound({ seed: "x", day: DAY, n, places });
      let next = signFor(s, { today: DAY, round, target: 100 });
      for (const stop of round.stops) next = deliver(next, { today: DAY, n: stop.n });
      next = drove(next, { today: DAY, secs: fast ? 10 : 500 });
      return finish(next, { today: DAY });
    };
    const first = play(state, 0, false);
    expect(first.parts).toBe(1);
    const second = play(first.state, 1, true);
    expect(second.parts).toBe(1);
    expect(play(second.state, 2, true).parts).toBe(0);
  });
});

describe("the Boot on a round", () => {
  const places = Array.from({ length: 9 }, (_, i) => ({ kind: "poi", id: `p${i}:1` }));
  it("adds stops after the same first ones, with the fragile thing still last", () => {
    const three = dealRound({ seed: "s", day: "2026-12-01", n: 0, places });
    const five = dealRound({ seed: "s", day: "2026-12-01", n: 0, places, parcels: 5 });
    expect(three.stops).toHaveLength(4);
    expect(five.stops).toHaveLength(6);
    expect(five.stops.slice(0, 3).map((s) => s.target)).toEqual(three.stops.slice(0, 3).map((s) => s.target));
    expect(five.stops.at(-1).fragile).toBe(true);
    expect(five.stops.filter((s) => s.fragile)).toHaveLength(1);
    // Never more than six parcels, never fewer than three.
    expect(dealRound({ seed: "s", day: "2026-12-01", n: 0, places, parcels: 99 }).stops).toHaveLength(7);
    expect(dealRound({ seed: "s", day: "2026-12-01", n: 0, places, parcels: 0 }).stops).toHaveLength(4);
  });

  it("the Tyres steady the fragile thing on grass", () => {
    const on = (grass) => jostleNext(0, { dt: 0.25, offRoad: true, speed: 20, grass });
    expect(on(0.3)).toBeLessThan(on(0.9));
    expect(on(undefined)).toBe(on(JOSTLE.grass));
  });
});

describe("words", () => {
  it("has every bench and car line written", () => {
    for (const key of ["benchTab", "benchKeeper", "benchFit", "benchServiced", "delivPartsOne", "carTrait_kei_van", "carNick_school_bus"]) expect(t(key, "en")).not.toBe(key);
  });
});

describe("the cars' second keys", () => {
  it("open by the Ministry's rows, whichever comes first", async () => {
    const { carsOpenedBy } = await import("@/rpg/ui/Car");
    const base = { grade: 1, standing: {}, knack: {} };
    expect(carsOpenedBy(base)).toEqual([]);
    expect(carsOpenedBy({ ...base, grade: 6 })).toEqual(["school-bus"]);
    expect(carsOpenedBy({ ...base, grade: 12 }).sort()).toEqual(["convertible", "golf-cart", "school-bus", "wedge"]);
    expect(carsOpenedBy({ ...base, knack: { driving: 2 } })).toEqual(["camper"]);
    expect(carsOpenedBy({ ...base, standing: { "lunar-dairy": 3 } })).toEqual(["rover"]);
    expect(carsOpenedBy({ ...base, standing: { "fondant-hills": 4 } })).toEqual([]);
  });

  it("are kept as a union in the record, and the motor pool issues them with the layer off", async () => {
    const { withCarKeys, ministryCarKeys, mergeMinistry, sanitizeMinistry } = await import("@/lib/ministry-record");
    const { CARS, carStatus, garageStats } = await import("@/lib/garage");
    let record = withCarKeys(emptyMinistry(), ["school-bus"]);
    expect(withCarKeys(record, ["school-bus"])).toBe(record);
    const other = withCarKeys(emptyMinistry(), ["rover", "__proto__", "Bad Id"]);
    expect(mergeMinistry(record, other).keys).toEqual(["rover", "school-bus"]);
    expect(sanitizeMinistry({ ...record, keys: "school-bus" }).keys).toBeUndefined();
    const save = { ministry: mergeMinistry(record, other) };
    const stats = garageStats({}, { issued: ministryCarKeys(save) });
    const bus = CARS.find((car) => car.id === "school-bus");
    expect(carStatus(bus, stats)).toMatchObject({ unlocked: true, ministry: true });
    // Golf's key unchanged: with nothing issued, the bus is as today.
    expect(carStatus(bus, garageStats({})).unlocked).toBe(false);
  });
});

describe("a companion coming along", () => {
  it("is one at a time, kept and joined as the tee's switch is, and separate from it", async () => {
    const { sanitizeMinistry, mergeMinistry } = await import("@/lib/ministry-record");
    const { alongCompanion, setAlong, teeCompanion } = await import("@/rpg/companions/care");
    const base = {
      ...emptyMinistry(),
      optIn: "accepted",
      optInAt: 1,
      companions: { list: [{ id: "c1a2b3c4d", kind: "dog", coat: "golden", name: "biscuit", since: "2026-11-10" }, { id: "c9z8y7x6w", kind: "dog", coat: "red", name: "pickle", since: "2026-11-11" }], deal: 2, care: { day: "", done: {} } },
    };
    const state = sanitizeMinistry(base);
    const on = setAlong(state, "c1a2b3c4d", true, 1000);
    expect(alongCompanion(on)?.id).toBe("c1a2b3c4d");
    expect(teeCompanion(on)).toBeNull();
    const other = setAlong(on, "c9z8y7x6w", true, 2000);
    expect(alongCompanion(other)?.id).toBe("c9z8y7x6w");
    expect(alongCompanion(setAlong(other, "c9z8y7x6w", false, 3000))).toBeNull();
    // Kept through a clean, and the later setting wins a join, either way round.
    expect(sanitizeMinistry(JSON.parse(JSON.stringify(other))).companions.along).toEqual({ id: "c9z8y7x6w", at: 2000 });
    expect(mergeMinistry(on, other).companions.along.id).toBe("c9z8y7x6w");
    expect(mergeMinistry(other, on).companions.along.id).toBe("c9z8y7x6w");
    // Someone not in the household is not kept.
    expect(sanitizeMinistry({ ...base, companions: { ...base.companions, along: { id: "cnobody00", at: 5 } } }).companions.along).toBeUndefined();
    expect(setAlong({ ...state, optIn: "declined" }, "c1a2b3c4d", true)).toEqual({ ...state, optIn: "declined" });
  });
});

describe("the review's fixes (step 3.5)", () => {
  it("charges a crafted level 3 its own tier's price, never the kind's floor", async () => {
    const { wallet } = await import("@/economy/wallet");
    const before = wallet(rich()).balance;
    const crafted = withPurchase(rich(), { key: "carstat-engine-3", price: 1 });
    expect(before - wallet(crafted).balance).toBe(2500);
    const permit = withPurchase(rich(), { key: "permit-rangefinder", price: 1 });
    expect(before - wallet(permit).balance).toBe(500);
  });

  it("spends a level's parts once, however many devices fitted it", () => {
    const a = buy(withGained(sanitizeSave({}, "a"), PART, 6), "boot", 2);
    const b = buy(sanitizeSave({}, "b"), "boot", 2);
    expect(partsHeld(a)).toBe(2);
    expect(partsHeld(mergeSaves(a, b))).toBe(2);
  });
});
