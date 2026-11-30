// The locals of the walkable districts going about their day (src/game/district-walkers.js) and the district's
// engine moving them (src/game/district.js). The plan is pure arithmetic; the engine is run in Node as
// tests/engines.test.js runs it, with a Polyfork that never answers.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THREE_MODULE_URL } from "@/game/cdn";
import { DISTRICTS, districtObstacles, districtRoute, insideDistrict, standable } from "@/game/district-layout";
import { CHAT, createWalkerPlan, districtStops, relationsFrom, shouldChat, walkOf } from "@/game/district-walkers";
import { localKeyOf, districtTiesOn } from "@/people/world-web";
import { installBrowser, makeRendererClass } from "./engine-harness";
import { weatherOn } from "@/weather/weather";
import { dayKeyOf } from "@/lib/clock";

vi.mock("@/game/polyfork", () => {
  const never = () => new Promise(() => {});
  return { loadThree: never, loadAssetModule: never, loadHelperModule: never, assetModuleReady: () => false, helperModuleReady: () => false, spawnAsset: () => null };
});

const DAY = "2026-11-10";
const NOW = new Date(`${DAY}T12:00:00.000Z`);
const FRAME_MS = 1000 / 60;
// Node has no frames: give the engine some for the fake clock to take over (as tests/engines.test.js does).
globalThis.requestAnimationFrame ??= (fn) => setTimeout(() => fn(performance.now()), FRAME_MS);
globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);

describe("the locals' day, planned", () => {
  it.each(Object.keys(DISTRICTS))("%s: every stop is somewhere a citizen can stand", (id) => {
    const district = DISTRICTS[id];
    const obstacles = districtObstacles({ ...district, residents: [] });
    const stops = districtStops(district, obstacles);
    expect(stops.length).toBeGreaterThan(2);
    for (const stop of stops) expect(standable(district, stop, obstacles), stop.id).toBe(true);
  });

  it.each(Object.keys(DISTRICTS))("%s: everyone who walks can always get where they choose to go", (id) => {
    const district = DISTRICTS[id];
    const obstacles = districtObstacles({ ...district, residents: [] });
    const stops = districtStops(district, obstacles);
    const relations = relationsFrom(districtTiesOn(id, DAY));
    for (const resident of district.residents) {
      const plan = createWalkerPlan({ district, resident, personKey: localKeyOf(id, resident.id), day: DAY, stops, obstacles, relations });
      if (plan.mode === "stay") {
        expect(plan.next()).toBeNull();
        continue;
      }
      expect(standable(district, resident, obstacles), `${resident.id} starts somewhere they can walk from`).toBe(true);
      let at = { x: resident.x, z: resident.z };
      for (let i = 0; i < 30; i++) {
        const goal = plan.next();
        expect(standable(district, goal, obstacles), `${resident.id} goal ${i}`).toBe(true);
        const route = districtRoute(district, at, goal, obstacles);
        expect(route.length, `${resident.id} to goal ${i}`).toBeGreaterThan(0);
        at = route.at(-1);
      }
    }
  });

  it("walks by role, unless the district says otherwise", () => {
    expect(walkOf({ role: "keeper" })).toBe("potter");
    expect(walkOf({ role: "local" })).toBe("roam");
    expect(walkOf({ role: "greeter" })).toBe("roam");
    expect(walkOf({ role: "local", walk: "stay" })).toBe("stay");
    const atoll = DISTRICTS["pink-beak-atoll"];
    expect(walkOf(atoll.residents.find((r) => r.id === "swimmer"))).toBe("stay");
  });

  it("is the same plan for the same person on the same day", () => {
    const district = DISTRICTS["pink-beak-atoll"];
    const obstacles = districtObstacles({ ...district, residents: [] });
    const stops = districtStops(district, obstacles);
    const relations = relationsFrom(districtTiesOn(district.id, DAY));
    const resident = district.residents.find((r) => r.id === "beach-warden");
    const make = () => createWalkerPlan({ district, resident, personKey: localKeyOf(district.id, resident.id), day: DAY, stops, obstacles, relations });
    const a = make();
    const b = make();
    for (let i = 0; i < 10; i++) expect(a.next()).toEqual(b.next());
  });

  it("takes who gets on from the social web: warm chats, rivals never", () => {
    const relations = relationsFrom([
      { a: "x", b: "y", kind: "neighbour", track: "warm" },
      { a: "x", b: "z", kind: "rival", track: "rival" },
      { a: "y", b: "z", kind: "feud", track: "warm" },
    ]);
    expect(relations.warm.has("y|x")).toBe(true);
    expect(relations.cold.has("z|x")).toBe(true);
    expect(relations.cold.has("y|z")).toBe(true);
    const at = (key, x = 0) => ({ key, x, z: 0, busy: false });
    const recent = new Map();
    expect(shouldChat(at("x"), at("y", 2), { relations, recent, now: 0 })).toBe(true);
    expect(shouldChat(at("x"), at("z", 1), { relations, recent, now: 0 })).toBe(false);
    expect(shouldChat(at("x"), at("y", CHAT.reach + 0.5), { relations, recent, now: 0 })).toBe(false);
    expect(shouldChat(at("x"), { ...at("y", 1), busy: true }, { relations, recent, now: 0 })).toBe(false);
    recent.set("x|y", 10);
    expect(shouldChat(at("x"), at("y", 1), { relations, recent, now: 10 + CHAT.again - 1 })).toBe(false);
    expect(shouldChat(at("x"), at("y", 1), { relations, recent, now: 10 + CHAT.again + 1 })).toBe(true);
  });

  it("never sends a roamer to stand by their rival", () => {
    const district = DISTRICTS["pink-beak-atoll"];
    const obstacles = districtObstacles({ ...district, residents: [] });
    const stops = districtStops(district, obstacles);
    const relations = relationsFrom(districtTiesOn(district.id, DAY));
    const [pair] = [...relations.cold].map((p) => p.split("|"));
    expect(pair, "the Atoll has a rivalry today").toBeTruthy();
    const resident = district.residents.find((r) => localKeyOf(district.id, r.id) === pair[0]);
    const rivalAt = district.residents.find((r) => localKeyOf(district.id, r.id) === pair[1]);
    const plan = createWalkerPlan({ district, resident: { ...resident, walk: "roam" }, personKey: pair[0], day: DAY, stops, obstacles, relations });
    for (let i = 0; i < 40; i++) {
      const goal = plan.next((key) => (key === pair[1] ? rivalAt : null), [pair[1]]);
      expect(Math.hypot(goal.x - rivalAt.x, goal.z - rivalAt.z)).toBeGreaterThan(3);
    }
  });
});

