import { describe, expect, it } from "vitest";
import { nextPartOn, partArrivals, partsArrivedBetween, provinceArrived } from "@/rpg/compendium/arrivals";
import { delegatesOn } from "@/rpg/ui/Flavour";
import { postcardsOn } from "@/rpg/delegate-postcards";
import { FOUNDING_PACKS } from "@/rpg/provinces/index";
import { frontierChapters, frontierDecisions, frontierProvinces, galleyTray } from "@/lib/desk-chapter";
import { arrivalLines, builtInArrivals } from "@/lib/world";

// The province calendar on the layer's side (docs/monthly-provinces.md "The calendar"; the M7 handoff, 2026-11-20):
// a monthly built-in's part, delegate and postcard come with its month, exactly as an approved province's do; the
// three open at launch have no arrival day; the desk presses the built-ins' parts in the order they arrive.

const LAUNCH = ["cinder-parish", "tumbleweed-territory", "upper-air"];
const MONTHLY = builtInArrivals().map((b) => b.id);
const terrain = [{ assetId: "kettle", releases: "2027-05" }];
const fake = (province) => ({ province });
const packs = [...LAUNCH, ...MONTHLY, "x-kettle"].map(fake);
const opts = { packs, terrain };
const read = () => ({ delegate: { name: "x" } });

describe("when a built-in's part arrives", () => {
  it("is its month, for the eight monthly ones, in main's order; never for the three open at launch", () => {
    const arrivals = partArrivals(opts);
    expect(arrivals.map((a) => a.province)).toEqual(arrivalLines(terrain).map((l) => l.id));
    expect(arrivals.find((a) => a.province === "tall-timbers").on).toBe("2026-12-01");
    expect(arrivals.find((a) => a.province === "x-kettle").on).toBe("2027-05-01");
    expect(arrivals.find((a) => a.province === "midnight-shire").on).toBe("2027-10-01");
    for (const id of LAUNCH) expect(arrivals.some((a) => a.province === id), id).toBe(false);
  });

  it("names the next arrival, built-in or approved, and only one with a pack", () => {
    expect(nextPartOn("2026-11-21", opts)).toBe("2026-12-01");
    expect(nextPartOn("2027-04-15", opts)).toBe("2027-05-01");
    expect(nextPartOn("2026-11-21", { packs: [fake("midnight-shire")], terrain: [] })).toBe("2027-10-01");
    expect(nextPartOn("2026-11-21", { packs: [], terrain: [] })).toBeNull();
    expect(partsArrivedBetween("2026-11-30", "2026-12-01", opts)).toEqual(["tall-timbers"]);
  });

  it("has a monthly built-in arrive on the 1st of its month; one open at launch always has", () => {
    expect(provinceArrived("midnight-shire", "2026-11-21", opts)).toBe(false);
    expect(provinceArrived("midnight-shire", "2027-09-30", opts)).toBe(false);
    expect(provinceArrived("midnight-shire", "2027-10-01", opts)).toBe(true);
    expect(provinceArrived("tall-timbers", "2026-12-01", opts)).toBe(true);
    for (const id of LAUNCH) expect(provinceArrived(id, "2026-11-21", opts), id).toBe(true);
  });
});

describe("the delegates at the Legation", () => {
  it("are the founding four and the launch three from the layer; every monthly arrival is main's, never the layer's", () => {
    for (const day of ["2026-11-21", "2026-12-15", "2027-11-01"]) {
      const listed = delegatesOn(day, { ...opts, read });
      expect(listed, day).toEqual([...Object.keys(FOUNDING_PACKS), ...LAUNCH]);
      expect(new Set(listed).size, day).toBe(listed.length);
    }
  });
});

describe("the delegate's postcard", () => {
  const chapters = frontierChapters([], { packs: [] });
  const dealt = chapters.map((c) => c.pack);

  it("comes from a monthly built-in the month before it arrives, from the 24th", () => {
    expect(postcardsOn("2026-11-23", { packs: dealt, terrain: [] })).toEqual([]);
    const cards = postcardsOn("2026-11-24", { packs: dealt, terrain: [] });
    expect(cards.map((c) => c.province)).toEqual(["tall-timbers"]);
    expect(postcardsOn("2027-09-24", { packs: dealt, terrain: [] }).map((c) => c.province)).toEqual(["midnight-shire"]);
    // December's postcard is January's arrival, across the year.
    expect(postcardsOn("2026-12-24", { packs: dealt, terrain: [] }).map((c) => c.province)).toEqual(["chrome-commons"]);
    expect(postcardsOn("2026-12-31", { packs: dealt, terrain: [] }).map((c) => c.province)).toEqual(["chrome-commons"]);
    // The launch three never send one.
    for (const day of ["2026-11-24", "2026-12-24", "2027-01-24", "2027-02-24", "2027-03-24", "2027-05-24", "2027-06-24", "2027-07-24", "2027-08-24", "2027-09-24", "2027-10-24"]) {
      for (const card of postcardsOn(day, { packs: dealt, terrain: [] })) expect(LAUNCH, day).not.toContain(card.province);
    }
  });
});

describe("the desk's built-in parts", () => {
  it("are dealt, numbered and pressed in the order the provinces arrive", () => {
    const order = frontierProvinces().map((f) => f.id);
    expect(order.slice(0, 3)).toEqual(LAUNCH);
    expect(order.slice(3)).toEqual(arrivalLines([]).map((l) => l.id));
    expect(order.slice(3, 4)).toEqual(["tall-timbers"]);
    expect(order[order.length - 1]).toBe("midnight-shire");
    expect(frontierProvinces().map((f) => f.releases)).toEqual(["", "", "", ...arrivalLines([]).map((l) => l.month)]);
    const chapters = frontierChapters([], { packs: [] });
    expect(chapters.map((c) => c.n)).toEqual(order.map((_, i) => i + 1));
    expect(chapters.find((c) => c.province.id === "tall-timbers")).toMatchObject({ n: 4, releases: "2026-12" });
  });

  it("goes to press in that order: a pack waits for every one ahead of it", () => {
    const marks = frontierProvinces()
      .filter((f) => f.id !== "cinder-parish")
      .map((f) => ({ kind: "chapter", key: f.id, status: "done", data: { rounds: {}, hero: { custom: "", lines: {} } } }));
    expect(frontierDecisions(marks, { packs: [] })).toEqual([]);
    const all = [{ kind: "chapter", key: "cinder-parish", status: "done", data: { rounds: {}, hero: { custom: "", lines: {} } } }, ...marks];
    const sent = frontierDecisions(all, { packs: [] }).map((d) => d.id.replace("chapter:", ""));
    expect(sent.length).toBeGreaterThan(0);
    expect(sent).toEqual(frontierProvinces().map((f) => f.id).slice(0, sent.length));
  });
});

describe("the desk's galley tray", () => {
  it("dates the monthly built-ins, warns six weeks out, and still counts all eleven built-ins", () => {
    const entries = frontierProvinces().map((f) => ({ id: f.id, province: f.id, name: f.name, month: f.releases, builtIn: true }));
    const tray = galleyTray(entries, [], new Date("2026-11-21T12:00:00Z"));
    expect(tray.warn).toBe("2026-12");
    expect(tray.drafts[0]).toBe("2026-12");
    expect(tray.frontier).toEqual({ done: 0, all: 11 });
    expect(tray.rows.slice(0, 3).map((r) => r.id)).toEqual(LAUNCH);
  });
});
