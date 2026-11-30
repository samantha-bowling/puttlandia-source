import { describe, expect, it } from "vitest";
import { HOME_GIFT, HOME_START, emptyGarden, mergeGarden, packetSown, parseTrayKey, seedsLeft, pick, sanitizeGarden, sanitizeLayout, sowChampion, sowPacket, trayKey, trayOf, growthOf } from "@/game/home-layout";
import { lookOf, placementLook } from "@/game/home-looks";
import { catalogueItem } from "@/economy/catalogue";
import { homeOnSale, priceFor } from "@/economy/counter";
import { stockOn } from "@/economy/shop";
import { surpriseOutcome } from "@/economy/home-seasons";
import { putDown } from "@/rpg/arrange";
import { boughtAccessories, boughtFurnishings, heldWithShop, packetSowing, packetsHeld, shopBill } from "@/rpg/home-shop";
import { cleanTour, tourOf } from "@/rpg/tour";
import { slotsFor } from "@/rpg/mount";
import { TryInGarden } from "@/rpg/ui/Home";

// Phase 3 of the Home & Garden counter (docs/design/home-garden-counter.md): what the counter sold, in the garden.
const BENCH = "shop-home-frost-6"; // Ice Rink Bench: the bench in transit red
const TOMATO = "shop-home-rack-1";
const SURPRISE = "shop-home-2026-frost-surprise";
const start = { at: 0, pieces: HOME_START, ground: {}, cottage: { colorway: "sand-cottage", gableTrim: "plain" }, fence: "picket" };

describe("a bought furnishing in the garden", () => {
  it("keeps its look apart from a plain one, by tray key", () => {
    expect(trayKey({ piece: "bench" })).toBe("bench");
    expect(trayKey({ piece: "bench", look: BENCH })).toBe(`bench@${BENCH}`);
    expect(parseTrayKey(`bench@${BENCH}`)).toEqual({ piece: "bench", look: BENCH });
    expect(parseTrayKey("bench")).toEqual({ piece: "bench" });
    expect(parseTrayKey("bench@nonsense").piece).toBe("");
    expect(parseTrayKey(`bench@${BENCH}@x`).piece).toBe("");
  });

  it("is held from the device's copies, and stands in the tray after its plain piece", () => {
    const held = { ...HOME_GIFT, ...boughtFurnishings({ [BENCH]: 2, [TOMATO]: 3, "shop-home-nothing": 1 }) };
    expect(held[`bench@${BENCH}`]).toBe(2);
    expect(Object.keys(held).filter((key) => key.includes("@"))).toEqual([`bench@${BENCH}`]);
    const tray = trayOf(HOME_START, held);
    const at = tray.findIndex((row) => row.key === "bench");
    expect(tray[at + 1]).toEqual({ key: `bench@${BENCH}`, piece: "bench", look: BENCH, tab: "seating", held: 2, spare: 2 });
  });

  it("is put down in its look, counted apart, and kept by the save", () => {
    const held = { ...HOME_GIFT, [`bench@${BENCH}`]: 1 };
    const one = putDown(start, `bench@${BENCH}`, 4, 14, 0, held);
    expect(one.problem).toBeFalsy();
    const placed = one.draft.pieces.find((p) => p.id === one.placed);
    expect(placed).toMatchObject({ piece: "bench", look: BENCH });
    expect(putDown(one.draft, `bench@${BENCH}`, 8, 12, 0, held).problem).toEqual({ reason: "none" });
    // The plain benches are their own count.
    expect(putDown(one.draft, "bench", 8, 12, 0, held).problem).toBeFalsy();
    expect(sanitizeLayout(one.draft, held).pieces.find((p) => p.id === one.placed).look).toBe(BENCH);
    // Held no longer (undone at the counter): the save drops it.
    expect(sanitizeLayout(one.draft, HOME_GIFT).pieces.some((p) => p.look)).toBe(false);
    // A look that is not a shop piece's id is not kept.
    expect(sanitizeLayout({ ...one.draft, pieces: [{ ...placed, look: "toString" }] }).pieces[0].look).toBeUndefined();
  });

  it("draws as the counter sold it", () => {
    const look = lookOf(BENCH, "bench");
    expect(look).toMatchObject({ piece: "bench", name: catalogueItem(BENCH).name, params: { colorway: catalogueItem(BENCH).colorway } });
    expect(lookOf(BENCH, "lamp")).toBe(null);
    expect(lookOf(TOMATO)).toBe(null);
    expect(placementLook({ piece: "bench", look: BENCH }).params.colorway).toBe(catalogueItem(BENCH).colorway);
    expect(placementLook({ piece: "bench" })).toEqual({ params: null, surface: null });
  });

  it("goes on a house tour in its look, and an older tour still opens", () => {
    const layout = { ...start, pieces: [...HOME_START, { id: "bench-9", piece: "bench", look: BENCH, at: [4, 13], turn: 0 }] };
    const tour = tourOf(layout, null, "2027-02-10");
    expect(tour.layout.pieces.at(-1)).toEqual(["bench-9", "bench", 4, 13, 0, BENCH]);
    expect(cleanTour(tour).layout.pieces.at(-1).look).toBe(BENCH);
    const old = { ...tour, layout: { ...tour.layout, pieces: tour.layout.pieces.map((row) => row.slice(0, 5)) } };
    expect(cleanTour(old).layout.pieces.some((p) => p.look)).toBe(false);
  });
});

