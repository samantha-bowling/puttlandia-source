// The wallet and the save's economy fields (docs/economy.md, section 6.2; docs/economy-build.md, phase 3). This is the
// part that could lose a player's things, so every rule is proved in any order of devices.
import { describe, expect, it, vi } from "vitest";
import { emptySave, mergeSaves, recordRound, sanitizeSave, withForgiven, withPurchase, withRefund, withSpent } from "@/lib/save";
import { claimedCoins, golfCoins, ownsPurchase, wallet } from "@/economy/wallet";
import { MAX_LINK_CHARS, buildPassport, passportToLinkCode } from "@/lib/passport-file";

// These rules are proved with the shop shut, as they were written (before SHOP_OPENS had a date); the tests that need it
// open say so with their own vi.doMock.
vi.mock("@/economy/config", async (orig) => ({ ...(await orig()), SHOP_OPENS: null, shopIsOpen: () => false }));

const DAY = Date.parse("2026-12-03T12:00:00Z");
const play = (save, n, start = DAY, mode = "daily") => {
  let s = save;
  for (let i = 0; i < n; i++) s = recordRound(s, { mode, seed: `S-${start + i}`, strokes: 3, par: 3, coinMultiplier: 1 }, start + i * 86400000).save;
  return s;
};
const orders = (saves) => {
  const out = [];
  const permute = (rest, chosen) => {
    if (!rest.length) out.push(chosen);
    rest.forEach((s, i) => permute([...rest.slice(0, i), ...rest.slice(i + 1)], [...chosen, s]));
  };
  permute(saves, []);
  return out;
};
const mergeAll = (list) => list.reduce((acc, s) => mergeSaves(acc, s));
const strip = (save) => JSON.stringify({ ...save, device: "", name: null });

describe("merging the economy's fields", () => {
  const phone = withPurchase(play(emptySave("phone"), 20), { key: "shop-2026-12-1", price: 1000 }, DAY + 100);
  const laptop = withSpent(withPurchase(play(emptySave("laptop"), 10), { key: "shop-2026-12-1", price: 1000 }, DAY + 200), 50);
  const tablet = withRefund(withPurchase(play(emptySave("tablet"), 5), { key: "shop-2026-12-2", price: 1000 }, DAY + 300), { key: "shop-2026-12-2", at: DAY + 300 });

  it("merges every field the same way in any order: claims, day slots, prices, held things, the car's Finish", () => {
    const rich = (id, n) => {
      let s = play(emptySave(id), n);
      s = { ...s, equip: { ...s.equip, car_paint: `paint-${id}` }, equip_at: n };
      s = withPurchase(s, { key: "shop-2026-12-5", price: 900 + n }, DAY + n);
      s = { ...s, claimed: { "quest:a": 100 + n, [`quest:${id}`]: 40 }, claim_days: { "daily:2026-12": Array.from({ length: 31 }, (_, i) => (i % 3 === n % 3 ? 50 - n : 0)) } };
      s.devices[id] = { ...s.devices[id], gained: { "part-bolt": n }, used: { "part-bolt": 1 } };
      return sanitizeSave(s);
    };
    const saves = [rich("aa", 1), rich("bb", 2), rich("cc", 3)];
    const results = orders(saves).map(mergeAll);
    for (const r of results) expect(strip(r)).toBe(strip(results[0]));
    const r = results[0];
    expect(r.claimed["quest:a"]).toBe(101);
    expect(Object.keys(r.claimed)).toEqual(expect.arrayContaining(["quest:aa", "quest:bb", "quest:cc"]));
    expect(r.claim_days["daily:2026-12"][1]).toBe(49);
    expect(r.claim_days["daily:2026-12"][0]).toBe(47);
    expect(r.purchases.find((row) => row.key === "shop-2026-12-5" && row.at === DAY + 1).price).toBe(901);
    expect(wallet(r).owned).toEqual(["shop-2026-12-5"]);
    expect(r.equip.car_paint).toBe("paint-cc");
    expect(r.devices.bb.gained).toEqual({ "part-bolt": 2 });
    const same = withPurchase(saves[0], { key: "shop-2026-12-6", price: 500 }, DAY + 77);
    const dearer = { ...same, purchases: same.purchases.map((row) => (row.key === "shop-2026-12-6" ? { ...row, price: 800 } : row)) };
    expect(mergeSaves(dearer, same).purchases.find((row) => row.key === "shop-2026-12-6").price).toBe(500);
  });

  it("gives the same save and the same balance in any order, and merging again changes nothing", () => {
    const results = orders([phone, laptop, tablet]).map(mergeAll);
    for (const r of results) {
      expect(strip(r)).toBe(strip(results[0]));
      expect(wallet(r).balance).toBe(wallet(results[0]).balance);
    }
    const once = results[0];
    expect(strip(mergeSaves(once, once))).toBe(strip(once));
    expect(strip(mergeSaves(once, phone))).toBe(strip(once));
  });

  it("charges a thing bought on two devices offline once, at the lower price", () => {
    const both = mergeSaves(phone, laptop);
    const w = wallet(both);
    expect(w.owned).toEqual(["shop-2026-12-1"]);
    expect(w.balance).toBe(golfCoins(both) - 1000 - 50);
  });

  it("never charges a refunded entry, and a merge never brings it back", () => {
    const merged = mergeAll([tablet, phone, tablet]);
    expect(ownsPurchase(merged, "shop-2026-12-2")).toBe(false);
    expect(wallet(merged).owned).not.toContain("shop-2026-12-2");
    // Bought again after the undo: a new entry, charged.
    const again = withPurchase(merged, { key: "shop-2026-12-2", price: 1000 }, DAY + 900);
    expect(ownsPurchase(mergeSaves(again, tablet), "shop-2026-12-2")).toBe(true);
  });
});

