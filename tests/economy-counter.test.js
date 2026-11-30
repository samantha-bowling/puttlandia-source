// The prize counter (docs/economy.md, section 12; decisions 31 and 33): what can be redeemed, at what price, and that
// redeeming and undoing through the store pay and refund exactly the price on the ticket. The shop is opened for these
// tests by a stand-in for the config; the real SHOP_OPENS is untouched.
import { beforeEach, describe, expect, it, vi } from "vitest";

const OPENS = "2026-12-01";
vi.mock("@/economy/config", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, SHOP_OPENS: OPENS, shopIsOpen: (day, opens = OPENS) => real.shopIsOpen(day, opens) };
});

function storage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    keys: () => map.keys(),
  };
}

async function counter() {
  vi.resetModules();
  globalThis.window = { localStorage: storage(), sessionStorage: storage(), addEventListener() {}, location: { origin: "https://puttlandia.test" } };
  globalThis.document = { addEventListener() {}, visibilityState: "visible", documentElement: { classList: { toggle() {} } } };
  const store = await import("@/lib/player-store");
  const save = await import("@/lib/save");
  const prize = await import("@/lib/prize-counter");
  const rules = await import("@/economy/counter");
  const shop = await import("@/economy/shop");
  const wallet = await import("@/economy/wallet");
  const cosmetics = await import("@/lib/cosmetics");
  // Holes played on the day, each paying par's coins.
  const play = (n, day = "2026-12-02") => {
    const start = Date.parse(`${day}T12:00:00Z`);
    for (let i = 0; i < n; i++) store.updateSave((s) => save.recordRound(s, { mode: "quick", seed: `Q-${day}-${i}`, strokes: 3, par: 3 }, start + i * 1000).save);
  };
  const balance = (day = "2026-12-02") => wallet.wallet(store.getSave(), undefined, day).balance;
  return { store, save, prize, rules, shop, wallet, cosmetics, play, balance };
}

let c;
beforeEach(async () => {
  c = await counter();
});

describe("what the counter sells", () => {
  it("sells nothing before the shop opens", () => {
    expect(c.rules.onSale(c.shop.stockOn("2026-11-30"))).toEqual([]);
    expect(c.rules.redeemProblem(c.save.emptySave("d"), "shop-penny-1", "2026-11-30")).toBe("closed");
  });

  // Stage 1 asked for by name; stage 2 is on from the shop's day (decision 43, owner 2026-11-12).
  it("sells only kinds a player can use yet, each once, each with a price", () => {
    for (const [stage, kinds] of [
      [1, ["ball_skin", "trail"]],
      // Decals and trims from FINISH_OPENS, the same day as stage 2 (owner, 2026-11-14).
      [2, ["ball_skin", "trail", "celebration", "paint", "ace_party", "decal", "trim"]],
    ]) {
      const pieces = c.rules.onSale(c.shop.stockOn("2026-12-20", { stage }));
      expect(pieces.length).toBeGreaterThan(8);
      expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
      for (const piece of pieces) {
        expect(kinds).toContain(piece.kind);
        expect(Number.isFinite(c.rules.priceFor(piece))).toBe(true);
      }
    }
  });

  it("can find every piece it sells to wear it", () => {
    // A paint is worn on the car and found with paintById; everything else is a cosmetic.
    for (const piece of c.rules.onSale(c.shop.stockOn("2026-12-20", { stage: 2 }))) {
      if (piece.kind === "paint") expect(c.cosmetics.paintById(piece.id)?.id).toBe(piece.id);
      else if (piece.kind === "decal") expect(c.cosmetics.decalById(piece.id)?.id).toBe(piece.id);
      else if (piece.kind === "trim") expect(c.cosmetics.trimById(piece.id)?.id).toBe(piece.id);
      else expect(c.cosmetics.cosmeticById(piece.id)?.category).toBe(piece.kind);
    }
  });

  it("says why a piece cannot be had", () => {
    const empty = c.save.emptySave("d");
    expect(c.rules.redeemProblem(empty, "shop-nothing", "2026-12-02")).toBe("unknown");
    expect(c.rules.redeemProblem(empty, "shop-penny-1", "2026-12-02")).toBe("short");
  });
});

