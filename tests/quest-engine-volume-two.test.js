import { describe, expect, it, vi } from "vitest";
import { emptyLedger, hasStory, markStory } from "@/lib/ledger";
import { advance, canStart, choose, drivePastime, resolveLines, sceneAt, startQuest } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { isVolumeOpen } from "@/rpg/compendium/engine";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { walkQuest } from "@/rpg/compendium/walk";
import { emptyState } from "@/rpg/store";
import { accept, rowsOf } from "@/rpg/runtime";
import { trackPoints } from "@/rpg/tracks";
import { coolOnes, regardOf } from "@/rpg/regard";
import { subjectsOf } from "@/rpg/ledger";

// The quest engine's additions for Volume Two (docs/design/m8-volume-two.md 10, milestone 8 PR 3): a volume open,
// drive steps, choices that warm and give, a line by a choice in another quest, and a line by a plant grown. The
// chapters themselves come in PR 5; these are fixtures.

const DAY = "2027-03-20";
const NOON = Date.parse(`${DAY}T12:00:00Z`);
const fact = (kind, data = {}) => ({ kind, data, at: NOON });
// Hoisted, since the quest data is mocked to carry the fixture (vi.mock runs before the imports).
const { WEST, EAST, RECORDS, FIXTURE } = vi.hoisted(() => {
  const WEST = "local:windmill-canton:west-miller";
  const EAST = "local:windmill-canton:east-miller";
  const RECORDS = { building: "records" };

  // A chapter that warms the West Miller, gives the East Miller a dish, and drives.
  const FIXTURE = {
    id: "v2-fixture",
    kind: "chapter",
    title: "vo1A1",
    start: "given",
    requires: { story: ["never:given"] },
    steps: [
      {
        id: "persuade",
        at: RECORDS,
        scene: [{ who: "narrator", key: "vo1A2" }],
        choices: [
          { id: "mill", key: "vo1A3", warms: WEST },
          { id: "dish", key: "vo1A4", gives: { to: EAST, item: "dish:garden" } },
          { id: "plain", key: "vo1A5" },
        ],
      },
      { id: "ride", drive: "v2-cake", docket: "vo1A6" },
      { id: "after", at: RECORDS, scene: [{ who: "narrator", key: "vo1A7", by: { choice: "ride", lines: { level: "vo1A8", tilted: "vo1A9" } } }] },
    ],
  };
  return { WEST, EAST, RECORDS, FIXTURE };
});

vi.mock("@/rpg/quests/data", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, QUESTS: [...real.QUESTS, FIXTURE] };
});

const { QUESTS } = await import("@/rpg/quests/data");
const { choiceFacts, contextFor, hasGrown, questChoice } = await import("@/rpg/quests/runtime");

const defs = (id) => (id === FIXTURE.id ? FIXTURE : null);
const playingWith = (quests = {}) => ({ ...accept(emptyState(), 1), quests: startQuest(quests, FIXTURE, DAY) });

describe("requires.volume: a volume open for the player", () => {
  const quest = { id: "opening", kind: "chapter", title: "vo1A1", start: "given", requires: { volume: "v-two" }, steps: [{ id: "one", when: { fact: "town.visited", building: "records" } }] };
  const two = { id: "v-two", kind: "blossom", opens: { on: "2027-03-13" }, readThrough: { by: "owner", on: "2026-12-03" }, opensWhen: { volume: "volume-one" }, finale: { quest: "v2-table" } };
  const byId = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
  const filed = markStory(emptyLedger(), "volume-one:filed");
  const volumeOpenOn = (day, ledger) => (id) => isVolumeOpen(id, { volumes: [...VOLUMES, two], defs: byId, ledger, day, accepted: true });

  it("holds once the volume's day has come and the volume before it is filed", () => {
    expect(canStart(quest, {}, { volumeOpen: volumeOpenOn("2027-03-13", filed) })).toBe(true);
    expect(canStart(quest, {}, { volumeOpen: volumeOpenOn("2027-03-12", filed) })).toBe(false);
    expect(canStart(quest, {}, { volumeOpen: volumeOpenOn("2028-01-01", emptyLedger()) })).toBe(false);
  });

  it("never holds without a context, or for a volume that is not there", () => {
    expect(canStart(quest, {})).toBe(false);
    expect(canStart(quest, {}, { volumeOpen: "yes" })).toBe(false);
    expect(isVolumeOpen("nowhere", { volumes: [two], day: "2030-01-01" })).toBe(false);
  });

  it("is read from the real volumes by the layer's context", () => {
    const state = accept(emptyState(), 1);
    const ctx = contextFor(state, NOON);
    expect(ctx.day).toBe(DAY);
    expect(ctx.volumeOpen("volume-one")).toBe(true);
    expect(ctx.volumeOpen("volume-two")).toBe(false);
    expect(contextFor(emptyState(), NOON).volumeOpen("volume-one")).toBe(false);
  });

  it("is checked: a volume id", () => {
    expect(validateQuest(quest)).toEqual([]);
    expect(validateQuest({ ...quest, requires: { volume: "Volume Two" } }).join("\n")).toMatch(/not a volume id/);
  });
});

