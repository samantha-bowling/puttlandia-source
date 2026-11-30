import { describe, expect, it } from "vitest";
import { GIFT_DAYS_KEPT, SOUVENIRS_MOST, emptyMinistry, mergeMinistry, sanitizeMinistry, withGiftGiven, withSouvenir } from "@/lib/ministry-record";
import { BASKET_MOST } from "@/game/home-layout";
import { forgiveGifts, giftsOverspent } from "@/rpg/forgive";
import { giftsHeld } from "@/rpg/gifts";

// Milestone 4's adversarial review (planning doc m4-adversarial-review), one test per fix.

const DAY_MS = 86400000;
const dayOf = (n) => new Date(Date.UTC(2027, 0, 1) + n * DAY_MS).toISOString().slice(0, 10);
const held = (record, id) => giftsHeld(record).find((g) => g.id === id)?.n || 0;
// A record with `earned` cupcake souvenir days and `given` of them given, one a day to a different neighbour.
function cupcakes(earned, given, start = 0) {
  let record = emptyMinistry();
  for (let i = 0; i < earned; i += 1) {
    record = withSouvenir(record, { day: dayOf(start + i), gift: "cupcake" });
    if (i < given) record = withGiftGiven(record, { day: dayOf(start + i), person: `resident:r${i % 50}`, gift: "cupcake" });
    record = sanitizeMinistry(record);
  }
  return record;
}

describe("M4-01: gifts and souvenirs settle together", () => {
  it("a player who earned and gave 405 souvenirs still holds every new one after", () => {
    let record = cupcakes(405, 405);
    expect(held(record, "cupcake")).toBe(0);
    for (let i = 0; i < 5; i += 1) record = sanitizeMinistry(withSouvenir(record, { day: dayOf(500 + i), gift: "cupcake" }));
    expect(held(record, "cupcake")).toBe(5);
    expect(giftsOverspent(record)).toEqual({});
  });

  it("keeps the souvenirs to about GIFT_DAYS_KEPT once given ones are settled away, and never drops a held one", () => {
    const record = cupcakes(900, 600);
    expect(held(record, "cupcake")).toBe(300);
    expect(Object.keys(record.souvenirs).length).toBe(GIFT_DAYS_KEPT);
    // Everything held is still there, however old.
    const hoard = cupcakes(700, 0);
    expect(held(hoard, "cupcake")).toBe(700);
  });

  it("a forgiven double-give is not undone by later souvenirs (the reviewer's 398 + 2 case)", () => {
    let record = cupcakes(398, 398);
    // A second device gave the same souvenir twice: one more given than kept.
    record = sanitizeMinistry(withGiftGiven(record, { day: dayOf(398), person: "resident:extra", gift: "cupcake" }));
    expect(giftsOverspent(record)).toEqual({ cupcake: 1 });
    record = sanitizeMinistry(forgiveGifts(record));
    expect(giftsOverspent(record)).toEqual({});
    for (let i = 0; i < 2; i += 1) record = sanitizeMinistry(withSouvenir(record, { day: dayOf(600 + i), gift: "cupcake" }));
    expect(held(record, "cupcake")).toBe(2);
    expect(giftsOverspent(record)).toEqual({});
  });

  it("two devices settle to the same balance, joined either way round", () => {
    const a = cupcakes(450, 420);
    const b = cupcakes(30, 10, 450);
    const ab = mergeMinistry(a, b);
    const ba = mergeMinistry(b, a);
    expect(held(ab, "cupcake")).toBe(30 + 20);
    expect(held(ba, "cupcake")).toBe(held(ab, "cupcake"));
    expect(sanitizeMinistry(ab)).toEqual(sanitizeMinistry(ba));
  });

  it("a full gift log lets old gifts go without minting produce or souvenirs", () => {
    let record = emptyMinistry();
    record = { ...record, garden: { spots: {}, sown: {}, basket: { tomato: 7000 } } };
    const gifts = {};
    for (let i = 0; i < 6500; i += 1) gifts[`${dayOf(Math.floor(i / 5))}|resident:r${i % 5}`] = "tomato";
    record = sanitizeMinistry({ ...record, gifts });
    expect(Object.keys(record.gifts).length).toBe(6000);
    expect(held(record, "tomato")).toBe(500);
  });

  it("the basket counts far past the old 999", () => {
    expect(BASKET_MOST).toBeGreaterThan(9999);
    expect(SOUVENIRS_MOST).toBeGreaterThanOrEqual(6000);
  });
});

describe("M4-02: a letter promises exactly what the wallet pays", () => {
  it("prices every grade at what its claim pays, Grade 100 at the one-claim cap, and none past 100", async () => {
    const { letterFor, paidBonus } = await import("@/rpg/promotion");
    const { claimedCoins } = await import("@/economy/wallet");
    const { emptySave, withClaim } = await import("@/lib/save");
    // Every grade below this one already claimed, as for a player who opened each letter.
    const before = (grade) => (key) => Number(key.split(":")[1]) < grade;
    for (const grade of [15, 99, 100, 101, 140]) {
      const letter = letterFor(grade, grade - 1, before(grade));
      let save = emptySave("dev-a");
      for (const bonus of letter.bonuses) save = withClaim(save, bonus.key, bonus.coins);
      expect(claimedCoins(save, "2027-01-01"), String(grade)).toBe(letter.total);
    }
    expect(paidBonus(100)).toBe(1000);
    expect(letterFor(101, 100, before(101)).bonuses).toEqual([]);
    expect(letterFor(15, 1).total).toBe(2000);
  });
});

describe("M4-04: once a chapter is begun, its custom's place and page stop saying whom to ask", () => {
  it("knows when a province's chapter has begun, short of its custom", async () => {
    const { chapterBegun, customOpen } = await import("@/rpg/customs/chapter");
    const { QUESTS } = await import("@/rpg/quests/data");
    for (const province of ["fondant-hills", "windmill-canton", "lunar-dairy"]) {
      const quest = QUESTS.find((q) => q.steps.some((step) => step.custom === province));
      expect(chapterBegun({}, province)).toBe(false);
      // Started for the player but not yet said hello: still whom to ask.
      expect(chapterBegun({ [quest.id]: { s: 0, at: "2027-01-01" } }, province), province).toBe(false);
      const begun = { [quest.id]: { s: 1, at: "2027-01-01" } };
      expect(chapterBegun(begun, province), province).toBe(true);
      expect(customOpen(begun, province), province).toBe(false);
    }
  });

  it("has the words for it", async () => {
    const { t } = await import("@/lib/i18n");
    for (const key of ["customNotYetBegun_fondant", "customNotYetBegun_canton", "customNotYetBegun_dairy", "censusUnderway"]) expect(t(key, "en")).not.toBe(key);
  });
});

// M4-06 is held by tests/rpg-promotion.test.js ("after any quest's line").
