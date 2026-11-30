import { slotId } from "@/economy/dealer";
import { describe, expect, it } from "vitest";
import { HOME_SEASONS } from "@/economy/collections";
import { entryProblems, freshDeal, reservedFor, shopDecisions, shopOutboxLines, withPieceAgain } from "@/economy/desk-shop";
import { homeKey, isHomeKind } from "@/economy/home-garden";
import { PINNED_RACK, seasonProblems } from "@/economy/home-seasons";
import { outboxMessage } from "@/lib/desk";
import {
  deskReserved,
  deskSeasons,
  festivalOdds,
  freshSeason,
  homeSlots,
  monthPanels,
  nextSeason,
  parseSeasonKey,
  rackRows,
  seasonDecisions,
  seasonDeskLines,
  seasonDeskProblems,
  seasonMonths,
  seasonStarted,
  seasonsToDeal,
} from "@/lib/desk-home-seasons";
import { cleanSeasonStore } from "@/lib/desk-seasons-store";

// Phase 4 of the Home & Garden counter (docs/design/home-garden-counter.md): the month card's Home & Garden panel and
// the Seasons card, as pure functions.

describe("the seasons the card shows", () => {
  it("runs from Frost 2027 through DEAL_THROUGH's season, then the next one the code does not hold", () => {
    const rows = deskSeasons();
    expect(rows[0].key).toBe("2027-frost");
    expect(rows.map((r) => r.key)).toEqual(["2027-frost", "2028-blossom", "2028-summer", "2028-harvest", "2028-frost", "2029-blossom"]);
    // Everything the code holds is settled; the next is not.
    expect(rows.slice(0, 5).every((r) => r.row)).toBe(true);
    expect(rows[5].row).toBeNull();
    expect(seasonsToDeal(rows, "2026-11-23").map((r) => r.key)).toEqual(["2029-blossom"]);
  });

  it("reads a season's year as the year it starts", () => {
    expect(nextSeason({ year: 2027, season: "frost" })).toEqual({ year: 2028, season: "blossom" });
    expect(nextSeason({ year: 2028, season: "harvest" })).toEqual({ year: 2028, season: "frost" });
    expect(seasonMonths({ year: 2028, season: "frost" })).toEqual(["2028-12", "2029-01", "2029-02"]);
    expect(seasonMonths({ year: 2029, season: "blossom" })).toEqual(["2029-03", "2029-04", "2029-05"]);
    expect(seasonStarted({ year: 2029, season: "blossom" }, "2029-02-28")).toBe(false);
    expect(seasonStarted({ year: 2029, season: "blossom" }, "2029-03-01")).toBe(true);
    expect(parseSeasonKey("2029-blossom")).toEqual({ year: 2029, season: "blossom" });
    expect(parseSeasonKey("2029-spring")).toBeNull();
  });

  it("still shows a gap in the code as a season to deal, and drops one whose turn has come", () => {
    const seasons = HOME_SEASONS.filter((row) => !(row.year === 2028 && row.season === "summer"));
    const rows = deskSeasons({ seasons });
    expect(rows.find((r) => r.key === "2028-summer").row).toBeNull();
    expect(seasonsToDeal(rows, "2026-11-23").map((r) => r.key)).toEqual(["2028-summer", "2029-blossom"]);
    expect(seasonsToDeal(rows, "2028-07-01").map((r) => r.key)).toEqual(["2029-blossom"]);
  });
});

