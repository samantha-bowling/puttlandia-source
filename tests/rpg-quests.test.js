import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems, blockedWords, hasEmoji } from "@/dialogue/voice";
import { MAX_OPEN, advance, canStart, choose, docketOf, fill, matches, offerId, offersFor, setAside, startQuest } from "@/rpg/quests/engine";
import { castStorylet, errandsOn } from "@/rpg/quests/storylets";
import { validateQuest } from "@/rpg/quests/validate";
import { QUESTS, STORYLETS, THINGS } from "@/rpg/quests/data";
import { defsFor, offeredOn, personName, questById, questLine, townWorld } from "@/rpg/quests/index";
import { TOWN } from "@/game/town-layout";
import { personByKey } from "@/people/registry";
import { align, resume } from "@/rpg/quests/engine";

// The quest engine (src/rpg/quests/): pure, data-driven, and the same on every device.

const en = TRANSLATIONS.en;
const has = (key) => typeof en[key] === "string";
const DAY = "2026-11-10";
const fact = (kind, data = {}) => ({ kind, data, at: Date.parse(`${DAY}T12:00:00Z`) });

// Every line a quest can say or show, with whether it is the townsfolk's or the Ministry's.
function linesOf(quest) {
  const out = [];
  const add = (key, register) => key && out.push({ key, register });
  add(quest.title, "ministry");
  add(quest.offer, "townsfolk");
  for (const step of quest.steps) {
    add(step.docket, "ministry");
    if (typeof step.say === "string") add(step.say, "townsfolk");
    else if (Array.isArray(step.say)) for (const key of step.say) add(key, "townsfolk");
    else for (const key of Object.values(step.say?.lines || {})) add(key, "townsfolk");
    for (const choice of step.choices || []) add(choice.key, "ministry");
  }
  add(quest.finish?.say, "townsfolk");
  add(quest.finish?.letter?.key, "townsfolk");
  // Scenes, replies, closing lines, the pages, and the Docket lines of steps done in any order.
  for (const step of quest.steps) {
    for (const line of [...(step.scene || []), ...(step.after || [])]) {
      // The narrator on a scene card is read on paper, as a page is (milestone 8: Volume Two's lines doc, approved by the
      // owner with four such lines between 130 and 180 characters, docs/volumes/volume-two-lines.md 11.17).
      const register = line.who === "narrator" ? "page" : line.who === "fold" ? "ministry" : "townsfolk";
      add(line.key, register);
      // A line chosen by something remembered: every line it can be.
      for (const key of Object.values(line.by?.lines || {})) if (typeof key === "string") add(key, register);
    }
    for (const choice of step.choices || []) add(choice.reply, "townsfolk");
    for (const key of step.dockets || []) add(key, "ministry");
    // An `all` step's parts' lines (milestone 8).
    for (const part of step.says || []) for (const key of [].concat(part?.say || [])) add(key, "townsfolk");
  }
  for (const line of [...(quest.page || []), ...(quest.finish?.page || [])]) {
    add(line.key, "page");
    add(line.otherwise, "page");
  }
  return out;
}

