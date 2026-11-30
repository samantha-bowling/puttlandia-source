import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runHoleJob } from "@/lib/hole-jobs";
import { builtHoleToHole, draftToHole, getEntryHole } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { provinceOfHole } from "@/lib/ace";
import { dayKey, emptySave, recordRound } from "@/lib/save";
import { applyWorldResult, worldState } from "@/lib/world";
import { emptyProgress } from "@/lib/world-progress";
import { scoreCard, settleRound } from "@/lib/round";

// What a finished round settles (docs/refactor-plan.md, 4.5): the round, the world's stars, coins, stamps,
// championship news and the result sheet, for every mode. The expectations in tests/fixtures/round-golden.json
// were recorded from `finish` in src/routes/play.jsx as it stood before the rules moved out of it (a verbatim
// copy of it, with React's setters and the stores captured, lives in this file's history at the commit that
// added it). To record again: UPDATE_ROUND_GOLDEN=1 npx vitest run tests/round.test.js (never during a refactor).

const NOW = new Date("2026-11-06T18:00:00.000Z");
const GOLDEN = resolve("tests/fixtures/round-golden.json");
const UPDATE = process.env.UPDATE_ROUND_GOLDEN === "1";
const golden = existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, "utf8")) : {};
const recorded = {};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

// settleRound, given what finish was given, and what came out of it in the shape the golden records.
function settled({ mode, hole, practice, calendar, extras, province, reducedMotion }, { strokes, par, seed, obstaclesHit, penalties }, stores) {
  const out = settleRound({
    mode,
    hole,
    strokes,
    par,
    seed,
    obstaclesHit,
    penalties,
    practice,
    calendar,
    province,
    extras,
    save: stores.getSave(),
    worldProgress: stores.getWorldProgress(),
    sections: stores.sections,
    reducedMotion,
    now: Date.now(),
  });
  if (out.championNews) stores.keepChampionNews(out.championNews);
  stores.saveWorldProgress(out.worldProgress);
  stores.updateSave(() => out.save);
  return { championFinish: out.champion?.finish ?? null, championRef: Boolean(out.champion), result: out.result, sheetDelay: out.sheetDelay };
}

// Stores in memory, starting from `save` and `world`.
function memoryStores(save, world, sections = [1, 2, 1]) {
  const state = { save, world, news: null, sections };
  return {
    state,
    getWorldProgress: () => state.world,
    saveWorldProgress: (next) => (state.world = next),
    getSave: () => state.save,
    updateSave: (fn) => (state.save = fn(state.save)),
    keepChampionNews: (news) => (state.news = news),
    sections,
  };
}

// A save with some history: five daily rounds on the days before.
function seasonedSave() {
  let save = emptySave("device-seasoned");
  for (let d = 5; d >= 1; d--) {
    const at = NOW.getTime() - d * 86400000;
    save = recordRound(save, { mode: "daily", seed: `DAILY-${dayKey(at)}`, strokes: 3, par: 3 }, at).save;
  }
  return save;
}

const calendar = () => getDeterministicCalendar(NOW);
const firstOpen = () => worldState({}, { now: NOW, extras: [] }).provinces.find((province) => province.state === "open");
const date = "2026-11-06";

// Every mode a round can be finished in, with the hole the screen would make for it.
const MODES = {
  daily: () => runHoleJob({ kind: "daily", date }),
  weekly: () => runHoleJob({ kind: "weekly", date })[0],
  remix: () => runHoleJob({ kind: "remix", date }),
  duel: () => runHoleJob({ kind: "duel", seed: "DUEL-GOLDEN", date }),
  custom: () => builtHoleToHole({ title: "Golden", par: 3, themeId: "", obstacles: [] }),
  draft: () => draftToHole({ title: "Draft", par: 3, obstacles: [] }),
  world: () => runHoleJob({ kind: "world", poi: `${firstOpen().id}:0`, tier: 1, now: NOW.getTime() }),
  boss: () => runHoleJob({ kind: "world", poi: `${firstOpen().id}:boss`, tier: 1, now: NOW.getTime() }),
  entry: () => getEntryHole(),
  quick: () => runHoleJob({ kind: "quick", seed: "QUICK-golden-1" }),
};
const screenMode = (name) => (name === "boss" ? "world" : name);
const holes = {};
const holeFor = (name) => (holes[name] ||= MODES[name]());

