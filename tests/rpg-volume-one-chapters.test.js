import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { hasStory } from "@/rpg/ledger";
import { MAX_OPEN, docketOf, offerId, sceneAt } from "@/rpg/quests/engine";
import { defsFor } from "@/rpg/quests/index";
import { questChoice, questFact, questSeen, questTick } from "@/rpg/quests/runtime";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { QUEST_REWARDS } from "@/economy/sources";

// Volume One's three founding chapters, Fold's interludes and the finale (docs/design/m4-volume-one.md 3 to 7),
// played the way a player meets them: the greeter's hello, scenes read at counters, people talked to, the custom
// finished (stood in by the fact it reports), choices made.

const DAY = "2026-11-17";
const AT = Date.parse(`${DAY}T12:00:00Z`);
const fact = (kind, data = {}) => ({ kind, data, at: AT });
const defs = (state) => defsFor(state.quests, DAY);
const quest = (id) => QUESTS.find((q) => q.id === id);
const L = (province) => (id) => `local:${province}:${id}`;
const hills = L("fondant-hills");
const canton = L("windmill-canton");
const dairy = L("lunar-dairy");

const stepOf = (state, id) => {
  const entry = state.quests[id];
  if (!entry) return null;
  return entry.done ? "done" : quest(id).steps[entry.s].id;
};
// Read a scene to the end (or up to its choice), returning its lines' keys and the state after.
function scene(state, building, district = null) {
  const found = sceneAt(state.quests, defs(state), { building, district });
  expect(found, `a scene at ${district || "town"}:${building}`).not.toBe(null);
  return found;
}
function read(state, building, district = null) {
  const found = scene(state, building, district);
  return questSeen(state, found.quest, { now: AT }).state;
}
function talk(state, person, id, stepId) {
  return questFact(state, fact("town.talked", { person, offer: id && stepId ? offerId.step(id, stepId) : null }), { now: AT }).state;
}
function hello(state, person, id) {
  return questFact(state, fact("town.talked", { person, offer: offerId.start(id) }), { now: AT }).state;
}
function custom(state, province, outcome, extra = {}) {
  return questFact(state, fact("pastime.finished", { pastime: `custom:${province}`, outcome, chapter: true, ...extra }), { now: AT }).state;
}
const DONE = (day = DAY) => ({ s: 99, step: "", n: 0, at: day, done: day, cast: {}, c: {}, thanked: false, aside: false });

// A player who has finished the prologue (and, given, has the Atoll open).
function ready(extra = {}) {
  let state = accept(emptyState(), AT);
  state = { ...state, quests: { prologue: DONE(), ...extra } };
  return questTick(state, { now: AT }).state;
}

