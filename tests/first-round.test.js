import { describe, expect, it } from "vitest";
import {
  FIRST_ROUND_ACTS,
  actRoute,
  afterPapers,
  firstRoundOf,
  firstRoundOpens,
  firstRoundState,
  interludeBeats,
  roundActOf,
  roundCoins,
  roundStars,
} from "@/lib/first-round";
import { isFirstDay } from "@/lib/front-door";
import { worldHoleOpen, worldState } from "@/lib/world";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { emptySave, recordRound } from "@/lib/save";

// The first round (owner, 2026-11-28): the entry hole, then fondant-hills:2 and :3 at tier 1, back to back. Whether a
// player is in it is read from the save and the map's progress; nothing is stored for it.
const TWO = "fondant-hills:2";
const THREE = "fondant-hills:3";
const NOW = new Date("2026-11-28T12:00:00Z");
const TODAY = "2026-11-28";
const played = (progress, poi, strokes = 2, tier = 1) => recordResult(progress, poi, tier, strokes, 2).progress;

describe("the first round's acts", () => {
  it("are the entry hole, then The Bottleneck and The Tax Funnel's places at tier 1", () => {
    expect(FIRST_ROUND_ACTS.map((act) => act.poi || "entry")).toEqual(["entry", TWO, THREE]);
    expect(FIRST_ROUND_ACTS.slice(1).every((act) => act.tier === 1)).toBe(true);
  });
});

describe("firstRoundState", () => {
  it("is not under way before anything is played", () => {
    expect(firstRoundState({ holes: 0, results: {}, progress: emptyProgress() })).toMatchObject({ own: false, active: false, complete: false, nextAct: null });
  });

  it("is under way after the entry hole, with Act II next", () => {
    expect(firstRoundState({ holes: 1, results: {}, progress: emptyProgress() })).toMatchObject({ own: true, active: true, nextAct: 2 });
  });

  it("goes on to Act III after Act II, and is complete after Act III", () => {
    const two = played(emptyProgress(), TWO);
    expect(firstRoundState({ holes: 2, results: {}, progress: two })).toMatchObject({ active: true, nextAct: 3 });
    const three = played(two, THREE, 1);
    const state = firstRoundState({ holes: 3, results: {}, progress: three });
    expect(state).toMatchObject({ own: true, active: false, complete: true, nextAct: null });
    expect(state.acts.map((act) => act.played)).toEqual([true, true, true]);
    expect(roundStars(state)).toBe(2 + 3);
  });

  it("counts a second go at an act as part of the round (Play again)", () => {
    const twice = played(played(emptyProgress(), TWO, 3), TWO, 2);
    expect(firstRoundState({ holes: 3, results: {}, progress: twice })).toMatchObject({ active: true, nextAct: 3 });
  });

  it("never pulls in a player with anything else played", () => {
    const base = { holes: 1, results: {}, progress: emptyProgress() };
    // Today's hole, a week's, a challenge or a built hole: they file a result.
    expect(firstRoundState({ ...base, holes: 2, results: { "DAILY-2026-11-28": { best: 3, par: 3, day: "2026-11-28", mode: "daily" } } }).own).toBe(false);
    // Another place on the map, or another tier.
    expect(firstRoundState({ ...base, holes: 2, progress: played(emptyProgress(), "fondant-hills:0") }).own).toBe(false);
    expect(firstRoundState({ ...base, holes: 3, progress: played(played(emptyProgress(), TWO), TWO, 2, 2) }).own).toBe(false);
    // An Encore played.
    expect(firstRoundState({ ...base, progress: { ...emptyProgress(), encore: { [TWO]: { t: 4, b: 3, n: 1 } } } }).own).toBe(false);
    // Quick play (or anything else counted and not filed): more holes than the round accounts for.
    expect(firstRoundState({ ...base, holes: 2 }).own).toBe(false);
    expect(firstRoundState({ ...base, holes: 3, progress: played(emptyProgress(), TWO) }).own).toBe(false);
    // Act III without Act II (from an older map), and a returning player's big history.
    expect(firstRoundState({ ...base, holes: 2, progress: played(emptyProgress(), THREE) }).own).toBe(false);
    expect(firstRoundState({ ...base, holes: 40 }).own).toBe(false);
  });

  it("reads a whole save, as the screens hand it", () => {
    const fresh = emptySave();
    expect(firstRoundOf(fresh, emptyProgress(), TODAY).active).toBe(false);
    const entry = recordRound(fresh, { mode: "entry", seed: "ENTRY-GRAND-OLD-HOLE", strokes: 1, par: 2 }, NOW.getTime()).save;
    expect(firstRoundOf(entry, emptyProgress(), TODAY)).toMatchObject({ active: true, nextAct: 2 });
    const daily = recordRound(entry, { mode: "daily", seed: "DAILY-2026-11-28", strokes: 3, par: 3 }, NOW.getTime()).save;
    expect(firstRoundOf(daily, emptyProgress(), TODAY).own).toBe(false);
  });
});

