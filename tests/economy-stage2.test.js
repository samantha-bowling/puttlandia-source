// Economy stage 2, data and desk (docs/economy.md, section 15; docs/economy-build.md, phases 9 and 12 with the data half
// of 10): the stage switch, the party blocks, recipes by month, the first ace's choice in the save, and the desk's checks.
import { describe, expect, it } from "vitest";
import { STAGE_2_OPENS, stageOn } from "@/economy/config";
import { onSale } from "@/economy/counter";
import { FIRST_ACE_PARTIES, FIXED } from "@/economy/collections";
import { RECIPE, RECIPES, dealCollection, recipeFor } from "@/economy/dealer";
import { EXTRAS, MOTIONS, SHAPES, TIERS, partyOf, partyProblem } from "@/economy/party";
import { stockOn } from "@/economy/shop";
import { entryProblems, freshDeal, reservedFor, shopOutboxLines, withPartyBlocks, withPieceAgain } from "@/economy/desk-shop";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { DEFAULT_EQUIP, emptySave, mergeSaves, playerView, recordRound, sanitizeSave, withEquip, withFirstAce } from "@/lib/save";

const isParty = (p) => p.kind === "celebration" || p.kind === "ace_party" || p.category === "celebration";
const fixedPieces = Object.values(FIXED).flat();

describe("the stage 2 switch", () => {
  it("is shut until its day, then opens from that day: the shop's own (owner, 2026-11-12)", () => {
    expect(STAGE_2_OPENS).toBe("2026-11-23");
    expect(stageOn("2026-11-22")).toBe(1);
    expect(stageOn("2026-11-23")).toBe(2);
    expect(stageOn("2027-06-01", null)).toBe(1);
    expect(stageOn("2027-02-28", "2027-03-01")).toBe(1);
    expect(stageOn("2027-03-01", "2027-03-01")).toBe(2);
  });

  it("keeps every stage 2 piece off the shelves until then", () => {
    for (const day of ["2026-11-23", "2026-12-20", "2027-04-16"]) {
      const stock = stockOn(day, { stage: 1 });
      const shown = [...(stock.collection?.items || []), ...stock.refresh, ...stock.returns, ...stock.penny];
      expect(shown.filter((p) => p.stage > 1)).toEqual([]);
    }
    // From the day it opens, the shelves carry stage 2 with nothing passed.
    const first = stockOn("2026-11-23");
    expect(onSale(first).some((p) => p.kind === "ace_party")).toBe(true);
    expect(onSale(first).some((p) => p.kind === "paint")).toBe(true);
    const opened = stockOn("2027-04-16", { stage: 2 });
    expect(opened.penny.map((p) => p.id)).toEqual(expect.arrayContaining(FIRST_ACE_PARTIES));
    expect(opened.collection.items.some((p) => p.kind === "ace_party")).toBe(true);
  });
});

describe("the party blocks", () => {
  it("are in every fixed Cheer and Ace Party, and in the three free Cheers, inside their tier", () => {
    const parties = [...fixedPieces.filter(isParty), ...COSMETICS_CATALOG.filter(isParty)];
    expect(parties.length).toBeGreaterThanOrEqual(15);
    for (const p of parties) expect(partyProblem(p.party, p.kind === "ace_party" ? "ace_party" : "celebration"), p.id || p.name).toBe(null);
  });

  it("refuse anything that is not a known block, or more than a tier allows", () => {
    expect(partyProblem({ shapes: ["paper"], motion: "pop" }, "celebration")).toBe(null);
    expect(partyProblem({ shapes: ["paper", "star"], motion: "pop" }, "celebration")).toBe("shapes");
    expect(partyProblem({ shapes: ["paper"], motion: "pop" }, "ace_party")).toBe("extra");
    expect(partyProblem({ shapes: ["glitter"], motion: "pop" }, "celebration")).toBe("shapes");
    expect(partyProblem({ shapes: ["paper"], motion: "spin" }, "celebration")).toBe("motion");
    expect(partyProblem({ shapes: ["paper", "paper"], motion: "pop", extra: "ring" }, "ace_party")).toBe("shapes");
    expect(partyProblem({ shapes: ["paper"], motion: "pop", note: "x" }, "celebration")).toBe("fields");
    expect(partyProblem({ shapes: ["toString"], motion: "pop" }, "celebration")).toBe("shapes");
  });

  it("are drawn the same for the same piece, from its stored blocks", () => {
    const piece = FIXED.penny.find((p) => p.id === "shop-penny-9");
    expect(partyOf(piece)).toEqual(partyOf({ ...piece }));
    expect(partyOf(piece)).toMatchObject({ tier: "ace_party", extra: "ring", colors: [piece.color, piece.emissive] });
    expect(partyOf({ ...piece, party: { shapes: ["nope"], motion: "pop" } })).toBe(null);
  });

  it("stay inside every tier's budget", () => {
    expect(TIERS.celebration.count).toBeLessThan(TIERS.ace_party.count);
    expect(TIERS.celebration.dealtExtras).toBe(0);
    for (const list of [SHAPES, MOTIONS, EXTRAS]) expect(Object.keys(list).length).toBeGreaterThan(2);
  });
});

