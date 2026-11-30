// Resting a Polyfork model on the ground at the size a layout asks for. Shared by the walkable scenes
// (Puttington, src/game/town.js, and the districts, src/game/district.js). three.js is injected, never imported
// (cdn.js says why).
//
// `tickers` is the scene's list of per-frame callbacks: a model that animates itself (Polyfork's `tick`) is
// added to it, and its holder is marked `moves` so the merger leaves it be.
export function createModelFitter(THREE, tickers) {
  const size = new THREE.Vector3();

  // Returns a holder to position, with the model's measured width, height and depth (after scaling) in its
  // userData.
  return function fitModel(model, spec = {}) {
    const box = new THREE.Box3().setFromObject(model);
    box.getSize(size);
    if (spec.hung) {
      // Bunting: stretched along its cord to meet the posts exactly, and hung by its cord ends (which are at the
      // top of the piece) at the height it is tied on. Never set down on the ground.
      const { span, at, sag = 1 } = spec.hung;
      model.scale.set(span / Math.max(size.x, 1e-4), sag, 1);
      model.position.y = at - (box.max.y - 0.02) * sag;
      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = false;
        }
      });
      const hung = new THREE.Group();
      hung.add(model);
      hung.userData.width = span;
      hung.userData.height = size.y * sag;
      hung.userData.depth = size.z;
      if (typeof model.userData.tick === "function") {
        const tick = model.userData.tick;
        const ticker = (t) => tick(t);
        tickers.push(ticker);
        hung.userData.moves = true;
        hung.userData.ticker = ticker;
      }
      return hung;
    }
    let scale = 1;
    // `fixedScale`: a fixed factor, for a model whose own size changes with its knobs (a plant growing) and must keep
    // it. It multiplies the model's own scale, which a `scale` knob sets on the model itself (set, it would be lost).
    // Its own name, so no layout's `scale` (a district folly's, say) is ever read as one.
    if (spec.fixedScale) scale = spec.fixedScale;
    else if (spec.height) scale = spec.height / Math.max(size.y, 1e-4);
    else if (spec.width) scale = spec.width / Math.max(size.x, size.z, 1e-4);
    else if (spec.maxWidth) scale = Math.min(1, spec.maxWidth / Math.max(size.x, 1e-4));
    else if (spec.person) scale = size.y > 1.2 && size.y < 2.3 ? 1 : 1.72 / Math.max(size.y, 1e-4);
    if (spec.fixedScale) model.scale.multiplyScalar(scale);
    else model.scale.setScalar(scale);
    // `sunk`: how far the model reaches below its own ground on purpose (a crop's carrots in the soil), so it is stood
    // on its own ground and not on its lowest point.
    const floor = spec.sunk ? Math.min(0, box.min.y + spec.sunk) : box.min.y;
    if (Math.abs(floor) > 0.02) model.position.y = -floor * scale;
    model.traverse((node) => {
      if (node.isMesh) {
        // Glass casts no shadow: the depth material Polyfork gives its glazing is one the shadow pass
        // rejects, with a WebGL error every frame (found on the key art's ticket booth).
        const glass = (Array.isArray(node.material) ? node.material : [node.material]).some((m) => m && m.transparent);
        node.castShadow = !spec.noShadow && !glass;
        node.receiveShadow = false;
        // A skinned mesh is culled by the box of its bind pose, which a walking figure steps out of.
        if (node.isSkinnedMesh) node.frustumCulled = false;
      }
    });
    const holder = new THREE.Group();
    holder.add(model);
    holder.userData.width = size.x * scale;
    holder.userData.height = size.y * scale;
    holder.userData.depth = size.z * scale;
    if (typeof model.userData.tick === "function") {
      const tick = model.userData.tick;
      const ticker = (t) => tick(t);
      tickers.push(ticker);
      holder.userData.moves = true;
      holder.userData.ticker = ticker;
    }
    return holder;
  };
}