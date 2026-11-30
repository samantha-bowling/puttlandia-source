import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyLedger, hasStory, markStory } from "@/lib/ledger";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { personByKey } from "@/people/registry";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { VOLUME_TWO, VOLUME_TWO_IDS } from "@/rpg/quests/volume-two";
import { advance, canStart, docketOf, offersFor, partLines, resolveLines, startGiven, stepLine } from "@/rpg/quests/engine";
import { validateQuest } from "@/rpg/quests/validate";
import { contextFor, questChoice, questTick, storyCompanionsOwed } from "@/rpg/quests/runtime";
import { walkQuest } from "@/rpg/compendium/walk";
import { isVolumeOpen, volumeState } from "@/rpg/compendium/engine";
import { volumeProblems } from "@/rpg/compendium/form";
import { compendiumContext } from "@/rpg/compendium/report";
import { shelfOf, nextPlace } from "@/rpg/compendium/shelf";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { subjectsOf } from "@/rpg/ledger";
import { trackPoints } from "@/rpg/tracks";
import { coolOnes, regardOf } from "@/rpg/regard";
import { buntingOnFence, buoyByPond, keepsakesOf, photoOnWall, shelfHolds, wearOf } from "@/rpg/keepsakes";
import { stampsOf, STORY_STAMPS } from "@/rpg/moments";
import { STORY_PRIZES, storyPrizesIn } from "@/economy/prizes";
import { QUEST_REWARDS } from "@/economy/sources";
import { catalogueItem } from "@/economy/catalogue";
import { designById } from "@/economy/finish";
import { hasDecalArt } from "@/lib/decal-art";
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { COMPANION_POOL, STORY_NAMES, kindOf, tierProblems } from "@/rpg/companions/pool";
import { dealNames, storyCompanionId, welcomeStory } from "@/rpg/companions/care";
import { GIFTS, giftsHeld } from "@/rpg/gifts";
import { DRIVES, drivesDue, setOff, stepDrives } from "@/rpg/pastimes/story-drives";
import { WEAR } from "@/game/wear";
import { HOME } from "@/game/home-layout";
import { afterwardsOffers, bigLoopPlaced, coursePlaced, courseStage, kioskPlaced } from "@/rpg/lens/volume-two";

// Volume Two played whole (docs/design/m8-volume-two.md 14), from the facts, on a fresh layer: every step opens and
// closes, both orders of Fondant Hills and Lunar Dairy, drives finished by their facts, the warm choices warm the right
// person and cool nobody, and the finale gives the duckling, the keepsakes, the stamp and the decal. Nothing opens
// before 13 March 2027, without Volume One filed, or (the real record) without its read-through.

const en = TRANSLATIONS.en;
const has = (key) => typeof en[key] === "string";
const DEFS = Object.fromEntries(QUESTS.map((quest) => [quest.id, quest]));
const V2 = VOLUMES.find((v) => v.id === "volume-two");
// The volume as it will be once read through (PR 7), for playing it here; the real record stays dark.
const READ = { ...V2, readThrough: { by: "owner", on: "2026-12-03" } };
const OPEN_VOLUMES = VOLUMES.map((v) => (v.id === "volume-two" ? READ : v));
const OPENS = "2027-03-13";
const DAY = "2027-03-20";
const NOON = Date.parse(`${DAY}T12:00:00Z`);
const WEST = "local:windmill-canton:west-miller";
const EAST = "local:windmill-canton:east-miller";
const ORDER = ["v2-opening", "v2-canton", "v2-atoll", "v2-fondant", "v2-dairy", "v2-course", "v2-race", "v2-table"];

const filedLedger = () => markStory(emptyLedger(), VOLUME_ONE.filed);
// The engine's context with the volume as read through.
const ctxFor = ({ quests, ledger, day = DAY, volumes = OPEN_VOLUMES }) => ({
  day,
  volumeOpen: (id) => isVolumeOpen(id, { volumes, progress: quests, defs: DEFS, ledger, day, accepted: true }),
  story: (mark) => hasStory(ledger, mark),
});
const given = () => QUESTS.filter((q) => q.start === "given");
const begin = (quests, ledger, day = DAY) => startGiven(quests, given(), ctxFor({ quests, ledger, day })).quests;

// Walk one chapter to its end; its finish mark filed as the runtime files it.
function walk(quests, ledger, id, { pick, drive } = {}) {
  const out = walkQuest(DEFS[id], { quests, day: DAY, pick, drive });
  expect(out.done, id).toBe(true);
  expect(out.golf, id).toBe(0);
  return { quests: out.quests, ledger: markStory(ledger, DEFS[id].finish.mark) };
}