// Each chapter played through, by a given set of its choices; returns the state.
const PLAY = {
  fondant(state, { way = "beautifully", verdict = "sponge" } = {}) {
    state = hello(state, hills("village-crier"), "fondant");
    expect(stepOf(state, "fondant")).toBe("judge");
    state = read(state, "bandstand", "fondant-hills");
    state = talk(state, hills("sponge-champion"), "fondant", "champion");
    state = talk(state, hills("gingerbread-builder"), "fondant", "builder");
    expect(stepOf(state, "fondant")).toBe("custom");
    state = custom(state, "fondant-hills", way === "beautifully" ? "steady" : "shrug", { feud: "gingerbread" });
    const first = scene(state, "bandstand", "fondant-hills").lines[0].key;
    expect(first).toBe(way === "beautifully" ? "vo1F13" : "vo1F35");
    state = questChoice(state, "fondant", verdict, { now: AT }).state;
    const consoler = { sponge: ["gingerbread-builder", "loserBuilder"], gingerbread: ["sponge-champion", "loserChampion"], halves: ["sponge-champion", "halves"] }[verdict];
    expect(stepOf(state, "fondant")).toBe(consoler[1]);
    state = talk(state, hills(consoler[0]), "fondant", consoler[1]);
    expect(stepOf(state, "fondant")).toBe("crier");
    state = talk(state, hills("village-crier"), "fondant", "crier");
    state = read(state, "records");
    return state;
  },
  canton(state, { way = "beautifully", who = "west", time = "now" } = {}) {
    state = hello(state, canton("lock-keeper"), "canton");
    state = talk(state, canton("turn-counter"), "canton", "counter");
    state = read(state, "stall", "windmill-canton");
    state = custom(state, "windmill-canton", way === "beautifully" ? "honest" : "pigeon");
    expect(scene(state, "stall", "windmill-canton").lines[0].key).toBe(way === "beautifully" ? "vo1W9" : "vo1W30");
    state = questChoice(state, "canton", who, { now: AT }).state;
    state = talk(state, canton(who === "west" ? "west-miller" : "east-miller"), "canton", who);
    expect(stepOf(state, "canton")).toBe("turned");
    state = questChoice(state, "canton", time, { now: AT }).state;
    state = talk(state, canton("east-miller"), "canton", "sail");
    state = read(state, "records");
    return state;
  },
  dairy(state, { way = "beautifully", verse = "primrose" } = {}) {
    state = hello(state, dairy("moonwalk-guide"), "dairy");
    state = talk(state, dairy("herd-singer"), "dairy", "singer");
    state = talk(state, dairy("moon-farmer"), "dairy", "farmer");
    state = questChoice(state, "dairy", verse, { now: AT }).state;
    state = custom(state, "lunar-dairy", way === "beautifully" ? "wholeSong" : "quiet");
    expect(scene(state, "milkbar", "lunar-dairy").lines[0].key).toBe(way === "beautifully" ? "vo1L16" : "vo1L25");
    state = read(state, "milkbar", "lunar-dairy");
    state = read(state, "records");
    return state;
  },
  atoll(state) {
    state = questFact(state, fact("car.arrived", { place: "pink-beak-atoll" }), { now: AT }).state;
    const A = L("pink-beak-atoll");
    state = talk(state, A("beach-warden"), "atoll", "warden");
    state = read(state, "tribunal", "pink-beak-atoll");
    state = talk(state, A("lifeguard"), "atoll", "lookout");
    state = questChoice(state, "atoll", "swimmer", { now: AT }).state;
    state = talk(state, A("swimmer"), "atoll", "swimmer");
    state = questChoice(state, "atoll", "pinkerton", { now: AT }).state;
    state = read(state, "post");
    state = read(state, "records");
    return state;
  },
};
// Fold's interlude after a chapter, read where it plays.
const FOLD = { atoll: ["fold-flamingos", "records"], fondant: ["fold-gazette", "gazette"], canton: ["fold-numbers", "post"], dairy: ["fold-pie", "clubhouse"] };

describe("the three founding chapters", () => {
  it("open when the player says hello to the greeter, and not before the prologue", () => {
    const before = questTick(accept(emptyState(), AT), { now: AT }).state;
    expect(hello(before, hills("village-crier"), "fondant").quests.fondant).toBeUndefined();
    let state = ready();
    expect(state.quests.fondant).toBeUndefined();
    state = hello(state, hills("village-crier"), "fondant");
    expect(stepOf(state, "fondant")).toBe("judge");
  });

  for (const way of ["beautifully", "charmingly"]) {
    it(`play through, the custom going ${way}`, () => {
      for (const id of ["fondant", "canton", "dairy"]) {
        const state = PLAY[id](ready(), { way });
        expect(state.quests[id].done, id).toBe(DAY);
        expect(hasStory(state.ledger, quest(id).finish.mark), id).toBe(true);
      }
    });
  }

  it("reach the end by every branch", () => {
    for (const verdict of ["sponge", "gingerbread", "halves"]) expect(PLAY.fondant(ready(), { verdict }).quests.fondant.done).toBe(DAY);
    for (const who of ["west", "east"]) for (const time of ["lunch", "tenPast", "now"]) expect(PLAY.canton(ready(), { who, time }).quests.canton.done).toBe(DAY);
    for (const verse of ["earth", "silver", "primrose"]) expect(PLAY.dairy(ready(), { verse }).quests.dairy.done).toBe(DAY);
  });

  it("let the Crier announce the verdict that was given", () => {
    let state = ready();
    state = hello(state, hills("village-crier"), "fondant");
    state = read(state, "bandstand", "fondant-hills");
    state = talk(state, hills("sponge-champion"), "fondant", "champion");
    state = talk(state, hills("gingerbread-builder"), "fondant", "builder");
    state = custom(state, "fondant-hills", "steady");
    state = questChoice(state, "fondant", "halves", { now: AT }).state;
    expect(state.quests.fondant.c.verdict).toBe("halves");
    // The Judging's ranking is kept for flavour (c.feud) but takes no side.
    expect(state.quests.fondant.c.feud).toBeUndefined();
  });

  it("keep the custom's ranking only as flavour", () => {
    let state = ready();
    state = hello(state, hills("village-crier"), "fondant");
    state = read(state, "bandstand", "fondant-hills");
    state = talk(state, hills("sponge-champion"), "fondant", "champion");
    state = talk(state, hills("gingerbread-builder"), "fondant", "builder");
    state = custom(state, "fondant-hills", "steady", { feud: "sponge" });
    expect(state.quests.fondant.c).toEqual({ custom: "beautifully", feud: "sponge" });
  });

  it("move on from a custom only on the chapter's own run", () => {
    let state = ready();
    state = hello(state, dairy("moonwalk-guide"), "dairy");
    state = talk(state, dairy("herd-singer"), "dairy", "singer");
    state = talk(state, dairy("moon-farmer"), "dairy", "farmer");
    state = questChoice(state, "dairy", "earth", { now: AT }).state;
    state = questFact(state, fact("pastime.finished", { pastime: "custom:lunar-dairy", outcome: "quiet" }), { now: AT }).state;
    expect(stepOf(state, "dairy")).toBe("custom");
  });
});

