import { describe, expect, it } from "vitest";
import { ruleStatus } from "@/lib/unlocks";
import { CARS } from "@/lib/garage";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { playerStats } from "@/lib/player-stats";

describe("unlock rules", () => {
  it("answers every kind of rule the same way", () => {
    const stats = { stars: 15, finished: { "lunar-dairy": 2 }, provinceStars: { "windmill-canton": 20 }, welcomed: ["x-1"] };
    expect(ruleStatus(null, stats)).toEqual({ open: true, have: 0, need: 0 });
    expect(ruleStatus({ stars: 23 }, stats)).toEqual({ open: false, have: 15, need: 23 });
    expect(ruleStatus({ stars: 10 }, stats)).toEqual({ open: true, have: 10, need: 10 });
    expect(ruleStatus({ plays: 5 }, stats)).toEqual({ open: false, have: 0, need: 5 });
    expect(ruleStatus({ finished: "lunar-dairy" }, stats)).toEqual({ open: false, have: 2, need: 3 });
    expect(ruleStatus({ finished: "lunar-dairy" }, stats, { holesPerProvince: 2 }).open).toBe(true);
    expect(ruleStatus({ provinceStars: ["windmill-canton", 18] }, stats)).toEqual({ open: true, have: 18, need: 18 });
    expect(ruleStatus({ welcomed: "x-1" }, stats).open).toBe(true);
    expect(ruleStatus({ welcomed: "x-2" }, stats).open).toBe(false);
  });

  it("only asks for numbers the player's stats have", () => {
    const keys = new Set([...Object.keys(playerStats()), "finished", "provinceStars", "welcomed"]);
    for (const rule of [...CARS.map((car) => car.unlock), ...ACHIEVEMENT_RULES.map((stamp) => stamp.unlock)]) {
      if (rule) expect(keys.has(Object.keys(rule)[0]), JSON.stringify(rule)).toBe(true);
    }
    for (const stamp of ACHIEVEMENT_RULES) expect(stamp.unlock, stamp.id).toBeTruthy();
  });

  it("counts a list of provinces' holes together (the golf cart: every founding province)", () => {
    const rule = { finished: ["fondant-hills", "windmill-canton"] };
    expect(ruleStatus(rule, { finished: {} })).toEqual({ open: false, have: 0, need: 6 });
    expect(ruleStatus(rule, { finished: { "fondant-hills": 3, "windmill-canton": 1 } })).toEqual({ open: false, have: 4, need: 6 });
    // A province past its holes (a replay) never makes up for another's.
    expect(ruleStatus(rule, { finished: { "fondant-hills": 9 } })).toEqual({ open: false, have: 3, need: 6 });
    expect(ruleStatus(rule, { finished: { "fondant-hills": 3, "windmill-canton": 3 } })).toEqual({ open: true, have: 6, need: 6 });
  });
});
