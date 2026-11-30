// The card in one place (docs/design/m3a-ground.md 2.1): dispensations change the card, never the ball, and only the card
// says whether a round is an ace or an Ace on Appeal. With nothing waived, every output is today's.
import { describe, expect, it } from "vitest";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { coinsForResult } from "@/economy/sources";
import { resultKind } from "@/lib/holes";
import { cleanWaived, scoreCard, settleRound } from "@/lib/round";
import { emptySave } from "@/lib/save";
import { emptyProgress } from "@/lib/world-progress";

const T0 = Date.parse("2026-11-06T18:00:00.000Z");

describe("the card", () => {
  it.each([
    ["nothing waived", { swung: 3 }, { card: 3, ace: false, appeal: false }],
    ["a hole in one", { swung: 1 }, { card: 1, ace: true, appeal: false }],
    ["a Mulligan on swing 1, then holed", { swung: 2, waived: [{ kind: "mulligan" }] }, { card: 1, ace: false, appeal: true }],
    ["a Mulligan that took a water penalty", { swung: 4, penalties: 1, waived: [{ kind: "mulligan", penalty: 1 }] }, { card: 2, ace: false, appeal: false }],
    ["a gimme after one swing", { swung: 1, waived: [{ kind: "gimme" }] }, { card: 2, ace: false, appeal: false }],
    ["Water Wings, holed with the second swing", { swung: 3, penalties: 1, waived: [{ kind: "wings" }] }, { card: 2, ace: false, appeal: false }],
    ["Preferred Lie changes nothing on the card", { swung: 3, waived: [{ kind: "lie" }] }, { card: 3, ace: false, appeal: false }],
  ])("%s", (_, input, expected) => {
    expect(scoreCard(input)).toMatchObject(expected);
  });

  it("never goes below one, and ignores entries it does not know", () => {
    expect(scoreCard({ swung: 1, waived: [{ kind: "mulligan" }, { kind: "mulligan" }] }).card).toBe(1);
    expect(cleanWaived([{ kind: "teleport" }, null, { kind: "lie", extra: 1 }, { kind: "mulligan", penalty: 99 }])).toEqual([{ kind: "lie" }, { kind: "mulligan", penalty: 3 }]);
  });
});

describe("an Ace on Appeal is never an ace", () => {
  const hole = { name: "Test", seed: "2026-11-06", par: 3 };
  const calendar = getDeterministicCalendar(new Date(T0));
  const round = (strokes, waived) => settleRound({ mode: "daily", hole, strokes, par: 3, seed: hole.seed, obstaclesHit: 0, waived, calendar, province: "fondant-hills", save: emptySave("d"), worldProgress: emptyProgress(), now: T0 });

  it("has no plaque, no ace counted, no ace coins, and is announced as an appeal", () => {
    const appeal = round(2, [{ kind: "mulligan" }]);
    const ace = round(1, []);
    expect(appeal.result.kind).toBe("Appeal");
    expect(appeal.result.strokes).toBe(1);
    expect(appeal.save.aces).toEqual([]);
    expect(Object.values(appeal.save.devices).every((block) => !block.aces)).toBe(true);
    expect(ace.save.aces).toHaveLength(1);
    expect(appeal.coins).toBe(coinsForResult(1, 3, calendar.specialEvent.coinMultiplier, "daily", false, false));
    expect(appeal.coins).toBeLessThan(ace.coins);
    // Its stamp has a moment before the sheet, calm or not; a plain round's sheet is as quick as ever.
    expect(appeal.sheetDelay).toBe(1800);
    expect(appeal.facts[0].data).toMatchObject({ result: "Appeal", card: 1, waived: 1, appeal: true, ace: false, swung: 2 });
    // The best keeps how many dispensations changed it (the Post Office's link carries it); a clean card has none.
    expect(appeal.save.results[hole.seed]).toMatchObject({ best: 1, d: 1 });
    expect(ace.save.results[hole.seed]).not.toHaveProperty("d");
  });

  it("with nothing waived, the round settles exactly as it did", () => {
    const today = round(3, undefined);
    const empty = round(3, []);
    expect(empty).toEqual(today);
    expect(today.result.waived).toBeUndefined();
    expect(today.facts[0].data.card).toBeUndefined();
  });

  it("announces a card by its own kind", () => {
    expect(resultKind(1, 3)).toBe("Ace");
    expect(resultKind(1, 3, { ace: false, appeal: true })).toBe("Appeal");
    expect(resultKind(2, 3, { ace: false })).toBe("Birdie");
  });
});

describe("the card while the hole is played", () => {
  it("counts down to 0 after a Mulligan on the first swing, never below; finished, it is at least 1", async () => {
    const { cardSoFar } = await import("@/lib/round");
    expect(cardSoFar({ swung: 1, waived: [{ kind: "mulligan", penalty: 0 }] })).toBe(0);
    expect(cardSoFar({ swung: 3, waived: [{ kind: "wings" }] })).toBe(2);
    expect(cardSoFar({ swung: 2, waived: [] })).toBe(2);
    expect(scoreCard({ swung: 1, waived: [{ kind: "mulligan", penalty: 0 }] }).card).toBe(1);
  });
});

describe("Water Wings' stroke on the card", () => {
  it("is kept with the entry, so a Mulligan of that stroke never strikes its penalty twice", async () => {
    const { mulliganPenalty } = await import("@/rpg/permits/dispensations");
    expect(cleanWaived([{ kind: "wings", stroke: 2 }, { kind: "wings", stroke: "x" }, { kind: "wings", stroke: 99 }])).toEqual([{ kind: "wings", stroke: 2 }, { kind: "wings" }, { kind: "wings" }]);
    const waived = cleanWaived([{ kind: "wings", stroke: 2 }]);
    expect(mulliganPenalty({ stroke: 2, penalty: 1 }, waived)).toBe(0);
    expect(mulliganPenalty({ stroke: 3, penalty: 1 }, waived)).toBe(1);
    expect(mulliganPenalty({ stroke: 2, penalty: 1 }, [])).toBe(1);
    expect(scoreCard({ swung: 3, waived: [...waived, { kind: "mulligan", penalty: 0 }] }).card).toBe(1);
  });
});

