import { frontierProvinces } from "@/lib/desk-chapter";
import { describe, expect, it } from "vitest";
import { dealChapter, varietyProblems } from "@/lib/chapters/deal";
import { dealInputsFor } from "@/lib/chapters/district";
import { districtTheme } from "@/game/district-generate";
import { BUILT_IN_FRONTIER, allProvinces } from "@/lib/world";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { personByKey } from "@/people/registry";
import { canStart, lettersOpenable, openLetter, resolveLines, sceneAt, startQuest } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { builtQuest, championQuest, chapterQuest, welcomeQuest } from "@/rpg/compendium/build";
import { walkQuest } from "@/rpg/compendium/walk";
import { championByKey, FOUNDING_CHAMPIONS } from "@/rpg/champion-people";
import { onePartAtATime } from "@/rpg/quests/runtime";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// Milestone 7 on milestone 4's contract (docs/design/m7-compendium.md 4.6, 6.3, 4.11; checks B, C, D, E, H14): the
// quest engine's additions, and the quests built from packs, walked through the engine from start to finish.

const en = TRANSLATIONS.en;
const has = (key) => Object.hasOwn(en, key);
const isPerson = (key) => Boolean(personByKey(key) || championByKey(key));

// The eleven built-in frontier provinces dealt in order, as the desk will: the packs these tests build from.
// In the desk's own order: the order the provinces arrive (frontierProvinces, the province calendar).
const frontierOrder = frontierProvinces().map((f) => f.id);
const frontier = allProvinces({ now: new Date("2026-11-15T12:00:00Z") })
  .filter((p) => p.kind === "frontier")
  .slice(0, BUILT_IN_FRONTIER)
  .sort((a, b) => frontierOrder.indexOf(a.id) - frontierOrder.indexOf(b.id));
const PACKS = [];
for (const province of frontier) {
  const inputs = dealInputsFor(province.id);
  PACKS.push(dealChapter({ province: province.id, theme: districtTheme(province), district: inputs.district, temperaments: inputs.temperaments, before: PACKS, built: ["deliveries"] }).pack);
}
const chapters = PACKS.map((pack, at) => chapterQuest(pack, at));