describe("a drive step", () => {
  const drove = (data) => fact("pastime.finished", { pastime: drivePastime("v2-cake"), ...data });
  const atRide = () => choose(startQuest({}, FIXTURE, DAY), FIXTURE, "plain", { day: DAY }).quests;

  it("is done by this chapter's own drive, and keeps its outcome as the step's choice", () => {
    let quests = atRide();
    expect(quests[FIXTURE.id].step).toBe("ride");
    quests = advance(quests, defs, drove({ outcome: "tilted", chapter: FIXTURE.id }), { day: DAY }).quests;
    expect(quests[FIXTURE.id].step).toBe("after");
    expect(quests[FIXTURE.id].c.ride).toBe("tilted");
    // A later line answers it.
    expect(sceneAt(quests, defs, RECORDS).lines.map((line) => line.key)).toEqual(["vo1A9"]);
  });

  it("waits through another chapter's drive, another drive, a plain day's, and an outcome the store would drop", () => {
    const quests = atRide();
    for (const other of [
      drove({ outcome: "level", chapter: "v2-other" }),
      drove({ outcome: "level", chapter: true }),
      drove({ outcome: "level" }),
      fact("pastime.finished", { pastime: drivePastime("v2-bell"), outcome: "level", chapter: FIXTURE.id }),
      drove({ outcome: "not-a-part", chapter: FIXTURE.id }),
      drove({ chapter: FIXTURE.id }),
    ]) {
      expect(advance(quests, defs, other, { day: DAY }).quests).toBe(quests);
    }
  });

  it("is walked through by the compendium's walker", () => {
    const out = walkQuest(FIXTURE, { day: DAY, drive: () => "level" });
    expect(out.done).toBe(true);
    expect(out.quests[FIXTURE.id].c.ride).toBe("level");
    expect(out.golf).toBe(0);
  });

  it("can be one of several in any order, written as plain conditions", () => {
    const both = {
      id: "v2-both",
      kind: "chapter",
      title: "vo1A1",
      start: "given",
      steps: [{ id: "parts", all: ["v2-sluice", "v2-buoys"].map((id) => ({ fact: "pastime.finished", pastime: drivePastime(id), chapter: "v2-both" })), dockets: ["vo1A1", "vo1A2"] }],
    };
    expect(validateQuest(both)).toEqual([]);
    const d = (id) => (id === both.id ? both : null);
    let quests = startQuest({}, both, DAY);
    quests = advance(quests, d, fact("pastime.finished", { pastime: "drive:v2-buoys", chapter: "v2-both", outcome: "arrived" }), { day: DAY }).quests;
    expect(quests[both.id].done).toBe("");
    quests = advance(quests, d, fact("pastime.finished", { pastime: "drive:v2-sluice", chapter: "v2-other", outcome: "arrived" }), { day: DAY }).quests;
    expect(quests[both.id].done).toBe("");
    quests = advance(quests, d, fact("pastime.finished", { pastime: "drive:v2-sluice", chapter: "v2-both", outcome: "arrived" }), { day: DAY }).quests;
    expect(quests[both.id].done).toBe(DAY);
  });

  it("is checked: its shape here, and its drive by the hook the drives' registry fills", () => {
    expect(validateQuest(FIXTURE)).toEqual([]);
    const withRide = (ride) => ({ ...FIXTURE, steps: FIXTURE.steps.map((s) => (s.id === "ride" ? ride : s)) });
    expect(validateQuest(withRide({ id: "ride", drive: "V2 Cake" })).join("\n")).toMatch(/not a drive id/);
    expect(validateQuest(withRide({ id: "ride", drive: "v2-cake", when: { fact: "town.visited", building: "post" } })).join("\n")).toMatch(/needs one of/);
    expect(validateQuest(FIXTURE, { driveKnown: (id) => id === "v2-bell" }).join("\n")).toMatch(/drive that does not exist: v2-cake/);
    expect(validateQuest(FIXTURE, { driveKnown: (id) => id === "v2-cake" })).toEqual([]);
    // A line by the drive's outcome takes any short id: the registry says which outcomes there are.
    const after = (lines) => ({ ...FIXTURE, steps: FIXTURE.steps.map((s) => (s.id === "after" ? { ...s, scene: [{ who: "narrator", key: "vo1A7", by: { choice: "ride", lines } }] } : s)) });
    expect(validateQuest(after({ "not-short": "vo1A8" })).join("\n")).toMatch(/cannot store/);
  });
});