describe("who the round is for (review of 2026-11-28, finding 3)", () => {
  const base = { holes: 1, results: {}, progress: emptyProgress(), today: TODAY };

  it("is under way for a player whose first day played is today or yesterday", () => {
    expect(firstRoundState({ ...base, days: [TODAY] })).toMatchObject({ own: true, active: true, nextAct: 2 });
    expect(firstRoundState({ ...base, days: ["2026-11-27", TODAY] }).active).toBe(true);
    // Act II played yesterday, Act III still to come today.
    expect(firstRoundState({ ...base, holes: 2, days: ["2026-11-27"], progress: played(emptyProgress(), TWO) })).toMatchObject({ active: true, nextAct: 3 });
  });

  it("never pulls in a returning player whose only hole is an old go at the entry hole", () => {
    const old = firstRoundState({ ...base, days: ["2026-11-02"] });
    expect(old.active).toBe(false);
    expect(old.nextAct).toBe(null);
    expect(roundActOf(old, TWO, 1)).toBe(null);
    expect(firstRoundOpens(old)).toEqual([]);
    expect(afterPapers(old)).toEqual({ to: "/", search: undefined });
    // The earliest day decides, in whatever order the list comes.
    expect(firstRoundState({ ...base, days: [TODAY, "2026-11-20"] }).active).toBe(false);
    // Two days ago is not yesterday.
    expect(firstRoundState({ ...base, days: ["2026-11-26"] }).active).toBe(false);
  });

  it("reads the first day from a whole save, on the day it is asked about", () => {
    const entry = recordRound(emptySave(), { mode: "entry", seed: "ENTRY-GRAND-OLD-HOLE", strokes: 3, par: 2 }, NOW.getTime()).save;
    expect(firstRoundOf(entry, emptyProgress(), "2026-11-29").active).toBe(true);
    expect(firstRoundOf(entry, emptyProgress(), "2026-11-30").active).toBe(false);
  });
});

