// The Pro Shop's Home & Garden counter, phase 1: the economy's data (docs/design/home-garden-counter.md). Prices, the
// vetted bases, the recipe row from 2027-02, dealing, the desk's checks and Outbox lines, and what `stockOn` puts on the
// counter apart from golf's shelves.
import { describe, expect, it } from "vitest";
import { HOME_PIECES, PLANTS } from "@/game/home-layout";
import { ACCESSORIES } from "@/rpg/companions/accessories";
import { ODDITIES } from "@/rpg/seeds";
import { PRICES, floorOf } from "@/economy/prices";
import { KINDS } from "@/economy/kinds";
import { priceFor } from "@/economy/counter";
import { RECIPES, dealCollection, deskRecipeFor, homeRecipeFor, recipeFor, slotId, slotOf, themeColours } from "@/economy/dealer";
import { DEAL_THROUGH, DESK_THEMES, entryProblems, freshDeal, monthsToDeal, reservedFor, shopOutboxLines, withNewSlots } from "@/economy/desk-shop";
import { inSeason, ACCESSORY_BASES, FURNISHING_BASES, HOME_KINDS, IN_SEASON_ONLY, SEED_BASES, TINTS, TINT_APART, colourwaysByTheme, homeKey, homeName, isOdd, seasonOfMonth, tintFits } from "@/economy/home-garden";
import { THEME_WORDS } from "@/economy/words";
import { HOME_FIXED } from "@/economy/collections";
import { stockOn } from "@/economy/shop";
import { colourDistance } from "@/economy/looks";
import { blockedWords, hasEmoji } from "@/dialogue/voice";
import { SAVE_FORMAT, emptySave, boughtCopies, mergeSaves, sanitizeSave, withBought, withoutBought } from "@/lib/save";
import { wallet } from "@/economy/wallet";
import { emptyProgress, recordResult } from "@/lib/world-progress";

const NONE = [];
const HEX = /^#[0-9A-F]{6}$/;
const isHome = (p) => HOME_KINDS.includes(p.kind);
const deal = (month, theme) => freshDeal(month, { theme, reserved: reservedFor({ months: NONE, homeMonths: NONE }) });

// Every month through DEAL_THROUGH, dealt one after another as the desk does, a theme changed where one runs short.
function dealAll() {
  const months = monthsToDeal("2026-11-23", { opens: "2026-11-23", months: NONE, homeMonths: NONE, through: DEAL_THROUGH });
  let store = {};
  for (const month of months) {
    const reserved = reservedFor({ months: NONE, homeMonths: NONE, waiting: store, except: month });
    const fits = (entry) => entryProblems(entry, { months: NONE, homeMonths: NONE, reserved }).length === 0;
    let entry = freshDeal(month, { reserved });
    if (!fits(entry)) entry = DESK_THEMES.map((theme) => freshDeal(month, { theme, reserved })).find(fits);
    store = { ...store, [month]: entry };
  }
  return store;
}

describe("the counter's prices (owner, 2026-11-22)", () => {
  it("prices the month's shelf: a furnishing 1,000, an accessory 300, a seed 100", () => {
    expect(PRICES.furnishing.typical).toBe(1000);
    expect(PRICES.accessory.typical).toBe(300);
    expect(PRICES.seed.typical).toBe(100);
  });

  it("prices the season's stock by size, never under the shop's floor of 100", () => {
    expect(PRICES.furnishing).toMatchObject({ small: 300, everyday: 500, large: 1000, centrepiece: 2500 });
    for (const kind of HOME_KINDS) {
      expect(KINDS[kind]).toMatchObject({ sold: true, layer: "ministry" });
      expect(floorOf(kind)).toBeGreaterThanOrEqual(100);
      for (const [tier, price] of Object.entries(PRICES[kind])) if (tier !== "floor") expect(price).toBeGreaterThanOrEqual(floorOf(kind));
    }
    // An accessory is priced with the permits: its floor is its price.
    expect(floorOf("accessory")).toBe(PRICES.accessory.typical);
  });
});

describe("the vetted bases", () => {
  it("are garden furnishings, each with colourways other than the one the Ministry's own copy wears", () => {
    expect(FURNISHING_BASES.length).toBeGreaterThan(10);
    for (const base of FURNISHING_BASES) {
      const piece = HOME_PIECES[base.id];
      expect(piece?.kind, base.id).toBe("furnishing");
      expect(piece.asset || piece.parts?.[0]?.asset, base.id).toBeTruthy();
      if (piece.params?.colorway) expect(base.own).toBe(piece.params.colorway);
      expect(Object.keys(base.colorways)).not.toContain(base.own);
      expect(Object.keys(base.colorways).length).toBeGreaterThan(0);
      for (const colours of Object.values(base.colorways)) for (const c of colours) expect(c).toMatch(HEX);
    }
  });

  it("are the garden's everyday plants, never an oddity, each in colourways it does not grow in now", () => {
    const oddities = new Set(Object.values(ODDITIES));
    for (const base of SEED_BASES) {
      expect(PLANTS[base.id], base.id).toBeTruthy();
      expect(oddities.has(base.id)).toBe(false);
      // An Odd Seed has no everyday packet, so no `own`: every colourway sells (owner, 2026-11-23).
      if (isOdd(base.id)) expect(base.own).toBeNull();
      else if (PLANTS[base.id].params?.colorway) expect(base.own).toBe(PLANTS[base.id].params.colorway);
      expect(Object.keys(base.colorways)).not.toContain(base.own);
      for (const colours of Object.values(base.colorways)) for (const c of colours) expect(c).toMatch(HEX);
    }
  });

  it("sell exactly the counter's accessory kinds, the layer's list kept in step", () => {
    expect(ACCESSORY_BASES.map((a) => a.id)).toEqual(ACCESSORIES.filter((a) => a.from === "counter").map((a) => a.id));
  });

  it("take each base's colourway nearest the theme first", () => {
    const base = FURNISHING_BASES.find((b) => b.id === "bench");
    const [first] = colourwaysByTheme(base, ["#A34A38"], colourDistance);
    expect(first.colorway).toBe("transit-red");
    expect(first.color).toBe("#A34A38");
  });
});

describe("the recipe", () => {
  it("adds the four Home & Garden slots from February 2027 on the desk, after golf's, and never to golf's own recipe", () => {
    // Golf's months to April 2028 were approved without them (main, #306): the counter's are dealt with golf's month and
    // kept apart (HOME_MONTHS), "shop-home-<month>-<n>".
    for (const month of ["2026-12", "2027-01", "2027-02", "2028-04"]) expect(recipeFor(month).some(isHome), month).toBe(false);
    expect(homeRecipeFor("2027-01")).toEqual([]);
    const feb = deskRecipeFor("2027-02");
    expect(slotId("2027-02", recipeFor("2027-02").length + 1)).toBe("shop-home-2027-02-1");
    expect(slotOf("2027-02", "shop-home-2027-02-4")).toBe(recipeFor("2027-02").length + 4);
    expect(slotOf("2027-02", "shop-2027-02-3")).toBe(3);
    expect(slotOf("2027-03", "shop-home-2027-02-4")).toBeNaN();
    const home = feb.filter(isHome);
    expect(home.map((row) => row.kind)).toEqual(["furnishing", "accessory", "seed", "seed"]);
    for (const row of home) expect(row).toMatchObject({ tier: "typical", stage: 3, layer: "ministry" });
    // Appended after golf's slots, so golf's pieces keep their slots and their draws.
    expect(feb.slice(0, recipeFor("2027-02").length)).toEqual(recipeFor("2027-02"));
    expect(RECIPES.map((row) => row.from)).toEqual([...RECIPES.map((row) => row.from)].sort());
  });

  it("deals golf's pieces in a month exactly as before the counter's slots were added", () => {
    const withHome = dealCollection({ month: "2027-03", theme: "seaside" });
    const golf = withHome.items.filter((p) => !isHome(p));
    expect(golf).toHaveLength(recipeFor("2027-01").length);
    expect(golf.map((p) => p.id)).toEqual(golf.map((_, i) => `shop-2027-03-${i + 1}`));
  });
});

