// The Garage's paint counter (docs/economy.md, section 15.4): when it opens, that a paint costs at the Garage what it
// costs at the Pro Shop and is paid and refunded through the same store, and what goes back on the car after an Undo.
// The shop and stage 2 are opened for these tests by a stand-in for the config; the real dates are untouched.
import { beforeEach, describe, expect, it, vi } from "vitest";

const OPENS = "2026-12-01";
vi.mock("@/economy/config", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, SHOP_OPENS: OPENS, STAGE_2_OPENS: OPENS, shopIsOpen: (day, opens = OPENS) => real.shopIsOpen(day, opens), stageOn: (day, stage2 = OPENS) => real.stageOn(day, stage2) };
});

function storage() {
  const map = new Map();
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), keys: () => map.keys() };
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
  const garage = await import("@/lib/garage");
  const cosmetics = await import("@/lib/cosmetics");
  const play = (n, day = DAY) => {
    const start = Date.parse(`${day}T12:00:00Z`);
    for (let i = 0; i < n; i++) store.updateSave((s) => save.recordRound(s, { mode: "quick", seed: `Q-${day}-${i}`, strokes: 1, par: 5 }, start + i * 1000).save);
  };
  const balance = (day = DAY) => wallet.wallet(store.getSave(), undefined, day).balance;
  return { store, save, prize, rules, shop, wallet, garage, cosmetics, play, balance };
}

const DAY = "2027-01-10";
let c;
beforeEach(async () => {
  c = await counter();
});

// The paints on sale on a day, as the Garage lists them.
const paintsOn = (day) => c.rules.onSale(c.shop.stockOn(day)).filter((piece) => piece.kind === "paint");

describe("when the Finish tab opens", () => {
  it("only once the shop is open and stage 2 has come, and only for a car that takes paint", () => {
    const car = c.garage.CARS[0];
    expect(c.garage.garageFinishOpen(DAY, car)).toBe(true);
    expect(c.garage.garageFinishOpen("2026-11-30", car)).toBe(false);
    expect(c.garage.garageFinishOpen(DAY, car, { shopOpen: false })).toBe(false);
    expect(c.garage.garageFinishOpen(DAY, car, { stage: 1 })).toBe(false);
    expect(c.garage.garageFinishOpen(DAY, { id: "hovercraft", standIn: {} })).toBe(false);
  });
});

describe("a paint at the Garage", () => {
  it("is on sale at the Pro Shop's own price, paid and refunded to the coin", () => {
    const paints = paintsOn(DAY);
    expect(paints.length).toBeGreaterThan(0);
    c.play(400);
    const paint = paints[0];
    // The price on the Garage's ticket is the same priceFor the Pro Shop uses, for the same piece.
    expect(c.rules.priceFor(paint)).toBe(c.rules.priceFor(c.cosmetics.paintById(paint.id)));
    const before = c.balance();
    expect(before).toBeGreaterThanOrEqual(c.rules.priceFor(paint));
    const entry = c.prize.redeem(paint.id, DAY);
    expect(entry).not.toBe(null);
    expect(c.balance()).toBe(before - c.rules.priceFor(paint));
    // Not twice.
    expect(c.prize.redeem(paint.id, DAY)).toBe(null);
    c.store.updateSave((s) => c.save.withEquip(s, "car_paint", paint.id));
    expect(c.save.playerView(c.store.getSave(), DAY).equipped_car_paint).toBe(paint.id);
    expect(c.prize.undoRedeem(entry)).toBe(true);
    expect(c.balance()).toBe(before);
    // No longer held, so not on the car, whatever the save's slot still says.
    expect(c.save.playerView(c.store.getSave(), DAY).equipped_car_paint).toBe("");
  });

  it("is never sold while stage 2 is shut", () => {
    expect(c.rules.onSale(c.shop.stockOn(DAY, { stage: 1 })).filter((piece) => piece.kind === "paint")).toEqual([]);
  });
});

describe("what goes back on the car after an Undo", () => {
  const trade = (key, before) => ({ key, before });

  it("the paint that was on before, if still held", () => {
    expect(c.garage.paintAfterUndo(trade("b", "a"), [trade("b", "a")], new Set(["a"]))).toBe("a");
  });

  it("factory colours when nothing before is held", () => {
    expect(c.garage.paintAfterUndo(trade("b", ""), [trade("b", "")], new Set())).toBe("");
    expect(c.garage.paintAfterUndo(trade("b", "x"), [trade("b", "x")], new Set())).toBe("");
  });

  it("as far back as this visit's trades go: A, then B, then C, undo B then C, and A is back", () => {
    const made = [trade("b", "a"), trade("c", "b")];
    // B undone first (not on the car: nothing to put back). Then C, whose paint before, B, is gone.
    expect(c.garage.paintAfterUndo(trade("c", "b"), made, new Set(["a"]))).toBe("a");
  });

  it("never loops on a chain that goes round", () => {
    expect(c.garage.paintAfterUndo(trade("a", "b"), [trade("a", "b"), trade("b", "a")], new Set())).toBe("");
  });
});
