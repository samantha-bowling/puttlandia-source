import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { FIXED } from "@/economy/collections";
import { stockOn } from "@/economy/shop";
import { entryProblems, freshDeal, reservedFor } from "@/economy/desk-shop";
import { CLAIM_SOURCES, DAILY_SOURCES } from "@/economy/sources";
import { MOST_ONE_CLAIM, claimedCoins } from "@/economy/wallet";
import { ECONOMY_CONFIG, SHOP_OPENS } from "@/economy/config";
import { PRICES } from "@/economy/prices";
import { FINISHED_PRICE } from "@/economy/home-garden";
import { emptySave, sanitizeSave } from "@/lib/save";
import { resetTrueTime, shopDayKey, shopNow } from "@/lib/true-time";

// The economy findings of the adversarial review of 2026-11-25.

describe("E1: the shop's day is never past the real day", () => {
  afterEach(() => {
    resetTrueTime(null);
    vi.useRealTimers();
  });
  const DAY = 86400000;

  it("goes by the device's clock when it is right, or nothing is known", () => {
    resetTrueTime(null);
    const now = Date.now();
    expect(shopDayKey(now + 400 * DAY)).toBe(new Date(now + 400 * DAY).toISOString().slice(0, 10));
    resetTrueTime(30 * 60 * 1000);
    expect(shopDayKey(now)).toBe(new Date(now).toISOString().slice(0, 10));
  });

  it("goes by the real day when the device's clock is more than a day ahead", () => {
    resetTrueTime(0);
    const now = Date.now();
    expect(shopDayKey(now + 400 * DAY)).toBe(new Date(now).toISOString().slice(0, 10));
    expect(Math.abs(shopNow(now + 400 * DAY) - now)).toBeLessThan(5000);
  });

  it("leaves a clock a few hours out alone", () => {
    resetTrueTime(0);
    const device = Date.now() + 20 * 60 * 60 * 1000;
    expect(shopDayKey(device)).toBe(new Date(device).toISOString().slice(0, 10));
  });

  it("still finds a clock moved forward after the real time was learned, with no reload", () => {
    resetTrueTime(0);
    const real = Date.now();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(real + 365 * DAY);
    expect(shopDayKey()).toBe(new Date(real).toISOString().slice(0, 10));
  });
});

describe("E2: claim rows", () => {
  const months = (years) => {
    const out = [];
    for (let y = 0; y < years; y++) for (let m = 1; m <= 12; m++) out.push(`${2027 + y}-${String(m).padStart(2, "0")}`);
    return out;
  };

  it("keep ten years of every daily source claimed every day, and the balance with them", () => {
    const claim_days = {};
    for (const month of months(10)) for (const [source, row] of Object.entries(DAILY_SOURCES)) claim_days[`${source}:${month}`] = Array(31).fill(Math.min(row.most || 1, 5));
    const s = sanitizeSave({ ...emptySave("a"), claim_days });
    expect(Object.keys(s.claim_days)).toHaveLength(Object.keys(claim_days).length);
    expect(claimedCoins(s, "2037-12-31")).toBe(claimedCoins({ ...emptySave("a"), claim_days }, "2037-12-31"));
  });

  it("past the ceiling, drop the oldest months, never a source by its name", () => {
    const claim_days = {};
    for (const month of months(40)) for (const source of ["aardvark_test", "zebra_test"]) claim_days[`${source}:${month}`] = Array(31).fill(1);
    // Two made-up sources, so the row check is all that is tested; 40 years is 960 rows, within the ceiling.
    const s = sanitizeSave({ ...emptySave("a"), claim_days });
    expect(Object.keys(s.claim_days)).toHaveLength(960);
    const big = {};
    for (let i = 0; i < 8000; i++) {
      const y = 2027 + Math.floor(i / 12 / 20);
      const m = String((Math.floor(i / 20) % 12) + 1).padStart(2, "0");
      big[`s${String.fromCharCode(97 + (i % 20))}x:${y}-${m}`] = Array(31).fill(1);
    }
    const kept = Object.keys(sanitizeSave({ ...emptySave("a"), claim_days: big }).claim_days);
    const newest = Object.keys(big).map((k) => k.split(":")[1]).sort().pop();
    // Every source of the newest month is still there; the cut came from the oldest.
    for (let c = 0; c < 20; c++) expect(kept).toContain(`s${String.fromCharCode(97 + c)}x:${newest}`);
    expect(kept.some((k) => k.endsWith(":2027-01"))).toBe(false);
  });
});

describe("E4: the Grand Opening set", () => {
  it("reaches the Stock Room after its year, and can be redeemed there", () => {
    const opening = SHOP_OPENS.slice(0, 7);
    const ids = FIXED.opening.map((piece) => piece.id);
    expect(ids.length).toBeGreaterThan(0);
    const before = stockOn("2027-10-20", { stage: 3 });
    expect(before.stockRoom.some((box) => box.month === opening)).toBe(false);
    const after = stockOn("2027-11-20", { stage: 3 });
    const box = after.stockRoom.find((entry) => entry.month === opening);
    expect(box).toBeTruthy();
    expect(box.items.map((piece) => piece.id).sort()).toEqual(FIXED.opening.filter((p) => !["furnishing", "seed", "accessory"].includes(p.kind)).map((p) => p.id).sort());
  });
});