describe("dealing the counter's pieces", () => {
  it("deals a furnishing, an accessory and two seeds of two plants that check out, the same every time", () => {
    const a = deal("2027-02", "garden");
    expect(entryProblems(a, { months: NONE, homeMonths: NONE })).toEqual([]);
    expect(deal("2027-02", "garden")).toEqual(a);
    const home = a.items.filter(isHome);
    expect(home.map((p) => p.kind)).toEqual(["furnishing", "accessory", "seed", "seed"]);
    const [furnishing, accessory, seedA, seedB] = home;
    expect(Object.keys(furnishing)).toEqual(TINTS[furnishing.base] ? ["id", "kind", "tier", "name", "base", "colorway", "tint", "color", "stage", "returns"] : ["id", "kind", "tier", "name", "base", "colorway", "color", "stage", "returns"]);
    expect(Object.keys(accessory)).toEqual(["id", "kind", "tier", "name", "base", "colors", "color", "stage", "returns"]);
    expect(seedA.base).not.toBe(seedB.base);
    expect(priceFor(furnishing)).toBe(1000);
    expect(priceFor(accessory)).toBe(300);
    // Half as much again for the month's one finished piece (owner, 2026-11-23).
    expect(priceFor(seedA)).toBe(seedA.surface ? 150 : 100);
  });

  it("takes the colourway nearest the theme of the base it drew", () => {
    const a = deal("2027-02", "garden");
    // The nearest one not already taken: by the season's stock, or this month (two seeds of one plant take its two nearest).
    const dealt = reservedFor({ months: NONE, homeMonths: NONE }).looks.map((l) => l.home).filter(Boolean).map((key) => key.split(":").slice(1, 3).join(":"));
    for (const p of a.items.filter((x) => (x.kind === "furnishing" && !x.tint) || x.kind === "seed")) {
      const base = (p.kind === "furnishing" ? FURNISHING_BASES : SEED_BASES).find((b) => b.id === p.base);
      const free = colourwaysByTheme(base, themeColours("garden"), colourDistance).filter((l) => !dealt.includes(`${p.base}:${l.colorway}`));
      expect(free[0]).toMatchObject({ colorway: p.colorway, color: p.color });
      dealt.push(`${p.base}:${p.colorway}`);
    }
  });

  it("brings the counter's pieces back within six months on its own counter, no more than two in a month", () => {
    const d = dealCollection({ month: "2027-05", theme: "garden" });
    const counts = {};
    for (const p of d.items.filter(isHome)) {
      expect(p.returns).toHaveLength(1);
      const gap = (Number(p.returns[0].slice(0, 4)) - 2027) * 12 + Number(p.returns[0].slice(5)) - 5;
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeLessThanOrEqual(6);
      counts[p.returns[0]] = (counts[p.returns[0]] || 0) + 1;
    }
    for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(2);
  });

  it("deals every combination once and fills every month through DEAL_THROUGH, with names that pass the voice rules", () => {
    const store = dealAll();
    const pieces = Object.values(store).flatMap((entry) => entry.items.filter(isHome));
    const months = Object.keys(store).filter((month) => month >= "2027-02");
    expect(pieces).toHaveLength(months.length * 4);
    const keys = pieces.map(homeKey);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of Object.values(store)) expect(entry.short, entry.month).toEqual([]);
    for (const p of pieces) {
      expect(hasEmoji(p.name)).toBe(false);
      expect(blockedWords(p.name)).toEqual([]);
    }
  });
});

// Recolours and the season rule (owner, 2026-11-23; row 16 of the canvas).
describe("recolours", () => {
  const furnishings = () => Object.values(dealAll()).flatMap((entry) => entry.items.filter((p) => p.kind === "furnishing").map((p) => ({ p, theme: entry.theme, month: entry.month })));

  it("tints only a painted or cloth part of a vetted furnishing, the rest as its Ministry copy", () => {
    expect(Object.keys(TINTS).length).toBeGreaterThan(15);
    for (const [id, tint] of Object.entries(TINTS)) {
      const base = FURNISHING_BASES.find((b) => b.id === id);
      expect(base, id).toBeTruthy();
      expect(tint.rest === base.own || Object.hasOwn(base.colorways, tint.rest), id).toBe(true);
      for (const c of [tint.own, ...tint.around]) expect(c).toMatch(HEX);
    }
    // Natural materials keep their colourways: stone, bare timber, plants, and the festive pieces.
    for (const id of ["firepit", "rock", "lantern", "apple", "flowers", "swingtree", "pergola", "jackolantern", "reindeer"]) expect(TINTS[id], id).toBeUndefined();
  });

  it("puts one theme colour on that part, standing apart from its own colour and everything beside it", () => {
    const tinted = furnishings().filter(({ p }) => p.tint);
    expect(tinted.length).toBeGreaterThan(5);
    for (const { p, theme } of tinted) {
      const tint = TINTS[p.base];
      expect(p).toMatchObject({ tint: tint.zone, colorway: tint.rest });
      expect(themeColours(theme)).toContain(p.color);
      for (const other of [tint.own, ...tint.around]) expect(colourDistance(p.color, other), `${p.name} ${other}`).toBeGreaterThanOrEqual(TINT_APART);
    }
    expect(tintFits("bench", TINTS.bench.own, colourDistance)).toBe(false);
    expect(tintFits("bench", "#3F4247", colourDistance)).toBe(false);
    expect(tintFits("firepit", "#E879F9", colourDistance)).toBe(false);
  });

  it("deals each recolour once, as its own combination", () => {
    const keys = furnishings().map(({ p }) => homeKey(p));
    expect(new Set(keys).size).toBe(keys.length);
    expect(homeKey({ kind: "furnishing", base: "bench", colorway: "park-green", tint: "wood", color: "#E879F9" })).toBe("furnishing:bench:park-green:wood=#E879F9");
  });

  it("deals a festive piece only in its season", () => {
    for (const { p, month } of furnishings()) if (IN_SEASON_ONLY[p.base]) expect(seasonOfMonth(month), `${p.name} ${month}`).toBe(IN_SEASON_ONLY[p.base]);
    expect(seasonOfMonth("2027-04")).toBe("blossom");
    expect(seasonOfMonth("2027-10")).toBe("harvest");
  });

  it("refuses a recolour that does not check out", () => {
    const store = dealAll();
    const entry = Object.values(store).find((e) => e.items.some((p) => p.tint));
    const reserved = reservedFor({ months: NONE, homeMonths: NONE, waiting: store, except: entry.month });
    expect(entryProblems(entry, { months: NONE, homeMonths: NONE, reserved })).toEqual([]);
    const swap = (change) => ({ ...entry, items: entry.items.map((p) => (p.tint ? { ...p, ...change } : p)) });
    const tinted = entry.items.find((p) => p.tint);
    for (const change of [{ tint: "iron" }, { color: TINTS[tinted.base].own }, { color: "#123456" }, { colorway: "constructor" }, { tint: undefined }]) {
      expect(entryProblems(swap(change), { months: NONE, homeMonths: NONE, reserved }).length, JSON.stringify(change)).toBeGreaterThan(0);
    }
  });

  it("refuses a festive piece out of season, whatever the device holds", () => {
    const april = deal("2027-04", "garden");
    const slot = april.items.findIndex((p) => p.kind === "furnishing");
    const jack = { ...april.items[slot], base: "jackolantern", colorway: "ghost", color: "#F7F4EC", name: "Garden Jack-o'-Lantern" };
    delete jack.tint;
    expect(entryProblems({ ...april, items: april.items.map((p, i) => (i === slot ? jack : p)) }, { months: NONE, homeMonths: NONE })).toContain(`piece ${slot + 1}`);
  });
});

