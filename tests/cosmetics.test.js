import { describe, expect, it } from "vitest";
import { ALL_COSMETICS } from "@/lib/cosmetics";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { playerStats } from "@/lib/player-stats";
import { DEFAULT_COSMETICS, unlockedCosmetics } from "@/lib/save";

describe("the cosmetics", () => {
  it("can every one be earned, and each says how", () => {
    for (const item of ALL_COSMETICS) {
      const stamp = ACHIEVEMENT_RULES.find((rule) => rule.rewardCosmeticId === item.id);
      const issued = DEFAULT_COSMETICS.includes(item.id) || Boolean(stamp) || Boolean(item.champion) || Boolean(item.unlock);
      expect(issued, `${item.id} is given by nothing`).toBe(true);
      expect(item.unlockHint, item.id).toBeTruthy();
      // A stamp's reward says what the stamp says, so the two never disagree.
      if (stamp) expect(item.unlockHint, item.id).toBe(stamp.lockedHint);
    }
  });

  it("judges a cosmetic's own rule on numbers the player has", () => {
    const keys = new Set(Object.keys(playerStats()));
    for (const item of COSMETICS_CATALOG) if (item.unlock) expect(keys.has(Object.keys(item.unlock)[0]), item.id).toBe(true);
  });

  it("gives the Starlight trail for three stamps held", () => {
    const three = ACHIEVEMENT_RULES.slice(0, 3).map((rule) => rule.id);
    expect(unlockedCosmetics(three.slice(0, 2))).not.toContain("trail-starlight");
    expect(unlockedCosmetics(three)).toContain("trail-starlight");
  });
});