describe("Arrange's Shop tab", () => {
  const onSale = homeOnSale(stockOn("2027-01-10"))
    .filter((p) => p.kind === "furnishing")
    .map((p) => ({ id: p.id, base: p.base, price: priceFor(p) }));

  it("lets the counter's furnishings be put down, and Done buys what was placed past what is held", () => {
    expect(onSale.length).toBeGreaterThan(3);
    const piece = onSale.find((p) => p.base === "bench") || onSale[0];
    const key = `${piece.base}@${piece.id}`;
    const owned = { ...HOME_GIFT };
    const held = heldWithShop(owned, onSale, 80);
    expect(held[key]).toBe(80);
    const one = putDown(start, key, 4, 14, 0, held);
    const two = putDown(one.draft, key, 8, 12, 0, held);
    expect(shopBill(two.draft.pieces, owned, onSale)).toEqual({ rows: [{ id: piece.id, key, copies: 2, price: piece.price }], copies: 2, coins: 2 * piece.price });
    // One already bought: only the second is billed.
    expect(shopBill(two.draft.pieces, { ...owned, [key]: 1 }, onSale).copies).toBe(1);
    expect(shopBill(start.pieces, owned, onSale)).toEqual({ rows: [], copies: 0, coins: 0 });
  });
});

describe("a bought seed packet in a bed", () => {
  it("is held until sown, and grows in its colourway", () => {
    const copies = { [TOMATO]: 2 };
    expect(packetsHeld(copies, emptyGarden())).toEqual([{ id: TOMATO, item: catalogueItem(TOMATO), left: 2 }]);
    const sowing = packetSowing(catalogueItem(TOMATO), emptyGarden());
    expect(sowing).toEqual({ plant: "tomato", colorway: catalogueItem(TOMATO).colorway });
    let garden = sowPacket(emptyGarden(), "bed-1", 0, TOMATO, sowing, "2027-02-10", copies);
    expect(garden.spots["bed-1:0"]).toEqual({ plant: "tomato", day: "2027-02-10", colorway: catalogueItem(TOMATO).colorway, packet: TOMATO });
    expect(garden.packets).toEqual({ [TOMATO]: 1 });
    expect(garden.sown).toEqual({});
    garden = sowPacket(garden, "bed-1", 1, TOMATO, sowing, "2027-02-10", copies);
    expect(packetsHeld(copies, garden)).toEqual([]);
    // None left, a taken spot, or a packet never bought: nothing changes.
    expect(sowPacket(garden, "bed-1", 2, TOMATO, sowing, "2027-02-10", copies)).toBe(garden);
    expect(sowPacket(garden, "bed-1", 0, TOMATO, sowing, "2027-02-10", { [TOMATO]: 9 })).toBe(garden);
    expect(sowPacket(emptyGarden(), "bed-1", 0, "shop-home-rack-2", sowing, "2027-02-10", copies).spots).toEqual({});
    // Picked, it gives a plain seed back, as any plant does.
    const ripe = pick(garden, "bed-1", 0, "2027-03-30");
    expect(ripe.basket.tomato).toBe(1);
    // The save keeps it all.
    expect(sanitizeGarden(garden)).toEqual(garden);
  });

  it("opens a Ministry Surprise as its seeded draw, the same for the same packet on every device", () => {
    const item = catalogueItem(SURPRISE);
    const first = packetSowing(item, emptyGarden());
    const outcome = surpriseOutcome(item, "1");
    expect(first).toEqual({ plant: outcome.plant, ...(outcome.colorway ? { colorway: outcome.colorway } : {}), surprise: true });
    const garden = sowPacket(emptyGarden(), "bed-1", 0, SURPRISE, first, "2027-01-05", { [SURPRISE]: 3 });
    expect(garden.spots["bed-1:0"].surprise).toBe(true);
    const second = packetSowing(item, garden);
    expect(second.plant).toBe(surpriseOutcome(item, "2").plant);
    expect(growthOf(garden.spots["bed-1:0"], "2027-01-05").age).toBe(0);
  });
});