function playThrough(middle = ["v2-fondant", "v2-dairy"], opts = {}) {
  let ledger = filedLedger();
  let quests = { prologue: { s: 1, step: "", n: 0, at: "2026-12-01", done: "2026-12-01" } };
  quests = begin(quests, ledger);
  const seen = [];
  for (const id of ["v2-opening", "v2-canton", "v2-atoll", ...middle, "v2-course", "v2-race", "v2-table"]) {
    expect(quests[id], `${id} begun`).toBeTruthy();
    seen.push(id);
    ({ quests, ledger } = walk(quests, ledger, id, opts));
    quests = begin(quests, ledger);
  }
  return { quests, ledger, seen };
}

describe("Volume Two in the form (A)", () => {
  it("is VOLUMES' second, dark: every check passes but the read-through (A9), as a dark volume reports", () => {
    expect(VOLUMES.map((v) => v.id)).toEqual(["volume-one", "volume-two"]);
    expect(V2.readThrough).toBeNull();
    expect(V2.opens.on).toBe(OPENS);
    const problems = volumeProblems(V2, compendiumContext());
    expect(problems.map((p) => p.check)).toEqual(["A9"]);
    // Once read through before its day, nothing is left.
    expect(volumeProblems(READ, compendiumContext(OPEN_VOLUMES))).toEqual([]);
  });

  it("names its eight quests by id, the finale's mark its own finish, and every reward the Catalogue or the claims know", () => {
    expect(V2.chapters.map((c) => c.quest)).toEqual(ORDER.slice(0, 7));
    expect(V2.finale.quest).toBe("v2-table");
    expect(DEFS["v2-table"].finish.mark).toBe("volume-two:resumed");
    expect(V2.tentpole).toEqual({ quest: "v2-race", live: { rule: "summer:second-saturday", stamp: "stamp-v2-there", keepsake: "keepsake-v2-race-ribbons" } });
    for (const row of V2.cast) expect(personByKey(row.key), row.key).toBeTruthy();
  });
});