describe("the daily bonus", () => {
  it("pays nothing while the shop is shut", async () => {
    const { save, bonus } = recordRound(emptySave("a"), { mode: "daily", seed: "X", strokes: 3, par: 3 }, DAY);
    expect(bonus).toBe(0);
    expect(save.claim_days).toEqual({});
  });

  it("pays once a day however many devices play, whatever their clocks, once the shop is open", async () => {
    vi.resetModules();
    vi.doMock("@/economy/config", async (orig) => ({ ...(await orig()), SHOP_OPENS: "2026-12-01", shopIsOpen: (day) => day >= "2026-12-01" }));
    const save = await import("@/lib/save");
    const w = await import("@/economy/wallet");
    const one = save.recordRound(save.emptySave("a"), { mode: "daily", seed: "X", strokes: 3, par: 3 }, DAY);
    expect(one.bonus).toBe(50);
    const two = save.recordRound(one.save, { mode: "daily", seed: "Y", strokes: 3, par: 3 }, DAY + 1000);
    expect(two.bonus).toBe(0);
    const other = save.recordRound(save.emptySave("b"), { mode: "weekly", seed: "Z", strokes: 3, par: 3 }, DAY + 5000);
    expect(other.bonus).toBe(50);
    const merged = save.mergeSaves(two.save, other.save);
    expect(w.claimedCoins(merged, "2026-12-31")).toBe(50);
    expect(save.mergeSaves(other.save, two.save).claim_days).toEqual(merged.claim_days);
    // A built hole pays the flat 25, as it does on any day.
    const built = save.recordRound(save.emptySave("c"), { mode: "custom", seed: "B", strokes: 1, par: 7, coinMultiplier: 2 }, DAY);
    expect(built.coins).toBe(25);
    vi.doUnmock("@/economy/config");
    vi.resetModules();
  });
});

