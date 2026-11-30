// The shop engine and the shop service (docs/economy.md, sections 5, 11 and 13; docs/economy-build.md, phase 4).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXED } from "@/economy/collections";
import { addMonths, dealCollection, finishKey, deskRecipeFor, recipeFor } from "@/economy/dealer";
import { looksAlike, looksLikeWon } from "@/economy/looks";
import { SHOP_WORDS, THEME_WORDS } from "@/economy/words";
import { THEME_PALETTES } from "@/economy/palettes";
import { allShopPieces, stockOn } from "@/economy/shop";
import { catalogueItem } from "@/economy/catalogue";
import { ALL_COSMETICS } from "@/lib/cosmetics";
import { EXTRA_PALETTES, OFFICES } from "@/lib/province-kit";
import { blockedWords, hasEmoji } from "@/dialogue/voice";
import { HOME_KINDS } from "@/economy/home-garden";

// Everything won or earned, and every future province's championship colours.
const WON = [...ALL_COSMETICS.filter((c) => c.color), ...EXTRA_PALETTES.map((p) => ({ color: p.accentColor, emissive: p.wallColor }))];
const fixedPieces = Object.values(FIXED).flat();
const isBall = (p) => p.kind === "ball_skin";

describe("the fixed collections", () => {
  it("have unique ids and names, all in the shop's own forms", () => {
    const ids = fixedPieces.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = fixedPieces.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    for (const p of fixedPieces) expect(p.id).toMatch(/^shop-[a-z]+-\d+$/);
  });

  it("never look like anything won or earned, nor like each other", () => {
    for (const p of fixedPieces.filter(isBall)) {
      for (const w of WON) expect(looksLikeWon(p, w), `${p.name} ~ ${w.name || w.color}`).toBe(false);
    }
    const balls = fixedPieces.filter(isBall);
    balls.forEach((a, i) => balls.slice(i + 1).forEach((b) => expect(looksAlike(a, b), `${a.name} ~ ${b.name}`).toBe(false)));
  });

  it("join the Catalogue, so the wallet knows each one's kind", () => {
    for (const p of fixedPieces) expect(catalogueItem(p.id)?.kind).toBe(p.kind);
  });
});

