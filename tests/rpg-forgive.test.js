import { describe, expect, it } from "vitest";
import { emptySave, heldCount, mergeSaves, sanitizeSave, withGained, withPurchase } from "@/lib/save";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { priceOf } from "@/economy/prices";
import { PART, partsHeld } from "@/rpg/car/stats";
import { giftsHeld } from "@/rpg/gifts";
import { FORGIVEN_DEVICE, forgiveGifts, forgiveParts, giftsOverspent, partsOverspent } from "@/rpg/forgive";

// Parts and gifts spent twice across devices, forgiven (milestone 3's sign-off, carried to milestone 4): nothing is
// taken back, and the overspend never eats what the player earns next.

const buy = (save, stat, level) => withPurchase(save, { key: `carstat-${stat}-${level}`, price: priceOf("carstat", "typical") }, 1000);

describe("spare parts fitted twice", () => {
  // Four parts earned and joined on both devices, then each fits a different level offline with the same four.
  function overspent() {
    const a0 = withGained(emptySave("deva"), PART, 4);
    const b0 = sanitizeSave(mergeSaves(emptySave("devb"), a0), "devb");
    return mergeSaves(buy(a0, "engine", 2), buy({ ...b0, device: "devb" }, "tyres", 2));
  }
  it("keeps both levels, and is held at none", () => {
    const both = overspent();
    expect(partsOverspent(both)).toBe(4);
    expect(partsHeld(both)).toBe(0);
  });
  it("is forgiven once, so the next parts earned are the player's", () => {
    let save = forgiveParts({ ...overspent(), device: "deva" });
    expect(partsOverspent(save)).toBe(0);
    expect(save.device).toBe("deva");
    expect(Object.keys(save.devices)).toContain(FORGIVEN_DEVICE);
    save = withGained(save, PART, 2);
    expect(partsHeld(save)).toBe(2);
    expect(forgiveParts(save)).toBe(save);
  });
  it("is the same credit on both devices, so a join never doubles it", () => {
    const a = forgiveParts({ ...overspent(), device: "deva" });
    const b = forgiveParts({ ...overspent(), device: "devb" });
    const joined = mergeSaves(a, b);
    expect(partsOverspent(joined)).toBe(0);
    expect(heldCount(joined, PART)).toBe(8);
    expect(partsHeld(withGained({ ...joined, device: "deva" }, PART, 1))).toBe(1);
    // A save cleaned on an older copy keeps the credit: it is an ordinary device block.
    expect(partsOverspent(sanitizeSave(joined, "deva"))).toBe(0);
  });
});

describe("gifts given twice", () => {
  const record = (extra) => sanitizeMinistry({ ...emptyMinistry(), optIn: "accepted", ...extra });
  it("forgives produce given twice, and the next one picked is held", () => {
    // One tomato picked; each device gave it to someone different.
    const garden = { spots: {}, sown: {}, basket: { tomato: 1 } };
    const a = record({ garden, gifts: { "2026-11-17|keeper:post": "tomato" } });
    const b = record({ garden, gifts: { "2026-11-17|keeper:records": "tomato" } });
    const joined = mergeMinistry(a, b);
    expect(giftsOverspent(joined)).toEqual({ tomato: 1 });
    const forgiven = forgiveGifts(joined);
    expect(giftsOverspent(forgiven)).toEqual({});
    expect(giftsHeld(forgiven)).toEqual([]);
    const picked = { ...forgiven, garden: { ...forgiven.garden, basket: { tomato: forgiven.garden.basket.tomato + 1 } } };
    expect(giftsHeld(picked)).toEqual([{ id: "tomato", n: 1 }]);
    // Both devices forgive it the same way, so the join is the same.
    expect(mergeMinistry(forgiveGifts(joined), forgiveGifts(joined)).garden.basket.tomato).toBe(2);
  });
  it("forgives a souvenir given twice on a placeholder day, kept by the record's own cleaning", () => {
    const souvenirs = { "2026-11-16": "cupcake" };
    const joined = mergeMinistry(record({ souvenirs, gifts: { "2026-11-17|keeper:post": "cupcake" } }), record({ souvenirs, gifts: { "2026-11-17|keeper:records": "cupcake" } }));
    expect(giftsOverspent(joined)).toEqual({ cupcake: 1 });
    const forgiven = sanitizeMinistry(forgiveGifts(joined));
    expect(giftsOverspent(forgiven)).toEqual({});
    expect(forgiven.souvenirs["2000-01-01"]).toBeTruthy();
    expect(mergeMinistry(forgiven, sanitizeMinistry(forgiveGifts(joined))).souvenirs).toEqual(forgiven.souvenirs);
  });
  it("leaves a record with nothing given twice as it is", () => {
    const plain = record({ garden: { spots: {}, sown: {}, basket: { tomato: 2 } }, gifts: { "2026-11-17|keeper:post": "tomato" } });
    expect(forgiveGifts(plain)).toBe(plain);
  });
});
