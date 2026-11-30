import { describe, expect, it } from "vitest";
import { CARS, DEFAULT_CAR, PRICED_BEFORE, carById, carPrice, carStatus, firstDayOf, garageStats, motorPoolStats, unitWords } from "@/lib/garage";
import { ruleStatus } from "@/lib/unlocks";
import { emptyProgress } from "@/lib/world-progress";
import { play } from "./world-helpers.js";

describe("the garage", () => {
  it("issues the hatchback to everyone and the rest for playing", () => {
    const none = garageStats(emptyProgress());
    expect(CARS[0].id).toBe(DEFAULT_CAR);
    expect(CARS[0].params.body).toMatch(/^#F/i);
    expect(carStatus(CARS[0], none).unlocked).toBe(true);
    for (const car of CARS.slice(1)) expect(carStatus(car, none).unlocked, car.id).toBe(false);
    expect(new Set(CARS.map((car) => car.id)).size).toBe(CARS.length);
    for (const car of CARS) {
      // A Polyfork id, or one of our own models (`own-<slug>`, models/).
      expect(car.asset).toMatch(/^([a-z0-9-]+-[0-9a-f]{6}|own-[a-z0-9-]+)$/);
      expect(car.standIn.length).toBeGreaterThan(1);
    }
  });

  it("counts stars, rounds, aces, three-star holes and finished provinces", () => {
    let progress = emptyProgress();
    for (const id of ["lunar-dairy:0", "lunar-dairy:1", "lunar-dairy:2"]) progress = play(progress, id, 1, 1, 3).progress;
    progress = play(progress, "lunar-dairy:0", 1, 5, 3).progress;
    const stats = motorPoolStats(progress);
    expect(stats).toMatchObject({ stars: 9, plays: 4, aces: 3, perfect: 3 });
    expect(stats.finished["lunar-dairy"]).toBe(3);
    expect(stats.provinceStars["lunar-dairy"]).toBe(9);
    // The rover is 24 of Lunar Dairy's stars (owner, 2026-11-26; it was 12 from 2026-11-22, and before that finishing its three holes).
    expect(carStatus(carById("rover"), stats)).toEqual({ unlocked: false, have: 9, need: 24, ministry: false });
    // The convertible is aces on 5 different holes (owner, 2026-11-23; it was 3).
    expect(carStatus(carById("convertible"), stats)).toMatchObject({ unlocked: false, have: 3, need: 5 });
    // Lost balls are counted separately and handed in: the kei van is 250 (it was 40).
    expect(carStatus(carById("kei-van"), stats)).toEqual({ unlocked: false, have: 0, need: 250, ministry: false });
    expect(carStatus(carById("kei-van"), motorPoolStats(progress, { balls: 41 }))).toEqual({ unlocked: false, have: 41, need: 250, ministry: false });
    expect(carStatus(carById("kei-van"), motorPoolStats(progress, { balls: 251 }))).toEqual({ unlocked: true, have: 250, need: 250, ministry: false });
    expect(carStatus(carById("camper"), stats)).toMatchObject({ unlocked: false, have: 4 });
  });

  it("never takes a car away when its price changes: who played before keeps the old price", () => {
    let progress = emptyProgress();
    for (const id of ["lunar-dairy:0", "lunar-dairy:1", "lunar-dairy:2"]) progress = play(progress, id, 1, 4, 3).progress;
    // A beta player (first played 2026-11-16) with 41 balls and Lunar Dairy finished: both cars, at the old prices.
    const beta = motorPoolStats(progress, { balls: 41, firstDay: "2026-11-16" });
    expect(carStatus(carById("kei-van"), beta)).toEqual({ unlocked: true, have: 250, need: 250, ministry: false });
    expect(carStatus(carById("rover"), beta)).toMatchObject({ unlocked: true, need: 24 });
    // The same numbers for a player who started on the new prices' first day: neither.
    const fresh = motorPoolStats(progress, { balls: 41, firstDay: "2026-11-24" });
    expect(carStatus(carById("kei-van"), fresh).unlocked).toBe(false);
    expect(carStatus(carById("rover"), fresh).unlocked).toBe(false);
    // Nobody who has not played is a beta player.
    expect(carStatus(carById("kei-van"), motorPoolStats(progress, { balls: 41 })).unlocked).toBe(false);
    expect(firstDayOf({ days: ["2026-11-20", "2026-11-16", "2026-11-18"] })).toBe("2026-11-16");
    expect(firstDayOf(null)).toBe("");
    // Every old price names a car, and is no dearer than the new one would be for it.
    for (const row of PRICED_BEFORE) expect(carById(row.car), row.car).toBeTruthy();
  });

  it("prices the motor pool as re-priced on 2026-11-23, and keeps the old prices for who played before", () => {
    const rule = (id) => carById(id).unlock;
    expect(rule("camper")).toEqual({ plays: 75 });
    expect(rule("convertible")).toEqual({ acedHoles: 5 });
    expect(rule("wedge")).toEqual({ perfect: 20 });
    expect(rule("school-bus")).toEqual({ stars: 150 }); // 120 for who played before 2026-11-27 (owner, 2026-11-26): it landed on the second frontier gate
    expect(rule("golf-cart")).toEqual({ parred: ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"] });
    const numbers = { stars: 61, plays: 26, acedHoles: 3, perfect: 10, finished: {}, parred: {}, provinceStars: {}, issued: [] };
    // A beta player on these numbers has all four; a player from the new prices' first day has none of them.
    for (const id of ["camper", "convertible", "wedge", "school-bus"]) {
      expect(carStatus(carById(id), { ...numbers, firstDay: "2026-11-20" }).unlocked, id).toBe(true);
      expect(carStatus(carById(id), { ...numbers, firstDay: "2026-11-24" }).unlocked, id).toBe(false);
    }
    // A beta player short of the old price is shown it (the nearer), with the car's own words.
    const beta = { ...numbers, plays: 20, firstDay: "2026-11-20" };
    expect(carStatus(carById("camper"), beta)).toEqual({ unlocked: false, have: 20, need: 25, ministry: false });
    expect(carPrice(carById("camper"), beta)).toMatchObject({ kind: "plays", note: "carCamperNote" });
    expect(carStatus(carById("camper"), { ...beta, firstDay: "2026-11-24" })).toEqual({ unlocked: false, have: 20, need: 75, ministry: false });
    // Every old price is no dearer than the car's own price for the same kind of rule.
    for (const row of PRICED_BEFORE) {
      const own = carById(row.car).unlock;
      const [key] = Object.keys(row.unlock);
      if (key in own && typeof own[key] === "number") expect(row.unlock[key], row.car).toBeLessThanOrEqual(own[key]);
    }
  });

  it("issues the golf cart for par or better on every founding hole, and a beta player on finishing them", () => {
    const founding = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"];
    let progress = emptyProgress();
    // Every founding hole finished, each one over par (one star).
    for (const p of founding) for (const n of [0, 1, 2]) progress = play(progress, `${p}:${n}`, 1, 5, 3).progress;
    const fresh = motorPoolStats(progress, { firstDay: "2026-11-24" });
    expect(Object.values(fresh.finished).reduce((a, b) => a + b, 0)).toBe(12);
    expect(carStatus(carById("golf-cart"), fresh)).toEqual({ unlocked: false, have: 0, need: 12, ministry: false });
    expect(carPrice(carById("golf-cart"), fresh)).toMatchObject({ kind: "parred", note: "carGolfCartParNote" });
    const beta = motorPoolStats(progress, { firstDay: "2026-11-20" });
    expect(carStatus(carById("golf-cart"), beta).unlocked).toBe(true);
    // Par on each: issued on the new price.
    for (const p of founding) for (const n of [0, 1, 2]) progress = play(progress, `${p}:${n}`, 1, 3, 3).progress;
    const parred = motorPoolStats(progress, { firstDay: "2026-11-24" });
    expect(ruleStatus(carById("golf-cart").unlock, parred, { holesPerProvince: 3 })).toEqual({ open: true, have: 12, need: 12 });
    expect(carStatus(carById("golf-cart"), parred).unlocked).toBe(true);
  });

  it("asks par on all 24 founding holes from six places a province, and keeps the twelve for who played before", () => {
    const founding = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"];
    let progress = emptyProgress();
    for (const p of founding) for (const n of [0, 1, 2]) progress = play(progress, `${p}:${n}`, 1, 3, 3).progress;
    // Par on the twelve holes there were: a player from the six places' first day is shown 12 of 24.
    const after = motorPoolStats(progress, { firstDay: "2026-11-25" });
    expect(carStatus(carById("golf-cart"), after)).toEqual({ unlocked: false, have: 12, need: 24, ministry: false });
    // Who played before then keeps the twelve, and so does the beta's finishing price, at three holes a province.
    expect(carStatus(carById("golf-cart"), motorPoolStats(progress, { firstDay: "2026-11-24" })).unlocked).toBe(true);
    let finished = emptyProgress();
    for (const p of founding) for (const n of [0, 1, 2]) finished = play(finished, `${p}:${n}`, 1, 5, 3).progress;
    expect(carStatus(carById("golf-cart"), motorPoolStats(finished, { firstDay: "2026-11-20" })).unlocked).toBe(true);
    // And the rover's old price is still Lunar Dairy's three holes finished.
    let dairy = emptyProgress();
    for (const n of [0, 1, 2]) dairy = play(dairy, `lunar-dairy:${n}`, 1, 5, 3).progress;
    expect(carStatus(carById("rover"), motorPoolStats(dairy, { firstDay: "2026-11-16" })).unlocked).toBe(true);
    // The other twelve: par on every hole of six.
    for (const p of founding) for (const n of [3, 4, 5]) progress = play(progress, `${p}:${n}`, 1, 2, 2).progress;
    expect(carStatus(carById("golf-cart"), motorPoolStats(progress, { firstDay: "2026-11-25" }))).toMatchObject({ unlocked: true, have: 24, need: 24 });
  });

  it("asks 24 of Lunar Dairy's 54 stars for the rover from six places a province, and keeps the twelve for who played before", () => {
    expect(carById("rover").unlock).toEqual({ provinceStars: ["lunar-dairy", 24] });
    // Twelve stars: par at every tier of Lunar Dairy's first two places.
    let twelve = emptyProgress();
    for (const n of [0, 1]) for (const tier of [1, 2, 3]) twelve = play(twelve, `lunar-dairy:${n}`, tier, 3, 3).progress;
    expect(motorPoolStats(twelve).provinceStars["lunar-dairy"]).toBe(12);
    // A new player is shown 24, and is not issued the rover on twelve.
    const fresh = motorPoolStats(twelve, { firstDay: "2026-11-27" });
    expect(carStatus(carById("rover"), fresh)).toEqual({ unlocked: false, have: 12, need: 24, ministry: false });
    expect(carPrice(carById("rover"), fresh)).toMatchObject({ kind: "provinceStars", note: "carRoverNote", rule: { provinceStars: ["lunar-dairy", 24] } });
    // Who played before 2026-11-27 keeps the twelve.
    expect(carStatus(carById("rover"), motorPoolStats(twelve, { firstDay: "2026-11-25" })).unlocked).toBe(true);
    // Part of the way there, they are shown the twelve (the nearer), in the rover's own words.
    let nine = emptyProgress();
    for (const tier of [1, 2, 3]) nine = play(nine, "lunar-dairy:0", tier, 2, 3).progress;
    const partWay = motorPoolStats(nine, { firstDay: "2026-11-25" });
    expect(carStatus(carById("rover"), partWay)).toEqual({ unlocked: false, have: 9, need: 12, ministry: false });
    expect(carPrice(carById("rover"), partWay)).toMatchObject({ kind: "provinceStars", note: "carRoverNote", rule: { provinceStars: ["lunar-dairy", 12] } });
    expect(carStatus(carById("rover"), motorPoolStats(nine, { firstDay: "2026-11-27" }))).toEqual({ unlocked: false, have: 9, need: 24, ministry: false });
    // The older row still means what it meant: three of Lunar Dairy's holes finished at any score, for who played
    // before 2026-11-24, and nothing for anyone after.
    let finished = emptyProgress();
    for (const n of [0, 1, 2]) finished = play(finished, `lunar-dairy:${n}`, 1, 5, 3).progress;
    expect(motorPoolStats(finished).provinceStars["lunar-dairy"]).toBe(3);
    const row = PRICED_BEFORE.find((r) => r.car === "rover" && "finished" in r.unlock);
    expect(row).toMatchObject({ until: "2026-11-24", holes: 3 });
    expect(ruleStatus(row.unlock, motorPoolStats(finished), { holesPerProvince: row.holes })).toEqual({ open: true, have: 3, need: 3 });
    expect(carStatus(carById("rover"), motorPoolStats(finished, { firstDay: "2026-11-23" })).unlocked).toBe(true);
    expect(carStatus(carById("rover"), motorPoolStats(finished, { firstDay: "2026-11-24" })).unlocked).toBe(false);
    expect(carStatus(carById("rover"), motorPoolStats(finished, { firstDay: "2026-11-25" })).unlocked).toBe(false);
  });

  it("asks 150 stars for the school bus, off the second frontier gate, and keeps 120 for who played before", () => {
    const numbers = { stars: 121, plays: 0, acedHoles: 0, perfect: 0, finished: {}, parred: {}, provinceStars: {}, issued: [] };
    expect(carStatus(carById("school-bus"), { ...numbers, firstDay: "2026-11-25" }).unlocked).toBe(true);
    expect(carStatus(carById("school-bus"), { ...numbers, firstDay: "2026-11-27" })).toEqual({ unlocked: false, have: 121, need: 150, ministry: false });
    expect(carStatus(carById("school-bus"), { ...numbers, stars: 150, firstDay: "2026-11-27" }).unlocked).toBe(true);
    // A beta player from before 2026-11-24 still has the first price, 60.
    expect(carStatus(carById("school-bus"), { ...numbers, stars: 61, firstDay: "2026-11-20" }).unlocked).toBe(true);
  });

  it("says what each ticket counts", () => {
    expect(unitWords("plays", { plays: 75 }, "en")).toBe("rounds played");
    expect(unitWords("parred", null, "en")).toBe("holes at par");
    expect(unitWords("provinceStars", { provinceStars: ["lunar-dairy", 12] }, "en")).toMatch(/^\S.* stars$/);
    expect(unitWords("welcomed", null, "en")).toBe("");
    for (const car of CARS.slice(1)) expect(unitWords(carPrice(car, garageStats({})).kind, car.unlock, "en"), car.id).not.toBe("");
  });
});