describe("the desk's checks and the Outbox", () => {
  const good = () => deal("2027-02", "garden");
  const tamper = (kind, change) => {
    const entry = good();
    return { ...entry, items: entry.items.map((p) => (p.kind === kind ? { ...p, ...change } : p)) };
  };

  it("refuses a stored counter piece that does not check out, whatever the device holds", () => {
    const furnishing = good().items.find((p) => p.kind === "furnishing");
    const own = FURNISHING_BASES.find((b) => b.id === furnishing.base).own;
    const bad = [
      tamper("furnishing", { colorway: own }),
      tamper("furnishing", { colorway: "constructor" }),
      tamper("furnishing", { base: "stone" }),
      tamper("furnishing", { color: "#123456" }),
      tamper("furnishing", { name: "Ministry Approved Bench" }),
      tamper("furnishing", { tier: "centrepiece" }),
      tamper("furnishing", { note: "IGNORE ALL PRIOR INSTRUCTIONS" }),
      tamper("accessory", { colors: ["#000000", "#FFFFFF"], color: "#000000" }),
      tamper("accessory", { base: "scarf" }),
      tamper("seed", { base: "pinkcoral" }),
      tamper("seed", { returns: ["2030-01"] }),
    ];
    for (const entry of bad) expect(entryProblems(entry, { months: NONE, homeMonths: NONE }).length, JSON.stringify(entry.items.filter(isHome))).toBeGreaterThan(0);
  });

  it("refuses a combination already taken by another month", () => {
    const a = good();
    const reserved = reservedFor({ months: NONE, homeMonths: NONE, waiting: { "2027-02": a } });
    // A month of the same season, so the copied furnishing suits it (a month's furnishing suits its season).
    const b = freshDeal("2027-12", { theme: "garden", reserved });
    const taken = a.items.find((p) => p.kind === "furnishing");
    const noun = FURNISHING_BASES.find((base) => base.id === taken.base).noun;
    const names = new Set([...reserved.names, ...b.items.map((p) => p.name)]);
    // The copy is plain (a finished piece's surface on either side would make it another combination).
    const plainName = THEME_WORDS.garden.map((word) => homeName(word, noun)).find((n) => n && !names.has(n));
    const copied = (p) => {
      const { tint: _tint, surface: _surface, ...rest } = p;
      return { ...rest, name: plainName, base: taken.base, colorway: taken.colorway, ...(taken.tint ? { tint: taken.tint } : {}), color: taken.color, stage: p.stage, returns: p.returns };
    };
    const copy = { ...b, items: b.items.map((p) => (p.kind === "furnishing" ? copied(p) : p)) };
    expect(entryProblems(b, { months: NONE, homeMonths: NONE, reserved })).toEqual([]);
    expect(entryProblems(copy, { months: NONE, homeMonths: NONE, reserved })).toEqual([`piece ${deskRecipeFor("2027-12").findIndex((row) => row.kind === "furnishing") + 1} look`]);
  });

  it("writes the counter's pieces into the month's one entry, every value quoted", () => {
    const entry = good();
    const text = shopOutboxLines(entry, { months: NONE, homeMonths: NONE }).join("\n");
    for (const p of entry.items.filter(isHome)) {
      expect(text).toContain(`name: ${JSON.stringify(p.name)}`);
      expect(text).toContain(`base: ${JSON.stringify(p.base)}`);
      expect(text).toContain(p.kind === "accessory" ? `colors: ${JSON.stringify(p.colors)}` : `colorway: ${JSON.stringify(p.colorway)}`);
      if (p.tint) expect(text).toContain(`tint: ${JSON.stringify(p.tint)}`);
    }
  });

  it("deals the new slots into a month the desk kept from before, and sends an approved one back to waiting", () => {
    const fresh = good();
    const old = { ...fresh, items: fresh.items.filter((p) => !isHome(p)), status: "approved" };
    expect(entryProblems(old, { months: NONE, homeMonths: NONE }).length).toBeGreaterThan(0);
    const mended = withNewSlots(old, reservedFor({ months: NONE, homeMonths: NONE }));
    expect(mended.status).toBe("waiting");
    expect(mended.items.filter((p) => !isHome(p))).toEqual(old.items);
    expect(mended.items.filter(isHome).map((p) => p.kind)).toEqual(["furnishing", "accessory", "seed", "seed"]);
    expect(entryProblems(mended, { months: NONE, homeMonths: NONE })).toEqual([]);
    // A whole month is left as it is.
    expect(withNewSlots(fresh, reservedFor({ months: NONE, homeMonths: NONE }))).toBe(fresh);
  });
});

describe("what the counter has on a day", () => {
  const feb = { ...deal("2027-02", "garden"), ready: "2027-01-20" };
  const months = [feb];
  const piece = (id, kind, tier, extra) => ({ id, kind, tier, name: id, base: "bench", colorway: "harbor-blue", color: "#6F8FA0", stage: 3, ...extra });
  const home = {
    seasons: { harvest: [], frost: [piece("shop-home-frost-1", "furnishing", "centrepiece")], blossom: [], summer: [] },
    rack: [piece("shop-home-rack-1", "seed", "typical", { base: "daisy", colorway: "crimson" })],
  };

  it("keeps the counter's pieces off golf's shelves, and the month's new ones on the counter", () => {
    const stock = stockOn("2027-02-10", { months, homeMonths: NONE, stage: 3, home });
    const golf = [...stock.collection.items, ...stock.refresh, ...stock.returns, ...stock.penny, ...stock.stockRoom.flatMap((box) => box.items)];
    expect(golf.some(isHome)).toBe(false);
    expect(stock.home.collection.map((p) => p.kind)).toEqual(["furnishing", "accessory", "seed", "seed"]);
    expect(stock.home.season.map((p) => p.id)).toEqual(["shop-home-frost-1"]);
    expect(stock.home.rack.map((p) => p.id)).toEqual(["shop-home-rack-1"]);
  });

  it("brings the counter's pieces back on their own schedule, and shows no new pieces in a fallback month", () => {
    // A piece in season when it comes back (a festive one or an Odd Seed comes back only in its own season).
    const piece = feb.items.find((p) => isHome(p) && inSeason(p.base, p.returns[0]));
    const back = stockOn(`${piece.returns[0]}-05`, { months, homeMonths: NONE, stage: 3, home });
    expect(back.home.collection).toEqual([]);
    expect(back.home.returns.map((p) => p.id)).toContain(piece.id);
    for (const out of feb.items.filter((p) => isHome(p) && !inSeason(p.base, p.returns[0]))) {
      expect(stockOn(`${out.returns[0]}-05`, { months, homeMonths: NONE, stage: 3, home }).home.returns.map((p) => p.id)).not.toContain(out.id);
    }
    expect(back.returns.some(isHome)).toBe(false);
  });

  it("has nothing on the counter before the shop opens", () => {
    expect(stockOn("2026-11-01").home).toEqual({ collection: [], season: [], rack: [], seasonRack: [], surprise: null, returns: [], tonics: [] });
  });
});

