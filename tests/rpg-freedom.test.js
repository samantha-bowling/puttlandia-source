import { describe, expect, it } from "vitest";
import { LANDMARKS } from "@/lib/game-data/landmarks";
import { t } from "@/lib/i18n";
import { holdScenes, scenesHeld } from "@/lib/scene-hold";
import { FOUNDING_PACKS } from "@/rpg/provinces/index";
import { STANDING_STEPS } from "@/rpg/standing";
import { nextStanding } from "@/rpg/ui/Standing";

// Milestone 3 step 3.6 (docs/design/m3a-ground.md 1.2a and 4.3): Freedom of the Province's moment.

describe("Freedom of the Province", () => {
  it("is the top step, and lands as a moment like any other", () => {
    expect(STANDING_STEPS.at(-1)).toBe("freedom");
    const provinces = [{ id: "pink-beak-atoll" }];
    expect(nextStanding(provinces, { "pink-beak-atoll": { step: 4 } }, { "pink-beak-atoll": { 0: "d", 1: "d", 2: "d", 3: "d" } })).toEqual({ province: provinces[0], step: 4 });
    expect(nextStanding(provinces, { "pink-beak-atoll": { step: 4 } }, { "pink-beak-atoll": { 4: "d" } })).toBeNull();
  });

  it("has a landmark to turn and its words for every founding province", () => {
    for (const id of Object.keys(FOUNDING_PACKS)) expect(LANDMARKS[id]?.asset, id).toBeTruthy();
    for (const key of ["provFreedomTurn", "provFreedomTurn_fondant", "provFreedomTurn_canton", "provFreedomTurn_atoll", "provFreedomTurn_dairy", "provFreedomOwn", "provFreedomStamp", "provFreedomSeals"]) {
      expect(t(key, "en"), key).not.toBe(key);
    }
  });
});

describe("the scene hold", () => {
  it("holds while anyone holds, and lets go once each has", () => {
    expect(scenesHeld()).toBe(false);
    const a = holdScenes();
    const b = holdScenes();
    expect(scenesHeld()).toBe(true);
    a();
    a();
    expect(scenesHeld()).toBe(true);
    b();
    expect(scenesHeld()).toBe(false);
  });
});
