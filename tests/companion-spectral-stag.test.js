import { describe, expect, it, vi } from "vitest";
import { kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { openKinds } from "@/rpg/companions/care";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Milestone 6, step 6.10, the catalogue: The spectral stag, who keeps to a fairy ring. Each kind on its Polyfork model, in the pool and on the desk's list,
// open at its tier's unlock and not before, and every word of it in the voice.

const KINDS = [
  ["spectral-stag", "spectral-stag-d19dc1"],
];

describe("The spectral stag, who keeps to a fairy ring", () => {
  it.each(KINDS)("%s is a fantasy kind on its own model, on the desk's list", (id, asset) => {
    const kind = kindOf(id);
    expect(kind).toMatchObject({ tier: "fantasy", asset });
    expect(COMPANION_KINDS.find((k) => k.id === id)).toMatchObject({ tier: "fantasy", asset });
    expect(kind.coats.length).toBeGreaterThanOrEqual(1);
    expect(kind.size).toBeGreaterThan(0.3);
    expect(kind.size).toBeLessThanOrEqual(1);
  });

  it("opens at its tier's unlock and not before", () => {
    const ids = KINDS.map(([id]) => id);
    expect(openKinds({ freedoms: 99, volumes: 99, champions: 99 }, "fantasy").map((k) => k.id)).toEqual(expect.arrayContaining(ids));
    expect(openKinds({}, "fantasy").map((k) => k.id).filter((id) => ids.includes(id))).toEqual([]);
  });

  it.each(KINDS)("%s speaks in the voice, with every word it needs", (id) => {
    const en = TRANSLATIONS.en;
    const kind = kindOf(id);
    const keys = [
      `compKind_${id}`,
      ...kind.coats.map((c) => c.word),
      ...kind.lines,
      ...Object.values(kind.voice),
      ...(kind.steward ? [kind.steward] : []),
      `compGreet_${id}`,
      ...["feed", "brush", "play"].flatMap((act) => [`compLoved_${id}_${act}`, `compPolite_${id}_${act}`]),
      ...Object.values(kind.care).flatMap((list) => list.flatMap((c) => [c.label, c.thing])),
    ];
    for (const key of keys) {
      expect(typeof en[key], key).toBe("string");
      expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    }
  });
});

describe("the stag's fairy ring", () => {
  it("has the ring for its home, and no teacup", async () => {
    const { companionSpec } = await import("@/rpg/ui/Companion");
    expect(kindOf("spectral-stag")).toMatchObject({ home: "ring", tier: "fantasy", size: 1 });
    expect(companionSpec({ id: "c00000001", kind: "spectral-stag", coat: "moonlit" })).toMatchObject({ ring: true });
    expect(TRANSLATIONS.en.compPatentFoundRing).toBeTruthy();
    expect(lineProblems(TRANSLATIONS.en.compPatentFoundRing)).toEqual([]);
  });

  it("keeps to its ring by day, walks the garden from dusk, and the ring lights", async () => {
    const ctx = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    vi.doMock("@/game/polyfork", () => ({ loadAssetModule: () => new Promise(() => {}), spawnAsset: () => null }));
    const { THREE_VERSION } = await import("@/game/cdn");
    const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);
    const { createCompanions } = await import("@/game/home-companions");
    const kit = { standard: (color) => new THREE.MeshStandardMaterial({ color }), mesh: (g, m) => new THREE.Mesh(g, m), disposeTree: () => {} };
    const scene = new THREE.Scene();
    const garden = createCompanions({ THREE, scene, kit, reducedMotion: true, isDisposed: () => false, place: (p) => ({ x: p.x, z: p.z }), route: (a, b) => [b], pond: { x: 2, z: -1, rx: 1.6, rz: 1.1 }, gate: { x: 0, z: 4 }, bounds: { x: 6, z: 6 } });
    garden.set([{ id: "c00000001", asset: "spectral-stag-d19dc1", size: 1, params: {}, ring: true }]);
    const ring = { x: -2.1, z: 1.8 };
    const lights = () => { const out = []; scene.traverse((o) => o.isLight && out.push(o.intensity)); return out; };
    const near = () => { const at = garden.where("c00000001"); return Math.hypot(at.x - ring.x, at.z - ring.z); };
    expect(near()).toBeLessThan(0.01);
    // By day, far from the citizen: it stays in the ring, and the ring is dark.
    for (let i = 0; i < 900; i++) garden.update(1 / 30, { citizen: { x: 3, z: -3 }, night: false, dusk: false });
    expect(near()).toBeLessThan(0.3);
    // Dark by day, and out of the scene altogether, so they cost nothing (review A11).
    expect(lights()).toEqual([]);
    // From dusk, it follows the citizen out, and the ring and the stag are lit.
    for (let i = 0; i < 900; i++) garden.update(1 / 30, { citizen: { x: 3, z: -3 }, night: false, dusk: true });
    expect(near()).toBeGreaterThan(2);
    expect(lights().filter((v) => v > 0.5).length).toBe(2);
    // Dawn: back to the ring.
    for (let i = 0; i < 1500; i++) garden.update(1 / 30, { citizen: { x: 3, z: -3 }, night: false, dusk: false });
    expect(near()).toBeLessThan(0.3);
    vi.doUnmock("@/game/polyfork");
    vi.unstubAllGlobals();
  });

  it("finds its lawn again when the garden is rearranged (review A10)", async () => {
    const ctx = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    vi.doMock("@/game/polyfork", () => ({ loadAssetModule: () => new Promise(() => {}), spawnAsset: () => null }));
    const { THREE_VERSION } = await import("@/game/cdn");
    const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);
    const { createCompanions } = await import("@/game/home-companions");
    const kit = { materials: new Map(), standard: (color) => new THREE.MeshStandardMaterial({ color }), mesh: (g, m) => new THREE.Mesh(g, m), disposeTree: () => {} };
    // The free spot nearest the ring's place: first where it asks, then (a piece set down there) a little along.
    let taken = false;
    const place = (p) => (taken && Math.abs(p.x + 2.1) < 0.01 ? { x: p.x + 1.5, z: p.z } : { x: p.x, z: p.z });
    const garden = createCompanions({ THREE, scene: new THREE.Scene(), kit, reducedMotion: true, isDisposed: () => false, place, route: (a, b) => [b], pond: { x: 2, z: -1, rx: 1.6, rz: 1.1 }, gate: { x: 0, z: 4 }, bounds: { x: 6, z: 6 } });
    garden.set([{ id: "c00000001", asset: "spectral-stag-d19dc1", size: 1, params: {}, ring: true }]);
    taken = true;
    garden.relayout();
    for (let i = 0; i < 900; i++) garden.update(1 / 30, { citizen: { x: 3, z: -3 }, night: false, dusk: false });
    const at = garden.where("c00000001");
    expect(Math.hypot(at.x - -0.6, at.z - 1.8)).toBeLessThan(0.3);
    vi.doUnmock("@/game/polyfork");
    vi.unstubAllGlobals();
  });
});