describe("the chapters (2)", () => {
  it("are the eight, in QUESTS, chapters with a page, a title and a finish, every one well made", () => {
    expect([...VOLUME_TWO.chapters.map((q) => q.id), VOLUME_TWO.finale.id]).toEqual(ORDER);
    expect(VOLUME_TWO_IDS.resumed).toBe("volume-two:resumed");
    const ids = new Set(QUESTS.map((q) => q.id));
    for (const id of ORDER) {
      const quest = DEFS[id];
      expect(ids.has(id), id).toBe(true);
      expect(quest.kind).toBe("chapter");
      expect(quest.page.length, id).toBeGreaterThan(0);
      expect(quest.finish.page.length, id).toBeGreaterThan(0);
      expect(validateQuest(quest, { has, known: (q) => ids.has(q), isPerson: (k) => Boolean(personByKey(k)), questOf: (q) => DEFS[q] || null }), id).toEqual([]);
    }
  });

  it("give every step a Docket line that is a key, and every choice a reply", () => {
    for (const id of ORDER) {
      for (const step of DEFS[id].steps) {
        const lines = [step.docket, ...(step.dockets || [])].filter(Boolean);
        expect(lines.length, `${id}.${step.id}`).toBeGreaterThan(0);
        for (const key of lines) expect(has(key), key).toBe(true);
        for (const choice of step.choices || []) expect(has(choice.reply), `${id}.${step.id}.${choice.id}`).toBe(true);
      }
    }
  });

  it("name only the drives the drives' registry has, each its own chapter's", () => {
    const named = ORDER.flatMap((id) => DEFS[id].steps.flatMap((step) => stepDrives(id, step.id)));
    expect(named.sort()).toEqual(Object.keys(DRIVES).sort());
  });

  it("say the Angler's three lines in turn, and the millers' two each, in either order", () => {
    const opening = DEFS["v2-opening"];
    const angler = opening.steps.find((s) => s.id === "angler");
    let quests = { "v2-opening": { s: 1, step: "angler", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } };
    const defs = (id) => DEFS[id];
    const said = [];
    for (let i = 0; i < 3; i++) {
      const offer = offersFor(quests, defs).find((o) => o.to === "walker:angler");
      said.push(offer.key);
      quests = walkStep(quests, defs, { kind: "town.talked", data: { person: "walker:angler", offer: offer.id } });
    }
    expect(said).toEqual(["vo2O12", "vo2O13", "vo2O14"]);
    expect(quests["v2-opening"].step).toBe("fold");
    expect(stepLine(angler, quests["v2-opening"])).toBe("vo2O14");

    const canton = DEFS["v2-canton"];
    const sides = canton.steps.find((s) => s.id === "sides");
    expect([0, 1].map((i) => partLines(sides, i))).toEqual([
      ["vo2W7", "vo2W8"],
      ["vo2W9", "vo2W10"],
    ]);
    for (const order of [
      [EAST, WEST],
      [WEST, EAST],
    ]) {
      let q = { "v2-canton": { s: 1, step: "sides", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } };
      const heard = [];
      for (const who of order) {
        for (let i = 0; i < 2; i++) {
          const offer = offersFor(q, defs).find((o) => o.to === who);
          heard.push(offer.key);
          // A talk that is not the part's own line (another offer) leaves it waiting.
          q = walkStep(q, defs, { kind: "town.talked", data: { person: who, offer: "rpg|start|elsewhere" } });
          q = walkStep(q, defs, { kind: "town.talked", data: { person: who, offer: offer.id } });
        }
      }
      expect(heard.sort()).toEqual(["vo2W10", "vo2W7", "vo2W8", "vo2W9"]);
      expect(q["v2-canton"].step).toBe("persuade");
      expect(docketOf({ "v2-canton": { ...q["v2-canton"], step: "sides", s: 1, n: 0 } }, defs)[0].parts.map((p) => p.docket)).toEqual(["vo2D5", "vo2D6"]);
    }
  });

  it("read the starting cow at the race's start, from the Dairy's choice; the plain line before it", () => {
    const start = DEFS["v2-race"].steps.find((s) => s.id === "start");
    for (const [cow, key] of [
      ["buttercup", "vo2R5"],
      ["clover", "vo2R6"],
      ["primrose", "vo2R7"],
    ]) {
      const lines = resolveLines(start.scene, {}, { progress: { "v2-dairy": { c: { signal: cow } } } });
      expect(lines.map((l) => l.key)).toContain(key);
    }
    expect(resolveLines(start.scene, {}, { progress: {} }).map((l) => l.key)).toContain("vo2R9");
  });

  it("show the pink pineapple's line only to a player who has grown it", () => {
    const cookoff = DEFS["v2-table"].steps.find((s) => s.id === "cookoff");
    expect(resolveLines(cookoff.scene, {}, { grown: () => false }).map((l) => l.key)).not.toContain("vo2T30");
    expect(resolveLines(cookoff.scene, {}, { grown: (id) => id === "pinkpineapple" }).map((l) => l.key)).toContain("vo2T30");
  });

  it("keep every line to the voice rules", () => {
    for (const id of ORDER) {
      const quest = DEFS[id];
      for (const step of quest.steps) {
        const keys = [...[].concat(step.say || []).filter((k) => typeof k === "string"), ...(step.says || []).flatMap((p) => [].concat(p.say)), ...(step.choices || []).flatMap((c) => [c.key, c.reply])];
        for (const key of keys) expect(lineProblems(en[key]), key).toEqual([]);
        for (const line of [...(step.scene || []), ...(step.after || [])]) expect(lineProblems(en[line.key], line.who === "narrator" ? { max: 180 } : undefined), line.key).toEqual([]);
      }
    }
  });
});

// One fact through the engine (a tiny walker for the tests of a single step).
function walkStep(quests, defs, fact) {
  return advance(quests, defs, { ...fact, at: NOON }, { day: DAY }).quests;
}

