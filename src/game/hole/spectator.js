// THE SPECTATOR (Ministry Permits milestone 6, step 6.17; docs/design/m6-companions-conversations-desk.md 1.10): a
// companion sitting on the grass beside the tee, facing the cup, watching the ball. It stands at a good putt and
// does its short cheer on a hole-in (an Ace on Appeal holes out too). Its head drops for a moment at a splash.
//
// DRAWING ONLY. It has no collider and the physics never hears of it: it stands outside every pad (and so every wall
// and planter, which are on the pads), off the scenery, and never in a putt's path. It is not drawn on the hole
// engine's light setting, nor in a scene that is only looked at. With nobody asking for it (`set(null)`), nothing is
// added to the scene at all.
//
// The spec comes from an optional layer, through the round object's `spectator(spec)`:
//   { asset, params, size, standIn: { body, light }, atTee, pose }
// `atTee` false keeps it off the hole (the celebration still takes the spec); `pose` is its Bond 5 flourish in the
// ace parade ("twirl" or "bow").
import { courseOf } from "../course";
import { loadAssetModule, spawnAsset } from "../polyfork";
import { PLAN_OF, createPoser, headFitFor, neckFitFor, posesFor, readJoints } from "../companion-rig";
import { cleanWorn, createWear } from "../companion-wear";

const ASSET = /^[a-z0-9-]{3,80}$/;
const MARGIN = 1.1; // course units clear of a pad's edge: past its plinth and wall
// How long its head drops for a splash, and how far (degrees, on top of its sit).
const DROOP = 1.8;
const DROOP_JOINTS = Object.freeze({ Neck: 40, Head: 32 }); // the owner chose the deeper drop from the render bench, 2026-11-30
export const SPECTATOR_SCALE = 1.35; // course units to a companion-size metre (the citizen is 2.35 units tall)

