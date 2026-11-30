import { describe, expect, it } from "vitest";
import { THREE_VERSION } from "@/game/cdn";
import { SURFACE_IDS, SURFACE_LOOKS, VEG_SURFACES, applySurface, surfaceMaterial } from "@/game/surface";
import { BANDS, SURFACES } from "@/economy/home-garden";
import { championPreview, homePreview } from "@/game/home-preview";

// The game's own three.js (the vendored copy the engine and every Polyfork module share), as tests/fit-model does.
const THREE = await import(/* @vite-ignore */ `${process.cwd()}/public/vendor/three-${THREE_VERSION}/three.module.min.js`);

// Finishes on a model (owner, 2026-11-23): a surface over the whole model, the five sold and the three bands won.
describe("finishes on a model", () => {
  it("has a look for every sold surface and every band, and nothing else", () => {
    expect([...SURFACE_IDS].sort()).toEqual([...Object.keys(SURFACES), ...BANDS].sort());
    expect(Object.keys(SURFACE_LOOKS).sort()).toEqual([...SURFACE_IDS, ...VEG_SURFACES].sort());
  });

  it("adds its lines where the standard shader has the colour, the normal and the emissive light in scope", () => {
    const frag = THREE.ShaderLib.standard.fragmentShader;
    const vert = THREE.ShaderLib.standard.vertexShader;
    for (const anchor of ["#include <common>", "#include <emissivemap_fragment>"]) expect(frag).toContain(anchor);
    for (const anchor of ["#include <common>", "#include <worldpos_vertex>"]) expect(vert).toContain(anchor);
    expect(frag.indexOf("#include <normal_fragment_begin>")).toBeLessThan(frag.indexOf("#include <emissivemap_fragment>"));
    expect(frag.indexOf("#include <color_fragment>")).toBeLessThan(frag.indexOf("#include <emissivemap_fragment>"));
    const base = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
    for (const id of SURFACE_IDS) {
      const mat = surfaceMaterial(THREE, base, id);
      const shader = { vertexShader: vert, fragmentShader: frag, uniforms: {} };
      mat.onBeforeCompile(shader);
      expect(shader.vertexShader, id).toContain("vSurfWorld = (modelMatrix");
      expect(shader.fragmentShader, id).toContain(SURFACE_LOOKS[id].glsl);
      expect(mat.vertexColors && mat.flatShading).toBe(true);
      expect(mat.metalness).toBe(0);
      expect(mat.customProgramCacheKey()).toBe(`surface:${id}`);
    }
  });

  it("puts one cached material per original and surface on every mesh, and leaves a model alone for none", () => {
    const shared = new THREE.MeshStandardMaterial({ color: 0x336699 });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), shared), new THREE.Mesh(new THREE.BoxGeometry(), shared));
    applySurface(THREE, root, "glitter");
    const [a, b] = root.children.map((m) => m.material);
    expect(a).toBe(b);
    expect(a.name).toContain("~glitter");
    expect(a.color.getHex()).toBe(0x336699);
    const plain = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), shared));
    applySurface(THREE, plain, "chrome");
    expect(plain.children[0].material).toBe(shared);
  });

  it("is shown on the counter's preview: a finished piece's surface, a champion's band", () => {
    expect(homePreview({ kind: "seed", base: "fern", colorway: "deep-shade", surface: "glow" }).surface).toBe("glow");
    expect(homePreview({ kind: "seed", base: "fern", colorway: "deep-shade" }).surface).toBeUndefined();
    expect(championPreview("snowman", "holo")).toMatchObject({ asset: "snowman-18c02d", surface: "holo", odd: "frost" });
  });
});
