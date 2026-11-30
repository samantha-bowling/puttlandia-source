import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { createPlacedScene } from "@/game/placed-scene";

// The game's own three.js (injected in the game; never an npm dependency), as tests/engines.test.js loads it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// Review 2026-11-23: a person placed with an offset (the car show's judges, in front of their table) kept their place
// only until the next time the list was sent; moving a person re-resolved the spot and dropped the offset, so the
// judges collapsed into the table. Building and moving now share one routine.
describe("a placed person moved or re-sent", () => {
  it("keeps their offset and lift", () => {
    const scene = new THREE.Scene();
    const kit = {
      standard: () => new THREE.MeshStandardMaterial(),
      mesh: (geometry, material) => new THREE.Mesh(geometry, material),
      disposeTree: () => {},
    };
    const makeFigure = () => ({ root: new THREE.Group(), act() {}, update() {}, dispose() {} });
    const placed = createPlacedScene({ THREE, scene, kit, fitModel: (m) => m, makeFigure, resolve: () => ({ x: 10, z: 0, face: 0 }) });
    const judge = { source: "s", id: "judge", spot: "green", height: 1.7, params: { offset: [-1.3, -1.2] }, figure: { id: "a-citizen" } };
    placed.set([judge]);
    const first = placed.spotOf("s:judge");
    placed.set([{ ...judge }, { source: "s", id: "car", spot: "green", height: 1 }]);
    expect(placed.spotOf("s:judge")).toEqual(first);
    expect(first.x).not.toBe(10);
    placed.setHidden(["s:judge"]);
    expect(scene.children.some((c) => c.userData.placed === "s:judge" && c.visible)).toBe(false);
    placed.dispose();
  });

  it("never builds a stand-in figure while it is hidden, and builds it when shown", () => {
    const scene = new THREE.Scene();
    const kit = { standard: () => new THREE.MeshStandardMaterial(), mesh: (g, m) => new THREE.Mesh(g, m), disposeTree: () => {} };
    let built = 0;
    const makeFigure = () => {
      built += 1;
      return { root: new THREE.Group(), act() {}, update() {}, dispose() {} };
    };
    const placed = createPlacedScene({ THREE, scene, kit, fitModel: (m) => m, makeFigure, resolve: () => ({ x: 0, z: 0, face: 0 }) });
    const judge = { source: "s", id: "judge", spot: "green", height: 1.7, figure: { id: "a-citizen" } };
    placed.setHidden(["s:judge"]);
    placed.set([judge]);
    expect(built).toBe(0);
    placed.set([{ ...judge }]);
    expect(built).toBe(0);
    placed.setHidden([]);
    expect(built).toBe(1);
    placed.setHidden(["s:judge"]);
    placed.setHidden([]);
    expect(built).toBe(1);
    placed.dispose();
  });
});

// The fishing feel pass (the owner, 2026-11-28): a fish's shadow circles in to the float and is not rebuilt as the
// float dips; a float pulled under (`sunk`) stays under, where a nibble's dip comes back up.
describe("the float and the shadow", () => {
  const make = (reducedMotion = false) => {
    const scene = new THREE.Scene();
    const kit = { standard: () => new THREE.MeshStandardMaterial(), mesh: (g, m) => new THREE.Mesh(g, m), disposeTree: () => {} };
    const placed = createPlacedScene({ THREE, scene, kit, fitModel: (m) => m, reducedMotion, resolve: () => ({ x: 0, z: 0, face: 0 }) });
    const root = (id) => scene.children.find((c) => c.userData.placed === `s:${id}`);
    return { scene, placed, root };
  };
  const run = (placed, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 30) placed.update(1 / 30, t, null);
  };

  it("a nibble's dip comes back up; the pull stays under until the float comes in", () => {
    const { placed, root } = make();
    const float = { source: "s", id: "float", spot: "pond", height: 0.22, dip: 0, params: {} };
    placed.set([float]);
    placed.set([{ ...float, dip: 1 }]);
    run(placed, 1);
    expect(root("float").children[0].position.y).toBe(0);
    placed.set([{ ...float, dip: 2, sunk: true }]);
    run(placed, 2);
    expect(root("float").children[0].position.y).toBeLessThan(-0.1);
    placed.set([{ ...float, dip: 3 }]);
    run(placed, 1);
    expect(root("float").children[0].position.y).toBe(0);
    placed.dispose();
  });

  it("the shadow fades in and circles in close, and the same shadow stays as the float dips", () => {
    const { placed, root } = make();
    const float = { source: "s", id: "float", spot: "pond", height: 0.22, dip: 0, params: {} };
    const shadow = { source: "s", id: "shadow", spot: "pond", height: 0.85, params: { shape: "shadow", swim: 2 } };
    placed.set([float, shadow]);
    const first = root("shadow");
    run(placed, 0.1);
    const far = Math.hypot(first.children[0].position.x, first.children[0].position.z);
    run(placed, 2.5);
    const near = Math.hypot(first.children[0].position.x, first.children[0].position.z);
    expect(near).toBeLessThan(far);
    expect(near).toBeCloseTo(0.85 * 0.6, 5);
    placed.set([{ ...float, dip: 1 }, { ...shadow }]);
    expect(root("shadow")).toBe(first);
    const material = first.children[0].children[0].children[0].material;
    expect(material.opacity).toBeGreaterThan(0.3);
    expect(material.depthWrite).toBe(false);
    placed.set([float]);
    expect(root("shadow")).toBeUndefined();
    placed.dispose();
  });

  it("with reduced motion the shadow only fades in and keeps still", () => {
    const { placed, root } = make(true);
    placed.set([{ source: "s", id: "shadow", spot: "pond", height: 0.5, params: { shape: "shadow", swim: 2 } }]);
    run(placed, 0.5);
    const a = { ...root("shadow").children[0].position };
    run(placed, 1);
    expect({ ...root("shadow").children[0].position }).toEqual(a);
    placed.dispose();
  });
});