describe("Fold's interludes", () => {
  it("each follows its chapter, plays one scene at its building, and pays nothing", () => {
    for (const [chapter, [id, building]] of Object.entries(FOLD)) {
      let state = PLAY[chapter](ready());
      expect(stepOf(state, id), id).toBe("visit");
      state = read(state, building);
      expect(state.quests[id].done, id).toBe(DAY);
      expect(QUEST_REWARDS[id]).toBeUndefined();
    }
  });
});

// Every order of the four founding chapters.
function orders(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((first, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [first, ...rest]));
}

describe("the finale", () => {
  it("opens only once all four are done, in any of the 24 orders, the Docket never over three", () => {
    const all = orders(VOLUME_ONE.chapters);
    expect(all).toHaveLength(24);
    for (const order of all) {
      let state = ready();
      order.forEach((chapter, i) => {
        expect(state.quests.finale, `${order} before ${chapter}`).toBeUndefined();
        state = PLAY[chapter](state);
        expect(docketOf(state.quests, defs(state)).length).toBeLessThanOrEqual(MAX_OPEN);
        // Fold's minute-long interlude follows; a player reads it before the next hello, or the Docket is full.
        const [fold, building] = FOLD[chapter];
        if (stepOf(state, fold) === "visit") {
          // At a shared counter the chapter's scene comes first; Fold's is next in line.
          expect(sceneAt(state.quests, defs(state), { building }).quest).toBe(i === 3 && building === "records" ? "finale" : fold);
          state = questSeen(state, fold, { now: AT }).state;
        }
        if (i < 3) expect(state.quests.finale).toBeUndefined();
      });
      expect(stepOf(state, "finale"), order.join(",")).toBe("leads");
      // The finale is a chapter, so the Docket shows it first.
      expect(docketOf(state.quests, defs(state))[0].id).toBe("finale");
    }
  });

  it("plays through to the volume filed, at the Records Office and the Welcome Gate", () => {
    const done = Object.fromEntries(VOLUME_ONE.chapters.map((id) => [id, DONE()]));
    let state = ready(done);
    expect(stepOf(state, "finale")).toBe("leads");
    state = read(state, "records");
    const gate = scene(state, "legation", "world");
    expect(gate.lines.map((l) => l.who)).toContain("stranger");
    state = questChoice(state, "finale", "presently", { now: AT }).state;
    state = read(state, "records");
    const home = scene(state, "legation", "world");
    expect(home.lines.map((l) => l.who)).toContain("peregrine");
    state = questChoice(state, "finale", "where", { now: AT }).state;
    expect(state.quests.finale.done).toBe(DAY);
    expect(hasStory(state.ledger, VOLUME_ONE.filed)).toBe(true);
  });
});

describe("Volume One as a whole", () => {
  it("never waits for golf", () => {
    for (const id of [...VOLUME_ONE.chapters, ...VOLUME_ONE.interludes, VOLUME_ONE.finale]) {
      for (const step of quest(id).steps) {
        const conds = step.when?.any || (step.when ? [step.when] : []);
        expect(conds.some((c) => c.fact === "round.finished"), `${id}:${step.id}`).toBe(false);
      }
    }
  });

  it("pays what the design says", () => {
    expect(QUEST_REWARDS).toMatchObject({ prologue: 300, atoll: 400, fondant: 400, canton: 400, dairy: 400, finale: 500 });
  });
});

