import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { headFit, headFitFor, neckFit, neckFitFor } from "@/game/companion-rig";

// The game's own copy of three.js (never an npm package: see AGENTS.md), loaded from where the site serves it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// A made-up animal, skinned like Polyfork's: a neck (a tube 0.05 round, sloping 45 degrees forward) bound to its Neck
// joint, which sits 0.03 behind the tube's middle as a real one often does; a box head (0.12 wide, its top at
// y = 0.5) bound to its Head joint; and a tall ear on a joint of its own.
const SLOPE = Math.PI / 4;
const NECK_R = 0.05;
function animal({ withNeck = true, ruff = false } = {}) {
  const dir = new THREE.Vector3(0, Math.cos(SLOPE), Math.sin(SLOPE));
  const base = new THREE.Vector3(0, 0.3, 0.1); // the tube's middle where it leaves the chest
  const back = new THREE.Vector3(0, Math.sin(SLOPE), -Math.cos(SLOPE)).multiplyScalar(0.03);
  const chest = new THREE.Bone();
  chest.name = "Chest";
  const neck = new THREE.Bone();
  neck.name = withNeck ? "Neck" : "Throat";
  neck.position.copy(base).add(back);
  chest.add(neck);
  const head = new THREE.Bone();
  head.name = "Head";
  head.position.copy(dir).multiplyScalar(0.16); // from the neck joint, along the neck
  neck.add(head);
  const ear = new THREE.Bone();
  ear.name = "LeftEar";
  head.add(ear);
  const bones = [chest, neck, head, ear];
  const root = new THREE.Group();
  root.add(chest);
  root.updateMatrixWorld(true);
  const headAt = head.getWorldPosition(new THREE.Vector3());

  const parts = [];
  const bound = (geometry, bone) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const n = g.attributes.position.count;
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0).map((_, i) => (i % 4 === 0 ? bone : 0)), 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Array(n * 4).fill(0).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    for (const name of Object.keys(g.attributes)) if (!["position", "skinIndex", "skinWeight"].includes(name)) g.deleteAttribute(name);
    parts.push(g);
  };
  // The neck: a tube from the chest to the head, along `dir`, centred 0.03 in front of the joints' line.
  const tube = new THREE.CylinderGeometry(NECK_R, NECK_R, 0.2, 16, 8, true);
  tube.translate(0, 0.1, 0);
  tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  tube.translate(base.x, base.y, base.z);
  bound(tube, 1);
  // The head: a box 0.12 wide, its top at 0.5.
  const box = new THREE.BoxGeometry(0.12, 0.1, 0.14, 2, 2, 2);
  box.translate(headAt.x, 0.45, headAt.z + 0.02);
  bound(box, 2);
  // A ruff (as a cat's): fur on the chest's joint, bulging 0.04 past the front of the neck where a collar goes.
  if (ruff) {
    const fur = new THREE.BoxGeometry(0.09, 0.12, 0.04, 8, 8, 8);
    const at = base.clone().addScaledVector(dir, 0.05);
    fur.translate(at.x, at.y, at.z + NECK_R + 0.01);
    bound(fur, 0);
  }
  // The ear, far above the head, on its own joint.
  const cone = new THREE.ConeGeometry(0.02, 0.2, 6);
  cone.translate(headAt.x + 0.04, 0.6, headAt.z);
  bound(cone, 3);

  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "skinIndex", "skinWeight"]) {
    const arrays = parts.map((g) => g.attributes[name]);
    const Type = arrays[0].array.constructor;
    const merged = new Type(arrays.reduce((sum, a) => sum + a.array.length, 0));
    let at = 0;
    for (const a of arrays) {
      merged.set(a.array, at);
      at += a.array.length;
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(merged, arrays[0].itemSize));
  }
  const skin = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  skin.add(chest);
  skin.bind(new THREE.Skeleton(bones));
  const model = new THREE.Group();
  model.add(skin);
  model.updateMatrixWorld(true);
  return { model, neck, head, dir, base };
}

// A point given in a joint's frame, in the model's.
const inModel = (bone, v) => v.clone().applyMatrix4(bone.matrixWorld);
const upOf = (bone, q) => new THREE.Vector3(0, 1, 0).applyQuaternion(q).transformDirection(bone.matrixWorld);
const frontOf = (bone, q) => new THREE.Vector3(0, 0, 1).applyQuaternion(q).transformDirection(bone.matrixWorld);

