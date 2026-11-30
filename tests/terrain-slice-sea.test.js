import { describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";

// A world hole's terrain slice must never leave its kit's sea standing over the course (2026-11-30,
// planning doc below-water-review-2026-11-30). Pink-Beak Atoll's holes are cut into the pirate cove kit's sea floor:
// the kit's sea is a flat sheet on its tide line, kept round the rim of the level clearing, and lowering the chunk
// to the course left it up to 7.6 m above the lane (The Paper Trail's tee was under it). A lake that lies under
// the clearing (the campground kit: Marshmallow Lakes, the frost fairs) is the kit's own and stays.

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);
const kit = vi.hoisted(() => ({ waterY: 0 }));

// A stand-in terrain kit shaped like the cove: a 60 m chunk whose level clearing lies 6 m below the kit's tide,
// and the sea as its own sheet (a ring round the clearing, as the kit leaves it), at `kit.waterY`. Both carry
// vertex colours, as the kit's do: sand, and the lagoon's turquoise.
const SAND = [0.91, 0.83, 0.6];
const LAGOON = [0.37, 0.83, 0.78];
const painted = (geometry, [r, g, b]) => {
  const count = geometry.attributes.position.count;
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return geometry;
};
vi.mock("@/game/polyfork", () => ({
  loadAssetModule: () =>
    Promise.resolve({
      default: () => {
        const root = new THREE.Group();
        root.name = "cove-terrain";
        const shore = new THREE.Mesh(painted(new THREE.PlaneGeometry(60, 60, 4, 4).rotateX(-Math.PI / 2), SAND), new THREE.MeshStandardMaterial({ color: "#e9d49a" }));
        shore.name = "shore";
        shore.position.y = -6;
        const water = new THREE.Mesh(painted(new THREE.RingGeometry(16, 29, 32).rotateX(-Math.PI / 2), LAGOON), new THREE.MeshStandardMaterial({ color: "#5fd3c6", transparent: true, opacity: 0.85 }));
        water.name = "water";
        water.position.y = kit.waterY;
        // A sea stack: a rock standing out of the bay, with "sea" in its name but no sheet of water.
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 9, 8), new THREE.MeshStandardMaterial({ color: "#8a8178" }));
        stack.name = "sea-stack";
        stack.position.set(22, -2, 0);
        root.add(shore, water, stack);
        return root;
      },
    }),
}));

const { createTerrainSlice } = await import("@/game/hole/terrain-slice");

const GROUND_Y = -0.42;
const HOLE = { width: 8, length: 18, terrain: { asset: "pirate-cove-terrain-de4636", params: {}, cx: 0, cz: 0, seed: 1 } };

// The slice with the hole engine's own arguments stood in, and what it left in the scene once its terrain arrived.
async function slice(waterY) {
  kit.waterY = waterY;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 10, 100);
  const disposed = [];
  let state;
  await new Promise((done) => {
    state = createTerrainSlice({
      THREE,
      scene,
      hole: HOLE,
      palette: { floor: "#9ccc65", sky: "#bde3ff" },
      standard: (color) => new THREE.MeshStandardMaterial({ color }),
      mesh: (geometry, material) => new THREE.Mesh(geometry, material),
      canvasTexture: () => null,
      disposeTree: (root) => root.traverse((node) => node.isMesh && disposed.push(node.name)),
      emit: done,
      assetProgress: { loaded: 0, failed: 0 },
      ground: new THREE.Object3D(),
      hills: [],
      GROUND_Y,
      setGroundAt: () => {},
      sceneryPlan: new Map(),
      sceneryAnchors: [],
      disposed: () => false,
    });
  });
  const seas = [];
  scene.traverse((node) => node.isMesh && node.name === "water" && seas.push(node));
  const country = scene.children.find((node) => node.isMesh && node.geometry?.parameters?.outerRadius === 320);
  return { state: state.state(), seas, disposed, country };
}

describe("the terrain slice and its kit's sea", () => {
  it("takes out a sea that would stand over the course", async () => {
    // The cove: the tide 7.5 m over the clearing, so 7.5 m over the lane once the chunk is lowered to it.
    const { state, seas, disposed, country } = await slice(1.5);
    expect(state).toBe("ready");
    expect(seas).toEqual([]);
    expect(disposed).toContain("water");
    // A rock with "sea" in its name is not water, and stays.
    expect(disposed).not.toContain("sea-stack");
    // The country round the chunk still takes the lagoon's colour, so the Atoll reads as by the sea, not a desert.
    const colour = country.material.color;
    expect(colour.g - (colour.r + colour.b) / 2).toBeGreaterThan(0.2);
  });

  it("keeps a lake that lies under the clearing", async () => {
    // The campground kit: the lake half a metre under the clearing, so under the course's ground too.
    const { state, seas } = await slice(-6.5);
    expect(state).toBe("ready");
    expect(seas).toHaveLength(1);
    const top = new THREE.Box3().setFromObject(seas[0]).max.y;
    expect(top).toBeLessThanOrEqual(GROUND_Y);
  });
});
