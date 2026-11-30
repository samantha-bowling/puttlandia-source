import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { installBrowser, makeRendererClass } from "./engine-harness";

// The season reaching Polyfork in each engine that asks it for models (src/game/seasons.js): Puttington, a walkable
// district on foot, the same district on the map, and a hole's scenery. Built in Node as tests/engines.test.js builds
// them, with a Polyfork that answers every model with a box and keeps the params each was asked with (the mock of
// tests/home-polish-engine.test.js).

const polyfork = vi.hoisted(() => ({ THREE: null, asked: [] }));
vi.mock("@/game/polyfork", () => ({
  loadThree: () => new Promise(() => {}),
  loadAssetModule: (id) => Promise.resolve({ id, default: () => new polyfork.THREE.Group() }),
  loadHelperModule: () => Promise.resolve(null),
  assetModuleReady: () => false,
  helperModuleReady: () => false,
  noShadowParts: (model) => model,
  isOwnModel: () => false,
  spawnAsset: (mod, params) => {
    polyfork.asked.push({ id: mod.id, params });
    return mod.default(params);
  },
}));

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
polyfork.THREE = THREE;
const FRAME_MS = 1000 / 60;
const NOW = new Date("2026-12-10T12:00:00.000Z");
const { weatherOn } = await import("@/weather/weather");
// A frost day with nothing falling, and the same day as if it were summer.
const FROST = { ...weatherOn("2026-12-10"), season: "frost" };
const frostDay = { ...FROST, look: { ...FROST.look, fall: null, bubbles: false, leaves: false } };
const summerDay = { ...frostDay, season: "summer" };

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

function harness() {
  browser = installBrowser({ width: 390, height: 844, coarse: true, pixelRatio: 3 });
  const record = { renderers: [], renders: 0, scene: null };
  const container = browser.document.createElement("div");
  browser.body.appendChild(container);
  return { container, THREE: { ...THREE, WebGLRenderer: makeRendererClass({ width: 390, height: 844, pixelRatio: 3 }, record) } };
}
const step = async (n) => {
  for (let i = 0; i < n; i += 1) await vi.advanceTimersByTimeAsync(FRAME_MS);
};
const askedFor = (id) => polyfork.asked.filter((entry) => entry.id === id).map((entry) => entry.params || {});

describe("Puttington", () => {
  async function town(weather) {
    const { createTownEngine } = await import("@/game/town");
    const { container, THREE: three } = harness();
    const engine = createTownEngine({ THREE: three, container, today: { weather, residents: [] }, labels: { arch: "Puttington" } });
    await step(420);
    return engine;
  }

  it("asks for its trees in the frost's own words", async () => {
    const engine = await town(frostDay);
    const apples = askedFor("apple-tree-ef0ba0");
    expect(apples.length).toBeGreaterThan(0);
    expect(apples.every((p) => p.season === "winter")).toBe(true);
    // The oak's own crown colours are dropped so its colorway shows.
    for (const p of askedFor("oak-tree-50ee7c")) {
      expect(p.colorway).toBe("autumn-oak");
      expect(p.leaf).toBeUndefined();
    }
    engine.dispose();
  });

  it("asks exactly as before in summer", async () => {
    const engine = await town(summerDay);
    expect(askedFor("apple-tree-ef0ba0").every((p) => p.season !== "winter")).toBe(true);
    expect(askedFor("oak-tree-50ee7c").some((p) => p.leaf)).toBe(true);
    engine.dispose();
  });
});

describe("a district on foot", () => {
  async function district(id, weather) {
    const { createDistrictEngine } = await import("@/game/district");
    const { DISTRICTS } = await import("@/game/district-layout");
    const { container, THREE: three } = harness();
    const engine = createDistrictEngine({ THREE: three, container, district: DISTRICTS[id], gate: "east", weather });
    await step(120);
    return engine;
  }

  it("follows the year in a temperate province", async () => {
    const engine = await district("windmill-canton", frostDay);
    expect(askedFor("broad-canopy-shade-tree-e7c4a2").every((p) => p.season === "winter")).toBe(true);
    expect(askedFor("broad-canopy-shade-tree-e7c4a2").length).toBeGreaterThan(0);
    engine.dispose();
  });

  it("keeps a themed province's own look", async () => {
    const engine = await district("midnight-shire", frostDay);
    const trees = askedFor("broad-canopy-shade-tree-e7c4a2");
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.some((p) => p.season === "winter")).toBe(false);
    engine.dispose();
  });
});

describe("a district on the map", () => {
  async function place(id, season) {
    const { buildDistrictPlace } = await import("@/game/overworld/district-place");
    const { DISTRICTS } = await import("@/game/district-layout");
    harness();
    const standard = (colour) => new THREE.MeshStandardMaterial({ color: colour });
    const mesh = (geometry, material) => new THREE.Mesh(geometry, material);
    const making = buildDistrictPlace({ THREE, district: DISTRICTS[id], season, standard, mesh, palette: {} });
    await step(30);
    return making;
  }

  it("draws the same models in the same look as on foot", async () => {
    await place("windmill-canton", "frost");
    const map = askedFor("broad-canopy-shade-tree-e7c4a2");
    expect(map.length).toBeGreaterThan(0);
    expect(map.every((p) => p.season === "winter")).toBe(true);
    polyfork.asked = [];
    await place("midnight-shire", "frost");
    expect(askedFor("broad-canopy-shade-tree-e7c4a2").some((p) => p.season === "winter")).toBe(false);
  });
});

describe("a hole's scenery", () => {
  it("takes its province's season, and never touches what the ball meets", async () => {
    const { createGolfEngine } = await import("@/game/engine");
    const { getDailyHole } = await import("@/lib/holes");
    const { provinceForTheme } = await import("@/lib/world");
    const { followsYear } = await import("@/game/seasons");
    const hole = getDailyHole();
    const { container, THREE: three } = harness();
    const engine = createGolfEngine({ THREE: three, container, hole, interactive: false, season: "frost" });
    await step(60);
    const follows = followsYear(provinceForTheme(hole.theme?.id));
    const winter = polyfork.asked.filter((entry) => entry.params?.season === "winter" || entry.params?.season === "snow");
    if (!follows) expect(winter).toEqual([]);
    // Obstacles are asked for with their own params whatever the season.
    const obstacles = new Set((hole.obstacles || []).map((o) => o.asset).filter(Boolean));
    for (const entry of polyfork.asked) if (obstacles.has(entry.id)) expect(entry.params?.season).not.toBe("winter");
    engine.dispose();
  });
});
