import { describe, expect, it } from "vitest";
import { validateQuest } from "@/rpg/quests/validate";
import { resolveLines } from "@/rpg/quests/engine";
import { choiceFacts } from "@/rpg/quests/runtime";
import { VOLUME_TWO, standingFor } from "@/rpg/quests/volume-two";
import { TRANSLATIONS } from "@/lib/strings";

// Volume Two's closeout additions (the owner, 2026-11-24: approved where they align with the story and tone): the waltz
// at the finish, the Dairy's rehearsal, three interludes, and a finish line for each year of the yearly race.
const en = TRANSLATIONS.en;
const chapter = (id) => VOLUME_TWO.chapters.find((q) => q.id === id);
const WEST = "local:windmill-canton:west-miller";
const ARCHITECT = "local:pink-beak-atoll:sandcastle-architect";

describe("Volume Two's closeout additions", () => {
  it("are all valid quests, every line written", () => {
    for (const quest of [...VOLUME_TWO.chapters, ...VOLUME_TWO.interludes, VOLUME_TWO.yearly]) expect(validateQuest(quest), quest.id).toEqual([]);
    for (const key of ["vo2R22", "vo2R25", "vo2R27", "vo2L16", "vo2L20", "vo2L22", "vo2D36", "vo2I1", "vo2I12", "vo2D39", "vo2Y4", "vo2Y8", "vo2FoldTitle", "vo2AnglerTitle"]) {
      expect(typeof en[key], key).toBe("string");
    }
  });

  it("end race day with a waltz: whoever is chosen answers, and is only ever warmed", () => {
    const finish = chapter("v2-race").steps.find((s) => s.id === "finish");
    expect(finish.choices.map((c) => [c.id, c.by])).toEqual([["west", WEST], ["architect", ARCHITECT], ["fold", "fold"]]);
    expect(choiceFacts(finish.choices[0])).toEqual([{ kind: "dialogue.chose", data: { quest: `${WEST}:spoke`, choice: "west" } }]);
    expect(choiceFacts(finish.choices[1])[0].data.quest).toBe(`${ARCHITECT}:spoke`);
    // The Ministry's Inspector is in nobody's Ledger.
    expect(choiceFacts(finish.choices[2])).toEqual([]);
  });

  it("rehearse the start at the milk bar before the bell, by the cow the Dairy chose", () => {
    const dairy = chapter("v2-dairy");
    expect(dairy.steps.map((s) => s.id)).toEqual(["guide", "signal", "rehearse", "bell", "carry"]);
    const rehearse = dairy.steps.find((s) => s.id === "rehearse");
    const keys = (cow) => resolveLines(rehearse.scene, { c: cow ? { signal: cow } : {} }).map((l) => l.key);
    expect(keys("clover")).toEqual(["vo2L16", "vo2L21", "vo2L18", "vo2L19"]);
    expect(keys("primrose")[1]).toBe("vo2L22");
    expect(keys(null)[1]).toBe("vo2L17");
  });

  it("give three interludes, one at a time, each after its chapter and only while the volume is open", () => {
    expect(VOLUME_TWO.interludes.map((q) => [q.id, q.requires.done[0], q.series])).toEqual([
      ["v2-fold-great", "v2-atoll", "v2-interlude"],
      ["v2-angler-cheer", "v2-fondant", "v2-interlude"],
      ["v2-fold-peas", "v2-course", "v2-interlude"],
    ]);
    for (const quest of VOLUME_TWO.interludes) expect(quest.requires.volume).toBe("volume-two");
  });

  it("finish the yearly race with a line for each year in turn, the West Miller's first", () => {
    const line = (year) => standingFor(VOLUME_TWO.yearly, year).steps.find((s) => s.id === "finish").scene.at(-1);
    expect(line(2028)).toEqual({ who: WEST, key: "vo2Y2" });
    expect(line(2029)).toEqual({ who: ARCHITECT, key: "vo2Y4" });
    expect([2030, 2031, 2032, 2033].map((y) => line(y).key)).toEqual(["vo2Y5", "vo2Y6", "vo2Y7", "vo2Y8"]);
    expect(line(2034)).toEqual(line(2028));
  });
});
