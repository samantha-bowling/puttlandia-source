import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDMARKS } from "@/lib/game-data/landmarks";
import { TRANSLATIONS } from "@/lib/strings";
import { PUTTINGTON, sketchOf } from "@/rpg/census";
import { QUESTS } from "@/rpg/quests/data";
import { pictureOf } from "@/rpg/ui/Photograph";

// The Census Book's pen sketches and Volume One's leads on the scene card (owner, 2026-11-24).
describe("the Census Book's pen sketches", () => {
  const places = [PUTTINGTON, ...Object.keys(LANDMARKS)];

  it("has a sketch and a pencil line for every place with a landmark, and Puttington", () => {
    for (const place of places) {
      const sketch = sketchOf(place);
      expect(sketch, place).toBeTruthy();
      expect(existsSync(`public${sketch.src}`), `${sketch.src} (npm run model:pictures -- sketches)`).toBe(true);
      expect(TRANSLATIONS.en[sketch.caption], sketch.caption).toBeTruthy();
    }
  });

  it("has none for a place with no landmark", () => {
    expect(sketchOf("nowhere-in-particular")).toBeNull();
  });
});

describe("pictures on the scene card", () => {
  const lines = [];
  for (const quest of QUESTS) for (const step of quest.steps || []) for (const line of [...(Array.isArray(step.scene) ? step.scene : []), ...(Array.isArray(step.after) ? step.after : [])]) lines.push({ quest: quest.id, step: step.id, line });

  it("names only pictures the card can draw", () => {
    for (const { quest, step, line } of lines.filter((entry) => entry.line?.picture)) expect(pictureOf(line.picture), `${quest}/${step}: ${line.picture}`).toBeTruthy();
  });

  it("shows each of Volume One's four leads on the line it is handed over", () => {
    const shown = Object.fromEntries(lines.filter((entry) => entry.line?.picture?.startsWith("lead-")).map((entry) => [entry.line.picture, entry.line.key]));
    expect(shown).toEqual({ "lead-postcard": "vo1A26", "lead-recipe": "vo1F23", "lead-rubbing": "vo1W26", "lead-photo": "vo1L19" });
    // The photograph is read on its back, then turned over; the others are face up.
    expect(pictureOf("lead-photo")).toMatchObject({ flip: true, lineOnBack: true });
    expect(pictureOf("lead-postcard").flip).toBeFalsy();
  });
});
