// Posing a Polyfork humanoid's arms: a cheer (both arms up and out) or a clap (hands together over the head).
// Used by the hole-in-one parade (src/game/ace-parade.js) and Puttington's statue of the player.
//
// Polyfork's free clips are Idle, Walk and Run; there is no cheer. Every Polyfork humanoid shares one
// skeleton, and the arms are posed on top of whatever the clip says, by DIRECTION in world space: each upper
// arm and forearm is turned until it points where the pose wants it. That needs no bone names to be right,
// only a way to find the arms, which is by name first and by the shape of the skeleton if the names say
// nothing. Without arms to find, nothing is posed (the figure still hops).

const NOT_UPPER = /fore|lower|twist|roll|hand|wrist|finger|thumb|index|middle|ring|pinky|elbow|clav|shoulder|collar/i;

function sideOf(bone, root, THREE) {
  const at = root.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
  return at.x >= 0 ? 1 : -1;
}

// The first bone below `bone` (depth first), or null.
function firstChildBone(bone) {
  for (const child of bone.children) if (child.isBone) return child;
  return null;
}

// Two arms, each { upper, fore, hand, side }: the bones that turn the upper arm and the forearm, and the one
// at the end of each, whose position says where the segment points.
export function findArms(model, THREE) {
  model.updateMatrixWorld(true);
  const bones = [];
  model.traverse((node) => {
    if (node.isBone) bones.push(node);
  });
  if (bones.length < 6) return [];

  const chain = (upper) => {
    const fore = firstChildBone(upper);
    const hand = fore && firstChildBone(fore);
    return fore && hand ? { upper, fore, hand, side: sideOf(upper, model, THREE) } : null;
  };

  // By name: an "arm" bone that is not a forearm, a hand or a twist helper.
  const named = bones.filter((bone) => /arm/i.test(bone.name) && !NOT_UPPER.test(bone.name)).map(chain).filter(Boolean);
  const bySide = (list) => {
    const left = list.find((arm) => arm.side < 0);
    const right = list.find((arm) => arm.side > 0);
    return left && right ? [left, right] : [];
  };
  const fromNames = bySide(named);
  if (fromNames.length) return fromNames;

  // By shape: the chest is the bone with a child on each side, well apart; each side's chain runs
  // shoulder (collar bone) -> upper arm -> forearm -> hand.
  for (const bone of bones) {
    const kids = bone.children.filter((child) => child.isBone);
    if (kids.length < 3) continue;
    const lateral = kids
      .map((kid) => ({ kid, at: model.worldToLocal(kid.getWorldPosition(new THREE.Vector3())) }))
      .filter((entry) => Math.abs(entry.at.x) > 0.02);
    const left = lateral.find((entry) => entry.at.x < 0);
    const right = lateral.find((entry) => entry.at.x > 0);
    if (!left || !right) continue;
    const arms = [left.kid, right.kid].map((shoulder) => {
      const upper = firstChildBone(shoulder);
      return upper ? chain(upper) : null;
    });
    if (arms[0] && arms[1]) return arms;
  }
  return [];
}


// Turns `bone` until the segment from it to `tip` points along `target` (a unit vector in world space),
// by `weight` (0 leaves it as the clip has it, 1 points it fully).
function aimSegment(bone, tip, target, weight, scratch) {
  const { a, b, dir, delta, boneQ, parentQ, identity } = scratch;
  bone.getWorldPosition(a);
  tip.getWorldPosition(b);
  dir.subVectors(b, a);
  if (dir.lengthSq() < 1e-8) return;
  dir.normalize();
  delta.setFromUnitVectors(dir, target);
  if (weight < 1) delta.copy(identity).slerp(delta, weight);
  bone.getWorldQuaternion(boneQ);
  if (bone.parent) bone.parent.getWorldQuaternion(parentQ);
  else parentQ.identity();
  boneQ.premultiply(delta);
  bone.quaternion.copy(parentQ.invert().multiply(boneQ));
  bone.updateMatrixWorld(true);
}

// Where each segment should point, in the citizen's own frame (they face +Z): `cheer` is both arms up and
// out; `clap` is hands together over the head, clapping. `t` is seconds since they started.
function poseTargets(style, side, t, out) {
  if (style === "clap") {
    const beat = Math.sin(t * 15) * 0.5 + 0.5;
    out.upper.set(side * 0.35, 1, 0.35);
    out.fore.set(-side * (0.35 + beat * 0.45), 0.85, 0.3);
  } else {
    const wave = Math.sin(t * 6 + side) * 0.12;
    out.upper.set(side * (0.55 + wave), 1, 0.12);
    out.fore.set(side * (0.35 + wave), 1, 0.05);
  }
  out.upper.normalize();
  out.fore.normalize();
}

// Poses both arms of a figure whose `holder` faces +Z: `style` "cheer" or "clap", `t` seconds (the clap
// claps, the cheer waves a little), `weight` from 0 (as the clip has it) to 1 (fully posed).
export function poseArms(THREE, holder, arms, style, t, weight) {
  if (!arms || !arms.length || weight <= 0) return;
  const scratch = poseArms.scratch || (poseArms.scratch = {
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    delta: new THREE.Quaternion(),
    boneQ: new THREE.Quaternion(),
    parentQ: new THREE.Quaternion(),
    identity: new THREE.Quaternion(),
    rootQ: new THREE.Quaternion(),
    upper: new THREE.Vector3(),
    fore: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  holder.getWorldQuaternion(scratch.rootQ);
  for (const arm of arms) {
    poseTargets(style, arm.side, t, scratch);
    scratch.target.copy(scratch.upper).applyQuaternion(scratch.rootQ);
    aimSegment(arm.upper, arm.fore, scratch.target, weight, scratch);
    scratch.target.copy(scratch.fore).applyQuaternion(scratch.rootQ);
    aimSegment(arm.fore, arm.hand, scratch.target, weight, scratch);
  }
}