describe("played whole, from the facts (B, C)", () => {
  it("opens the chapters in order, Fondant and the Dairy together, and finishes in either order of the two", () => {
    for (const middle of [
      ["v2-fondant", "v2-dairy"],
      ["v2-dairy", "v2-fondant"],
    ]) {
      const { quests, ledger, seen } = playThrough(middle);
      expect(seen.length).toBe(8);
      for (const id of ORDER) expect(quests[id]?.done, id).toBeTruthy();
      expect(hasStory(ledger, "volume-two:resumed")).toBe(true);
      const s = volumeState(READ, { progress: quests, defs: DEFS, ledger, day: DAY, accepted: true, volumes: OPEN_VOLUMES });
      expect(s).toMatchObject({ open: true, done: true, next: null });
    }
  });

  it("gives Fondant and the Dairy together after the Atoll, and the course only after both", () => {
    let ledger = filedLedger();
    let quests = begin({}, ledger);
    for (const id of ["v2-opening", "v2-canton", "v2-atoll"]) {
      expect(quests["v2-fondant"], id).toBeUndefined();
      ({ quests, ledger } = walk(quests, ledger, id));
      quests = begin(quests, ledger);
    }
    expect(quests["v2-fondant"]).toBeTruthy();
    expect(quests["v2-dairy"]).toBeTruthy();
    ({ quests, ledger } = walk(quests, ledger, "v2-dairy"));
    quests = begin(quests, ledger);
    expect(quests["v2-course"]).toBeUndefined();
    ({ quests, ledger } = walk(quests, ledger, "v2-fondant"));
    quests = begin(quests, ledger);
    expect(quests["v2-course"]).toBeTruthy();
  });

  it("finishes every chapter whichever choices are made and however each drive arrives", () => {
    for (let which = 0; which < 3; which++) {
      for (const outcome of ["arrived", "level", "tilted", "alongside", "ahead", "behind"]) {
        const { quests } = playThrough(undefined, { pick: (step) => step.choices[Math.min(which, step.choices.length - 1)].id, drive: () => outcome });
        expect(quests["v2-table"].done).toBeTruthy();
      }
    }
  });

  it("keeps a drive's outcome as its step's choice, and waits through another chapter's drive", () => {
    let ledger = filedLedger();
    let quests = begin({}, ledger);
    for (const id of ["v2-opening", "v2-canton", "v2-atoll"]) {
      ({ quests, ledger } = walk(quests, ledger, id));
      quests = begin(quests, ledger);
    }
    const out = walkQuest(DEFS["v2-fondant"], { quests, day: DAY, drive: () => "tilted" });
    expect(out.quests["v2-fondant"].c.cake).toBe("tilted");
    // The course's two deliveries: one at a time, the other still due; another chapter's arrival moves neither.
    let q = { "v2-course": { s: 1, step: "parts", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } };
    const defs = (id) => DEFS[id];
    const state = { optIn: "accepted", quests: q };
    expect(drivesDue(state, "v2-course")).toEqual(["v2-sluice", "v2-buoys"]);
    q = walkStep(q, defs, { kind: "pastime.finished", data: { pastime: "drive:v2-buoys", chapter: "v2-table", outcome: "arrived" } });
    expect(q["v2-course"].n).toBe(0);
    q = walkStep(q, defs, { kind: "pastime.finished", data: { pastime: "drive:v2-buoys", chapter: "v2-course", outcome: "arrived" } });
    expect(drivesDue({ ...state, quests: q }, "v2-course")).toEqual(["v2-sluice"]);
    q = walkStep(q, defs, { kind: "pastime.finished", data: { pastime: "drive:v2-sluice", chapter: "v2-course", outcome: "arrived" } });
    expect(q["v2-course"].step).toBe("inspect");
  });

  it("sets off one of an all step's drives only while that part is still to do", () => {
    const base = accept(emptyState(), NOON);
    const at = (n) => ({ ...base, quests: { "v2-course": { s: 1, step: "parts", n, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } } });
    expect(setOff(at(0), { id: "v2-buoys", quest: "v2-course", step: "parts", today: DAY })).toBeTruthy();
    expect(setOff(at(0b10), { id: "v2-buoys", quest: "v2-course", step: "parts", today: DAY })).toBeNull();
    expect(setOff(at(0b10), { id: "v2-sluice", quest: "v2-course", step: "parts", today: DAY })).toBeTruthy();
    expect(setOff(at(0), { id: "v2-cake", quest: "v2-course", step: "parts", today: DAY })).toBeNull();
  });
});

describe("nothing opens before its time (gates)", () => {
  const opening = () => DEFS["v2-opening"];
  it("never before 13 March 2027, even read through and with Volume One filed", () => {
    const ledger = filedLedger();
    expect(canStart(opening(), {}, ctxFor({ quests: {}, ledger, day: "2027-03-12" }))).toBe(false);
    expect(canStart(opening(), {}, ctxFor({ quests: {}, ledger, day: OPENS }))).toBe(true);
  });
  it("never without Volume One filed", () => {
    expect(canStart(opening(), {}, ctxFor({ quests: {}, ledger: emptyLedger(), day: "2027-06-01" }))).toBe(false);
  });
  it("never without its read-through: the real record, through the runtime, any day", () => {
    let state = accept(emptyState(), NOON);
    state = { ...state, ledger: markStory(state.ledger, VOLUME_ONE.filed), quests: { prologue: { s: 1, step: "", n: 0, at: "2026-12-01", done: "2026-12-01" } } };
    for (const day of ["2027-03-13", "2027-06-12", "2030-01-01"]) {
      const now = Date.parse(`${day}T12:00:00Z`);
      expect(contextFor(state, now).volumeOpen("volume-two"), day).toBe(false);
      expect(questTick(state, { now }).state.quests["v2-opening"], day).toBeUndefined();
    }
    expect(canStart(opening(), {}, ctxFor({ quests: {}, ledger: filedLedger(), day: "2027-06-01", volumes: VOLUMES }))).toBe(false);
  });
  it("keeps the dark volume off the Records Office shelf, so its day is never named", () => {
    const state = { ...accept(emptyState(), NOON), quests: { prologue: { s: 1, step: "", n: 0, at: "2026-12-01", done: "2026-12-01" } } };
    const shelf = shelfOf(state, { defs: (id) => DEFS[id] || null, day: "2027-06-01" });
    expect(shelf.map((v) => v.id)).toEqual(["volume-one"]);
    expect(nextPlace(shelf)).toEqual({ number: 2, opensOn: null });
    // Read through, it is there with its day, once Volume One is filed.
    const read = shelfOf({ ...state, ledger: filedLedger() }, { volumes: OPEN_VOLUMES, defs: (id) => DEFS[id] || null, day: "2027-02-01" });
    expect(read.map((v) => [v.id, v.open, v.opensOn])).toEqual([
      ["volume-one", true, null],
      ["volume-two", false, OPENS],
    ]);
    expect(shelfOf({ ...state, ledger: filedLedger() }, { volumes: OPEN_VOLUMES, defs: (id) => DEFS[id] || null, day: OPENS })[1].open).toBe(true);
  });
  it("draws nothing of it for a player who has not begun it", () => {
    const state = { ...accept(emptyState(), NOON), ledger: filedLedger() };
    expect(courseStage(state)).toEqual({ lock: null, bunting: null, buoys: false, named: null, table: false });
    expect(coursePlaced(state, { bridges: [{ id: "b1", s: 50 }] })).toEqual([]);
    expect(bigLoopPlaced(state)).toEqual([]);
    expect(kioskPlaced(state)).toEqual([]);
    expect(afterwardsOffers(state, DAY)).toEqual([]);
    expect(keepsakesOf(state).filter((k) => k.id.startsWith("keepsake-v2"))).toEqual([]);
    expect(storyCompanionsOwed(state)).toBe(state);
  });
});