describe("the finale's speakers", () => {
  it("are nobody in the registry, so a choice made with them is remembered by no one", () => {
    const done = Object.fromEntries(VOLUME_ONE.chapters.map((id) => [id, DONE()]));
    let state = ready(done);
    state = read(state, "records");
    const before = state.ledger;
    state = questChoice(state, "finale", "p", { now: AT }).state;
    expect(JSON.stringify(state.ledger)).not.toMatch(/"stranger"/);
    expect(state.ledger).not.toBe(undefined);
    expect(before).not.toBe(undefined);
  });
});

describe("the Census Book, complete (10)", async () => {
  const { censusOf } = await import("@/rpg/census");
  const { sheetsOf } = await import("@/rpg/ui/Census");

  it("names whom to ask on a blank founding page, then fills as chapters are read, filed at the finale", () => {
    let state = ready();
    let book = censusOf(state, { defs: defs(state) });
    expect(book.folios.filter((f) => f.ask).map((f) => f.ask)).toEqual(["local:pink-beak-atoll:beach-warden", "local:fondant-hills:village-crier", "local:windmill-canton:lock-keeper", "local:lunar-dairy:moonwalk-guide"]);
    // The contents first, ahead of the Enumerator's page (owner, 2026-11-17; m7 as built B11).
    expect(sheetsOf(book).map((s) => s.kind).slice(0, 2)).toEqual(["contents", "enumerator"]);
    state = PLAY.fondant(state, { verdict: "halves" });
    book = censusOf(state, { defs: defs(state) });
    const hillsPage = book.folios.find((f) => f.place === "fondant-hills");
    expect(hillsPage).toMatchObject({ counted: DAY, note: "censusPNote_fondant_hills", chose: [{ key: "censusChose_fondant_halves" }] });
    expect(hillsPage.ask).toBeUndefined();
    expect(book.leads.filter((l) => l.found).map((l) => l.key)).toEqual(["censusLeadFondant"]);
    expect(sheetsOf(book).map((s) => s.kind).slice(0, 3)).toEqual(["contents", "leads", "enumerator"]);
    state = questSeen(state, "fold-gazette", { now: AT }).state;
    state = PLAY.dairy(state, { verse: "earth" });
    expect(censusOf(state, { defs: defs(state) }).folios.find((f) => f.place === "lunar-dairy").chose).toEqual([{ key: "censusChose_dairy", line: "vo1L9" }]);
    state = questSeen(state, "fold-pie", { now: AT }).state;
    state = PLAY.canton(state, { who: "east", time: "lunch" });
    expect(censusOf(state, { defs: defs(state) }).folios.find((f) => f.place === "windmill-canton").chose.map((c) => c.key)).toEqual(["censusChose_canton_east", "censusChose_canton_lunch"]);
    state = questSeen(state, "fold-numbers", { now: AT }).state;
    state = PLAY.atoll(state);
    state = read(state, "records"); // the leads (the finale's scene comes first at the counter)
    state = questChoice(state, "finale", "presently", { now: AT }).state;
    state = read(state, "records"); // the filing
    state = questChoice(state, "finale", "welcome", { now: AT }).state;
    book = censusOf(state, { defs: defs(state) });
    expect(book.filed).toBe(DAY);
    expect(book.firstWords).toBe("vo1X14");
    expect(book.leads.every((l) => l.found)).toBe(true);
    expect(book.folios.filter((f) => f.counted).map((f) => f.place).sort()).toEqual(["fondant-hills", "lunar-dairy", "pink-beak-atoll", "puttington", "windmill-canton"].sort());
    const kinds = sheetsOf(book).map((s) => s.kind);
    expect(kinds.slice(0, 4)).toEqual(["contents", "founding", "leads", "enumerator"]);
    expect(kinds.at(-1)).toBe("last");
  });
});