describe("where the round goes", () => {
  it("knows which act a hole is, and only in order", () => {
    const start = firstRoundState({ holes: 1, results: {}, progress: emptyProgress() });
    expect(roundActOf(start, TWO, 1)).toBe(2);
    expect(roundActOf(start, THREE, 1)).toBe(null);
    expect(roundActOf(start, TWO, 2)).toBe(null);
    expect(roundActOf(start, "fondant-hills:0", 1)).toBe(null);
    const two = firstRoundState({ holes: 2, results: {}, progress: played(emptyProgress(), TWO) });
    expect(roundActOf(two, THREE, 1)).toBe(3);
    expect(roundActOf(two, TWO, 1)).toBe(2);
    const done = firstRoundState({ holes: 3, results: {}, progress: played(played(emptyProgress(), TWO), THREE) });
    expect(roundActOf(done, THREE, 1)).toBe(null);
  });

  it("sends the papers on to Act II by the interlude, and anyone else to the menu", () => {
    expect(afterPapers(firstRoundState({ holes: 1, results: {}, progress: emptyProgress() }))).toEqual({ to: "/play", search: { mode: "world", poi: TWO, tier: 1, interlude: 1 } });
    expect(afterPapers(firstRoundState({ holes: 5, results: {}, progress: emptyProgress() }))).toEqual({ to: "/", search: undefined });
    expect(actRoute(3)).toEqual({ to: "/play", search: { mode: "world", poi: THREE, tier: 1 } });
  });

  it("resumes at the next act from the menu (the rule the menu's gold key follows)", () => {
    const left = firstRoundState({ holes: 2, results: {}, progress: played(emptyProgress(), TWO) });
    expect(left.active && actRoute(left.nextAct)).toEqual(actRoute(3));
    // With a star on the map the first-day menu would have ended; the round keeps it until Act III.
    expect(isFirstDay({ holesPlayed: 2, stars: 2, next: {} })).toBe(false);
    expect(left.active).toBe(true);
  });

  it("plays the drive card alone until there is a film, then the film first", () => {
    expect(interludeBeats()).toEqual(["drive"]);
    expect(interludeBeats({ film: true })).toEqual(["film", "drive"]);
  });
});

describe("the map during the round", () => {
  it("opens Act II's place while the round is under way, and only then", () => {
    const progress = emptyProgress();
    const closed = worldState(progress, { now: NOW });
    expect(worldHoleOpen(closed, TWO, 1)).toBe(false);
    const opens = firstRoundOpens(firstRoundState({ holes: 1, results: {}, progress }));
    expect(worldHoleOpen(worldState(progress, { now: NOW, opens }), TWO, 1)).toBe(true);
    expect(firstRoundOpens(firstRoundState({ holes: 4, results: {}, progress }))).toEqual([]);
  });

  it("opens only the next act and the acts already played, never one ahead (finding 4)", () => {
    const start = firstRoundState({ holes: 1, results: {}, progress: emptyProgress() });
    expect(firstRoundOpens(start)).toEqual([TWO]);
    expect(worldHoleOpen(worldState(emptyProgress(), { now: NOW, opens: firstRoundOpens(start) }), THREE, 1)).toBe(false);
    const after = played(emptyProgress(), TWO);
    expect(firstRoundOpens(firstRoundState({ holes: 2, results: {}, progress: after }))).toEqual([TWO, THREE]);
  });

  it("keeps a hole the player has finished open, and Act III follows Act II as any hole does", () => {
    const after = played(played(emptyProgress(), TWO), THREE);
    const fh = worldState(after, { now: NOW }).provinces.find((province) => province.id === "fondant-hills");
    const state = Object.fromEntries(fh.pois.map((poi) => [poi.id, poi.state]));
    expect(state).toMatchObject({ "fondant-hills:0": "open", "fondant-hills:1": "locked", [TWO]: "open", [THREE]: "open", "fondant-hills:4": "open" });
  });
});

describe("what the round earned", () => {
  it("counts every round's coins and the first hole's daily bonus, for a round that is the whole history", () => {
    let save = emptySave();
    let earned = 0;
    for (const [mode, seed] of [["entry", "ENTRY-GRAND-OLD-HOLE"], ["world", "WORLD-fondant-hills:2-T1"], ["world", "WORLD-fondant-hills:3-T1"]]) {
      const outcome = recordRound(save, { mode, seed, strokes: 2, par: 2 }, NOW.getTime());
      earned += outcome.coins + outcome.bonus;
      save = outcome.save;
    }
    const progress = played(played(emptyProgress(), TWO), THREE);
    const state = firstRoundOf(save, progress);
    expect(state.complete).toBe(true);
    expect(roundCoins(save, state)).toBe(earned);
    expect(roundCoins(save, firstRoundState({ holes: 9 }))).toBe(null);
  });
});