describe("choices that warm and give (m8 8)", () => {
  const device = "dev-a";

  it("warm the person spoken up for: a :spoke row, worth 2 a day on the Friendship track", () => {
    const before = playingWith();
    const out = questChoice(before, FIXTURE.id, "mill", { now: NOON, device });
    expect(out.state.quests[FIXTURE.id].c.persuade).toBe("mill");
    expect(subjectsOf(out.state.ledger, "dialogue.chose").map((s) => s.subject)).toEqual([`${WEST}:spoke`]);
    expect(trackPoints(out.state.ledger, "friendship", WEST) - trackPoints(before.ledger, "friendship", WEST)).toBe(2);
    expect(trackPoints(out.state.ledger, "friendship", EAST)).toBe(0);
  });

  it("give at no cost: an item.given with no verdict, worth a gift's 3", () => {
    const before = playingWith();
    const out = questChoice(before, FIXTURE.id, "dish", { now: NOON, device });
    expect(subjectsOf(out.state.ledger, "item.given").map((s) => s.subject)).toEqual([EAST]);
    expect(trackPoints(out.state.ledger, "friendship", EAST)).toBe(3);
    // Nothing taken from the garden. The gift log holds it as itself (PR 5, m8 10's note: an entry of its own, "a dish
    // from your garden, for the Long Table"), which takes nothing from the basket either.
    expect(out.state.garden).toEqual(before.garden);
    expect(out.state.gifts).toEqual({ ...(before.gifts || {}), [`${DAY}|${EAST}`]: "dish-garden" });
  });

  it("never cool anyone", () => {
    for (const choice of ["mill", "dish", "plain"]) {
      const out = questChoice(playingWith(), FIXTURE.id, choice, { now: NOON, device });
      expect(coolOnes(out.state.ledger, { day: DAY })).toEqual([]);
      for (const person of [WEST, EAST]) expect(regardOf(out.state.ledger, person, { day: DAY }).cool).toBe(0);
      expect(subjectsOf(out.state.ledger, "town.sided")).toEqual([]);
      expect(subjectsOf(out.state.ledger, "item.given").some((s) => s.subject.includes("|"))).toBe(false);
    }
  });

  it("file nothing for a plain choice, without a device, or for a key that would pass for another row", () => {
    expect(choiceFacts(FIXTURE.steps[0].choices[2])).toEqual([]);
    expect(subjectsOf(questChoice(playingWith(), FIXTURE.id, "mill", { now: NOON }).state.ledger, "dialogue.chose")).toEqual([]);
    expect(choiceFacts({ id: "x", warms: `${WEST}:liked` })).toEqual([]);
    expect(choiceFacts({ id: "x", warms: "keeper:post|loved" })).toEqual([]);
    expect(choiceFacts({ id: "x", gives: { to: "keeper:post|loved", item: "dish:garden" } })).toEqual([]);
    expect(choiceFacts({ id: "x", gives: { to: EAST, item: "Dish Of Garden" } })).toEqual([]);
    expect(choiceFacts({ id: "x", gives: { to: EAST, item: "dish:garden", verdict: "puzzled" } })).toEqual([{ kind: "item.given", data: { item: "dish:garden", to: EAST } }]);
  });

  it("cannot be forged by a reported fact: a :spoke row is filed only by the quest runtime", () => {
    expect(rowsOf({ kind: "dialogue.chose", data: { quest: `${WEST}:spoke`, choice: "x" } })).toEqual([]);
  });

  it("are checked: a person to warm, and exactly { to, item } to give", () => {
    const withChoice = (choice) => ({ ...FIXTURE, steps: FIXTURE.steps.map((s, i) => (i === 0 ? { ...s, choices: [choice, ...s.choices.slice(1)] } : s)) });
    const isPerson = (key) => [WEST, EAST].includes(key);
    expect(validateQuest(FIXTURE, { isPerson })).toEqual([]);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", warms: "walker:nobody" }), { isPerson }).join("\n")).toMatch(/nobody in the registry/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", warms: `${WEST}:spoke` })).join("\n")).toMatch(/not a person key/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", warms: 3 })).join("\n")).toMatch(/not a person key/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", gives: { to: EAST } })).join("\n")).toMatch(/exactly \{ to, item \}/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", gives: { to: EAST, item: "dish:garden", verdict: "loved" } })).join("\n")).toMatch(/exactly \{ to, item \}/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", gives: { to: EAST, item: "Dish" } })).join("\n")).toMatch(/not an item id/);
    expect(validateQuest(withChoice({ id: "mill", key: "vo1A3", gives: { to: "walker:nobody", item: "dish" } }), { isPerson }).join("\n")).toMatch(/nobody in the registry/);
  });
});

