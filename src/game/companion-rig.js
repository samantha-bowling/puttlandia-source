// The companions' rigs (Ministry Permits; docs/companions.md): how each body plan walks, the poses, which plan each
// Polyfork animal has, and the two things done with a model's joints: reading them from its module's rig, and
// turning them. three.js is INJECTED, as everywhere in the engines (cdn.js says why).
//
// Polyfork's animals come rigged but with no clips, and its gait helper (walk.mjs) loses its fit once a model is scaled
// to companion size, so everything is posed from the named joints, as the Companion Contract's rule 3 allows. A pose
// is degrees about each joint's own axis (the rig's), added to its rest.
//
// One place for both who move companions: the garden (home-companions.js), where they potter, sit, sleep and do their
// tricks, and the follower (follower.js), where one walks at the citizen's heels in town and the districts. A walk is
// the same walk in both.

const DEG = Math.PI / 180;

// How each body plan moves. `legs`: [joint, lower joint, phase (radians)]; `swing` and `bend` in degrees; `stride` in
// companion sizes per cycle. Birds waddle (a roll) and flap.
export const PLANS = {
  quad: {
    legs: [
      ["LeftFrontUpLeg", "LeftFrontElbow|LeftFrontLeg", 0],
      ["RightHindUpLeg", "RightHindLeg", 0],
      ["RightFrontUpLeg", "RightFrontElbow|RightFrontLeg", Math.PI],
      ["LeftHindUpLeg", "LeftHindLeg", Math.PI],
    ],
    swing: 26,
    bend: 34,
    stride: 0.62,
    roll: 0,
  },
  bird: {
    legs: [
      ["LeftUpLeg", "LeftLeg", 0],
      ["RightUpLeg", "RightLeg", Math.PI],
    ],
    swing: 30,
    bend: 30,
    stride: 0.38,
    roll: 7,
  },
  // Two legs named as hind legs (the penguin, the crow, the little dinosaurs; milestone 6, step 6.10): a waddle.
  biped: {
    legs: [
      ["LeftHindUpLeg", "LeftHindLeg", 0],
      ["RightHindUpLeg", "RightHindLeg", Math.PI],
    ],
    swing: 28,
    bend: 30,
    stride: 0.36,
    roll: 8,
  },
  // No legs and no ground (the koi; milestone 6, step 6.10): it swims in the pond, its tail sweeping.
  swim: {
    legs: [],
    swing: 0,
    bend: 0,
    stride: 0.55,
    roll: 0,
  },
  // No legs at all (the snail): it glides.
  slide: {
    legs: [],
    swing: 0,
    bend: 0,
    stride: 0.5,
    roll: 0,
  },
  // Eight legs, four a side, stepping in alternation (the crabs).
  crab: {
    legs: [
      ["LeftLeg1Hip", "LeftLeg1Knee", 0],
      ["RightLeg1Hip", "RightLeg1Knee", Math.PI],
      ["LeftLeg2Hip", "LeftLeg2Knee", Math.PI],
      ["RightLeg2Hip", "RightLeg2Knee", 0],
      ["LeftLeg3Hip", "LeftLeg3Knee", 0],
      ["RightLeg3Hip", "RightLeg3Knee", Math.PI],
      ["LeftLeg4Hip", "LeftLeg4Knee", Math.PI],
      ["RightLeg4Hip", "RightLeg4Knee", 0],
    ],
    swing: 16,
    bend: 18,
    stride: 0.3,
    roll: 0,
  },
  // Four flippers, rowing (the sea turtle on land).
  flipper: {
    legs: [
      ["LeftFore", "LeftForeTip", 0],
      ["RightFore", "RightForeTip", 0],
      ["LeftHind", "LeftHindTip", Math.PI],
      ["RightHind", "RightHindTip", Math.PI],
    ],
    swing: 22,
    bend: 16,
    stride: 0.4,
    roll: 3,
  },
};

