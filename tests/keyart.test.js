import { describe, expect, it } from "vitest";
import { CITIZEN_POOL } from "@/game/citizens";
import { convexHull, distanceToHull } from "@/game/keyart";
import { KEYART, keyArtAssetIds } from "@/game/keyart-layout";
import { DETERMINISTIC_EVENTS } from "@/lib/game-data/calendar";
import { menuFrame, sameFrame } from "@/lib/menu-frame";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}|\u{200D}/u;
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const NONE = rect(0, 0, 0, 0);

describe("the key art's layout", () => {
  it("casts only approved citizens", () => {
    const approved = new Set(CITIZEN_POOL.map((entry) => entry.id));
    for (const who of KEYART.citizens) expect(approved.has(who.asset), who.asset).toBe(true);
  });

  it("names every model by a well-formed Polyfork id, and holds no emoji", () => {
    const ids = keyArtAssetIds();
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(EMOJI.test(JSON.stringify(KEYART))).toBe(false);
  });

  it("gives every walker a route the engine knows, and everyone else a place to stand", () => {
    const routes = ["ring", "ringBack", "crossFront", "crossBack", "promenade"];
    for (const who of KEYART.citizens) {
      if (who.route) expect(routes, who.asset).toContain(who.route);
      else {
        expect(Number.isFinite(who.x), who.asset).toBe(true);
        expect(Number.isFinite(who.z), who.asset).toBe(true);
      }
    }
  });

  it("keeps everything that stands on the lawn on the lawn", () => {
    for (const spec of KEYART.props) {
      if (spec.shore || spec.afloat) continue;
      expect(Math.sqrt(spec.x * spec.x + spec.z * spec.z), spec.asset).toBeLessThan(KEYART.island.lawn);
    }
  });
});

describe("what stands still on the island", () => {
  const DEG = Math.PI / 180;
  // A citizen's half-width, plus room for whatever they would brush past.
  const CLEAR = 0.36 + 0.3;
  const standing = [
    ...KEYART.props.filter((p) => !p.shore && !p.afloat && !p.hung).map((p) => ({ name: p.asset, x: p.x, z: p.z })),
    ...KEYART.citizens.filter((c) => !c.route && !c.shore).map((c) => ({ name: c.asset, x: c.x, z: c.z })),
  ];
  const nearest = (points, x, z) => Math.min(...points.map(([px, pz]) => Math.hypot(px - x, pz - z)));

  it("keeps out of the promenade walkers' way", () => {
    const { radius, from, to } = KEYART.promenade;
    const lanes = [];
    for (let a = from; a <= to; a += 0.25) for (const r of [radius - 0.33, radius + 0.33]) lanes.push([Math.cos(a * DEG) * r, Math.sin(a * DEG) * r]);
    for (const s of standing) expect(nearest(lanes, s.x, s.z), s.name).toBeGreaterThan(CLEAR);
  });

  it("keeps out of the way round the pond and over the bridge", () => {
    const { x, z, rx, rz } = KEYART.ring;
    const lanes = [];
    for (let a = 0; a < 360; a += 0.5) for (const o of [-0.38, 0, 0.38]) lanes.push([x + Math.cos(a * DEG) * (rx + o), z + Math.sin(a * DEG) * (rz + o)]);
    for (let u = -rx; u <= rx; u += 0.1) lanes.push([x + u, z]);
    for (const s of standing) expect(nearest(lanes, s.x, s.z), s.name).toBeGreaterThan(CLEAR);
  });

  it("hangs the bunting at its own size between two lamp posts its length apart", () => {
    const bunting = KEYART.props.filter((p) => p.asset.startsWith("bunting-run"));
    expect(bunting.length).toBeGreaterThan(0);
    const posts = KEYART.props.filter((p) => p.asset.startsWith("seafront-lamp-post"));
    for (const run of bunting) {
      // Its cord ends are made to meet the posts' bunting ring, so it is neither scaled nor set on the ground,
      // and the posts keep their own 4 m height.
      expect(run.hung, "hung").toBe(true);
      expect(run.width ?? run.height ?? run.scale ?? run.y).toBeUndefined();
      const half = run.params.length / 2;
      const ends = [-half, half].map((dx) => [run.x + dx, run.z]);
      for (const [ex, ez] of ends) {
        const post = posts.find((p) => Math.hypot(p.x - ex, p.z - ez) < 0.05);
        expect(post, `a post at ${ex}, ${ez}`).toBeDefined();
        expect(post.height).toBe(4);
      }
    }
  });
});