describe("a line by a choice made in another quest (by: { choice, quest })", () => {
  const dairy = { id: "v2-dairy-x", kind: "chapter", title: "vo1A1", start: "given", steps: [{ id: "signal", at: RECORDS, scene: [{ who: "narrator", key: "vo1A2" }], choices: [{ id: "daisy", key: "vo1A3" }, { id: "moon", key: "vo1A4" }] }] };
  const race = { id: "v2-race-x", kind: "chapter", title: "vo1A1", start: "given", steps: [{ id: "start", at: RECORDS, scene: [{ who: "narrator", key: "vo1A9", by: { choice: "signal", quest: dairy.id, lines: { daisy: "vo1A5", moon: "vo1A6" } } }] }] };
  const both = (id) => ({ [dairy.id]: dairy, [race.id]: race })[id] || null;

  it("reads the other quest's choice, and the plain line when it has none", () => {
    let quests = startQuest({}, dairy, DAY);
    quests = startQuest(quests, race, DAY);
    // Before the Dairy's choice: the plain line (the Dairy's scene comes first at the same place, so read the race's own).
    expect(resolveLines(race.steps[0].scene, quests[race.id], { progress: quests }).map((l) => l.key)).toEqual(["vo1A9"]);
    quests = choose(quests, dairy, "moon", { day: DAY }).quests;
    expect(sceneAt(quests, both, RECORDS).lines.map((l) => l.key)).toEqual(["vo1A6"]);
    // Without the progress handed on, nothing is remembered.
    expect(resolveLines(race.steps[0].scene, quests[race.id]).map((l) => l.key)).toEqual(["vo1A9"]);
  });

  it("leaves every Volume One line reading exactly as before", () => {
    // Every line chosen by a choice in Volume One's hand-written quests, against progress holding other quests that
    // made the same choices at steps of the same ids: the line reads only its own quest's.
    const lines = QUESTS.filter((q) => q.id !== FIXTURE.id).flatMap((quest) => quest.steps.flatMap((step) => [...(step.scene || []), ...(step.after || [])].filter((line) => line.by?.choice && line.by.quest === undefined).map((line) => ({ quest, line }))));
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const { line } of lines) {
      for (const [choice, key] of Object.entries(line.by.lines)) {
        const own = { c: { [line.by.choice]: choice } };
        const other = { other: { c: { [line.by.choice]: "something-else" } } };
        expect(resolveLines([line], own)).toEqual([{ ...withoutBy(line), key: typeof key === "string" ? key : line.key }]);
        expect(resolveLines([line], own, { progress: other })).toEqual(resolveLines([line], own));
        expect(resolveLines([line], { c: {} }, { progress: { x: own } })).toEqual([{ ...withoutBy(line), key: line.key }]);
      }
    }
    // One by name: the Canton's turn counter answers the way the custom went, as it always has.
    const counter = lines.find(({ line }) => line.key === "vo1W9").line;
    expect(resolveLines([counter], { c: { custom: "charmingly" } }, { progress: {} })).toEqual([{ who: counter.who, key: "vo1W30" }]);
  });

  it("is checked: a quest that is not its own, with that step's choices", () => {
    expect(validateQuest(race, { questOf: both })).toEqual([]);
    const line = (by) => ({ ...race, steps: [{ ...race.steps[0], scene: [{ who: "narrator", key: "vo1A9", by }] }] });
    expect(validateQuest(line({ choice: "signal", quest: "v2-nowhere", lines: { daisy: "vo1A5" } }), { questOf: both }).join("\n")).toMatch(/no quest the layer has/);
    expect(validateQuest(line({ choice: "signal", quest: "v2-nowhere", lines: { daisy: "vo1A5" } }), { known: () => false }).join("\n")).toMatch(/no quest the layer has/);
    expect(validateQuest(line({ choice: "bell", quest: dairy.id, lines: { daisy: "vo1A5" } }), { questOf: both }).join("\n")).toMatch(/not a step of/);
    expect(validateQuest(line({ choice: "signal", quest: dairy.id, lines: { cow: "vo1A5" } }), { questOf: both }).join("\n")).toMatch(/cannot store/);
    expect(validateQuest(line({ choice: "signal", quest: race.id, lines: { daisy: "vo1A5" } }), { questOf: both }).join("\n")).toMatch(/its own quest/);
    expect(validateQuest(line({ choice: "signal", quest: "Bad Id", lines: { daisy: "vo1A5" } })).join("\n")).toMatch(/not a quest id/);
    expect(validateQuest(line({ choice: "signal", quest: dairy.id, colour: "red", lines: { daisy: "vo1A5" } })).join("\n")).toMatch(/does not know/);
  });
});