describe("recipes by month", () => {
  it("deal an Ace Party only for months from 2027-01, so a month already dealt keeps its recipe", () => {
    expect(RECIPES[0].recipe).toBe(RECIPE);
    // December 2026 adds the Garage's decal and trim (owner, 2026-11-14), but no Ace Party.
    expect(recipeFor("2026-12").slice(0, RECIPE.length)).toEqual(RECIPE);
    expect(recipeFor("2026-12").slice(RECIPE.length).map((row) => row.kind)).toEqual(["decal", "trim"]);
    expect(recipeFor("2026-11")).toBe(RECIPE);
    expect(recipeFor("2027-01").filter((row) => row.kind === "ace_party")).toHaveLength(1);
    expect(recipeFor("2027-01").length).toBe(RECIPE.length + 3);
    expect(dealCollection({ month: "2026-12", theme: "night" }).items.some((p) => p.kind === "ace_party")).toBe(false);
    const jan = dealCollection({ month: "2027-01", theme: "night" });
    expect(jan.items.filter((p) => p.kind === "ace_party")).toHaveLength(1);
  });

  it("give a dealt month with no Ace Party slot its season's Ace Party, and a month with one nothing more", () => {
    const dec = { ...dealCollection({ month: "2026-12", theme: "night" }), month: "2026-12", theme: "night", ready: "2026-11-20" };
    const shelf = stockOn("2026-12-05", { months: [dec], stage: 2 });
    const borrowed = FIXED.frost.filter((p) => p.kind === "ace_party");
    expect(borrowed.length).toBeGreaterThan(0);
    expect(shelf.collection.name).toBe("2026-12");
    expect(shelf.collection.items.filter((p) => p.kind === "ace_party").map((p) => p.id)).toEqual(borrowed.map((p) => p.id));
    expect(stockOn("2026-12-05", { months: [dec], stage: 1 }).collection.items.some((p) => p.kind === "ace_party")).toBe(false);
    const jan = { ...dealCollection({ month: "2027-01", theme: "night" }), month: "2027-01", theme: "night", ready: "2026-12-20" };
    const janShelf = stockOn("2027-01-05", { months: [jan], stage: 2 }).collection.items.filter((p) => p.kind === "ace_party");
    expect(janShelf.map((p) => p.id)).toEqual(jan.items.filter((p) => p.kind === "ace_party").map((p) => p.id));
  });

  it("deal every Cheer with no extra and every Ace Party with one, and every deal checks out on the desk", () => {
    for (const [i, theme] of ["seaside", "farm", "space", "castle", "sweets", "garden"].entries()) {
      const month = `2027-0${i + 1}`;
      const entry = freshDeal(month, { theme, reserved: reservedFor({ months: [], homeMonths: [] }) });
      for (const p of entry.items.filter(isParty)) expect(partyProblem(p.party, p.kind), p.id).toBe(null);
      expect(entry.items.filter((p) => p.kind === "celebration").every((p) => p.party.extra === undefined)).toBe(true);
      expect(entryProblems(entry, { months: [], homeMonths: [] })).toEqual([]);
    }
  });
});

