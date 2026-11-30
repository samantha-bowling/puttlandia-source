// The party engine's drawing and the hole's two parties (docs/economy.md, section 15.2; docs/economy-build.md,
// phases 10 and 11): every block inside its tier's budget, nothing flashing, reduced motion still, everything
// disposed; and in the hole, a Cheer on every sink, an Ace Party only on a hole in one with one equipped, never
// on a championship's celebration, never in the postcard's picture, and the parade's timing as it was.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { EXTRAS, MOST_FLASHES_A_SECOND, MOTIONS, SHAPES, TIERS, partyOf } from "@/economy/party";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { SHOP_COSMETICS, cosmeticById } from "@/lib/cosmetics";
import { looksAlike, looksLikeWon } from "@/economy/looks";
import { WON_LOOKS } from "@/economy/desk-shop";
import { FIRST_ACE_PARTIES } from "@/economy/collections";
import { installBrowser, makeRendererClass } from "./engine-harness";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const { BEAM_HEIGHT, LOW_END_SHARE, TOP_FADE, createParty } = await import("@/game/party");

// Every party the engine is asked to draw goes through here, so the hole's tests can see them.
const made = vi.hoisted(() => []);
vi.mock("@/game/party", async (original) => {
  const real = await original();
  return {
    ...real,
    createParty(options) {
      const party = real.createParty(options);
      if (party) made.push({ tier: options.party.tier, party, hidden: [], plays: 0 });
      const entry = made[made.length - 1];
      if (party) {
        const { play, setHidden } = party;
        party.play = () => ((entry.plays += 1), play());
        party.setHidden = (value) => (entry.hidden.push(value), setHidden(value));
      }
      return party;
    },
  };
});
// Polyfork never answers: every model stays an understudy.
vi.mock("@/game/polyfork", () => {
  const never = () => new Promise(() => {});
  return { ASSET_ID: /^[a-z0-9][a-z0-9-]{1,99}$/, loadThree: never, loadAssetModule: never, loadHelperModule: never, assetModuleReady: () => false, helperModuleReady: () => false, spawnAsset: () => null };
});

function seededRandom(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const piece = (tier, party, colors = { color: "#3366CC", emissive: "#FFCC33" }) => ({ id: `test-${tier}`, kind: tier, ...colors, party });
const every = (tier) => {
  const out = [];
  const shapes = Object.keys(SHAPES);
  for (const a of shapes) {
    for (const motion of Object.keys(MOTIONS)) {
      if (tier === "celebration") out.push({ shapes: [a], motion });
      else for (const b of shapes.filter((s) => s !== a)) for (const extra of Object.keys(EXTRAS)) out.push({ shapes: [a, b], motion, extra });
    }
  }
  return out;
};

// Plays a party to its end, a frame at a time, and reports what it drew.
function playOut(party, { frames = 400, dt = 1 / 60 } = {}) {
  const scene = new THREE.Scene();
  const drawn = createParty({ THREE, scene, party, at: { x: 1, z: -2 }, random: seededRandom(3) });
  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  let highest = 0;
  const scales = [];
  const peaks = new Map();
  drawn.play();
  for (let f = 0; f < frames && drawn.active; f++) {
    drawn.update(dt, f * dt);
    scene.traverse((node) => {
      if (!node.isInstancedMesh || !node.visible) return;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        matrix.decompose(pos, quat, scale);
        if (scale.x > 0.001) highest = Math.max(highest, pos.y);
        if (node === scene.children[0]) peaks.set(i, Math.max(peaks.get(i) || 0, pos.y));
        if (i === 0 && node === scene.children[0]) scales.push(scale.x);
      }
    });
  }
  return { drawn, scene, highest, scales, peaks: [...peaks.values()], ended: !drawn.active };
}

