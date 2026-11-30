// Mechanisms: the moving, pushing, timed parts of a hole that provinces' signature challenges are built from
// (docs/themed-challenges.md). PURE and deterministic like the physics: only + - * / and Math.sqrt, keyed to the
// world's clock, so every device plays a geyser's eruption at the same tick and the robot can time it.
//
// A hole lists them in `mechanisms`; a hole without any plays exactly as before. Areas are rectangles
// {x, z, w, d} (centre and size), like ponds.
//
//   conveyor   { kind, x, z, w, d, drift: {x, z} }          a steady drift (metres per tick) while the ball is on it
//   current    { kind, x, z, w, d, drift, period, phase? }  a drift that swings to and fro once per period
//   surface    { kind, x, z, w, d, friction }               slick (closer to 1) or sticky (further from it)
//              { kind, x, z, w, d, friction, grain: {x, z}, across }
//                                                          grain: the speed along the grain keeps `friction`, the
//                                                          speed across it `across` (raked gravel)
//   wind       { kind, x, z, w, d, drift, period, share, phase? }
//                                                          a gust for `share` of each period; it pushes a flying
//                                                          ball too
//   launcher   { kind, x, z, r, throw: {x, z}, air?, period, share, phase? }
//                                                          erupts for `share` of each period: a rolling ball on it
//                                                          is thrown, at `throw`, into the air for `air` ticks
//   attractor  { kind, x, z, reach, pull }                 bends a moving ball's line toward it (never adds speed)
//   rover      { kind, path: [{x, z}, ...], radius, period, phase? }
//                                                          an obstacle that travels its path and back once a period
//                                                          (a tumbleweed); the ball bounces off it
//   spinner    { kind, x, z, arm, arms (1 or 2), period, phase?, t? }
//                                                          a bar turning about (x, z), once a period (a cog's arm, a
//                                                          maypole's ribbon); it sweeps the ball aside
//   pendulum   { kind, x, z, length, swing, half, t?, period, phase? }   (generator version 4)
//                                                          a clock's bob swinging across the lane: hung `length` above
//                                                          (x, z), swinging `swing` radians either way, once a period.
//                                                          Seen from above it is a bar `half` either side of its centre
//                                                          and `t` thick, at z, and it always blocks the ball
//   turntable  { kind, x, z, r, period, dir? }             (generator version 4) a disc turning once a period: a
//                                                          rolling ball on it is carried round, so a straight putt
//                                                          curls. A ball can come to rest on it
//
// Timed walls and ponds are ordinary walls and ponds with `timed: { period, share, phase? }`: there for `share` of
// each period. A wall with `k` keeps that share of the ball's speed when it bounces (a marshmallow 0.4, taffy 1.15)
// instead of the usual 0.85.
//
// Periods are in seconds of the world's clock (the physics' `time`, 0.016 a tick); `phase` (0 to 1) shifts where
// in its cycle a mechanism starts.

export const MECHANISM_KINDS = ["conveyor", "current", "surface", "wind", "launcher", "attractor", "rover", "spinner", "pendulum", "turntable"];

// How far through its cycle a timed thing is, 0 to 1.
export function cyclePart(timed, time) {
  const u = time / timed.period + (timed.phase || 0);
  return u - Math.floor(u);
}

// Is a timed thing on (a wall standing, a pond full, a gust blowing, a geyser erupting) at this moment?
export function isOn(timed, time) {
  if (!timed || !(timed.period > 0)) return true;
  return cyclePart(timed, time) < timed.share;
}

// A smooth back-and-forth between -1 and 1, once per unit of `u` (the physics' own sway, without Math.sin).
function sway(u) {
  const part = u - Math.floor(u);
  const tri = part < 0.5 ? 4 * part - 1 : 3 - 4 * part;
  return tri * (1.5 - 0.5 * tri * tri);
}

// How a current's drift stands at a moment, -1 to 1 (for drawing it: the physics uses the same).
export function currentSway(m, time) {
  return sway(time / m.period + (m.phase || 0));
}