describe("choices that warm (8)", () => {
  const device = "dev-a";
  const atPersuade = () => {
    const state = accept(emptyState(), NOON);
    return { ...state, ledger: filedLedger(), quests: { "v2-canton": { s: 2, step: "persuade", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } } };
  };
  it("warm the West Miller on the first two, the East Miller on the third, and cool nobody", () => {
    for (const [choice, warmed, other] of [
      ["won", WEST, EAST],
      ["flour", WEST, EAST],
      ["east", EAST, WEST],
    ]) {
      const before = atPersuade();
      const out = questChoice(before, "v2-canton", choice, { now: NOON, device });
      expect(out.state.quests["v2-canton"].step, choice).toBe("ride");
      expect(subjectsOf(out.state.ledger, "dialogue.chose").map((s) => s.subject)).toContain(`${warmed}:spoke`);
      expect(trackPoints(out.state.ledger, "friendship", warmed) - trackPoints(before.ledger, "friendship", warmed), choice).toBeGreaterThanOrEqual(2);
      expect(subjectsOf(out.state.ledger, "dialogue.chose").map((s) => s.subject)).not.toContain(`${other}:spoke`);
      expect(coolOnes(out.state.ledger, { day: DAY })).toEqual([]);
      for (const person of [WEST, EAST]) expect(regardOf(out.state.ledger, person, { day: DAY }).cool).toBe(0);
    }
  });
  it("give the East Miller the garden's dish at the invitation, in the gift log as itself, taking nothing", () => {
    const state = accept(emptyState(), NOON);
    const before = { ...state, ledger: filedLedger(), garden: { ...(state.garden || {}), basket: { tomato: 2 } }, quests: { "v2-table": { s: 0, step: "invite", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } } };
    const out = questChoice(before, "v2-table", "garden", { now: NOON, device });
    expect(subjectsOf(out.state.ledger, "item.given").map((s) => s.subject)).toEqual([EAST]);
    expect(out.state.gifts[`${DAY}|${EAST}`]).toBe("dish-garden");
    expect(en["gift_dish-garden"]).toBe("a dish from your garden, for the Long Table");
    expect(GIFTS["dish-garden"].from).toBe("story");
    expect(giftsHeld(out.state)).toEqual(giftsHeld(before));
    expect(coolOnes(out.state.ledger, { day: DAY })).toEqual([]);
    // The other two give nothing.
    for (const choice of ["pie", "chair"]) expect(questChoice(before, "v2-table", choice, { now: NOON, device }).state.gifts || {}).toEqual(before.gifts || {});
  });
  it("never take a side: no Volume Two choice files town.sided", () => {
    for (const id of ORDER) for (const step of DEFS[id].steps) for (const choice of step.choices || []) expect(JSON.stringify(choice)).not.toMatch(/sided|cools/);
  });
});