// A spec, cleaned: null unless it names an asset and a size.
export function cleanSpectator(spec) {
  if (!spec || typeof spec !== "object" || !ASSET.test(String(spec.asset)) || !(spec.size > 0 && spec.size <= 1.5)) return null;
  const colour = (value, fallback) => (/^#[0-9A-Fa-f]{6}$/.test(String(value)) ? value : fallback);
  return {
    asset: spec.asset,
    params: spec.params && typeof spec.params === "object" ? spec.params : {},
    size: spec.size,
    standIn: { body: colour(spec.standIn?.body, "#C98B3E"), light: colour(spec.standIn?.light, "#F6EEDC") },
    atTee: spec.atTee === true,
    pose: spec.pose === "twirl" || spec.pose === "bow" ? spec.pose : null,
    worn: cleanWorn(spec.worn),
  };
}

// Whether a point is clear of every pad by `margin` (the plain lane is one pad), and of a shaped hole's plots off the
// course: its garden beds and the set piece's plot (its landmark and plinth), with the spectator's own room. PURE.
export function offTheCourse(hole, x, z, margin = MARGIN) {
  const outside = (box, m) => x < box.minX - m || x > box.maxX + m || z < box.minZ - m || z > box.maxZ + m;
  if (!courseOf(hole).pads.every((pad) => outside(pad, margin))) return false;
  const plots = [...(Array.isArray(hole.offCourse) ? hole.offCourse : []), ...(hole.setPiece ? [hole.setPiece] : [])];
  return plots.every((p) => !(p.w > 0 && p.d > 0) || outside({ minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 }, 0.7));
}

// Where it sits: beside the tee, off the course and the scenery, facing the cup; the first free of a short list of
// tries, or null (then it is not drawn). PURE, given `isFree`.
export function spectatorSpot(hole, isFree = () => true) {
  const tee = hole.tee || { x: 0, z: hole.length / 2 - 2 };
  const course = courseOf(hole);
  const padAtTee = course.pads.find((pad) => tee.x >= pad.minX && tee.x <= pad.maxX && tee.z >= pad.minZ && tee.z <= pad.maxZ) || course.pads[0];
  const tries = [];
  for (const out of [MARGIN + 0.4, MARGIN + 1.1, MARGIN + 1.9]) {
    tries.push({ x: padAtTee.maxX + out, z: tee.z }, { x: padAtTee.minX - out, z: tee.z }, { x: padAtTee.maxX + out, z: tee.z - 1.5 }, { x: padAtTee.minX - out, z: tee.z - 1.5 });
  }
  tries.push({ x: tee.x, z: padAtTee.maxZ + MARGIN + 0.5 });
  for (const spot of tries) {
    if (!offTheCourse(hole, spot.x, spot.z) || !isFree(spot.x, spot.z, 0.7)) continue;
    return { x: spot.x, z: spot.z, ry: Math.atan2(hole.cup.x - spot.x, hole.cup.z - spot.z) };
  }
  return null;
}

export function createSpectator({ THREE, scene, hole, world, lowEnd, interactive, reducedMotion, fitModel, disposeTree, standard, mesh, groundAt, isFree }) {
  let spec = null;
  let holder = null;
  let body = null;
  let model = null;
  let spot = null;
  let disposed = false;
  let loading = 0; // which load is current
  let hop = 0; // seconds left of a cheer's hops
  let stood = 0; // seconds left standing at a good putt
  let wasMoving = false;
  let wasSunk = false;
  let t = 0;
  // A little sympathy (owner, 2026-11-30): its head drops for a moment when the ball goes in the water. Read from the
  // world, never written to it (AGENTS.md rule 4: it changes nothing in play). Not for going over par: the world's
  // count is every swing, and only the card knows what a mulligan or a waiver took off (review 2026-11-30, 2).
  let droop = 0; // seconds left of a droop
  let droopBy = 0; // how far into it (0 to 1)
  let seenPenalties = 0;
  // Its joints once its model is in, and how far into its sit it is (0 standing, 1 sat): it sits on the grass, and
  // stands up for a good putt or a hole-in (2026-11-30: before, it only stood with a slight tip).
  const poser = createPoser(THREE);
  let joints = new Map();
  let sitPose = null;
  let sat = 0;

  function clear() {
    loading += 1;
    if (holder) {
      scene.remove(holder);
      // The stand-in's materials are the scene kit's shared ones; only a Polyfork model's own are freed.
      if (model) disposeTree(model, { withMaterials: true });
      disposeTree(holder, { withMaterials: false });
    }
    model = null;
    holder = null;
    body = null;
    joints = new Map();
    sitPose = null;
    sat = 0;
  }

  function standIn(s) {
    const g = new THREE.Group();
    const size = s.size * SPECTATOR_SCALE;
    const torso = mesh(new THREE.SphereGeometry(0.5, 14, 10), standard(s.standIn.body));
    torso.scale.set(size * 0.36, size * 0.34, size * 0.66);
    torso.position.y = size * 0.36;
    const head = mesh(new THREE.SphereGeometry(0.5, 12, 8), standard(s.standIn.light));
    head.scale.setScalar(size * 0.3);
    head.position.set(0, size * 0.62, size * 0.32);
    g.add(torso, head);
    return g;
  }

  function draw() {
    clear();
    if (!spec?.atTee || lowEnd || !interactive || disposed) return;
    spot = spectatorSpot(hole, isFree);
    if (!spot) return;
    holder = new THREE.Group();
    holder.position.set(spot.x, groundAt(spot.x, spot.z), spot.z);
    holder.rotation.y = spot.ry;
    body = new THREE.Group();
    holder.add(body);
    const stand = standIn(spec);
    body.add(stand);
    scene.add(holder);
    const mine = loading;
    loadAssetModule(spec.asset)
      .then((mod) => {
        if (mine !== loading || disposed || !mod || !body) return;
        const made = spawnAsset(mod, spec.params);
        if (!made) return;
        body.remove(stand);
        disposeTree(stand, { withMaterials: false });
        model = made;
        body.add(fitModel(made, { width: spec.size * SPECTATOR_SCALE }));
        joints = readJoints(THREE, made, mod);
        // What it wears, as in the garden (2026-11-30); its own models' materials go with it.
        // (Its own materials, not the kit's shared ones: the model is freed with its materials.)
        const ownStandard = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true });
        createWear({ THREE, kit: { mesh, standard: ownStandard }, isDisposed: () => disposed }).dress({ model: made, joints, neckFit: neckFitFor(THREE, made, spec.asset), headFit: headFitFor(THREE, made, spec.asset), asset: spec.asset, size: spec.size * SPECTATOR_SCALE, worn: spec.worn });
        sitPose = joints.size ? posesFor(spec.asset, Object.hasOwn(PLAN_OF, spec.asset) ? PLAN_OF[spec.asset] : "quad").sit || null : null;
        sat = 1;
      })
      .catch(() => {});
  }

  // A layer's spec (or null). The same spec again changes nothing.
  function set(next) {
    const clean = cleanSpectator(next);
    if (JSON.stringify(clean) === JSON.stringify(spec)) return Boolean(holder);
    spec = clean;
    // Warm its model for the ace parade too, sitting by the tee or not.
    if (spec) loadAssetModule(spec.asset).catch(() => {});
    draw();
    return Boolean(holder);
  }

  // Each frame: it watches the ball; stands when a putt stops near the cup; hops on a hole-in.
  // `aceOn`: the ace parade has its own copy by the cup, so the one by the tee steps out of the shot.
  function update(dt, { aceOn = false } = {}) {
    // A splash: once for each new penalty stroke, counted even before it is drawn, so a model arriving late does not
    // droop for something already past (review 2026-11-30, 6). A restart puts the count back to 0.
    if (world.penalties > seenPenalties && !world.sunk && body) droop = DROOP;
    seenPenalties = world.penalties;
    if (!holder || !body) return;
    holder.visible = !aceOn;
    t += dt;
    if (world.sunk && !wasSunk) hop = reducedMotion ? 0 : 1.6;
    wasSunk = world.sunk;
    if (wasMoving && !world.moving && !world.sunk && Math.hypot(world.ball.x - hole.cup.x, world.ball.z - hole.cup.z) < 1.4) stood = 2;
    wasMoving = world.moving;
    if (stood > 0 || hop > 0) droop = 0;
    droop = Math.max(0, droop - dt);
    const droopWant = droop > 0 ? 1 : 0;
    droopBy = reducedMotion ? droopWant : droopBy + (droopWant - droopBy) * Math.min(1, dt * 5);
    stood = Math.max(0, stood - dt);
    hop = Math.max(0, hop - dt);
    // Turn its head to the ball while it rolls (the whole body, gently: it is a small figure).
    const toBall = Math.atan2(world.ball.x - spot.x, world.ball.z - spot.z);
    const toCup = spot.ry;
    const want = world.moving ? toBall : toCup;
    let d = want - holder.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    holder.rotation.y += d * Math.min(1, dt * 3);
    const size = (spec?.size || 0.8) * SPECTATOR_SCALE;
    if (sitPose) {
      // Sat on the grass, up on its feet for a good putt or a hole-in.
      const want = stood > 0 || hop > 0 ? 0 : 1;
      sat = reducedMotion ? want : sat + (want - sat) * Math.min(1, dt * 6);
      poser.rest(joints);
      for (const [name, degrees] of Object.entries(sitPose.joints || {})) poser.turn(joints, name, degrees * sat);
      // Its head drops (turns add up: this goes on top of the sit; a joint its body plan lacks is skipped).
      if (droopBy > 0.001) for (const [name, degrees] of Object.entries(DROOP_JOINTS)) poser.turn(joints, name, degrees * droopBy);
      const lift = hop > 0 ? Math.abs(Math.sin(t * 9)) * size * 0.35 : 0;
      body.position.y = (sitPose.body?.y || 0) * size * sat + lift;
      body.position.z = (sitPose.body?.z || 0) * size * sat;
      body.rotation.x = (sitPose.body?.pitch || 0) * sat * (Math.PI / 180);
      return;
    }
    body.position.y = hop > 0 ? Math.abs(Math.sin(t * 9)) * size * 0.35 : stood > 0 ? size * 0.08 : 0;
    body.rotation.x = stood > 0 || hop > 0 ? 0 : 0.08 + 0.14 * droopBy;
  }

  return {
    set,
    update,
    // The spec the ace parade takes, whether or not it sits by the tee.
    spec: () => spec,
    dispose() {
      disposed = true;
      clear();
    },
  };
}
