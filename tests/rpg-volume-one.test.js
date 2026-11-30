import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { hasStory, memoriesOf } from "@/rpg/ledger";
import { offerId, sceneAt } from "@/rpg/quests/engine";
import { defsFor } from "@/rpg/quests/index";
import { questChoice, questFact, questOffers, questSeen, questTick } from "@/rpg/quests/runtime";
import { scenesOf } from "@/rpg/mount";
import { QUESTS } from "@/rpg/quests/data";
import { emptySave, withClaim } from "@/lib/save";
import { claimedCoins } from "@/economy/wallet";
import { claimKey, coinsFor } from "@/rpg/rewards";
import { QUEST_REWARDS } from "@/economy/sources";
import { builtQuests } from "@/rpg/compendium/build";

// Volume One's prologue and Pink-Beak Atoll's chapter, played end to end through the layer's state, the way a player
// meets them: scenes read at counters, people talked to, choices made, facts reported by the town and the districts.

const DAY = "2026-11-10";
const AT = Date.parse(`${DAY}T12:00:00Z`);
const fact = (kind, data = {}) => ({ kind, data, at: AT });
const ATOLL = "pink-beak-atoll";
const local = (id) => `local:${ATOLL}:${id}`;

// Read every line of whatever scene is playing at a place.
function read(state, building, district = null) {
  const scene = sceneAt(state.quests, defsFor(state.quests, DAY), { building, district });
  expect(scene, `a scene at ${district || "town"}:${building}`).not.toBe(null);
  return questSeen(state, scene.quest, { now: AT }).state;
}
function step(state, quest) {
  const entry = state.quests[quest];
  return entry.done ? "done" : QUESTS.find((q) => q.id === quest).steps[entry.s].id;
}
function talk(state, person, quest, stepId) {
  return questFact(state, fact("town.talked", { person, offer: stepId ? offerId.step(quest, stepId) : null }), { now: AT }).state;
}

describe("the prologue", () => {
  it("begins the moment the player says yes, and not before", () => {
    expect(questTick(emptyState(), { now: AT }).state.quests).toEqual({});
    const state = questTick(accept(emptyState(), AT), { now: AT }).state;
    expect(step(state, "prologue")).toBe("book");
    expect(scenesOf(state, { today: DAY })).toEqual(["business.scene.town.records"]);
  });

  it("plays through to the end, the Atoll's chapter opening after it", () => {
    let state = questTick(accept(emptyState(), AT), { now: AT }).state;
    state = read(state, "records"); // the Census Book
    state = read(state, "records"); // the appointment
    state = read(state, "records"); // a home
    expect(step(state, "prologue")).toBe("home");
    state = read(state, "cottage");
    // Form C: declining goes straight to the census.
    expect(sceneAt(state.quests, defsFor(state.quests, DAY), { building: "records" }).choices.map((c) => c.id)).toEqual(["yes", "no"]);
    state = questChoice(state, "prologue", "no", { now: AT }).state;
    expect(memoriesOf(state.ledger, "keeper:records")).toEqual([{ day: DAY, quest: "prologue", choice: "no" }]);
    expect(step(state, "prologue")).toBe("namesAsk");
    state = read(state, "records");
    // Three people, in any order.
    state = talk(state, "resident:flat-post-2");
    state = talk(state, "walker:angler");
    expect(step(state, "prologue")).toBe("names");
    state = talk(state, "keeper:garage");
    expect(step(state, "prologue")).toBe("counted");
    state = talk(state, "keeper:records", "prologue", "counted");
    state = read(state, "post");
    state = questFact(state, fact("pastime.finished", { pastime: "deliveries" }), { now: AT }).state;
    state = read(state, "post");
    expect(state.quests.prologue.done).toBe(DAY);
    expect(hasStory(state.ledger, "volume-one:prologue")).toBe(true);
    expect(step(state, "atoll")).toBe("travel");
  });

  it("waits for a companion when the player asks for one", () => {
    let state = questTick(accept(emptyState(), AT), { now: AT }).state;
    for (const building of ["records", "records", "records", "cottage"]) state = read(state, building);
    state = questChoice(state, "prologue", "yes", { now: AT }).state;
    expect(step(state, "prologue")).toBe("meet");
    state = questFact(state, fact("companion.cared", { companion: "dog-1", how: "brush" }), { now: AT }).state;
    expect(step(state, "prologue")).toBe("namesAsk");
  });
});