describe("the finale's rewards (6, 7)", () => {
  // Played on DAY, after the volume's opening day: what its marks and claims give is held only from that day by the
  // reading device's clock (m8 14b), so the clock reads DAY here.
  beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOON }));
  afterEach(() => vi.useRealTimers());
  const finished = (middle) => {
    const { quests, ledger } = playThrough(middle, { pick: (step) => (step.id === "hatch" ? "pending" : step.id === "bunting" ? "navyPink" : step.id === "course" ? "mile" : step.choices[0].id) });
    return { ...accept(emptyState(), NOON), quests, ledger };
  };

  it("pays 3,100 coins across its eight claims, by quest id as Volume One's", () => {
    const coins = ORDER.map((id) => QUEST_REWARDS[id]);
    expect(coins).toEqual([300, 400, 400, 300, 300, 400, 500, 500]);
    expect(coins.reduce((a, b) => a + b, 0)).toBe(3100);
    expect(V2.rewards.coins).toEqual(ORDER);
  });

  it("holds the nine keepsakes by their marks, the shelf's four in the order earned, the sash worn", () => {
    const state = finished();
    const held = keepsakesOf(state).filter((k) => k.id.startsWith("keepsake-v2")).map((k) => k.id);
    expect(held).toEqual(V2.rewards.keepsakes.filter((id) => id !== "keepsake-v2-race-ribbons"));
    for (const id of V2.rewards.keepsakes) expect(catalogueItem(id)?.kind, id).toBe("keepsake");
    expect(shelfHolds(state)).toEqual(["case-file", "lock-key", "bell", "recipe"]);
    expect(photoOnWall(state)).toBe(true);
    expect(buntingOnFence(state)).toEqual(["#2a3f8f", "#e98aa6"]);
    expect(buoyByPond(state)).toBe(true);
    expect(wearOf(state)).toEqual(["satchel", "sash"]);
    expect(WEAR).toContain("sash");
    // The ribbons rack from the first race day the player was there for (PR 6 files the mark).
    const there = { ...state, ledger: markStory(state.ledger, "there:volume-two:2027") };
    expect(keepsakesOf(there).map((k) => k.id)).toContain("keepsake-v2-race-ribbons");
  });

  it("puts the dairy's bell before the hills' bunting on the shelf when the dairy was done first", () => {
    let ledger = filedLedger();
    let quests = begin({}, ledger);
    for (const [id, day] of [
      ["v2-opening", "2027-03-14"],
      ["v2-canton", "2027-03-15"],
      ["v2-atoll", "2027-03-16"],
      ["v2-dairy", "2027-03-17"],
      ["v2-fondant", "2027-03-18"],
    ]) {
      const out = walkQuest(DEFS[id], { quests, day });
      quests = begin(out.quests, (ledger = markStory(ledger, DEFS[id].finish.mark)));
    }
    const state = { ...accept(emptyState(), NOON), quests, ledger };
    expect(shelfHolds(state)).toEqual(["case-file", "lock-key", "bell"]);
  });

  it("stamps RACE RESUMED with the finale, and nothing for the chapters before it", () => {
    const state = finished();
    const stamps = stampsOf(state, { defs: (id) => DEFS[id] || null });
    const v2 = stamps.filter((s) => s.id.startsWith("stamp-v2") || /volume-two/.test(s.id));
    expect(v2.map((s) => s.id)).toEqual(["stamp-v2-resumed"]);
    expect(v2[0]).toMatchObject({ words: "stampRaceResumed", sub: "stampEnumeratorRealm", ink: "#e98aa6" });
    expect(Object.keys(STORY_STAMPS)).toEqual(V2.rewards.stamps);
    for (const look of Object.values(STORY_STAMPS)) for (const key of [look.words, look.sub]) expect(has(key), key).toBe(true);
  });

  it("holds The Marshal once race day's claim is paid: never sold, every car can wear it", () => {
    expect(STORY_PRIZES.map((p) => [p.id, p.design, p.claim, p.source])).toEqual([["story-marshal", "marshal", "quest:v2-race", "ministry"]]);
    expect(designById("marshal")).toMatchObject({ kind: "decal", source: "ministry", name: "The Marshal" });
    expect(hasDecalArt("marshal")).toBe(true);
    expect(storyPrizesIn({})).toEqual([]);
    expect(storyPrizesIn({ "quest:v2-race": 500 }).map((p) => p.id)).toEqual(["story-marshal"]);
    expect(catalogueItem("story-marshal")).toBeNull();
  });

  it("brings the duckling home, named as chosen, once and on every device the same", () => {
    const state = finished();
    const out = storyCompanionsOwed(state);
    const ducks = out.companions.list.filter((c) => c.kind === "mallard");
    expect(ducks).toEqual([{ id: storyCompanionId("mallard"), kind: "mallard", coat: "mallard", name: "pending", since: DAY }]);
    expect(storyCompanionsOwed(out)).toBe(out);
    expect(welcomeStory(out, { kind: "mallard", name: "photoFinish", today: DAY })).toBe(out);
    // Not before the mark, not under a name the story does not give.
    expect(welcomeStory(accept(emptyState(), NOON), { kind: "mallard", name: "pending", today: DAY }).companions?.list || []).toEqual([]);
    expect(welcomeStory({ ...state, companions: undefined }, { kind: "mallard", name: "biscuit", today: DAY }).companions?.list || []).toEqual([]);
  });

  it("brings her home with the finale's own choice, through the runtime", () => {
    let state = accept(emptyState(), NOON);
    state = { ...state, ledger: filedLedger(), quests: { "v2-table": { s: 5, step: "hatch", n: 0, at: DAY, done: "", cast: {}, c: { invite: "pie" }, thanked: false, aside: false } } };
    const out = questChoice(state, "v2-table", "photoFinish", { now: NOON, device: "dev-a" });
    expect(out.state.quests["v2-table"].done).toBe(DAY);
    expect(hasStory(out.state.ledger, "volume-two:resumed")).toBe(true);
    expect(out.state.companions.list.map((c) => [c.kind, c.name])).toEqual([["mallard", "photoFinish"]]);
  });
});

