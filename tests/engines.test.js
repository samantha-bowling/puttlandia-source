import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { census, installBrowser, makeRendererClass, watchDisposal } from "./engine-harness";

// The safety net for the engine refactor (docs/refactor-plan.md, Phase 0). Each of the four 3D engines is
// built with the game's own three.js, a renderer with no GL, a stand-in window and document, a fixed clock and
// a Polyfork that never answers (every model stays an understudy, as on a machine that cannot reach
// polyfork.dev). Then it runs frames and is disposed. What is checked against the fixtures:
//   - the API each factory returns, key for key (tests/fixtures/engine-api.json);
//   - the scene after a few hundred frames: objects of each kind, distinct geometries, materials and textures,
//     what WebGL would draw, and what the engine told the screen (each event's count, and a digest of the
//     last one: where the signs are, what the car is near...) (tests/fixtures/engine-scene.json);
//   - what dispose leaves: the frame loop stopped, every listener removed, the canvas gone, the renderer
//     disposed, and how many of the scene's geometries, materials and textures were not disposed (today's
//     number is the fixture's; a refactor must not raise it).
// The engines' pure parts have their own tests; this one only says that moving code changed nothing.
//
// To record new fixtures after a deliberate change to what an engine draws (never during a refactor):
//   UPDATE_ENGINE_FIXTURES=1 npx vitest run tests/engines.test.js

// Polyfork is never reached. In most cases nothing arrives (every model stays an understudy, as on a machine
// that cannot reach polyfork.dev). In the "models" cases a stand-in answers: every asset is a box of its own
// size (worked out from its id, so the same every run), and merge.mjs merges plainly. That runs the code that
// fits and swaps in a model, upgrades obstacles and merges the town. The kit builder (the map's places) and the
// animation clips (citizens) still never answer: imitating them would be a project of its own, so those are
// checked by eye in a browser that can reach polyfork.dev (docs/refactor-plan.md, finding 14).
const polyfork = vi.hoisted(() => ({ answer: false, THREE: null }));
vi.mock("@/game/polyfork", () => {
  const never = () => new Promise(() => {});
  const sizeOf = (id) => {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
    return { w: 0.6 + (h % 29) / 10, h: 0.5 + ((h >>> 8) % 37) / 10, d: 0.6 + ((h >>> 16) % 23) / 10 };
  };
  const assetModule = (id) => ({
    default: () => {
      const { THREE } = polyfork;
      const { w, h, d } = sizeOf(id);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: "#888888" }));
      body.name = "body";
      body.position.y = h / 2;
      const model = new THREE.Group();
      model.name = id;
      model.add(body);
      return model;
    },
  });
  const mergeModule = {
    mergeAssets(slots) {
      const { THREE } = polyfork;
      const merged = new THREE.Group();
      for (const slot of slots) {
        slot.updateMatrixWorld(true);
        slot.traverse((node) => {
          if (!node.isMesh) return;
          const copy = new THREE.Mesh(node.geometry.clone().applyMatrix4(node.matrixWorld), node.material);
          merged.add(copy);
        });
      }
      return { merged, dynamic: [] };
    },
  };
  return {
    loadThree: never,
    loadAssetModule: (id) => (polyfork.answer ? Promise.resolve(assetModule(id)) : never()),
    loadHelperModule: (file) => (polyfork.answer ? Promise.resolve(file === "merge.mjs" ? mergeModule : null) : never()),
    assetModuleReady: () => false,
    helperModuleReady: () => false,
    spawnAsset: (mod, params) => {
      if (!mod) return null;
      try {
        return mod.default(params);
      } catch {
        return null;
      }
    },
  };
});

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
polyfork.THREE = THREE;

// A fixed day (a Friday: Windmill Friday, so the daily touch has an obstacle on its turntable) and noon UTC.
const NOW = new Date("2026-11-06T12:00:00.000Z");
const DAY = "2026-11-06";
const FRAMES = 420; // seven seconds at 60 a second: past the town's six-second wait for its second batch
const FRAME_MS = 1000 / 60;

const SIZES = {
  phone: { width: 390, height: 844, coarse: true, pixelRatio: 3 },
  desktop: { width: 1280, height: 800, coarse: false, pixelRatio: 1 },
};

const API_FIXTURE = resolve("tests/fixtures/engine-api.json");
const SCENE_FIXTURE = resolve("tests/fixtures/engine-scene.json");
const UPDATE = process.env.UPDATE_ENGINE_FIXTURES === "1";
const readFixture = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});
const recorded = { api: readFixture(API_FIXTURE), scene: readFixture(SCENE_FIXTURE) };