const inside = (m, x, z) => x >= m.x - m.w / 2 && x <= m.x + m.w / 2 && z >= m.z - m.d / 2 && z <= m.z + m.d / 2;

// The hole's mechanisms, ready for the physics, or null when there are none (the physics then runs its old code).
export function prepareMechanisms(hole) {
  const list = (hole.mechanisms || []).filter((m) => m && MECHANISM_KINDS.includes(m.kind));
  if (!list.length) return null;
  return {
    list,
    surfaces: list.filter((m) => m.kind === "surface"),
    drives: list.filter((m) => m.kind === "conveyor" || m.kind === "current" || m.kind === "wind" || m.kind === "attractor" || m.kind === "turntable"),
    launchers: list.filter((m) => m.kind === "launcher"),
    winds: list.filter((m) => m.kind === "wind"),
    movers: list.filter((m) => m.kind === "rover" || m.kind === "spinner" || m.kind === "pendulum"),
  };
}

// --- Things that move: rovers and spinners ---------------------------------------------------------------------

// Sixty-four directions round a circle, built by turning (1, 0) by one sixty-fourth of a turn again and again.
// The turn is written out as numbers and the table made by multiplication alone, which every browser rounds the
// same way, so no Math.sin or Math.cos is needed and every device agrees to the last bit.
const TURN_COS = 0.9951847266721969;
const TURN_SIN = 0.0980171403295606;
const COMPASS = (() => {
  // The first quarter by turning; the other three by exact symmetry (a quarter turn swaps and negates).
  const quarter = [];
  let c = 1;
  let s = 0;
  for (let i = 0; i < 16; i++) {
    quarter.push([c, s]);
    const next = c * TURN_COS - s * TURN_SIN;
    s = s * TURN_COS + c * TURN_SIN;
    c = next;
  }
  const out = [...quarter];
  for (const [qc, qs] of quarter) out.push([-qs, qc]);
  for (const [qc, qs] of quarter) out.push([-qc, -qs]);
  for (const [qc, qs] of quarter) out.push([qs, -qc]);
  return out;
})();

// The direction a fraction `part` (0 to 1) of the way round, between the table's entries, kept to unit length.
function direction(part) {
  const at = part * 64;
  const i = Math.floor(at);
  const f = at - i;
  const a = COMPASS[i % 64];
  const b = COMPASS[(i + 1) % 64];
  const x = a[0] + (b[0] - a[0]) * f;
  const z = a[1] + (b[1] - a[1]) * f;
  const len = Math.sqrt(x * x + z * z);
  return { x: x / len, z: z / len };
}

// Where a rover is at a moment: along its path and back, once a period.
export function roverAt(m, time) {
  const part = cyclePart(m, time);
  const there = part < 0.5 ? part * 2 : 2 - part * 2;
  const legs = m.path.length - 1;
  const at = there * legs;
  const i = Math.min(legs - 1, Math.floor(at));
  const f = at - i;
  const a = m.path[i];
  const b = m.path[i + 1];
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}

// A spinner's bar at a moment: its two ends (one arm: the pivot and the tip).
// `dir: -1` turns it the other way (a mirrored hole's spinners turn against the original's).
function spinPart(m, time) {
  const u = ((m.dir === -1 ? -1 : 1) * time) / m.period + (m.phase || 0);
  return u - Math.floor(u);
}

export function spinnerAt(m, time) {
  const d = direction(spinPart(m, time));
  const tip = { x: m.x + d.x * m.arm, z: m.z + d.z * m.arm };
  const tail = m.arms === 2 ? { x: m.x - d.x * m.arm, z: m.z - d.z * m.arm } : { x: m.x, z: m.z };
  return { tail, tip, d };
}

const TAU = 6.283185307179586;
// How much of the turntable's own speed a rolling ball on it takes on each tick.
const TURNTABLE_GRIP = 0.05;