describe("redeeming and undoing", () => {
  it("charges the price on the ticket, once, and makes the piece owned and wearable", () => {
    c.play(10);
    const before = c.balance();
    const price = c.rules.priceFor(c.shop.shopPiece("shop-penny-1"));
    const entry = c.prize.redeem("shop-penny-1", "2026-12-02", Date.parse("2026-12-02T13:00:00Z"));
    expect(entry).toMatchObject({ key: "shop-penny-1" });
    expect(c.balance()).toBe(before - price);
    const view = c.save.playerView(c.store.getSave(), "2026-12-02");
    expect(view.unlocked_cosmetics).toContain("shop-penny-1");
    expect(view.redeemed.map((row) => row.key)).toEqual(["shop-penny-1"]);
    // Not twice.
    expect(c.prize.redeem("shop-penny-1", "2026-12-02")).toBe(null);
    expect(c.balance()).toBe(before - price);
    // Worn once equipped.
    c.store.updateSave((s) => c.save.withEquip(s, "ball_skin", "shop-penny-1"));
    expect(c.save.playerView(c.store.getSave(), "2026-12-02").equipped_ball_skin).toBe("shop-penny-1");
  });

  it("refuses a piece the player cannot afford, and spends nothing", () => {
    const before = c.balance();
    expect(before).toBeLessThan(100);
    expect(c.prize.redeem("shop-penny-1", "2026-12-02")).toBe(null);
    expect(c.balance()).toBe(before);
    expect(c.store.getSave().purchases).toEqual([]);
  });

  it("undo puts every coin back and takes the piece off the tee", () => {
    c.play(10);
    const before = c.balance();
    const entry = c.prize.redeem("shop-penny-2", "2026-12-02");
    c.store.updateSave((s) => c.save.withEquip(s, "ball_skin", "shop-penny-2"));
    expect(c.prize.undoRedeem(entry)).toBe(true);
    expect(c.balance()).toBe(before);
    const view = c.save.playerView(c.store.getSave(), "2026-12-02");
    expect(view.unlocked_cosmetics).not.toContain("shop-penny-2");
    expect(view.equipped_ball_skin).toBe("skin-classic");
    // Bought again after an undo, it is a new entry and charged again.
    expect(c.prize.redeem("shop-penny-2", "2026-12-02")).not.toBe(null);
    expect(c.balance()).toBeLessThan(before);
  });

  it("never lets a purchase entry stand in for a ball that is earned or won", () => {
    const s = c.save.withPurchase(c.save.emptySave("d"), { key: "ball-pink-beak-atoll", price: 100 }, Date.parse("2026-12-02T12:00:00Z"));
    expect(c.save.playerView(s, "2026-12-02").unlocked_cosmetics).not.toContain("ball-pink-beak-atoll");
  });

  it("does nothing while the save is frozen by a newer copy", () => {
    c.play(10);
    const before = c.balance();
    c.store.freezeSave();
    expect(c.prize.redeem("shop-penny-1", "2026-12-02")).toBe(null);
    expect(c.balance()).toBe(before);
  });

  it("never forgives a purchase paid with day slots that are not yet due by this device's clock", () => {
    // Clock moved forward: a hole on each of five later days, and the bonus spent at once.
    let s = c.save.emptySave("d");
    for (let i = 5; i < 10; i++) s = c.save.recordRound(s, { mode: "quick", seed: `Q-${i}`, strokes: 3, par: 3 }, Date.parse(`2026-12-${String(i).padStart(2, "0")}T12:00:00Z`)).save;
    const price = c.wallet.golfCoins(s) + 200;
    s = c.save.withPurchase(s, { key: "shop-opening-2", price }, Date.parse("2026-12-09T13:00:00Z"));
    // Clock moved back: the slots are not due yet, so the balance shows nothing to spend, and nothing is forgiven.
    const back = c.wallet.wallet(s, undefined, "2026-12-04");
    expect(back.balance).toBe(0);
    expect(back.toForgive).toEqual([]);
    // When the days come, the slots pay the purchase back.
    expect(c.wallet.wallet(s, undefined, "2026-12-09").balance).toBe(5 * 50 - 200);
  });
});
