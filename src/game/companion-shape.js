// A companion's own shape (the Provincial companions, 2026-11-23; the owner's board "Provincial Companions"): some
// kinds are a Polyfork animal reshaped, as a breeder would, beyond what its own knobs reach. The dachshund is the dog
// with short legs and dropped ears; the swan and the stork are the duck with a long neck (and the stork long legs and a
// long bill); the puffin is the penguin with a deep bill. Done once, when the model is built (spawnAsset), so every
// scene that draws a companion draws the same animal, and the poses add to the reshaped rest.
//
// `shape` rides in the coat's params (as the lamb's proportions do) and is taken out before the model sees them:
//   bones  { <bone>: [x, y, z] }   each bone's scale at rest (a bone's children scale with it)
//   turn   { <bone>: [x, y, z] }   radians about the bone's own axes, added to its rest
//   bill   { colour, length, depth }  the bill's own vertices (the skin's in `colour`, in the top 40% of the model),
//                                      stretched forward (`length`) and deeper (`depth`) from where the bill starts
// After reshaping, the model's feet go back to the ground: a shortened leg would otherwise leave it standing in air.
// No three.js import: everything here is done with the model's own objects, so the engines' injected copy is used.
const SHAPE_KEY = "shape";

export function splitShape(params) {
  if (!params || typeof params !== "object" || !params[SHAPE_KEY]) return { params, shape: null };
  const { [SHAPE_KEY]: shape, ...rest } = params;
  return { params: rest, shape };
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
// A colour as the model takes it: "#RRGGBB", or a number (0xRRGGBB), as the bird models need theirs.
function linearOf(hex) {
  const n = typeof hex === "number" ? hex : parseInt(String(hex).replace("#", ""), 16);
  if (!Number.isFinite(n)) return null;
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

function stretchBill(model, bill) {
  const want = linearOf(bill.colour);
  if (!want) return;
  const length = Number(bill.length) || 1;
  const depth = Number(bill.depth) || 1;
  model.traverse((node) => {
    const geo = node.isMesh ? node.geometry : null;
    const pos = geo?.attributes?.position;
    const col = geo?.attributes?.color;
    if (!pos || !col) return;
    let top = -Infinity;
    for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
    const idx = [];
    for (let i = 0; i < pos.count; i++) {
      const off = Math.abs(col.getX(i) - want[0]) + Math.abs(col.getY(i) - want[1]) + Math.abs(col.getZ(i) - want[2]);
      if (off < 0.03 && pos.getY(i) >= top * 0.6) idx.push(i);
    }
    if (!idx.length) return;
    let zmin = Infinity;
    let ymid = 0;
    for (const i of idx) {
      zmin = Math.min(zmin, pos.getZ(i));
      ymid += pos.getY(i);
    }
    ymid /= idx.length;
    for (const i of idx) {
      const z = pos.getZ(i);
      if (z > zmin + 0.002) pos.setZ(i, zmin + (z - zmin) * length);
      // Deeper at the base, tapering to the tip, so a puffin's bill is a wedge and not a block.
      if (depth !== 1) pos.setY(i, ymid + (pos.getY(i) - ymid) * (1 + (depth - 1) * Math.max(0, 1 - (z - zmin) / 0.2)));
    }
    pos.needsUpdate = true;
    geo.boundingBox = null;
    geo.boundingSphere = null;
  });
}

// The lowest point of the skin as the bones now hold it, in the model's own space.
function lowestPoint(model) {
  model.updateMatrixWorld(true);
  let low = Infinity;
  model.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    const pos = node.geometry?.attributes?.position;
    if (!pos) return;
    const v = node.position.clone();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      node.applyBoneTransform(i, v);
      v.applyMatrix4(node.matrixWorld);
      if (v.y < low) low = v.y;
    }
  });
  return low;
}

export function applyShape(model, shape) {
  if (!model || !shape || typeof shape !== "object") return model;
  if (shape.bill) stretchBill(model, shape.bill);
  const before = lowestPoint(model);
  const bones = shape.bones || {};
  const turn = shape.turn || {};
  model.traverse((node) => {
    if (!node.isBone) return;
    const s = bones[node.name];
    if (Array.isArray(s) && s.length === 3) node.scale.set(s[0], s[1], s[2]);
    const r = turn[node.name];
    if (Array.isArray(r) && r.length === 3) {
      node.rotateX(r[0]);
      node.rotateY(r[1]);
      node.rotateZ(r[2]);
    }
  });
  const after = lowestPoint(model);
  // Back on the ground where it stood before (a model at rest has its feet at its own floor).
  // The skeleton's own roots move, not the skin: the skin follows its bones, and moving both would move it twice.
  if (Number.isFinite(before) && Number.isFinite(after) && Math.abs(after - before) > 1e-5) {
    model.traverse((node) => {
      if (node.isBone && !node.parent?.isBone) node.position.y += before - after;
    });
  }
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    if (node.isSkinnedMesh) {
      node.boundingBox = null;
      node.boundingSphere = null;
    }
  });
  model.userData.shaped = true;
  return model;
}