// The sine of a small angle (a pendulum's, never past about 50 degrees), by its series: no Math.sin.
function smallSin(a) {
  const a2 = a * a;
  return a * (1 - (a2 / 6) * (1 - (a2 / 20) * (1 - a2 / 42)));
}

// Where a pendulum's bob is at a moment: its centre, seen from above, and how far it moves along x in a tick.
// `axis: "z"` swings it along z instead (a gate across a leg that runs east or west); `dir: -1` starts it the other way.
export function pendulumAt(m, time) {
  const sign = m.dir === -1 ? -1 : 1;
  const across = (t) => sign * m.length * smallSin(m.swing * sway(t / m.period + (m.phase || 0)));
  const now = across(time);
  const step = across(time + 0.016) - now;
  return m.axis === "z" ? { x: m.x, z: m.z + now, along: m.z + now, v: step } : { x: m.x + now, z: m.z, along: m.x + now, v: step };
}

// Keep a rolling ball off the movers, bouncing it and giving it the mover's own push. Returns the mover it hit.
export function collideMovers(mech, ball, time, ballRadius) {
  if (!mech || !mech.movers.length) return null;
  let hit = null;
  for (const m of mech.movers) {
    if (m.kind === "rover") {
      const at = roverAt(m, time);
      const dx = ball.x - at.x;
      const dz = ball.z - at.z;
      const reach = m.radius + ballRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2) || 1;
      const nx = dx / d;
      const nz = dz / d;
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
      // Bounced off like a gnome, and never left slower than the rover is pushing.
      const kick = speed * 0.92 > 0.12 ? speed * 0.92 : 0.12;
      ball.vx = nx * kick;
      ball.vz = nz * kick;
      ball.x = at.x + nx * reach;
      ball.z = at.z + nz * reach;
      hit = m;
      continue;
    }
    if (m.kind === "pendulum") {
      // The bob, from above: a bar across the lane, `half` either side of its centre. It always blocks.
      // Worked in the bob's own frame: `a` along its swing, `b` across it.
      const at = pendulumAt(m, time);
      const alongZ = m.axis === "z";
      const ba = alongZ ? ball.z : ball.x;
      const bb = alongZ ? ball.x : ball.z;
      const va = alongZ ? ball.vz : ball.vx;
      const vb = alongZ ? ball.vx : ball.vz;
      const centreB = alongZ ? m.x : m.z;
      const low = at.along - m.half;
      const high = at.along + m.half;
      const pa = ba < low ? low : ba > high ? high : ba;
      const da = ba - pa;
      const db = bb - centreB;
      const reach = ballRadius + (m.t || 0.25) / 2;
      // Where the ball was a tick ago, across the bob's line: a fast ball can step clean over the bar in one tick, and
      // must still meet it on the side it came from (adversarial review 2026-11-23, finding 5).
      const was = db - vb;
      const crossed = (was > 0 && db <= 0) || (was < 0 && db >= 0);
      const d2 = da * da + db * db;
      if (!(crossed && Math.abs(da) < reach) && d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      let na = d > 1e-9 ? da / d : 0;
      let nb = d > 1e-9 ? db / d : vb > 0 ? -1 : 1;
      if (crossed) {
        // Back on the side it came from.
        na = 0;
        nb = was > 0 ? 1 : -1;
      }
      let nva = va;
      let nvb = vb;
      const into = va * na + vb * nb;
      if (into < 0) {
        nva -= 1.85 * into * na;
        nvb -= 1.85 * into * nb;
      }
      // The swinging bob pushes the ball its own way.
      const push = at.v * na;
      if (push > 0) nva += push * na;
      if (crossed) {
        if (alongZ) {
          ball.x = centreB + nb * reach;
          ball.vx = nvb;
          ball.vz = nva;
        } else {
          ball.z = centreB + nb * reach;
          ball.vx = nva;
          ball.vz = nvb;
        }
        hit = m;
        continue;
      }
      if (alongZ) {
        ball.z = pa + na * reach;
        ball.x = centreB + nb * reach;
        ball.vz = nva;
        ball.vx = nvb;
      } else {
        ball.x = pa + na * reach;
        ball.z = centreB + nb * reach;
        ball.vx = nva;
        ball.vz = nvb;
      }
      hit = m;
      continue;
    }
    // A spinner: the nearest point on its bar.
    const { tail, tip } = spinnerAt(m, time);
    const ex = tip.x - tail.x;
    const ez = tip.z - tail.z;
    const len2 = ex * ex + ez * ez || 1;
    let along = ((ball.x - tail.x) * ex + (ball.z - tail.z) * ez) / len2;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const px = tail.x + ex * along;
    const pz = tail.z + ez * along;
    const dx = ball.x - px;
    const dz = ball.z - pz;
    const reach = ballRadius + (m.t || 0.3) / 2;
    const d2 = dx * dx + dz * dz;
    if (d2 >= reach * reach) continue;
    const d = Math.sqrt(d2);
    const nx = d > 1e-9 ? dx / d : -ez / Math.sqrt(len2);
    const nz = d > 1e-9 ? dz / d : ex / Math.sqrt(len2);
    ball.x = px + nx * reach;
    ball.z = pz + nz * reach;
    // Bounce off the bar, then take on the bar's own speed where it touched (it turns TAU / period a second).
    const into = ball.vx * nx + ball.vz * nz;
    if (into < 0) {
      ball.vx -= 1.85 * into * nx;
      ball.vz -= 1.85 * into * nz;
    }
    const spin = ((m.dir === -1 ? -1 : 1) * TAU * 0.016) / m.period;
    const rx = px - m.x;
    const rz = pz - m.z;
    const pushX = -rz * spin;
    const pushZ = rx * spin;
    const push = pushX * nx + pushZ * nz;
    if (push > 0) {
      ball.vx += push * nx;
      ball.vz += push * nz;
    }
    hit = m;
  }
  return hit;
}

