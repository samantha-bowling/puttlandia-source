// The result sheet's tally (src/lib/tally.js): counts up what a round earned, never more, and lands on the round's own
// numbers.
import { describe, expect, it } from "vitest";
import { tallyAt, tallyBeats, tallyPlan } from "@/lib/tally";

const round = { coins: 75, bonus: 0, streak: 2, streakFrom: 1, stars: 21, starsFrom: 19, starCount: 2, aced: false };

describe("the tally", () => {
  it("starts from nothing earned and ends on the round's numbers", () => {
    const plan = tallyPlan(round);
    const start = tallyAt(plan, 0);
    expect(start).toMatchObject({ coins: 0, streak: 1, stars: 19, starsShown: 0, crown: false, done: false });
    const end = tallyAt(plan, Infinity);
    expect(end).toMatchObject({ coins: 75, streak: 2, stars: 21, starsShown: 2, done: true });
    expect(end.landed).toEqual({ coins: true, bonus: false, streak: true, stars: true });
  });

  it("never counts backwards or past the end", () => {
    const plan = tallyPlan({ ...round, bonus: 25, aced: true, starCount: 3, starsFrom: 18 });
    let was = tallyAt(plan, 0);
    for (let t = 0; t <= plan.end + 500; t += 16) {
      const now = tallyAt(plan, t);
      for (const key of ["coins", "bonus", "streak", "stars", "starsShown"]) {
        expect(now[key]).toBeGreaterThanOrEqual(was[key]);
      }
      expect(now.coins).toBeLessThanOrEqual(75);
      expect(now.stars).toBeLessThanOrEqual(21);
      was = now;
    }
    expect(was).toMatchObject({ coins: 75, bonus: 25, streak: 2, stars: 21, starsShown: 3, crown: true });
  });

  it("lands the new stars last, each with its beat, and the crown after them", () => {
    const plan = tallyPlan({ ...round, starCount: 3, starsFrom: 19, aced: true });
    const beats = tallyBeats(plan, -1, plan.end);
    expect(beats.filter((b) => b.kind === "star").map((b) => b.fresh)).toEqual([false, true, true]);
    expect(beats.at(-1)).toEqual({ kind: "crown" });
    expect(beats.filter((b) => b.kind === "streak")).toHaveLength(1);
    // Every beat once, however the frames fall.
    const split = [...tallyBeats(plan, -1, 700), ...tallyBeats(plan, 700, plan.end)];
    expect(split).toEqual(beats);
  });

  it("does not tick a streak or stars the round did not add", () => {
    const plan = tallyPlan({ coins: 5, streak: 3, streakFrom: 3, stars: 10, starsFrom: 10, starCount: 1 });
    const beats = tallyBeats(plan, -1, plan.end);
    expect(beats.some((b) => b.kind === "streak")).toBe(false);
    expect(beats.filter((b) => b.kind === "star")).toEqual([{ kind: "star", i: 0, fresh: false }]);
    expect(tallyAt(plan, 0).stars).toBe(10);
  });

  it("keeps a from that is larger than the round's number from counting down", () => {
    const plan = tallyPlan({ coins: 0, streak: 1, streakFrom: 4 });
    expect(tallyAt(plan, 0).streak).toBe(1);
    expect(plan.world).toBe(false);
    expect(tallyAt(plan, Infinity).starsShown).toBe(0);
  });

  it("is over in under five seconds, even at its longest", () => {
    const plan = tallyPlan({ coins: 4000, bonus: 50, streak: 30, streakFrom: 29, stars: 300, starsFrom: 297, starCount: 3, aced: true });
    expect(plan.end).toBeLessThan(5000);
  });
});
