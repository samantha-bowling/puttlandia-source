import { describe, expect, it } from "vitest";
import { emptyState, sanitizeState } from "@/rpg/store";
import { accept, decline } from "@/rpg/runtime";
import { memoriesOf } from "@/rpg/ledger";
import { fill, offerId } from "@/rpg/quests/engine";
import { offeredOn } from "@/rpg/quests/index";
import { questChoice, questFact, questOffers, questSetAside } from "@/rpg/quests/runtime";
import { lettersFor, readLetter, unreadLetters } from "@/rpg/letters";
import { activitiesFor } from "@/rpg/mount";
import { layerOffers, setOfferSource } from "@/dialogue/offers";

// The quest engine run against the layer's state (src/rpg/quests/runtime.js), as the town meets it: a storylet offered
// by its giver, begun and finished by talking and visiting, its letter at the Post Office.

const DAY = "2026-11-10";
const NOON = Date.parse(`${DAY}T12:00:00Z`);
const fact = (kind, data = {}, at = NOON) => ({ kind, data, at });
const playing = () => accept(emptyState(), 1);

// Run facts through the runtime, keeping every event.
// Events for the hand-written chapters (the prologue begins on the first fact after a yes) are left out, so each test
// sees only its own errand's.
function run(state, facts) {
  const events = [];
  for (const f of facts) {
    const out = questFact(state, f);
    state = out.state;
    events.push(...out.events.filter((event) => event.quest.includes("@")));
  }
  return { state, events };
}

// Today's errand of a given storylet, or another day's when today has none of it.
function errandFrom(id) {
  for (let d = 0; d < 30; d++) {
    const day = new Date(NOON + d * 86400000).toISOString().slice(0, 10);
    const quest = offeredOn(day).find((q) => q.base === id);
    if (quest) return { quest, day, at: Date.parse(`${day}T12:00:00Z`) };
  }
  throw new Error(`no ${id} in a month`);
}

describe("for a player who has not said yes", () => {
  it("nothing is offered, begun or kept", () => {
    for (const state of [emptyState(), decline(emptyState(), 1)]) {
      expect(questOffers(state, { now: NOON })).toEqual([]);
      const quest = offeredOn(DAY)[0];
      const out = questFact(state, fact("town.talked", { person: fill(quest.giver, quest.cast), offer: offerId.start(quest.id) }));
      expect(out.state).toBe(state);
      expect(activitiesFor(state, { today: DAY })).toEqual([]);
    }
  });
});