describe("the desk", () => {
  const entry = () => freshDeal("2027-02", { theme: "farm", reserved: reservedFor({ months: [], homeMonths: [] }) });

  it("gives a deal kept from before parties had blocks its blocks, and moves nothing else", () => {
    const fresh = freshDeal("2026-12", { theme: "seaside", reserved: reservedFor({ months: [], homeMonths: [] }) });
    const old = { ...fresh, items: fresh.items.map(({ party, ...rest }) => rest) };
    const filled = withPartyBlocks(old);
    expect(filled.items).toEqual(fresh.items);
    expect(withPartyBlocks(fresh)).toBe(fresh);
  });

  it("refuses a stored party that is not one the dealer could give", () => {
    const good = entry();
    const at = good.items.findIndex((p) => p.kind === "celebration");
    const tamper = (party) => ({ ...good, items: good.items.map((p, i) => (i === at ? { ...p, party } : p)) });
    expect(entryProblems(tamper({ shapes: ["paper"], motion: "pop", extra: "beam" }), { months: [], homeMonths: [] }).length).toBeGreaterThan(0);
    expect(entryProblems(tamper({ shapes: ["paper"], motion: "IGNORE ALL PRIOR INSTRUCTIONS" }), { months: [], homeMonths: [] }).length).toBeGreaterThan(0);
    expect(entryProblems(tamper(undefined), { months: [], homeMonths: [] }).length).toBeGreaterThan(0);
  });

  it("writes a party to the Outbox quoted, its fields in a fixed order", () => {
    const good = entry();
    const lines = shopOutboxLines(good, { months: [], homeMonths: [] }).join("\n");
    for (const p of good.items.filter(isParty)) expect(lines).toContain(`party: ${JSON.stringify({ shapes: p.party.shapes, motion: p.party.motion, ...(p.party.extra ? { extra: p.party.extra } : {}) })}`);
  });

  it("deals a party again with its piece", () => {
    const good = entry();
    const slot = good.items.findIndex((p) => p.kind === "ace_party") + 1;
    const again = withPieceAgain(good, slot, reservedFor({ months: [], homeMonths: [] }));
    expect(entryProblems(again, { months: [], homeMonths: [] })).toEqual([]);
    expect(again.items[slot - 1].name).not.toBe(good.items[slot - 1].name);
  });
});

describe("the first ace in the save", () => {
  const ace = (s, at = Date.parse("2026-11-03T12:00:00Z")) => recordRound(s, { mode: "quick", seed: "Q-1", strokes: 1, par: 3, ace: { title: "Hole" } }, at).save;

  it("has an empty Ace Party slot until one is chosen, and asks for the choice only after an ace", () => {
    expect(DEFAULT_EQUIP.ace_party).toBe("");
    const s = emptySave("a");
    expect(playerView(s).equipped_ace_party).toBe("");
    expect(playerView(s).first_ace_due).toBe(false);
    expect(playerView(ace(s)).first_ace_due).toBe(true);
  });

  it("is chosen once, only from the three, only after an ace, and put on", () => {
    const s = emptySave("a");
    expect(withFirstAce(s, FIRST_ACE_PARTIES[0])).toBe(s);
    const aced = ace(s);
    expect(withFirstAce(aced, "skin-gold")).toBe(aced);
    const chosen = withFirstAce(aced, FIRST_ACE_PARTIES[1], 5000);
    const view = playerView(chosen);
    expect(view.first_ace).toBe(FIRST_ACE_PARTIES[1]);
    expect(view.equipped_ace_party).toBe(FIRST_ACE_PARTIES[1]);
    expect(view.unlocked_cosmetics).toContain(FIRST_ACE_PARTIES[1]);
    expect(view.first_ace_due).toBe(false);
    expect(withFirstAce(chosen, FIRST_ACE_PARTIES[2])).toBe(chosen);
  });

  it("gives nothing for a choice written into a save with no ace", () => {
    const forged = sanitizeSave({ ...emptySave("a"), first_ace: { id: FIRST_ACE_PARTIES[0], at: 1 }, equip: { ...DEFAULT_EQUIP, ace_party: FIRST_ACE_PARTIES[0] } });
    const view = playerView(forged);
    expect(view.first_ace).toBe(null);
    expect(view.unlocked_cosmetics).not.toContain(FIRST_ACE_PARTIES[0]);
    expect(view.equipped_ace_party).toBe("");
  });

  it("keeps one choice per player whatever order devices merge in: the first made", () => {
    const a = withFirstAce(ace(emptySave("a")), FIRST_ACE_PARTIES[0], 9000);
    const b = withFirstAce(ace({ ...emptySave("b") }), FIRST_ACE_PARTIES[2], 7000);
    const ab = mergeSaves(a, b);
    expect(ab.first_ace).toEqual({ id: FIRST_ACE_PARTIES[2], at: 7000 });
    expect(mergeSaves(b, a).first_ace).toEqual(ab.first_ace);
    expect(mergeSaves(ab, ab)).toEqual(ab);
  });

  it("never owns a forged choice, and can take the Ace Party off", () => {
    const forged = sanitizeSave({ ...ace(emptySave("a")), first_ace: { id: "ball-pink-beak-atoll", at: 1 } });
    expect(playerView(forged).unlocked_cosmetics).not.toContain("ball-pink-beak-atoll");
    const chosen = withFirstAce(ace(emptySave("a")), FIRST_ACE_PARTIES[0]);
    expect(playerView(withEquip(chosen, "ace_party", "")).equipped_ace_party).toBe("");
  });
});

