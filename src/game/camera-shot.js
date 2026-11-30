// A cinematic shot held over a walking engine's camera (docs/cinema.md): the town's and a district's cameras ask this
// each frame, and while a shot plays it decides where the camera stands and looks; when it ends the camera eases back
// to its usual goal from wherever the shot left it, so the hand-back is one smooth movement. Drawing only.
//
//   const shots = createShotHolder();
//   shots.play({ to, via, seconds, hold, ease, calm, from }, now)  -> a Promise that settles true when it ends, false
//                                                                     when it is stopped or replaced
//   each frame: const pose = shots.step(dt, current); if (pose) { put the camera there } else { the usual goal }
//
// `to` (and `from`, `via`) are poses { eye: {x,y,z}, look: {x,y,z} }, or "current" for where the camera is when the shot
// starts. `from` defaults to "current", so a shot starts where the camera is and never cuts unless it is meant to
// (calm, or a `from` given).
import { createShot } from "./shot";

const copy = (p) => ({ x: p.x, y: p.y, z: p.z });

export function createShotHolder() {
  let pending = null; // a shot asked for, built on the next step (it needs the camera's pose then)
  let shot = null;
  let settle = null;

  function finish(value) {
    const done = settle;
    shot = null;
    pending = null;
    settle = null;
    done?.(value);
  }

  return {
    play(spec) {
      if (settle) finish(false);
      pending = { ...spec };
      return new Promise((resolve) => {
        settle = resolve;
      });
    },
    // Stops a shot where it is (a skip): `toEnd` puts the camera at its last pose first, so the hand-back eases from
    // there.
    stop(toEnd = false) {
      if (!pending && !shot) return null;
      const pose = toEnd && shot ? shot.skip() : null;
      finish(false);
      return pose;
    },
    get playing() {
      return Boolean(pending || shot);
    },
    // `current`: { eye, look } where the camera is now. Returns the pose to draw, or null for the usual goal.
    step(dt, current) {
      if (pending) {
        const here = { eye: copy(current.eye), look: copy(current.look) };
        const pose = (p) => (p === "current" || !p ? here : p);
        try {
          shot = createShot({ from: pose(pending.from), to: pose(pending.to), via: pending.via || null, seconds: pending.seconds ?? 1, hold: pending.hold ?? 0, ease: pending.ease || "inOut", calm: Boolean(pending.calm) });
        } catch (err) {
          console.warn("[puttlandia] A shot could not start.", err);
          finish(false);
          return null;
        }
        pending = null;
        return shot.sample(0);
      }
      if (!shot) return null;
      const pose = shot.sample(dt);
      if (shot.done) finish(true);
      return pose;
    },
  };
}

// A pose looking at `target` from `distance` metres away, `height` metres above it, from the compass `bearing`
// (radians: 0 looks from +z towards -z, as the town's starting view does). PURE.
export function poseAround(target, { distance = 10, height = 6, bearing = 0, lookUp = 0 } = {}) {
  return {
    eye: { x: target.x + Math.sin(bearing) * distance, y: (target.y || 0) + height, z: target.z + Math.cos(bearing) * distance },
    look: { x: target.x, y: (target.y || 0) + lookUp, z: target.z },
  };
}
