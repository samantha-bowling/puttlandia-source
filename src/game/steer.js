// Walking by holding a way (keys now; a thumbstick or a controller's stick feed the same thing): every frame the
// citizen moves a little the way held, and slides along whatever is in the way instead of stopping dead. Shared by
// Puttington (src/game/town.js), the districts (src/game/district.js) and the garden (src/game/home.js).
//
// Two ways of holding it:
// - "screen" (looking down on the citizen): up is away from the camera, left and right are the screen's, and the
//   citizen turns to face the way they walk.
// - "turn" (over the shoulder, or through their eyes): up walks on, down steps back without turning round, and left
//   and right turn them, the camera with them (owner, 2026-11-24: turn, not sidestep).

// Radians a second a held left or right turns the citizen at street level: a full turn in about two and a half seconds.
export const TURN_RATE = 2.5;
// Stepping back is slower than walking on.
export const BACK_PACE = 0.55;

// The ways tried when the way held is blocked: straight on, then a little to either side, then more, as far as a
// right angle less a hair. Each is shortened by how far it turns, so pressing into a wall at a slant slides along it
// at the speed of the part of the push that goes along it, but never below SLIDE_LEAST of a step: walking square into
// the fountain goes round it at a steady pace rather than creeping.
const FAN = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.45, -1.45, 1.55, -1.55];
const SLIDE_LEAST = 0.4;

// Where a move of `distance` the way `dir` (a unit {x, z}) from `from` ends, sliding round what is in the way; null
// when there is nowhere to go. `canStand(p)` says where a citizen can stand. Someone who is somewhere they could not
// stand (put there by a route, or the layout changed under them) may walk anywhere `escape(p)` allows until they are
// back, so they are never stuck where they are.
export function slideMove(from, dir, distance, canStand, escape = null) {
  if (distance <= 0) return null;
  const free = canStand(from);
  const ok = free ? canStand : (p) => canStand(p) || Boolean(escape && escape(p));
  for (const turn of FAN) {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const x = dir.x * c + dir.z * s;
    const z = dir.z * c - dir.x * s;
    const len = distance * Math.max(c, SLIDE_LEAST);
    const p = { x: from.x + x * len, z: from.z + z * len };
    if (ok(p)) return p;
  }
  return null;
}

// Long steps are taken in pieces, so a slow frame cannot carry the citizen through a lamp post.
const PIECE = 0.12;

// One frame of walking by a held way. `hold` is { side, forward }, each -1 to 1 (right and away are positive);
// `kind` "screen" or "turn"; `heading` the way the camera looks (0 looks north, to -z, as town/camera.js has it);
// `facing` the citizen's (atan2 of their way, x over z); `speed` metres a second. Returns { x, z, facing, moved }
// (moved: metres actually walked, 0 when blocked or not holding).
export function steerFrame({ hold, kind, heading, facing, from, dt, speed, canStand, escape = null, reducedMotion = false }) {
  const side = clampUnit(hold?.side || 0);
  const forward = clampUnit(hold?.forward || 0);
  let face = facing;
  let dir = null;
  let pace = 0;
  if (kind === "turn") {
    face = wrap(face - side * TURN_RATE * dt);
    if (forward) {
      const sign = forward > 0 ? 1 : -1;
      dir = { x: Math.sin(face) * sign, z: Math.cos(face) * sign };
      pace = speed * Math.abs(forward) * (forward > 0 ? 1 : BACK_PACE);
    }
  } else {
    // Away from the camera and to its right, on the ground.
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    const rx = Math.cos(heading);
    const rz = -Math.sin(heading);
    const x = fx * forward + rx * side;
    const z = fz * forward + rz * side;
    const len = Math.hypot(x, z);
    if (len > 1e-3) {
      dir = { x: x / len, z: z / len };
      pace = speed * Math.min(1, len);
      const want = Math.atan2(dir.x, dir.z);
      const diff = wrap(want - face);
      face = reducedMotion ? want : wrap(face + diff * Math.min(1, dt * 12));
    }
  }
  if (!dir || pace <= 0) return { x: from.x, z: from.z, facing: face, moved: 0 };
  let left = pace * dt;
  let at = { x: from.x, z: from.z };
  let moved = 0;
  while (left > 1e-6) {
    const piece = Math.min(PIECE, left);
    const next = slideMove(at, dir, piece, canStand, escape);
    if (!next) break;
    moved += Math.hypot(next.x - at.x, next.z - at.z);
    at = next;
    left -= piece;
  }
  return { x: at.x, z: at.z, facing: face, moved };
}

function clampUnit(v) {
  return v > 1 ? 1 : v < -1 ? -1 : v;
}
function wrap(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// What is just in front of someone at `from` facing `facing`: of `things` ({ x, z, reach, weight?, ... }), the one
// within its reach and roughly ahead (no more than about 70 degrees off), nearer and more nearly ahead first, its
// score multiplied by its weight (below 1 to be preferred). Null if none.
// A controller's A acts on it (town.js and district.js, actAhead).
export function nearestAhead(from, facing, things) {
  const ax = Math.sin(facing);
  const az = Math.cos(facing);
  let best = null;
  let bestScore = Infinity;
  for (const thing of things) {
    const dx = thing.x - from.x;
    const dz = thing.z - from.z;
    const d = Math.hypot(dx, dz);
    if (d > thing.reach) continue;
    const ahead = d < 0.3 ? 1 : (dx * ax + dz * az) / d;
    if (ahead < 0.35) continue;
    const score = d * (1.6 - ahead) * (thing.weight ?? 1);
    if (score < bestScore) {
      bestScore = score;
      best = thing;
    }
  }
  return best;
}
