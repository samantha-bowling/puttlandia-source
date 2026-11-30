import { describe, expect, it } from "vitest";
import { emptyLedger, markStory, mergeLedgers } from "@/lib/ledger";
import { PUTTINGTON_SPOTS } from "@/lib/story-places";
import { cleanVolume, openingDay, secondSaturday, volumeProblems } from "@/rpg/compendium/form";
import { ruleHolds, volumeDone, volumeState, volumesDone } from "@/rpg/compendium/engine";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { volumeReport } from "@/rpg/compendium/report";

// Milestone 7, steps 1 and 2 (docs/design/m7-compendium.md 5 and 8): the volume form and the volume engine, run
// against fixtures until milestone 4's quests are on main (Volume One's own file follows then).

const LANDMARKS = PUTTINGTON_SPOTS.filter((s) => s.attraction).map((s) => s.attraction);

const step = (id) => ({ id, when: { fact: "town.talked", person: "local:x:greeter" } });
const chapter = (id, mark) => ({ id, kind: "chapter", steps: [step("a"), step("b"), step("c")], finish: { mark } });
const QUESTS = {
  one: chapter("one", "fx:one"),
  two: chapter("two", "fx:two"),
  three: chapter("three", "fx:three"),
  finale: { id: "finale", kind: "chapter", steps: [step("a")], finish: { mark: "fx-volume:filed" } },
  later: chapter("later", "fx:later"),
  "later-finale": { id: "later-finale", kind: "chapter", steps: [step("a")], finish: { mark: "fx-two:filed" } },
  errand: { id: "errand", kind: "errand", steps: [step("a")] },
};

const volume = (over = {}) => ({
  id: "fx-volume",
  number: 1,
  title: "fxTitle",
  question: "fxQuestion",
  answer: "fxAnswer",
  feeling: "fxFeeling",
  kind: "launch",
  opens: null,
  opensWhen: { accepted: true },
  cast: [{ key: "local:x:greeter", role: "guide" }],
  chapters: [
    { quest: "one", province: "x", required: true, beat: "first" },
    { quest: "two", province: "y", required: true, beat: "middle" },
    { quest: "three", province: "z", required: true, beat: "last" },
  ],
  clues: [
    { id: "c1", quest: "one", reveals: "fxClue1", points: ["who"] },
    { id: "c2", quest: "two", step: "b", reveals: "fxClue2", points: ["where"] },
    { id: "c3", quest: "three", reveals: "fxClue3", points: ["why"] },
  ],
  traceSlots: [],
  finale: { quest: "finale", opensWhen: { chapters: "all" }, hintWhen: { clues: 2 } },
  tentpole: null,
  afterwards: { title: "fxAfterTitle", view: [], letters: [], storylets: [], relations: [] },
  rewards: { coins: [], keepsakes: [], stamps: [], merit: 0 },
  bureaucrat: null,
  landmark: "rocket",
  readThrough: null,
  ...over,
});

const later = (over = {}) =>
  volume({
    id: "fx-two",
    number: 2,
    kind: "blossom",
    opens: { on: "2027-03-13" },
    opensWhen: { volume: "fx-volume" },
    chapters: [{ quest: "later", province: "x", required: true, beat: "first" }],
    clues: [],
    finale: { quest: "later-finale", opensWhen: { chapters: "all" }, hintWhen: null },
    landmark: "duck",
    readThrough: { by: "reader", on: "2027-02-20" },
    ...over,
  });

const ctx = (volumes) => ({ volumes, quests: QUESTS, hasKey: (k) => k.startsWith("fx"), rewardKnown: () => true, landmarks: LANDMARKS });
const checks = (v, volumes = [v]) => volumeProblems(v, ctx(volumes)).map((p) => p.check);

