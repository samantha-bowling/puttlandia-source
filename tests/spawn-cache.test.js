import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { THREE_MODULE_URL } from "@/game/cdn";
import { createSpawnCache, shareable } from "@/game/spawn-cache";
import { quietShaderChecks } from "@/game/scene-kit";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// A stand-in Polyfork module: counts its builds, and builds what `make` says.
function fakeModule(make) {
  const mod = { builds: 0 };
  mod.default = (params = {}) => {
    mod.builds += 1;
    return make(params);
  };
  return mod;
}
const tree = (params) => {
  const group = new THREE.Group();
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(params.size || 1, 6, 4), new THREE.MeshStandardMaterial({ color: params.colour || "#3a7" }));
  leaves.name = "leaves";
  leaves.userData.part = "canopy";
  group.add(leaves);
  return group;
};

describe("building repeated models once (spawn-cache.js)", () => {
  it("builds each module and params once and hands out copies that share the build", () => {
    const cache = createSpawnCache();
    const mod = fakeModule(tree);
    const a = cache.spawn(mod, { size: 2 });
    const b = cache.spawn(mod, { size: 2 });
    expect(mod.builds).toBe(1);
    expect(a).not.toBe(b);
    const leavesA = a.getObjectByName("leaves");
    const leavesB = b.getObjectByName("leaves");
    expect(leavesA.geometry).toBe(leavesB.geometry);
    expect(leavesA.material).toBe(leavesB.material);
    expect(leavesB.userData.part).toBe("canopy");
    // Each copy moves on its own.
    a.position.set(5, 0, 0);
    expect(b.position.x).toBe(0);
    expect(cache.stats()).toEqual({ builds: 1, copies: 2 });
  });

  it("builds again for other params, and for no params", () => {
    const cache = createSpawnCache();
    const mod = fakeModule(tree);
    cache.spawn(mod, { size: 2 });
    cache.spawn(mod, { size: 3 });
    cache.spawn(mod, {});
    cache.spawn(mod, undefined);
    expect(mod.builds).toBe(3);
  });

  it("hands out copies of the build as made, whatever a scene did to an earlier copy", () => {
    const cache = createSpawnCache();
    const mod = fakeModule(tree);
    const first = cache.spawn(mod, {});
    first.scale.setScalar(0.01);
    first.position.y = 4;
    const second = cache.spawn(mod, {});
    expect(second.scale.x).toBe(1);
    expect(second.position.y).toBe(0);
  });

  it("builds afresh, every time, what a copy could not carry: its own animation, a rig, functions", () => {
    const cache = createSpawnCache();
    const swaying = fakeModule((params) => {
      const model = tree(params);
      model.userData.tick = () => {};
      return model;
    });
    const first = cache.spawn(swaying, {});
    const second = cache.spawn(swaying, {});
    expect(swaying.builds).toBe(2);
    expect(typeof first.userData.tick).toBe("function");
    expect(typeof second.userData.tick).toBe("function");

    const rigged = new THREE.Group();
    rigged.add(new THREE.Bone());
    expect(shareable(rigged)).toBe(false);
    const clipped = tree({});
    clipped.animations = [new THREE.AnimationClip("walk", 1, [])];
    expect(shareable(clipped)).toBe(false);
    const cyclic = tree({});
    cyclic.userData.self = cyclic.userData;
    expect(shareable(cyclic)).toBe(false);
    expect(shareable(tree({}))).toBe(true);

    // What a copy leaves behind: a shadow material of its own, a render hook, a pinned property, a part by reference.
    const net = tree({});
    net.children[0].customDepthMaterial = new THREE.MeshDepthMaterial();
    expect(shareable(net)).toBe(false);
    const hooked = tree({});
    hooked.children[0].onBeforeRender = () => {};
    expect(shareable(hooked)).toBe(false);
    const pinned = tree({});
    Object.defineProperty(pinned.children[0], "castShadow", { get: () => false, set() {} });
    expect(shareable(pinned)).toBe(false);
    const pointing = tree({});
    pointing.userData.top = pointing.children[0];
    expect(shareable(pointing)).toBe(false);
  });

  it("shares a model that only sways by itself where the scene holds it still (a phone), without the sway", () => {
    const swaying = fakeModule((params) => {
      const model = tree(params);
      model.userData.tick = () => {};
      model.children[0].userData.tickLoop = () => {};
      return model;
    });
    const still = createSpawnCache({ holdStill: true });
    const a = still.spawn(swaying, {});
    const b = still.spawn(swaying, {});
    expect(swaying.builds).toBe(1);
    expect(a.userData.tick).toBeUndefined();
    expect(b.children[0].userData.tickLoop).toBeUndefined();
    // Anything else a copy cannot carry is still built fresh.
    const rigged = fakeModule((params) => {
      const model = tree(params);
      model.userData.tick = () => {};
      model.add(new THREE.Bone());
      return model;
    });
    still.spawn(rigged, {});
    still.spawn(rigged, {});
    expect(rigged.builds).toBe(2);
  });

  it("keeps a failed build failed, and a missing module empty", () => {
    const cache = createSpawnCache();
    const broken = {
      default: () => {
        throw new Error("no");
      },
    };
    expect(cache.spawn(broken, {})).toBe(null);
    expect(cache.spawn(null, {})).toBe(null);
  });

  it("forgets everything when cleared", () => {
    const cache = createSpawnCache();
    const mod = fakeModule(tree);
    cache.spawn(mod, {});
    cache.clear();
    cache.spawn(mod, {});
    expect(mod.builds).toBe(2);
  });
});

describe("shader checks (scene-kit.js quietShaderChecks)", () => {
  it("keeps three.js's shader checks only in a development build", () => {
    const renderer = { debug: { checkShaderErrors: true } };
    quietShaderChecks(renderer);
    expect(renderer.debug.checkShaderErrors).toBe(Boolean(import.meta.env.DEV));
    expect(quietShaderChecks(null)).toBe(null);
  });
});
