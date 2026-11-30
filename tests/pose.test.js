import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { findArms, poseArms } from "@/game/pose";

// The game's own copy of three.js (never an npm package: see AGENTS.md), loaded from where the site serves it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// A humanoid in a T-pose: hips > spine > chest > (neck, and each side's collar > upper arm > forearm > hand).
function rig(name) {
  const bone = (label, x, y, z) => {
    const b = new THREE.Bone();
    b.name = label;
    b.position.set(x, y, z);
    return b;
  };
  const hips = bone(name("hips"), 0, 1, 0);
  const spine = bone(name("spine"), 0, 0.2, 0);
  const chest = bone(name("chest"), 0, 0.25, 0);
  hips.add(spine);
  spine.add(chest);
  chest.add(bone(name("neck"), 0, 0.2, 0));
  for (const side of [-1, 1]) {
    const s = side < 0 ? "Left" : "Right";
    const collar = bone(name(`${s}Shoulder`), side * 0.08, 0.15, 0);
    const upper = bone(name(`${s}Arm`), side * 0.12, 0, 0);
    const fore = bone(name(`${s}ForeArm`), side * 0.28, 0, 0);
    chest.add(collar);
    collar.add(upper);
    upper.add(fore);
    fore.add(bone(name(`${s}Hand`), side * 0.25, 0, 0));
  }
  const model = new THREE.Group();
  model.add(hips);
  return model;
}

let count = 0;
const NAMINGS = {
  "named bones": (label) => `mixamorig:${label}`,
  "bones with no useful names": () => `Bone.${String(count++).padStart(3, "0")}`,
};

describe("posing a citizen's arms", () => {
  for (const [label, name] of Object.entries(NAMINGS)) {
    it(`raises both arms up and out, whichever way the citizen faces (${label})`, () => {
      for (const turn of [0, 1.3, -2.4]) {
        const holder = new THREE.Group();
        holder.rotation.y = turn;
        holder.position.set(3, 0, -2);
        holder.scale.setScalar(1.4);
        const model = rig(name);
        holder.add(model);
        const scene = new THREE.Scene();
        scene.add(holder);
        scene.updateMatrixWorld(true);

        const arms = findArms(model, THREE);
        expect(arms).toHaveLength(2);
        expect(arms.map((arm) => arm.side).sort()).toEqual([-1, 1]);
        poseArms(THREE, holder, arms, "cheer", 0, 1);
        scene.updateMatrixWorld(true);

        const own = holder.getWorldQuaternion(new THREE.Quaternion()).invert();
        for (const arm of arms) {
          const shoulder = arm.upper.getWorldPosition(new THREE.Vector3());
          const elbow = arm.fore.getWorldPosition(new THREE.Vector3());
          const hand = arm.hand.getWorldPosition(new THREE.Vector3());
          const upper = elbow.clone().sub(shoulder).normalize().applyQuaternion(own);
          // Up, out to its own side, and the hand above the shoulder.
          expect(upper.y).toBeGreaterThan(0.75);
          expect(Math.sign(upper.x)).toBe(arm.side);
          expect(hand.y).toBeGreaterThan(shoulder.y + 0.4);
        }
      }
    });
  }

  it("leaves a model with no skeleton alone", () => {
    const model = new THREE.Group();
    model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
    expect(findArms(model, THREE)).toEqual([]);
    expect(() => poseArms(THREE, model, [], "cheer", 0, 1)).not.toThrow();
  });
});