describe("the party engine's drawing", () => {
  it("throws no more pieces than its tier allows, a fountain's droplets included, fewer on a low-end device", () => {
    for (const tier of Object.keys(TIERS)) {
      for (const blocks of every(tier)) {
        const party = partyOf(piece(tier, blocks));
        const scene = new THREE.Scene();
        expect(createParty({ THREE, scene, party, at: { x: 0, z: 0 } }).pieces()).toBe(TIERS[tier].count);
        expect(createParty({ THREE, scene, party, at: { x: 0, z: 0 }, lowEnd: true }).pieces()).toBe(Math.round(TIERS[tier].count * LOW_END_SHARE));
      }
    }
  });

  it("keeps every piece of every party under its tier's height, and ends", () => {
    for (const tier of Object.keys(TIERS)) {
      for (const blocks of every(tier)) {
        const label = `${tier} ${JSON.stringify(blocks)}`;
        const { highest, ended } = playOut(partyOf(piece(tier, blocks)), { frames: 60 * 6 });
        // A thrown piece peaks below the band where pieces fade (the hard stop at the height is a backstop only);
        // a piece that rises fades out inside that band.
        const ceiling = MOTIONS[blocks.motion].gravity > 0 ? TIERS[tier].height - TOP_FADE + 0.01 : TIERS[tier].height;
        expect(highest, label).toBeLessThanOrEqual(ceiling);
        expect(ended, label).toBe(true);
        expect(highest, `${label} drew nothing`).toBeGreaterThan(0.3);
      }
    }
  });

  it("throws its pieces to different heights, not as one sheet", () => {
    for (const motion of ["pop", "drift", "shoot"]) {
      const { peaks } = playOut(partyOf(piece("celebration", { shapes: ["paper"], motion })));
      expect(Math.max(...peaks) - Math.min(...peaks), motion).toBeGreaterThan(0.3);
    }
  });

  it("never flashes: a twinkle swells and settles about twice a second, never three times", () => {
    const { scales } = playOut(partyOf(piece("ace_party", { shapes: ["star", "bubble"], motion: "twinkle", extra: "ring" })));
    // The first three seconds, before the end's fade.
    const early = scales.slice(0, 180);
    let turns = 0;
    for (let i = 2; i < early.length; i++) if (Math.sign(early[i] - early[i - 1]) !== Math.sign(early[i - 1] - early[i - 2])) turns += 1;
    expect(early).toHaveLength(180);
    expect(MOST_FLASHES_A_SECOND).toBeLessThan(3);
    expect(turns / 3).toBeGreaterThanOrEqual(1.5);
    expect(turns / 3).toBeLessThan(3);
  });

  it("is still under reduced motion: shown, nothing moving, for its length", () => {
    const scene = new THREE.Scene();
    const party = createParty({ THREE, scene, party: partyOf(piece("ace_party", { shapes: ["paper", "ribbon"], motion: "shoot", extra: "beam" })), at: { x: 0, z: 0 }, reducedMotion: true });
    party.play();
    const before = scene.children.map((node) => (node.isInstancedMesh ? [...node.instanceMatrix.array] : node.scale.toArray()));
    for (let f = 0; f < 60 * 3; f++) party.update(1 / 60, f / 60);
    const after = scene.children.map((node) => (node.isInstancedMesh ? [...node.instanceMatrix.array] : node.scale.toArray()));
    expect(after).toEqual(before);
    expect(party.active).toBe(true);
    expect(scene.children.every((node) => node.visible)).toBe(true);
    // And it goes after its length, like any other.
    for (let f = 0; f < 60 * 2; f++) party.update(1 / 60, f / 60);
    expect(party.active).toBe(false);
    expect(scene.children.some((node) => node.visible)).toBe(false);
  });

  it("disposes everything it made and leaves the scene as it found it", () => {
    const scene = new THREE.Scene();
    const party = createParty({ THREE, scene, party: partyOf(piece("ace_party", { shapes: ["star", "bubble"], motion: "pop", extra: "fountain" })), at: { x: 0, z: 0 } });
    const things = [];
    scene.traverse((node) => node.isMesh && things.push(node.geometry, node.material));
    const disposed = new Set();
    for (const thing of things) thing.addEventListener("dispose", () => disposed.add(thing));
    party.play();
    party.dispose();
    expect(scene.children).toEqual([]);
    expect(disposed.size).toBe(new Set(things).size);
  });

  it("draws nothing for a piece with no valid party, and a beam as tall as The Emerald Jubilee's was", () => {
    expect(createParty({ THREE, scene: new THREE.Scene(), party: partyOf({ kind: "celebration", color: "#FFFFFF" }), at: { x: 0, z: 0 } })).toBe(null);
    expect(partyOf(piece("celebration", { shapes: ["paper"], motion: "pop" }, { color: "red" }))).toBe(null);
    expect(BEAM_HEIGHT).toBe(9);
    // A Cheer's one extra is the beam.
    expect(partyOf(piece("celebration", { shapes: ["paper"], motion: "pop", extra: "ring" }))).toBe(null);
    expect(partyOf(piece("celebration", { shapes: ["paper"], motion: "pop", extra: "fountain" }))).toBe(null);
  });

  it("keeps the free Cheers' own colours, and uses two colours for every other piece", () => {
    for (const cheer of COSMETICS_CATALOG.filter((c) => c.category === "celebration")) {
      expect(partyOf(cheer).colors).toEqual(cheer.colors);
      expect(cheer.colors.length).toBeGreaterThanOrEqual(3);
    }
    expect(partyOf(piece("ace_party", { shapes: ["paper", "star"], motion: "pop", extra: "ring" })).colors).toEqual(["#3366CC", "#FFCC33"]);
    // A list on a piece that is not one of the three is still read only if it is all colours.
    expect(partyOf({ ...piece("celebration", { shapes: ["paper"], motion: "pop" }), colors: ["#000000", "x", "#FFFFFF"] }).colors).toEqual(["#3366CC", "#FFCC33"]);
  });
});

