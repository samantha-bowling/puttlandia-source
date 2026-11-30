// Skating: a district's ice (a feature with `ice: true`, as the Winter Revels' rink). On the ice the visitor
// glides: a little faster than walking, and still sliding a moment after they stop, slowing as they go, as far as
// the ice reaches and never into anything. PURE: the district engine (src/game/district.js) calls it every frame.
import { standable } from "@/game/district-layout";

// How much faster than walking a visitor goes on the ice.
export const SKATE_BOOST = 1.5;
// How quickly a slide dies away, a second (the larger, the sooner it stops).
export const ICE_GRIP = 1.8;
// Below this (metres a second) a slide has stopped.
const STILL = 0.12;

// The ice under a point, or null.
export function iceAt(district, point) {
  for (const f of district.features || []) if (f.ice && Math.hypot(point.x - f.x, point.z - f.z) < f.r) return f;
  return null;
}

// One frame of sliding on from `position` at `velocity` (metres a second). Returns where the visitor ends up and
// how fast they are still going; { velocity: null } once they have stopped (off the ice, against something, or
// slowed to nothing).
export function glide(district, position, velocity, dt, obstacles) {
  if (!velocity || !iceAt(district, position)) return { position, velocity: null };
  const fade = Math.exp(-ICE_GRIP * dt);
  const next = { x: position.x + velocity.x * dt, z: position.z + velocity.z * dt };
  if (!iceAt(district, next) || !standable(district, next, obstacles)) return { position, velocity: null };
  const slower = { x: velocity.x * fade, z: velocity.z * fade };
  if (Math.hypot(slower.x, slower.z) < STILL) return { position: next, velocity: null };
  return { position: next, velocity: slower };
}
