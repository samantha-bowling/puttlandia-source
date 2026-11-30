import { describe, expect, it } from "vitest";
import { contextFor } from "@/rpg/quests/runtime";
import { startGiven } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { emptyLedger, markStory } from "@/lib/ledger";

// Grade 30, the Minister of Putting (owner, 2026-11-22): the Clerk's scene at the Records Office, given once the player
// has opened the Grade 30 Commission (whose postscript sets the chair up). The quests' context answers "grade:<n>" from
// the letters opened (`grade:<n>` in the record's read list), which themselves wait for the prologue.
const minister = QUESTS.find((q) => q.id === "minister");
const begun = (state) => startGiven({}, [minister], { day: "2026-12-01", ...contextFor(state) }).events;

describe("the Minister of Putting", () => {
  it("is given once the Grade 30 letter is opened, and not before", () => {
    expect(minister).toMatchObject({ start: "given", requires: { story: "grade:30" } });
    expect(minister.steps[0].at).toEqual({ building: "records" });
    const ledger = emptyLedger();
    expect(begun({ ledger, read: [] })).toEqual([]);
    expect(begun({ ledger, read: ["grade:3", "grade:25"] })).toEqual([]);
    expect(begun({ ledger })).toEqual([]);
    expect(begun({ ledger, read: ["grade:30"] })).toEqual([{ type: "started", quest: "minister" }]);
    // One letter can cover a jump past 30.
    expect(begun({ ledger, read: ["grade:31"] })).toEqual([{ type: "started", quest: "minister" }]);
  });

  it("leaves every other mark to the Ledger's story", () => {
    const ledger = markStory(emptyLedger(), "volume-one:filed");
    expect(contextFor({ ledger, read: [] }).story("volume-one:filed")).toBe(true);
    expect(contextFor({ ledger, read: [] }).story("volume-one:prologue")).toBe(false);
    expect(contextFor({ ledger: emptyLedger(), read: ["grade:30"] }).story("grade:31")).toBe(false);
  });

  it("speaks in the Clerk's voice: in English and within the voice rules", () => {
    for (const key of ["minTitle", "minDocket", "minScene1", "minScene2", "minScene3", "minScene4", "fishPlaqueNoName"]) {
      expect(typeof TRANSLATIONS.en[key], key).toBe("string");
      expect(lineProblems(TRANSLATIONS.en[key]), key).toEqual([]);
    }
  });
});
