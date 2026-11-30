// Version 4's heroes (src/game/heroes.js): a dated, append-only list, dealt so courses stay varied for years.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HEROES, LAUNCH, dealDay, dealEncore, dealProvince, heroesOn } from "@/game/heroes";
import { HAZARD_KINDS } from "@/game/hazards";

const LATER = "2027-03-01";
// The list as it might look after a quarterly update: one new hero, and a new variant for the castle.
const updated = [
  ...HEROES.map((h) => (h.id === "castle" ? { ...h, variants: [...h.variants, { id: "moat-ring", from: LATER }] } : h)),
  { id: "lighthouse", kind: "lighthouse", from: LATER, variants: [{ id: "classic", from: LATER }] },
];
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

describe("the hero list", () => {
  it("has unique ids, variants and dates, and every hazard hero has a builder", () => {
    const ids = HEROES.map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const hero of HEROES) {
      expect(hero.variants.length).toBeGreaterThanOrEqual(2);
      expect(new Set(hero.variants.map((v) => v.id)).size).toBe(hero.variants.length);
      for (const v of hero.variants) expect(v.from >= hero.from).toBe(true);
    }
    for (const kind of HAZARD_KINDS) expect(HEROES.some((h) => h.kind === kind)).toBe(true);
  });

  it("filters by date", () => {
    expect(heroesOn(LAUNCH, updated).map((h) => h.id)).not.toContain("lighthouse");
    expect(heroesOn(LATER, updated).map((h) => h.id)).toContain("lighthouse");
    expect(heroesOn(LAUNCH, updated).find((h) => h.id === "castle").variants.map((v) => v.id)).not.toContain("moat-ring");
  });

  it("uses no trigonometry or randomness", () => {
    const text = readFileSync(new URL("../src/game/heroes.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    expect(text).not.toMatch(/Math\.(sin|cos|tan|atan2|hypot|pow|random|exp|log)\b|\*\*/);
  });
});

describe("a province's 18 holes", () => {
  const provinces = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy", "tumbleweed-territory", "upper-air", "x-test-1", "x-test-2"];
  it("keeps the variety rules", () => {
    for (const id of provinces) {
      const deal = dealProvince(id);
      const counts = {};
      for (let place = 0; place < 6; place++) {
        const heroes = [1, 2, 3].map((tier) => deal[`${place}:${tier}`].hero);
        expect(new Set(heroes).size, `${id} place ${place}`).toBe(3);
        for (const h of heroes) counts[h] = (counts[h] || 0) + 1;
      }
      for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(2);
      for (let tier = 1; tier <= 3; tier++) {
        for (let place = 1; place < 6; place++) expect(deal[`${place}:${tier}`].hero).not.toBe(deal[`${place - 1}:${tier}`].hero);
      }
      // A hero twice in the province: two different variants.
      const byHero = {};
      for (const { hero, variant } of Object.values(deal)) (byHero[hero] ||= []).push(variant);
      for (const vs of Object.values(byHero)) if (vs.length === 2) expect(vs[0]).not.toBe(vs[1]);
    }
  });

  it("is the same every time, and an update never changes a province that arrived before it", () => {
    expect(dealProvince("fondant-hills")).toEqual(dealProvince("fondant-hills"));
    expect(dealProvince("fondant-hills", LAUNCH, 6, updated)).toEqual(dealProvince("fondant-hills"));
    // A province arriving after the update can be dealt the new hero.
    const later = Array.from({ length: 30 }, (_, i) => dealProvince(`x-new-${i}`, LATER, 6, updated));
    expect(later.some((deal) => Object.values(deal).some((d) => d.hero === "lighthouse"))).toBe(true);
  });
});

describe("the days' rota", () => {
  it("deals every hero once before any repeats, and never one two days running", () => {
    const days = Array.from({ length: 400 }, (_, i) => dealDay(addDays(LAUNCH, i)).hero);
    for (let i = 1; i < days.length; i++) expect(days[i]).not.toBe(days[i - 1]);
    const n = HEROES.length;
    for (let start = 0; start + n <= days.length; start += n) expect(new Set(days.slice(start, start + n)).size).toBe(n);
  });

  it("an update changes no day before it, and the new hero arrives within a bag of its date", () => {
    for (let i = 0; i < 120; i++) {
      const date = addDays(LAUNCH, i);
      if (date >= LATER) break;
      expect(dealDay(date, LAUNCH, "DAILY", updated)).toEqual(dealDay(date));
    }
    const after = Array.from({ length: 30 }, (_, i) => dealDay(addDays(LATER, i), LAUNCH, "DAILY", updated).hero);
    expect(after).toContain("lighthouse");
  });
});

describe("Encore tiers", () => {
  it("never repeat a hero two tiers running, and are dated after the province", () => {
    const tiers = Array.from({ length: 40 }, (_, i) => dealEncore("fondant-hills:0", LAUNCH, i + 4));
    for (let i = 1; i < tiers.length; i++) expect(tiers[i].hero).not.toBe(tiers[i - 1].hero);
    expect(tiers[0].date > LAUNCH).toBe(true);
    expect(dealEncore("fondant-hills:0", LAUNCH, 9)).toEqual(dealEncore("fondant-hills:0", LAUNCH, 9));
  });
});

describe("the weekly tour", () => {
  it("deals three different heroes each week, and never a hero from the future", async () => {
    const { dealWeek } = await import("@/game/heroes");
    for (let w = 0; w < 120; w++) {
      const monday = addDays("2026-11-02", w * 7);
      const three = [0, 1, 2].map((slot) => dealWeek(monday, slot).hero);
      expect(new Set(three).size, monday).toBe(3);
    }
    const later = Array.from({ length: 30 }, (_, w) => [0, 1, 2].map((slot) => dealWeek(addDays("2027-03-01", w * 7), slot, updated).hero)).flat();
    expect(later).toContain("lighthouse");
    const before = Array.from({ length: 16 }, (_, w) => [0, 1, 2].map((slot) => dealWeek(addDays("2026-11-02", w * 7), slot, updated).hero)).flat();
    expect(before).not.toContain("lighthouse");
  });
});