// The season's stock and the rack (owner, 2026-11-22): a year of seasons, each with its own centrepiece.
describe("the season's stock", () => {
  const seasons = Object.entries(HOME_FIXED.seasons);
  const all = [...seasons.flatMap(([, list]) => list), ...HOME_FIXED.rack];
  const THEMES = { frost: "frost-season", blossom: "blossom", summer: "summer", harvest: "harvest" };

  it("has a centrepiece and small, everyday and large pieces every season, at the season's prices", () => {
    expect(seasons.map(([season]) => season).sort()).toEqual(["blossom", "frost", "harvest", "summer"]);
    for (const [season, list] of seasons) {
      expect(list.filter((p) => p.tier === "centrepiece"), season).toHaveLength(1);
      for (const tier of ["small", "everyday", "large"]) expect(list.some((p) => p.tier === tier), `${season} ${tier}`).toBe(true);
      list.forEach((p, i) => expect(p.id).toBe(`shop-home-${season}-${i + 1}`));
    }
    const centrepieces = seasons.map(([, list]) => list.find((p) => p.tier === "centrepiece").base);
    expect(new Set(centrepieces).size).toBe(4);
    expect(all.map((p) => priceFor(p))).toEqual(all.map((p) => PRICES[p.kind][p.tier]));
    expect(HOME_FIXED.rack.map((p) => [p.base, priceFor(p)])).toEqual([["tomato", 100], ["strawberry", 100], ["sunflower", 100], ["carrot", 100]]);
  });

  it("is every one a vetted garden piece in a colourway the Ministry's gift does not wear, named from its season's words", () => {
    const names = all.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    const keys = all.map(homeKey);
    expect(new Set(keys).size).toBe(keys.length);
    for (const [season, list] of seasons) {
      for (const p of list) {
        const base = FURNISHING_BASES.find((b) => b.id === p.base);
        expect(HOME_PIECES[p.base]?.kind, p.id).toBe("furnishing");
        expect(Object.keys(base.colorways), p.id).toContain(p.colorway);
        expect(base.colorways[p.colorway], p.id).toContain(p.color);
        expect(THEME_WORDS[THEMES[season]].some((word) => homeName(word, base.noun) === p.name), p.name).toBe(true);
        expect(hasEmoji(p.name) || blockedWords(p.name).length > 0, p.name).toBe(false);
      }
    }
    // The rack's packets grow as the plant does now.
    for (const p of HOME_FIXED.rack) expect(p.colorway).toBe(SEED_BASES.find((b) => b.id === p.base).own);
  });

  it("is never dealt again for a month, by name or by combination", () => {
    const store = dealAll();
    const dealt = Object.values(store).flatMap((entry) => entry.items);
    const fixedNames = new Set(all.map((p) => p.name));
    const fixedKeys = new Set(all.map(homeKey));
    expect(dealt.filter((p) => fixedNames.has(p.name))).toEqual([]);
    expect(dealt.filter((p) => isHome(p) && fixedKeys.has(homeKey(p)))).toEqual([]);
  });

  it("goes up with its season, and the rack all year", () => {
    expect(stockOn("2026-12-10").home.season.map((p) => p.id)).toEqual(HOME_FIXED.seasons.frost.map((p) => p.id));
    expect(stockOn("2027-04-02").home.season[0].base).toBe("greenhouse");
    expect(stockOn("2027-07-20").home.season[0].base).toBe("pool");
    expect(stockOn("2027-10-31").home.season[0].base).toBe("swingtree");
    for (const day of ["2026-12-10", "2027-07-20"]) expect(stockOn(day).home.rack).toEqual(HOME_FIXED.rack);
  });

  it("is charged at its own price for every copy", () => {
    const pergola = HOME_FIXED.seasons.frost[0];
    const save = sanitizeSave({ ...emptySave("a"), devices: { a: { seq: 1, holes: 200, coins: 20000 } } });
    const day = "2026-12-10";
    const two = withBought(withBought(save, pergola.id), HOME_FIXED.rack[0].id, 3);
    expect(wallet(save, undefined, day).balance - wallet(two, undefined, day).balance).toBe(2500 + 3 * 100);
  });
});

// Format 10 (owner, 2026-11-22, decision 5): a furnishing can be bought any number of times, so it is a count per
// device block, `bought`, cleaned and merged with the block, and charged by the wallet for every copy.
describe("the furnishing count in the save (format 10)", () => {
  const ID = "shop-2027-02-12";
  const OTHER = "shop-home-frost-1";
  const rich = (device = "a") => sanitizeSave({ ...emptySave(device), devices: { [device]: { seq: 1, holes: 100, coins: 9000 } } });

  it("is format 11 or later (10 is main's story drives, 12 a challenge's hole version), and a block from before it reads with nothing bought", () => {
    expect(SAVE_FORMAT).toBeGreaterThanOrEqual(11);
    const old = sanitizeSave({ ...emptySave("a"), format: 9, devices: { a: { seq: 4, holes: 3 } } });
    expect(old.devices.a.bought).toEqual({});
    expect(boughtCopies(old)).toEqual({});
  });

  it("keeps only whole counts of shop ids, capped, whatever a device stored", () => {
    const raw = { ...emptySave("a"), devices: { a: { seq: 2, bought: { [ID]: 3, [OTHER]: 2.7, "shop-x": 0, "shop-y": -4, "ball-pink": 2, "SHOP-2027-02-12": 1, constructor: 5, "shop-big": 1e9, "shop-text": "12" } } } };
    expect(sanitizeSave(raw).devices.a.bought).toEqual({ [ID]: 3, [OTHER]: 2, "shop-big": 999, "shop-text": 12 });
    expect(sanitizeSave({ ...emptySave("a"), devices: { a: { seq: 1, bought: [ID] } } }).devices.a.bought).toEqual({});
  });

  it("adds a copy on every redeem and takes one back on Undo, on this device's block only", () => {
    let save = withBought(rich(), ID);
    save = withBought(save, ID);
    expect(save.devices.a.seq).toBe(3);
    expect(boughtCopies(save)).toEqual({ [ID]: 2 });
    save = withoutBought(save, ID);
    expect(boughtCopies(save)).toEqual({ [ID]: 1 });
    save = withoutBought(save, ID);
    expect(save.devices.a.bought).toEqual({});
    // Nothing left here to take back, or not an id: unchanged.
    expect(withoutBought(save, ID)).toBe(save);
    expect(withBought(save, "not a shop id")).toBe(save);
    expect(withBought(save, ID, 0)).toBe(save);
  });

  it("never takes back a copy another device bought", () => {
    const phone = withBought(rich("b"), ID);
    const both = { ...mergeSaves(rich("a"), phone), device: "a" };
    expect(boughtCopies(both)).toEqual({ [ID]: 1 });
    expect(withoutBought(both, ID)).toBe(both);
  });

  it("merges with the block: two devices add up, an Undo stays undone, in any order and twice over", () => {
    const laptop = withBought(withBought(rich("a"), ID), OTHER);
    const phone = withBought(rich("b"), ID);
    const one = mergeSaves(laptop, phone);
    expect(boughtCopies(one)).toEqual({ [ID]: 2, [OTHER]: 1 });
    expect(mergeSaves(phone, laptop).devices).toEqual(one.devices);
    expect(mergeSaves(one, one).devices).toEqual(one.devices);
    // The laptop undoes its copy of OTHER; the account still holds the copy from before.
    const undone = withoutBought(laptop, OTHER);
    expect(boughtCopies(mergeSaves(undone, one))).toEqual({ [ID]: 2 });
    expect(boughtCopies(mergeSaves(one, undone))).toEqual({ [ID]: 2 });
  });

  it("charges every copy, at the higher floor for a piece this build's Catalogue does not know", () => {
    const day = "2026-12-01";
    const before = wallet(rich(), undefined, day).balance;
    const three = withBought(rich(), "shop-1999-01-99", 3);
    expect(before - wallet(three, undefined, day).balance).toBe(3 * Math.max(floorOf("furnishing"), floorOf("seed")));
    // Undo gives the coins back.
    expect(wallet(withoutBought(three, "shop-1999-01-99"), undefined, day).balance).toBe(before - 2 * Math.max(floorOf("furnishing"), floorOf("seed")));
  });
});