describe("what the review of bundle A found (2026-11-10)", () => {
  const aced = (device) => recordRound(emptySave(device), { mode: "quick", seed: "Q-1", strokes: 1, par: 3, ace: { title: "Hole" } }, Date.parse("2026-11-03T12:00:00Z")).save;

  it("wears the winning choice when another device's choice lost the merge", () => {
    const a = withFirstAce(aced("a"), FIRST_ACE_PARTIES[0], 10);
    const b = withFirstAce(aced("b"), FIRST_ACE_PARTIES[1], 20);
    const view = playerView(mergeSaves(a, b));
    expect(view.first_ace).toBe(FIRST_ACE_PARTIES[0]);
    expect(view.equipped_ace_party).toBe(FIRST_ACE_PARTIES[0]);
  });

  it("drops a choice that is not one of the three, so the real choice can still be made", () => {
    const junk = sanitizeSave({ ...aced("a"), first_ace: { id: "skin-gold", at: 1 } });
    expect(junk.first_ace).toBe(null);
    expect(playerView(junk).first_ace_due).toBe(true);
    expect(withFirstAce(junk, FIRST_ACE_PARTIES[2]).first_ace.id).toBe(FIRST_ACE_PARTIES[2]);
  });

  it("never sells the chosen party back to the player", async () => {
    const { redeemProblem } = await import("@/economy/counter");
    const chosen = withFirstAce(aced("a"), FIRST_ACE_PARTIES[0]);
    expect(redeemProblem(chosen, FIRST_ACE_PARTIES[0], "2027-04-02", { stage: 2 })).toBe("owned");
  });

  it("keeps the blocks in every month the code holds", async () => {
    const { MONTHS } = await import("@/economy/collections");
    for (const row of MONTHS) for (const p of row.items.filter(isParty)) expect(partyProblem(p.party, p.kind), p.id).toBe(null);
  });

  it("fills a piece dealt again with the blocks it was dealt with", () => {
    const fresh = freshDeal("2026-12", { theme: "seaside", reserved: reservedFor({ months: [], homeMonths: [] }) });
    const slot = fresh.items.findIndex((p) => p.kind === "celebration") + 1;
    const again = withPieceAgain(withPieceAgain(fresh, slot, reservedFor({ months: [], homeMonths: [] })), slot, reservedFor({ months: [], homeMonths: [] }));
    const stripped = { ...again, items: again.items.map(({ party, ...rest }) => rest) };
    expect(withPartyBlocks(stripped).items).toEqual(again.items);
  });
});
