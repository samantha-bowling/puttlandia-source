import { describe, expect, it } from "vitest";
import { BED_SPOTS, PLANTS, SEED_GIFT, bedSpots, emptyGarden, growthOf, mergeGarden, pick, plantParams, sanitizeGarden, seedsLeft, sow } from "@/game/home-layout";
import { mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// The patch (src/game/home-layout.js, rpg-design 12.3): plants grow over real days, never wilt, can stand ripe for as
// long as the player likes, and are picked into the basket. Two devices never lose a sowing or count one twice.

const DAY = "2026-11-10";
const later = (n) => new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

describe("sowing and growing", () => {
  it("sows a held seed in an empty spot, once", () => {
    let garden = sow(emptyGarden(), "bed-1", 0, "tomato", DAY);
    expect(bedSpots(garden, "bed-1")[0]).toEqual({ spot: 0, plant: "tomato", day: DAY });
    expect(seedsLeft(garden).tomato).toBe(SEED_GIFT.tomato - 1);
    expect(sow(garden, "bed-1", 0, "turnip", DAY)).toBe(garden);
    expect(sow(garden, "bed-1", BED_SPOTS, "turnip", DAY)).toBe(garden);
    expect(sow(garden, "bed-1", 1, "rocket", DAY)).toBe(garden);
    // The only pumpkin seed.
    garden = sow(garden, "bed-1", 1, "pumpkin", DAY);
    expect(sow(garden, "bed-1", 2, "pumpkin", DAY)).toBe(garden);
  });

  it("grows by the day, never wilts, and a pumpkin keeps getting bigger", () => {
    const tomato = { plant: "tomato", day: DAY };
    expect(growthOf(tomato, DAY)).toMatchObject({ age: 0, ripe: false });
    expect(growthOf(tomato, later(PLANTS.tomato.days))).toMatchObject({ ripe: true, growth: 1 });
    expect(growthOf(tomato, later(400))).toMatchObject({ ripe: true, scale: 1 });
    const pumpkin = { plant: "pumpkin", day: DAY };
    expect(plantParams(pumpkin, DAY).growth).toBe("sown");
    expect(plantParams(pumpkin, later(5)).growth).toBe("ripe");
    expect(plantParams(pumpkin, later(40)).scale).toBe(PLANTS.pumpkin.grows);
    expect(plantParams(pumpkin, later(20)).scale).toBeGreaterThan(1);
  });

  it("picks only what is ripe, into the basket, and frees the spot", () => {
    let garden = sow(emptyGarden(), "bed-2", 2, "turnip", DAY);
    expect(pick(garden, "bed-2", 2, DAY)).toBe(garden);
    garden = pick(garden, "bed-2", 2, later(2));
    expect(garden.basket).toEqual({ turnip: 1 });
    expect(bedSpots(garden, "bed-2")[2]).toBe(null);
    garden = sow(garden, "bed-2", 2, "turnip", later(2));
    expect(bedSpots(garden, "bed-2")[2].day).toBe(later(2));
  });
});

describe("the patch in the save", () => {
  it("is cleaned on read", () => {
    const clean = sanitizeGarden({ spots: { "bed-1:0": { plant: "tomato", day: DAY }, "bed-1:7": { plant: "tomato", day: DAY }, "bed-1:1": { plant: "kudzu", day: DAY }, "bed-1:2": { plant: "corn", day: "soon" } }, sown: { tomato: 1, corn: -3 }, basket: { turnip: 2.5 } });
    expect(clean).toEqual({ spots: { "bed-1:0": { plant: "tomato", day: DAY } }, sown: { tomato: 1 }, basket: {} });
    expect(sanitizeMinistry({ v: 1, garden: clean }).garden).toEqual(clean);
    expect(sanitizeMinistry({ v: 1 }).garden).toBe(undefined);
  });

  it("joins two devices: the later of each spot, the larger of each count, either way round", () => {
    const a = sow(emptyGarden(), "bed-1", 0, "tomato", DAY);
    const b = pick(sow(emptyGarden(), "bed-1", 0, "tomato", DAY), "bed-1", 0, later(3));
    expect(mergeGarden(a, b)).toEqual(mergeGarden(b, a));
    expect(mergeGarden(a, b).spots["bed-1:0"].picked).toBe(later(3));
    expect(mergeGarden(a, b).sown.tomato).toBe(1);
    expect(mergeMinistry({ v: 1, garden: a }, { v: 1, garden: b }).garden.basket).toEqual({ tomato: 1 });
  });
});