// Seeded stand-in for Math.random, so anything an engine scatters at random lands the same way every run.
function seededRandom(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Node has no animation frames; vitest's fake clock replaces these with its own, frame by frame.
globalThis.requestAnimationFrame ??= (fn) => setTimeout(() => fn(performance.now()), FRAME_MS);
globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);

// Load the engines once against a throwaway browser: some modules they import set themselves up for the
// life of the page when first loaded (the sound manager listens for the page being hidden). That is not an
// engine's to clean up, so it must not count against the first engine built.
{
  const warm = installBrowser();
  await Promise.all([import("@/game/engine"), import("@/game/town"), import("@/game/overworld"), import("@/game/keyart"), import("@/game/district"), import("@/game/home")]);
  warm.restore();
}

// Numbers rounded to a millimetre, so the digest is about what was said, not the last bit of a float.
function digest(value) {
  const text = JSON.stringify(value, (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)) ?? "undefined";
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
}
function noteEvent(events, name, args) {
  const entry = events[name] || (events[name] = { count: 0, last: "" });
  entry.count += 1;
  entry.last = digest(args);
}

let browser = null;
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
  vi.spyOn(Math, "random").mockImplementation(seededRandom(7));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  browser?.restore();
  browser = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// A shaped hole (pads, a climb and a pipe), made without the robot so the case stays quick: the first grown
// feature route with both, dealt plain beats (as tests/composer.test.js does).
async function shapedHole() {
  const { growRoute, routeToCourse, classifyRoute } = await import("@/game/routes");
  const { makeHole, regionsOf } = await import("@/game/composer");
  for (let i = 0; i < 400; i++) {
    const seed = `ENGINE-SHAPED-${i}`;
    const route = growRoute(seed, "feature");
    if (!route || !route.pipe || !classifyRoute(route).tags.includes("climb")) continue;
    const course = routeToCourse(route);
    const regions = regionsOf(route, course);
    const deal = regions.map((region) => (region ? { id: region.forced ? `beat:${region.forced}` : "beat:open", level: 0 } : null));
    deal.push({ id: "green:plain", level: 0 });
    deal.greenIndex = regions.length;
    const built = makeHole(seed, route, course, regions, deal, 0);
    // Dressed as Lunar Dairy, so its set piece is that province's landmark (the toy rocket).
    if (built.hole) return { ...built.hole, par: 4, theme: { id: "lunar-dairy" } };
  }
  throw new Error("no shaped hole with a climb and a pipe");
}

// What each engine is built with: the same things its React wrapper passes, for the fixed day.
const ENGINES = {
  async golf(variant = "entry") {
    const { createGolfEngine } = await import("@/game/engine");
    const { getEntryHole, getDailyHole } = await import("@/lib/holes");
    const { getWorldHole, worldState } = await import("@/lib/world");
    const firstOpen = () => worldState({}, { now: NOW, extras: [] }).provinces.find((province) => province.state === "open");
    // A world hole stands on a slice of its province's terrain (the terrain slice in src/game/engine.js).
    const hole = variant === "shaped" ? await shapedHole() : variant === "daily" ? getDailyHole() : variant === "world" ? getWorldHole(`${firstOpen().id}:0`, 1, { now: NOW, extras: [] }) : getEntryHole();
    return (base) => createGolfEngine({ ...base, hole, interactive: true, ace: () => null });
  },
  async town() {
    const { createTownEngine } = await import("@/game/town");
    const { townDay } = await import("@/lib/town-day");
    const { getDeterministicCalendar } = await import("@/lib/game-data/calendar");
    const { t } = await import("@/lib/i18n");
    const calendar = getDeterministicCalendar();
    const theme = calendar.activeTheme;
    const town = townDay(DAY);
    const today = {
      event: calendar.specialEvent.modifier,
      colours: { wall: theme.wallColor, accent: theme.accentColor, flag: theme.flagColor || "#facc15" },
      residents: town.out,
      chronicle: town.chronicle,
      weather: town.weather,
    };
    return (base) => createTownEngine({ ...base, today, labels: { arch: t("townArch", "en") } });
  },
  async world() {
    const { createOverworldEngine } = await import("@/game/overworld");
    const { mapOf, worldState } = await import("@/lib/world");
    const { CARS } = await import("@/lib/garage");
    const { sanitizeBalls } = await import("@/lib/lost-balls");
    const { weatherOn } = await import("@/weather/weather");
    const world = mapOf(worldState({}, { now: NOW, extras: [] }));
    return (base) => createOverworldEngine({ ...base, world, car: CARS[0], balls: sanitizeBalls(null, DAY), start: undefined, weather: weatherOn(DAY), ads: false });
  },
  async keyart() {
    const { createKeyArtEngine } = await import("@/game/keyart");
    const { getDeterministicCalendar } = await import("@/lib/game-data/calendar");
    const { weatherOn } = await import("@/weather/weather");
    const calendar = getDeterministicCalendar();
    const theme = calendar.activeTheme;
    const today = { event: calendar.specialEvent.modifier, colours: { wall: theme.wallColor, accent: theme.accentColor, flag: theme.flagColor || "#facc15" }, weather: weatherOn(DAY) };
    return (base) => createKeyArtEngine({ ...base, today, frame: {} });
  },
  // A walkable district (Pink-Beak Atoll), entered by its east gate.
  async district() {
    const { createDistrictEngine } = await import("@/game/district");
    const { ATOLL } = await import("@/game/districts/pink-beak-atoll");
    return (base) => createDistrictEngine({ ...base, district: ATOLL, gate: "east" });
  },
  // The player's cottage and garden (Ministry Permits): an afternoon on the fixed day, or a night of showers.
  async home(variant) {
    const { createHomeEngine } = await import("@/game/home");
    const { weatherOn } = await import("@/weather/weather");
    const night = variant === "night";
    const weather = night ? { ...weatherOn(DAY), look: { ...weatherOn(DAY).look, kind: "showers", fall: "rain", amount: 0.45, sun: 0.38, fill: 0.86 } } : weatherOn(DAY);
    return (base) => createHomeEngine({ ...base, today: { hour: night ? 22 : 15, weather } });
  },
};