// The friction on the ball where it is: the surface it is on, or the usual. Applies it to the ball's speed.
export function applyFriction(mech, ball, friction) {
  if (mech) {
    for (const s of mech.surfaces) {
      if (!inside(s, ball.x, ball.z)) continue;
      if (s.grain) {
        // Split the speed along and across the grain; each keeps its own share.
        const gx = s.grain.x;
        const gz = s.grain.z;
        const along = ball.vx * gx + ball.vz * gz;
        const ax = gx * along;
        const az = gz * along;
        ball.vx = ax * s.friction + (ball.vx - ax) * s.across;
        ball.vz = az * s.friction + (ball.vz - az) * s.across;
      } else {
        ball.vx *= s.friction;
        ball.vz *= s.friction;
      }
      return;
    }
  }
  ball.vx *= friction;
  ball.vz *= friction;
}

// The drift a drive gives this tick (conveyor, current, gust, pull), added to the ball's speed. A drift of `d`
// metres a tick, added as `d * (1 - friction)` each tick, settles at `d` against the usual friction: so a ball left
// on a conveyor moves at the conveyor's speed.
function driftOf(m, ball, time, friction) {
  if (m.kind === "attractor") {
    // A magnet bends a moving ball's line toward it and never adds speed: it turns the velocity, and friction
    // still brings the ball to rest. Stronger the closer, never more than at half a metre.
    const dx = m.x - ball.x;
    const dz = m.z - ball.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > m.reach * m.reach || d2 < 1e-6) return null;
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
    if (speed < 1e-6) return null;
    const d = Math.sqrt(d2);
    const near = d < 0.5 ? 0.5 : d;
    const strength = (m.pull * (m.reach - d)) / (m.reach * near);
    // The pull's part across the ball's line only; then the speed is put back as it was.
    const ux = ball.vx / speed;
    const uz = ball.vz / speed;
    let px = (dx / d) * strength;
    let pz = (dz / d) * strength;
    const along = px * ux + pz * uz;
    px -= along * ux;
    pz -= along * uz;
    const nx = ball.vx + px;
    const nz = ball.vz + pz;
    const turned = Math.sqrt(nx * nx + nz * nz) || 1;
    return { x: (nx * speed) / turned - ball.vx, z: (nz * speed) / turned - ball.vz };
  }
  if (m.kind === "turntable") {
    // The disc's own speed where the ball is (it turns TAU / period a second).
    // Only a rolling ball is carried: one at rest on the disc stays put.
    const rx = ball.x - m.x;
    const rz = ball.z - m.z;
    if (rx * rx + rz * rz > m.r * m.r) return null;
    if (ball.vx * ball.vx + ball.vz * ball.vz < 1e-6) return null;
    // It grips a rolling ball harder than a conveyor's belt does: the ball is over it for a moment only.
    const spin = ((m.dir === -1 ? -1 : 1) * TAU * 0.016) / m.period;
    return { x: -rz * spin * TURNTABLE_GRIP, z: rx * spin * TURNTABLE_GRIP };
  }
  if (!inside(m, ball.x, ball.z)) return null;
  const keep = 1 - friction;
  if (m.kind === "conveyor") return { x: m.drift.x * keep, z: m.drift.z * keep };
  if (m.kind === "current") {
    const s = sway(time / m.period + (m.phase || 0));
    return { x: m.drift.x * s * keep, z: m.drift.z * s * keep };
  }
  if (m.kind === "wind") {
    if (!isOn(m, time)) return null;
    return { x: m.drift.x * keep, z: m.drift.z * keep };
  }
  return null;
}