// Poses, as degrees about each joint's own axis, and the body: lowered (`y`, in companion sizes) and tipped (`pitch`,
// degrees, nose up is negative). Tuned by eye against the real models (2026-11-11).
const POSES = {
  quad: {
    happy: { joints: { Head: 0, Neck: -14, Tail: 22, TailTip: 12, LeftEar: -12, RightEar: -12 }, body: {} },
    sniff: { joints: { Neck: 16, Head: 8, LeftEar: 6, RightEar: 6 }, body: { pitch: 6 } },
    sit: { joints: { LeftHindUpLeg: -70, RightHindUpLeg: -70, LeftHindLeg: 95, RightHindLeg: 95, LeftHindHock: -40, RightHindHock: -40, LeftFrontUpLeg: 26, RightFrontUpLeg: 26, Neck: -10 }, body: { y: -0.13, pitch: -26, z: -0.06 } },
    sitPretty: { joints: { LeftHindUpLeg: -75, RightHindUpLeg: -75, LeftHindLeg: 100, RightHindLeg: 100, LeftHindHock: -40, RightHindHock: -40, LeftFrontUpLeg: -40, RightFrontUpLeg: -40, LeftFrontElbow: 70, RightFrontElbow: 70, LeftFrontLeg: 40, RightFrontLeg: 40, Neck: -10, Tail: 18 }, body: { y: -0.1, pitch: -40, z: -0.1 } },
    lie: { joints: { LeftHindUpLeg: -60, RightHindUpLeg: -60, LeftHindLeg: 100, RightHindLeg: 100, LeftFrontUpLeg: -70, RightFrontUpLeg: -70, LeftFrontElbow: 40, RightFrontElbow: 40, LeftFrontLeg: 40, RightFrontLeg: 40, Neck: 12, Head: 0 }, body: { y: -0.2, pitch: 0 } },
    sleep: { joints: { LeftHindUpLeg: -60, RightHindUpLeg: -60, LeftHindLeg: 100, RightHindLeg: 100, LeftFrontUpLeg: -70, RightFrontUpLeg: -70, LeftFrontElbow: 40, RightFrontElbow: 40, LeftFrontLeg: 40, RightFrontLeg: 40, Neck: 24, Head: 18, LeftEar: 10, RightEar: 10, Tail: 20 }, body: { y: -0.21, pitch: 2 } },
    bow: { joints: { LeftFrontUpLeg: -60, RightFrontUpLeg: -60, LeftFrontElbow: 50, RightFrontElbow: 50, Neck: 6, Tail: 24 }, body: { y: -0.06, pitch: 22 } },
  },
  bird: {
    happy: { joints: { Neck: -16, Head: -6, Tail: 14, LeftWing: -30, RightWing: -30 }, body: {} },
    sniff: { joints: { Neck: 30, Head: 16 }, body: { pitch: 8 } },
    sit: { joints: { LeftUpLeg: -50, RightUpLeg: -50, LeftLeg: 80, RightLeg: 80, Neck: -6 }, body: { y: -0.16, pitch: 0 } },
    sitPretty: { joints: { Neck: -22, Head: -10, LeftWing: -60, RightWing: -60, LeftWingTip: -30, RightWingTip: -30, Tail: 16 }, body: { pitch: -18 } },
    lie: { joints: { LeftUpLeg: -50, RightUpLeg: -50, LeftLeg: 80, RightLeg: 80 }, body: { y: -0.17 } },
    sleep: { joints: { LeftUpLeg: -50, RightUpLeg: -50, LeftLeg: 80, RightLeg: 80, Neck: 40, Head: 30 }, body: { y: -0.18, pitch: 4 } },
    bow: { joints: { Neck: 36, Head: 20, Tail: -10, LeftWing: -20, RightWing: -20 }, body: { pitch: 26 } },
  },
};

// A biped's poses are the bird's, on its hind-leg names; a slider only settles lower.
const HIND = (joints) => Object.fromEntries(Object.entries(joints).map(([name, deg]) => [name.replace(/^(Left|Right)(UpLeg|Leg)$/, "$1Hind$2"), deg]));
POSES.biped = Object.fromEntries(Object.entries(POSES.bird).map(([name, pose]) => [name, { ...pose, joints: HIND(pose.joints) }]));
POSES.slide = { sleep: { joints: { Neck: 20, Head: 20 }, body: { y: -0.04 } }, lie: { joints: {}, body: { y: -0.03 } } };
POSES.crab = { sleep: { joints: {}, body: { y: -0.05 } }, lie: { joints: {}, body: { y: -0.04 } } };
// A swimmer only drifts: still, a little lower in the water asleep.
POSES.swim = { sleep: { joints: {}, body: { y: -0.03 } }, lie: { joints: {}, body: {} }, sit: { joints: {}, body: {} }, happy: { joints: { Tail: 18 }, body: {} }, sniff: { joints: { Head: 6 }, body: { pitch: 6 } } };
POSES.flipper = { sleep: { joints: { Neck: 25, Head: 20 }, body: { y: -0.03 } }, lie: { joints: {}, body: { y: -0.02 } } };