// Builds one engine at one size, runs it, disposes it, and reports everything the fixtures hold.
// The "played" cases: each engine is played for a few seconds through its own API and the DOM events a player
// makes (keys, a drag, the wheel), so input, the camera and moving about run too. `step(n)` runs n frames.
const pointer = (type, id, x, y, extra = {}) => ({ type, pointerId: id, pointerType: "touch", button: 0, clientX: x, clientY: y, target: null, preventDefault() {}, ...extra });
const key = (type, k) => ({ type, key: k, target: { tagName: "CANVAS" }, metaKey: false, ctrlKey: false, altKey: false, preventDefault() {} });
const PLAY = {
  golf(engine, { canvas, step }) {
    engine.zoomBy(1.2);
    engine.putt(0.6, -3.2);
    step(240);
    canvas.dispatchEvent(key("keydown", "ArrowLeft"));
    canvas.dispatchEvent(key("keydown", "ArrowUp"));
    canvas.dispatchEvent(key("keydown", "Enter"));
    step(240);
  },
  town(engine, { canvas, step, CITIZEN_POOL }) {
    engine.setCitizen(CITIZEN_POOL[0]);
    engine.endChoosing();
    step(30);
    engine.walkToBuilding("records");
    engine.turnCamera(0.6);
    engine.zoomCamera(1.3);
    step(180);
    canvas.dispatchEvent(key("keydown", "ArrowUp"));
    step(60);
    canvas.dispatchEvent(key("keyup", "ArrowUp"));
    step(60);
  },
  world(engine, { canvas, window, step }) {
    engine.press("up");
    step(90);
    engine.press("left");
    step(30);
    engine.press("left", false);
    engine.press("up", false);
    canvas.dispatchEvent(pointer("pointerdown", 1, 200, 400));
    canvas.dispatchEvent(pointer("pointermove", 1, 230, 360));
    step(60);
    canvas.dispatchEvent(pointer("pointerup", 1, 230, 360));
    canvas.dispatchEvent({ type: "wheel", deltaY: 100, preventDefault() {} });
    window.dispatchEvent(key("keydown", "q"));
    step(30);
    window.dispatchEvent(key("keydown", "m"));
    canvas.dispatchEvent(pointer("pointerdown", 2, 300, 300));
    canvas.dispatchEvent(pointer("pointermove", 2, 260, 340));
    canvas.dispatchEvent(pointer("pointerup", 2, 260, 340));
    step(30);
    engine.driveTo({ kind: "town" });
    step(240);
  },
  district(engine, { canvas, step, CITIZEN_POOL }) {
    engine.setCitizen(CITIZEN_POOL[0]);
    step(30);
    engine.walkToBuilding("tribunal");
    engine.turnCamera(0.6);
    engine.zoomCamera(1.3);
    step(240);
    engine.talkTo("local:pink-beak-atoll:swimmer");
    canvas.dispatchEvent(key("keydown", "ArrowUp"));
    step(60);
  },
  home(engine, { canvas, step, CITIZEN_POOL }) {
    engine.setCitizen(CITIZEN_POOL[0]);
    step(240);
    engine.walkTo({ x: -4.5, z: 3.2 });
    engine.turnCamera(0.6);
    engine.zoomCamera(1.3);
    step(240);
    // Life: a seat, a moment at a bed, a lamp switched off, a visitor who comes in and sits.
    engine.sit("bench-1");
    engine.setVisitor({ key: "walker:angler", id: CITIZEN_POOL[1].id });
    step(300);
    engine.actAt("bed-1", "Planting", 1);
    engine.setLamp("lamp-1", false);
    step(200);
    engine.setHour(20);
    canvas.dispatchEvent(key("keydown", "q"));
    step(30);
    // Arrange: a piece moved and one added, the ground painted, the cottage and the fence restyled.
    engine.setMode("arrange");
    engine.setLayout({
      at: 1,
      pieces: [
        { id: "bench-1", piece: "bench", at: [16, 13], turn: 0 },
        { id: "lamp-1", piece: "lamp", at: [9, 14], turn: 0 },
        { id: "bistro-1", piece: "bistro", at: [3, 2], turn: 1 },
      ],
      ground: { "3,3": "gravel", "4,3": "brick" },
      cottage: { colorway: "sage-cottage", gableTrim: "scallop", roof: "#CC2A5C" },
      fence: "hedge",
    });
    engine.setMarks([{ i: 3, j: 3, tone: "fit" }, { i: 4, j: 3, tone: "clash" }]);
    engine.setLifted("bench-1");
    engine.setTool("paint");
    canvas.dispatchEvent(pointer("pointerdown", 3, 200, 500));
    canvas.dispatchEvent(pointer("pointermove", 3, 220, 520));
    canvas.dispatchEvent(pointer("pointerup", 3, 220, 520));
    step(60);
    engine.setMode("home");
    engine.leave();
    step(300);
  },
  keyart(engine, { step }) {
    engine.setFrame({ bottom: 0.4 });
    step(120);
    engine.setFrame({ left: 0.3 });
    step(120);
  },
};

