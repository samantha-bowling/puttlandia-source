// What a citizen can wear over their body, drawn from primitives so it fits every Polyfork humanoid (they share one
// skeleton and roughly one height). Names only: which citizen wears what is the caller's to say (Ministry Permits'
// satchel, src/lib/citizen-wear.js). three.js is injected, never imported (cdn.js says why).

// Append only: a name is kept in what a layer says its citizen wears. Volume Two adds the marshal's sash.
export const WEAR = Object.freeze(["satchel", "sash"]);

// The Polyfork model each piece is worn as, once it arrives (the primitives stand in until then and stay if the CDN
// cannot be reached): Peregrine's satchel is Polyfork's leather satchel at map width, in saddle leather. `at` is where
// it hangs on a citizen 1.72 m tall (scaled to theirs), `ry` which way its front faces (out from the left hip).
export const WEAR_MODELS = Object.freeze({
  satchel: Object.freeze({ asset: "leather-belt-satchel-5bb107", params: Object.freeze({ colorway: "saddle", width: 0.28, depth: 0.09, flapDrop: 0.55 }), fit: Object.freeze({ maxWidth: 0.3 }), at: Object.freeze({ x: -0.29, y: 0.76, z: 0.02 }), ry: -Math.PI / 2 }),
});

// A group to add to a figure's root, for a citizen `H` metres tall facing +z; null for a name not in WEAR.
export function wearPiece(THREE, kit, name, H = 1.72) {
  if (name === "sash") return sashPiece(THREE, kit, H);
  if (name !== "satchel") return null;
  const { standard, mesh } = kit;
  const leather = standard("#8A5A3C");
  const g = new THREE.Group();
  g.name = "wear:satchel";
  // The bag at the left hip, a little proud of the body, the flap a shade darker.
  const bag = mesh(new THREE.BoxGeometry(0.1, H * 0.15, H * 0.19), leather);
  bag.position.set(-0.27, H * 0.5, 0.02);
  const flap = mesh(new THREE.BoxGeometry(0.104, H * 0.07, H * 0.192), standard("#6E4630"));
  flap.position.set(-0.27, H * 0.555, 0.02);
  const buckle = mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), standard("#E8B04A"));
  buckle.position.set(-0.27, H * 0.53, 0.02);
  // The strap: from the right shoulder, across the chest and the back, to the bag.
  const length = Math.hypot(0.5, H * 0.28);
  const tilt = Math.atan2(0.5, H * 0.28);
  for (const z of [0.15, -0.15]) {
    const strap = mesh(new THREE.BoxGeometry(0.045, length, 0.02), leather);
    strap.position.set(0, H * 0.66, z);
    strap.rotation.z = -tilt;
    g.add(strap);
  }
  // The bag itself is what the model replaces; the strap stays.
  const pouch = new THREE.Group();
  pouch.name = "wear:satchel:bag";
  pouch.add(bag, flap, buckle);
  g.add(pouch);
  return g;
}

// The marshal's regulation sash (Volume Two, docs/design/m8-volume-two.md 4.5 and 6.2): a broad laminated band from the
// left shoulder across the chest and the back to the right hip, the other way to the satchel's strap so both can be
// worn, gold with a navy edge and a pink rosette at the hip. Drawn from primitives, so it fits every humanoid; no model
// replaces it (WEAR_MODELS has none).
function sashPiece(THREE, kit, H) {
  const { standard, mesh } = kit;
  const gold = standard("#FFC533");
  const navy = standard("#2a3f8f");
  const g = new THREE.Group();
  g.name = "wear:sash";
  const length = Math.hypot(0.46, H * 0.3);
  const tilt = Math.atan2(0.46, H * 0.3);
  for (const z of [0.155, -0.155]) {
    const band = mesh(new THREE.BoxGeometry(0.09, length, 0.018), gold);
    band.position.set(0, H * 0.64, z);
    band.rotation.z = tilt;
    g.add(band);
    const edge = mesh(new THREE.BoxGeometry(0.018, length, 0.02), navy);
    edge.position.set(0.04 * Math.cos(tilt), H * 0.64 + 0.04 * Math.sin(tilt), z * 1.02);
    edge.rotation.z = tilt;
    g.add(edge);
  }
  // The rosette where it meets at the right hip.
  const rosette = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), standard("#e98aa6"));
  rosette.position.set(0.2, H * 0.5, 0.165);
  rosette.rotation.x = Math.PI / 2;
  g.add(rosette);
  return g;
}

// Swap a worn piece's primitive bag for its Polyfork model. `load` resolves to the asset's module (or null),
// `spawn(mod, params)` builds it, `fit(model, spec)` sizes it; `gone()` says the figure has left. Never throws: the
// primitives stay if anything fails.
export function upgradeWear(THREE, group, name, H, { load, spawn, fit, gone = () => false }) {
  const def = WEAR_MODELS[name];
  if (!def || !group) return Promise.resolve(false);
  return Promise.resolve(load(def.asset))
    .then((mod) => {
      if (!mod || gone() || !group.parent) return false;
      const model = spawn(mod, def.params);
      if (!model) return false;
      const holder = fit(model, def.fit);
      const scale = H / 1.72;
      holder.position.set(def.at.x * scale, def.at.y * scale, def.at.z * scale);
      holder.rotation.y = def.ry;
      holder.scale.multiplyScalar(scale);
      const bag = group.getObjectByName(`wear:${name}:bag`);
      if (bag) bag.visible = false;
      group.add(holder);
      return true;
    })
    .catch(() => false);
}