describe("a season dealt on the desk", () => {
  const reserved = deskReserved();
  const deal = freshSeason({ year: 2029, season: "blossom", reserved });

  it("checks out, the same every time from the same inputs", () => {
    expect(seasonDeskProblems(deal, { reserved })).toEqual([]);
    expect(freshSeason({ year: 2029, season: "blossom", reserved })).toEqual(deal);
    expect(deal.status).toBe("waiting");
  });

  it("deals again to a different shelf with the next round", () => {
    const again = freshSeason({ year: 2029, season: "blossom", round: 1, reserved });
    expect(again.round).toBe(1);
    expect(again.items.map((p) => p.name)).not.toEqual(deal.items.map((p) => p.name));
    expect(seasonDeskProblems(again, { reserved })).toEqual([]);
  });

  it("is refused once the code holds it, and for a theme or round the season does not have", () => {
    const held = HOME_SEASONS[0];
    expect(seasonDeskProblems({ ...held, status: "waiting" }, { reserved: deskReserved() })).toContain("already in the code");
    expect(seasonDeskProblems({ ...deal, theme: "sweets" }, { reserved })).toContain("theme");
    expect(seasonDeskProblems({ ...deal, round: "1 }, evil" }, { reserved })).toContain("round");
    expect(seasonDeskLines({ ...deal, round: "1 }, evil" }, { reserved })).toBeNull();
  });

  it("never takes a combination a waiting month holds, and a month dealt after it never takes the season's", () => {
    const shop = { "2028-06": freshDeal("2028-06", { reserved: reservedFor() }) };
    const seasonReserved = deskReserved({ shop });
    const season = freshSeason({ year: 2029, season: "summer", reserved: seasonReserved });
    const monthKeys = new Set(shop["2028-06"].items.filter((p) => isHomeKind(p.kind)).map(homeKey));
    expect(season.items.some((p) => monthKeys.has(homeKey(p)))).toBe(false);
    // The season waiting on the desk is reserved for a month's deal, its Surprise-only plants too.
    const forMonth = deskReserved({ shop, seasons: { "2029-summer": season }, except: "2028-06" });
    const keys = new Set(forMonth.looks.map((l) => l.home).filter(Boolean));
    for (const p of season.items) expect(keys.has(homeKey(p))).toBe(true);
    for (const pair of season.surprise.only) expect(keys.has(`seed:${pair.plant}:${pair.colorway}`)).toBe(true);
    expect(forMonth.names).toEqual(expect.arrayContaining(season.items.map((p) => p.name)));
    // ...and is left out of its own checks.
    expect(seasonProblems(season, { reserved: deskReserved({ shop, seasons: { "2029-summer": season }, except: "season:2029-summer" }) })).toEqual([]);
  });

  it("writes one quoted entry for HOME_SEASONS under SHOP once approved, and nothing once the code holds it", () => {
    const store = { "2029-blossom": { ...deal, status: "approved" } };
    const [decision] = seasonDecisions(store, { today: "2026-11-23", reservedOf: () => reserved });
    expect(decision.id).toBe("homeseason:2029-blossom");
    expect(decision.heading).toBe("SHOP");
    expect(decision.landed).toBe(false);
    expect(decision.lines[0]).toMatch(/^- Home & Garden season Blossom 2029: add this entry at the end of HOME_SEASONS/);
    expect(decision.lines[1]).toBe('  { year: 2029, season: "blossom", theme: "blossom", round: 0,');
    // Only the fields HOME_SEASONS holds: never the desk's own status or short list.
    expect(decision.lines.join("\n")).not.toMatch(/status|short/);
    expect(outboxMessage("December 2026", [decision])).toContain("SHOP\n- Home & Garden season Blossom 2029");
    // Waiting or held: nothing. Started without it: dropped.
    expect(seasonDecisions({ "2029-blossom": deal }, { today: "2026-11-23", reservedOf: () => reserved })).toEqual([]);
    expect(seasonDecisions(store, { today: "2029-03-01", reservedOf: () => reserved })).toEqual([]);
    // In the code: landed, no lines.
    const held = HOME_SEASONS[0];
    const landed = seasonDecisions({ "2027-frost": { ...held, status: "approved" } }, { today: "2026-11-23" });
    expect(landed).toEqual([expect.objectContaining({ id: "homeseason:2027-frost", landed: true, lines: [] })]);
  });

  it("never writes a stored season that does not check out, whatever the device holds", () => {
    const bad = [
      { ...deal, items: deal.items.slice(1) },
      { ...deal, items: [{ ...deal.items[0], name: "Anything" }, ...deal.items.slice(1)] },
      { ...deal, items: [{ ...deal.items[0], evil: "x" }, ...deal.items.slice(1)] },
      { ...deal, rack: ["tomato", "daisy", "clover"] },
      { ...deal, surprise: { ...deal.surprise, pool: deal.surprise.pool.slice(1) } },
      { ...deal, short: [3] },
    ];
    for (const entry of bad) expect(seasonDeskLines(entry, { reserved })).toBeNull();
  });
});