describe("the engine's additions (R2, R3, 4.6)", () => {
  it("reads a line by a story mark, and leaves an optional one out", () => {
    const lines = [
      { who: "narrator", key: "a" },
      { who: "narrator", key: "trace", optional: true, by: { story: "volume-one:filed", lines: { has: null, not: "trace" } } },
      { who: "narrator", key: "b", by: { story: "volume-one:filed", lines: { has: "after", not: "before" } } },
    ];
    expect(resolveLines(lines, {}, { story: () => false }).map((l) => l.key)).toEqual(["a", "trace", "before"]);
    expect(resolveLines(lines, {}, { story: () => true }).map((l) => l.key)).toEqual(["a", "after"]);
    expect(resolveLines(lines, {}).map((l) => l.key)).toEqual(["a", "trace", "before"]);
  });

  it("checks the story form: both lines, and a line left out only where it is optional (H14)", () => {
    const quest = (line) => ({ id: "q", kind: "errand", start: "given", title: "chdEpiTitle", steps: [{ id: "s", at: { building: "post" }, scene: [line], docket: "chdEpiTitle" }] });
    expect(validateQuest(quest({ who: "narrator", key: "chdTrace0", optional: true, by: { story: "volume-one:filed", lines: { has: null, not: "chdTrace0" } } }), { has })).toEqual([]);
    expect(validateQuest(quest({ who: "narrator", key: "chdTrace0", by: { story: "volume-one:filed", lines: { has: null, not: "chdTrace0" } } }), { has }).join(" ")).toMatch(/not optional/);
    expect(validateQuest(quest({ who: "narrator", key: "chdTrace0", by: { story: "volume-one:filed", lines: { has: "chdTrace1" } } }), { has }).join(" ")).toMatch(/exactly a "has" and a "not"/);
  });

  it("plays a scene at a district's spot, matched by district and spot (R2)", () => {
    const quest = { id: "q", steps: [{ id: "s", at: { district: "cinder-parish", spot: "green" }, scene: [{ who: "narrator", key: "x" }] }] };
    const quests = startQuest({}, quest, "2026-12-01");
    const defs = () => quest;
    expect(sceneAt(quests, defs, { district: "cinder-parish", spot: "green" })?.step).toBe("s");
    expect(sceneAt(quests, defs, { district: "cinder-parish", spot: "kiosk" })).toBeNull();
    expect(sceneAt(quests, defs, { district: "far-shore", spot: "green" })).toBeNull();
    expect(sceneAt(quests, defs, { building: "green", district: "cinder-parish" })).toBeNull();
  });

  it("begins a quest that needs a story mark or a province open only when the context says so", () => {
    const quest = { id: "q", requires: { story: "volume-one:filed", open: "cinder-parish" } };
    expect(canStart(quest, {})).toBe(false);
    expect(canStart(quest, {}, { story: () => true, open: () => false })).toBe(false);
    expect(canStart(quest, {}, { story: () => true, open: (id) => id === "cinder-parish" })).toBe(true);
  });

  it("opens a letter-begun quest only with room on the Docket, and one monthly part at a time (B7)", () => {
    const [a, b] = chapters;
    const ctx = { story: () => true, open: () => true, allow: onePartAtATime };
    let quests = { prologue: { done: "2026-11-20" } };
    expect(lettersOpenable(quests, [a, b], ctx).map((q) => q.id)).toEqual([a.id, b.id]);
    quests = openLetter(quests, a, { day: "2026-12-01", ...ctx }).quests;
    expect(quests[a.id]).toBeTruthy();
    expect(lettersOpenable(quests, [b], ctx)).toEqual([]);
    expect(openLetter(quests, b, { day: "2026-12-01", ...ctx }).quests).toBe(quests);
    quests = { ...quests, [a.id]: { ...quests[a.id], done: "2026-12-02" } };
    expect(lettersOpenable(quests, [b], ctx).map((q) => q.id)).toEqual([b.id]);
    expect(lettersOpenable({ prologue: { done: "x" } }, [a], { ...ctx, open: () => false })).toEqual([]);
  });
});

describe("dealt chapters as quests (4.6; B6, C, D, E)", () => {
  it("builds a chapter for every pack, valid by the engine's own checks", () => {
    for (const quest of chapters) {
      expect(quest, "built").toBeTruthy();
      expect(validateQuest(quest, { has, isPerson, known: (id) => id === "prologue" }), quest.id).toEqual([]);
      expect(quest.start).toBe("letter");
      expect(quest.requires).toEqual({ done: ["prologue"], open: quest.id.replace(/^chapter-/, "") });
      expect(quest.finish.mark).toBe(`chapter:${quest.id.replace(/^chapter-/, "")}`);
    }
    expect(varietyProblems(PACKS)).toEqual([]);
  });

  it("walks every chapter to done without a stroke of golf, whatever is chosen (B6, B2, C1)", () => {
    for (const quest of chapters) {
      for (const which of [0, 1]) {
        const out = walkQuest(quest, { pick: (step) => step.choices[Math.min(which, step.choices.length - 1)].id });
        expect(out.done, quest.id).toBe(true);
        expect(out.golf).toBe(0);
      }
    }
  });

  it("plays every scene at a spot its district has, and names only people who live there (D3, D4)", () => {
    for (const quest of chapters) {
      const province = quest.id.replace(/^chapter-/, "");
      const spots = dealInputsFor(province).district.spots.map((s) => s.id);
      for (const step of quest.steps) {
        if (step.at?.spot) {
          expect(step.at.district).toBe(province);
          expect(spots).toContain(step.at.spot);
        }
        for (const line of step.scene || []) if (line.who.startsWith("local:")) expect(line.who.startsWith(`local:${province}:`)).toBe(true);
      }
    }
  });

  it("says every line in words within the voice rules, with every word filled (E1, E4)", async () => {
    const { questLine } = await import("@/rpg/quests/index");
    for (const quest of chapters) {
      const keys = [quest.title, ...quest.page.map((p) => p.key), ...quest.finish.page.map((p) => p.key)];
      for (const step of quest.steps) {
        keys.push(step.docket, step.say, ...(step.scene || []).map((l) => l.key), ...(step.choices || []).flatMap((c) => [c.key, c.reply]), ...(step.dockets || []));
      }
      for (const key of keys.filter(Boolean)) {
        const text = questLine(quest, key, quest.cast);
        expect(text, key).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(lineProblems(text), `${quest.id} ${key}: ${text}`).toEqual([]);
      }
    }
  });

  it("carries Peregrine's trace only until Volume One is filed, as P. and never more (F6)", () => {
    for (const quest of chapters) {
      const last = quest.steps[quest.steps.length - 1];
      const trace = last.scene.find((l) => l.by?.story === "volume-one:filed");
      expect(trace?.optional).toBe(true);
      expect(trace.by.lines.has).toBeNull();
      expect(resolveLines(last.scene, {}, { story: () => true }).some((l) => l.key === trace.key)).toBe(false);
    }
  });

  it("is looked up by id like any quest, and a made-up one is nothing", () => {
    expect(builtQuest("chapter-nowhere")).toBeNull();
    expect(builtQuest(`chapter-${PACKS[0].province}`, PACKS)?.id).toBe(chapters[0].id);
  });
});