// A kind's own poses where the plan's do not fit it (the cat has no elbow or hock; a rabbit sits up on its haunches).
const CAT_HAUNCH = { LeftHindUpLeg: 40, RightHindUpLeg: 40, LeftHindLeg: -60, RightHindLeg: -60 };
const CAT_DOWN = { LeftHindUpLeg: 40, RightHindUpLeg: 40, LeftHindLeg: -70, RightHindLeg: -70, LeftFrontUpLeg: -70, RightFrontUpLeg: -70, LeftFrontLeg: 60, RightFrontLeg: 60 };
const OWN_POSES = {
  // A cat's hips fold the other way from a dog's, and it has no elbow or hock (tuned 2026-11-11).
  "cat-base": {
    sit: { joints: { ...CAT_HAUNCH, LeftFrontUpLeg: 30, RightFrontUpLeg: 30, Neck: -8 }, body: { y: -0.1, pitch: -30 } },
    sitPretty: { joints: { LeftHindUpLeg: 45, RightHindUpLeg: 45, LeftHindLeg: -65, RightHindLeg: -65, LeftFrontUpLeg: -50, RightFrontUpLeg: -50, LeftFrontLeg: 60, RightFrontLeg: 60, Neck: -14 }, body: { y: -0.06, pitch: -50 } },
    bow: { joints: { LeftFrontUpLeg: -55, RightFrontUpLeg: -55, LeftFrontLeg: 50, RightFrontLeg: 50, Neck: 4 }, body: { y: -0.06, pitch: 20 } },
    lie: { joints: CAT_DOWN, body: { y: -0.18 } },
    sleep: { joints: { ...CAT_DOWN, Neck: 24, Head: 10 }, body: { y: -0.19, pitch: 2 } },
  },
  // A rabbit sitting pretty sits up tall and alert (the dog's begging tips it over).
  "rabbit-base": {
    sitPretty: { joints: { LeftHindUpLeg: -70, RightHindUpLeg: -70, LeftHindLeg: 95, RightHindLeg: 95, LeftHindHock: -40, RightHindHock: -40, LeftFrontUpLeg: 26, RightFrontUpLeg: 26, Neck: -16, Head: 0 }, body: { y: -0.12, pitch: -34, z: -0.06 } },
  },
  // The owner's tortoise (the companions brief, 2026-11-23): it never sits; happy, its head stretches up and out; asleep,
  // its head tucks under the front of the shell and its legs fold under.
  "own-tortoise": {
    happy: { joints: { Neck: -20, NeckMid: -10, Head: 10 }, body: {} },
    sniff: { joints: { Neck: 20, NeckMid: 10, Head: 6 }, body: {} },
    sit: { joints: {}, body: {} },
    sitPretty: { joints: { Neck: -24, NeckMid: -12, Head: 12 }, body: {} },
    bow: { joints: { Neck: 24, NeckMid: 16 }, body: {} },
    lie: { joints: { LeftFrontUpLeg: 30, RightFrontUpLeg: 30, LeftHindUpLeg: 30, RightHindUpLeg: 30 }, body: { y: -0.05 } },
    sleep: { joints: { Neck: 40, NeckMid: 40, Head: 0, LeftFrontUpLeg: 30, RightFrontUpLeg: 30, LeftHindUpLeg: 30, RightHindUpLeg: 30 }, body: { y: -0.05 } },
  },
  // The owner's hedgehog: asleep, it curls into a ball, its back rounded up and its face tucked under.
  "own-hedgehog": {
    happy: { joints: { Neck: -15, Head: 10 }, body: {} },
    sit: { joints: { Neck: -10 }, body: {} },
    sitPretty: { joints: { Neck: -20, Head: 10 }, body: { pitch: -10 } },
    bow: { joints: { Neck: 20, Head: 10 }, body: { pitch: 8 } },
    lie: { joints: { LeftFrontUpLeg: -40, RightFrontUpLeg: -40, LeftHindUpLeg: -40, RightHindUpLeg: -40 }, body: { y: -0.04 } },
    sleep: { joints: { Spine: 25, Neck: 40, Head: 30, LeftFrontUpLeg: -40, RightFrontUpLeg: -40, LeftHindUpLeg: -40, RightHindUpLeg: -40 }, body: { y: -0.04 } },
  },
};
// Long-legged grazers sit as they really do, lying with their forelegs tucked back and their hind legs folded under,
// head up; how low depends on the legs (tuned by eye, 2026-11-30: on the dog's sit the hart and the stag reared with
// their forefeet in the air, the goat floated and the cow sank to its eyes).
const TUCKED = { LeftFrontUpLeg: -30, RightFrontUpLeg: -30, LeftFrontElbow: 110, RightFrontElbow: 110, LeftHindUpLeg: -60, RightHindUpLeg: -60, LeftHindLeg: 110, RightHindLeg: 110, LeftHindHock: -60, RightHindHock: -60, Neck: -12 };
for (const [asset, y] of [["deer-base", -0.42], ["spectral-stag-d19dc1", -0.4], ["goat-base", -0.35], ["cow-base", -0.08]]) {
  OWN_POSES[asset] = { ...(OWN_POSES[asset] || {}), sit: { joints: TUCKED, body: { y } } };
}
export const posesFor = (asset, plan) => ({ ...POSES[plan], ...(OWN_POSES[asset] || {}) });
// For tuning by eye in development: window.__companionPoses[asset][pose] = { joints, body }.
if (typeof window !== "undefined" && import.meta.env?.DEV) window.__companionPoses = OWN_POSES;