// The "placed" cases (Ministry Permits milestone 5, step 0): two things a layer placed (src/lib/placed.js), one
// tappable with a glint and a float that dips; the citizen walks to a story place and sits; the camera frames the
// water low and then frees for a photograph; and the errands' look-ups (where a spot is, a box on screen).
const PLACED = {
  town: { place: "puttington", gnome: "duck", water: "duck-pond", sit: "fountain", photo: "green" },
  district: { place: "pink-beak-atoll", gnome: "landmark", water: "lagoon", sit: "south-beach", photo: "tribunal" },
};
async function playPlaced(name, engine, { step, CITIZEN_POOL }) {
  const { getPlaced, resetPlaced, setPlaced } = await import("@/lib/placed");
  const at = PLACED[name];
  engine.setCitizen(CITIZEN_POOL[0]);
  engine.endChoosing?.();
  const things = (dip) => [
    { id: "gnome", place: at.place, spot: at.gnome, nudge: 2, height: 0.6, tap: true, glint: 40, params: { color: "#4F8F44" } },
    { id: "float", place: at.place, spot: at.water, dip },
  ];
  setPlaced("test", things(0));
  engine.setPlaced(getPlaced());
  step(30);
  setPlaced("test", things(1));
  engine.setPlaced(getPlaced());
  expect(engine.sitAt(at.sit)).toBe(true);
  expect(engine.whereIs("no-such-spot")).toBe(null);
  step(600);
  expect(engine.getState().seated).toBe(at.sit);
  expect(engine.frameSpot(at.water, "bank")).toBe(true);
  step(90);
  expect(engine.frameSpot(at.photo, "photo")).toBe(true);
  engine.turnCamera(0.4);
  step(90);
  expect(engine.boundsOf("gnome")).toBeTruthy();
  expect(engine.boundsOf(at.photo)).toBeTruthy();
  expect(engine.screenOf(0, 0)).toHaveProperty("visible");
  resetPlaced();
}

