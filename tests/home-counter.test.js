// The Home & Garden counter (docs/design/home-garden-counter.md, phase 2): what it sells, and that buying and undoing
// through the store charge and give back exactly the price on the ticket, a furnishing or a packet a copy each time,
// an accessory once, an Odd Seed only to its festival's champions.
import { beforeEach, describe, expect, it, vi } from "vitest";

const OPENS = "2026-12-01";
vi.mock("@/economy/config", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, SHOP_OPENS: OPENS, shopIsOpen: (day, opens = OPENS) => real.shopIsOpen(day, opens) };
});

function storage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), keys: () => map.keys() };
}

const DAY = "2027-02-10";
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
  const progressLib = await import("@/lib/world-progress");
  const play = (n, day = DAY) => {
    const start = Date.parse(`${day}T12:00:00Z`);
    for (let i = 0; i < n; i++) store.updateSave((s) => save.recordRound(s, { mode: "quick", seed: `Q-${day}-${i}`, strokes: 3, par: 3 }, start + i * 1000).save);
  };
  const balance = () => wallet.wallet(store.getSave(), undefined, DAY).balance;
  return { store, save, prize, rules, shop, wallet, progressLib, play, balance };
}

let c;
beforeEach(async () => {
  c = await counter();
});

describe("the Home & Garden counter", () => {
  it("sells the season's furnishings, the rack, the Surprise and the month's pieces, each once, each with a price", () => {
    const stock = c.shop.stockOn(DAY);
    const pieces = c.rules.homeOnSale(stock);
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
    for (const p of pieces) expect(Number.isFinite(c.rules.priceFor(p)), p.id).toBe(true);
    expect(pieces).toContainEqual(stock.home.surprise);
    for (const p of [...stock.home.season, ...stock.home.rack]) expect(pieces).toContainEqual(p);
    // Golf's counter never shows them.
    expect(c.rules.onSale(stock).some((p) => ["furnishing", "seed", "accessory"].includes(p.kind))).toBe(false);
    expect(c.rules.homeOnSale(c.shop.stockOn("2026-11-20"))).toEqual([]);
  });

  it("sells a furnishing again and again, each copy at its price, and undoes one copy at a time", () => {
    c.play(60);
    const piece = c.shop.stockOn(DAY).home.season.find((p) => c.rules.priceFor(p) <= 500);
    const start = c.balance();
    const price = c.rules.priceFor(piece);
    const a = c.prize.buyHome(piece.id, DAY);
    const b = c.prize.buyHome(piece.id, DAY);
    expect(a).toEqual({ key: piece.id, copy: true });
    expect(b).toEqual(a);
    expect(c.save.boughtCopies(c.store.getSave())[piece.id]).toBe(2);
    expect(c.balance()).toBe(start - 2 * price);
    expect(c.prize.undoHome(b)).toBe(true);
    expect(c.save.boughtCopies(c.store.getSave())[piece.id]).toBe(1);
    expect(c.balance()).toBe(start - price);
  });

  it("refuses what the player cannot afford, and what is not on sale today", () => {
    const piece = c.shop.stockOn(DAY).home.season[0];
    expect(c.rules.homeRedeemProblem(c.store.getSave(), piece.id, DAY)).toBe("short");
    expect(c.prize.buyHome(piece.id, DAY)).toBeNull();
    expect(c.rules.homeRedeemProblem(c.store.getSave(), "shop-2026-12-1", DAY)).toBe("unknown");
  });

  it("sells a packet for one seed, and the Surprise at 150", () => {
    c.play(40);
    const stock = c.shop.stockOn(DAY);
    const start = c.balance();
    expect(c.prize.buyHome(stock.home.rack[0].id, DAY)).toBeTruthy();
    expect(c.prize.buyHome(stock.home.surprise.id, DAY)).toBeTruthy();
    expect(c.balance()).toBe(start - 100 - 150);
  });

  it("issues an Odd Seed only to the festival's champions", () => {
    c.play(60);
    const day = "2027-12-10";
    const snowman = { id: "shop-2027-12-14", kind: "seed", tier: "typical", name: "Mitten Snowman", base: "snowman", colorway: "fir-green", color: "#2E5E3E", stage: 3, returns: [] };
    const months = [{ month: "2027-12", theme: "frost", round: 0, ready: "2027-11-01", items: [snowman] }];
    const nobody = c.progressLib.emptyProgress();
    let champion = nobody;
    for (let i = 0; i < 3; i++) for (let tier = 1; tier <= 3; tier++) champion = c.progressLib.recordResult(champion, `frost-fair-2027:${i}`, tier, 1, 3).progress;
    champion = c.progressLib.recordResult(champion, "frost-fair-2027:boss", 1, 4, 5).progress;
    const save = c.store.getSave();
    expect(c.rules.homeOnSale(c.shop.stockOn(day, { months, homeMonths: [] })).some((p) => p.id === snowman.id)).toBe(true);
    expect(c.rules.homeRedeemProblem(save, snowman.id, day, { months, homeMonths: [], progress: nobody })).toBe("champion");
    expect(c.rules.homeRedeemProblem(save, snowman.id, day, { months, homeMonths: [], progress: champion })).not.toBe("champion");
    // Anything else on the counter asks no festival of anyone.
    expect(c.rules.homeRedeemProblem(save, c.shop.stockOn(day, { months, homeMonths: [] }).home.rack[0].id, day, { months, homeMonths: [], progress: nobody })).not.toBe("champion");
  });
});