export const PLAN_OF = {
  "dog-base": "quad",
  "cat-base": "quad",
  "rabbit-base": "quad",
  "duck-base": "bird",
  "chicken-base": "bird",
  // Milestone 6's new kinds: the same rigs as the collie and the hen.
  "xoloitzcuintli-1cd7c8": "quad",
  "village-chicken-9ba715": "bird",
  "goat-base": "quad",
  "cow-base": "quad",
  "sheep-base": "quad",
  // The gull's and the owl's rigs name their legs as hind legs (2026-11-30: on "bird" they glided, their legs still).
  "herring-gull-base": "biped",
  "pigeon-base": "bird",
  "deer-base": "quad",
  "owl-base": "biped",
  "crystal-dragonling-base": "quad",
  "pig-base": "quad",
  "penguin-base": "biped",
  "crow-base": "biped",
  "frog-base": "quad",
  "snail-base": "slide",
  "ox-base": "quad",
  "alpine-ibex-base": "quad",
  "parrot-base": "bird",
  "beelzebufo-giant-frog-29beae": "quad",
  "turbo-snail-6b500c": "slide",
  "mountain-hare-base": "quad",
  "rat-base": "quad",
  "fox-base": "quad",
  "compsognathus-base": "biped",
  "pteranodon-base": "biped",
  "hermit-crab-base": "crab",
  "shore-crab-base": "crab",
  "reef-crab-base": "crab",
  "sea-turtle-base": "flipper",
  "red-fire-dragonling-base": "quad",
  "purple-flame-dragonling-base": "quad",
  "green-gas-dragonling-base": "quad",
  "elephant-base": "quad",
  "giraffe-base": "quad",
  "koi-base": "swim",
  "spectral-stag-d19dc1": "quad",
  // The owner's own companions (2026-11-23), on the four-legged names.
  "own-red-panda": "quad",
  "own-hedgehog": "quad",
  "own-bulldog": "quad",
  "own-tortoise": "quad",
  // The dealt provinces' Provincial kinds (2026-11-23): four-legged, the dinosaurs too.
  "raccoon-base": "quad",
  "camel-base": "quad",
  "reindeer-base": "quad",
  "ankylosaurus-base": "quad",
  "parasaurolophus-base": "quad",
  "stegosaurus-base": "quad",
};

// How fast a body plan walks, in metres a second, at a companion's size. Faster than half as much again is a run.
export const walkPaceOf = (planName, size) => size * (planName === "bird" || planName === "biped" ? 1.1 : planName === "slide" || planName === "flipper" ? 0.45 : planName === "crab" ? 0.9 : planName === "swim" ? 0.7 : 1.4);
export const isRun = (planName, size, pace) => pace > walkPaceOf(planName, size) * 1.5;

// A model's joints, from its module's rig: name -> { node, rest, axis, flip }. A right-hand joint whose range runs
// the other way from its left-hand twin (a rabbit's ears, a bird's wings) is mirrored, so one pose bends both sides
// alike.
export function readJoints(THREE, model, mod) {
  const joints = new Map();
  for (const [name, rig] of Object.entries(mod?.rig || {})) {
    const node = model.getObjectByName(name);
    if (!node) continue;
    const axis = rig?.axis === "y" ? new THREE.Vector3(0, 1, 0) : rig?.axis === "z" ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    joints.set(name, { node, rest: node.quaternion.clone(), axis, flip: 1 });
  }
  // A rig that lists only its left side (Polyfork's frogs: the model has both, mirrored) gets its right side from the
  // left's entry, so both sides step (2026-11-30: the frogs limped on their left legs). Mirrored, a turn about x stays
  // the same way round and one about y or z goes the other.
  for (const [name, joint] of [...joints]) {
    if (!name.startsWith("Left")) continue;
    const twin = `Right${name.slice(4)}`;
    if (joints.has(twin) || mod?.rig?.[twin]) continue;
    const node = model.getObjectByName(twin);
    if (node) joints.set(twin, { node, rest: node.quaternion.clone(), axis: joint.axis.clone(), flip: joint.axis.x ? 1 : -1 });
  }
  const end = (name) => (mod?.rig?.[name]?.range || [0, 1])[1];
  for (const [name, joint] of joints) {
    if (!name.startsWith("Right") || !mod?.rig?.[name]) continue;
    const twin = `Left${name.slice(5)}`;
    if (mod?.rig?.[twin] && Math.sign(end(twin)) === -Math.sign(end(name))) joint.flip = -1;
  }
  return joints;
}