describe("the volume form (A)", () => {
  it("passes a well-formed volume, and cleanVolume gives it back unchanged (A1)", () => {
    const v = volume();
    expect(cleanVolume(v)).toEqual(v);
    expect(volumeProblems(v, ctx([v]))).toEqual([]);
    const pair = [volume(), later()];
    expect(volumeProblems(pair[1], ctx(pair))).toEqual([]);
  });

  it("mends a broken field to its empty value and says so (A1)", () => {
    const v = { ...volume(), chapters: "lots" };
    expect(cleanVolume(v).chapters).toEqual([]);
    expect(checks(v)).toContain("A1");
    expect(cleanVolume(null).id).toBe("");
  });

  it("holds the id and the number to the volume's place (A2)", () => {
    const pair = [volume(), later({ number: 3 })];
    expect(checks(pair[1], pair)).toContain("A2");
    expect(checks(volume({ id: "Volume One" }))).toContain("A2");
  });

  it("finds a string key that is not there (A3)", () => {
    expect(checks(volume({ answer: "missingKey" }))).toContain("A3");
  });

  it("needs every chapter to be a chapter with a finish mark (A4)", () => {
    expect(checks(volume({ chapters: [{ quest: "errand", province: "x", required: true, beat: "" }] }))).toContain("A4");
    expect(checks(volume({ chapters: [{ quest: "nowhere", province: "x", required: true, beat: "" }] }))).toContain("A4");
    expect(checks(volume({ chapters: [] }))).toContain("A4");
  });

  it("keeps clues inside the volume's own chapters and steps (A5)", () => {
    expect(checks(volume({ clues: [{ id: "c", quest: "later", reveals: "fxC", points: [] }] }))).toContain("A5");
    expect(checks(volume({ clues: [{ id: "c", quest: "one", step: "zz", reveals: "fxC", points: [] }] }))).toContain("A5");
  });

  it("needs a finale that exists, is not a chapter, and has a mark (A6)", () => {
    expect(checks(volume({ finale: { quest: "one", opensWhen: null, hintWhen: null } }))).toContain("A6");
    expect(checks(volume({ finale: { quest: "gone", opensWhen: null, hintWhen: null } }))).toContain("A6");
  });

  it("gives every volume its own landmark of Puttington's (A7)", () => {
    expect(checks(volume({ landmark: "eiffel" }))).toContain("A7");
    const pair = [volume(), later({ landmark: "rocket" })];
    expect(checks(pair[1], pair)).toContain("A7");
  });

  it("opens a Blossom volume only on the second Saturday of March, a Harvest one of September (A8)", () => {
    expect(secondSaturday(2027, 3)).toBe("2027-03-13");
    expect(openingDay("harvest", 2027)).toBe("2027-09-11");
    for (let year = 2026; year < 2040; year += 1) {
      for (const kind of ["blossom", "harvest"]) {
        const d = Number(openingDay(kind, year).slice(8));
        expect(d).toBeGreaterThanOrEqual(8);
        expect(d).toBeLessThanOrEqual(14);
      }
    }
    const pair = [volume(), later({ opens: { on: "2027-03-20" } })];
    expect(checks(pair[1], pair)).toContain("A8");
  });

  it("never opens without a read-through before its day (A9)", () => {
    const pair = [volume(), later({ readThrough: null })];
    expect(checks(pair[1], pair)).toContain("A9");
    const late = [volume(), later({ readThrough: { by: "r", on: "2027-03-13" } })];
    expect(checks(late[1], late)).toContain("A9");
  });

  it("needs its rules to name earlier volumes and real quests (A10)", () => {
    const pair = [volume({ opensWhen: { volume: "fx-two" } }), later()];
    expect(checks(pair[0], pair)).toContain("A10");
    expect(checks(volume({ opensWhen: { quests: ["ghost"] } }))).toContain("A10");
    expect(checks(volume({ opensWhen: { lottery: 1 } }))).toContain("A10");
  });

  it("names only rewards the Catalogue knows (A11)", () => {
    const v = volume({ rewards: { coins: ["chapter-nowhere"], keepsakes: [], stamps: [], merit: 0 } });
    expect(volumeProblems(v, { ...ctx([v]), rewardKnown: () => false }).map((p) => p.check)).toContain("A11");
  });

  it("never lets a finale need a trace (B5)", () => {
    const v = volume({ traceSlots: [{ id: "glint", reveals: "fxGlint" }], finale: { quest: "finale", opensWhen: { quests: ["glint"] }, hintWhen: null } });
    expect(checks(v)).toContain("B5");
  });

  it("starts with no volume until Volume One's quests are on main", () => {
    expect(Array.isArray(VOLUMES)).toBe(true);
    for (const v of VOLUMES) expect(cleanVolume(v)).toEqual(v);
  });
});

// --- The engine ---

const done = (day = "2026-12-01") => ({ s: 3, step: "", n: 0, at: day, done: day });
const on = (stepId) => ({ s: ["a", "b", "c"].indexOf(stepId), step: stepId, n: 0, at: "2026-12-01", done: "" });
const base = { defs: QUESTS, day: "2026-12-05", accepted: true, ledger: emptyLedger() };

