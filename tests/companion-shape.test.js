import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { applyShape, splitShape } from "@/game/companion-shape";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// A made-up two-legged animal, skinned like Polyfork's: a body box on Hips, a leg on each side down to the ground (its
// feet at y = 0), and a bill in its own colour at the front of the head.
const BILL = "#D2462E";
function animal() {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = "Hips";
  hips.position.set(0, 0.5, 0);
  const leg = new THREE.Bone();
  leg.name = "LeftUpLeg";
  leg.position.set(0, -0.1, 0);
  hips.add(leg);
  const parts = [];
  const add = (geo, bone, colour) => {
    const g = geo.toNonIndexed();
    const n = g.attributes.position.count;
    const c = new THREE.Color(colour);
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 === 0 ? bone : 0)), 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    parts.push(g);
  };
  add(new THREE.BoxGeometry(0.3, 0.3, 0.4).translate(0, 0.6, 0), 0, "#FFFFFF"); // the body
  add(new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(0, 0.2, 0), 1, "#FFFFFF"); // the leg, to the ground
  add(new THREE.BoxGeometry(0.04, 0.04, 0.1).translate(0, 0.7, 0.25), 0, BILL); // the bill, from z 0.2 to 0.3
  const merged = new THREE.BufferGeometry();
  for (const name of ["position", "color", "skinIndex", "skinWeight"]) {
    const arrays = parts.map((g) => g.attributes[name]);
    const size = arrays[0].itemSize;
    const out = new arrays[0].array.constructor(arrays.reduce((n, a) => n + a.array.length, 0));
    let at = 0;
    for (const a of arrays) {
      out.set(a.array, at);
      at += a.array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  const mesh = new THREE.SkinnedMesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.add(hips);
  root.add(mesh);
  mesh.bind(new THREE.Skeleton([hips, leg]));
  return root;
}
const lowest = (model) => {
  model.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(model, true).min.y;
};

describe("a companion's own shape", () => {
  it("takes the shape out of the params, and leaves other params alone", () => {
    expect(splitShape({ coat: "#fff", shape: { bones: {} } })).toEqual({ params: { coat: "#fff" }, shape: { bones: {} } });
    expect(splitShape({ coat: "#fff" })).toEqual({ params: { coat: "#fff" }, shape: null });
    expect(splitShape(undefined)).toEqual({ params: undefined, shape: null });
  });

  it("scales and turns the named bones, and puts the feet back on the ground", () => {
    const model = animal();
    expect(lowest(model)).toBeCloseTo(0, 3);
    applyShape(model, { bones: { LeftUpLeg: [1, 0.5, 1] }, turn: { Hips: [0, 0.2, 0] } });
    expect(model.getObjectByName("LeftUpLeg").scale.y).toBe(0.5);
    expect(model.getObjectByName("Hips").rotation.y).toBeCloseTo(0.2, 5);
    expect(lowest(model)).toBeCloseTo(0, 3);
    expect(model.userData.shaped).toBe(true);
  });

  it("stretches only the bill, from where it starts", () => {
    const model = animal();
    applyShape(model, { bill: { colour: BILL, length: 3 } });
    const pos = model.children[0].geometry.attributes.position;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) maxZ = Math.max(maxZ, pos.getZ(i));
    expect(maxZ).toBeCloseTo(0.2 + 0.1 * 3, 3);
    // The body (white) is untouched: its front stays at z 0.2.
    expect(lowest(model)).toBeCloseTo(0, 3);
  });

  it("finds a bill given as a number, as the bird models take it", () => {
    const model = animal();
    applyShape(model, { bill: { colour: 0xd2462e, length: 2 } });
    const pos = model.children[0].geometry.attributes.position;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) maxZ = Math.max(maxZ, pos.getZ(i));
    expect(maxZ).toBeCloseTo(0.2 + 0.1 * 2, 3);
  });

  it("does nothing without a shape", () => {
    const model = animal();
    expect(applyShape(model, null)).toBe(model);
    expect(model.userData.shaped).toBeUndefined();
  });
});