// Where a collar goes on a model (the pet accessories pass, 2026-11-21): around its neck, partway (`at`) from the Neck
// joint to the Head, its front to the animal's front. Worked out once, from the skin's rest pose (its bind), in the
// Neck joint's own frame, so it holds whatever pose the joints are in.
//
// Two slices of the skin. The first, square across the neck through the neck's own skin (what moves with the Neck
// and Head joints), finds the neck itself: the collar is centred on it, not on the joint, which often sits at the back
// of it. A collar sits flatter than square across a sloping neck (square across, its front would sink into the chest
// and a bandana's bib with it), so it is tipped halfway back to level (`level`), never more than `tilt` degrees from
// level; or stood at `pitch` degrees from level, for a kind whose head joins its body with no neck between (the pig).
// Tipped, the ring is longer front to back by as much as the tip. Or (`wrap`, for a kind whose chest or shoulders bulge
// past its neck: a cat's ruff moves with its chest) a second slice, in the collar's own plane, takes all the skin near
// there, the chest's and the nape's too, so the collar clears what it goes round; not the ears, horns, wings, legs or
// tail. `OWN_NECKS` below has the kinds whose neck is
// hardly a neck (neckFitFor). Null for a model with no Neck and Head joints or no skin (the frogs, the crabs, the koi).
//   { position, quaternion } in the Neck joint's frame (its +y up through the collar, +z the animal's front); `rx`
//   and `rz`, the collar's inside half width and half depth, in the joint's units.
export function neckFit(THREE, model, { at = 0.45, level = 0.5, tilt = 40, pitch = null, wrap = false, without = [] } = {}) {
  const neck = model.getObjectByName("Neck");
  const head = model.getObjectByName("Head");
  if (!neck || !head) return null;
  let skinned = null;
  model.traverse((o) => {
    if (!skinned && o.isSkinnedMesh) skinned = o;
  });
  if (!skinned?.skeleton) return null;
  const { bones, boneInverses } = skinned.skeleton;
  const ni = bones.indexOf(neck);
  const hi = bones.indexOf(head);
  if (ni < 0 || hi < 0) return null;
  const geo = skinned.geometry;
  const pos = geo.attributes.position;
  const skinIndex = geo.attributes.skinIndex;
  const skinWeight = geo.attributes.skinWeight;
  if (!pos || !skinIndex || !skinWeight) return null;
  // The skin, the head joint, level and the animal's front, in the neck joint's frame at rest.
  const toNeck = new THREE.Matrix4().multiplyMatrices(boneInverses[ni], skinned.bindMatrix);
  const headAt = new THREE.Vector3().applyMatrix4(boneInverses[hi].clone().invert()).applyMatrix4(boneInverses[ni]);
  const length = headAt.length();
  if (length < 1e-6) return null;
  const along = headAt.clone().normalize();
  const sky = new THREE.Vector3(0, 1, 0).transformDirection(boneInverses[ni]);
  const ahead = new THREE.Vector3(0, 0, 1).transformDirection(boneInverses[ni]);
  const frame = (up) => {
    const front = ahead.clone().addScaledVector(up, -ahead.dot(up));
    if (front.lengthSq() < 1e-6) return null;
    front.normalize();
    return { up, front, side: new THREE.Vector3().crossVectors(up, front) };
  };
  // The skin's triangles, once, in the neck's frame, each with how much of it the neck's own joints move.
  const vertex = (i) => (geo.index ? geo.index.getX(i) : i);
  const count = geo.index ? geo.index.count : pos.count;
  const tris = [];
  // Skin moved mostly by an ear, a horn, a wing, a leg or the tail is no part of what a collar goes round; nor by any
  // joint in `without` (a goat's Jaw, which carries its beard).
  const apart = bones.map((bone) => /ear|horn|antler|wing|arm|hand|leg|elbow|hock|foot|tail/i.test(bone.name) || without.includes(bone.name));
  for (let t = 0; t + 2 < count; t += 3) {
    const corners = [];
    let weight = 0;
    let away = 0;
    for (let j = 0; j < 3; j++) {
      const i = vertex(t + j);
      corners.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(toNeck));
      for (let k = 0; k < 4; k++) {
        const bone = skinIndex.getComponent(i, k);
        const w = skinWeight.getComponent(i, k);
        if ((bone === ni || bone === hi) && !apart[bone]) weight += w;
        if (apart[bone]) away += w;
      }
    }
    tris.push({ corners, own: weight / 3 > 0.3, apart: away / 3 > 0.5 });
  }
  // A slice through `point` square to `f.up`: where the triangles' edges cross it, as [across, front to back] from
  // the point, of the triangles `keep` lets through.
  const slice = (f, point, keep) => {
    const out = [];
    const cut = new THREE.Vector3();
    for (const tri of tris) {
      if (!keep(tri)) continue;
      const h = tri.corners.map((c) => c.dot(f.up) - point.dot(f.up));
      for (let j = 0; j < 3; j++) {
        const a = h[j];
        const b = h[(j + 1) % 3];
        if (a < 0 === b < 0) continue;
        cut
          .copy(tri.corners[j])
          .lerp(tri.corners[(j + 1) % 3], a / (a - b))
          .sub(point);
        out.push([cut.dot(f.side), cut.dot(f.front)]);
      }
    }
    return out;
  };
  // Its extent across and front to back, a stray point or two (a fold, a tuft) left out.
  const extent = (outline, k) => {
    const v = outline.map((q) => q[k]).sort((x, y) => x - y);
    return [v[Math.floor(v.length * 0.03)], v[Math.ceil(v.length * 0.97) - 1]];
  };
  // 1. The neck itself, square across.
  const square = frame(along);
  if (!square) return null;
  const middle = along.clone().multiplyScalar(length * at);
  let outline = slice(square, middle, (tri) => tri.own);
  if (outline.length < 6) outline = slice(square, middle, () => true);
  if (outline.length < 6) return null;
  const [sx0, sx1] = extent(outline, 0);
  const [sz0, sz1] = extent(outline, 1);
  const centre = middle
    .clone()
    .addScaledVector(square.side, (sx0 + sx1) / 2)
    .addScaledVector(square.front, (sz0 + sz1) / 2);
  const reach = Math.max(sx1 - sx0, sz1 - sz0);
  // 2. The collar's own lie.
  const up = along.clone().lerp(sky, level).normalize();
  const most = (tilt * Math.PI) / 180;
  if (pitch !== null) {
    const hinge = new THREE.Vector3().crossVectors(sky, ahead);
    up.copy(sky).applyAxisAngle(hinge.normalize(), (pitch * Math.PI) / 180);
  } else if (up.angleTo(sky) > most) {
    const hinge = new THREE.Vector3().crossVectors(sky, up);
    if (hinge.lengthSq() > 1e-9) up.copy(sky).applyAxisAngle(hinge.normalize(), most);
  }
  const lie = frame(up) || square;
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(lie.side, lie.up, lie.front),
  );
  // Tipped, the ring round a neck is longer front to back, by as much as the tip.
  if (!wrap) {
    const slant = Math.min(1.6, 1 / Math.max(0.1, Math.cos(lie.up.angleTo(along))));
    return {
      position: centre,
      quaternion,
      rx: (sx1 - sx0) / 2,
      rz: ((sz1 - sz0) / 2) * slant,
    };
  }
  // 3. Or (`wrap`) everything it goes round, in its own plane: all the skin there, near enough to be the neck's (not a
  // shoulder or a cheek further off).
  const near = (q) => Math.hypot(q[0], q[1]) < reach * 1.1;
  let round = slice(lie, centre, (tri) => !tri.apart).filter(near);
  if (round.length < 6) round = outline;
  const [x0, x1] = extent(round, 0);
  const [z0, z1] = extent(round, 1);
  const position = centre
    .clone()
    .addScaledVector(lie.side, (x0 + x1) / 2)
    .addScaledVector(lie.front, (z0 + z1) / 2);
  return { position, quaternion, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2 };
}

