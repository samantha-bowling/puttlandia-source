import { describe, expect, it } from "vitest";
import { tierClaims, tiersFrom } from "@/economy/tiers";

// Tiered day pay (reconciliation 4.2): the best of the day, paying only the difference.
describe("tiered day pay", () => {
  const tiers = tiersFrom(["show", "show_second", "show_first", "show_best"], [100, 175, 250, 300]);

  it("builds each tier as what it adds on top of the one below", () => {
    expect(tiers).toEqual([["show", 100], ["show_second", 75], ["show_first", 75], ["show_best", 50]]);
  });

  it("pays everything up to the tier earned, then only the tiers a better finish adds", () => {
    expect(tierClaims(tiers, -1, 2)).toEqual([["show", 100], ["show_second", 75], ["show_first", 75]]);
    expect(tierClaims(tiers, 2, 3)).toEqual([["show_best", 50]]);
    expect(tierClaims(tiers, 2, 2)).toEqual([]);
    expect(tierClaims(tiers, 3, 1)).toEqual([]);
    expect(tierClaims(tiers, -1, null)).toEqual([]);
    const sum = (list) => list.reduce((n, [, c]) => n + c, 0);
    expect(sum(tierClaims(tiers, -1, 1)) + sum(tierClaims(tiers, 1, 3))).toBe(300);
  });
});
