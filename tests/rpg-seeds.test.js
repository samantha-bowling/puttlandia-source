import { describe, expect, it } from "vitest";
import { PLANTS, SEED_GIFT, emptyGarden, pick, plantParams, plantRise, produceOf, seedsLeft, sow } from "@/game/home-layout";
import { GIFTS } from "@/rpg/gifts";
import { ODDITIES, ODDITY_SEEDS, ROUNDS_FROM, ROUND_POOLS, ROUND_SEEDS, roundMonths, roundOf, seasonOf, seedsHeld } from "@/rpg/seeds";
import { STANDING_STEPS } from "@/rpg/standing";
import { t } from "@/lib/i18n";

// Where seeds come from (src/rpg/seeds.js): the gift, a saved seed for every plant picked, the monthly seed round and
// the founding provinces' oddities at Freedom. Nothing is stored; the garden never runs out.

const FREEDOM = STANDING_STEPS.indexOf("freedom");
const later = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

describe("saved seeds", () => {
  it("give a plant's seed back when it is picked, so a bed can always be planted again", () => {
    const day = "2026-11-20";
    let garden = emptyGarden();
    // Sow every pumpkin seed there is (one), then pick it: the seed comes back.
    garden = sow(garden, "bed-1", 0, "pumpkin", day);
    expect(seedsLeft(garden).pumpkin).toBe(0);
    expect(sow(garden, "bed-1", 1, "pumpkin", day)).toBe(garden);
    garden = pick(garden, "bed-1", 0, later(day, PLANTS.pumpkin.days));
    expect(seedsLeft(garden).pumpkin).toBe(1);
    garden = sow(garden, "bed-1", 0, "pumpkin", later(day, PLANTS.pumpkin.days));
    expect(seedsLeft(garden).pumpkin).toBe(0);
  });

  it("never hold more than the gift, the rounds and the plants picked allow", () => {
    let garden = emptyGarden();
    for (let n = 0; n < SEED_GIFT.turnip; n++) garden = sow(garden, `bed-${n + 1}`, 0, "turnip", "2026-11-20");
    expect(seedsLeft(garden).turnip).toBe(0);
    expect(seedsLeft({ ...garden, basket: { turnip: 2 } }).turnip).toBe(2);
  });
});

describe("the seed round", () => {
  it("starts in December 2026 and brings one plant a month, two seeds, the same for everyone", () => {
    // Never the same plant twice in one season.
    const months = roundMonths("2031-11");
    for (let i = 1; i < months.length; i++) {
      for (let back = 1; back <= 2 && i - back >= 0; back++) {
        const [now, then] = [months[i], months[i - back]];
        if (seasonOf(now) === seasonOf(then)) expect(roundOf(now), now).not.toBe(roundOf(then));
      }
    }
    expect(roundOf("2026-11")).toBe(null);
    expect(roundOf(ROUNDS_FROM)).toBeTruthy();
    expect(roundOf("2027-03")).toBe(roundOf("2027-03"));
    expect(roundMonths("2027-02")).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(roundMonths("2026-10")).toEqual([]);
    expect(seasonOf("2026-12")).toBe("winter");
    expect(seasonOf("2027-04")).toBe("spring");
    expect(seasonOf("2027-07")).toBe("summer");
    expect(seasonOf("2027-10")).toBe("autumn");
  });

  it("deals from the season's pool, and only plants that exist and can be given", () => {
    for (const eras of Object.values(ROUND_POOLS)) {
      for (const era of eras) {
        expect(era.since).toMatch(/^\d{4}-\d{2}-01$/);
        for (const plant of era.items) {
          expect(PLANTS[plant], plant).toBeTruthy();
          expect(GIFTS[plant]?.from, plant).toBe("basket");
          expect(Object.values(ODDITIES)).not.toContain(plant);
        }
      }
    }
    for (const month of roundMonths("2029-12")) {
      const pool = ROUND_POOLS[seasonOf(month)].flatMap((era) => era.items);
      expect(pool).toContain(roundOf(month));
    }
  });

  // Frozen: changing a past round moves the seeds every player holds. Add plants as a new era instead.
  it("keeps every round already dealt", () => {
    expect(Object.fromEntries(roundMonths("2027-11").map((month) => [month, roundOf(month)]))).toEqual({
      "2026-12": "carrot",
      "2027-01": "turnip",
      "2027-02": "broccoli",
      "2027-03": "clover",
      "2027-04": "daisy",
      "2027-05": "dandelion",
      "2027-06": "sunflower",
      "2027-07": "chilli",
      "2027-08": "tomato",
      "2027-09": "marrow",
      "2027-10": "corn",
      "2027-11": "pumpkin",
    });
  });

  it("are held from the first round on, and a newcomer finds the past rounds waiting", () => {
    expect(seedsHeld({ today: "2026-11-30" })).toEqual(SEED_GIFT);
    const held = seedsHeld({ today: "2027-05-14" });
    const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);
    expect(total(held)).toBe(total(SEED_GIFT) + ROUND_SEEDS * roundMonths("2027-05").length);
    expect(held[roundOf("2027-05")]).toBeGreaterThanOrEqual(ROUND_SEEDS);
  });
});

describe("the provinces' oddities", () => {
  it("come at Freedom, three seeds each, and never before", () => {
    const today = "2026-11-20";
    const atFreeholder = Object.fromEntries(Object.keys(ODDITIES).map((id) => [id, FREEDOM - 1]));
    for (const plant of Object.values(ODDITIES)) expect(seedsHeld({ today, standing: atFreeholder })[plant] || 0).toBe(0);
    const held = seedsHeld({ today, standing: { "pink-beak-atoll": FREEDOM } });
    expect(held.pinkcoral).toBe(ODDITY_SEEDS);
    expect(held.moonbonnet || 0).toBe(0);
  });
});

describe("every plant", () => {
  it("has words, a gift with a model, and a growing model with knobs", () => {
    for (const [id, plant] of Object.entries(PLANTS)) {
      expect(t(`plant_${id}`, "en"), id).not.toBe(`plant_${id}`);
      expect(t(`gift_${id}`, "en"), id).not.toBe(`gift_${id}`);
      expect(t(`giftAbout_${id}`, "en"), id).not.toBe(`giftAbout_${id}`);
      expect(GIFTS[id]?.from, id).toBe("basket");
      // A Polyfork model, or (since 2026-11-23) the owner's own garden oddities.
      expect(produceOf(id)).toMatch(/^([a-z0-9-]+-[0-9a-f]{6}|own-[a-z0-9-]+)$/);
      const params = plantParams({ plant: id, day: "2026-11-20" }, "2026-11-20");
      // An Odd Seed with no knob to grow by rises out of the soil instead (2026-11-23).
      if (plant.rise) {
        expect(plantRise({ plant: id, day: "2026-11-20" }, "2026-11-20"), id).toBe(0.3);
        expect(plantRise({ plant: id, day: "2026-11-20" }, later("2026-11-20", plant.days)), id).toBe(1);
        continue;
      }
      const knob = plant.knob || "growth";
      expect(params[knob], id).toBe(plant.stages ? plant.stages[0] : 0.12);
      const ripe = plantParams({ plant: id, day: "2026-11-20" }, later("2026-11-20", plant.days));
      // A plant that carries its vegetables keeps its leafy look once ripe (src/game/crop-dress.js).
      expect(ripe[knob], id).toBe(plant.crop ? "leafy" : plant.stages ? plant.stages[plant.stages.length - 1] : 1);
    }
  });
});