// Every drive on the ball, added to its speed. Returns true if any acted (a ball being carried cannot come to rest).
export function applyDrives(mech, ball, time, friction) {
  if (!mech) return false;
  let acted = false;
  for (const m of mech.drives) {
    const d = driftOf(m, ball, time, friction);
    if (!d) continue;
    ball.vx += d.x;
    ball.vz += d.z;
    acted = true;
  }
  return acted;
}

// A gust on a ball in the air.
export function applyWindInAir(mech, ball, time, friction) {
  if (!mech) return;
  for (const m of mech.winds) {
    const d = driftOf(m, ball, time, friction);
    if (!d) continue;
    ball.vx += d.x;
    ball.vz += d.z;
  }
}

// Is anything carrying the ball where it rests? (A ball on a running conveyor is not at rest.)
export function isCarried(mech, ball, time) {
  if (!mech) return false;
  for (const m of mech.drives) {
    if (m.kind === "attractor" || m.kind === "turntable") continue;
    if (!inside(m, ball.x, ball.z)) continue;
    if (m.kind === "wind" && !isOn(m, time)) continue;
    return true;
  }
  return false;
}

// A launcher erupting under a rolling ball: returns the launcher, having thrown the ball, or null.
export function launch(mech, ball, time, airTicks) {
  if (!mech) return null;
  for (const m of mech.launchers) {
    const dx = ball.x - m.x;
    const dz = ball.z - m.z;
    if (dx * dx + dz * dz >= m.r * m.r) continue;
    if (!isOn(m, time)) continue;
    ball.vx = m.throw.x;
    ball.vz = m.throw.z;
    ball.air = m.air || airTicks;
    return m;
  }
  return null;
}

// How long a hole's slowest timed mechanism takes to come round, in ticks (the robot starts its rounds anywhere
// in it, and waits up to most of it for the right moment).
export function mechanismCycleTicks(hole) {
  let longest = 0;
  const periods = [];
  for (const m of hole.mechanisms || []) if (m.period) periods.push(m.period);
  for (const w of [...(hole.walls || []), ...(hole.water || [])]) if (w.timed?.period) periods.push(w.timed.period);
  for (const p of periods) longest = Math.max(longest, p / 0.016);
  return Math.ceil(longest);
}

// Does the hole have anything a player waits for?
export function hasTimed(hole) {
  return (hole.mechanisms || []).some((m) => m.period) || [...(hole.walls || []), ...(hole.water || [])].some((w) => w.timed?.period);
}
