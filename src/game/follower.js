// A companion at the citizen's heels (Ministry Permits milestone 3, step 3.5; docs/design/reconciliation.md O1), for the
// town's and the districts' engines. DRAWING ONLY: it has no collider and nobody walks round it; it walks a step
// behind the citizen along the way they came, sits when they have stopped, and is never in a bubble's way. With
// nobody asking (`set(null)`) nothing is added to the scene. three.js is injected, as everywhere.
//
// It walks as it does in the garden: Polyfork's animals have no clips, so its legs are posed from its joints by the
// same body plans and the same walk (companion-rig.js), a waddle for a bird and a trot for a dog, and its sit is the
// garden's sit. Before its model arrives, and for a model with no joints to pose, it hops along as a whole.
//
//   set({ asset, params, size, standIn: { body, light }, worn? } | null)   `worn`: what it wears (companion-wear.js)
//   update(dt, { x, z, facing, visible, beside })   each frame, with where the citizen is (`beside`: they are sat down)
//   dispose()
//
// Materials are left alone on the way out: the kit's `standard` colours are shared by the whole scene.
import { PLANS, PLAN_OF, createPoser, headFitFor, isRun, neckFitFor, posesFor, readJoints } from "./companion-rig";
import { cleanWorn, createWear } from "./companion-wear";
import { loadAssetModule, spawnAsset } from "./polyfork";

const ASSET = /^[a-z0-9-]{3,80}$/;
const BEHIND = 1.25; // metres behind the citizen
const BESIDE = 0.85; // metres to the citizen's right, when they sit
const TROT = 4.2; // metres a second at most
const WALKING = 0.4; // metres a second: slower than this it is standing
const SIT_AFTER = 0.7; // seconds it has stood before it sits
// Walk cycles a second at most. A small animal keeping up with a person would otherwise step faster than a screen
// can show (a duck at a jog: eight cycles a second), which reads as a flicker, not a scurry.
const STEPS = 3.4;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k;

