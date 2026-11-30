import { describe, expect, it } from "vitest";
import { BY_FORMS, byForm, choose, resolveLines, sceneAt, seeScene, startQuest, advance } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";

// A scene line chosen by an earlier choice (docs/design/m4-volume-one.md 1.1): `by: { choice, lines }`, read on the
// card and held by the checks. Milestone 7 adds a second form (`story`) beside it; nothing here should need to change.

const DAY = "2026-11-17";
const fact = (kind, data = {}) => ({ kind, data, at: Date.parse(`${DAY}T12:00:00Z`) });
const AT = { building: "records" };

// A small quest: a choice, then a scene whose first line answers it; then a custom, then a scene answering its way.
const QUEST = {
  id: "by-test",
  kind: "chapter",
  title: "vo1A1",
  start: "given",
  steps: [
    { id: "pick", at: AT, scene: [{ who: "narrator", key: "vo1A2" }], choices: [{ id: "a", key: "vo1A3" }, { id: "b", key: "vo1A4" }], after: [{ who: "narrator", key: "vo1A5", by: { choice: "pick", lines: { a: "vo1A6" } } }] },
    { id: "answer", at: AT, scene: [{ who: "narrator", key: "vo1A7", by: { choice: "pick", lines: { a: "vo1A8", b: "vo1A9" } } }, { who: "narrator", key: "vo1A10" }] },
    { id: "custom", custom: "fondant-hills" },
    { id: "after", at: AT, scene: [{ who: "narrator", key: "vo1A11", by: { choice: "custom", lines: { beautifully: "vo1A12", charmingly: "vo1A13" } } }] },
  ],
};
const defs = (id) => (id === QUEST.id ? QUEST : null);
const keys = (scene) => scene.lines.map((line) => line.key);

describe("a scene line chosen by an earlier choice", () => {
  it("reads the choice made, and the plain line when nothing is remembered", () => {
    let quests = startQuest({}, QUEST, DAY);
    quests = choose(quests, QUEST, "b", { day: DAY }).quests;
    expect(keys(sceneAt(quests, defs, AT))).toEqual(["vo1A9", "vo1A10"]);
    // A progress record from before the choice existed shows the plain line.
    const bare = { ...quests, [QUEST.id]: { ...quests[QUEST.id], c: {} } };
    expect(keys(sceneAt(bare, defs, AT))).toEqual(["vo1A7", "vo1A10"]);
    // The line handed on carries no `by`: the card only ever sees a key.
    expect(sceneAt(quests, defs, AT).lines[0]).toEqual({ who: "narrator", key: "vo1A9" });
  });

  it("answers the way a custom went", () => {
    let quests = startQuest({}, QUEST, DAY);
    quests = choose(quests, QUEST, "a", { day: DAY }).quests;
    quests = seeScene(quests, QUEST, { day: DAY }).quests;
    const finished = fact("pastime.finished", { pastime: "custom:fondant-hills", outcome: "shrug", chapter: true });
    quests = advance(quests, defs, finished, { day: DAY }).quests;
    expect(keys(sceneAt(quests, defs, AT))).toEqual(["vo1A13"]);
  });

  it("is the same length whichever way it went, and never a branch", () => {
    for (const choice of ["a", "b"]) {
      const quests = choose(startQuest({}, QUEST, DAY), QUEST, choice, { day: DAY }).quests;
      expect(sceneAt(quests, defs, AT).lines).toHaveLength(2);
    }
  });

  it("lets a step's closing lines answer its own choice", () => {
    const entry = { c: { pick: "a" } };
    expect(resolveLines(QUEST.steps[0].after, entry).map((line) => line.key)).toEqual(["vo1A6"]);
    expect(resolveLines(QUEST.steps[0].after, { c: { pick: "b" } }).map((line) => line.key)).toEqual(["vo1A5"]);
  });

  it("is checked: an earlier step that stores a choice, choices it can store, keys that exist", () => {
    expect(validateQuest(QUEST)).toEqual([]);
    const withLine = (line, index = 1) => ({ ...QUEST, steps: QUEST.steps.map((step, i) => (i === index ? { ...step, scene: [line] } : step)) });
    const problems = (line, index) => validateQuest(withLine(line, index), { has: (key) => key !== "missing" }).join("\n");
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "answer", lines: { a: "vo1A8" } } })).toMatch(/not an earlier step/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "later", lines: { a: "vo1A8" } } })).toMatch(/not an earlier step/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "pick", lines: { c: "vo1A8" } } })).toMatch(/cannot store/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "pick", lines: { a: "missing" } } })).toMatch(/not in strings/);
    expect(problems({ who: "narrator", key: "missing", by: { choice: "pick", lines: { a: "vo1A8" } } })).toMatch(/not in strings/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "pick", lines: {} } })).toMatch(/no lines to choose from/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "custom", lines: { charmingly: "vo1A8", badly: "vo1A9" } } }, 3)).toMatch(/"badly"/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { weather: "rain", lines: {} } })).toMatch(/the engine does not know/);
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "pick", story: "x", lines: {} } })).toMatch(/the engine does not know/);
    // A step whose scene stores nothing cannot be answered.
    expect(problems({ who: "narrator", key: "vo1A7", by: { choice: "answer", lines: {} } }, 3)).toMatch(/stores no choice/);
  });

  it("is one form among others: a second slots in as one more reader", () => {
    expect(Object.keys(BY_FORMS)).toContain("choice");
    expect(byForm({ choice: "pick", lines: {} })).toBe("choice");
    expect(byForm({})).toBe(null);
    expect(byForm(null)).toBe(null);
    // A reader that leaves a line out drops it only when its form allows that; the choice form never does.
    expect(BY_FORMS.choice.omits).toBe(false);
    expect(resolveLines([{ who: "narrator", key: "vo1A7", by: { choice: "pick", lines: { a: null } } }], { c: { pick: "a" } })).toEqual([{ who: "narrator", key: "vo1A7" }]);
  });
});

describe("Volume One's ids", () => {
  it("are fixed, and the finale's mark is the one Volume One mark", () => {
    expect(VOLUME_ONE).toEqual({
      prologue: "prologue",
      chapters: ["atoll", "fondant", "canton", "dairy"],
      interludes: ["fold-flamingos", "fold-gazette", "fold-numbers", "fold-pie"],
      finale: "finale",
      filed: "volume-one:filed",
    });
    expect(Object.isFrozen(VOLUME_ONE) && Object.isFrozen(VOLUME_ONE.chapters) && Object.isFrozen(VOLUME_ONE.interludes)).toBe(true);
  });

  it("are the quests' own ids, and only the finale marks the volume filed, once written", () => {
    const ids = new Set(QUESTS.map((quest) => quest.id));
    for (const id of [VOLUME_ONE.prologue, ...VOLUME_ONE.chapters, ...VOLUME_ONE.interludes, VOLUME_ONE.finale]) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(ids.has(VOLUME_ONE.prologue) && ids.has("atoll")).toBe(true);
    const marking = QUESTS.filter((quest) => quest.finish?.mark === VOLUME_ONE.filed).map((quest) => quest.id);
    if (ids.has(VOLUME_ONE.finale)) expect(marking).toEqual([VOLUME_ONE.finale]);
    else expect(marking).toEqual([]);
  });
});
