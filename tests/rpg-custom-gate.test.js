import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { CUSTOM_GREETER, chapterAwaits, customOpen } from "@/rpg/customs/chapter";
import { CUSTOMS } from "@/rpg/customs/index";
import { QUESTS } from "@/rpg/quests/data";
import { FOUNDING } from "@/rpg/census";
import { judgingOffers } from "@/rpg/ui/customs/Judging";
import { songOffers } from "@/rpg/ui/customs/Song";
import { turnsOffers } from "@/rpg/ui/customs/Turns";
import { TRANSLATIONS } from "@/lib/strings";

// A founding custom opens when its chapter reaches the custom step, and stays open for good after (owner,
// 2026-11-17). Before then its place points back to the chapter's greeter.

const AT = Date.parse("2026-11-17T12:00:00Z");
const CHAPTER = { "fondant-hills": "fondant", "windmill-canton": "canton", "lunar-dairy": "dairy" };
const OFFERS = { "fondant-hills": judgingOffers, "windmill-canton": turnsOffers, "lunar-dairy": songOffers };
const quest = (id) => QUESTS.find((q) => q.id === id);
const at = (id, stepId, extra = {}) => {
  const s = quest(id).steps.findIndex((step) => step.id === stepId);
  return { s, step: stepId, n: 0, at: "2026-11-17", cast: {}, c: {}, thanked: false, aside: false, ...extra };
};
const playing = (quests = {}) => ({ ...accept(emptyState(), AT), quests });

describe("a founding custom opens with its chapter", () => {
  for (const province of Object.keys(CUSTOMS)) {
    const id = CHAPTER[province];
    const steps = quest(id).steps.map((step) => step.id);
    const before = steps[steps.indexOf("custom") - 1];
    const after = steps[steps.indexOf("custom") + 1];
    describe(province, () => {
      it("is shut before the chapter, and before it reaches the custom", () => {
        expect(customOpen({}, province)).toBe(false);
        expect(customOpen({ [id]: at(id, steps[0]) }, province)).toBe(false);
        expect(customOpen({ [id]: at(id, before) }, province)).toBe(false);
        expect(OFFERS[province](playing({ [id]: at(id, before) }))).toEqual([]);
      });
      it("opens at the custom step (the chapter's own run) and stays open after it", () => {
        const waiting = { [id]: at(id, "custom") };
        expect(customOpen(waiting, province)).toBe(true);
        expect(chapterAwaits(waiting, province)).toBe(true);
        expect(OFFERS[province](playing(waiting)).length).toBe(1);
        const past = { [id]: at(id, after) };
        expect(customOpen(past, province)).toBe(true);
        expect(chapterAwaits(past, province)).toBe(false);
        expect(customOpen({ [id]: { ...at(id, "read"), done: "2026-11-17" } }, province)).toBe(true);
      });
      it("stays open after the chapter is put aside past its custom", () => {
        expect(customOpen({ [id]: at(id, after, { aside: true }) }, province)).toBe(true);
      });
      it("points back to the chapter's greeter, in words", () => {
        expect(CUSTOM_GREETER[province]).toBe(FOUNDING.find((page) => page.place === province).greeter);
        const key = { "fondant-hills": "customNotYet_fondant", "windmill-canton": "customNotYet_canton", "lunar-dairy": "customNotYet_dairy" }[province];
        expect(TRANSLATIONS.en[key]).toMatch(/\{name\}/);
      });
    });
  }
  it("a province no written chapter reaches stays open, as before", () => {
    expect(customOpen({}, "somewhere-else")).toBe(true);
  });
});