describe("a line by a plant grown (BY_FORMS.grown)", () => {
  const cookoff = (line) => ({ id: "v2-cook-x", kind: "chapter", title: "vo1A1", start: "given", steps: [{ id: "cook", at: RECORDS, scene: [{ who: "narrator", key: "vo1A2" }, line] }] });
  const grownLine = { who: "narrator", key: "vo1A3", optional: true, by: { grown: "pumpkin", lines: { has: "vo1A3", not: null } } };

  it("is shown when the player has ever harvested the plant, and left out when not", () => {
    const quest = cookoff(grownLine);
    const d = (id) => (id === quest.id ? quest : null);
    const quests = startQuest({}, quest, DAY);
    expect(sceneAt(quests, d, RECORDS, { grown: (id) => id === "pumpkin" }).lines.map((l) => l.key)).toEqual(["vo1A2", "vo1A3"]);
    expect(sceneAt(quests, d, RECORDS, { grown: () => false }).lines.map((l) => l.key)).toEqual(["vo1A2"]);
    expect(sceneAt(quests, d, RECORDS).lines.map((l) => l.key)).toEqual(["vo1A2"]);
  });

  it("reads the garden's basket, and a spot picked, through the layer's context", () => {
    const picked = { ...accept(emptyState(), 1), garden: { spots: {}, sown: {}, basket: { pumpkin: 2 } } };
    expect(hasGrown(picked, "pumpkin")).toBe(true);
    expect(hasGrown(picked, "turnip")).toBe(false);
    expect(hasGrown({ garden: { spots: { "bed-1:0": { plant: "turnip", day: "2027-01-01", picked: "2027-01-05" } }, sown: {}, basket: {} } }, "turnip")).toBe(true);
    expect(hasGrown({ garden: { spots: { "bed-1:0": { plant: "turnip", day: "2027-01-01" } }, sown: {}, basket: { turnip: 0 } } }, "turnip")).toBe(false);
    expect(hasGrown({}, "pumpkin")).toBe(false);
    expect(hasGrown(picked, "constructor")).toBe(false);
    expect(contextFor(picked, NOON).grown("pumpkin")).toBe(true);
  });

  it("is checked: on an optional line, a plant the garden has, a has and a not", () => {
    expect(validateQuest(cookoff(grownLine))).toEqual([]);
    expect(validateQuest(cookoff({ ...grownLine, optional: undefined })).join("\n")).toMatch(/not optional/);
    expect(validateQuest(cookoff({ ...grownLine, by: { grown: "moon-cabbage", lines: { has: "vo1A3", not: null } } })).join("\n")).toMatch(/no plant in the garden/);
    expect(validateQuest(cookoff({ ...grownLine, by: { grown: "moon-cabbage", lines: { has: "vo1A3", not: null } } }), { plantKnown: () => true })).toEqual([]);
    expect(validateQuest(cookoff({ ...grownLine, by: { grown: "pumpkin", lines: { has: "vo1A3" } } })).join("\n")).toMatch(/exactly a "has" and a "not"/);
    expect(validateQuest(cookoff({ ...grownLine, by: { grown: "pumpkin", lines: { has: "missing", not: null } } }), { has: (k) => k !== "missing" }).join("\n")).toMatch(/not in strings/);
  });
});

describe("the layer's story marks are untouched by any of it", () => {
  it("marks nothing for a warm choice or a gift", () => {
    const out = questChoice(playingWith(), FIXTURE.id, "dish", { now: NOON, device: "dev-a" });
    expect(hasStory(out.state.ledger, "volume-two:resumed")).toBe(false);
    expect(out.state.ledger.story).toEqual(playingWith().ledger.story);
  });
});

function withoutBy(line) {
  const { by, ...rest } = line;
  void by;
  return rest;
}