async function run(name, size, variant, mode = "") {
  const models = mode === "models";
  polyfork.answer = models;
  browser = installBrowser(SIZES[size]);
  const record = { renderers: [], renders: 0, scene: null };
  const THREE_HERE = { ...THREE, WebGLRenderer: makeRendererClass(SIZES[size], record) };
  const make = await ENGINES[name](variant);
  const container = browser.document.createElement("div");
  browser.body.appendChild(container);
  // What the engine tells the screen: how often each event came, and a digest of the last one's arguments.
  const events = {};
  const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? (...args) => noteEvent(events, key, args) : undefined) });

  const engine = make({ THREE: THREE_HERE, container, accessibility: {}, quality: "auto", handlers });
  const api = Object.fromEntries(Object.keys(engine).sort().map((key) => [key, typeof engine[key]]));

  // With models arriving, promises settle between frames, as they would in a browser.
  for (let i = 0; i < FRAMES; i += 1) {
    if (models) await vi.advanceTimersByTimeAsync(FRAME_MS);
    else vi.advanceTimersByTime(FRAME_MS);
  }
  expect(record.renderers.length).toBe(1);
  expect(record.scene, `${name} never rendered`).toBeTruthy();
  if (mode === "played") {
    const { CITIZEN_POOL } = await import("@/game/citizens");
    const step = (n) => {
      for (let i = 0; i < n; i += 1) vi.advanceTimersByTime(FRAME_MS);
    };
    PLAY[name](engine, { canvas: record.renderers[0].domElement, window: browser.window, step, CITIZEN_POOL });
  }
  if (mode === "placed") {
    const { CITIZEN_POOL } = await import("@/game/citizens");
    const step = (n) => {
      for (let i = 0; i < n; i += 1) vi.advanceTimersByTime(FRAME_MS);
    };
    await playPlaced(name, engine, { step, CITIZEN_POOL });
  }
  const scene = census(record.scene);
  scene.renders = record.renders;
  if (mode === "played" || mode === "placed") scene.state = digest(engine.getState());
  scene.events = Object.fromEntries(Object.entries(events).sort(([a], [b]) => a.localeCompare(b)));

  const disposal = watchDisposal(record.scene);
  const canvas = record.renderers[0].domElement;
  engine.dispose();
  const left = disposal();
  // The watch saw every geometry, material and texture the census counted, so "none left" means something.
  expect(left.watched).toBe(scene.geometries + scene.materials + scene.textures);
  if (models) await vi.advanceTimersByTimeAsync(FRAME_MS * 10);
  else vi.advanceTimersByTime(FRAME_MS * 10);
  const after = {
    renderer: record.renderers[0].disposed,
    canvasRemoved: !container.contains(canvas),
    rendersAfterDispose: record.renders - scene.renders,
    windowListeners: browser.window.listening(),
    documentListeners: browser.document.listening(),
    canvasListeners: canvas.listening(),
    timers: vi.getTimerCount(),
    notDisposed: left.left,
  };
  return { api, scene, after };
}

const CASES = [
  ["golf", "phone", "entry"],
  ["golf", "desktop", "entry"],
  ["golf", "phone", "daily"],
  ["town", "phone"],
  ["town", "desktop"],
  ["world", "phone"],
  ["world", "desktop"],
  ["keyart", "phone"],
  ["keyart", "desktop"],
  ["golf", "phone", "daily", "models"],
  ["golf", "phone", "world", "models"],
  ["town", "desktop", undefined, "models"],
  ["world", "phone", undefined, "models"],
  ["keyart", "phone", undefined, "models"],
  ["golf", "phone", "entry", "played"],
  ["golf", "phone", "shaped"],
  ["golf", "phone", "shaped", "played"],
  ["golf", "phone", "shaped", "models"],
  ["town", "phone", undefined, "played"],
  ["world", "desktop", undefined, "played"],
  ["keyart", "phone", undefined, "played"],
  ["district", "phone"],
  ["district", "desktop"],
  ["district", "phone", undefined, "models"],
  ["district", "phone", undefined, "played"],
  ["home", "phone"],
  ["home", "desktop"],
  ["home", "phone", "night"],
  ["home", "phone", undefined, "models"],
  ["home", "phone", undefined, "played"],
  ["town", "phone", undefined, "placed"],
  ["district", "phone", undefined, "placed"],
];

const updated = { api: { ...recorded.api }, scene: { ...recorded.scene } };

