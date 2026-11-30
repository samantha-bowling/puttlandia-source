// Re-measuring the real footprints behind tests/town-footprints.test.js. A checking tool, not part of the game.
//
// When a model in Puttington changes (a new asset, a new size, a shape knob such as `storeys` or `piece`), the
// footprint test says which ones it has no measurement for. To measure them:
//   1. `measurementList()` gives every shape the square places, keyed as the fixture is.
//   2. In a browser on https://polyfork.dev (which can load the models), with an import map that points "three"
//      at three.js 0.180.0, run `measureFootprints(list)` (paste this function in) on that list.
//   3. Merge what it returns into tests/fixtures/town-footprints.json under "models".
import { placedModels, shapeKey } from "@/game/town-layout";
import { POLYFORK_CDN_BASE } from "@/game/cdn";

export function measurementList() {
  const seen = new Map();
  for (const model of placedModels()) {
    const key = shapeKey(model);
    if (!seen.has(key)) seen.set(key, { key, asset: model.asset, params: model.params || {}, fit: model.fit, lean: model.lean || 0 });
  }
  return [...seen.values()];
}

// Runs in the browser. Sizes each model as the engine's fitModel does and returns { key: { depth, all, body } }:
// convex hulls seen from above of everything above the grass, and of what stands between 0.1 and 2 m.
export async function measureFootprints(list, base = POLYFORK_CDN_BASE) {
  const THREE = await import("three");
  const hull = (pts) => {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [];
    const up = [];
    for (const p of pts) {
      while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
      lo.push(p);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
      up.push(p);
    }
    up.pop();
    lo.pop();
    return lo.concat(up).map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
  };
  const v = new THREE.Vector3();
  const out = {};
  for (const { key, asset, params, fit, lean = 0 } of list) {
    const mod = await import(`${base}${asset}.mjs`);
    const make = mod.default || mod.createAsset;
    const model = Object.keys(params).length ? make(params) : make();
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = fit.height ? fit.height / size.y : fit.width ? fit.width / Math.max(size.x, size.z) : Math.min(1, fit.maxWidth / size.x);
    const lift = Math.abs(box.min.y) > 0.02 ? -box.min.y * scale : 0;
    const all = [];
    const body = [];
    model.traverse((node) => {
      if (!node.isMesh) return;
      const pos = node.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        // Scaled and set on the ground, then tipped over about its base as the engine does (`lean`).
        v.set(v.x * scale, v.y * scale + lift, v.z * scale);
        if (lean) v.applyAxisAngle(new THREE.Vector3(0, 0, 1), (lean * Math.PI) / 180);
        const y = v.y;
        if (y > 0.08) all.push([v.x, v.z]);
        if (y > 0.08 && y < 2) body.push([v.x, v.z]);
      }
    });
    out[key] = { depth: Math.round(size.z * scale * 100) / 100, all: hull(all), body: hull(body) };
  }
  return out;
}