// Where a hat goes on a model (the pet accessories pass, 2026-11-21): on the crown of its head, level, its front to
// the animal's front, as wide as the head there. From the skin's rest pose, in the Head joint's own frame. The ears
// have joints of their own, so they never count as head (a hat sits between them). Null for a model with no Head joint
// or no skin.
//   { position, quaternion } in the Head joint's frame (+y up, +z the animal's front); `width`, the head's width at
//   its crown, in the joint's units.
export function headFit(THREE, model) {
  const head = model.getObjectByName("Head");
  if (!head) return null;
  let skinned = null;
  model.traverse((o) => {
    if (!skinned && o.isSkinnedMesh) skinned = o;
  });
  if (!skinned?.skeleton) return null;
  const { bones, boneInverses } = skinned.skeleton;
  const hi = bones.indexOf(head);
  if (hi < 0) return null;
  const geo = skinned.geometry;
  const pos = geo.attributes.position;
  const skinIndex = geo.attributes.skinIndex;
  const skinWeight = geo.attributes.skinWeight;
  if (!pos || !skinIndex || !skinWeight) return null;
  const toHead = new THREE.Matrix4().multiplyMatrices(boneInverses[hi], skinned.bindMatrix);
  const sky = new THREE.Vector3(0, 1, 0).transformDirection(boneInverses[hi]);
  const front = new THREE.Vector3(0, 0, 1).transformDirection(boneInverses[hi]);
  front.addScaledVector(sky, -front.dot(sky));
  if (front.lengthSq() < 1e-6) return null;
  front.normalize();
  const side = new THREE.Vector3().crossVectors(sky, front);
  // The head's own skin: [across, up, forward].
  const p = new THREE.Vector3();
  const skin = [];
  for (let i = 0; i < pos.count; i++) {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === hi) weight += skinWeight.getComponent(i, k);
    if (weight < 0.5) continue;
    p.fromBufferAttribute(pos, i).applyMatrix4(toHead);
    skin.push([p.dot(side), p.dot(sky), p.dot(front)]);
  }
  if (skin.length < 8) return null;
  const ys = skin.map((q) => q[1]).sort((a, b) => a - b);
  const low = ys[0];
  const top = ys[ys.length - 1];
  const tall = top - low;
  if (tall < 1e-6) return null;
  // The crown: the head's top fifth. Its middle front to back, and the head's width just below it.
  const crown = skin.filter((q) => q[1] > top - tall * 0.2);
  const z = crown.reduce((sum, q) => sum + q[2], 0) / crown.length;
  const band = skin.filter((q) => q[1] > top - tall * 0.45);
  const xs = band.map((q) => q[0]).sort((a, b) => a - b);
  const width = xs[Math.ceil(xs.length * 0.97) - 1] - xs[Math.floor(xs.length * 0.03)];
  const position = new THREE.Vector3().addScaledVector(sky, top).addScaledVector(front, z);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, sky, front));
  return { position, quaternion, width, tall };
}