describe("the 3D engines (refactor safety net)", () => {
  for (const [name, size, variant, models] of CASES) {
    const label = [name, variant, size, models === "models" ? "with models" : models].filter(Boolean).join(" ");
    const key = [name, variant, size, models].filter(Boolean).join(":");
    it(`${label}: same API, same scene, and dispose cleans up`, async () => {
      const { api, scene, after } = await run(name, size, variant, models);

      // Dispose must stop drawing, take its canvas away, dispose the renderer and leave nothing listening.
      expect(after.renderer).toBe(true);
      expect(after.canvasRemoved).toBe(true);
      expect(after.rendersAfterDispose).toBe(0);
      expect(after.windowListeners).toBe(0);
      expect(after.documentListeners).toBe(0);
      expect(after.canvasListeners).toBe(0);

      const shape = { ...scene, timersAfterDispose: after.timers, notDisposed: after.notDisposed };
      if (UPDATE) {
        updated.api[name] = api;
        updated.scene[key] = shape;
        return;
      }
      expect(recorded.api[name], `no recorded API for ${name}: run with UPDATE_ENGINE_FIXTURES=1 once`).toBeTruthy();
      expect(api).toEqual(recorded.api[name]);
      expect(recorded.scene[key], `no recorded scene for ${key}`).toBeTruthy();
      expect(shape).toEqual(recorded.scene[key]);
    });
  }

  if (UPDATE) {
    it("writes the fixtures", () => {
      writeFileSync(API_FIXTURE, `${JSON.stringify(updated.api, null, 2)}\n`);
      writeFileSync(SCENE_FIXTURE, `${JSON.stringify(updated.scene, null, 2)}\n`);
    });
  }
});
// A referee's hand on the ball (src/game/engine.js; docs/design/m3a-ground.md 2): it places the ball and never changes
// how it rolls. The engine keeps counting every swing; a take-back returns the ball to where the stroke was struck.
describe("the golf engine's referee", () => {
  async function golf() {
    browser = installBrowser(SIZES.phone);
    const record = { renderers: [], renders: 0, scene: null };
    const make = await ENGINES.golf("entry");
    const container = browser.document.createElement("div");
    browser.body.appendChild(container);
    const seen = [];
    const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? (...args) => seen.push([key, args]) : undefined) });
    const engine = make({ THREE: { ...THREE, WebGLRenderer: makeRendererClass(SIZES.phone, record) }, container, accessibility: {}, quality: "auto", handlers });
    const settle = () => {
      for (let i = 0; i < 1200 && engine.getState().moving; i += 1) vi.advanceTimersByTime(FRAME_MS);
    };
    vi.advanceTimersByTime(FRAME_MS * 5);
    return { engine, seen, settle };
  }

  it("takes the last stroke back to where it was struck, once, and keeps counting the swing", async () => {
    const { engine, seen, settle } = await golf();
    const tee = engine.getState().ballPos;
    expect(engine.canTakeBack()).toBe(false);
    expect(engine.takeBack()).toBeNull();
    expect(engine.putt(0.05, 0.3)).toBe(true);
    settle();
    const state = engine.getState();
    expect(state.sunk).toBe(false);
    expect(engine.canTakeBack()).toBe(true);
    expect(engine.takeBack()).toEqual({ stroke: 1, penalty: 0 });
    const back = engine.getState();
    expect(back.ballPos.x).toBeCloseTo(tee.x, 6);
    expect(back.ballPos.z).toBeCloseTo(tee.z, 6);
    expect(back.strokes).toBe(1);
    expect(engine.canTakeBack()).toBe(false);
    expect(seen.some(([name, args]) => name === "placed" && args[0].kind === "takeBack")).toBe(true);
    engine.dispose();
  });

  it("places the ball only within reach and clear of the cup, walls and water, and only at rest", async () => {
    const { engine } = await golf();
    const at = engine.getState().ballPos;
    expect(engine.canPlace({ x: at.x + 5, z: at.z })).toBe("far");
    const cup = engine.getState().cupPos;
    expect(engine.canPlace({ x: cup.x, z: cup.z })).not.toBeNull();
    // Somewhere a little way off the tee along the lane is fine.
    const spot = [0.3, -0.3, 0.5].map((dz) => ({ x: at.x, z: at.z + dz })).find((to) => engine.canPlace(to) === null);
    expect(spot).toBeTruthy();
    expect(engine.placeAt(spot)).toBe(true);
    expect(engine.getState().ballPos.z).toBeCloseTo(spot.z, 6);
    expect(engine.getState().strokes).toBe(0);
    expect(engine.putt(0.02, 0.5)).toBe(true);
    expect(engine.canPlace(spot)).toBe("moving");
    expect(engine.placeAt(spot)).toBe(false);
    engine.dispose();
  });

  it("walks a ball in from within reach as given: never an ace, no stroke added", async () => {
    const { engine, seen } = await golf();
    expect(engine.holeOut()).toBe(false);
    expect(engine.putt(0.02, 0.12)).toBe(true);
    for (let i = 0; i < 1200 && engine.getState().moving; i += 1) vi.advanceTimersByTime(FRAME_MS);
    const { ballPos, cupPos, sunk } = engine.getState();
    expect(sunk).toBe(false);
    const far = Math.hypot(ballPos.x - cupPos.x, ballPos.z - cupPos.z);
    expect(engine.holeOut({ reach: far - 0.01 })).toBe(false);
    expect(engine.holeOut({ reach: far + 0.01 })).toBe(true);
    const complete = seen.find(([name]) => name === "complete");
    expect(complete[1][0]).toMatchObject({ strokes: 1, given: true });
    expect(seen.some(([name, args]) => name === "quip" && args[0] === "quipAce")).toBe(false);
    engine.dispose();
  });
});