describe("the locals' day, in the engine", () => {
  let browser = null;
  beforeEach(() => {
    // The fake browser first, so the fake clock takes over its frames too (as in tests/engines.test.js).
    browser = installBrowser({ width: 390, height: 844 });
    vi.useFakeTimers({ now: NOW, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    browser?.restore();
    browser = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function runDistrict(id, seconds, accessibility = {}, weather = null) {
    const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
    const { createDistrictEngine } = await import("@/game/district");
    const record = { renderers: [], renders: 0, scene: null };
    const container = browser.document.createElement("div");
    browser.body.appendChild(container);
    const chats = [];
    const engine = createDistrictEngine({ THREE: { ...THREE, WebGLRenderer: makeRendererClass({ width: 390, height: 844 }, record) }, container, district: DISTRICTS[id], accessibility, weather, handlers: { chats: (keys) => keys.length && chats.push(keys) } });
    const start = engine.getState().people;
    const travelled = new Map(start.map((p) => [p.key, 0]));
    let last = start;
    let stray = null;
    for (let i = 0; i < seconds * 60; i++) {
      vi.advanceTimersByTime(FRAME_MS);
      if (i % 30) continue;
      const now = engine.getState().people;
      for (const [k, p] of now.entries()) {
        travelled.set(p.key, travelled.get(p.key) + Math.hypot(p.x - last[k].x, p.z - last[k].z));
        if (!insideDistrict(DISTRICTS[id], p)) stray = p.key;
      }
      last = now;
    }
    const state = engine.getState();
    engine.dispose();
    return { start, end: last, travelled, chats, stray, state, scene: record.scene };
  }

  it("has the Atoll's people walking about and stopping to chat, and nobody wanders off the island", async () => {
    const { start, travelled, chats, stray } = await runDistrict("pink-beak-atoll", 150);
    expect(stray).toBeNull();
    const roamers = start.filter((p) => p.walk === "roam");
    for (const p of roamers) expect(travelled.get(p.key), `${p.key} walks`).toBeGreaterThan(20);
    const swimmer = start.find((p) => p.key.endsWith(":swimmer"));
    expect(travelled.get(swimmer.key)).toBe(0);
    expect(chats.length, "someone stopped to chat").toBeGreaterThan(0);
  }, 120000);

  it("keeps everyone at their spot with motion calmed", async () => {
    const { start, end, chats } = await runDistrict("pink-beak-atoll", 20, { reducedMotion: true });
    for (const [k, p] of end.entries()) expect([p.x, p.z]).toEqual([start[k].x, start[k].z]);
    expect(chats).toEqual([]);
  }, 60000);

  // A day of each kind, found by walking the calendar (the weather is worked out from the date).
  const dayOf = (kind) => {
    for (let i = 20400; i < 21400; i++) if (weatherOn(dayKeyOf(i)).kind === kind && !weatherOn(dayKeyOf(i)).event) return weatherOn(dayKeyOf(i));
    throw new Error(`no ${kind} day`);
  };

  it("takes the day's weather as Puttington does: fewer roamers out in a downpour, keepers at their posts", async () => {
    const fair = await runDistrict("pink-beak-atoll", 2, {}, dayOf("fair"));
    const wet = dayOf("downpour");
    const rain = await runDistrict("pink-beak-atoll", 2, {}, wet);
    expect(fair.state.weather.kind).toBe("fair");
    expect(rain.state.weather.kind).toBe("downpour");
    const keepers = DISTRICTS["pink-beak-atoll"].residents.filter((r) => walkOf(r) !== "roam").map((r) => localKeyOf("pink-beak-atoll", r.id));
    const out = rain.start.map((p) => p.key);
    for (const key of keepers) expect(out, `${key} keeps their post`).toContain(key);
    expect(rain.start.length).toBeLessThanOrEqual(fair.start.length);
    // The same people stay in all day: it is the day, not the moment, that decides.
    const again = await runDistrict("pink-beak-atoll", 1, {}, wet);
    expect(again.start.map((p) => p.key)).toEqual(out);
  }, 60000);

  it("builds and cleans up every kind of weather", async () => {
    for (const kind of ["showers", "snow", "fog", "heat"]) {
      const run = await runDistrict("pink-beak-atoll", 1, {}, dayOf(kind));
      expect(run.state.weather.kind).toBe(kind);
    }
    await runDistrict("pink-beak-atoll", 1, { reducedMotion: true }, dayOf("snow"));
  }, 60000);
});