export function createFollower({ THREE, scene, kit, reducedMotion = false, isDisposed = () => false }) {
  const { mesh, standard, disposeTree } = kit;
  let spec = null;
  let root = null;
  let body = null;
  let loading = 0;
  const at = { x: 0, z: 0, ry: 0, placed: false, bob: 0 };
  // The model's joints once it has arrived (empty for the stand-in), its body plan, and where its walk and its pose are.
  const poser = createPoser(THREE);
  let joints = new Map();
  let plan = "quad";
  const gait = { phase: 0, pace: 0, still: 0, weights: {}, body: { y: 0, pitch: 0 } };
  // What it wears, as in the garden (2026-11-30: accessories show everywhere).
  const wear = createWear({ THREE, kit: { mesh, standard }, isDisposed });
  let worn = [];

  const clean = (next) => {
    if (!next || typeof next !== "object" || !ASSET.test(String(next.asset)) || !(next.size > 0 && next.size <= 1.5)) return null;
    const colour = (value, fallback) => (/^#[0-9A-Fa-f]{6}$/.test(String(value)) ? value : fallback);
    return { asset: next.asset, params: next.params && typeof next.params === "object" ? next.params : {}, size: next.size, standIn: { body: colour(next.standIn?.body, "#C98B3E"), light: colour(next.standIn?.light, "#F6EEDC") }, worn: cleanWorn(next.worn) };
  };

  function clear() {
    loading += 1;
    wear.undress(worn);
    worn = [];
    if (root) {
      scene.remove(root);
      disposeTree(root);
    }
    root = null;
    body = null;
    joints = new Map();
    gait.phase = 0;
    gait.pace = 0;
    gait.still = 0;
    gait.weights = {};
    gait.body = { y: 0, pitch: 0 };
  }

  function build() {
    clear();
    if (!spec) return;
    root = new THREE.Group();
    body = new THREE.Group();
    root.add(body);
    // Until its model arrives: a body and a head in its colours, about its size.
    const s = spec.size;
    const torso = mesh(new THREE.SphereGeometry(s * 0.3, 12, 8), standard(spec.standIn.body));
    torso.position.y = s * 0.3;
    const head = mesh(new THREE.SphereGeometry(s * 0.2, 12, 8), standard(spec.standIn.light));
    head.position.set(0, s * 0.62, s * 0.22);
    body.add(torso, head);
    scene.add(root);
    at.placed = false;
    const mine = loading;
    loadAssetModule(spec.asset)
      .then((mod) => {
        if (mine !== loading || isDisposed() || !mod || !body) return;
        const made = spawnAsset(mod, spec.params);
        if (!made) return;
        const box = new THREE.Box3().setFromObject(made);
        const dims = box.getSize(new THREE.Vector3());
        const scale = spec.size / Math.max(dims.x, dims.z, 1e-4);
        made.scale.setScalar(scale);
        made.position.y = -box.min.y * scale;
        made.traverse((node) => {
          if (node.isMesh) node.castShadow = true;
        });
        for (const child of [...body.children]) {
          body.remove(child);
          disposeTree(child);
        }
        body.add(made);
        joints = readJoints(THREE, made, mod);
        plan = Object.hasOwn(PLAN_OF, spec.asset) ? PLAN_OF[spec.asset] : "quad";
        worn = wear.dress({ model: made, joints, neckFit: neckFitFor(THREE, made, spec.asset), headFit: headFitFor(THREE, made, spec.asset), asset: spec.asset, size: spec.size, worn: spec.worn });
      })
      .catch(() => {});
  }

  function set(next) {
    const c = clean(next);
    if (JSON.stringify(c) === JSON.stringify(spec)) return;
    spec = c;
    build();
  }

  function update(dt, { x, z, facing, visible = true, beside = false }) {
    if (!root) return;
    root.visible = visible;
    // Where it wants to be: a step behind, the way the citizen is facing; or, with the citizen sat down (a bench, the
    // bank to fish), at their side, where it sits too (2026-11-30: it used to vanish while they sat).
    const wantX = beside ? x - Math.cos(facing) * BESIDE : x - Math.sin(facing) * BEHIND;
    const wantZ = beside ? z + Math.sin(facing) * BESIDE : z - Math.cos(facing) * BEHIND;
    if (!at.placed) {
      at.x = wantX;
      at.z = wantZ;
      at.ry = facing;
      at.placed = true;
    }
    const dx = wantX - at.x;
    const dz = wantZ - at.z;
    const far = Math.hypot(dx, dz);
    let stepped = 0;
    // A long way off (the citizen came in by another door): it is simply there.
    if (far > 12) {
      at.x = wantX;
      at.z = wantZ;
    } else if (far > 0.05) {
      stepped = Math.min(far, Math.max(TROT * dt, far * Math.min(1, dt * 3)));
      at.x += (dx / far) * stepped;
      at.z += (dz / far) * stepped;
      at.ry = Math.atan2(dx, dz);
    }
    const moving = far > 0.25;
    const rigged = joints.size > 0;
    const stride = PLANS[plan] || PLANS.quad;
    // Whether it is walking is how fast it is going, not how far behind it is: keeping pace with the citizen it is
    // never far behind. Its steps to keep up are uneven from frame to frame, so the pace is smoothed.
    if (dt > 0) gait.pace = lerp(gait.pace, stepped / dt, 1 - Math.exp(-dt * 10));
    const walking = gait.pace > WALKING;
    const run = walking && isRun(plan, spec.size, gait.pace);

    // The walk moves on with the ground covered, so the feet keep to it; the pose is the garden's sit, eased, once
    // the citizen has stood a moment.
    if (walking) {
      gait.still = 0;
      gait.phase += Math.min((gait.pace * dt) / (spec.size * stride.stride * (run ? 1.5 : 1)), dt * STEPS) * TAU;
    } else gait.still += dt;
    // Only a model with joints sits: lowering one that cannot fold its legs would sink it into the ground.
    const pose = rigged && !walking && gait.still > SIT_AFTER ? posesFor(spec.asset, plan).sit || null : null;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
    const goal = pose?.joints || {};
    for (const name of new Set([...Object.keys(gait.weights), ...Object.keys(goal)])) {
      gait.weights[name] = lerp(gait.weights[name] || 0, goal[name] || 0, k);
      if (Math.abs(gait.weights[name]) < 0.05 && !goal[name]) delete gait.weights[name];
    }
    gait.body.y = lerp(gait.body.y, pose?.body?.y || 0, k);
    gait.body.pitch = lerp(gait.body.pitch, pose?.body?.pitch || 0, k);

    if (rigged) {
      poser.rest(joints);
      for (const [name, degrees] of Object.entries(gait.weights)) poser.turn(joints, name, degrees);
      if (walking) poser.gait(joints, plan, gait.phase, run ? 1.35 : 1);
      else if (!pose) {
        // Standing: a slow look about, the tail.
        const t = performance.now() / 1000;
        poser.turn(joints, "Head", Math.sin(t * 0.4) * 10);
        poser.turn(joints, "Tail", Math.sin(t * 2) * 6);
      }
    }

    // The body: a bob and a waddle's roll with the walk, and the sit's lowering and tip. With no joints to pose (the
    // stand-in, a model with no rig), the whole of it hops along instead, as it always has.
    at.bob = walking && !rigged && !reducedMotion ? at.bob + dt * 14 : 0;
    const bob = !walking || reducedMotion ? 0 : rigged ? Math.abs(Math.sin(gait.phase)) * spec.size * (run ? 0.05 : 0.02) : Math.abs(Math.sin(at.bob)) * 0.06;
    body.position.y = gait.body.y * spec.size + bob;
    body.rotation.x = gait.body.pitch * DEG;
    body.rotation.z = walking && rigged && stride.roll && !reducedMotion ? Math.sin(gait.phase) * stride.roll * DEG : 0;
    root.position.set(at.x, 0, at.z);
    root.rotation.y = moving ? at.ry : at.ry + shortest(facing - at.ry) * Math.min(1, dt * 2);
    if (!moving) at.ry = root.rotation.y;
  }

  function dispose() {
    clear();
    spec = null;
  }

  return { set, update, dispose };
}

function shortest(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