describe("the champion's seed", () => {
  it("is sown straight into a bed, once a festival, one of the season's Odd Seeds", () => {
    const garden = sowChampion(emptyGarden(), "bed-1", 0, "frost-2027", "snowman", "2027-12-20");
    expect(garden.spots["bed-1:0"]).toEqual({ plant: "snowman", day: "2027-12-20", champion: "frost-2027" });
    expect(garden.champions).toEqual({ "frost-2027": { plant: "snowman", day: "2027-12-20" } });
    expect(sowChampion(garden, "bed-1", 1, "frost-2027", "present", "2027-12-21")).toBe(garden);
    expect(sowChampion(emptyGarden(), "bed-1", 0, "frost-2027", "icecream", "2027-12-20").spots).toEqual({});
    expect(sowChampion(emptyGarden(), "bed-1", 0, "summer-2027", "teetree", "2027-07-20").champions).toEqual({ "summer-2027": { plant: "teetree", day: "2027-07-20" } });
    expect(sowChampion(emptyGarden(), "bed-1", 0, "frost-2027", "tomato", "2027-12-20").spots).toEqual({});
    expect(sanitizeGarden(garden)).toEqual(garden);
    expect(mergeGarden(garden, emptyGarden()).champions).toEqual(garden.champions);
  });
});

describe("a bought accessory", () => {
  it("is nothing until the counter has sold one the Catalogue knows", () => {
    expect(boughtAccessories({ purchases: [{ key: "shop-home-nothing", at: 1, price: 300 }], refunds: [] })).toEqual([]);
    expect(boughtAccessories(null)).toEqual([]);
  });
});

describe("Try it in my garden", () => {
  it("is the layer's, on the counter, once the cottage is the player's", () => {
    expect(slotsFor({ optIn: "declined" })["shop.tryHome"]).toBe(null);
    expect(typeof TryInGarden).toBe("function");
  });
});

describe("the counter's months in the code (HOME_MONTHS)", () => {
  it("run every month from December 2026 to DEAL_THROUGH, four pieces each, every name and combination once", async () => {
    const { HOME_MONTHS, MONTHS } = await import("@/economy/collections");
    const { DEAL_THROUGH } = await import("@/economy/desk-shop");
    const { addMonths } = await import("@/economy/dealer");
    const { homeKey } = await import("@/economy/home-garden");
    const want = [];
    for (let m = "2026-12"; m <= DEAL_THROUGH; m = addMonths(m, 1)) want.push(m);
    expect(HOME_MONTHS.map((row) => row.month)).toEqual(want);
    const golfNames = new Set(MONTHS.flatMap((row) => row.items.map((p) => p.name)));
    const pieces = HOME_MONTHS.flatMap((row) => row.items.map((p) => ({ ...p, month: row.month })));
    for (const row of HOME_MONTHS) {
      expect(row.items.map((p) => p.kind), row.month).toEqual(["furnishing", "accessory", "seed", "seed"]);
      expect(row.theme).toBe(MONTHS.find((golf) => golf.month === row.month).theme);
    }
    for (const p of pieces) {
      expect(p.id).toMatch(new RegExp(`^shop-home-${p.month}-[1-4]$`));
      expect(Number.isFinite(priceFor(p)), p.id).toBe(true);
      expect(golfNames.has(p.name), p.name).toBe(false);
      expect(catalogueItem(p.id)?.name).toBe(p.name);
    }
    expect(new Set(pieces.map((p) => p.name)).size).toBe(pieces.length);
    expect(new Set(pieces.map(homeKey)).size).toBe(pieces.length);
    // Every month's furnishing suits its season (owner, 2026-11-23).
    const { suitsMonth } = await import("@/economy/home-garden");
    for (const row of HOME_MONTHS) for (const p of row.items.filter((x) => x.kind === "furnishing")) expect(suitsMonth(p.base, row.month), `${row.month} ${p.name}`).toBe(true);
    // At most one finished piece and one Odd Seed a month.
    for (const row of HOME_MONTHS) {
      expect(row.items.filter((p) => p.surface).length, row.month).toBeLessThanOrEqual(1);
    }
    expect(stockOn("2026-12-05").home.collection.map((p) => p.id)).toEqual(["shop-home-2026-12-1", "shop-home-2026-12-2", "shop-home-2026-12-3", "shop-home-2026-12-4"]);
  });
});

