import { describe, expect, it } from "vitest";
import { menuState, nextOnMap, townDoors, waitingChallenges, weeklyCard, weeklyStanding } from "@/lib/front-door";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { nextPoi, worldState } from "@/lib/world";

// What the main menu and Puttington put in front of a player.

const now = new Date(Date.UTC(2026, 10, 6));

describe("the menu a player gets", () => {
  it("is the entry hole until the first putt has dropped", () => {
    expect(menuState({ holesPlayed: 0, playedToday: false })).toBe("first");
    expect(menuState({ holesPlayed: undefined, playedToday: false })).toBe("first");
  });

  it("is today's hole until it is played, then the map", () => {
    expect(menuState({ holesPlayed: 1, playedToday: false })).toBe("today");
    expect(menuState({ holesPlayed: 9, playedToday: true })).toBe("done");
  });
});

describe("challenges waiting", () => {
  it("counts the ones not yet played", () => {
    const challenges = [{ seed: "A" }, { seed: "B" }, { seed: "C" }];
    expect(waitingChallenges(challenges, { B: { best: 3 } })).toBe(2);
    expect(waitingChallenges([], {})).toBe(0);
    expect(waitingChallenges(undefined, undefined)).toBe(0);
  });
});

describe("the next hole on the map", () => {
  it("is the one the map itself suggests, with its province", () => {
    const fresh = worldState(emptyProgress(), { now });
    const next = nextOnMap(fresh);
    expect(next.poi.id).toBe(nextPoi(fresh).id);
    expect(next.province.id).toBe(next.poi.provinceId);
    expect(next.poi.state).toBe("open");
  });

  it("moves on once that hole is finished", () => {
    const first = nextOnMap(worldState(emptyProgress(), { now }));
    const { progress } = recordResult(emptyProgress(), first.poi.id, 1, 2, 3);
    const after = nextOnMap(worldState(progress, { now }));
    expect(after.poi.id).not.toBe(first.poi.id);
  });
});

describe("this week's standing", () => {
  const seeds = ["W-HOLE-1", "W-HOLE-2", "W-HOLE-3"];
  it("counts what is done and points at the first still open", () => {
    expect(weeklyStanding(seeds, [])).toEqual({ finished: 0, total: 3, next: 1 });
    expect(weeklyStanding(seeds, ["W-HOLE-1", "OLD-HOLE-1"])).toEqual({ finished: 1, total: 3, next: 2 });
    expect(weeklyStanding(seeds, seeds)).toEqual({ finished: 3, total: 3, next: 1 });
  });
});

describe("today in town", () => {
  it("names only the doors with something waiting, post first", () => {
    expect(townDoors({ waiting: 2, weeklyDone: 1, weeklyTotal: 3, playedToday: false }).map((door) => door.id)).toEqual(["post", "clubhouse", "booth"]);
    expect(townDoors({ waiting: 2, weeklyDone: 1, weeklyTotal: 3, playedToday: false })[0]).toEqual({ id: "post", count: 2 });
    expect(townDoors({ waiting: 0, weeklyDone: 3, weeklyTotal: 3, playedToday: true })).toEqual([]);
    expect(townDoors({ waiting: 0, weeklyDone: 3, weeklyTotal: 3, playedToday: false })).toEqual([{ id: "booth" }]);
  });
});

describe("this week's scorecard", () => {
  it("lists the three holes in order, which are done and the best kept on each", () => {
    const seeds = ["W-HOLE-1", "W-HOLE-2", "W-HOLE-3"];
    expect(weeklyCard(seeds, ["W-HOLE-1", "W-HOLE-3"], { "W-HOLE-1": { best: 2 } })).toEqual([
      { n: 1, done: true, strokes: 2 },
      { n: 2, done: false, strokes: null },
      { n: 3, done: true, strokes: null },
    ]);
    expect(weeklyCard(seeds, [])).toEqual(seeds.map((_, i) => ({ n: i + 1, done: false, strokes: null })));
  });
});