describe("the wallet's ceilings and the overspend", () => {
  it("counts a tampered device's coins only up to what its holes could pay, and a claim with no source as nothing", () => {
    const s = play(emptySave("a"), 2);
    const tampered = sanitizeSave({ ...s, devices: { a: { ...s.devices.a, coins: 9_000_000 } }, claimed: { "quest:x": 99999 } });
    expect(golfCoins(tampered)).toBe(2 * 200);
    // Stage 1 has no one-off source, so a made-up claim pays nothing (owner, 2026-11-10; was 400 + MOST_ONE_CLAIM).
    expect(wallet(tampered).earned).toBe(400);
  });

  it("charges a tampered price of 0 at its kind's floor", () => {
    const s = withPurchase(play(emptySave("a"), 10), { key: "skin-melon", price: 0 }, DAY);
    expect(wallet(s).balance).toBe(golfCoins(s) - 100);
  });

  it("forgives the newest purchases when devices overspend, the same in any order, and never shows debt", () => {
    const base = play(emptySave("a"), 20); // 1,200 coins
    const a = withPurchase(base, { key: "shop-2026-12-1", price: 1000 }, DAY + 10);
    const b = withPurchase({ ...base, device: "b", devices: {} }, { key: "shop-2026-12-3", price: 1000 }, DAY + 20);
    const ab = mergeSaves(a, b);
    expect(wallet(ab)).toEqual(wallet(mergeSaves(b, a)));
    expect(wallet(ab).toForgive).toEqual([`shop-2026-12-3@${DAY + 20}`]);
    expect(wallet(ab).balance).toBe(0);
    expect(wallet(withForgiven(ab, wallet(ab).toForgive)).balance).toBe(200);
  });

  it("never lowers the balance when the player earns, once an overspend has been forgiven", () => {
    const base = play(emptySave("a"), 20);
    let s = mergeSaves(withPurchase(base, { key: "shop-2026-12-1", price: 1000 }, DAY + 10), withPurchase({ ...base, device: "b", devices: {} }, { key: "shop-2026-12-3", price: 1000 }, DAY + 20));
    s = withForgiven(s, wallet(s).toForgive);
    let last = wallet(s).balance;
    for (let i = 1; i <= 40; i++) {
      s = play(s, 1, DAY + i * 86400000);
      s = withForgiven(s, wallet(s).toForgive);
      const now = wallet(s).balance;
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(wallet(s).toForgive).toEqual([]);
  });

  it("shows 0, never less, when more has been spent than earned", () => {
    const s = withSpent(play(emptySave("a"), 1), 5000);
    expect(wallet(s).balance).toBe(0);
  });

  it("pays nothing for a day slot that has not come yet, however the clock was set", () => {
    const s = sanitizeSave({ ...emptySave("a"), claim_days: { "daily:2031-01": Array(31).fill(50) } });
    expect(claimedCoins(s, "2026-12-03")).toBe(0);
  });
});

describe("the save's limits", () => {
  it("keeps ten years of every collection, and refuses what is not the right shape", () => {
    let s = emptySave("a");
    const rows = [];
    for (let m = 0; m < 120; m++) for (let i = 0; i < 9; i++) rows.push({ key: `shop-${2027 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-${i}`, price: 1000, at: DAY + m * 1e6 + i });
    s = sanitizeSave({ ...s, purchases: [...rows, { key: "Bad Key!", price: 1, at: 1 }, { key: "x".repeat(200), price: 1, at: 1 }, "junk"] });
    expect(s.purchases).toHaveLength(1080);
  });

  it("stays small after five years of daily play, and still fits a transfer link", async () => {
    let s = emptySave("a");
    const claim_days = {};
    for (let y = 2027; y < 2032; y++) for (let m = 1; m <= 12; m++) {
      claim_days[`daily:${y}-${String(m).padStart(2, "0")}`] = Array(31).fill(50);
      claim_days[`errand:${y}-${String(m).padStart(2, "0")}`] = Array(31).fill(60);
      claim_days[`pastime:${y}-${String(m).padStart(2, "0")}`] = Array(31).fill(40);
    }
    const purchases = Array.from({ length: 600 }, (_, i) => ({ key: `shop-2027-01-${i}`, price: 1000, at: DAY + i }));
    s = sanitizeSave({ ...play(s, 400), claim_days, purchases });
    const text = JSON.stringify(s);
    expect(text.length).toBeLessThan(256 * 1024 * 0.5);
    const link = await passportToLinkCode(buildPassport({ save: s, world: {}, balls: 0 }));
    expect(link).toBeTruthy();
  });

  it("leaves a transfer link plenty of room with five years of daily bonuses and a full shop history", async () => {
    const claim_days = {};
    for (let y = 2027; y < 2032; y++) for (let m = 1; m <= 12; m++) claim_days[`daily:${y}-${String(m).padStart(2, "0")}`] = Array(31).fill(50);
    const purchases = Array.from({ length: 300 }, (_, i) => ({ key: `shop-2027-${String((i % 12) + 1).padStart(2, "0")}-${i}`, price: 1000, at: DAY + i }));
    const s = sanitizeSave({ ...play(emptySave("a"), 400), claim_days, purchases });
    const link = await passportToLinkCode(buildPassport({ save: s, world: {}, balls: 0 }));
    expect(link.length).toBeLessThan(MAX_LINK_CHARS * 0.8);
  });
});