// The applicants' paper wash in Puttington (src/game/lineup.js) is drawn from a little scene of its own, outside the
// town's: dispose frees it too (review of 2026-11-28, finding 5), and the row stays on the scene's layer as well as
// the wash's, so the first pass draws its shadows (finding B).
describe("the town's lineup wash", () => {
  it("is freed on dispose, and keeps the applicants in the scene's own pass", async () => {
    browser = installBrowser(SIZES.phone);
    const record = { renderers: [], renders: 0, scene: null };
    const make = await ENGINES.town();
    const container = browser.document.createElement("div");
    browser.body.appendChild(container);
    const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? () => {} : undefined) });
    const engine = make({ THREE: { ...THREE, WebGLRenderer: makeRendererClass(SIZES.phone, record) }, container, accessibility: {}, quality: "auto", handlers });
    vi.advanceTimersByTime(FRAME_MS * 5);
    const renderer = record.renderers[0];
    const scenes = new Set();
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, camera) => {
      scenes.add(scene);
      return render(scene, camera);
    };
    const { dealApplicants } = await import("@/game/citizens");
    engine.showApplicants(dealApplicants("ENGINE-LINEUP"));
    engine.setChooserScrim(0.55);
    for (let i = 0; i < 60; i += 1) vi.advanceTimersByTime(FRAME_MS);
    const main = record.scene;
    const wash = [...scenes].filter((scene) => scene !== main);
    expect(wash.length).toBe(1);
    // The row's figures are on both layers: the scene's (0) and the wash's (1).
    let figures = 0;
    main.traverse((object) => {
      if (object.isMesh && object.layers.isEnabled(1)) {
        figures += 1;
        expect(object.layers.isEnabled(0)).toBe(true);
      }
    });
    expect(figures).toBeGreaterThan(0);
    const disposal = watchDisposal(wash[0]);
    engine.dispose();
    const left = disposal();
    expect(left.watched).toBeGreaterThan(0);
    expect(left.left).toEqual({ geometries: 0, materials: 0, textures: 0 });
  });
});