describe("Pink-Beak Atoll's chapter", () => {
  // A player who has finished the prologue.
  const ready = () => {
    let state = accept(emptyState(), AT);
    state = { ...state, quests: { prologue: { s: 99, step: "", n: 0, at: DAY, done: DAY, cast: {}, c: {}, thanked: false, aside: false } } };
    return questTick(state, { now: AT }).state;
  };

  it("plays through, by either helper, to Peregrine's postcard", () => {
    for (const helper of ["swimmer", "architect"]) {
      let state = ready();
      state = questFact(state, fact("car.arrived", { place: ATOLL }), { now: AT }).state;
      // The Warden has a line for the Enumerator, and saying it moves the chapter on.
      expect(questOffers(state, { now: AT }).find((o) => o.to === local("beach-warden"))?.text).toMatch(/Enumerator/);
      state = talk(state, local("beach-warden"), "atoll", "warden");
      state = read(state, "tribunal", ATOLL);
      state = talk(state, local("lifeguard"), "atoll", "lookout");
      state = questChoice(state, "atoll", helper, { now: AT }).state;
      const person = helper === "swimmer" ? local("swimmer") : local("sandcastle-architect");
      state = talk(state, person, "atoll", helper);
      expect(step(state, "atoll")).toBe("bring");
      // A scene in a district plays only there.
      expect(sceneAt(state.quests, defsFor(state.quests, DAY), { building: "tribunal" })).toBe(null);
      state = questChoice(state, "atoll", "twoHundredSeven", { now: AT }).state;
      expect(memoriesOf(state.ledger, local("flamingo-registrar")).map((m) => m.choice)).toEqual([helper, "twoHundredSeven"]);
      state = read(state, "post");
      state = read(state, "records");
      expect(state.quests.atoll.done).toBe(DAY);
      expect(hasStory(state.ledger, "volume-one:atoll")).toBe(true);
    }
  });

  it("waits for the prologue", () => {
    const state = questTick(accept(emptyState(), AT), { now: AT }).state;
    expect(state.quests.atoll).toBeUndefined();
  });
});

describe("what the chapters pay", () => {
  it("is paid once, as an economy claim the wallet counts", () => {
    const prologue = QUESTS.find((q) => q.id === "prologue");
    expect(coinsFor(prologue)).toBe(300);
    let save = withClaim(emptySave("d1"), claimKey("prologue"), coinsFor(prologue));
    expect(claimedCoins(save, DAY)).toBe(300);
    // Claiming again changes nothing.
    expect(withClaim(save, claimKey("prologue"), 300)).toBe(save);
    save = withClaim(save, claimKey("atoll"), coinsFor(QUESTS.find((q) => q.id === "atoll")));
    expect(claimedCoins(save, DAY)).toBe(700);
    // A quest pays at most its own amount; a quest the economy does not list, or a made-up source, pays nothing.
    expect(claimedCoins(withClaim(emptySave("d1"), "quest:prologue", 9999), DAY)).toBe(300);
    expect(claimedCoins(withClaim(emptySave("d1"), "quest:greedy", 300), DAY)).toBe(0);
    expect(claimedCoins(withClaim(emptySave("d1"), "madeup:x", 300), DAY)).toBe(0);
  });

  it("names only quests the layer has", () => {
    // The hand-written quests, and the chapters built from the packs (milestone 7; four since the release).
    const built = builtQuests();
    for (const id of Object.keys(QUEST_REWARDS)) expect(QUESTS.some((q) => q.id === id) || built.some((q) => q.id === id), id).toBe(true);
  });
});
