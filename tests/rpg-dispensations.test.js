import { describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { chargesUsed, mergeSaves, sanitizeSave, withCharge, withPurchase } from "@/lib/save";
import { scoreCard } from "@/lib/round";
import { catalogueItem } from "@/economy/catalogue";
import { DISPENSATION_ITEMS } from "@/economy/ministry-items";
import { DISPENSATIONS, FIRST_CHOICES, PERMITS, buyProblem, carriedOf, issue, priceOfPermit } from "@/rpg/permits/index";
import {
  GIMME_REACH, allowance, carriedDispensations, chargesLeft, mulliganPenalty, offersNow, permitOfKind, waivedEntry, wingsApply, worksOn,
} from "@/rpg/permits/dispensations";

// Milestone 3, step 3.4: the dispensations' rules (src/rpg/permits/dispensations.js) and the day's charges in the
// device block (src/lib/save.js, `withCharge`).

const DAY = "2026-12-01";
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ...over });
const rich = () => sanitizeSave({ devices: { a: { coins: 5000, holes: 200 } } }, "a");
const bought = (ids, save = rich()) => ids.reduce((s, id, i) => withPurchase(s, { key: PERMITS[id].item, price: priceOfPermit(id) }, Date.parse(`${DAY}T10:00:0${i}Z`)), save);

describe("dispensations in the economy", () => {
  it("are permits in the Catalogue: 300 each, Preferred Lie 500, opening at Grades 1, 4, 7 and 9", () => {
    expect(DISPENSATION_ITEMS.map((row) => row.permit)).toEqual(DISPENSATIONS);
    for (const row of DISPENSATION_ITEMS) expect(catalogueItem(row.id)).toMatchObject({ kind: "permit", source: "ministry" });
    expect(DISPENSATIONS.map(priceOfPermit)).toEqual([300, 300, 300, 500]);
    expect(DISPENSATIONS.map((id) => PERMITS[id].kind)).toEqual(["dispensation", "dispensation", "dispensation", "dispensation"]);
    const state = playing();
    expect(buyProblem(state, rich(), "mulligan-voucher", { progress: { grade: 1 }, today: DAY })).toBeNull();
    expect(buyProblem(state, rich(), "water-wings", { progress: { grade: 3 }, today: DAY })).toBe("locked");
    expect(buyProblem(state, rich(), "water-wings", { progress: { grade: 4 }, today: DAY })).toBeNull();
    expect(buyProblem(state, rich(), "gimme-ribbon", { progress: { grade: 6 }, today: DAY })).toBe("locked");
    expect(buyProblem(state, rich(), "preferred-lie", { progress: { grade: 8 }, today: DAY })).toBe("locked");
    expect(buyProblem(state, rich(), "preferred-lie", { progress: { grade: 9 }, today: DAY })).toBeNull();
  });

  it("are never the first, free permit", () => {
    for (const id of DISPENSATIONS) expect(FIRST_CHOICES).not.toContain(id);
  });

  it("take a wallet sleeve like any permit", () => {
    const save = bought(["mulligan-voucher", "water-wings"]);
    let state = issue(playing(), save, "mulligan-voucher", { today: DAY, seed: "s", now: 1, progress: { grade: 4 } });
    state = issue(state, save, "water-wings", { today: DAY, seed: "s", now: 2, progress: { grade: 4 } });
    expect(carriedOf(state, save, { grade: 4 })).toEqual(["mulligan-voucher", "water-wings"]);
    expect(carriedOf(state, save, { grade: 1 })).toEqual(["mulligan-voucher"]);
  });
});

describe("the day's charges", () => {
  it("are one a day, two from Grade 10, three from Grade 20", () => {
    expect(allowance({ grade: 1 })).toBe(1);
    expect(allowance({ grade: 10 })).toBe(2);
    expect(allowance({ grade: 20 })).toBe(3);
  });

  it("are counted per device under the permit and the day, keeping only the day being written", () => {
    let save = rich();
    save = withCharge(save, "mulligan-voucher", "2026-11-30");
    save = withCharge(save, "mulligan-voucher", DAY);
    save = withCharge(save, "gimme-ribbon", DAY);
    save = withCharge(save, "mulligan-voucher", DAY);
    expect(save.devices.a.charges).toEqual({ "mulligan-voucher:2026-12-01": 2, "gimme-ribbon:2026-12-01": 1 });
    expect(chargesUsed(save, "mulligan-voucher", DAY)).toBe(2);
    expect(chargesUsed(save, "mulligan-voucher", "2026-11-30")).toBe(0);
    expect(withCharge(save, "Mulligan|x", DAY)).toBe(save);
    expect(withCharge(save, "mulligan-voucher", "today")).toBe(save);
  });

  it("survive a clean and a merge, and are summed over devices", () => {
    const a = withCharge(sanitizeSave({}, "a"), "mulligan-voucher", DAY);
    const b = withCharge(sanitizeSave({}, "b"), "mulligan-voucher", DAY);
    const merged = mergeSaves(a, b);
    expect(chargesUsed(merged, "mulligan-voucher", DAY)).toBe(2);
    expect(chargesUsed(sanitizeSave(JSON.parse(JSON.stringify(merged)), "a"), "mulligan-voucher", DAY)).toBe(2);
    expect(chargesLeft(merged, "mulligan-voucher", { progress: { grade: 10 }, today: DAY })).toBe(0);
    expect(chargesLeft(merged, "mulligan-voucher", { progress: { grade: 20 }, today: DAY })).toBe(1);
    expect(chargesLeft(merged, "mulligan-voucher", { progress: { grade: 1 }, today: "2026-12-02" })).toBe(1);
    expect(chargesLeft(merged, "spirit-level", { progress: { grade: 20 }, today: DAY })).toBe(0);
  });
});