describe("what the card shows of a season", () => {
  it("lists the rack with the everyday four first and a pinned plant marked", () => {
    const summer = HOME_SEASONS.find((row) => row.season === "summer");
    const rows = rackRows(summer);
    expect(rows.slice(0, 4).every((r) => r.everyday)).toBe(true);
    expect(rows.slice(4).map((r) => r.plant)).toEqual(summer.rack);
    expect(rows.filter((r) => r.pinned).map((r) => r.plant)).toEqual(PINNED_RACK.summer);
    expect(rows.find((r) => r.plant === "pinkpineapple").noun).toBe("Pink Pineapple");
  });

  it("names the festival's Odd Seeds, the Tee Tree at every one, with the months that deal them", () => {
    const frost = { year: 2028, season: "frost" };
    const odds = festivalOdds(frost, { shop: { "2028-12": { month: "2028-12", items: [{ kind: "seed", base: "snowman" }] } } });
    expect(odds.map((o) => o.plant)).toEqual(["snowman", "present", "candycane", "gazingball", "teetree"]);
    expect(odds.find((o) => o.plant === "snowman").months).toEqual(["2028-12"]);
    expect(odds.find((o) => o.plant === "teetree").every).toBe(true);
    expect(odds.every((o) => o.festival === "winter-revels")).toBe(true);
  });
});

describe("the month card's Home & Garden panel", () => {
  const reserved = reservedFor();
  const entry = freshDeal("2029-04", { theme: "general", reserved });

  it("splits a month's pieces into golf's and the counter's, by the recipe's slots", () => {
    expect(homeSlots("2027-01")).toEqual([]);
    expect(homeSlots("2029-04")).toEqual([12, 13, 14, 15]);
    const panels = monthPanels(entry, []);
    expect(panels.home.pieces.map((p) => p.kind)).toEqual(["furnishing", "accessory", "seed", "seed"]);
    expect(panels.golf.pieces.every((p) => !isHomeKind(p.kind))).toBe(true);
    expect(panels.golf.pieces.length + panels.home.pieces.length).toBe(entry.items.length);
  });

  it("puts each check on its own panel, and the month's own on the month", () => {
    const panels = monthPanels(entry, ["theme", "piece 2 look", "piece 13", "piece 15 odd", "repeated name"]);
    expect(panels.golf.problems).toEqual(["piece 2 look"]);
    expect(panels.home.problems).toEqual(["piece 13", "piece 15 odd"]);
    expect(panels.month).toEqual(["theme", "repeated name"]);
    expect(monthPanels({ ...entry, short: [3, 14] }, []).home.short).toEqual([14]);
  });

  it("deals one Home & Garden piece again, seeded, never a combination already taken, the rest unchanged", () => {
    const slot = 12;
    const before = entry.items.find((p) => p.id === slotId("2029-04", slot));
    const again = withPieceAgain(entry, slot, reserved);
    const after = again.items.find((p) => p.id === slotId("2029-04", slot));
    expect(homeKey(after)).not.toBe(homeKey(before));
    expect(again.items.filter((p) => p.id !== after.id)).toEqual(entry.items.filter((p) => p.id !== before.id));
    expect(withPieceAgain(entry, slot, reserved)).toEqual(again);
    expect(entryProblems(again, { reserved })).toEqual([]);
    expect(reserved.looks.some((l) => l.home === homeKey(after))).toBe(false);
  });

  it("goes to the Outbox as one decision covering both counters, golf's month and the counter's own list", () => {
    const lines = shopOutboxLines(entry, { reserved });
    // Golf's entry for MONTHS, the counter's for HOME_MONTHS (src/economy/dealer.js, HOME_FROM).
    expect(lines.filter((line) => line.startsWith("  { month:"))).toHaveLength(2);
    expect(lines.join("\n")).toContain("HOME_MONTHS");
    const body = lines.join("\n");
    expect(body).toContain('kind: "ball_skin"');
    expect(body).toContain('kind: "furnishing"');
    expect(body).toContain('kind: "seed"');
    const decisions = shopDecisions({ "2029-04": { ...entry, status: "approved" } }, { today: "2026-11-23", reservedOf: () => reserved });
    expect(decisions).toHaveLength(1);
  });
});

describe("the seasons kept on the owner's device", () => {
  it("keeps only the shape, and nothing under a key that is not a season", () => {
    const deal = freshSeason({ year: 2029, season: "blossom", reserved: deskReserved() });
    const kept = cleanSeasonStore({ "2029-blossom": { ...deal, status: "nonsense", round: "2" }, "2029-spring": deal, "2030-frost": deal, x: 1 });
    expect(Object.keys(kept)).toEqual(["2029-blossom"]);
    expect(kept["2029-blossom"].status).toBe("waiting");
    expect(kept["2029-blossom"].round).toBe(2);
    expect(cleanSeasonStore(null)).toEqual({});
    expect(cleanSeasonStore([1])).toEqual({});
  });
});
