import { describe, expect, it, vi } from "vitest";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// The milestone 6 adversarial review's minor findings in the garden and the record (2026-11-17).

describe("the teacup shelf (review A6)", () => {
  it("gives every perched companion a cup of its own, two devices' doubles included", async () => {
    const ctx = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    vi.doMock("@/game/polyfork", () => ({ loadAssetModule: () => new Promise(() => {}), spawnAsset: () => null }));
    const { THREE_VERSION } = await import("@/game/cdn");
    const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);
    const { createCompanions } = await import("@/game/home-companions");
    const kit = { materials: new Map(), standard: (color) => new THREE.MeshStandardMaterial({ color }), mesh: (g, m) => new THREE.Mesh(g, m), disposeTree: () => {} };
    const garden = createCompanions({ THREE, scene: new THREE.Scene(), kit, reducedMotion: true, isDisposed: () => false, place: (p) => p, route: (a, b) => [b], pond: { x: 2, z: -1, rx: 1.6, rz: 1.1 }, gate: { x: 0, z: 4 }, door: { x: 0, z: -3 }, bounds: { x: 6, z: 6 } });
    const ids = ["c00000001", "c00000002", "c00000003", "c00000004", "c00000005"];
    garden.set(ids.map((id, n) => ({ id, asset: "crystal-dragonling-base", size: 0.4, params: {}, perch: n })));
    garden.update(1 / 30, {});
    const xs = ids.map((id) => garden.where(id).x);
    expect(new Set(xs.map((x) => x.toFixed(2))).size).toBe(5);
    vi.doUnmock("@/game/polyfork");
    vi.unstubAllGlobals();
  });
});

describe("what a companion wears (review A8)", () => {
  it("is not kept from a clock set years ahead, as the tee's and along's are not", () => {
    const companion = { id: "c00000001", kind: "goat", coat: "cream", name: "biscuit", since: "2026-11-17" };
    const record = (at) => sanitizeMinistry({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, companions: { list: [{ ...companion, worn: { neck: "", head: "hat:straw", at } }], deal: 0 } });
    expect(record(Date.now()).companions.list[0].worn).toMatchObject({ head: "hat:straw" });
    expect(record(Date.parse("2031-01-01T00:00:00Z")).companions.list[0].worn ?? null).toBe(null);
  });
});