// The kinds whose neck is hardly a neck (looked at one by one, 2026-11-21). A setting for neckFit, or false: no fit, the
// collar at the Neck joint as before (a sea turtle's and an elephant's neck move their shell and head with them, and a
// snail's is its foot, so a slice there is no neck at all).
const OWN_NECKS = {
  "village-chicken-9ba715": { at: 0.25, level: 0.8 },
  // The hen's collar sat round its wattles (the wear placement pass, 2026-11-23): lower, as the village hen's.
  "chicken-base": { at: 0.25, level: 0.8 },
  // The owner's companions (2026-11-23): the hedgehog has no neck to speak of (the collar sits at its Neck joint, its
  // bib under the chin); the bulldog's jowls hang from its Jaw, so they are no part of the neck.
  "own-hedgehog": false,
  "own-bulldog": { at: 0.3, without: ["Jaw"] },
  "rat-base": { at: 0.25, level: 0.8 },
  "owl-base": { at: 0.1 },
  "pteranodon-base": { at: 0.1 },
  "pig-base": { at: 0.3, level: 0, pitch: 70, wrap: true },
  "cat-base": { at: 0.6, level: 0.2, wrap: true },
  "goat-base": { at: 0.2, wrap: true, without: ["Jaw"] },
  "sheep-base": { at: 0.1 },
  "sea-turtle-base": false,
  "elephant-base": false,
  "snail-base": false,
  "turbo-snail-6b500c": false,
};
// The kinds whose horns, antlers or crest are bound to the head, so its top is theirs: no fit, the hat placed as before.
const OWN_HEADS = {
  "goat-base": false,
  "alpine-ibex-base": false,
  "deer-base": false,
  "spectral-stag-d19dc1": false,
  "ox-base": false,
  "pteranodon-base": false,
  // The dealt provinces' kinds (2026-11-23): the reindeer's antlers and the parasaurolophus's crest are the head's top.
  // The parasaurolophus's head is small for its size: its hat sits lower above the joint (in companion sizes).
  "reindeer-base": false,
  "parasaurolophus-base": { lift: 0.05 },
};
export const headFitFor = (THREE, model, asset) => (Object.hasOwn(OWN_HEADS, asset) ? null : headFit(THREE, model));
// How far above its Head joint a hat sits on a kind with no fit, in companion sizes.
export const hatLiftFor = (asset) => OWN_HEADS[asset]?.lift ?? 0.12;
// A reshaped model (src/game/companion-shape.js) leaves its head's skin out of the neck's slice: its bones have moved,
// so the head (the stork's long bill) can reach across where the collar goes.
export const neckFitFor = (THREE, model, asset) => {
  if (OWN_NECKS[asset] === false) return null;
  const own = OWN_NECKS[asset] || {};
  return neckFit(THREE, model, model?.userData?.shaped ? { ...own, without: [...(own.without || []), "Head"] } : own);
};