describe("parties that could be mistaken for each other", () => {
  // Deferred from the dealing (docs/economy.md, section 15.2) until the drawing existed: two parties with the same
  // blocks are told apart by their colours, which are kept apart for every piece of a kind (section 11.4); and a
  // championship's celebration has no party of its own (the parade, the trophy, and no Ace Party on top), so the
  // only thing to keep a party from is a championship's colours, which every shop look already is.
  const parties = SHOP_COSMETICS.filter((c) => c.party);
  const blocks = (c) => JSON.stringify([[...c.party.shapes].sort(), c.party.motion, c.party.extra || null]);

  it("never has two shop parties of a kind with the same blocks and close colours", () => {
    expect(parties.length).toBeGreaterThan(3);
    for (const a of parties) for (const b of parties) if (a !== b && a.kind === b.kind && blocks(a) === blocks(b)) expect(looksAlike(a, b), `${a.name} and ${b.name}`).toBe(false);
  });

  it("never gives a shop party a won look, a championship's or a free Cheer's", () => {
    for (const party of parties) for (const won of WON_LOOKS) if (won.id !== party.id) expect(looksLikeWon(party, won), `${party.name}`).toBe(false);
  });
});

describe("the hole's parties", () => {
  const FRAME_MS = 1000 / 60;
  let browser = null;
  beforeEach(() => {
    made.length = 0;
    vi.useFakeTimers({ now: new Date("2026-11-06T12:00:00Z"), toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
    vi.spyOn(Math, "random").mockImplementation(seededRandom(7));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    globalThis.requestAnimationFrame ??= (fn) => setTimeout(() => fn(performance.now()), FRAME_MS);
    globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
  });
  afterEach(() => {
    browser?.restore();
    browser = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // A playable entry hole with these cosmetics; sinks the first putt and reports the parade's beats by frame.
  async function aceOn({ aceParty = null, ace = () => null, reducedMotion = false } = {}) {
    browser = installBrowser();
    const record = { renderers: [], renders: 0, scene: null };
    const { createGolfEngine } = await import("@/game/engine");
    const { getEntryHole } = await import("@/lib/holes");
    const beats = [];
    let frame = 0;
    const handlers = new Proxy({}, { get: (_, key) => (key === "ace" ? (beat) => beats.push([frame, beat.phase]) : () => {}) });
    const container = browser.document.createElement("div");
    browser.body.appendChild(container);
    const engine = createGolfEngine({
      THREE: { ...THREE, WebGLRenderer: makeRendererClass({ width: 390, height: 844, coarse: true, pixelRatio: 3 }, record) },
      container,
      hole: getEntryHole(),
      interactive: true,
      cosmetics: { ace_party: aceParty },
      ace,
      accessibility: { reducedMotion },
      quality: "auto",
      handlers,
    });
    // Whether the Ace Party showed in each picture drawn into a target of its own (the postcard's).
    const renderer = record.renderers[0];
    const render = renderer.render.bind(renderer);
    const pictured = [];
    renderer.render = (...args) => {
      const party = made.find((m) => m.tier === "ace_party");
      if (renderer.target && party) pictured.push(party.party.showing());
      return render(...args);
    };
    for (; frame < 60; frame++) vi.advanceTimersByTime(FRAME_MS);
    engine.sinkNow();
    for (; frame < 60 + 60 * 6; frame++) vi.advanceTimersByTime(FRAME_MS);
    return { engine, beats, pictured, cheer: made.find((m) => m.tier === "celebration"), aceParty: made.find((m) => m.tier === "ace_party") };
  }

  const STANDARD = () => cosmeticById(FIRST_ACE_PARTIES[0]);

  it("throws the Cheer on a sink, and no Ace Party when none is equipped", async () => {
    const { engine, cheer, aceParty } = await aceOn();
    expect(cheer.plays).toBe(1);
    expect(aceParty).toBe(undefined);
    engine.dispose();
  });

  it("throws the equipped Ace Party with the parade, keeps it out of the postcard, and leaves the parade's timing as it was", async () => {
    const without = await aceOn();
    without.engine.dispose();
    made.length = 0;
    const withParty = await aceOn({ aceParty: STANDARD() });
    expect(withParty.aceParty.plays).toBe(1);
    expect(withParty.beats).toEqual(without.beats);
    expect(withParty.beats.map(([, phase]) => phase)).toContain("stamp");
    // The postcard's picture: hidden for it, and back after.
    expect(withParty.aceParty.hidden).toEqual([true, false]);
    expect(withParty.pictured).toEqual([false]);
    withParty.engine.dispose();
    expect(withParty.aceParty.party.active).toBe(false);
  });

  it("throws no Ace Party on a championship's celebration", async () => {
    const { engine, aceParty } = await aceOn({ aceParty: STANDARD(), ace: () => ({ kind: "full", champion: { before: null } }) });
    expect(aceParty.plays).toBe(0);
    engine.dispose();
  });

  it("under reduced motion: no Cheer, and the Ace Party shown still for its length", async () => {
    const { engine, cheer, aceParty, pictured } = await aceOn({ aceParty: STANDARD(), reducedMotion: true });
    expect(cheer.plays).toBe(0);
    expect(aceParty.plays).toBe(1);
    // Kept out of the postcard here too, and gone after its four seconds.
    expect(pictured).toEqual([false]);
    expect(aceParty.party.active).toBe(false);
    engine.dispose();
  });
});
