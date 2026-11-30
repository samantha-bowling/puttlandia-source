import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { mapOf, worldState } from "@/lib/world";
import { WATER, createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";
import { createWaterFx } from "@/game/overworld/waterfx";
import { S } from "@/game/overworld/constants";

// The water's look (the owner, 2026-11-23 and 2026-11-24): the shallows and foam from a depth map, the shimmer, the
// rivers' flecks, and organic rings from the oars, the wake and the float. Reduced motion: nothing moves.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2026, 10, 24)) })));
const make = (opts = {}) => {
  const scene = new THREE.Scene();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.84 }));
  const fx = createWaterFx({ THREE, scene, sea, palette: { sea: "#4CC3C7" }, reducedMotion: false, highContrast: false, ground: () => ground, ...opts });
  return { scene, sea, fx };
};
const fill = (fx) => {
  for (let i = 0; i < 400 && fx.update(1 / 60, i / 60, null); i++);
};
const visibleRings = (scene) => scene.children.filter((m) => m.visible && m.material?.uniforms?.uT).length;

describe("the water's depth map", () => {
  it("is filled a few rows a frame, deep out on the Mere and shallow at its edge, and stops asking for frames", () => {
    const { fx } = make();
    fx.rebuild();
    expect(fx.update(1 / 60, 0, null)).toBe(true);
    fill(fx);
    expect(fx.update(1 / 60, 10, null)).toBe(false);
    const mere = ground.waters.shapes.find((s) => s.id === "mere");
    const lobe = mere.lobes[0];
    const at = (x, z) => {
      const tex = fx.depthMap();
      const i = Math.round((x - tex.x0) / tex.cell);
      const j = Math.round((z - tex.z0) / tex.cell);
      return tex.data[j * tex.w + i] / 255;
    };
    expect(at(lobe.x, lobe.z)).toBeGreaterThan(0.95);
    // Walking out from the middle, the water shoals to nothing at the shore.
    let shallow = false;
    for (let d = 0; d < lobe.r * 2; d += 1) {
      const v = at(lobe.x + d, lobe.z);
      if (v > 0 && v < 0.5) shallow = true;
      if (ground.drawnHeightAt(lobe.x + d, lobe.z) > WATER + 0.5) {
        expect(v).toBe(0);
        break;
      }
    }
    expect(shallow).toBe(true);
    fx.dispose();
  });
  it("follows the shore as drawn (rounded mouths and joins), not the waters' hard edges", () => {
    // The owner, 2026-11-30: with the edges softened, the foam traced the old hard corners through the new shore.
    const { fx } = make();
    fx.rebuild();
    fill(fx);
    const tex = fx.depthMap();
    let checked = 0;
    let wrong = 0;
    for (let j = 0; j < tex.h; j++) {
      for (let i = 0; i < tex.w; i++) {
        const x = tex.x0 + i * tex.cell;
        const z = tex.z0 + j * tex.cell;
        const out = ground.outsideWaters(x, z);
        if (out < -4 * S || out > 10 * S) continue;
        const drawn = Math.max(0, Math.min(1, (WATER - ground.drawnHeightAt(x, z)) / 1.8));
        checked += 1;
        if (Math.abs(tex.data[j * tex.w + i] / 255 - drawn) > 0.01) wrong += 1;
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(wrong).toBe(0);
    fx.dispose();
  });
});

describe("rings on the water", () => {
  it("come where the blades go in (each new catch) and behind a moving boat, and fade away", () => {
    const { fx, scene } = make();
    fx.rebuild();
    fill(fx);
    const boat = { x: 0, z: 0, heading: 0, speed: 8 };
    fx.update(1 / 60, 0, boat, 0);
    fx.update(1 / 60, 0, boat, 1);
    // Two swirls (a blade each side) and a wake crescent.
    expect(visibleRings(scene)).toBe(3);
    for (let i = 0; i < 300; i++) fx.update(1 / 60, i / 60, null, 1);
    expect(visibleRings(scene)).toBe(0);
    fx.dispose();
  });

  it("are never drawn with reduced motion, nor the rivers' flecks", () => {
    const { fx, scene } = make({ reducedMotion: true });
    fx.rebuild();
    fx.ring(0, 0);
    fx.update(1 / 60, 0, { x: 0, z: 0, heading: 0, speed: 8 }, 0);
    fx.update(1 / 60, 0, { x: 0, z: 0, heading: 0, speed: 8 }, 1);
    expect(visibleRings(scene)).toBe(0);
    expect(scene.children.some((m) => m.isInstancedMesh)).toBe(false);
    fx.dispose();
  });

  it("leave nothing behind when the map goes", () => {
    const { fx, scene } = make();
    fx.rebuild();
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });
});
