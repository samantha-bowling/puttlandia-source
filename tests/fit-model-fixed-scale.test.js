import { describe, expect, it } from "vitest";
import { createModelFitter } from "@/game/fit-model";
import { THREE_VERSION } from "@/game/cdn";

// `fixedScale` (src/game/fit-model.js): a plant keeps its own growth, and a model's own `scale` knob is kept, not
// replaced. Fit by height, a seedling would be stretched to full size (found 2026-11-18 on the garden's tomatoes).

const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);

function plant(height, ownScale = 1) {
  const model = new THREE.Group();
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, height, 0.2), new THREE.MeshBasicMaterial());
  stalk.position.y = height / 2;
  model.add(stalk);
  model.scale.setScalar(ownScale);
  model.updateMatrixWorld(true);
  return model;
}

describe("fitting a growing plant", () => {
  const fit = createModelFitter(THREE, []);

  it("keeps a seedling small and a ripe plant tall at one fixed scale", () => {
    expect(fit(plant(0.2), { fixedScale: 0.5 }).userData.height).toBeCloseTo(0.1);
    expect(fit(plant(1.4), { fixedScale: 0.5 }).userData.height).toBeCloseTo(0.7);
  });

  it("multiplies the model's own scale (a pumpkin that keeps growing), where a height fit would replace it", () => {
    const grown = plant(0.4, 2.4);
    fit(grown, { fixedScale: 1 });
    expect(grown.scale.x).toBeCloseTo(2.4);
    const byHeight = plant(0.4, 2.4);
    fit(byHeight, { height: 0.4 });
    expect(byHeight.scale.x).toBeCloseTo(0.4 / (0.4 * 2.4));
  });

  it("never reads a layout's `scale` as a fixed one", () => {
    expect(fit(plant(2), { scale: 0.1, height: 1 }).userData.height).toBeCloseTo(1);
  });
});