describe("names", () => {
  const championForm = new RegExp(`^The \\S+ (${OFFICES.join("|")})$`);
  it("never take a championship ball's form, and pass the voice rules", () => {
    for (const p of [...fixedPieces, ...dealYears(3).flatMap((m) => m.items)]) {
      expect(championForm.test(p.name), p.name).toBe(false);
      expect(hasEmoji(p.name)).toBe(false);
      expect(blockedWords(p.name)).toEqual([]);
    }
  });

  it("are built only from the shop's lists, which never share a word with the kits' championship words", () => {
    for (const words of Object.values(SHOP_WORDS)) for (const w of words) expect(OFFICES).not.toContain(w);
    for (const list of Object.values(THEME_WORDS)) for (const w of list) expect(w).toMatch(/^[A-Z][A-Za-z' -]+$/);
  });
});

// Three years of deals, each reserving everything before it, as the desk would.
function dealYears(years, theme = (i) => Object.keys(THEME_WORDS)[i % Object.keys(THEME_WORDS).length]) {
  const out = [];
  const reserved = { names: fixedPieces.map((p) => p.name), looks: fixedPieces.filter((p) => p.emissive).map((p) => ({ color: p.color, emissive: p.emissive, kind: p.kind })), won: WON };
  for (let i = 0; i < years * 12; i++) {
    const deal = dealCollection({ month: addMonths("2027-01", i), theme: theme(i), reserved });
    out.push(deal);
    for (const p of deal.items) {
      reserved.names.push(p.name);
      if (p.emissive) reserved.looks.push({ color: p.color, emissive: p.emissive, kind: p.kind });
      if (p.kind === "decal" || p.kind === "trim") reserved.looks.push({ kind: p.kind, finish: finishKey(p) });
    }
  }
  return out;
}

describe("the dealer", () => {
  it("deals the same collection from the same inputs, and another on a new round", () => {
    const a = dealCollection({ month: "2027-03", theme: "seaside" });
    expect(dealCollection({ month: "2027-03", theme: "seaside" })).toEqual(a);
    expect(dealCollection({ month: "2027-03", theme: "seaside", round: 1 }).items.map((p) => p.name)).not.toEqual(a.items.map((p) => p.name));
    // A month is dealt to its own month's recipe (from 2027-01 it has an Ace Party: docs/economy.md, section 15.5).
    // With the Home & Garden counter's four from 2027-02, dealt on the desk with it and kept apart (HOME_MONTHS).
    expect(a.items).toHaveLength(deskRecipeFor("2027-03").length);
    expect(a.items[0].name.startsWith("The Grand ")).toBe(true);
  });

  it("never repeats a name, and never deals a ball like one already taken or won, over three years", () => {
    const deals = dealYears(3);
    const pieces = deals.flatMap((d) => d.items);
    const names = pieces.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    const balls = [...fixedPieces, ...pieces].filter(isBall);
    balls.forEach((a, i) => balls.slice(i + 1).forEach((b) => expect(looksAlike(a, b), `${a.name} ~ ${b.name}`).toBe(false)));
    for (const p of pieces.filter(isBall)) for (const w of WON) expect(looksLikeWon(p, w), p.name).toBe(false);
    const short = deals.reduce((n, d) => n + d.short.length, 0);
    // Decals and trims are generated (owner, 2026-11-14): every combination is dealt once, and none runs dry.
    const combos = pieces.filter((p) => p.kind === "decal" || p.kind === "trim").map(finishKey);
    expect(combos.length).toBe(deals.filter((d) => recipeFor(d.month).some((row) => row.kind === "decal")).length * 2);
    expect(new Set(combos).size).toBe(combos.length);
    expect(short).toBeLessThan(pieces.length * 0.05);
  });

  it("brings every piece back within six months, no more than two in a month", () => {
    const d = dealCollection({ month: "2027-05", theme: "garden" });
    const counts = {};
    for (const p of d.items) {
      expect(p.returns).toHaveLength(1);
      const gap = (Number(p.returns[0].slice(0, 4)) - 2027) * 12 + Number(p.returns[0].slice(5)) - 5;
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeLessThanOrEqual(6);
      // The Pro Shop's own shelves: the Garage's decal and trim come back on its counter (below), and the Home & Garden
      // counter's pieces on that counter (tests/home-garden-counter.test.js; scoped 2026-11-22, when the counter's slots
      // joined the recipe from 2027-02).
      if (p.kind !== "decal" && p.kind !== "trim" && !HOME_KINDS.includes(p.kind)) counts[p.returns[0]] = (counts[p.returns[0]] || 0) + 1;
    }
    for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(2);
  });

  it("brings the Garage's decal and trim back too, within six months, on months apart from each other", () => {
    const d = dealCollection({ month: "2027-05", theme: "garden" });
    const finish = d.items.filter((p) => p.kind === "decal" || p.kind === "trim");
    expect(finish.map((p) => p.kind).sort()).toEqual(["decal", "trim"]);
    expect(new Set(finish.map((p) => p.returns[0])).size).toBe(2);
  });

  it("keeps its lists append-only", () => {
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/shop-lists.json", import.meta.url), "utf8"));
    for (const [kind, words] of Object.entries(fixture.shopWords)) expect(SHOP_WORDS[kind].slice(0, words.length)).toEqual(words);
    for (const [theme, words] of Object.entries(fixture.themeWords)) expect(THEME_WORDS[theme].slice(0, words.length)).toEqual(words);
    for (const [theme, pairs] of Object.entries(fixture.palettes)) expect(THEME_PALETTES[theme].slice(0, pairs.length)).toEqual(pairs);
  });
});

describe("what is for sale on a day", () => {
  const months = [
    { month: "2027-02", theme: "sweets", ready: "2027-01-20", items: dealCollection({ month: "2027-02", theme: "sweets" }).items },
    { month: "2027-03", theme: "garden", ready: "2027-03-04", items: dealCollection({ month: "2027-03", theme: "garden" }).items },
  ];
  const opens = "2026-12-10";

  it("is only the penny shelf, for show, until the shop opens", () => {
    const s = stockOn("2026-12-09", { months, opens });
    expect(s.open).toBe(false);
    expect(s.collection).toBeNull();
  });

  it("is the Grand Opening set for the rest of the opening month, then the season's fallback when nothing is approved", () => {
    expect(stockOn("2026-12-20", { months, opens }).collection.name).toBe("opening");
    expect(stockOn("2027-01-05", { months, opens }).collection.name).toBe("frost");
  });

  it("is an approved month's collection, but only if it was ready by the 1st: a fallback that went up stays", () => {
    expect(stockOn("2027-02-03", { months, opens }).collection.name).toBe("2027-02");
    expect(stockOn("2027-03-20", { months, opens }).collection.name).toBe("blossom");
  });

  it("adds the refresh from the 16th, brings returns back, and shows only the stage on sale", () => {
    expect(stockOn("2027-02-15", { months, opens }).refresh).toEqual([]);
    expect(stockOn("2027-02-16", { months, opens }).refresh.length).toBe(3);
    const back = months[0].items.filter((p) => p.stage === 1).map((p) => p.returns[0]);
    // Stage 1 asked for by name: stage 2 is on from the shop's day (decision 43, owner 2026-11-12).
    const s = stockOn(`${back[0]}-02`, { months, opens, stage: 1 });
    expect(s.returns.map((p) => p.id)).toContain(months[0].items.find((p) => p.returns[0] === back[0] && p.stage === 1).id);
    for (const p of [...s.collection.items, ...s.returns]) expect(p.stage).toBe(1);
  });

  it("moves a collection to the Stock Room after a year", () => {
    // The Grand Opening set's own box reaches it too, after its year (review of 2026-11-25, E4): a dealt month's are
    // checked here, the opening's in tests/review-2026-11-25-economy.test.js.
    const dealt = (day) => stockOn(day, { months, opens }).stockRoom.filter((r) => r.theme !== "opening");
    expect(dealt("2028-01-05")).toEqual([]);
    expect(dealt("2028-02-05").map((r) => r.month)).toEqual(["2027-02"]);
  });

  it("is the same on every device: nothing but the day decides it", () => {
    expect(stockOn("2027-02-18", { months, opens })).toEqual(stockOn("2027-02-18", { months, opens }));
    expect(allShopPieces(months, [], []).length).toBe(fixedPieces.length + months[0].items.length + months[1].items.length);
  });
});