describe("where and when they can be used", () => {
  it("work on every hole that counts, never the entry hole, the tester pack, a draft or practice", () => {
    for (const mode of ["daily", "weekly", "remix", "duel", "custom", "world", "quick"]) expect(worksOn({ mode })).toBe(true);
    for (const mode of ["entry", "testpack", "draft", "", undefined]) expect(worksOn({ mode })).toBe(false);
    expect(worksOn({ mode: "daily", practice: true })).toBe(false);
  });

  const carried = [
    { id: "mulligan-voucher", kind: "mulligan", left: 1 },
    { id: "gimme-ribbon", kind: "gimme", left: 1 },
    { id: "preferred-lie", kind: "lie", left: 1 },
    { id: "water-wings", kind: "wings", left: 1 },
  ];
  const table = { swung: 3, atRest: true, canTakeBack: true, ball: { x: 0, z: 0.6 }, cup: { x: 0, z: 0 } };

  it("are offered with the ball at rest after a stroke: never Water Wings, the Gimme within 0.9 m", () => {
    expect(offersNow(carried, table)).toEqual([
      { id: "mulligan-voucher", kind: "mulligan", stroke: 3 },
      { id: "gimme-ribbon", kind: "gimme", m: 0.6 },
      { id: "preferred-lie", kind: "lie" },
    ]);
    expect(offersNow(carried, { ...table, ball: { x: 0, z: GIMME_REACH + 0.05 } }).map((o) => o.kind)).toEqual(["mulligan", "lie"]);
    expect(offersNow(carried, { ...table, canTakeBack: false }).map((o) => o.kind)).toEqual(["gimme", "lie"]);
    // The Mulligan names the stroke as the card numbers it (the round's lastStroke), not the engine's count.
    expect(offersNow(carried, { ...table, stroke: 2 })[0]).toEqual({ id: "mulligan-voucher", kind: "mulligan", stroke: 2 });
    expect(offersNow(carried, { ...table, atRest: false })).toEqual([]);
    expect(offersNow(carried, { ...table, swung: 0 })).toEqual([]);
    expect(offersNow(carried.map((one) => ({ ...one, left: 0 })), table)).toEqual([]);
  });

  it("let Water Wings waive the first water penalty only, while it has a charge", () => {
    expect(wingsApply(carried, [])).toBe(true);
    expect(wingsApply(carried, [{ kind: "wings" }])).toBe(false);
    expect(wingsApply(carried.map((one) => ({ ...one, left: 0 })), [])).toBe(false);
    expect(wingsApply(carried.filter((one) => one.kind !== "wings"), [])).toBe(false);
  });

  it("read the carried ones with their charges left", () => {
    const save = bought(["mulligan-voucher"]);
    const state = issue(playing(), save, "mulligan-voucher", { today: DAY, seed: "s", now: 1, progress: { grade: 1 } });
    const used = withCharge(save, "mulligan-voucher", DAY);
    expect(carriedDispensations(state, save, { progress: { grade: 1 }, today: DAY })).toEqual([{ id: "mulligan-voucher", kind: "mulligan", left: 1, of: 1 }]);
    expect(carriedDispensations(state, used, { progress: { grade: 1 }, today: DAY })[0].left).toBe(0);
  });
});

describe("what each writes on the card", () => {
  it("adds the entry scoreCard reads", () => {
    expect(waivedEntry("mulligan-voucher", { penalty: 1 })).toEqual({ kind: "mulligan", penalty: 1 });
    expect(waivedEntry("water-wings")).toEqual({ kind: "wings" });
    expect(waivedEntry("water-wings", { stroke: 3 })).toEqual({ kind: "wings", stroke: 3 });
    expect(waivedEntry("spirit-level")).toBeNull();
    expect(permitOfKind("gimme")).toBe("gimme-ribbon");
    // A Mulligan on swing 1, then holed with the second: Ace on Appeal, never an ace.
    expect(scoreCard({ swung: 2, waived: [waivedEntry("mulligan-voucher")] })).toMatchObject({ card: 1, ace: false, appeal: true });
    // A gimme after one swing: 2 on the card, no ace.
    expect(scoreCard({ swung: 1, waived: [waivedEntry("gimme-ribbon")] })).toMatchObject({ card: 2, ace: false, appeal: false });
    // Water Wings, then holed with the second swing: 2 (the penalty counted as a swing in the engine is waived).
    expect(scoreCard({ swung: 3, waived: [waivedEntry("water-wings")] })).toMatchObject({ card: 2 });
  });

  it("never strike a water penalty off twice: Water Wings, then a Mulligan of the same stroke", () => {
    // Swing 1 fine; swing 2 into the water (penalty: 3 counted), Water Wings waives it; then stroke 2 is taken back.
    const back = { stroke: 2, penalty: 1 };
    const waived = [waivedEntry("water-wings"), waivedEntry("mulligan-voucher", { penalty: mulliganPenalty(back, 2) })];
    expect(mulliganPenalty(back, 2)).toBe(0);
    expect(scoreCard({ swung: 3, waived }).card).toBe(1);
    // Without the wings on that stroke, the stroke and its penalty both go.
    expect(mulliganPenalty(back, null)).toBe(1);
    expect(mulliganPenalty({ stroke: 3, penalty: 1 }, 2)).toBe(1);
  });
});