describe("champions' epilogues and welcomes (6.3, 4.11; J2, C4)", () => {
  it("builds an epilogue for every founding champion and every dealt one, valid, after its chapter, with no golf", () => {
    const quests = [...Object.keys(FOUNDING_CHAMPIONS).map((p) => championQuest(p, PACKS)), ...PACKS.map((p) => championQuest(p.province, PACKS))];
    for (const quest of quests) {
      expect(quest, "built").toBeTruthy();
      expect(validateQuest(quest, { has, isPerson }), quest.id).toEqual([]);
      expect(quest.requires.done).toHaveLength(1);
      expect(quest.finish.mark).toBeUndefined();
      const out = walkQuest(quest);
      expect(out.done).toBe(true);
      expect(out.golf).toBe(0);
    }
    expect(championQuest("fondant-hills").requires.done).toEqual(["fondant"]);
    expect(championQuest("fondant-hills").giver).toBe("champion:fondant-hills");
  });

  it("welcomes each dealt delegate at the Legation once Volume One is filed, with their own reply", () => {
    for (const pack of PACKS) {
      const quest = welcomeQuest(pack.province, PACKS);
      expect(validateQuest(quest, { has, isPerson }), quest.id).toEqual([]);
      expect(quest.requires).toEqual({ story: "volume-one:filed", open: pack.province });
      expect(walkQuest(quest).done).toBe(true);
    }
  });
});

// The four-week rule (R4): what a built quest keeps in the save is only what an older copy of the game already keeps,
// so a quest begun here is read back whole by every copy. A province is cast by its id (its name has spaces, which a
// saved cast drops) and shown by its short name.
describe("built quests in the save (R4)", () => {
  const all = [...chapters, ...Object.keys(FOUNDING_CHAMPIONS).map((p) => championQuest(p, PACKS)), ...PACKS.map((p) => championQuest(p.province, PACKS)), ...PACKS.map((p) => welcomeQuest(p.province, PACKS))].filter(Boolean);

  it("keep their step, cast and choices through a save read back", () => {
    const quests = {};
    for (const q of all) {
      const step = q.steps.at(-1);
      const c = Object.fromEntries(q.steps.filter((s) => s.choices).map((s) => [s.id, s.choices.at(-1).id]));
      quests[q.id] = { s: q.steps.length - 1, step: step.id, n: 0, at: "2026-11-17", done: "", cast: { ...q.cast }, c, thanked: false, aside: false };
    }
    const kept = sanitizeMinistry({ ...emptyMinistry(), quests }).quests;
    for (const q of all) expect(kept[q.id], q.id).toEqual(quests[q.id]);
  });

  it("name the province by its short name", async () => {
    const { questLine } = await import("@/rpg/quests/index");
    const { provinceShortName } = await import("@/lib/world");
    for (const quest of all) {
      expect(quest.places).toEqual(["province"]);
      const name = provinceShortName(quest.cast.province);
      expect(name, quest.id).toBeTruthy();
      expect(questLine(quest, "chdCard_arrive_road_0", null, "en")).toBe(`Drive out to ${name}.`);
    }
  });
});