describe("neckFit: a collar round the neck itself", () => {
  it("is centred on the neck, not on its joint", () => {
    const { model, neck, dir, base } = animal();
    const fit = neckFit(THREE, model);
    const at = inModel(neck, fit.position);
    // Distance from the tube's own line.
    const offset = at.clone().sub(base);
    const off = offset.clone().addScaledVector(dir, -offset.dot(dir)).length();
    expect(off).toBeLessThan(0.006);
    // Partway up, between chest and head.
    expect(offset.dot(dir)).toBeGreaterThan(0.03);
    expect(offset.dot(dir)).toBeLessThan(0.15);
  });

  it("is as wide as the neck, and longer front to back as much as it is tipped", () => {
    const { model, neck } = animal();
    const fit = neckFit(THREE, model);
    expect(fit.rx).toBeCloseTo(NECK_R, 2);
    const up = upOf(neck, fit.quaternion);
    const along = new THREE.Vector3(0, Math.cos(SLOPE), Math.sin(SLOPE));
    expect(fit.rz).toBeCloseTo(NECK_R / Math.cos(up.angleTo(along)), 2);
  });

  it("lies flatter than square across a sloping neck, its front to the animal's front", () => {
    const { model, neck } = animal();
    const fit = neckFit(THREE, model);
    const up = upOf(neck, fit.quaternion);
    const tip = (up.angleTo(new THREE.Vector3(0, 1, 0)) * 180) / Math.PI;
    expect(tip).toBeGreaterThan(5);
    expect(tip).toBeLessThan((SLOPE * 180) / Math.PI);
    expect(frontOf(neck, fit.quaternion).z).toBeGreaterThan(0.6);
  });

  it("never tips further than it is told", () => {
    const { model, neck } = animal();
    const fit = neckFit(THREE, model, { level: 0, tilt: 20 });
    const tip = (upOf(neck, fit.quaternion).angleTo(new THREE.Vector3(0, 1, 0)) * 180) / Math.PI;
    expect(tip).toBeLessThan(20.5);
  });

  it("is null for a model without a neck, and for the kinds whose neck is no neck", () => {
    expect(neckFit(THREE, animal({ withNeck: false }).model)).toBeNull();
    expect(neckFitFor(THREE, animal().model, "sea-turtle-base")).toBeNull();
    expect(neckFitFor(THREE, animal().model, "elephant-base")).toBeNull();
    expect(neckFitFor(THREE, animal().model, "dog-base")).not.toBeNull();
  });
});

describe("headFit: a hat on the crown of the head", () => {
  it("sits on the top of the head, between the ears and never on them", () => {
    const { model, head } = animal();
    const fit = headFit(THREE, model);
    const at = inModel(head, fit.position);
    expect(at.y).toBeCloseTo(0.5, 2);
    expect(fit.width).toBeCloseTo(0.12, 2);
    expect(upOf(head, fit.quaternion).y).toBeGreaterThan(0.99);
    expect(frontOf(head, fit.quaternion).z).toBeGreaterThan(0.99);
  });

  it("is null for the kinds whose horns or antlers top the head", () => {
    expect(headFitFor(THREE, animal().model, "goat-base")).toBeNull();
    expect(headFitFor(THREE, animal().model, "deer-base")).toBeNull();
    expect(headFitFor(THREE, animal().model, "rabbit-base")).not.toBeNull();
  });
});

describe("neckFit with wrap: a collar that clears a ruff", () => {
  it("goes round the chest's fur in front of the neck as well as the neck", () => {
    const { model, neck } = animal({ ruff: true });
    const plain = neckFit(THREE, model, { at: 0.3 });
    const wrapped = neckFit(THREE, model, { at: 0.3, wrap: true });
    // Without it, the ruff is no part of the neck: the collar is the neck's size.
    expect(plain.rx).toBeCloseTo(NECK_R, 2);
    // With it, the collar is deeper and its front reaches past the ruff.
    expect(wrapped.rz).toBeGreaterThan(plain.rz);
    const frontAt = (fit) => inModel(neck, fit.position).addScaledVector(frontOf(neck, fit.quaternion), fit.rz).z;
    const bare = neckFit(THREE, animal().model, { at: 0.3, wrap: true });
    expect(frontAt(wrapped)).toBeGreaterThan(frontAt(bare) + 0.02);
  });

  it("leaves out the joints it is told to (a goat's jaw, which carries its beard)", () => {
    const { model, neck } = animal({ ruff: true });
    const bare = neckFit(THREE, animal().model, { at: 0.3, wrap: true });
    const without = neckFit(THREE, model, { at: 0.3, wrap: true, without: ["Chest"] });
    expect(without.rz).toBeCloseTo(bare.rz, 3);
    expect(inModel(neck, without.position).z).toBeCloseTo(inModel(neck, bare.position).z, 3);
  });

  it("can stand upright for a kind with no neck between head and body", () => {
    const { model, neck } = animal();
    const fit = neckFit(THREE, model, { pitch: 70, wrap: true });
    const tip = (upOf(neck, fit.quaternion).angleTo(new THREE.Vector3(0, 1, 0)) * 180) / Math.PI;
    expect(tip).toBeCloseTo(70, 0);
  });
});
