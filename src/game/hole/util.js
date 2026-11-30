// Small arithmetic the hole engine (src/game/engine.js) and its parts share. Drawing only: nothing here is
// used by the physics, the generator or the caddie.
export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// Overshooting ease for props that pop into the scene.
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
// How steeply the camera looks down on a hole-in-one parade (rise over run).
export const PARADE_TILT = 0.85;
