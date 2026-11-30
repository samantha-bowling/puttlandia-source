import { describe, expect, it } from "vitest";
import { canMarkCard, emptySave, markCard, mergeSaves, playerView, recordRound, sanitizeSave } from "@/lib/save";

// Marking the card (owner, 2026-11-14): nothing caps a hole, but a player can leave one with the strokes taken so far
// on the card, to come back and beat. A mark earns nothing and is not a result; sinking the hole replaces it.

const T0 = Date.parse("2026-11-14T18:00:00.000Z");
const DAILY = { mode: "daily", seed: "DAILY-2026-11-14", par: 4 };

describe("marking the card", () => {
  it("opens at par plus two, never in practice or on a hole without a card", () => {
    expect(canMarkCard({ ...DAILY, strokes: 5 })).toBe(false);
    expect(canMarkCard({ ...DAILY, strokes: 6 })).toBe(true);
    expect(canMarkCard({ ...DAILY, strokes: 9, practice: true })).toBe(false);
    for (const mode of ["entry", "draft", "testpack"]) expect(canMarkCard({ ...DAILY, mode, strokes: 9 })).toBe(false);
    for (const mode of ["weekly", "remix", "duel", "friend", "custom", "quick", "world"]) expect(canMarkCard({ ...DAILY, mode, strokes: 9 })).toBe(true);
  });

  it("marks the strokes taken, earns nothing, and leaves the hole unplayed", () => {
    const before = emptySave("a");
    const after = markCard(before, { ...DAILY, strokes: 12 }, T0);
    expect(after.marks).toEqual({ "DAILY-2026-11-14": { left: 12, par: 4, day: "2026-11-14", mode: "daily" } });
    expect(after.results).toEqual({});
    expect(after.days).toEqual([]);
    expect(after.stamps).toEqual([]);
    expect(after.devices).toEqual(before.devices);
    expect(playerView(after).marks["DAILY-2026-11-14"].left).toBe(12);
    expect(playerView(after).results["DAILY-2026-11-14"]).toBeUndefined();
  });

  it("keeps the lower mark, and keeps a true number past a result's 50", () => {
    let save = markCard(emptySave("a"), { ...DAILY, strokes: 12 }, T0);
    expect(markCard(save, { ...DAILY, strokes: 14 }, T0)).toBe(save);
    save = markCard(save, { ...DAILY, strokes: 8 }, T0);
    expect(save.marks[DAILY.seed].left).toBe(8);
    expect(markCard(emptySave("a"), { ...DAILY, strokes: 73 }, T0).marks[DAILY.seed].left).toBe(73);
  });

  it("is replaced when the hole goes in, and never marks a finished hole", () => {
    const marked = markCard(emptySave("a"), { ...DAILY, strokes: 12 }, T0);
    const finished = recordRound(marked, { ...DAILY, strokes: 7 }, T0).save;
    expect(finished.marks).toEqual({});
    expect(finished.results[DAILY.seed].best).toBe(7);
    expect(markCard(finished, { ...DAILY, strokes: 15 }, T0)).toBe(finished);
    // A world hole has no result row, but its finish clears its mark too.
    const world = { mode: "world", seed: "WORLD-fondant-hills:0-1", par: 2 };
    const worldMarked = markCard(emptySave("a"), { ...world, strokes: 9 }, T0);
    expect(recordRound(worldMarked, { ...world, strokes: 3 }, T0).save.marks).toEqual({});
  });

  it("is cleaned from outside: bad rows dropped, finished holes unmarked, the newest kept", () => {
    const raw = {
      ...emptySave("a"),
      results: { "DAILY-2026-11-13": { best: 4, par: 4, day: "2026-11-13", mode: "daily" } },
      marks: {
        "DAILY-2026-11-13": { left: 9, par: 4, day: "2026-11-13", mode: "daily" },
        "DAILY-2026-11-14": { left: 12, par: 4, day: "2026-11-14", mode: "daily" },
        "bad seed!": { left: 9, par: 4, day: "2026-11-14", mode: "daily" },
        "QUICK-a-1": { left: 0, par: 3, day: "2026-11-14", mode: "quick" },
        "QUICK-a-2": { left: 9, par: 3, day: "not a day", mode: "quick" },
        "QUICK-a-3": { left: 9, par: 3, day: "2026-11-14", mode: "entry" },
        __proto__: { left: 9 },
      },
    };
    expect(Object.keys(sanitizeSave(raw).marks)).toEqual(["DAILY-2026-11-14"]);
    const many = { ...emptySave("a"), marks: {} };
    for (let i = 0; i < 80; i++) many.marks[`QUICK-a-${i}`] = { left: 9, par: 3, day: `2026-${String(1 + (i % 12)).padStart(2, "0")}-10`, mode: "quick" };
    expect(Object.keys(sanitizeSave(many).marks)).toHaveLength(60);
  });

  it("merges to the lower mark, and to none once either copy finished the hole", () => {
    const phone = markCard(emptySave("phone"), { ...DAILY, strokes: 12 }, T0);
    const laptop = markCard(emptySave("laptop"), { ...DAILY, strokes: 9 }, T0);
    expect(mergeSaves(phone, laptop).marks[DAILY.seed].left).toBe(9);
    expect(mergeSaves(laptop, phone).marks[DAILY.seed].left).toBe(9);
    const sunk = recordRound(emptySave("laptop"), { ...DAILY, strokes: 6 }, T0).save;
    expect(mergeSaves(phone, sunk).marks).toEqual({});
    expect(mergeSaves(sunk, phone).marks).toEqual({});
  });
});
