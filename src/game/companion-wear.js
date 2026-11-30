// What a companion wears (Ministry Permits milestone 6, step 6.15), wherever it is drawn: the garden, at the citizen's
// heels, in the car and the boat, by the tee, in the ace parade and in your car on the Green (owner, 2026-11-30: the
// accessories show everywhere). Small things from primitives on its named joints, upgraded to the owner's own wear
// models when they arrive; never better or worse. three.js is INJECTED, as everywhere in the engines.
//
//   const wear = createWear({ THREE, kit: { mesh, standard }, isDisposed, adopt? })
//   wear.dress({ model, joints, neckFit, headFit, asset, size, worn, standIn? }) -> the pieces put on (to undress)
//   wear.undress(pieces, freeTree)
// `adopt(model)`: called with each worn model as it arrives (a car's clip applies it to the window).
import { hatLiftFor, jointAxes, placeWorn } from "./companion-rig";
import { loadAssetModule, spawnAsset } from "./polyfork";
import { ROSETTE_ASSET, ROSETTE_MIDDLE } from "@/lib/rosette";

// What a layer hands over to be worn, cleaned: at most one thing a slot, its accessory's id and two colours.
const HEX = /^#[0-9A-Fa-f]{6}$/;
export function cleanWorn(worn) {
  if (!Array.isArray(worn)) return [];
  const out = [];
  for (const item of worn) {
    if (!item || (item.slot !== "neck" && item.slot !== "head") || out.some((o) => o.slot === item.slot)) continue;
    if (!/^[a-z]{2,24}$/.test(String(item.accessory))) continue;
    const colours = Array.isArray(item.colours) ? item.colours.filter((c) => HEX.test(String(c))).slice(0, 2) : [];
    out.push({ slot: item.slot, accessory: item.accessory, ...(colours.length ? { colours } : {}) });
  }
  return out;
}