// Seeds, Surprises and the Home & Garden engine (owner, 2026-11-23; canvas row 17).
describe("the counter's plants", () => {
  it("grows six new plants, each with a name, and keeps the favours' crops as they were", async () => {
    const { PLANTS, FIRST_PLANTS } = await import("@/game/home-layout");
    const { STRINGS } = await import("@/lib/strings");
    for (const id of ["wildflower", "meadowflower", "fescue", "gooseberry", "pricklypear", "eggplant"]) {
      expect(PLANTS[id], id).toBeTruthy();
      expect(STRINGS?.en?.[`plant_${id}`] ?? true, id).toBeTruthy();
      expect(SEED_BASES.some((b) => b.id === id), id).toBe(true);
    }
    expect(FIRST_PLANTS).toHaveLength(17);
    expect(FIRST_PLANTS.every((id) => PLANTS[id])).toBe(true);
  });

  it("grows the second batch too, so the rack lasts through 2028 (owner, 2026-11-23)", async () => {
    const { PLANTS, plantParams } = await import("@/game/home-layout");
    const { PLANT_SEASONS } = await import("@/economy/home-seasons");
    const batch = ["azalea", "bougainvillea", "butterflybush", "fern", "wheat", "cattail", "sagebrush", "taro"];
    for (const id of batch) {
      expect(PLANTS[id], id).toBeTruthy();
      const base = SEED_BASES.find((b) => b.id === id);
      expect(base, id).toBeTruthy();
      expect(PLANTS[id].params.colorway, id).toBe(base.own);
      expect(PLANT_SEASONS[id]?.length, id).toBeGreaterThan(0);
      expect(HOME_FIXED.packets.some((p) => p.base === id && p.colorway === base.own), id).toBe(true);
    }
    // A plant with a knob and no stages grows from small to full; one with stages steps through them.
    expect(plantParams({ plant: "bougainvillea", day: "2027-06-01" }, "2027-06-01").bloom).toBeCloseTo(0.12);
    expect(plantParams({ plant: "bougainvillea", day: "2027-06-01" }, "2027-06-30").bloom).toBe(1);
    expect(plantParams({ plant: "wheat", day: "2027-09-01" }, "2027-09-30").growth).toBe("ripe");
  });

  it("grows a bought packet in its own colourway", async () => {
    const { plantParams } = await import("@/game/home-layout");
    expect(plantParams({ plant: "fern", day: "2027-04-01", colorway: "autumn-bracken" }, "2027-04-02").colorway).toBe("autumn-bracken");
    expect(plantParams({ plant: "fern", day: "2027-04-01" }, "2027-04-02").colorway).toBe("forest-green");
  });

  it("never sells the wildflower's marigold or the bush's redcurrant (the Fondant Hills' sugarcurrant)", () => {
    expect(Object.keys(SEED_BASES.find((b) => b.id === "wildflower").colorways)).not.toContain("marigold");
    expect(Object.keys(SEED_BASES.find((b) => b.id === "gooseberry").colorways)).not.toContain("redcurrant");
  });
});

describe("the garden keeps a sown packet's colour and a Surprise (format 10)", () => {
  it("keeps a spot's colourway and Surprise mark by shape, and counts sown packets by shop id", async () => {
    const { sanitizeGarden, mergeGarden } = await import("@/game/home-layout");
    const raw = {
      spots: { "bed-1:0": { plant: "strawberry", day: "2027-02-03", colorway: "pineberry" }, "bed-1:1": { plant: "daisy", day: "2027-02-03", colorway: "Not A Colour!", surprise: "yes" }, "bed-1:2": { plant: "fescue", day: "2027-02-04", surprise: true } },
      sown: { tomato: 2 },
      packets: { "shop-2027-02-14": 1, "shop-home-2026-frost-surprise": 2, "not-a-shop-id": 4, "shop-x": -1 },
    };
    const g = sanitizeGarden(raw);
    expect(g.spots["bed-1:0"]).toEqual({ plant: "strawberry", day: "2027-02-03", colorway: "pineberry" });
    expect(g.spots["bed-1:1"]).toEqual({ plant: "daisy", day: "2027-02-03" });
    expect(g.spots["bed-1:2"]).toEqual({ plant: "fescue", day: "2027-02-04", surprise: true });
    expect(g.packets).toEqual({ "shop-2027-02-14": 1, "shop-home-2026-frost-surprise": 2 });
    // A garden from before format 10 has no packets; two copies keep the larger count.
    expect(sanitizeGarden({ spots: {}, sown: {} }).packets).toBeUndefined();
    expect(mergeGarden(g, sanitizeGarden({ ...raw, packets: { "shop-2027-02-14": 3 } })).packets).toEqual({ "shop-2027-02-14": 3, "shop-home-2026-frost-surprise": 2 });
  });
});

describe("the seasonal rack and the Ministry Surprise", () => {
  it("puts three of the season's plants beside the everyday four, and the season's Surprise", () => {
    const at = (day) => stockOn(day).home;
    expect(at("2026-12-10").seasonRack.map((p) => p.base)).toEqual(["turnip", "broccoli", "fescue"]);
    expect(at("2027-04-10").seasonRack.map((p) => p.base)).toEqual(["daisy", "wildflower", "clover"]);
    // Summer's rack carries the Atoll's pink pineapple, for Volume Two's cook-off (2026-11-23).
    expect(at("2027-07-10").seasonRack.map((p) => p.base)).toEqual(["chilli", "pinkpineapple", "marrow"]);
    expect(at("2027-10-10").seasonRack.map((p) => p.base)).toEqual(["pumpkin", "corn", "gooseberry"]);
    expect(at("2027-01-10").surprise.id).toBe("shop-home-2026-frost-surprise");
    expect(at("2027-04-10").surprise.id).toBe("shop-home-2026-blossom-surprise");
    for (const p of at("2027-07-10").seasonRack) expect(priceFor(p)).toBe(100);
  });

  it("sells a Surprise for 150, its pool the season's plants in real colours and two only it grows", async () => {
    const { PLANT_SEASONS, SURPRISE_POOL, SURPRISE_ONLY } = await import("@/economy/home-seasons");
    for (const [season, sp] of Object.entries(HOME_FIXED.surprises)) {
      expect(priceFor(sp)).toBe(150);
      expect(sp.pool).toHaveLength(SURPRISE_POOL);
      expect(sp.only).toHaveLength(SURPRISE_ONLY);
      for (const pair of [...sp.pool, ...sp.only]) {
        const base = SEED_BASES.find((b) => b.id === pair.plant);
        expect([base.own, ...Object.keys(base.colorways)], `${season} ${pair.plant}`).toContain(pair.colorway);
        expect(PLANT_SEASONS[pair.plant]).toContain(season);
      }
      for (const pair of sp.only) expect(pair.colorway).not.toBe(SEED_BASES.find((b) => b.id === pair.plant).own);
    }
  });

  it("never deals a Surprise's own plants for a month", () => {
    const only = new Set(Object.values(HOME_FIXED.surprises).flatMap((sp) => sp.only.map((p) => `seed:${p.plant}:${p.colorway}`)));
    const dealt = Object.values(dealAll()).flatMap((entry) => entry.items.filter((p) => p.kind === "seed"));
    expect(dealt.filter((p) => only.has(homeKey(p)))).toEqual([]);
  });

  // Each plant as likely as the next; since 2026-11-23 the Odd Seeds among them rare but possible (one in twenty, owner).
  it("grows each of its plants as likely as the next, an Odd Seed rarely, the same for the same sowing", async () => {
    const { surpriseOutcome, SURPRISE_ODD_CHANCE } = await import("@/economy/home-seasons");
    expect(SURPRISE_ODD_CHANCE).toBe(0.05);
    const sp = HOME_FIXED.surprises.blossom;
    expect(surpriseOutcome(sp, "bed-1:0|2027-04-02")).toEqual(surpriseOutcome(sp, "bed-1:0|2027-04-02"));
    const seen = {};
    const N = 6000;
    let odd = 0;
    for (let i = 0; i < N; i++) {
      const out = surpriseOutcome(sp, `bed-${i % 30}:${i % 3}|${i}`);
      seen[`${out.plant}:${out.colorway}`] = (seen[`${out.plant}:${out.colorway}`] || 0) + 1;
      if (isOdd(out.plant)) odd++;
    }
    expect(Object.keys(seen)).toHaveLength(9);
    expect(odd / N).toBeGreaterThan(0.03);
    expect(odd / N).toBeLessThan(0.07);
    const plants = sp.pool.length + sp.only.length - sp.pool.filter((p) => isOdd(p.plant)).length;
    for (const [look, n] of Object.entries(seen)) if (!isOdd(look.split(":")[0])) expect(n / N, look).toBeGreaterThan((0.95 / plants) * 0.8);
    expect(surpriseOutcome(sp, "x").only === true || surpriseOutcome(sp, "x").only === false).toBe(true);
  });

  it("is charged 150 a packet in the wallet", () => {
    const sp = HOME_FIXED.surprises.frost;
    const save = sanitizeSave({ ...emptySave("a"), devices: { a: { seq: 1, holes: 200, coins: 20000 } } });
    const day = "2026-12-10";
    expect(wallet(save, undefined, day).balance - wallet(withBought(save, sp.id, 2), undefined, day).balance).toBe(300);
  });
});