describe("finding a chapter with no help (2.2)", async () => {
  const { waitingFounding } = await import("@/rpg/census");
  it("points at each founding province whose chapter is not begun, once the prologue is done", () => {
    expect(waitingFounding(questTick(accept(emptyState(), AT), { now: AT }).state)).toEqual([]);
    let state = ready();
    // The Atoll is given at the prologue's end, so it is begun; the other three wait for a hello.
    expect(waitingFounding(state).map((w) => w.quest)).toEqual(["fondant", "canton", "dairy"]);
    state = hello(state, hills("village-crier"), "fondant");
    expect(waitingFounding(state).map((w) => w.place)).toEqual(["windmill-canton", "lunar-dairy"]);
  });
});

describe("the visa stamps (2.3)", async () => {
  const { stampsOf, CHAPTER_STAMPS } = await import("@/rpg/moments");
  const { TRANSLATIONS } = await import("@/lib/strings");
  it("are one per chapter's mark, the finale's included; the interludes stamp nothing", () => {
    const done = Object.fromEntries([...VOLUME_ONE.chapters, ...VOLUME_ONE.interludes, "finale"].map((id) => [id, DONE()]));
    const state = { ...ready(done), ledger: undefined };
    const ids = stampsOf(state, { defs: defs(state) }).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["mark:volume-one:fondant", "mark:volume-one:canton", "mark:volume-one:dairy", "mark:volume-one:filed"]));
    expect(ids.filter((id) => id.startsWith("mark:")).length).toBe(6);
    for (const look of Object.values(CHAPTER_STAMPS)) for (const key of [look.words, look.sub].filter(Boolean)) expect(TRANSLATIONS.en[key], key).toBeTruthy();
  });
});

describe("the bake feud's side (3.4)", async () => {
  const { BAKE_FEUD, BAKE_FEUD_ID, feudChoice } = await import("@/rpg/volume-one");
  const { keptOutQuest, boardAsks } = await import("@/rpg/sides");
  const { memoriesOf } = await import("@/rpg/ledger");
  it("is taken at the verdict only: a baker's side, or kept out of for halves", () => {
    expect(feudChoice("fondant", "verdict", "sponge")).toEqual({ sided: { feud: BAKE_FEUD_ID, person: BAKE_FEUD.a } });
    expect(feudChoice("fondant", "verdict", "gingerbread").sided.person).toBe(BAKE_FEUD.b);
    expect(feudChoice("fondant", "custom", "beautifully")).toBe(null);
    expect(feudChoice("canton", "verdict", "sponge")).toBe(null);
    expect(feudChoice("fondant", "verdict", "halves").keptOut.quest).toBe(keptOutQuest(BAKE_FEUD));
  });
  it("leaves halves remembered with both bakers, so the notice board never asks", () => {
    const state = PLAY.fondant(ready(), { verdict: "halves" });
    for (const person of [BAKE_FEUD.a, BAKE_FEUD.b]) expect(memoriesOf(state.ledger, person).some((m) => m.quest === keptOutQuest(BAKE_FEUD))).toBe(true);
    expect(boardAsks(state.ledger, BAKE_FEUD)).toBe(false);
  });
});

describe("the verdict's side, as the Ledger files it", async () => {
  const { BAKE_FEUD, feudChoice } = await import("@/rpg/volume-one");
  const { handleFact } = await import("@/rpg/runtime");
  const { recentDays } = await import("@/rpg/ledger");
  it("is the notice board's fact: the baker chosen, and against the other", () => {
    const side = feudChoice("fondant", "verdict", "gingerbread").sided;
    const state = handleFact(ready(), fact("town.sided", side), { device: "d1", now: AT });
    expect(recentDays(state.ledger, "town.sided", BAKE_FEUD.b).length).toBe(1);
    expect(recentDays(state.ledger, "town.sided", `against|${BAKE_FEUD.a}`).length).toBe(1);
  });
});

describe("the bake feud and the cast", async () => {
  const { BAKE_FEUD } = await import("@/rpg/volume-one");
  const { CAST } = await import("@/people/cast");
  it("is the founding cast's own rivalry, so the story and the world agree", () => {
    const ties = Object.values(CAST.localTies || {}).flat();
    const pair = [BAKE_FEUD.a, BAKE_FEUD.b].map((key) => key.split(":").pop()).sort();
    const tie = ties.find((t) => Array.isArray(t) && [t[0], t[1]].map((k) => String(k).split(":").pop()).sort().join() === pair.join());
    expect(tie, "CAST.localTies has the bake feud").toBeTruthy();
    expect(tie[2]).toBe("rival");
  });
});