// The cases: each mode at an ace, at par and two over; the world and the championship also as practice and
// with a championship already won; a fresh device and one with history; reduced motion on one.
function cases() {
  const list = [];
  for (const name of Object.keys(MODES)) {
    for (const strokes of ["ace", "par", "over"]) {
      for (const history of ["fresh", "seasoned"]) list.push({ name, strokes, history, practice: false, reducedMotion: false, wonBefore: false });
    }
  }
  list.push({ name: "world", strokes: "ace", history: "fresh", practice: true, reducedMotion: false, wonBefore: false });
  list.push({ name: "boss", strokes: "par", history: "fresh", practice: true, reducedMotion: false, wonBefore: false });
  list.push({ name: "boss", strokes: "ace", history: "seasoned", practice: false, reducedMotion: false, wonBefore: true });
  list.push({ name: "boss", strokes: "over", history: "seasoned", practice: false, reducedMotion: false, wonBefore: true });
  list.push({ name: "daily", strokes: "ace", history: "fresh", practice: false, reducedMotion: true, wonBefore: false });
  return list;
}
const label = (c) => [c.name, c.strokes, c.history, c.practice && "practice", c.reducedMotion && "calm", c.wonBefore && "won-before"].filter(Boolean).join(" ");

// The inputs a case gives `finish`, and the stores it starts from.
function setUp(c) {
  const hole = holeFor(c.name);
  const mode = screenMode(c.name);
  const par = hole.par;
  const strokes = c.strokes === "ace" ? 1 : c.strokes === "par" ? par : par + 2;
  const save = c.history === "fresh" ? emptySave("device-fresh") : seasonedSave();
  let world = emptyProgress();
  if (c.wonBefore) world = applyWorldResult(world, hole.world.poiId, 1, par + 1, par, { extras: [] }).progress;
  const screen = {
    mode,
    hole,
    practice: c.practice,
    calendar: calendar(),
    extras: [],
    province: provinceOfHole({ mode, hole }),
    reducedMotion: c.reducedMotion,
  };
  const round = { strokes, par, seed: hole.seed, obstaclesHit: 2, penalties: 1 };
  return { screen, round, save, world };
}

// Everything that came out: the sheet, the timing, the championship, the news, and the stores after.
function outcomeOf(out, stores) {
  return { ...out, news: stores.state.news, save: JSON.stringify(stores.state.save), world: JSON.stringify(stores.state.world) };
}

describe("the score card", () => {
  it("is the strokes swung, and an ace is one swing", () => {
    // With nothing waived (the card's dispensations, tests/round-card.test.js), the card is the strokes swung.
    expect(scoreCard({ swung: 1 })).toEqual({ swung: 1, card: 1, penalties: 0, ace: true, appeal: false, waived: [] });
    expect(scoreCard({ swung: 4, penalties: 2 })).toEqual({ swung: 4, card: 4, penalties: 2, ace: false, appeal: false, waived: [] });
  });
});

describe("settling a round (golden: what play.jsx's finish produced)", () => {
  for (const c of cases()) {
    it(label(c), () => {
      const { screen, round, save, world } = setUp(c);
      const stores = memoryStores(save, world);
      const outcome = outcomeOf(settled(screen, round, stores), stores);
      if (UPDATE) {
        recorded[label(c)] = outcome;
        return;
      }
      expect(golden[label(c)], `no golden for ${label(c)}`).toBeTruthy();
      expect(outcome).toEqual(golden[label(c)]);
      // The first boss case makes its championship, which takes a while on a slow machine since version 4.
    }, 300000);
  }
  if (UPDATE) {
    it("writes the golden", () => {
      writeFileSync(GOLDEN, `${JSON.stringify(recorded, null, 1)}\n`);
    });
  }
});
