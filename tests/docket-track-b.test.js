import { describe, expect, it } from "vitest";
import { holdVisit, visitSlots } from "@/lib/scene-visit";
import { docketOf, stepsTaken } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { slotsFor } from "@/rpg/mount";
import { emptyState } from "@/rpg/store";
import { SceneCard } from "@/rpg/ui/Scene";

// Mobile sweep, Track B (2026-11-19): the Docket and scenes.
const prologue = QUESTS.find((quest) => quest.id === "prologue");
const at = (step, c = {}) => ({ prologue: { s: prologue.steps.findIndex((s) => s.id === step), step, n: 0, at: "2026-11-19", done: "", cast: {}, c, thanked: false, aside: false } });
const defs = (id) => QUESTS.find((quest) => quest.id === id);

describe("the Docket's checklist", () => {
  it("gives every prologue step its own line", () => {
    const lines = prologue.steps.map((step) => step.docket || step.dockets.join("+"));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("leaves out steps a choice jumped past", () => {
    const entry = docketOf(at("namesAsk", { companion: "no" }), defs)[0];
    expect(entry.steps.find((s) => s.id === "meet")).toMatchObject({ done: false, skipped: true });
    expect(entry.steps.find((s) => s.id === "companion")).toMatchObject({ done: true, skipped: false });
    expect(stepsTaken(prologue, { s: 6, c: { companion: "yes" } }).has(5)).toBe(true);
  });

  it("marks a scene's choices as asked in person", () => {
    const entry = docketOf(at("companion"), defs)[0];
    expect(entry.scene).toBe(true);
    expect(entry.choices).toHaveLength(2);
  });
});

describe("a visit held", () => {
  it("keeps its business's scene slot while held, and lets go", () => {
    const release = holdVisit("business.scene.town.records");
    expect(visitSlots()).toEqual(["business.scene.town.records"]);
    expect(slotsFor(emptyState())["business.scene.town.records"]).toBe(SceneCard);
    release();
    release();
    expect(visitSlots()).toEqual([]);
    expect(slotsFor(emptyState())["business.scene.town.records"]).toBeUndefined();
  });
});

describe("the Docket's count", () => {
  it("counts only the steps the player can take", () => {
    const entry = docketOf(at("namesAsk", { companion: "no" }), defs)[0];
    expect(entry.n).toBe(6);
    expect(entry.of).toBe(prologue.steps.length - 1);
  });
});