describe("the duckling in the pool (7)", () => {
  it("is in the pool once, a story kind opened by the volume's mark, at a duckling's size", () => {
    // The pool is append-only: entries added after her (the dealt provinces' Provincial companions) sit after her.
    const mallard = kindOf("mallard");
    expect(COMPANION_POOL.filter((kind) => kind.id === "mallard")).toEqual([mallard]);
    expect(mallard).toMatchObject({ asset: "duck-base", class: "home", tier: "story", opens: { story: "volume-two:resumed" }, size: 0.34 });
    expect(tierProblems(mallard)).toEqual([]);
    expect(mallard.coats[0].params).toMatchObject({ plumage: "#8A6A48", wing: "#6E5236" });
    for (const key of [...Object.values(mallard.voice), ...mallard.lines, mallard.coats[0].word]) expect(has(key), key).toBe(true);
  });
  it("has names only her story gives, never dealt to Form C", () => {
    expect(STORY_NAMES).toEqual(["photoFinish", "pending", "twoHundredFourteen"]);
    expect(DEFS["v2-table"].steps.find((s) => s.id === "hatch").choices.map((c) => c.id)).toEqual(STORY_NAMES);
    for (let i = 0; i < 200; i++) for (const name of dealNames(`seed-${i}`, { kind: "duck", coat: "buff" })) expect(STORY_NAMES).not.toContain(name);
  });
});

describe("the lens (9)", () => {
  const bridges = [
    { id: "duckway-bridge-a", s: 120 },
    { id: "duckway-bridge-b", s: 260 },
    { id: "duckway-bridge-c", s: 400 },
  ];
  const ids = (state) => coursePlaced(state, { bridges }).map((p) => p.id);
  const atStep = (quests, id, step, n = 0) => ({ ...quests, [id]: { s: DEFS[id].steps.findIndex((s) => s.id === step), step, n, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false } });

  it("grows the course on the map by chapter, the table only while the finale is open", () => {
    const { quests, ledger } = playThrough(undefined, { pick: (step) => (step.id === "course" ? "paddle" : step.choices[0].id) });
    const state = (q) => ({ ...accept(emptyState(), NOON), ledger, quests: q });
    const upTo = (last) => Object.fromEntries(ORDER.slice(0, ORDER.indexOf(last) + 1).map((id) => [id, quests[id]]));

    expect(ids(state(upTo("v2-opening")))).toEqual([]);
    expect(courseStage(state(upTo("v2-canton"))).lock).toBe("weathered");
    expect(ids(state(upTo("v2-fondant")))).toEqual(["v2-lock", ...bridges.flatMap((b) => [`v2-bunting-lamp:${b.id}:-1`, `v2-bunting-lamp:${b.id}:1`, `v2-bunting:${b.id}`])]);
    const parts = state(atStep(upTo("v2-dairy"), "v2-course", "inspect"));
    expect(courseStage(parts)).toMatchObject({ lock: "canton", buoys: true, named: null });
    const named = coursePlaced(state(upTo("v2-course")), { bridges });
    expect(named.find((p) => p.id === "v2-lock").params).toMatchObject({ model: { colorway: "canton" }, sign: "The Long Paddle" });
    expect(named.some((p) => p.asset === "sandcastle-ddc562")).toBe(true);
    const open = coursePlaced(state(atStep(upTo("v2-race"), "v2-table", "cookoff")), { bridges });
    // One long table of four, end to end, and two lanterns on one bank, set back off the road (the owner, 2026-11-25).
    const tables = open.filter((p) => p.asset === "heavy-timber-picnic-table-1ac060");
    expect(tables.length).toBe(4);
    expect(tables.every((p) => p.params.line === 2.4 && p.params.model.length === 2.4)).toBe(true);
    expect(tables.every((p) => p.params.clear > 0 && p.params.row === "long-table")).toBe(true);
    expect(open.filter((p) => p.asset === "lantern-post-f47665").length).toBe(2);
    expect(coursePlaced(state(quests), { bridges }).some((p) => p.asset === "heavy-timber-picnic-table-1ac060")).toBe(false);
  });

  it("pins the ribbon on the Big Loop's duck and nests the guest of honour beside it once the volume is done", () => {
    const { quests, ledger } = playThrough();
    const placed = bigLoopPlaced({ ...accept(emptyState(), NOON), ledger, quests });
    expect(placed.map((p) => [p.place, p.spot, p.asset])).toEqual([
      ["puttington", "duck", "own-prize-rosette"],
      ["puttington", "duck", "duck-base"],
    ]);
    expect(placed[0].params.model.form).toBe("pinned");
  });

  it("stands the East Miller at the Atoll's kiosk only while the pineapple step is open", () => {
    const state = (step) => ({ ...accept(emptyState(), NOON), quests: atStep({}, "v2-atoll", step) });
    expect(kioskPlaced(state("pineapple"))).toMatchObject([{ place: "pink-beak-atoll", spot: "kiosk" }]);
    expect(kioskPlaced(state("read"))).toEqual([]);
  });

  it("gives the afterwards lines once it is done: a low offer, one day in four, the first talk only", () => {
    const { quests, ledger } = playThrough();
    const state = { ...accept(emptyState(), NOON), ledger, quests };
    const said = new Set();
    let days = 0;
    for (let d = 0; d < 60; d++) {
      const day = new Date(Date.parse("2027-04-01T00:00:00Z") + d * 86400000).toISOString().slice(0, 10);
      const offers = afterwardsOffers(state, day);
      if (offers.length) days += 1;
      for (const offer of offers) {
        expect(offer.low).toBe(true);
        said.add(offer.key);
      }
    }
    expect([...said].sort()).toEqual(["vo2Z1", "vo2Z3", "vo2Z4"]);
    expect(days).toBeLessThan(60);
  });
});

