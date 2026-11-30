import { describe, expect, it } from "vitest";
import { emptyLedger, markStory } from "@/lib/ledger";
import { emptyMinistry, mergeMinistry } from "@/lib/ministry-record";
import { personByKey } from "@/people/registry";
import { TRANSLATIONS } from "@/lib/strings";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { canStart } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { walkQuest } from "@/rpg/compendium/walk";
import { volumeProblems } from "@/rpg/compendium/form";
import { volumeState, volumesDone } from "@/rpg/compendium/engine";
import { compendiumContext } from "@/rpg/compendium/report";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { progressOf } from "@/rpg/progress";

// Milestone 7 on the real Volume One (docs/design/m7-compendium.md 5.2 and 8): its file in the form (A), played
// through in every order and with every choice (B), with no golf (C), and naming only people the town has (D).
// Milestone 4's quests are read as they are; nothing here changes them.

const DEFS = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
const V1 = VOLUMES[0];
const en = TRANSLATIONS.en;

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}

// Walk one quest to its end from the progress so far; the runtime files a chapter's finish.mark, so the walk does too.
function walk(quests, ledger, id, pick, way) {
  const out = walkQuest(DEFS[id], { quests, pick, way });
  expect(out.done, id).toBe(true);
  expect(out.golf, id).toBe(0);
  const mark = DEFS[id].finish?.mark;
  return { quests: out.quests, ledger: mark ? markStory(ledger, mark) : ledger };
}

const state = (quests, ledger) => volumeState(V1, { progress: quests, defs: DEFS, ledger, accepted: true, day: "2026-12-01" });

describe("Volume One in the form (A)", () => {
  it("is VOLUMES' first, and passes every check of the form", () => {
    expect(V1.id).toBe("volume-one");
    expect(volumeProblems(V1, compendiumContext())).toEqual([]);
  });

  it("names milestone 4's quests by id, and finishes by the finale's own mark", () => {
    expect(V1.chapters.map((c) => c.quest)).toEqual([...VOLUME_ONE.chapters]);
    expect(V1.finale.quest).toBe(VOLUME_ONE.finale);
    expect(DEFS[V1.finale.quest].finish.mark).toBe(VOLUME_ONE.filed);
    for (const clue of V1.clues) expect(DEFS[clue.quest].steps.some((s) => s.id === clue.step), clue.id).toBe(true);
  });
});

describe("Volume One in any order (B, C)", () => {
  const start = () => walk({}, emptyLedger(), "prologue");

  it("finishes in every order of its four chapters; the finale opens only at the fourth (B1, B3)", () => {
    for (const order of permutations([...VOLUME_ONE.chapters])) {
      let { quests, ledger } = start();
      expect(state(quests, ledger).open).toBe(true);
      for (const [n, id] of order.entries()) {
        expect(canStart(DEFS.finale, quests), `${order} before ${n}`).toBe(false);
        expect(state(quests, ledger).finaleOpen).toBe(false);
        ({ quests, ledger } = walk(quests, ledger, id));
      }
      const s = state(quests, ledger);
      expect(s.finaleOpen, String(order)).toBe(true);
      expect(canStart(DEFS.finale, quests)).toBe(true);
      ({ quests, ledger } = walk(quests, ledger, "finale"));
      expect(state(quests, ledger)).toMatchObject({ done: true, next: null });
      expect(volumesDone(ledger, { volumes: VOLUMES, defs: DEFS })).toBe(1);
    }
  });

  it("hints at the gatehouse after any three traces, and not before (B4)", () => {
    for (const order of permutations([...VOLUME_ONE.chapters])) {
      let { quests, ledger } = start();
      for (const [n, id] of order.slice(0, 3).entries()) {
        expect(state(quests, ledger).hinting, `${order} at ${n}`).toBe(false);
        ({ quests, ledger } = walk(quests, ledger, id));
      }
      expect(state(quests, ledger)).toMatchObject({ hinting: true, finaleOpen: false });
    }
  });

  it("finishes every chapter and the finale whichever choices are made (B2, C1)", () => {
    for (const id of [...VOLUME_ONE.chapters, "prologue", "finale", ...VOLUME_ONE.interludes]) {
      for (let which = 0; which < 3; which += 1) {
        for (const way of ["beautifully", "charmingly"]) walk({}, emptyLedger(), id, (step) => step.choices[Math.min(which, step.choices.length - 1)].id, () => way);
      }
    }
  });

  it("is the same state after joining two devices' records in either order, each with its own chapters (I2)", () => {
    const base = start();
    const a = walk(base.quests, base.ledger, "atoll");
    const b = walk(walk(base.quests, base.ledger, "canton").quests, markStory(base.ledger, "volume-one:canton"), "dairy");
    const record = (x) => ({ ...emptyMinistry(), optIn: "accepted", quests: x.quests, ledger: x.ledger });
    const ab = mergeMinistry(record(a), record(b));
    const ba = mergeMinistry(record(b), record(a));
    const s1 = state(ab.quests, ab.ledger);
    expect(s1).toEqual(state(ba.quests, ba.ledger));
    // The join holds both devices' chapters: three counted, and the hint is up.
    expect(s1.chapters.filter((c) => c.done).map((c) => c.quest).sort()).toEqual(["atoll", "canton", "dairy"]);
    expect(s1).toMatchObject({ hinting: true, finaleOpen: false });
  });

  it("counts in progressOf().volumes once filed", () => {
    expect(progressOf({ ledger: emptyLedger() }).volumes).toBe(0);
    expect(progressOf({ ledger: markStory(emptyLedger(), VOLUME_ONE.filed) }).volumes).toBe(1);
  });
});

describe("Volume One and the town (C, D)", () => {
  it("asks no golf in any requires, and every quest passes the quest checks (C2, C3)", () => {
    const has = (key) => Object.hasOwn(en, key);
    for (const id of ["prologue", ...VOLUME_ONE.chapters, ...VOLUME_ONE.interludes, "finale"]) {
      const quest = DEFS[id];
      expect(JSON.stringify(quest.requires || {}), id).not.toMatch(/stars|tier|boss|hole/);
      expect(validateQuest(quest, { has }), id).toEqual([]);
    }
  });

  it("casts only people in the registry (D1, D5)", () => {
    for (const row of V1.cast) expect(personByKey(row.key), row.key).toBeTruthy();
  });
});
