import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept, handleFact } from "@/rpg/runtime";
import { emptyLedger, markStory, recordFact, totals } from "@/rpg/ledger";
import { offerId } from "@/rpg/quests/engine";
import { offeredOn } from "@/rpg/quests/index";
import { questFact } from "@/rpg/quests/runtime";
import { FRIENDSHIP_STEP_MERIT, QUEST_MERIT, TRACKS, trackOf, trackPoints } from "@/rpg/tracks";
import { STANDING_STEPS, STANDING_THRESHOLDS, standingOf, standings } from "@/rpg/standing";
import { UNLOCKS, isOpen, nextGradeOpens, opensAt, promotionBonus } from "@/rpg/unlocks";
import { progressOf } from "@/rpg/progress";
import { dealOffer, openKinds } from "@/rpg/companions/care";
import { COMPANION_POOL } from "@/rpg/companions/pool";

// Milestone 3, step 3.1 (docs/rpg-milestones.md): Grade's merit in full, Standing, and the Unlocks table.

const DAY = "2026-11-10";
const NOON = Date.parse(`${DAY}T12:00:00Z`);
const playing = () => accept(emptyState(), 1);
const nextDay = (n) => new Date(NOON + n * 86400000).toISOString().slice(0, 10);
const talkOn = (ledger, person, n, device = "a") => recordFact(ledger, { fact: { kind: "town.talked", data: { person } }, device, day: nextDay(n), at: 1 });
const finished = (ledger, kind, device = "a", day = DAY) => recordFact(ledger, { fact: { kind: "quest.finished", data: { kind } }, device, day, at: 1 });

function errandFrom(id) {
  for (let d = 0; d < 30; d++) {
    const day = nextDay(d);
    const quest = offeredOn(day).find((q) => q.base === id);
    if (quest) return { quest, at: Date.parse(`${day}T12:00:00Z`) };
  }
  throw new Error(`no ${id} in a month`);
}

describe("Grade's merit in full", () => {
  it("counts a finished quest by its kind, filed by the device it was finished on", () => {
    const { quest, at } = errandFrom("left-behind");
    const { person, building } = quest.cast;
    let state = playing();
    for (const f of [
      { kind: "town.talked", data: { person, offer: offerId.start(quest.id) }, at },
      { kind: "town.visited", data: { building }, at },
      { kind: "town.talked", data: { person, offer: offerId.step(quest.id, "bring") }, at },
    ]) state = questFact(state, f, { device: "a" }).state;
    expect(state.quests[quest.id].done).toBeTruthy();
    expect(totals(state.ledger, "quest.finished", "errand").count).toBe(1);
    // Without a device (a caller that does not say), nothing is filed, and the quest still finishes.
    let quiet = playing();
    for (const f of [
      { kind: "town.talked", data: { person, offer: offerId.start(quest.id) }, at },
      { kind: "town.visited", data: { building }, at },
      { kind: "town.talked", data: { person, offer: offerId.step(quest.id, "bring") }, at },
    ]) quiet = questFact(quiet, f).state;
    expect(quiet.quests[quest.id].done).toBeTruthy();
    expect(totals(quiet.ledger, "quest.finished", "errand").count).toBe(0);
  });

  it("weighs an errand, a quest and a chapter as the design does, and a kind it does not know as nothing", () => {
    expect(QUEST_MERIT).toEqual({ errand: 20, quest: 50, chapter: 100 });
    let ledger = emptyLedger();
    const before = trackPoints(ledger, "grade");
    ledger = finished(ledger, "errand");
    ledger = finished(ledger, "chapter", "b");
    ledger = finished(ledger, "mystery");
    expect(trackPoints(ledger, "grade") - before).toBe(120);
  });

  it("adds each friendship step reached, for everyone, and never goes down", () => {
    let ledger = emptyLedger();
    for (let d = 0; d < 3; d++) ledger = talkOn(ledger, "keeper:post", d);
    expect(trackOf(ledger, "friendship", "keeper:post").step).toBe(1);
    const one = trackPoints(ledger, "grade");
    // Talking itself earns no Grade merit; the step does.
    expect(one).toBe(FRIENDSHIP_STEP_MERIT);
    for (let d = 3; d < 15; d++) ledger = talkOn(ledger, "keeper:post", d);
    expect(trackPoints(ledger, "grade")).toBe(2 * FRIENDSHIP_STEP_MERIT);
  });

  it("is fed by facts the vocabulary has, as every Track is", () => {
    expect(TRACKS.grade.feeds.filter((f) => f.kind === "quest.finished").map((f) => f.subject)).toEqual(["errand", "quest", "chapter"]);
  });
});