describe("the cottage's places (6.2)", () => {
  it("puts each keepsake somewhere: the shelf's four, the wall, the fence's front run, the pond's stones (never the water)", () => {
    const rows = KEEPSAKE_ITEMS.filter((row) => row.id.startsWith("keepsake-v2"));
    expect(Object.keys(HOME.shelfItems)).toEqual(rows.filter((r) => r.shelf).map((r) => r.shelf).sort((a, b) => ["case-file", "lock-key", "bell", "recipe"].indexOf(a) - ["case-file", "lock-key", "bell", "recipe"].indexOf(b)));
    expect(HOME.shelf).toMatchObject({ asset: "open-kitchen-shelf-f751de", params: { fill: "empty" } });
    expect(HOME.shelfItems["case-file"]).toMatchObject({ asset: "own-case-file", params: { ribbonA: "#e98aa6", ribbonB: "#2a3f8f" } });
    expect(HOME.shelfItems["lock-key"].asset).toBe("chest-key-458007");
    expect(HOME.shelfItems.bell.asset).toBe("hand-bell-cc0a37");
    expect(HOME.shelfItems.recipe).toMatchObject({ asset: "own-fete-kit", params: { kind: "entry-card" } });
    expect(HOME.wallPhoto.asset).toBe("own-framed-card");
    expect(HOME.wallPhoto.x).toBeLessThan(HOME.door.x);
    expect(HOME.fenceBunting.asset).toBe("bunting-run-2ac207");
    const { pond, pondBuoy } = HOME;
    const inside = ((pondBuoy.x - pond.x) / pond.rx) ** 2 + ((pondBuoy.z - pond.z) / pond.rz) ** 2;
    expect(inside).toBeGreaterThan(1);
    expect(pondBuoy.x).toBeGreaterThan(pond.x);
  });
});

describe("forcing it open is for a development server only", () => {
  it("is shut unless asked, and asks import.meta.env.DEV, which a production build makes false", async () => {
    const { readFileSync } = await import("node:fs");
    const { forcedOpen } = await import("@/rpg/dev-volumes");
    expect(forcedOpen("volume-two")).toBe(false);
    const text = readFileSync(new URL("../src/rpg/dev-volumes.js", import.meta.url), "utf8");
    expect(text).toMatch(/import\.meta\.env\?\.DEV/);
    expect(readFileSync(new URL("../src/rpg/mount.js", import.meta.url), "utf8")).toMatch(/if \(import\.meta\.env\?\.DEV && typeof window !== "undefined"\) \{\n\s+window\.ministryVolumes/);
  });
});
