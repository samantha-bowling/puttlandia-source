import { describe, expect, it } from "vitest";
import { playerDay } from "@/lib/player-day";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { weeklyHoleSeeds } from "@/lib/holes";
import { emptySave, playerView, recordRound } from "@/lib/save";
import { emptyProgress } from "@/lib/world-progress";
import { worldState } from "@/lib/world";

const NOW = new Date("2026-11-02T12:00:00Z");
const calendar = getDeterministicCalendar(NOW);

describe("the player on a day", () => {
  it("gives a new citizen the first menu, and the menu most players get until the save is read", () => {
    const profile = playerView(emptySave("dev1"), calendar.dateKey);
    expect(playerDay({ profile, world: emptyProgress(), now: NOW, calendar }).menu).toBe("first");
    expect(playerDay({ profile, world: emptyProgress(), now: NOW, calendar, loaded: false }).menu).toBe("today");
  });

  it("reads today's hole, the week's holes, the challenges and the map", () => {
    let save = emptySave("dev1");
    save = recordRound(save, { mode: "daily", seed: calendar.dailySeed, strokes: 2, par: 3 }, NOW.getTime()).save;
    save = recordRound(save, { mode: "weekly", seed: weeklyHoleSeeds(calendar)[0], strokes: 3, par: 3 }, NOW.getTime()).save;
    const profile = playerView(save, calendar.dateKey);
    const day = playerDay({ profile, world: emptyProgress(), now: NOW, calendar });
    expect(day).toMatchObject({ day: "2026-11-02", playedToday: true, menu: "done", waiting: 0 });
    expect(day.weekly).toEqual({ finished: 1, total: 3, next: 2 });
    expect(day.map).toEqual(worldState(emptyProgress(), { now: NOW }));
    expect(day.next?.poi.id).toBeTruthy();
  });
});