describe("Standing", () => {
  it("rises with stars, the province's chapter and its people's friendship, in five steps", () => {
    expect(STANDING_STEPS).toEqual(["visitor", "regular", "local", "freeholder", "freedom"]);
    expect(STANDING_THRESHOLDS[0]).toBe(0);
    // A star is 1 point since the six places (owner, 2026-11-23; 2 before).
    let ledger = emptyLedger();
    expect(standingOf(ledger, "pink-beak-atoll")).toMatchObject({ step: 0, name: "visitor", points: 0 });
    expect(standingOf(ledger, "pink-beak-atoll", { stars: 12 })).toMatchObject({ step: 1, name: "regular", points: 12 });
    ledger = markStory(ledger, "volume-one:atoll");
    expect(standingOf(ledger, "pink-beak-atoll", { stars: 12 }).points).toBe(52);
    for (let d = 0; d < 15; d++) ledger = talkOn(ledger, "local:pink-beak-atoll:kiosk", d);
    expect(standingOf(ledger, "pink-beak-atoll", { stars: 12 }).points).toBe(60);
    // Someone from elsewhere, and another province's chapter, count nothing here.
    for (let d = 0; d < 15; d++) ledger = talkOn(ledger, "keeper:post", d);
    expect(standingOf(ledger, "pink-beak-atoll", { stars: 12 }).points).toBe(60);
    expect(standingOf(ledger, "windmill-canton").points).toBe(0);
    // Nonsense stars count nothing.
    expect(standingOf(emptyLedger(), "pink-beak-atoll", { stars: "lots" }).points).toBe(0);
    expect(standingOf(emptyLedger(), "pink-beak-atoll", { stars: -9 }).points).toBe(0);
  });

  it("is worked out for every province at once from worldState's provinces", () => {
    const all = standings(emptyLedger(), [{ id: "pink-beak-atoll", provinceStars: 36 }, { id: "fondant-hills", provinceStars: 0 }]);
    expect(all["pink-beak-atoll"].name).toBe("local");
    expect(all["fondant-hills"].name).toBe("visitor");
  });
});

describe("the Unlocks table", () => {
  it("has every row of the design's table, once each", () => {
    const ids = UNLOCKS.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    const grades = Object.fromEntries(UNLOCKS.filter((r) => r.track === "grade").map((r) => [r.id, r.step]));
    expect(grades).toEqual({
      "wallet:1": 1, "permit:mulligan-voucher": 1, "permit:spirit-level": 1, "permit:pocket-watch": 1, "companions:common": 1,
      "permit:ordnance-survey": 2, "wallet:2": 3, "permit:water-wings": 4, "companions:eccentric": 5, "garden:bed-3": 5,
      "wallet:3": 6, "permit:gimme-ribbon": 7, "permit:rangefinder": 8, "permit:preferred-lie": 9,
      "charges:2": 10, "car:level-3": 10, "companions:royal": 15, "charges:3": 20,
      // The cars' second keys (step 3.5).
      "car:school-bus": 6, "car:convertible": 8, "car:golf-cart": 10, "car:wedge": 12,
    });
    expect(opensAt("flavour-permit:fondant-hills")).toEqual({ track: "standing", step: 3, key: "fondant-hills" });
    expect(opensAt("story:keeper:post")).toEqual({ track: "friendship", step: 2, key: "keeper:post" });
    expect(opensAt("companions:royal")).toEqual({ track: "grade", step: 15, key: null, or: { champions: 1 } });
    expect(opensAt("car:rover")).toEqual({ track: "standing", step: 3, key: "lunar-dairy" });
    expect(opensAt("car:camper")).toEqual({ track: "knack", step: 2, key: "driving" });
    expect(opensAt("nonsense")).toBeNull();
    expect(opensAt("favours:")).toBeNull();
    expect(opensAt("favours:*")).toBeNull();
  });

  it("walks a player from Grade 1 to 10 and opens each thing at its step, never before", () => {
    const open = (grade) => UNLOCKS.filter((r) => r.track === "grade" && !r.per && isOpen(r.id, { grade })).map((r) => r.id);
    expect(open(1)).toEqual(["wallet:1", "permit:mulligan-voucher", "permit:spirit-level", "permit:pocket-watch", "companions:common"]);
    for (let g = 1; g < 10; g++) {
      const now = open(g);
      const next = open(g + 1);
      expect(now.every((id) => next.includes(id)), `nothing closes at ${g + 1}`).toBe(true);
      const opened = next.filter((id) => !now.includes(id));
      expect(opened).toEqual(nextGradeOpens(g)?.grade === g + 1 ? nextGradeOpens(g).ids : []);
    }
    expect(isOpen("companions:royal", { grade: 3, champions: 1 })).toBe(true);
    expect(isOpen("companions:royal", { grade: 14 })).toBe(false);
    expect(isOpen("permit:typo", { grade: 99 })).toBe(false);
  });

  it("reads every key of `or` as any one of them: fantasy companions open on a volume, a Freedom or a champion (C15)", () => {
    expect(opensAt("companions:fantasy")).toEqual({ track: "deep", step: 1, key: null, or: { volumes: 1, freedoms: 1, champions: 1 } });
    expect(isOpen("companions:fantasy", { grade: 30 })).toBe(false);
    expect(isOpen("companions:fantasy", { volumes: 1 })).toBe(true);
    expect(isOpen("companions:fantasy", { freedoms: 1 })).toBe(true);
    expect(isOpen("companions:fantasy", { champions: 1 })).toBe(true);
    expect(isOpen("companions:fantasy", { volumes: 0, freedoms: 0, champions: 0 })).toBe(false);
    expect(isOpen("companions:royal", { grade: 3, freedoms: 1 })).toBe(false);
  });

  it("opens per-province, per-person and per-companion rows by that one's step only", () => {
    const progress = { standing: { "fondant-hills": 3 }, friendship: { "keeper:post": 2 }, bond: { c00000001: 1 } };
    expect(isOpen("flavour-permit:fondant-hills", progress)).toBe(true);
    expect(isOpen("flavour-permit:windmill-canton", progress)).toBe(false);
    expect(isOpen("town-change:fondant-hills", progress)).toBe(false);
    expect(isOpen("story:keeper:post", progress)).toBe(true);
    expect(isOpen("visits:keeper:post", progress)).toBe(false);
    expect(isOpen("trick:1:c00000001", progress)).toBe(true);
    expect(isOpen("accessory:1:c00000001", progress)).toBe(false);
    // A key named for something every object has is not a step reached.
    expect(isOpen("favours:constructor", { standing: {} })).toBe(false);
  });

  it("says the next grade's openings and a promotion's bonus", () => {
    expect(nextGradeOpens(1)).toEqual({ grade: 2, ids: ["permit:ordnance-survey"] });
    expect(nextGradeOpens(10)).toEqual({ grade: 12, ids: ["car:wedge"] });
    expect(nextGradeOpens(12)).toEqual({ grade: 15, ids: ["companions:royal"] });
    expect(nextGradeOpens(20)).toBeNull();
    expect([2, 9, 10, 19, 20, 31].map(promotionBonus)).toEqual([100, 100, 200, 200, 300, 400]);
  });
});

