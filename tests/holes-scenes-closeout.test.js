import { describe, expect, it } from "vitest";
import { QUESTS } from "@/rpg/quests/data";
import { canResume, docketOf, resume, setAside, startGiven } from "@/rpg/quests/engine";

// Step 3 of the mobile review's close-out (2026-11-20): holes, scenes and dialogs.
const defs = (id) => QUESTS.find((quest) => quest.id === id);
const given = QUESTS.filter((quest) => quest.start === "given");
const done = { s: 99, step: "", n: 0, at: "2026-11-18", done: "2026-11-19", cast: {}, c: {}, thanked: true, aside: false };
const FOLDS = ["fold-flamingos", "fold-gazette", "fold-numbers", "fold-pie"];
const openFolds = (quests) => Object.entries(quests).filter(([id, entry]) => FOLDS.includes(id) && !entry.done && !entry.aside).map(([id]) => id);

describe("Inspector Fold's interludes take turns on the Docket (decision 3)", () => {
  it("are one series", () => {
    for (const id of FOLDS) expect(defs(id).series).toBe("fold");
  });

  it("open one at a time, however many chapters are done, and the next once it is read", () => {
    let quests = { prologue: done, atoll: done, fondant: done, canton: done, dairy: done };
    quests = startGiven(quests, given, { day: "2026-11-20" }).quests;
    expect(openFolds(quests)).toEqual(["fold-flamingos"]);
    // A second tick begins nothing more.
    expect(openFolds(startGiven(quests, given, { day: "2026-11-20" }).quests)).toEqual(["fold-flamingos"]);
    const seen = [];
    for (let i = 0; i < 4; i++) {
      const [open] = openFolds(quests);
      seen.push(open);
      quests = startGiven({ ...quests, [open]: { ...quests[open], done: "2026-11-20" } }, given, { day: "2026-11-20" }).quests;
    }
    expect(seen).toEqual(FOLDS);
    expect(openFolds(quests)).toEqual([]);
    // Only one Fold card on the Docket at any time.
    let docket = startGiven({ prologue: done, atoll: done, fondant: done }, given, { day: "2026-11-20" }).quests;
    expect(docketOf(docket, defs).filter((entry) => entry.title === "vo1FoldTitle")).toHaveLength(1);
  });

  it("set aside all but the oldest of a record that already has several open, to be taken up in turn", () => {
    const open = (at) => ({ s: 0, step: "visit", n: 0, at, done: "", cast: {}, c: {}, thanked: false, aside: false });
    const before = { prologue: done, atoll: done, fondant: done, canton: done, "fold-gazette": open("2026-11-18"), "fold-flamingos": open("2026-11-19"), "fold-numbers": open("2026-11-18") };
    const after = startGiven(before, given, { day: "2026-11-20" }).quests;
    expect(openFolds(after)).toEqual(["fold-gazette"]);
    expect(after["fold-numbers"].aside).toBe(true);
    expect(after["fold-flamingos"].aside).toBe(true);
    expect(after["fold-numbers"].s).toBe(0);
  });

  it("let the next begin when one is set aside, and keep the first aside until that one is done", () => {
    let quests = startGiven({ prologue: done, atoll: done, fondant: done }, given, { day: "2026-11-20" }).quests;
    quests = setAside(quests, defs("fold-flamingos"));
    quests = startGiven(quests, given, { day: "2026-11-20" }).quests;
    expect(openFolds(quests)).toEqual(["fold-gazette"]);
    expect(canResume(quests, defs("fold-flamingos"), defs)).toBe(false);
    expect(resume(quests, defs("fold-flamingos"), defs)).toBe(quests);
    quests = { ...quests, "fold-gazette": { ...quests["fold-gazette"], done: "2026-11-20" } };
    expect(canResume(quests, defs("fold-flamingos"), defs)).toBe(true);
    expect(openFolds(resume(quests, defs("fold-flamingos"), defs))).toEqual(["fold-flamingos"]);
  });
});

describe("a scene card redrawn mid-visit keeps its place (the iPad crossing 1024px)", async () => {
  const { holdVisit, parkVisit, peekParked, takeParked, visitSlots, PARK_GRACE_MS } = await import("@/lib/scene-visit");
  const { vi } = await import("vitest");

  it("is left for a moment with its hold, and taken back whole", () => {
    vi.useFakeTimers();
    try {
      const slot = "business.scene.town.records";
      const release = holdVisit(slot);
      const progress = { at: { id: "prologue|book", line: 2 }, reply: null, started: true };
      parkVisit(slot, progress, release);
      expect(peekParked(slot)).toEqual(progress);
      vi.advanceTimersByTime(PARK_GRACE_MS - 50);
      expect(visitSlots()).toEqual([slot]);
      const taken = takeParked(slot);
      expect(taken.progress).toEqual(progress);
      expect(peekParked(slot)).toBeNull();
      vi.advanceTimersByTime(PARK_GRACE_MS * 2);
      // Taken back: the hold is the new card's, still held.
      expect(visitSlots()).toEqual([slot]);
      taken.release();
      expect(visitSlots()).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("lets go once the moment is up, so a dialog really closed starts its scene over", () => {
    vi.useFakeTimers();
    try {
      const slot = "business.scene.town.post";
      parkVisit(slot, { started: true }, holdVisit(slot));
      vi.advanceTimersByTime(PARK_GRACE_MS + 1);
      expect(visitSlots()).toEqual([]);
      expect(takeParked(slot)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