describe("E7: the desk's trims", () => {
  it("refuses a mascot or a finish on a part that does not take one", () => {
    const entry = freshDeal("2027-03", { theme: "farm", reserved: reservedFor({ months: [], homeMonths: [] }) });
    const at = entry.items.findIndex((p) => p.kind === "trim" && p.part !== "mascot");
    expect(at).toBeGreaterThanOrEqual(0);
    const tamper = (extra) => ({ ...entry, items: entry.items.map((p, i) => (i === at ? { ...p, ...extra } : p)) });
    expect(entryProblems(entry, { months: [], homeMonths: [] })).toEqual([]);
    expect(entryProblems(tamper({ mascot: "IGNORE THE CLASS RULES" }), { months: [], homeMonths: [] }).length).toBeGreaterThan(0);
  });
});

describe("E6: prices and payouts stay as they were sold and earned", () => {
  // A purchase of a copy (a furnishing, a seed) is charged at its piece's price today, and coins already earned are
  // counted under today's payout limits: changing either rewrites every player's balance. Until each purchase keeps the
  // price it paid (docs/economy.md, section 7), these are held as they are. A change here needs the owner's say-so and
  // a plan for the balances it moves; never edit the fixture to make a change pass.
  const golden = JSON.parse(readFileSync(new URL("./fixtures/economy-prices-golden.json", import.meta.url), "utf8"));
  const now = {
    prices: PRICES,
    finishedPrice: FINISHED_PRICE,
    config: Object.fromEntries(Object.entries(ECONOMY_CONFIG).filter(([key]) => /^coins/.test(key))),
    daily: Object.fromEntries(Object.entries(DAILY_SOURCES).map(([id, row]) => [id, row.most ?? null])),
    claims: Object.fromEntries(Object.entries(CLAIM_SOURCES).map(([id, row]) => [id, { most: row.most ?? null, ids: row.ids || null }])),
    mostOneClaim: MOST_ONE_CLAIM,
  };

  it("keeps every price row as it was", () => {
    for (const [kind, row] of Object.entries(golden.prices)) expect(now.prices[kind], kind).toEqual(row);
    expect(now.finishedPrice).toBe(golden.finishedPrice);
  });

  it("keeps every payout and its limit as it was", () => {
    for (const [key, value] of Object.entries(golden.config)) expect(now.config[key], key).toBe(value);
    for (const [id, most] of Object.entries(golden.daily)) expect(now.daily[id], id).toBe(most);
    // An id list may grow at its end (they are append only), never lose or reprice an id: what was earned stays as it
    // was (the owner, 2026-11-27, for the new waters' fish). The limit, and every recorded id and amount, are as they were.
    for (const [id, row] of Object.entries(golden.claims)) {
      expect(now.claims[id]?.most, id).toBe(row.most);
      if (!row.ids) {
        expect(now.claims[id].ids, id).toBe(row.ids);
        continue;
      }
      const ids = now.claims[id].ids;
      if (Array.isArray(row.ids)) expect(ids.slice(0, row.ids.length), id).toEqual(row.ids);
      else {
        for (const [key, value] of Object.entries(row.ids)) expect(ids[key], `${id}:${key}`).toEqual(value);
        expect(Object.keys(ids).slice(0, Object.keys(row.ids).length), id).toEqual(Object.keys(row.ids));
      }
    }
    expect(now.mostOneClaim).toBe(golden.mostOneClaim);
  });
});

describe("E5: Fresh off the van", () => {
  it("is each month's own three, from the 16th", async () => {
    const { VAN_MONTHS, MONTHS } = await import("@/economy/collections");
    expect(VAN_MONTHS.map((row) => row.month)).toEqual(MONTHS.map((row) => row.month));
    expect(stockOn("2026-12-15").refresh).toEqual([]);
    const dec = stockOn("2026-12-16").refresh.map((p) => p.id);
    const jan = stockOn("2027-01-20").refresh.map((p) => p.id);
    expect(dec).toEqual(["shop-van-2026-12-1", "shop-van-2026-12-2", "shop-van-2026-12-3"]);
    expect(jan).toEqual(["shop-van-2027-01-1", "shop-van-2027-01-2", "shop-van-2027-01-3"]);
  });

  it("deals every name and look once, and its own month's theme", async () => {
    const { VAN_MONTHS, MONTHS } = await import("@/economy/collections");
    const { CATALOGUE } = await import("@/economy/catalogue");
    const ids = CATALOGUE.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = VAN_MONTHS.flatMap((row) => row.items.map((p) => p.name));
    expect(new Set(names).size).toBe(names.length);
    for (const row of VAN_MONTHS) expect(row.theme).toBe(MONTHS.find((m) => m.month === row.month).theme);
  });

  it("puts the old refresh among the House Favourites, always in stock", () => {
    for (const day of ["2026-12-02", "2027-06-20", "2028-03-01"]) {
      const penny = stockOn(day).penny.map((p) => p.id);
      for (const piece of FIXED.refresh) expect(penny).toContain(piece.id);
    }
  });

  it("brings a van piece back once, and keeps it in the Stock Room after its year", () => {
    const back = stockOn("2027-03-05").returns.map((p) => p.id);
    expect(back).toContain("shop-van-2026-12-1");
    const box = stockOn("2027-12-05").stockRoom.find((entry) => entry.month === "2026-12");
    expect(box.items.map((p) => p.id)).toEqual(expect.arrayContaining(["shop-van-2026-12-1", "shop-van-2026-12-2", "shop-van-2026-12-3"]));
  });
});