// Frees a piece's own things: its geometry, and the materials of a worn model (its own; the primitives' colours are the
// scene kit's, shared).
export function freeWorn(piece) {
  piece.traverse((node) => {
    node.geometry?.dispose();
    if (!node.userData?.ownMaterials) return;
    node.traverse((inner) => {
      for (const m of Array.isArray(inner.material) ? inner.material : inner.material ? [inner.material] : []) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  });
}

export function createWear({ THREE, kit, isDisposed = () => false, adopt = null }) {
  const { mesh, standard } = kit;
  // --- What it wears (Ministry Permits milestone 6, step 6.15): small things from primitives, on its named joints
  // (or the stand-in's head), never better or worse. `spec.worn`: [{ slot: "neck" | "head", accessory, colours }].
  // `neck`: the neck's half width and half depth where the collar goes, in the garden's metres, when the model's neck
  // was measured (neckFitFor in companion-rig.js); without it, a ring the size of a companion of its size.
  function wornPiece(item, size, neck = null) {
    const g = new THREE.Group();
    const [a = "#E04B5A", b = "#FFFFFF"] = item.colours || [];
    if (item.slot === "head") {
      if (item.accessory === "feathered") {
        // The feathered hat: a rounded crown, a narrow brim and a feather at the side.
        const brim = mesh(new THREE.CylinderGeometry(size * 0.13, size * 0.13, size * 0.015, 18), standard(a));
        const crown = mesh(new THREE.SphereGeometry(size * 0.085, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(a));
        crown.scale.y = 1.25;
        const band = mesh(new THREE.CylinderGeometry(size * 0.088, size * 0.088, size * 0.02, 14), standard(b));
        band.position.y = size * 0.015;
        const feather = mesh(new THREE.ConeGeometry(size * 0.012, size * 0.09, 6), standard(b));
        feather.position.set(size * 0.09, size * 0.05, 0);
        feather.rotation.z = -0.35;
        g.add(brim, crown, band, feather);
      } else {
        // The straw hat: a boater.
        const brim = mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.16, size * 0.015, 18), standard(a));
        const crown = mesh(new THREE.CylinderGeometry(size * 0.08, size * 0.09, size * 0.08, 14), standard(a));
        crown.position.y = size * 0.045;
        const band = mesh(new THREE.CylinderGeometry(size * 0.091, size * 0.091, size * 0.02, 14), standard(b));
        band.position.y = size * 0.02;
        g.add(brim, crown, band);
      }
      upgradeWorn(g, item, size);
      return g;
    }
    const tube = size * (item.accessory === "scarf" ? 0.035 : 0.022);
    const inner = neck ? Math.max(neck.rx, neck.rz) : size * 0.09;
    const ring = mesh(new THREE.TorusGeometry(inner + tube * 0.8, tube, 8, 20), standard(a));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const front = (geometry, colour, y = 0) => {
      const m = mesh(geometry, standard(colour));
      m.position.set(0, y, inner + tube * 0.8);
      m.userData.front = true;
      g.add(m);
    };
    if (item.accessory === "bell") front(new THREE.SphereGeometry(size * 0.03, 10, 8), "#E5B93A", -size * 0.03);
    else if (item.accessory === "bow") front(new THREE.BoxGeometry(size * 0.12, size * 0.05, size * 0.02), b);
    else if (item.accessory === "rosette") front(new THREE.CylinderGeometry(size * 0.045, size * 0.045, size * 0.012, 14).rotateX(Math.PI / 2), b);
    else if (item.accessory === "scarf") front(new THREE.BoxGeometry(size * 0.05, size * 0.12, size * 0.02), b, -size * 0.06);
    else front(new THREE.ConeGeometry(size * 0.06, size * 0.08, 3).rotateX(Math.PI), b, -size * 0.03);
    g.userData.inner = inner;
    upgradeWorn(g, item, size, neck);
    return g;
  }
  // The owner's own wear (models/props/companion-wear.mjs, 2026-11-20) in place of the primitives above, when it arrives:
  // the bandana, the bow, the bell collar, both hats and the Freedom scarf (in its province's colours, 2026-11-22); and
  // the rival's rosette, the show's own rosette (models/props/prize-rosette.mjs, pinned) made small. Sized to the neck it
  // goes round (or the primitives' own measures), in the same two colours; the primitives stay if the model cannot load.
  const WEAR_ASSET = "own-companion-wear";
  // Batch 2 (2026-11-23): the daisy chain, bow tie, luggage tag and satchel go round the neck like the bandana; the bobble
  // hat, sports cap, goggles and party hat are made to the hats' 0.08 m.
  const WEAR_KIND = { bandana: "bandana", bow: "bow", bell: "bell-collar", hat: "straw-boater", feathered: "little-hat", scarf: "scarf", rosette: "rosette", daisies: "daisy-chain", bowtie: "bow-tie", tag: "luggage-tag", satchel: "satchel", bobble: "bobble-hat", cap: "sports-cap", goggles: "goggles", partyhat: "party-hat" };
  const HATS = new Set(["straw-boater", "little-hat", "bobble-hat", "sports-cap", "goggles", "party-hat"]);
  const ROUND_NECK = new Set(["bandana", "bell-collar", "scarf", "daisy-chain", "bow-tie", "luggage-tag", "satchel"]);
  // Pinned at the front of the band (it keeps its band, like the bow): its disc 0.19 across (src/lib/rosette.js).
  const ROSETTE_DISC = 0.19;
  function upgradeWorn(g, item, size, neck = null) {
    const kind = WEAR_KIND[item.accessory];
    if (!kind) return;
    const [a, b] = item.colours || [];
    loadAssetModule(kind === "rosette" ? ROSETTE_ASSET : WEAR_ASSET).then((mod) => {
      if (!mod || !g.parent || g.userData.freed || isDisposed()) return;
      let top = g;
      while (top.parent) top = top.parent;
      if (!top.isScene) return; // its companion has left the scene
      // The collar's inside on the neck: measured, or as before for one not measured.
      const wanted = neck ? Math.max(neck.rx, neck.rz) * 1.03 : size * 0.11;
      const radius = Math.min(0.14, Math.max(0.03, wanted));
      const model =
        kind === "rosette"
          ? spawnAsset(mod, { form: "pinned", ...(b ? { ring: b, outer: b, tails: b } : {}), button: "#E5B93A" })
          : spawnAsset(mod, { kind, ...(ROUND_NECK.has(kind) ? { radius } : {}), ...(a ? { main: a } : {}), ...(b ? { detail: b } : {}) });
      if (!model) return;
      // The bow and the rosette are on the ring (it keeps its band, in the first colour); the rest replace the whole piece.
      for (const child of [...g.children]) {
        if ((kind === "bow" || kind === "rosette") && !child.userData.front) continue;
        child.geometry?.dispose();
        child.removeFromParent();
      }
      if (HATS.has(kind)) model.scale.setScalar((size * 0.32) / 0.08);
      else if (kind === "bow") {
        // Just proud of the band, so it shows on a furry chest.
        model.scale.setScalar(size / 0.6);
        model.position.set(0, 0, (g.userData.inner ?? size * 0.09) + size * 0.05);
      } else if (kind === "rosette") {
        const scale = (size * 0.13) / ROSETTE_DISC;
        model.scale.setScalar(scale);
        model.position.set(0, -ROSETTE_MIDDLE * scale, (g.userData.inner ?? size * 0.09) + size * 0.04);
      } else model.scale.setScalar(wanted / radius);
      model.userData.ownMaterials = true;
      model.name = "worn-model";
      g.add(model);
      if (adopt) adopt(model);
    });
  }

  // Puts `worn` ([{ slot: "neck" | "head", accessory, colours }]) on a companion's model at its Neck and Head joints, in
  // its scene's units (`size`, the companion's size as drawn there). `neckFit` and `headFit` are measured on the model
  // at rest (neckFitFor, headFitFor). With no model yet, `standIn` ({ body, size }) wears it where its head is.
  function dress({ model = null, joints = new Map(), neckFit = null, headFit = null, asset, size, worn, standIn = null }) {
    const pieces = [];
    for (const item of Array.isArray(worn) ? worn : []) {
      const joint = model && joints.get(item.slot === "head" ? "Head" : "Neck");
      // A model with nothing for the slot to hold on to (a crab's head, a frog's neck) wears nothing there, rather than
      // a piece floating where the stand-in's head was.
      if (model && !joint) continue;
      if (!joint && !standIn) continue;
      // Sized in the scene's units, whatever the model's own scale (placeWorn in companion-rig.js).
      const axes = joint ? jointAxes(THREE, joint.node) : null;
      const fit = item.slot === "neck" && joint ? neckFit : null;
      // A collar on a neck wider than it is deep (or deeper than wide) is an oval (a tipped collar always is), never too flat.
      const neck = fit ? { rx: fit.rx * axes.x, rz: fit.rz * axes.z } : null;
      const piece = wornPiece(item, size, neck);
      if (joint) {
        const holder = placeWorn(THREE, piece, { slot: item.slot, node: joint.node, neckFit: fit, headFit: item.slot === "head" ? headFit : null, size, lift: hatLiftFor(asset) });
        joint.node.add(holder);
        pieces.push(holder);
        continue;
      }
      // The stand-in: at its head (the head sphere sits at 0.62 of its size, forward 0.36).
      piece.position.set(0, standIn.size * (item.slot === "head" ? 0.76 : 0.5), standIn.size * (item.slot === "head" ? 0.36 : 0.28));
      standIn.body.add(piece);
      pieces.push(piece);
    }
    return pieces;
  }

  // Takes them off again, freeing what they own (`freeTree`, the caller's: it knows which materials are shared).
  function undress(pieces, freeTree = freeWorn) {
    for (const piece of pieces || []) {
      piece.parent?.remove(piece);
      piece.userData.freed = true;
      for (const child of piece.children) child.userData.freed = true;
      freeTree(piece);
    }
  }

  return { wornPiece, dress, undress };
}
