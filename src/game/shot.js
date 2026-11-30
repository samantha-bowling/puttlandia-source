// A camera shot for a cinematic moment (docs/cinema.md): from one pose to another over a few seconds, eased, with an
// optional hold at the end. Pure: poses are plain { x, y, z } for where the camera stands and where it looks, so every
// engine's camera (hole, town, district, map) can use it with its own three.js camera. Drawing only: nothing here ever
// touches the physics (AGENTS.md, rule 4).
//
// Under Calm camera a shot is a cut: `sample` returns the end pose at once, and `done` after the hold.
//
//   const shot = createShot({ from, to, seconds: 1.2, hold: 0.6, calm });
//   each frame: const pose = shot.sample(dt); camera.position.set(pose.eye.x, ...); camera.lookAt(pose.look...);
//   shot.done tells the engine to hand the camera back.

// Smooth start and stop. Kept here so every moment moves the same way.
export const EASES = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
};

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
const copy = (p) => ({ x: p.x, y: p.y, z: p.z });

function validPose(pose, name) {
  const ok = (p) => p && [p.x, p.y, p.z].every(Number.isFinite);
  if (!pose || !ok(pose.eye) || !ok(pose.look)) throw new Error(`shot: ${name} needs eye and look as { x, y, z }`);
  if (pose.fov != null && !Number.isFinite(pose.fov)) throw new Error(`shot: ${name}.fov must be a number`);
}

// from, to: { eye, look, fov? }. seconds: the move. hold: seconds to stay at `to` before `done`. ease: a name in EASES.
// `via` (optional): a pose the move passes near on the way (a crane's top, a swing round), as a curve, not a stop.
export function createShot({ from, to, via = null, seconds = 1, hold = 0, ease = "inOut", calm = false }) {
  validPose(from, "from");
  validPose(to, "to");
  if (via) validPose(via, "via");
  const easing = EASES[ease];
  if (!easing) throw new Error(`shot: no ease named ${ease}`);
  const move = calm ? 0 : Math.max(0, seconds);
  const total = move + Math.max(0, hold);
  let time = 0;

  function at(t) {
    if (move === 0) return { eye: copy(to.eye), look: copy(to.look), fov: to.fov ?? from.fov ?? null };
    const k = easing(Math.min(1, Math.max(0, t / move)));
    const fov = from.fov != null && to.fov != null ? lerp(from.fov, to.fov, k) : (to.fov ?? from.fov ?? null);
    if (!via) return { eye: mix(from.eye, to.eye, k), look: mix(from.look, to.look, k), fov };
    // A quadratic curve through `via`'s pull: (1-k)^2 a + 2k(1-k) v + k^2 b.
    const curve = (a, v, b) => ({
      x: (1 - k) * (1 - k) * a.x + 2 * k * (1 - k) * v.x + k * k * b.x,
      y: (1 - k) * (1 - k) * a.y + 2 * k * (1 - k) * v.y + k * k * b.y,
      z: (1 - k) * (1 - k) * a.z + 2 * k * (1 - k) * v.z + k * k * b.z,
    });
    return { eye: curve(from.eye, via.eye, to.eye), look: curve(from.look, via.look, to.look), fov };
  }

  return {
    get done() {
      return time >= total;
    },
    get progress() {
      return total === 0 ? 1 : Math.min(1, time / total);
    },
    // Advances by dt seconds and returns the pose to draw.
    sample(dt = 0) {
      if (Number.isFinite(dt) && dt > 0) time = Math.min(total, time + dt);
      return at(time);
    },
    // Straight to the end (a tap that skips).
    skip() {
      time = total;
      return at(total);
    },
    seconds: total,
  };
}

// A pose from a three.js camera, to start a shot from wherever the camera is now. `look` is a point the camera faces,
// `distance` ahead of it.
export function poseOf(camera, distance = 10) {
  // The engine may have moved the camera this frame: bring its world matrix up to date before reading its facing.
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements;
  // The camera looks down its own -z.
  const fx = -e[8];
  const fy = -e[9];
  const fz = -e[10];
  const p = camera.position;
  return { eye: { x: p.x, y: p.y, z: p.z }, look: { x: p.x + fx * distance, y: p.y + fy * distance, z: p.z + fz * distance }, fov: camera.fov };
}

// Puts a pose on a three.js camera.
export function applyPose(camera, pose) {
  camera.position.set(pose.eye.x, pose.eye.y, pose.eye.z);
  camera.lookAt(pose.look.x, pose.look.y, pose.look.z);
  if (pose.fov != null && camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}