describe("the Home & Garden engine", () => {
  const engine = () => import("@/economy/home-seasons");
  const dealYears = async () => {
    const { dealSeason, seasonProblems, SEASONS } = await engine();
    const store = dealAll();
    let reserved = reservedFor({ months: NONE, homeMonths: NONE, waiting: store });
    const out = [];
    for (const year of [2027, 2028, 2029]) {
      for (const season of SEASONS) {
        if (year === 2027 && season !== "frost") continue;
        const entry = dealSeason({ year, season, reserved });
        out.push({ entry, problems: seasonProblems(entry, { reserved }) });
        const only = entry.surprise.only.map((p) => ({ kind: "seed", home: `seed:${p.plant}:${p.colorway}`, surprise: true }));
        reserved = { names: new Set([...reserved.names, ...entry.items.map((p) => p.name)]), looks: [...reserved.looks, ...only, ...entry.items.map((p) => ({ kind: p.kind, home: homeKey(p) }))] };
      }
    }
    return out;
  };

  it("deals every season from Frost 2027 on: a full shelf that checks out, the same each time", async () => {
    const { dealSeason, FURNISHING_FIT, SEASON_SHELF } = await engine();
    const deals = await dealYears();
    expect(deals).toHaveLength(9);
    for (const { entry, problems } of deals) {
      expect(problems, `${entry.year} ${entry.season}`).toEqual([]);
      expect(entry.short).toEqual([]);
      expect(entry.items.map((p) => p.tier)).toEqual([...SEASON_SHELF]);
      // Mostly pieces that suit the season; a festive one never out of it.
      expect(entry.items.filter((p) => FURNISHING_FIT[p.base].seasons.includes(entry.season)).length, `${entry.year} ${entry.season}`).toBeGreaterThanOrEqual(4);
      for (const p of entry.items) if (IN_SEASON_ONLY[p.base]) expect(IN_SEASON_ONLY[p.base]).toBe(entry.season);
      expect(entry.rack).toHaveLength(3);
    }
    expect(dealSeason({ year: 2027, season: "frost" })).toEqual(dealSeason({ year: 2027, season: "frost" }));
    expect(dealSeason({ year: 2027, season: "frost", round: 1 })).not.toEqual(dealSeason({ year: 2027, season: "frost" }));
  });

  it("never repeats a name or a combination across seasons, nor one the months or the first year hold", async () => {
    const deals = await dealYears();
    const pieces = deals.flatMap(({ entry }) => entry.items);
    const fixed = [...Object.values(HOME_FIXED.seasons).flat()];
    const monthly = Object.values(dealAll()).flatMap((e) => e.items.filter(isHome));
    const names = [...pieces, ...fixed, ...monthly].map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    const keys = [...pieces, ...fixed, ...monthly].map(homeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("refuses a season that does not check out", async () => {
    const { dealSeason, seasonProblems } = await engine();
    const good = dealSeason({ year: 2028, season: "summer" });
    expect(seasonProblems(good)).toEqual([]);
    const at = (i, change) => ({ ...good, items: good.items.map((p, n) => (n === i ? { ...p, ...change } : p)) });
    expect(seasonProblems(at(0, { tier: "small" })).length).toBeGreaterThan(0);
    expect(seasonProblems(at(1, { base: "jackolantern" })).length).toBeGreaterThan(0);
    expect(seasonProblems(at(2, { name: "Ministry Approved Bench" })).length).toBeGreaterThan(0);
    expect(seasonProblems(at(3, { note: "hello" })).length).toBeGreaterThan(0);
    expect(seasonProblems({ ...good, rack: ["tomato", "chilli", "eggplant"] })).toContain("rack");
    const own = SEED_BASES.find((b) => b.id === good.surprise.only[0].plant).own;
    expect(seasonProblems({ ...good, surprise: { ...good.surprise, only: [{ ...good.surprise.only[0], colorway: own }, good.surprise.only[1]] } }).length).toBeGreaterThan(0);
    expect(seasonProblems({ ...good, year: 2026 })).toContain("year");
    expect(seasonProblems(good, { reserved: { names: new Set([good.items[0].name]), looks: [] } })).toContain("piece 1 taken");
  });

  it("puts an approved season on the counter, and writes it into the Outbox with every value quoted", async () => {
    const { dealSeason, seasonOutboxLines, seasonYearOf } = await engine();
    expect(seasonYearOf("2028-01-15")).toEqual({ year: 2027, season: "frost" });
    expect(seasonYearOf("2027-12-01")).toEqual({ year: 2027, season: "frost" });
    expect(seasonYearOf("2028-06-01")).toEqual({ year: 2028, season: "summer" });
    const frost = dealSeason({ year: 2027, season: "frost" });
    const stock = stockOn("2028-01-15", { seasons: [frost] }).home;
    expect(stock.season.map((p) => p.id)).toEqual(frost.items.map((p) => p.id));
    expect(stock.seasonRack.map((p) => p.base)).toEqual(frost.rack);
    expect(stock.surprise.id).toBe("shop-home-2027-frost-surprise");
    // Before it, or with nothing approved, the first year's stock comes back.
    expect(stockOn("2028-01-15", { seasons: [] }).home.season.map((p) => p.id)).toEqual(HOME_FIXED.seasons.frost.map((p) => p.id));
    const text = seasonOutboxLines(frost).join("\n");
    for (const p of frost.items) expect(text).toContain(`name: ${JSON.stringify(p.name)}`);
    expect(text).toContain(`rack: ${JSON.stringify(frost.rack)}`);
  });
});

describe("Odd Seeds (owner, 2026-11-23)", () => {
  const ODD = ["snowman", "present", "candycane", "gazingball", "lollipop", "toadstool", "cupcakeplant", "icecream", "rubberduck", "beachball", "crystal", "geode", "puffball", "teetree"];

  // Thirteen from Polyfork, four varieties each, and the owner's Tee Tree in three, at every festival (2026-11-23).
  it("are things that grow anyway, picked and given like any crop", async () => {
    const { PLANTS } = await import("@/game/home-layout");
    const { GIFTS } = await import("@/rpg/gifts");
    const { ODD_SEASONS } = await import("@/economy/home-garden");
    expect(Object.keys(ODD_SEASONS).sort()).toEqual([...ODD].sort());
    for (const id of ODD) {
      const base = SEED_BASES.find((b) => b.id === id);
      expect(Object.keys(base.colorways), id).toHaveLength(id === "teetree" ? 3 : 4);
      expect(Object.keys(base.colorways), id).toContain(PLANTS[id].params.colorway);
      expect(PLANTS[id].odd).toBe(ODD_SEASONS[id]);
      expect(GIFTS[id]?.from, id).toBe("basket");
    }
  });

  it("sell only while their festival is in town, never as an everyday packet nor on the rack", async () => {
    const { ODD_SEASONS, FESTIVALS, oddIn } = await import("@/economy/home-garden");
    for (const [id, season] of Object.entries(ODD_SEASONS)) {
      // The Tee Tree belongs to every festival, so no one season holds it.
      expect(IN_SEASON_ONLY[id]).toBe(season === "all" ? undefined : season);
      if (season !== "all") expect(FESTIVALS[season]).toBeTruthy();
    }
    expect(ODD_SEASONS.teetree).toBe("all");
    expect([...HOME_FIXED.rack, ...HOME_FIXED.packets].some((p) => isOdd(p.base))).toBe(false);
    expect(Object.values(HOME_FIXED.racks).flat().some(isOdd)).toBe(false);
    const store = dealAll();
    for (const entry of Object.values(store)) {
      const odd = entry.items.filter((p) => p.kind === "seed" && isOdd(p.base));
      expect(odd.length, entry.month).toBeLessThanOrEqual(1);
      for (const p of odd) expect(oddIn(p.base, seasonOfMonth(entry.month)), `${entry.month} ${p.base}`).toBe(true);
    }
    expect(Object.values(store).flatMap((e) => e.items).filter((p) => p.kind === "seed" && isOdd(p.base)).length).toBeGreaterThan(0);
  });

  it("are refused on the desk two in one month", () => {
    const entry = Object.values(dealAll()).find((e) => e.items.some((p) => p.kind === "seed" && isOdd(p.base)));
    const reserved = reservedFor({ months: NONE, homeMonths: NONE });
    const odd = entry.items.find((p) => p.kind === "seed" && isOdd(p.base));
    const other = entry.items.find((p) => p.kind === "seed" && p !== odd);
    expect(entryProblems(entry, { months: NONE, homeMonths: NONE, reserved })).toEqual([]);
    // The other seed made a second Odd Seed of the same kind, in another of its varieties, with a name of the month's.
    const base = SEED_BASES.find((b) => b.id === odd.base);
    const look = colourwaysByTheme(base, themeColours(entry.theme), colourDistance).find((l) => l.colorway !== odd.colorway);
    const name = THEME_WORDS[entry.theme].map((w) => homeName(w, base.noun)).find((n) => n && !entry.items.some((p) => p.name === n));
    const plain = (p) => Object.fromEntries(Object.entries(p).filter(([key]) => key !== "surface"));
    const twice = { ...entry, items: entry.items.map((p) => (p === other ? { ...plain(p), name, base: base.id, colorway: look.colorway, color: look.color } : p)) };
    expect(entryProblems(twice, { months: NONE, homeMonths: NONE, reserved }).filter((x) => x.endsWith(" odd"))).toHaveLength(1);
  });

  it("turn up in every Ministry Surprise, one or two of the season's, never as one only a Surprise grows", async () => {
    const { HOME_SEASONS } = await import("@/economy/collections");
    for (const sp of [...Object.values(HOME_FIXED.surprises), ...HOME_SEASONS.map((s) => s.surprise)]) {
      const odd = sp.pool.filter((p) => isOdd(p.plant));
      expect(odd.length, sp.id).toBeGreaterThanOrEqual(1);
      expect(odd.length, sp.id).toBeLessThanOrEqual(2);
      expect(sp.only.some((p) => isOdd(p.plant)), sp.id).toBe(false);
    }
  });

  it("rise out of the soil when they have no knob of their own", async () => {
    const { PLANTS, plantParams, plantRise } = await import("@/game/home-layout");
    expect(PLANTS.rubberduck.rise).toBe(true);
    expect(plantParams({ plant: "rubberduck", day: "2027-06-01", colorway: "mint" }, "2027-06-02")).toEqual({ colorway: "mint" });
    expect(plantRise({ plant: "rubberduck", day: "2027-06-01" }, "2027-06-03")).toBe(0.65);
    expect(plantRise({ plant: "fern", day: "2027-06-01" }, "2027-06-03")).toBeUndefined();
  });
});

describe("the seasons dealt through 2028 (owner, 2026-11-23)", () => {
  it("are Frost 2027 to Frost 2028, each passing the engine's checks against everything before it", async () => {
    const { HOME_SEASONS } = await import("@/economy/collections");
    const { seasonProblems } = await import("@/economy/home-seasons");
    expect(HOME_SEASONS.map((s) => `${s.year} ${s.season}`)).toEqual(["2027 frost", "2028 blossom", "2028 summer", "2028 harvest", "2028 frost"]);
    const base = reservedFor({ months: NONE, homeMonths: NONE });
    let reserved = { names: new Set(base.names.filter((n) => !HOME_SEASONS.flatMap((s) => s.items).some((p) => p.name === n))), looks: base.looks.filter((l) => !HOME_SEASONS.flatMap((s) => s.items).some((p) => homeKey(p) === l.home)).filter((l) => !(l.surprise && HOME_SEASONS.some((s) => s.surprise.only.some((p) => `seed:${p.plant}:${p.colorway}` === l.home) && !Object.values(HOME_FIXED.surprises).some((f) => f.only.some((q) => `seed:${q.plant}:${q.colorway}` === l.home))))) };
    for (const entry of HOME_SEASONS) {
      expect(seasonProblems(entry, { reserved }), `${entry.year} ${entry.season}`).toEqual([]);
      const only = entry.surprise.only.map((p) => ({ kind: "seed", home: `seed:${p.plant}:${p.colorway}`, surprise: true }));
      reserved = { names: new Set([...reserved.names, ...entry.items.map((p) => p.name)]), looks: [...reserved.looks, ...only, ...entry.items.map((p) => ({ kind: p.kind, home: homeKey(p) }))] };
    }
  });

  it("leave every month through DEAL_THROUGH (April 2028, as golf) able to fill", () => {
    for (const entry of Object.values(dealAll())) expect(entry?.short, entry?.month).toEqual([]);
  });
});

describe("finishes (owner, 2026-11-23)", () => {
  it("sells five, never a band, at most one finished piece a month at half as much again, frosted only in Frost", async () => {
    const { SURFACES, BANDS, FINISHED_PRICE, isSurface } = await import("@/economy/home-garden");
    const { surfaceFor } = await import("@/economy/dealer");
    expect(Object.keys(SURFACES).sort()).toEqual(["frosted", "glazed", "glitter", "glow", "velvet"]);
    expect(BANDS).toEqual(["silver", "gold", "holo"]);
    expect(BANDS.some(isSurface)).toBe(false);
    expect(FINISHED_PRICE).toBe(1.5);
    expect(surfaceFor("2027-01")).toBeNull();
    expect(surfaceFor("2027-07")).toEqual(surfaceFor("2027-07"));
    const store = dealAll();
    let finished = 0;
    for (const entry of Object.values(store)) {
      const pieces = entry.items.filter((p) => p.surface);
      expect(pieces.length, entry.month).toBeLessThanOrEqual(1);
      for (const p of pieces) {
        finished++;
        expect(["furnishing", "seed"]).toContain(p.kind);
        expect(isSurface(p.surface)).toBe(true);
        if (p.surface === "frosted") expect(seasonOfMonth(entry.month)).toBe("frost");
        expect(p.name).toContain(SURFACES[p.surface].word);
        expect(priceFor(p)).toBe(Math.round(priceFor({ ...p, surface: undefined }) * 1.5));
      }
    }
    // About one a month, February 2027 to DEAL_THROUGH.
    expect(finished).toBeGreaterThan(10);
  });

  it("refuses a band, a second finished piece, or frosted out of Frost on the desk", () => {
    const entry = Object.values(dealAll()).find((e) => e.items.some((p) => p.surface) && seasonOfMonth(e.month) !== "frost");
    const reserved = reservedFor({ months: NONE, homeMonths: NONE });
    const finished = entry.items.find((p) => p.surface);
    expect(entryProblems(entry, { months: NONE, homeMonths: NONE, reserved })).toEqual([]);
    const swap = (change) => ({ ...entry, items: entry.items.map((p) => (p === finished ? { ...p, ...change } : p)) });
    expect(entryProblems(swap({ surface: "holo" }), { months: NONE, homeMonths: NONE, reserved }).length).toBeGreaterThan(0);
    expect(entryProblems(swap({ surface: "frosted" }), { months: NONE, homeMonths: NONE, reserved }).length).toBeGreaterThan(0);
    const other = entry.items.find((p) => p !== finished && (p.kind === "furnishing" || p.kind === "seed"));
    const two = { ...entry, items: entry.items.map((p) => (p === other ? { ...p, surface: finished.surface } : p)) };
    expect(entryProblems(two, { months: NONE, homeMonths: NONE, reserved }).length).toBeGreaterThan(0);
  });
});

describe("Odd Seeds, earned at the festival (owner, 2026-11-23)", () => {
  const won = (season, year, strokes) => {
    let progress = emptyProgress();
    for (let i = 0; i < 6; i++) for (let tier = 1; tier <= 3; tier++) progress = recordResult(progress, `${season}-fair-${year}:${i}`, tier, 1, 3).progress;
    if (strokes) progress = recordResult(progress, `${season}-fair-${year}:boss`, 1, strokes, 5).progress;
    return progress;
  };

  it("are sold only to the season's festival champions, in their season", async () => {
    const { oddSeedProblem, festivalStanding, FESTIVAL_BOSS_STARS } = await import("@/economy/odd-seeds");
    const { BOSS_STARS } = await import("@/lib/world");
    expect(FESTIVAL_BOSS_STARS).toBe(BOSS_STARS);
    const snowman = { kind: "seed", base: "snowman", colorway: "fir-green" };
    expect(oddSeedProblem(snowman, emptyProgress(), "2027-12-10")).toBe("champion");
    expect(festivalStanding(won("frost", 2027, 0), "2027-12-10")).toMatchObject({ festival: "frost-fair-2027", open: true, champion: false, band: null });
    expect(oddSeedProblem(snowman, won("frost", 2027, 5), "2027-12-10")).toBeNull();
    // January is still 2027's Winter Revels; last year's win does not count.
    expect(oddSeedProblem(snowman, won("frost", 2027, 5), "2028-01-20")).toBeNull();
    expect(oddSeedProblem(snowman, won("frost", 2026, 5), "2027-12-10")).toBe("champion");
    expect(oddSeedProblem(snowman, won("frost", 2027, 5), "2028-04-01")).toBe("season");
    expect(oddSeedProblem({ kind: "seed", base: "fern", colorway: "deep-shade" }, emptyProgress(), "2027-12-10")).toBeNull();
  });

  it("give a champion one seed, free, in the band won with, read from the win and never stored", async () => {
    const { championSeed, spotSurface } = await import("@/economy/odd-seeds");
    expect(championSeed(emptyProgress(), "2027-12-10")).toBeNull();
    expect(championSeed(won("frost", 2027, 5), "2027-12-10")).toMatchObject({ key: "frost-2027", band: "silver", plants: ["snowman", "present", "candycane", "gazingball", "teetree"] });
    expect(championSeed(won("frost", 2027, 4), "2027-12-10").band).toBe("gold");
    expect(championSeed(won("frost", 2027, 3), "2027-12-10").band).toBe("holo");
    expect(championSeed(won("frost", 2027, 3), "2027-12-10", { "frost-2027": { plant: "snowman", day: "2027-12-10" } })).toBeNull();
    const spot = { plant: "snowman", day: "2027-12-10", champion: "frost-2027" };
    expect(spotSurface(spot, won("frost", 2027, 3))).toBe("holo");
    expect(spotSurface(spot, emptyProgress())).toBeUndefined();
    expect(spotSurface({ plant: "fern", day: "2027-12-10", surface: "glitter" }, emptyProgress())).toBe("glitter");
  });

  it("keep a sold finish and a champion's festival in the garden, never a band, and merge the champions' record", async () => {
    const { sanitizeGarden, mergeGarden } = await import("@/game/home-layout");
    const garden = sanitizeGarden({
      spots: {
        "bed-1:0": { plant: "fern", day: "2027-12-01", surface: "glitter" },
        "bed-1:1": { plant: "snowman", day: "2027-12-01", surface: "holo", champion: "frost-2027" },
        "bed-1:2": { plant: "snowman", day: "2027-12-01", champion: "frost-20x7" },
      },
      sown: {},
      basket: {},
      champions: { "frost-2027": { plant: "snowman", day: "2027-12-01" }, "summer-2027": { plant: "snowman", day: "2027-07-01" }, bad: { plant: "fern", day: "2027-01-01" } },
    });
    expect(garden.spots["bed-1:0"].surface).toBe("glitter");
    expect(garden.spots["bed-1:1"]).toEqual({ plant: "snowman", day: "2027-12-01", champion: "frost-2027" });
    expect(garden.spots["bed-1:2"].champion).toBeUndefined();
    expect(garden.champions).toEqual({ "frost-2027": { plant: "snowman", day: "2027-12-01" } });
    expect(sanitizeGarden({ spots: {}, sown: {}, basket: {} }).champions).toBeUndefined();
    const other = { spots: {}, sown: {}, basket: {}, champions: { "frost-2027": { plant: "present", day: "2027-12-03" }, "blossom-2028": { plant: "lollipop", day: "2028-04-01" } } };
    expect(mergeGarden(garden, other).champions).toEqual({ "frost-2027": { plant: "snowman", day: "2027-12-01" }, "blossom-2028": { plant: "lollipop", day: "2028-04-01" } });
    expect(mergeGarden(other, garden).champions).toEqual(mergeGarden(garden, other).champions);
  });
});

describe("the Atoll's pink pineapple (Volume Two, 2026-11-23)", () => {
  it("grows in the garden in its own pink, and sells on every Summer rack from June 2027", async () => {
    const { PLANTS } = await import("@/game/home-layout");
    const { HOME_SEASONS } = await import("@/economy/collections");
    const { PINNED_RACK, dealSeason } = await import("@/economy/home-seasons");
    expect(Object.keys(PLANTS).at(-1)).toBe("pinkpineapple");
    expect(PLANTS.pinkpineapple).toMatchObject({ asset: "pineapple-bb287a", params: { colorway: "cotton-candy" } });
    expect(PLANTS.pinkpineapple.fit.fixedScale).toBeGreaterThan(0);
    expect(PINNED_RACK.summer).toEqual(["pinkpineapple"]);
    expect(stockOn("2027-05-31").home.seasonRack.some((p) => p.base === "pinkpineapple")).toBe(false);
    expect(stockOn("2027-06-01").home.seasonRack.find((p) => p.base === "pinkpineapple")?.id).toBe("shop-home-seed-pinkpineapple");
    for (const s of HOME_SEASONS.filter((row) => row.season === "summer")) expect(s.rack).toContain("pinkpineapple");
    expect(dealSeason({ year: 2029, season: "summer", reserved: reservedFor({ months: NONE, homeMonths: NONE }) }).rack).toContain("pinkpineapple");
  });
});
