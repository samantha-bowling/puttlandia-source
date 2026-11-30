import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { installBrowser, makeRendererClass } from "./engine-harness";

// The garden's polish pass in the home engine (2026-11-28; docs/home.md 3 and 9), built in Node as tests/engines.test.js
// builds it: a piece in Arrange picked up and set down ("lifted", "settled"), the gate's latch ("gate"), what the citizen
// does at a piece ("acted"), and the season reaching the models (seasonalParams in src/game/home-layout.js).

// Polyfork answers every model with a box, and keeps the params each was asked with.
const polyfork = vi.hoisted(() => ({ THREE: null, asked: [] }));
vi.mock("@/game/polyfork", () => ({
  loadThree: () => new Promise(() => {}),
  loadAssetModule: (id) => Promise.resolve({ id, default: () => new polyfork.THREE.Group() }),
  loadHelperModule: () => Promise.resolve(null),
  assetModuleReady: () => false,
  helperModuleReady: () => false,
  spawnAsset: (mod, params) => {
    polyfork.asked.push({ id: mod.id, params });
    return mod.default(params);
  },
}));

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
polyfork.THREE = THREE;
const FRAME_MS = 1000 / 60;
const NOW = new Date("2026-12-10T12:00:00.000Z");

let browser = null;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  globalThis.requestAnimationFrame ??= (fn) => setTimeout(() => fn(performance.now()), FRAME_MS);
  globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
  polyfork.asked = [];
});
afterEach(() => {
  browser?.restore();
  browser = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const LAYOUT = { at: 1, pieces: [{ id: "bench-1", piece: "bench", at: [3, 3], turn: 0 }, { id: "bed-1", piece: "bed", at: [3, 8], turn: 0 }], ground: {}, cottage: {}, fence: "picket" };

async function build({ today = {}, reducedMotion = false } = {}) {
  browser = installBrowser({ width: 390, height: 844, coarse: true, pixelRatio: 3 });
  const record = { renderers: [], renders: 0, scene: null };
  const { createHomeEngine } = await import("@/game/home");
  const container = browser.document.createElement("div");
  browser.body.appendChild(container);
  const events = [];
  const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? (...args) => events.push([key, ...args]) : undefined) });
  const engine = createHomeEngine({ THREE: { ...THREE, WebGLRenderer: makeRendererClass({ width: 390, height: 844, pixelRatio: 3 }, record) }, container, today: { hour: 15, ...today }, layout: LAYOUT, accessibility: { reducedMotion }, handlers });
  const step = async (n) => {
    for (let i = 0; i < n; i += 1) await vi.advanceTimersByTimeAsync(FRAME_MS);
  };
  const slotOf = (id) => engine.three.scene.children.find((child) => child.userData.piece === id);
  const named = (name) => events.filter(([key]) => key === name);
  return { engine, step, slotOf, named };
}

describe("a piece in Arrange", () => {
  it("rises when picked up, and lands with a settle when set down", async () => {
    const { engine, step, slotOf, named } = await build();
    await step(30);
    engine.setMode("arrange");
    engine.setLifted("bench-1");
    expect(named("lifted").map(([, id]) => id)).toEqual(["bench-1"]);
    await step(40);
    expect(slotOf("bench-1").position.y).toBeCloseTo(0.18, 2);
    // Moved while in hand: it glides to the new tile rather than jumping.
    engine.setLayout({ ...LAYOUT, pieces: [{ ...LAYOUT.pieces[0], at: [9, 3] }, LAYOUT.pieces[1]] });
    await step(1);
    const halfway = slotOf("bench-1").position.x;
    await step(40);
    expect(slotOf("bench-1").position.x).toBeGreaterThan(halfway);
    expect(named("settled")).toEqual([]);
    engine.setLifted(null);
    await step(40);
    expect(named("settled").map(([, id]) => id)).toEqual(["bench-1"]);
    expect(slotOf("bench-1").position.y).toBe(0);
    expect(slotOf("bench-1").scale.y).toBe(1);
    engine.dispose();
  });

  it("with calm motion moves at once, and still says so for the sounds", async () => {
    const { engine, step, slotOf, named } = await build({ reducedMotion: true });
    await step(30);
    engine.setMode("arrange");
    engine.setLifted("bench-1");
    expect(slotOf("bench-1").position.y).toBe(0.18);
    engine.setLifted(null);
    expect(slotOf("bench-1").position.y).toBe(0);
    expect(named("settled").map(([, id]) => id)).toEqual(["bench-1"]);
    engine.dispose();
  });

  it("is simply put down on leaving Arrange, with no settle to hear", async () => {
    const { engine, step, slotOf, named } = await build();
    await step(30);
    engine.setMode("arrange");
    engine.setLifted("bench-1");
    await step(20);
    engine.setMode("home");
    await step(20);
    expect(slotOf("bench-1").position.y).toBe(0);
    expect(named("settled")).toEqual([]);
    engine.dispose();
  });
});

describe("at home", () => {
  it("latches the gate on the way in and out, and says what is being done at a bed", async () => {
    const { CITIZEN_POOL } = await import("@/game/citizens");
    const { engine, step, named } = await build();
    engine.setCitizen(CITIZEN_POOL[0]);
    await step(240);
    expect(named("arrived").length).toBe(1);
    expect(named("gate").map(([, who]) => who)).toEqual(["citizen"]);
    engine.actAt("bed-1", "Planting", 1);
    await step(240);
    expect(named("acted").map(([, what]) => what)).toEqual([{ id: "bed-1", clip: "Planting" }]);
    engine.leave();
    await step(300);
    expect(named("gate").length).toBe(2);
    engine.dispose();
  });
});

describe("the year in the garden", () => {
  const askedFor = (id) => polyfork.asked.filter((entry) => entry.id === id).map((entry) => entry.params);
  it("gives the trees and the built pieces the season, and leaves summer as it was", async () => {
    const frost = await build({ today: { season: "frost" } });
    await frost.step(10);
    expect(askedFor("apple-tree-ef0ba0").map((p) => p.season)).toContain("winter");
    expect(askedFor("maple-tree-65fa12").map((p) => p.colorway)).toContain("winter-bare");
    frost.engine.dispose();
    browser.restore();
    polyfork.asked = [];
    const summer = await build({ today: { season: "summer" } });
    await summer.step(10);
    expect(askedFor("apple-tree-ef0ba0").every((p) => p.season === "summer")).toBe(true);
    expect(askedFor("maple-tree-65fa12").every((p) => !p || !p.colorway)).toBe(true);
    summer.engine.dispose();
  });
});
