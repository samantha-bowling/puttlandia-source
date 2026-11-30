// The follies that have a model now (owner, 2026-11-20: hand-drawn props beside Polyfork's look disconnected). The
// primitives (src/game/seaside-follies.js) are drawn first, as before, and swapped for the model when it arrives,
// made the primitive's own width so nothing moves; they stay if the model cannot load. three.js is injected.
import { loadAssetModule, spawnAsset } from "./polyfork";

// By folly kind: the model, its knobs. The giant flamingo float is Polyfork's flamingo pool float, in hot pink as on
// the key art.
export const FOLLY_MODELS = Object.freeze({
  "flamingo-float": Object.freeze({ asset: "flamingo-pool-float-be0902", params: Object.freeze({ colorway: "hot-pink" }) }),
});

// Swap `folly` (the group buildFolly made, already in the scene) for its model. `alive()` says the scene is still up.
export function upgradeFolly(THREE, folly, kind, { alive = () => true } = {}) {
  const spec = FOLLY_MODELS[kind];
  if (!spec || !folly) return Promise.resolve(false);
  return loadAssetModule(spec.asset).then((mod) => {
    if (!mod || !alive() || !folly.parent) return false;
    const model = spawnAsset(mod, spec.params);
    if (!model) return false;
    const was = new THREE.Box3().setFromObject(folly).getSize(new THREE.Vector3());
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    const width = Math.max(was.x, was.z);
    const own = Math.max(size.x, size.z);
    if (!(width > 0) || !(own > 0)) return false;
    for (const child of [...folly.children]) {
      child.traverse((node) => node.geometry?.dispose());
      child.removeFromParent();
    }
    model.scale.setScalar(width / own);
    model.traverse((node) => {
      if (node.isMesh) node.castShadow = true;
    });
    folly.add(model);
    return true;
  });
}
