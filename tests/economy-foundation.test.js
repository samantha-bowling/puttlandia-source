// The economy's foundation (docs/economy-build.md, phase 2): the coin rule moved into src/economy/ without changing what
// anyone earns, and the Catalogue over every cosmetic.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOGUE, ECONOMY_CONFIG, FLAT_MODES, PRICES, catalogueItem, coinsForResult, floorOf, mostOneHolePays, shopIsOpen } from "@/economy";
import * as legacy from "@/lib/game-data/economy";
import { ALL_COSMETICS } from "@/lib/cosmetics";

const MODES = ["daily", "weekly", "remix", "duel", "custom", "world", "entry", "testpack", "quick", ""];
const MULTIPLIERS = [1, 1.25, 1.3, 1.4, 1.5, 2];

// What every hole paid before the move, written out by hand: 25 to finish, 35 more at par or better, 75 more for an ace.
const before = (strokes, par, m) => Math.round((25 + (strokes === 1 ? 75 : strokes <= par ? 35 : 0)) * m);

describe("the coin rule, moved", () => {
  // Built holes and the tester pack are the exception, from the first day (owner, 2026-11-10; docs/economy.md, decisions
  // 15 and 21): a flat 25 whatever the result, the par or the day's event.
  it("pays exactly what it did, for every result and event, in every mode but built holes and the tester pack", () => {
    for (const mode of MODES.filter((id) => !FLAT_MODES.includes(id))) {
      for (const m of MULTIPLIERS) {
        for (let par = 2; par <= 6; par++) {
          for (let strokes = 1; strokes <= 12; strokes++) {
            expect(coinsForResult(strokes, par, m, mode)).toBe(before(strokes, par, m));
          }
        }
      }
    }
  });

  it("pays built holes and the tester pack a flat 25, whatever the result, the par or the event", () => {
    expect([...FLAT_MODES]).toEqual(["custom", "testpack"]);
    for (const mode of FLAT_MODES) {
      for (const m of MULTIPLIERS) {
        for (let par = 2; par <= 7; par++) {
          for (let strokes = 1; strokes <= 12; strokes++) expect(coinsForResult(strokes, par, m, mode)).toBe(25);
        }
      }
    }
  });

  it("is the same rule under its old name", () => {
    expect(legacy.coinsForResult).toBe(coinsForResult);
    expect(legacy.ECONOMY_CONFIG).toBe(ECONOMY_CONFIG);
  });

  it("knows whether the shop is open on a day", () => {
    expect(shopIsOpen("2026-12-01", null)).toBe(false);
    expect(shopIsOpen("2026-12-01", "2026-12-01")).toBe(true);
    expect(shopIsOpen("2026-11-30", "2026-12-01")).toBe(false);
  });

  it("knows the most one hole can pay", () => {
    expect(mostOneHolePays(2)).toBe(200);
    expect(mostOneHolePays(0)).toBe(100);
  });
});

describe("the Catalogue", () => {
  it("has every cosmetic there is, by the same id", () => {
    expect(CATALOGUE.slice(0, ALL_COSMETICS.length).map((item) => item.id)).toEqual(ALL_COSMETICS.map((item) => item.id));
    for (const item of ALL_COSMETICS) expect(catalogueItem(item.id)?.name).toBe(item.name);
    expect(catalogueItem("no-such-thing")).toBeNull();
  });

  it("never loses an id once it has one", () => {
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/catalogue-ids.json", import.meta.url), "utf8"));
    const now = CATALOGUE.map((item) => item.id);
    expect(now.slice(0, fixture.length)).toEqual(fixture);
  });

  it("marks championship balls as won, never sold", () => {
    for (const item of CATALOGUE.filter((row) => row.champion)) expect(item.source).toBe("championship");
  });
});

describe("prices", () => {
  it("have a floor for every kind, and no price below it", () => {
    for (const [kind, row] of Object.entries(PRICES)) {
      expect(floorOf(kind)).toBeGreaterThan(0);
      for (const [tier, price] of Object.entries(row)) if (tier !== "floor") expect(price).toBeGreaterThanOrEqual(row.floor);
    }
  });
});
