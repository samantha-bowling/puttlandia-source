import { describe, expect, it } from "vitest";
import { playerStats } from "@/lib/player-stats";
import { garageStats } from "@/lib/garage";
import { emptySave, playerView, recordBuilderAction, recordRound } from "@/lib/save";
import { emptyProgress, recordResult } from "@/lib/world-progress";

const T0 = Date.parse("2026-11-02T12:00:00Z");
const DAY = 86400000;
const round = (strokes, day) => ({ mode: "daily", seed: `DAILY-${new Date(T0 + day * DAY).toISOString().slice(0, 10)}`, strokes, par: 3, obstaclesHit: 1 });

describe("the player's numbers", () => {
  it("counts nothing for a new player", () => {
    const none = playerStats();
    expect(none).toMatchObject({ holes: 0, aces: 0, streak: 0, stars: 0, plays: 0, acedHoles: 0, perfect: 0, balls: 0, finished: {} });
  });

  it("reads the save, the world and the lost balls into one object", () => {
    let save = emptySave("dev1");
    for (let day = 0; day < 3; day++) save = recordRound(save, round(day === 1 ? 1 : 2, day), T0 + day * DAY).save;
    save = recordBuilderAction(save, T0 + 2 * DAY).save;
    let world = emptyProgress();
    world = recordResult(world, "lunar-dairy:0", 1, 1, 3).progress;
    world = recordResult(world, "lunar-dairy:1", 1, 4, 3).progress;
    const stats = playerStats({ save, world, balls: 7, now: T0 + 2 * DAY });
    expect(stats).toMatchObject({ holes: 3, aces: 1, underPar: 3, obstacles: 3, builder: 1, streak: 3, bestStreak: 3, balls: 7 });
    expect(stats).toMatchObject({ stars: 4, plays: 2, acedHoles: 1, perfect: 1, finished: { "lunar-dairy": 2 } });
    // The day the streak is judged on can be given as a moment or a day.
    expect(playerStats({ save, today: "2026-11-10" }).streak).toBe(0);
  });

  it("is what the passport and the motor pool read", () => {
    let save = emptySave("dev1");
    save = recordRound(save, round(1, 0), T0).save;
    const view = playerView(save, "2026-11-02");
    const stats = playerStats({ save, today: "2026-11-02" });
    expect([view.holes_played, view.aces, view.under_par_count, view.current_streak]).toEqual([stats.holes, stats.aces, stats.underPar, stats.streak]);
    const world = recordResult(emptyProgress(), "a:0", 1, 1, 3).progress;
    const fromWorld = playerStats({ world, balls: 3 });
    expect(garageStats(world, { balls: 3 })).toEqual({ stars: fromWorld.stars, plays: fromWorld.plays, aces: fromWorld.acedHoles, acedHoles: fromWorld.acedHoles, perfect: fromWorld.perfect, balls: 3, finished: fromWorld.finished, issued: [] });
  });
});