describe("clearing bushes from under a model", () => {
  const square = convexHull([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [0.5, 1.5]]);
  it("finds the outline of a footprint", () => {
    expect(square.length).toBe(4);
  });
  it("measures how far outside it a point is", () => {
    expect(distanceToHull(square, 1, 1)).toBe(0);
    expect(distanceToHull(square, 3, 1)).toBeCloseTo(1);
    expect(distanceToHull(square, -1, -1)).toBeCloseTo(Math.SQRT2);
  });
});

describe("the daily touch", () => {
  const { daily } = KEYART;

  it("puts something on show for every day's event", () => {
    for (const event of Object.values(DETERMINISTIC_EVENTS)) {
      const shown = daily.events[event.modifier];
      expect(shown, event.modifier).toBeTruthy();
      expect(daily.models[shown], shown).toBeTruthy();
      expect(daily.models[shown].show, shown).toBeGreaterThan(0);
    }
  });

  it("only ever puts a lane obstacle on the lane", () => {
    for (const slot of daily.slots) expect(daily.models[slot.usual].lane, slot.usual).toBeGreaterThan(0);
  });

  it("tints only with colours a province has", () => {
    const tinted = [...KEYART.props, KEYART.flag].filter((spec) => spec.tint);
    expect(tinted.length).toBeGreaterThan(0);
    for (const spec of tinted) for (const colour of Object.values(spec.tint)) expect(["wall", "accent", "flag"]).toContain(colour);
  });
});

describe("where the island goes on the menu", () => {
  it("goes above the sheet on a phone, with the wordmark over the scene", () => {
    // 390 x 844: the canvas is what the sheet leaves, less the sheet's 32px overlap.
    const frame = menuFrame({ view: rect(0, 0, 390, 499), mark: rect(60, 84, 270, 82), sheet: rect(0, 467, 390, 377), stack: NONE });
    expect(frame.left).toBe(0);
    expect(frame.right).toBe(0);
    expect(frame.top).toBeGreaterThan(0.3);
    expect(frame.top).toBeLessThanOrEqual(0.42);
    expect(frame.bottom).toBeGreaterThan(0);
    expect(frame.bottom).toBeLessThan(0.15);
  });

  it("never lets the wordmark take more than its share of a short phone", () => {
    const frame = menuFrame({ view: rect(0, 0, 320, 256), mark: rect(40, 84, 240, 44), sheet: rect(0, 224, 320, 344), stack: NONE });
    expect(frame.top).toBe(0.42);
  });

  it("goes beside the menu on a desktop, where the wordmark stands on the card", () => {
    const stack = rect(32, 300, 400, 468);
    const frame = menuFrame({ view: rect(0, 0, 1280, 800), mark: rect(32, 300, 400, 90), sheet: rect(32, 410, 400, 358), stack });
    expect(frame.left).toBeCloseTo(440 / 1280, 3);
    expect(frame.top).toBeLessThan(0.1);
  });

  it("goes above the menu on a tablet held upright", () => {
    const stack = rect(32, 524, 400, 468);
    const frame = menuFrame({ view: rect(0, 0, 768, 1024), mark: rect(32, 524, 400, 90), sheet: rect(32, 634, 400, 358), stack });
    expect(frame.left).toBe(0);
    expect(frame.bottom).toBeGreaterThan(0.45);
  });

  it("knows when nothing has moved", () => {
    const a = { top: 0.3, right: 0, bottom: 0.1, left: 0 };
    expect(sameFrame(a, { ...a, top: 0.3005 })).toBe(true);
    expect(sameFrame(a, { ...a, top: 0.31 })).toBe(false);
    expect(sameFrame(null, a)).toBe(false);
  });
});