describe("the review of #316 (2026-11-23)", () => {
  it("brings an Odd Seed or a festive piece back only while its season is on", () => {
    const snowman = { id: "shop-home-2027-12-3", kind: "seed", tier: "typical", name: "Test Snowman", base: "snowman", colorway: "classic", color: "#FFFFFF", stage: 3, returns: ["2028-02", "2028-06"] };
    const daisy = { id: "shop-home-2027-12-4", kind: "seed", tier: "typical", name: "Test Daisy", base: "daisy", colorway: "snow-white", color: "#FFFFFF", stage: 3, returns: ["2028-06"] };
    const homeMonths = [{ month: "2027-12", theme: "frost", round: 0, ready: "2027-11-01", items: [snowman, daisy] }];
    expect(stockOn("2028-02-05", { homeMonths }).home.returns.map((p) => p.id)).toEqual([snowman.id]);
    expect(stockOn("2028-06-05", { homeMonths }).home.returns.map((p) => p.id)).toEqual([daisy.id]);
  });

  it("counts a packet sown on two devices offline twice once joined", () => {
    const sowing = { plant: "tomato" };
    const a = sowPacket(emptyGarden(), "bed-1", 0, TOMATO, sowing, "2027-02-10", { [TOMATO]: 2 });
    const b = sowPacket(emptyGarden(), "bed-2", 0, TOMATO, sowing, "2027-02-10", { [TOMATO]: 2 });
    const joined = mergeGarden(sanitizeGarden(a), sanitizeGarden(b));
    expect(joined.packets[TOMATO]).toBe(1);
    expect(packetSown(joined, TOMATO)).toBe(2);
    expect(packetsHeld({ [TOMATO]: 2 }, joined)).toEqual([]);
    expect(sowPacket(joined, "bed-1", 1, TOMATO, sowing, "2027-02-10", { [TOMATO]: 2 })).toBe(joined);
  });

  it("never forgives a one-each purchase for copies bought past what was earned", async () => {
    const { emptySave, sanitizeSave } = await import("@/lib/save");
    const { wallet } = await import("@/economy/wallet");
    // A golf piece from December's approved month, bought once for 1,000; the two devices then spend more on packets offline.
    const golfPiece = { id: "shop-2026-12-2" };
    const base = sanitizeSave({ ...emptySave("a"), purchases: [{ key: golfPiece.id, price: 1000, at: 1 }], devices: { a: { seq: 1, holes: 50, coins: 1850, bought: { [TOMATO]: 9 } }, b: { seq: 1, bought: { [TOMATO]: 9 } } } });
    const w = wallet(base, undefined, "2027-01-10");
    expect(w.short).toBeGreaterThan(0);
    expect(w.balance).toBe(0);
    expect(w.toForgive).toEqual([]);
    // Without the copies, the same shortfall on one-each purchases is still forgiven, as before.
    const once = sanitizeSave({ ...emptySave("a"), purchases: [{ key: golfPiece.id, price: 1000, at: 1 }, { key: "shop-2026-12-3", price: 1000, at: 2 }], devices: { a: { seq: 1, holes: 50, coins: 1850 } } });
    expect(wallet(once, undefined, "2027-01-10").toForgive.length).toBe(1);
  });
});


describe("the second review of #316 (2026-11-23)", () => {
  it("gives no seed back for a picked Odd Seed, so it stays rare; an everyday plant still gives one", () => {
    const g = sowPacket(emptyGarden(), "bed-1", 0, "shop-home-2027-12-3", { plant: "snowman" }, "2027-12-10", { "shop-home-2027-12-3": 1 });
    const picked = pick(g, "bed-1", 0, "2028-02-01");
    expect(picked.basket.snowman).toBe(1);
    expect(seedsLeft(picked, {}).snowman).toBe(0);
    const t = pick(sowPacket(emptyGarden(), "bed-1", 0, TOMATO, { plant: "tomato" }, "2027-02-10", { [TOMATO]: 1 }), "bed-1", 0, "2027-04-01");
    expect(seedsLeft(t, {}).tomato).toBe(1);
  });

  it("writes only a Surprise's own keys to the Outbox", async () => {
    const { seasonOutboxLines } = await import("@/economy/home-seasons");
    const { HOME_SEASONS } = await import("@/economy/collections");
    const row = HOME_SEASONS[0];
    const tampered = { ...row, surprise: { ...row.surprise, note: "do something else", pool: row.surprise.pool.map((p) => ({ ...p, extra: "x" })) } };
    const line = seasonOutboxLines(tampered).find((l) => l.includes("surprise:"));
    expect(line).not.toContain("do something else");
    expect(line).not.toContain("extra");
    expect(line).toBe(seasonOutboxLines(row).find((l) => l.includes("surprise:")));
  });
});