describe("the volume engine (5.3, I2)", () => {
  it("is closed until the invitation is accepted, then names the chapters left", () => {
    const v = volume();
    expect(volumeState(v, { ...base, accepted: false }).open).toBe(false);
    const s = volumeState(v, { ...base, progress: {} });
    expect(s.open).toBe(true);
    expect(s.next).toEqual({ kind: "chapters", left: 3 });
  });

  it("finds a clue when its chapter is done, or when the chapter is past its step", () => {
    const v = volume();
    const s = volumeState(v, { ...base, progress: { one: done(), two: on("c") } });
    expect(s.clues.map((c) => c.found)).toEqual([true, true, false]);
    expect(volumeState(v, { ...base, progress: { two: on("b") } }).clues[1].found).toBe(false);
  });

  it("hints after any two clues and opens the finale after all three chapters, in any order", () => {
    const v = volume();
    const orders = [["one", "two", "three"], ["three", "one", "two"], ["two", "three", "one"]];
    for (const order of orders) {
      const progress = {};
      order.forEach((id, i) => {
        progress[id] = done();
        const s = volumeState(v, { ...base, progress });
        expect(s.finaleOpen).toBe(i === 2);
        expect(s.hinting).toBe(i === 1);
      });
    }
    const all = volumeState(v, { ...base, progress: { one: done(), two: done(), three: done() } });
    expect(all.next).toEqual({ kind: "finale" });
  });

  it("is finished by the finale's own mark, and by nothing else (R4, I1)", () => {
    const v = volume();
    const progress = { one: done(), two: done(), three: done(), finale: done("2026-12-09") };
    expect(volumeState(v, { ...base, progress }).done).toBe(false);
    const ledger = markStory(emptyLedger(), "fx-volume:filed");
    const s = volumeState(v, { ...base, progress, ledger });
    expect(s.done).toBe(true);
    expect(s.doneOn).toBe("2026-12-09");
    expect(s.next).toBeNull();
    expect(volumeDone(v, { ledger: markStory(emptyLedger(), "volume:fx-volume"), defs: QUESTS })).toBe(false);
  });

  it("opens a later volume on its day, once the one before is finished", () => {
    const vols = [volume(), later()];
    const ledger = markStory(emptyLedger(), "fx-volume:filed");
    expect(volumeState(vols[1], { ...base, volumes: vols, ledger, day: "2027-03-12" }).next).toEqual({ kind: "opens", on: "2027-03-13" });
    expect(volumeState(vols[1], { ...base, volumes: vols, ledger: emptyLedger(), day: "2027-03-13" }).next).toEqual({ kind: "after", volume: "fx-volume" });
    expect(volumeState(vols[1], { ...base, volumes: vols, ledger, day: "2027-03-13" }).open).toBe(true);
    expect(volumeState(later({ readThrough: null }), { ...base, volumes: vols, ledger, day: "2028-01-01" }).open).toBe(false);
  });

  it("gives the same state after joining two devices' records in either order (I2)", () => {
    const v = volume();
    const a = markStory(emptyLedger(), "fx-volume:filed");
    const b = markStory(emptyLedger(), "fx:one");
    const progress = { one: done(), two: done(), three: done(), finale: done() };
    const ab = volumeState(v, { ...base, progress, ledger: mergeLedgers(a, b) });
    const ba = volumeState(v, { ...base, progress, ledger: mergeLedgers(b, a) });
    expect(ab).toEqual(ba);
    expect(ab.done).toBe(true);
  });

  it("counts volumes finished for progressOf().volumes", () => {
    const vols = [volume(), later()];
    let ledger = emptyLedger();
    expect(volumesDone(ledger, { volumes: vols, defs: QUESTS })).toBe(0);
    ledger = markStory(ledger, "fx-volume:filed");
    expect(volumesDone(ledger, { volumes: vols, defs: QUESTS })).toBe(1);
    ledger = markStory(ledger, "fx-two:filed");
    expect(volumesDone(ledger, { volumes: vols, defs: QUESTS })).toBe(2);
  });

  it("reads a rule the same way however it is nested", () => {
    const rule = { all: [{ accepted: true }, { quests: ["one"] }] };
    expect(ruleHolds(rule, { accepted: true, progress: { one: done() } })).toBe(true);
    expect(ruleHolds(rule, { accepted: true, progress: {} })).toBe(false);
    expect(ruleHolds({ invalid: true }, {})).toBe(false);
  });
});

// --- The desk's report (5.6) ---

describe("the desk's volume report (5.6)", () => {
  it("reports Volume One in the form, with nothing left to fix", () => {
    expect(volumeReport("volume-one")).toMatchObject({ inForm: true, problems: [] });
    expect(volumeReport("volume-nine")).toMatchObject({ inForm: false, problems: [] });
  });
  it("reports a fixture volume's checks in sentences", () => {
    const v = volume({ chapters: [{ quest: "nowhere", province: "x", required: true, beat: "" }] });
    const r = volumeReport("fx-volume", { volumes: [v], quests: Object.values(QUESTS) });
    expect(r.inForm).toBe(true);
    expect(r.problems.some((p) => p.check === "A4")).toBe(true);
    expect(r.problems.every((p) => typeof p.text === "string" && p.text.length > 0)).toBe(true);
  });
});