describe("every quest the layer has", () => {
  const all = [...STORYLETS, ...QUESTS];

  it("is well made", () => {
    const ids = new Set(all.map((quest) => quest.id));
    const options = { has, known: (id) => ids.has(id), isPerson: (key) => Boolean(personByKey(key)) };
    expect(all.flatMap((quest) => validateQuest(quest, options))).toEqual([]);
  });

  it("has an id used once", () => {
    const ids = all.map((quest) => quest.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the voice rules in every line, with the slots filled at their longest", () => {
    const world = townWorld();
    for (const quest of all) {
      for (const { key, register } of linesOf(quest)) {
        // The longest words each slot could hold.
        const longest = {};
        for (const [name, need] of Object.entries(quest.slots || {})) {
          // A slot's words exactly as a line shows them.
          const as = (value) => (need.from === "people" ? personName(value) : need.from === "buildings" ? en[TOWN.buildings.find((b) => b.id === value).label] : en[value]);
          const words = need.from === "people" ? world.people.map((p) => as(p.key)) : need.from === "buildings" ? world.buildings.map(as) : THINGS.map(as);
          expect(words.every((word) => word && word !== "x" && !word.includes(":")), `${quest.id} {${name}}`).toBe(true);
          longest[name] = words.reduce((a, b) => (b.length > a.length ? b : a), "");
        }
        let text = en[key];
        for (const [name, word] of Object.entries(longest)) text = text.split(`{${name}}`).join(word);
        // A page's count of holes, at its longest.
        text = text.split("{holes}").join("10,023");
        // A page is read on paper, not in the speech bubble, so it may run a little longer.
        expect(lineProblems(text, register === "page" ? { max: 180 } : undefined), `${quest.id}: ${key}`).toEqual([]);
        expect(blockedWords(text), key).toEqual([]);
        expect(hasEmoji(text), key).toBe(false);
        expect(text.includes("{"), `${key} has a slot left unfilled`).toBe(false);
      }
    }
  });

  it("can be cast in Puttington, for every day of a year", () => {
    for (let d = 0; d < 365; d++) {
      const day = new Date(Date.parse("2026-11-01T00:00:00Z") + d * 86400000).toISOString().slice(0, 10);
      const errands = errandsOn(day, STORYLETS, townWorld());
      expect(errands.length, day).toBe(3);
      expect(new Set(errands.map((quest) => fill(quest.giver, quest.cast))).size, day).toBe(3);
    }
  });
});

describe("the checks", () => {
  const base = { id: "test-quest", kind: "errand", title: "qWordTitle", start: "given", steps: [{ id: "one", when: { fact: "town.talked", person: "keeper:post" } }] };

  it("catch golf with no other way to do it", () => {
    const golfOnly = { ...base, steps: [{ id: "one", when: { fact: "round.finished" } }] };
    expect(validateQuest(golfOnly, { has })).toContain('test-quest: step "one" asks for golf with no other way to do it');
    const either = { ...base, steps: [{ id: "one", when: { any: [{ fact: "round.finished" }, { fact: "town.visited", building: "booth" }] } }] };
    expect(validateQuest(either, { has })).toEqual([]);
  });

  it("catch missing words, unknown facts, slots and steps", () => {
    expect(validateQuest({ ...base, title: "noSuchKey" }, { has }).join()).toMatch(/not in strings/);
    expect(validateQuest({ ...base, steps: [{ id: "one", when: { fact: "golf.played" } }] }, { has }).join()).toMatch(/not a fact/);
    expect(validateQuest({ ...base, steps: [{ id: "one", when: { fact: "town.talked", person: "{who}" } }] }, { has }).join()).toMatch(/not declared/);
    const badChoice = { ...base, steps: [{ id: "one", choices: [{ id: "a", key: "qOpinionMorning", next: "nowhere" }, { id: "b", key: "qOpinionEvening" }] }] };
    expect(validateQuest(badChoice, { has }).join()).toMatch(/not a step/);
    expect(validateQuest({ ...base, steps: [{ id: "one", when: { fact: "town.talked" }, say: "qLuckTell" }] }, { has }).join()).toMatch(/nobody to say it/);
    expect(validateQuest({ ...base, start: "talk" }, { has }).join()).toMatch(/needs a giver/);
  });

  it("catch anything that is not plain data", () => {
    expect(validateQuest({ ...base, extra: () => 1 }, { has }).join()).toMatch(/plain data/);
  });
});

describe("conditions", () => {
  it("match a fact's kind and fields, with slots filled", () => {
    const cast = { friend: "keeper:post" };
    expect(matches({ fact: "town.talked", person: "{friend}" }, fact("town.talked", { person: "keeper:post" }), cast)).toBe(true);
    expect(matches({ fact: "town.talked", person: "{friend}" }, fact("town.talked", { person: "keeper:garage" }), cast)).toBe(false);
    expect(matches({ fact: "town.talked" }, fact("town.visited", { building: "post" }), cast)).toBe(false);
    expect(matches({ fact: "town.visited", building: ["post", "garage"] }, fact("town.visited", { building: "garage" }))).toBe(true);
  });

  it("compare numbers, with par as the fact's own", () => {
    const under = fact("round.finished", { strokes: 2, par: 3 });
    const over = fact("round.finished", { strokes: 5, par: 3 });
    expect(matches({ fact: "round.finished", strokesAtMost: "par" }, under)).toBe(true);
    expect(matches({ fact: "round.finished", strokesAtMost: "par" }, over)).toBe(false);
    expect(matches({ fact: "round.finished", strokesAtLeast: 5 }, over)).toBe(true);
    expect(matches({ fact: "round.finished", ace: true }, fact("round.finished", { ace: false }))).toBe(false);
  });

  it("take any one of several", () => {
    const when = { any: [{ fact: "round.finished" }, { fact: "town.visited", building: "booth" }] };
    expect(matches(when, fact("town.visited", { building: "booth" }))).toBe(true);
    expect(matches(when, fact("round.finished", {}))).toBe(true);
    expect(matches(when, fact("town.visited", { building: "post" }))).toBe(false);
  });
});

describe("a storylet, end to end", () => {
  const storylet = STORYLETS.find((s) => s.id === "word-for-someone");
  const quest = castStorylet(storylet, townWorld(), DAY);
  const defs = (id) => (id === quest.id ? quest : null);
  const { person, friend } = quest.cast;

  it("is cast the same way every time", () => {
    expect(castStorylet(storylet, townWorld(), DAY)).toEqual(quest);
    expect(person.startsWith("walker:")).toBe(true);
    expect(friend.startsWith("keeper:")).toBe(true);
  });

  it("is offered by its giver, begun by talking to them, and runs to the end", () => {
    let quests = {};
    let offers = offersFor(quests, defs, { offered: [quest] });
    expect(offers).toEqual([{ id: offerId.start(quest.id), to: person, key: "qWordOffer", quest: quest.id }]);

    // Talking to the giver while they offer it begins it.
    let out = advance(quests, defs, fact("town.talked", { person, offer: offerId.start(quest.id) }), { day: DAY });
    quests = out.quests;
    expect(out.events).toEqual([{ type: "started", quest: quest.id }]);
    expect(quests[quest.id]).toMatchObject({ s: 0, n: 0, at: DAY, done: "" });

    // Now the friend has the step's line to say, and the giver has nothing new.
    offers = offersFor(quests, defs, { offered: [quest] });
    expect(offers.map((o) => [o.to, o.key])).toEqual([[friend, "qWordTell"]]);

    // Someone else does nothing; the friend moves it on; then the giver finishes it.
    out = advance(quests, defs, fact("town.talked", { person: "walker:nobody" }), { day: DAY });
    expect(out.quests).toBe(quests);
    out = advance(quests, defs, fact("town.talked", { person: friend, offer: offerId.step(quest.id, "tell") }), { day: DAY });
    quests = out.quests;
    expect(out.events).toEqual([{ type: "step", quest: quest.id, step: "back" }]);
    // Talking to the giver while the town has them say something else first leaves the step waiting.
    out = advance(quests, defs, fact("town.talked", { person, offer: "ace|1" }), { day: "2026-11-12" });
    expect(out.quests).toBe(quests);
    out = advance(quests, defs, fact("town.talked", { person, offer: offerId.step(quest.id, "back") }), { day: "2026-11-12" });
    quests = out.quests;
    expect(out.events).toEqual([{ type: "done", quest: quest.id }]);
    expect(quests[quest.id].done).toBe("2026-11-12");
    expect(offersFor(quests, defs, { offered: [quest] })).toEqual([]);
  });

  it("gives the same progress for the same facts", () => {
    const run = () => {
      let quests = {};
      for (const f of [fact("town.talked", { person, offer: offerId.start(quest.id) }), fact("town.talked", { person: friend, offer: offerId.step(quest.id, "tell") }), fact("town.talked", { person, offer: offerId.step(quest.id, "back") })]) quests = advance(quests, defs, f, { day: DAY }).quests;
      return quests;
    };
    expect(run()).toEqual(run());
    expect(run()[quest.id].done).toBe(DAY);
  });

  it("reads as words with its people's titles", () => {
    const line = questLine(quest, "qWordDocketTell", quest.cast);
    expect(line).not.toMatch(/\{|keeper:|qThing/);
    expect(line.startsWith("Tell the ")).toBe(true);
  });

  it("never doubles a name's own article: the records keeper is the Clerk, not the The Clerk (Decision 6)", () => {
    const line = questLine(quest, "qWordDocketTell", { ...quest.cast, friend: "keeper:records" });
    expect(line).toMatch(/^Tell the Clerk /);
    expect(line).not.toMatch(/the the/i);
  });
});

describe("choices", () => {
  const storylet = STORYLETS.find((s) => s.id === "matter-of-opinion");
  const quest = castStorylet(storylet, townWorld(), DAY);
  const defs = () => quest;

  it("wait for the player, then answer what they chose", () => {
    let quests = startQuest({}, quest, DAY);
    // Facts do not move a step that waits on a choice.
    expect(advance(quests, defs, fact("town.talked", { person: quest.cast.person }), { day: DAY }).quests).toBe(quests);
    expect(docketOf(quests, defs)[0].choices.map((c) => c.id)).toEqual(["morning", "evening"]);
    const out = choose(quests, quest, "evening", { day: DAY });
    quests = out.quests;
    expect(out.events[0]).toEqual({ type: "chose", quest: quest.id, step: "ask", choice: "evening" });
    expect(quests[quest.id].c).toEqual({ ask: "evening" });
    expect(offersFor(quests, defs)[0].key).toBe("qOpinionSaidEvening");
    expect(choose(quests, quest, "morning", { day: DAY }).quests).toBe(quests);
  });
});

describe("the Docket", () => {
  const errands = errandsOn(DAY, STORYLETS, townWorld());
  const defs = (id) => errands.find((q) => q.id === id) || null;

  it("holds at most three things, and nothing more is offered while it is full", () => {
    let quests = {};
    for (const quest of errands) quests = startQuest(quests, quest, DAY);
    expect(docketOf(quests, defs)).toHaveLength(MAX_OPEN);
    const extra = castStorylet(STORYLETS[0], townWorld(), "2026-11-11");
    const out = advance(quests, (id) => defs(id) || (id === extra.id ? extra : null), fact("town.talked", { person: fill(extra.giver, extra.cast), offer: offerId.start(extra.id) }), { day: DAY });
    expect(out.quests[extra.id]).toBeUndefined();
    expect(offersFor(quests, defs, { offered: [extra] }).some((o) => o.id === offerId.start(extra.id))).toBe(false);
  });

  it("lets an errand be set aside, never a chapter", () => {
    let quests = startQuest({}, errands[0], DAY);
    quests = setAside(quests, errands[0]);
    expect(docketOf(quests, defs)).toEqual([]);
    const chapter = { ...errands[0], id: "a-chapter", kind: "chapter" };
    const kept = startQuest({}, chapter, DAY);
    expect(setAside(kept, chapter)).toBe(kept);
  });

  it("is never offered twice once begun, and honours what a quest requires", () => {
    const quest = errands[0];
    expect(canStart(quest, {})).toBe(true);
    expect(canStart(quest, startQuest({}, quest, DAY))).toBe(false);
    expect(canStart({ ...quest, requires: { done: ["other"] } }, {})).toBe(false);
    expect(canStart({ ...quest, requires: { done: ["other"] } }, { other: { done: DAY } })).toBe(true);
    expect(canStart({ ...quest, requires: { time: ["evening"] } }, {}, { tags: new Set(["time:morning"]) })).toBe(false);
    expect(canStart({ ...quest, requires: { time: ["evening"] } }, {}, { tags: new Set(["time:evening"]) })).toBe(true);
  });
});

describe("quests by id", () => {
  it("keep their cast from the progress they were begun with", () => {
    const [today] = offeredOn(DAY);
    const quests = startQuest({}, { ...today, cast: { ...today.cast } }, DAY);
    expect(questById(today.id, quests).cast).toEqual(today.cast);
    expect(defsFor(quests, "2026-12-25")(today.id).cast).toEqual(today.cast);
    expect(questById("no-such-thing@2026-11-10", {})).toBe(null);
  });
});

describe("the review's findings, held (2026-11-10)", () => {
  const word = castStorylet(STORYLETS.find((s) => s.id === "word-for-someone"), townWorld(), DAY);
  const luck = castStorylet(STORYLETS.find((s) => s.id === "hole-for-luck"), townWorld(), DAY);

  it("moves a step with a line only when that line was said", () => {
    // Two quests waiting on the same keeper: one talk says one line and moves only that quest.
    const keeper = luck.cast.person;
    const a = { ...word, id: "a@x", cast: { ...word.cast, friend: keeper } };
    const b = { ...luck, id: "b@x", steps: [luck.steps[1]] };
    const defs = (id) => ({ "a@x": a, "b@x": b })[id] || null;
    let quests = startQuest(startQuest({}, a, DAY), b, DAY);
    const offers = offersFor(quests, defs).filter((o) => o.to === keeper);
    expect(offers).toHaveLength(2);
    quests = advance(quests, defs, fact("town.talked", { person: keeper, offer: offers[0].id }), { day: DAY }).quests;
    expect([quests["a@x"].s, quests["b@x"].s].sort()).toEqual([0, 1]);
    // The town's own remark first (an ace) moves neither.
    const before = quests;
    expect(advance(before, defs, fact("town.talked", { person: keeper, offer: "ace|1" }), { day: DAY }).quests).toBe(before);
  });

  it("finds a player's step by its id when a step is added before it", () => {
    let quests = startQuest({}, word, DAY);
    quests = advance(quests, () => word, fact("town.talked", { person: word.cast.friend, offer: offerId.step(word.id, "tell") }), { day: DAY }).quests;
    expect(quests[word.id]).toMatchObject({ s: 1, step: "back" });
    const grown = { ...word, steps: [word.steps[0], { id: "extra", when: { fact: "town.visited", building: "post" } }, word.steps[1]] };
    expect(align(quests[word.id], grown)).toMatchObject({ s: 2, step: "back" });
    expect(offersFor(quests, () => grown)[0].id).toBe(offerId.step(word.id, "back"));
    // A step gone altogether closes it rather than leaving it stuck on the Docket.
    expect(align({ ...quests[word.id], step: "", s: 9 }, word).done).not.toBe("");
  });

  it("lets a quest set aside be taken up again, while there is room", () => {
    let quests = setAside(startQuest({}, word, DAY), word);
    expect(docketOf(quests, () => word)).toEqual([]);
    quests = resume(quests, word);
    expect(docketOf(quests, () => word)).toHaveLength(1);
  });

  it("keeps today's other errands when a storylet is added", () => {
    const extra = { ...STORYLETS[0], id: "zz-new" };
    for (let d = 0; d < 60; d++) {
      const day = new Date(Date.parse("2026-11-01T00:00:00Z") + d * 86400000).toISOString().slice(0, 10);
      // By storylet: a giver already giving one that day may be recast, but the storylets chosen stay put.
      const before = errandsOn(day, STORYLETS, townWorld()).map((q) => q.base);
      const after = errandsOn(day, [...STORYLETS, extra], townWorld()).map((q) => q.base).filter((id) => id !== "zz-new");
      // Whatever stays is in the same order, and at most one is pushed out.
      expect(before.filter((id) => after.includes(id))).toEqual(after.filter((id) => before.includes(id)));
      expect(before.filter((id) => !after.includes(id)).length, day).toBeLessThanOrEqual(1);
    }
  });

  it("refuses what the store would drop, loops, unreachable steps and unknown names", () => {
    const base = { id: "test-quest", kind: "errand", title: "qWordTitle", start: "given" };
    const check = (quest) => validateQuest({ ...base, ...quest }, { has, known: () => false, isPerson: (key) => Boolean(personByKey(key)) }).join("\n");
    const two = (next, id = "a") => [{ id, key: "qOpinionMorning", next }, { id: "b", key: "qOpinionEvening" }];
    expect(check({ steps: [{ id: "one", choices: two(undefined, "after-dark") }] })).toMatch(/short id/);
    expect(check({ steps: [{ id: "one", choices: two("one") }] })).toMatch(/choices only lead forward/);
    expect(check({ steps: [{ id: "one", choices: [{ id: "a", key: "qOpinionMorning" }, { id: "a", key: "qOpinionEvening" }] }] })).toMatch(/there twice/);
    expect(check({ steps: [{ id: "one", when: { fact: "town.talked", persn: "keeper:post" } }] })).toMatch(/does not carry/);
    expect(check({ steps: [{ id: "one", when: { fact: "town.talked", person: "keeper:nobody" } }] })).toMatch(/nobody in the registry/);
    expect(check({ requires: { done: ["missing-quest"] }, steps: [{ id: "one", when: { fact: "town.visited", building: "post" } }] })).toMatch(/no quest the layer has/);
    expect(check({ steps: [{ id: "one", choices: [{ id: "a", key: "qOpinionMorning", next: "done" }, { id: "b", key: "qOpinionEvening", next: "done" }] }, { id: "two", when: { fact: "town.visited", building: "post" } }] })).toMatch(/can never be reached/);
    expect(check({ steps: [{ id: "one", when: { fact: "town.talked", person: "keeper:post" }, to: "keeper:post", say: { choice: "one", lines: { x: "qLuckTell" } } }] })).toMatch(/not an earlier step/);
  });
});
