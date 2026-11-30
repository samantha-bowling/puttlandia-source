// The map camera's breathing while driving (docs/cinema.md, moment 12; owner, 2026-11-27, decision 8). Pure numbers,
// no three.js, so they are tested on their own and the camera (./camera.js) only reads them.
//
//   At speed: the view draws back up to SPEED_PULL (22%, was 16%) and tips 3 degrees lower, so the road ahead reads.
//   At rest:  after REST_AFTER seconds parked and untouched, it eases out a further REST_OUT (8%) over REST_IN
//             seconds; any key, touch or movement brings it back in WAKE seconds.
//   Calm camera: neither (the speed pull was already off under it).

export const SPEED_PULL = 0.22;
export const SPEED_PITCH_DROP = 3;
export const REST_AFTER = 4;
export const REST_OUT = 0.08;
export const REST_IN = 1.5;
export const WAKE = 0.4;

// A smooth start and stop for the rest pull-back: 0..1 in, 0..1 out.
export const smooth = (t) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

// One step of the rest pull-back. `state` is { still, rest } (seconds parked and untouched, and 0..1 how far the
// view has eased out); `active` says the car is moving or the player is touching anything this frame. Returns the
// next state; `rest` climbs over REST_IN once REST_AFTER has passed, and falls over WAKE the moment anything stirs.
export function restStep(state, dt, { active = false, calm = false } = {}) {
  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (calm) return { still: 0, rest: 0 };
  if (active) return { still: 0, rest: Math.max(0, state.rest - step / WAKE) };
  const still = state.still + step;
  const rest = still >= REST_AFTER ? Math.min(1, state.rest + step / REST_IN) : state.rest;
  return { still, rest };
}

// How much wider than the player's zoom the view is: the speed pull (0..1, already eased by the camera) and the rest
// pull-back (0..1, eased here).
export function widthScale(pull, rest) {
  return 1 + SPEED_PULL * pull + REST_OUT * smooth(rest);
}

// Degrees to take off the camera's pitch at speed.
export function pitchDrop(pull) {
  return SPEED_PITCH_DROP * pull;
}
