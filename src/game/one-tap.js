// One-tap putting with aim and power (owner, 2026-11-14, option C): "Putt at the cup" aims straight at the cup by
// default; the player can nudge the aim left or right and pick a power. Pure, so the engine and the HUD agree and
// a test can hold it.

// Each nudge turns the aim this far (5 degrees); half a turn either way at most.
export const NUDGE = (5 * Math.PI) / 180;
export const MAX_NUDGES = 36;
// The three powers. Medium is the putt "Putt at the cup" always played; soft lays up, firm gets there with room.
export const ONE_TAP_POWERS = Object.freeze([
  { id: "soft", factor: 0.65 },
  { id: "medium", factor: 1 },
  { id: "firm", factor: 1.3 },
]);
const MIN_SPEED = 0.12;
const MAX_SPEED = 0.44;

export const clampNudges = (n) => Math.max(-MAX_NUDGES, Math.min(MAX_NUDGES, Math.round(Number(n) || 0)));
export const powerAt = (index) => ONE_TAP_POWERS[Math.max(0, Math.min(ONE_TAP_POWERS.length - 1, Math.round(Number(index))))] || ONE_TAP_POWERS[1];

// The putt: from the ball, toward the cup turned by the nudges (positive turns right as the player looks up the
// lane), at the speed the cup's distance asks for, scaled by the power. Returns { angle, speed, vx, vz }.
export function oneTapShot(ball, cup, { factor = 1, nudges = 0 } = {}) {
  const dx = cup.x - ball.x;
  const dz = cup.z - ball.z;
  const dist = Math.hypot(dx, dz) || 1;
  // The distance's own speed, as "Putt at the cup" always played it.
  const base = Math.min(MAX_SPEED, Math.max(0.18, dist * 0.028 * 1.05));
  const speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, base * factor));
  // The lane runs toward -z, so a right turn as the player sees it lowers the angle.
  const angle = Math.atan2(dx, dz) - clampNudges(nudges) * NUDGE;
  return { angle, speed, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, power: speed / MAX_SPEED };
}