// What is done with a model's joints each frame: `rest` puts every joint back, `turn` adds degrees about a joint's own
// axis, and `gait` is a body plan's walk at `phase` (radians): each leg swung and its lower joint lifted, and a wag as
// it goes (a swimmer's whole tail sweeps, each part a beat behind the last). `amp` widens it for a run.
export function createPoser(THREE) {
  const tmpQ = new THREE.Quaternion();
  const turn = (joints, name, degrees) => {
    const joint = joints.get(name);
    if (!joint || !degrees) return;
    joint.node.quaternion.multiply(tmpQ.setFromAxisAngle(joint.axis, degrees * joint.flip * DEG));
  };
  const rest = (joints) => {
    for (const joint of joints.values()) joint.node.quaternion.copy(joint.rest);
  };
  const gait = (joints, planName, phase, amp = 1) => {
    const plan = PLANS[planName] || PLANS.quad;
    for (const [upper, lower, offset] of plan.legs) {
      const s = Math.sin(phase + offset);
      turn(joints, upper, s * plan.swing * amp);
      const lift = Math.max(0, Math.sin(phase + offset + Math.PI / 2));
      for (const name of lower.split("|")) if (joints.has(name)) {
        turn(joints, name, lift * plan.bend * amp);
        break;
      }
    }
    if (planName === "swim") {
      turn(joints, "Spine", Math.sin(phase) * 6);
      turn(joints, "Tail", Math.sin(phase - 0.6) * 16);
      turn(joints, "TailEnd", Math.sin(phase - 1.2) * 20);
      turn(joints, "TailTip", Math.sin(phase - 1.8) * 22);
    } else turn(joints, "Tail", Math.sin(phase * 2) * 10);
  };
  return { rest, turn, gait };
}

// Where a worn piece goes on a companion (the wear placement pass, 2026-11-23), done the same in the garden and in the
// test bench: on its Neck or Head joint, in the garden's metres whatever the model's own scale. A reshaped kind's bones
// are scaled unevenly (the swan's neck is twice as long; src/game/companion-shape.js), and a turned bone under an
// uneven one is skewed, so the piece sits in a holder whose matrix undoes all of that once, at rest: the holder keeps
// the joint's place and turn but none of its stretch, and the piece inside keeps its own proportions. The holder is a
// child of the joint, so it follows every pose. Returns the holder, to be added to the joint.
//   `neckFit`, `headFit`: the fits (in the joint's own units), or null; `size`: the companion's size; `lift`: a hat's
//   height above the joint where there is no head fit, in companion sizes (hatLiftFor).
// How long each of a joint's own axes is in the world (its scale along them, skew and all).
export function jointAxes(THREE, node) {
  node.updateWorldMatrix(true, false);
  const e = node.matrixWorld.elements;
  return { x: Math.hypot(e[0], e[1], e[2]) || 1, y: Math.hypot(e[4], e[5], e[6]) || 1, z: Math.hypot(e[8], e[9], e[10]) || 1 };
}
// A hat tipped more than this from level at rest (the swan's bowed head) is tipped back to it.
const HAT_TILT = (15 * Math.PI) / 180;
export function placeWorn(THREE, piece, { slot, node, neckFit = null, headFit = null, size, lift = 0.12 }) {
  node.updateWorldMatrix(true, false);
  const world = node.matrixWorld;
  const len = jointAxes(THREE, node);
  const ex = new THREE.Vector3().setFromMatrixColumn(world, 0);
  const y = new THREE.Vector3().setFromMatrixColumn(world, 1).normalize();
  const x = ex.addScaledVector(y, -ex.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  const turn = new THREE.Matrix4().makeBasis(x, y, z);
  const fit = slot === "neck" ? neckFit : slot === "head" ? headFit : null;
  const at = fit ? fit.position.clone() : new THREE.Vector3(0, slot === "head" ? (size * lift) / len.y : 0, 0);
  at.applyMatrix4(world);
  const holder = new THREE.Group();
  holder.name = "worn-holder";
  holder.matrixAutoUpdate = false;
  holder.matrix.copy(world).invert().multiply(turn.clone().setPosition(at));
  if (slot === "neck" && neckFit) {
    const rx = neckFit.rx * len.x;
    const rz = neckFit.rz * len.z;
    const most = Math.max(rx, rz);
    piece.scale.set(Math.max(0.55, rx / most), 1, Math.max(0.55, rz / most));
    piece.quaternion.copy(neckFit.quaternion);
  } else if (slot === "head" && headFit) {
    // On the crown, as wide as the head and a little more, sunk a touch so it sits on rather than floats.
    const brim = Math.min(size * 0.32, Math.max(size * 0.16, headFit.width * len.x * 1.3));
    piece.scale.setScalar(brim / (size * 0.32));
    piece.quaternion.copy(headFit.quaternion);
    // Tipped back toward level if the head is bowed far at rest (in the holder's frame, which turns with the joint).
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(piece.quaternion).applyMatrix4(new THREE.Matrix4().extractRotation(turn));
    const tilt = up.angleTo(new THREE.Vector3(0, 1, 0));
    if (tilt > HAT_TILT) {
      const axis = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 1, 0)).normalize();
      const back = new THREE.Quaternion().setFromAxisAngle(axis, tilt - HAT_TILT);
      const holderTurn = new THREE.Quaternion().setFromRotationMatrix(turn);
      // `back` is about a world axis: brought into the holder's frame before it is applied.
      piece.quaternion.premultiply(holderTurn.clone().invert().multiply(back).multiply(holderTurn));
    }
    piece.position.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(piece.quaternion)).multiplyScalar(-brim * 0.06);
  }
  holder.add(piece);
  return holder;
}
