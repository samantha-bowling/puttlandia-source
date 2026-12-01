import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { installBrowser, makeRendererClass } from "./engine-harness";

// Player feedback, 2026-12-01: "Drive me there" to Fondant Hills did nothing, the keys barely moved the car, and it
// ended up wedged over a bridge's edge. A car standing at the edge of a bridge's deck, nose to the water, met the
// water on its first step: it slid only along the map's own axes, a bridge at a slant left it nowhere to slide, and a
// drive by road gave up at once with no word. Now it slides along whatever it meets, turns on the spot towards its
// road, is set back on it if it is still stuck, and keeps inside the deck's parapets. Every bridge on the map, both
// edges: the drive arrives.
vi.mock("@/game/polyfork", () => {
  const never = () => new Promise(() => {});
  return { loadThree: never, loadAssetModule: never, loadHelperModule: never, assetModuleReady: () => false, helperModuleReady: () => false, spawnAsset: () => null };
});

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const NOW = new Date("2026-12-01T15:00:00.000Z");
const FRAME_MS = 1000 / 60;
const SIZE = { width: 1280, height: 800, coarse: false, pixelRatio: 1 };
globalThis.requestAnimationFrame ??= (fn) => setTimeout(() => fn(performance.now()), FRAME_MS);
globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
{
  const warm = installBrowser();
  await import("@/game/overworld");
  warm.restore();
}

let browser = null;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  browser?.restore();
  browser = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function mapWith(start) {
  browser = installBrowser(SIZE);
  const { createOverworldEngine } = await import("@/game/overworld");
  const { mapOf, worldState } = await import("@/lib/world");
  const { CARS } = await import("@/lib/garage");
  const { sanitizeBalls } = await import("@/lib/lost-balls");
  const container = browser.document.createElement("div");
  browser.body.appendChild(container);
  const events = [];
  const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? () => events.push(key) : undefined) });
  const world = mapOf(worldState({}, { now: NOW, extras: [] }));
  const engine = createOverworldEngine({ THREE: { ...THREE, WebGLRenderer: makeRendererClass(SIZE, { renderers: [], renders: 0 }) }, container, accessibility: {}, quality: "auto", handlers, world, car: CARS[0], balls: sanitizeBalls(null, "2026-12-01"), start, weather: null, ads: false });
  for (let i = 0; i < 30; i++) vi.advanceTimersByTime(FRAME_MS);
  return { engine, events };
}

describe("a car against a bridge's edge", () => {
  it("still drives where it is sent, from either edge of every bridge", async () => {
    const { createGround } = await import("@/game/overworld-ground");
    const { mapOf, worldState } = await import("@/lib/world");
    const ground = createGround(mapOf(worldState({}, { now: NOW, extras: [] })));
    const bridges = ground.waters.bridges;
    expect(bridges.length).toBeGreaterThan(3);
    const stuck = [];
    for (const bridge of bridges) {
      for (const side of [-1, 1]) {
        const ux = Math.sin(bridge.yaw);
        const uz = Math.cos(bridge.yaw);
        // The furthest out the water lets a car stand, across the middle of the deck, facing the water.
        let edge = 0;
        for (let k = 0; k <= 6; k += 0.1) {
          if (ground.blockedAt(bridge.x + uz * k * side, bridge.z - ux * k * side, 2.4)) break;
          edge = k;
        }
        const at = { x: bridge.x + uz * edge * side, z: bridge.z - ux * edge * side, heading: Math.atan2(uz * side, -ux * side) };
        const { engine, events } = await mapWith(at);
        expect(engine.driveTo({ kind: "poi", id: "fondant-hills:0" })).toBe(true);
        for (let t = 0; t < 60 * 60 && !events.includes("arrived"); t++) vi.advanceTimersByTime(FRAME_MS);
        if (!events.includes("arrived")) stuck.push(`${bridge.id} ${side}`);
        engine.dispose();
        browser.restore();
        browser = null;
      }
    }
    expect(stuck).toEqual([]);
  }, 300000);
});
