// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// Polyfork models on the map: a slot that holds a stand-in until its model arrives, the model sized to the
// spec and set on the ground, shadows, and the count of models the loading curtain waits for.
import { loadAssetModule } from "../polyfork";
import { createSpawnCache } from "../spawn-cache";
import { seasonalParams } from "../seasons";

// `queue`: where a model's build waits for its turn (a few a frame), so models that arrive together, as cached ones do,
// are not all built in one long task. Without one, a model is built as soon as it arrives.
export function createModels({ THREE, emit, disposeTree, disposed, queue = (job) => job() }) {
  const progress = { total: 0, loaded: 0, failed: 0 };
  // Repeated models are built once and copied (spawn-cache.js).
  const shared = createSpawnCache();
  const settle = (ok) => {
    if (ok) progress.loaded += 1;
    else progress.failed += 1;
    emit("assets", { ...progress });
  };
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  function shadows(root) {
    root.traverse((node) => {
      if (!node.isMesh) return;
      // Something lying flat on the ground (a district's footpaths) takes shadows but casts none.
      node.castShadow = !node.userData.flat;
      node.receiveShadow = true;
      if (node.isSkinnedMesh) node.frustumCulled = false;
    });
  }
  function fit(model, spec = {}) {
    box.setFromObject(model);
    box.getSize(size);
    let scale = 1;
    if (spec.height) scale = spec.height / Math.max(size.y, 1e-4);
    else if (spec.width) scale = spec.width / Math.max(size.x, size.z, 1e-4);
    else if (spec.maxWidth) scale = Math.min(1, spec.maxWidth / Math.max(size.x, 1e-4));
    model.scale.setScalar(scale);
    if (Math.abs(box.min.y) > 0.02) model.position.y = -box.min.y * scale;
    const holder = new THREE.Group();
    holder.add(model);
    holder.userData.depth = size.z * scale;
    shadows(holder);
    return holder;
  }
  // `count: false` keeps a model out of the loading count (roadside dressing should not hold up the curtain).
  // `spec.season`: the season the model wears (src/game/seasons.js placeSeason, worked out for its place by the caller);
  // none, its own look.
  function slotFor(standIn, assetId, spec, after, { count = true } = {}) {
    const slot = new THREE.Group();
    slot.add(standIn);
    shadows(slot);
    if (count) progress.total += 1;
    loadAssetModule(assetId).then((mod) => queue(() => {
      if (disposed()) return;
      const model = mod ? shared.spawn(mod, seasonalParams(assetId, spec.params, spec.season || null)) : null;
      if (model) {
        const holder = fit(model, spec);
        for (const child of [...slot.children]) {
          slot.remove(child);
          disposeTree(child);
        }
        slot.add(holder);
        if (after) after(holder, model);
      }
      if (count) settle(Boolean(model));
    }));
    return slot;
  }
  return { progress, settle, shadows, fit, slotFor };
}