describe("the player's progress, read by the layer", () => {
  it("is worked out from the record, and nothing for a player with none", () => {
    expect(progressOf(null)).toEqual({ grade: 1, standing: {}, friendship: {}, bond: {}, knack: {}, freedoms: 0, volumes: 0, champions: 0 });
    let state = playing();
    for (let d = 0; d < 3; d++) state = handleFact(state, { kind: "town.talked", data: { person: "local:pink-beak-atoll:kiosk" } }, { device: "a", now: Date.parse(`${nextDay(d)}T10:00:00Z`) });
    const progress = progressOf(state, { provinces: [{ id: "pink-beak-atoll", provinceStars: 3 }] });
    expect(progress.friendship).toEqual({ "local:pink-beak-atoll:kiosk": 1 });
    expect(progress.standing).toEqual({ "pink-beak-atoll": 0 });
    expect(progress.grade).toBe(1);
  });

  it("counts the provinces at Freedom and the volumes finished (Volume One's finale mark only, C14)", () => {
    let state = playing();
    const provinces = [
      { id: "pink-beak-atoll", provinceStars: 120 },
      { id: "lunar-dairy", provinceStars: 119 },
      { id: "fondant-hills", provinceStars: 0 },
    ];
    expect(progressOf(state, { provinces })).toMatchObject({ freedoms: 1, volumes: 0, champions: 0 });
    state = { ...state, ledger: markStory(state.ledger, "volume-one:atoll") };
    expect(progressOf(state).volumes).toBe(0);
    state = { ...state, ledger: markStory(state.ledger, "volume-one:filed") };
    expect(progressOf(state).volumes).toBe(1);
  });

  it("decides which companions are offered: Common from the start, nothing of a tier not yet open", () => {
    expect(openKinds()).toEqual(COMPANION_POOL.filter((k) => k.tier === "common"));
    expect(openKinds({ grade: 30 }).every((k) => ["common", "eccentric", "royal"].includes(k.tier))).toBe(true);
    expect(dealOffer("seed", 0, progressOf(playing()))).toEqual(dealOffer("seed", 0));
  });
});