// A moving mechanism's knock (bug of 2026-11-28). The physics reports a ball touching a turnstile's or a cog's arm, a
// tumbleweed or a pendulum's bob as `{ type: "hit", mechanism }`, with no obstacle; the engine's handler read
// `event.obstacle.type` and threw inside its tick, losing the rest of that tick's events and that frame's drawing.
describe("the golf engine's moving mechanisms", () => {
  async function golfOn(hole) {
    browser = installBrowser(SIZES.phone);
    const record = { renderers: [], renders: 0, scene: null };
    const { createGolfEngine } = await import("@/game/engine");
    const container = browser.document.createElement("div");
    browser.body.appendChild(container);
    const seen = [];
    const handlers = new Proxy({}, { get: (_, key) => (typeof key === "string" ? (...args) => seen.push([key, args]) : undefined) });
    const engine = createGolfEngine({ THREE: { ...THREE, WebGLRenderer: makeRendererClass(SIZES.phone, record) }, container, accessibility: {}, quality: "auto", handlers, hole, interactive: true, ace: () => null });
    const settle = () => {
      for (let i = 0; i < 1200 && engine.getState().moving; i += 1) vi.advanceTimersByTime(FRAME_MS);
      vi.advanceTimersByTime(FRAME_MS * 10);
    };
    vi.advanceTimersByTime(FRAME_MS * 5);
    return { engine, seen, settle };
  }

  it("finishes a hole whose ball drops on the same tick it touches a mover's arm", async () => {
    const { getEntryHole } = await import("@/lib/holes");
    const { createWorld, puttWorld, stepWorld } = await import("@/game/physics");
    // The entry hole's ground with an open lane and the cup six units out, as the entry hole was when this case was
    // found: the case is the physics', not that hole's, so it keeps its own layout when the entry hole is re-cut.
    const entry = { ...getEntryHole(), cup: { x: 0, z: -6 }, walls: [] };
    // A still bar (it turns once in a billion seconds) across the lane just past the cup: a firm putt straight down
    // the lane runs over the cup, meets the bar, is knocked back onto the cup and drops, all in one physics tick.
    const hole = { ...entry, obstacles: [], mechanisms: [{ kind: "spinner", x: entry.cup.x - 1.2, z: entry.cup.z - 0.2, arm: 2.4, arms: 1, period: 1e9, phase: 0, t: 0.3 }] };
    const PUTT = [0, -0.6];
    // The physics alone, to be sure the case is the one meant: a mechanism hit and the drop in the same tick.
    const world = createWorld(hole);
    puttWorld(world, ...PUTT);
    let together = false;
    for (let t = 0; t < 1200 && world.moving && !world.sunk; t++) {
      const events = stepWorld(world);
      if (events.some((e) => e.type === "hit" && e.mechanism && !e.obstacle) && events.some((e) => e.type === "sunk")) together = true;
    }
    expect(together).toBe(true);

    const { engine, seen, settle } = await golfOn(hole);
    expect(engine.putt(...PUTT)).toBe(true);
    settle();
    expect(engine.getState().sunk).toBe(true);
    expect(seen.find(([name]) => name === "complete")?.[1][0]).toMatchObject({ strokes: 1 });
    expect(seen.some(([name, args]) => name === "obstacleHit" && args[0] === "spinner")).toBe(true);
    expect(seen.some(([name, args]) => name === "quip" && args[0] === "quipBoing")).toBe(true);
    engine.dispose();
  });

  it("plays Lunar Dairy's third green (the twin turnstiles) through a putt into a turnstile", async () => {
    const { runHoleJob } = await import("@/lib/hole-jobs");
    // The hole the filming script found it on, 2026-11-28: /play?mode=world&poi=lunar-dairy:2&tier=1.
    const hole = runHoleJob({ kind: "world", poi: "lunar-dairy:2", tier: 1, now: Date.UTC(2026, 10, 28, 12) });
    expect(hole.hero).toMatchObject({ hero: "turnstile" });
    const { engine, seen, settle } = await golfOn(hole);
    // Straight at a turnstile's pivot, which is always on its bar: the putt meets it whenever it is struck.
    const pivot = hole.mechanisms.find((m) => m.kind === "spinner");
    const at = engine.getState().ballPos;
    const d = Math.hypot(pivot.x - at.x, pivot.z - at.z);
    expect(engine.putt(((pivot.x - at.x) / d) * 0.3, ((pivot.z - at.z) / d) * 0.3)).toBe(true);
    settle();
    const knocks = seen.filter(([name, args]) => name === "obstacleHit" && args[0] === "spinner");
    expect(knocks.length).toBeGreaterThan(0);
    expect(seen.some(([name, args]) => name === "quip" && args[0] === "quipBoing")).toBe(true);
    expect(seen.filter(([name]) => name === "moving").at(-1)[1][0]).toBe(false);
    engine.dispose();
  });

  it("knocks once for a touch that comes back within a few ticks, as the physics saw it", async () => {
    const { runHoleJob } = await import("@/lib/hole-jobs");
    const { puttWorld, stepWorld } = await import("@/game/physics");
    const hole = runHoleJob({ kind: "world", poi: "lunar-dairy:2", tier: 1, now: Date.UTC(2026, 10, 28, 12) });
    const { engine, seen, settle } = await golfOn(hole);
    // The ticks a putt touches a mover on, played on a copy of the world as it stands (the putt goes before the next
    // tick, so the engine's own ball does exactly the same).
    const touches = (vx, vz) => {
      const copy = engine.worldCopy();
      puttWorld(copy, vx, vz);
      const ticks = [];
      for (let t = 1; t <= 1800 && copy.moving && !copy.sunk; t++) if (stepWorld(copy).some((e) => e.type === "hit" && e.mechanism)) ticks.push(t);
      return ticks;
    };
    // The engine's rule: a touch within 10 ticks of the last is the same knock.
    const knocksIn = (ticks) => ticks.filter((t, i) => i === 0 || t - ticks[i - 1] > 10).length;
    let pick = null;
    for (let a = 0; a < 72 && !pick; a++) {
      for (const power of [0.15, 0.25, 0.35, 0.45]) {
        const angle = Math.PI + ((a - 36) / 36) * 1.2;
        const v = [Math.sin(angle) * power, Math.cos(angle) * power];
        const ticks = touches(...v);
        if (knocksIn(ticks) < ticks.length) {
          pick = { v, ticks };
          break;
        }
      }
    }
    expect(pick, "a putt that touches a turnstile again within a few ticks").toBeTruthy();
    expect(engine.putt(...pick.v)).toBe(true);
    settle();
    const knocks = seen.filter(([name, args]) => name === "obstacleHit" && args[0] === "spinner").length;
    expect(knocks).toBe(knocksIn(pick.ticks));
    expect(knocks).toBeLessThan(pick.ticks.length);
    engine.dispose();
  });
});