describe("today's errands", () => {
  it("are offered by their givers in words, three of them", () => {
    const offers = questOffers(playing(), { now: NOON });
    expect(offers).toHaveLength(3);
    for (const offer of offers) {
      expect(offer.id.startsWith("rpg|start|")).toBe(true);
      expect(offer.text).not.toMatch(/\{|keeper:|walker:|qThing/);
      expect(offer.source).toBe("rpg");
    }
  });

  it("reach the town through the shared offers service", () => {
    const stop = setOfferSource("rpg", () => questOffers(playing(), { now: NOON }));
    try {
      expect(layerOffers().map((o) => o.source)).toEqual(["rpg", "rpg", "rpg"]);
    } finally {
      stop();
    }
    expect(layerOffers()).toEqual([]);
  });
});

describe("a storylet in the town, end to end", () => {
  it("something left behind: asked, fetched, returned, and a letter at the Post Office", () => {
    const { quest, day, at } = errandFrom("left-behind");
    const { person, building } = quest.cast;
    let { state, events } = run(playing(), [
      fact("town.talked", { person, offer: offerId.start(quest.id) }, at),
      fact("town.visited", { building: building === "post" ? "garage" : "post" }, at), // the wrong building first
    ]);
    expect(events).toEqual([{ type: "started", quest: quest.id }]);
    if (building !== "post") expect(state.quests[quest.id].s).toBe(0);
    // Waiting at its building, for the pink dot.
    expect(activitiesFor(state, { today: day })).toContainEqual({ id: `quest|${quest.id}`, place: building, kind: "quest" });

    ({ state, events } = run(state, [fact("town.visited", { building }, at)]));
    expect(events).toEqual([{ type: "step", quest: quest.id, step: "bring" }]);
    // The giver now has the step's line.
    expect(questOffers(state, { now: at }).find((o) => o.to === person)?.id).toBe(offerId.step(quest.id, "bring"));

    ({ state, events } = run(state, [fact("town.talked", { person, offer: offerId.step(quest.id, "bring") }, at)]));
    expect(events).toEqual([{ type: "done", quest: quest.id }]);
    expect(state.letters).toEqual([{ id: `${quest.id}|letter`, key: "qLeftLetter", day, from: person, quest: quest.id, cast: quest.cast }]);

    const letters = lettersFor(state, { today: day });
    expect(letters).toHaveLength(1);
    expect(letters[0].name.length).toBeGreaterThan(0);
    expect(unreadLetters(letters)).toBe(1);
    expect(activitiesFor(state, { today: day })).toContainEqual({ id: "letters", place: "post", kind: "letter" });
    state = readLetter(state, letters[0].id);
    expect(unreadLetters(lettersFor(state, { today: day }))).toBe(0);
    // Never offered again.
    expect(questOffers(state, { now: at }).some((o) => o.id === offerId.start(quest.id))).toBe(false);
  });

  it("a matter of opinion: the choice is remembered by whoever asked", () => {
    const { quest, at } = errandFrom("matter-of-opinion");
    const { person } = quest.cast;
    let { state } = run(playing(), [fact("town.talked", { person, offer: offerId.start(quest.id) }, at)]);
    ({ state } = questChoice(state, quest.id, "morning", { now: at }));
    expect(memoriesOf(state.ledger, person)).toEqual([{ day: quest.id.split("@")[1].split("#")[0], quest: quest.id, choice: "morning" }]);
    expect(questOffers(state, { now: at }).find((o) => o.to === person)?.text).toBe("Mornings! I owe myself a cookie.");
    ({ state } = run(state, [fact("town.talked", { person, offer: offerId.step(quest.id, "tell") }, at)]));
    expect(state.quests[quest.id].done).not.toBe("");
  });

  it("an errand set aside leaves the Docket and is not offered again", () => {
    const quest = offeredOn(DAY)[0];
    let { state } = run(playing(), [fact("town.talked", { person: fill(quest.giver, quest.cast), offer: offerId.start(quest.id) })]);
    state = questSetAside(state, quest.id, { now: NOON });
    expect(state.quests[quest.id].aside).toBe(true);
    expect(questOffers(state, { now: NOON }).some((o) => o.id === offerId.start(quest.id))).toBe(false);
  });

  it("a hole for luck can be done without golf", () => {
    const { quest, at } = errandFrom("hole-for-luck");
    const { person } = quest.cast;
    const { state, events } = run(playing(), [
      fact("town.talked", { person, offer: offerId.start(quest.id) }, at),
      fact("town.visited", { building: "booth" }, at),
      fact("town.talked", { person, offer: offerId.step(quest.id, "tell") }, at),
    ]);
    expect(events.map((e) => e.type)).toEqual(["started", "step", "done"]);
    expect(state.quests[quest.id].done).not.toBe("");
  });
});

describe("what is kept", () => {
  it("survives a round trip through storage, and nonsense is cleaned away", () => {
    const { quest, at } = errandFrom("left-behind");
    const { state } = run(playing(), [fact("town.talked", { person: quest.cast.person, offer: offerId.start(quest.id) }, at)]);
    expect(sanitizeState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    const dirty = sanitizeState({
      v: 1,
      quests: { "ok@2026-11-10": { s: 1, n: 0, at: DAY, done: "", cast: { person: "walker:angler", bad: "<script>" }, c: { ask: "morning" } }, "bad id!": { s: 0 }, worse: "text" },
      letters: [{ id: "x|letter", key: "qLeftLetter", day: DAY, from: "walker:angler" }, { id: "y", key: "nope key", day: DAY }, null],
      read: ["x|letter", 4, "x|letter"],
    });
    expect(Object.keys(dirty.quests)).toEqual(["ok@2026-11-10"]);
    expect(dirty.quests["ok@2026-11-10"].cast).toEqual({ person: "walker:angler" });
    expect(dirty.letters.map((l) => l.id)).toEqual(["x|letter"]);
    expect(dirty.read).toEqual(["x|letter"]);
  });
});

describe("what is kept, when there is a lot of it", () => {
  it("never lets go of an open quest or a hand-written one, only the oldest finished storylets", () => {
    const quests = { "chapter-one": { s: 0, step: "a", at: "2026-01-01", done: "" }, "prologue": { s: 3, at: "2026-01-01", done: "2026-01-02" } };
    for (let i = 0; i < 450; i++) {
      const day = new Date(Date.parse("2026-02-01T00:00:00Z") + i * 86400000).toISOString().slice(0, 10);
      quests[`left-behind@${day}`] = { s: 2, at: day, done: day };
    }
    quests["word-for-someone@2025-12-01"] = { s: 0, step: "tell", at: "2025-12-01", done: "" };
    const kept = sanitizeState({ v: 1, quests }).quests;
    expect(kept["chapter-one"]).toBeDefined();
    expect(kept.prologue).toBeDefined();
    expect(kept["word-for-someone@2025-12-01"]).toBeDefined();
    expect(Object.keys(kept).filter((id) => id.startsWith("left-behind@"))).toHaveLength(400);
    expect(kept["left-behind@2026-02-01"]).toBeUndefined();
  });
});
