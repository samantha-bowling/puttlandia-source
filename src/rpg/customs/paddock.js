// The Song for the Cows on the Dairy's own paddock (Ministry Permits step 3.10, Sam's third option): during the song
// each cow walks from her grazing place toward the paddock's far gate as far as she has come; when the gate latches,
// the cows hop the fence in slow moon bounds and amble across to the milking green, any still out sung in behind them.
// PURE: points in, points out ({ x, z }, metres; `face` in radians, the creature's own turn, `lift` in metres).

export const GATE_OUT = 3.8; // the far gate, metres from the herd's middle toward the green (inside the fence, 5.5 out)
export const SPREAD = 1.7; // metres between the cows, side by side, at the gate and on the green
export const WALK = 3.2; // metres a second, ambling (the moon's light step)
export const HOP = 1.5; // seconds a fence hop takes
export const HOP_HIGH = 1.3; // metres at the top of the hop
export const HOP_LONG = 3; // metres it carries them, over the fence
export const STAGGER = 0.45; // seconds between one cow and the next
export const STRAGGLER = 2.4; // seconds before a cow still out sets off (the Singer sings her in)
export const HOLD = 1.2; // seconds on the green before the verdict

const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, z: a.z + b.z * k });
const len = (v) => Math.hypot(v.x, v.z);
// The creature's turn to face along `v` (its model looks along +x).
export const faceAlong = (v) => Math.atan2(v.x, v.z) - Math.PI / 2;

// The paddock's lay: the herd's middle, the way to the green, the far gate and where each cow stands at it and on the
// green. `homes`: [{ x, z }] in herd order; `green`: { x, z }.
export function layOf(homes, green) {
  const c = { x: homes.reduce((s, h) => s + h.x, 0) / homes.length, z: homes.reduce((s, h) => s + h.z, 0) / homes.length };
  const d = sub(green, c);
  const n = len(d) || 1;
  const v = { x: d.x / n, z: d.z / n };
  const side = { x: -v.z, z: v.x };
  const gate = add(c, v, GATE_OUT);
  const offset = (i) => (i - (homes.length - 1) / 2) * SPREAD;
  return {
    middle: c,
    v,
    gate,
    gates: homes.map((_, i) => add(gate, side, offset(i))),
    greens: homes.map((_, i) => add(add(green, v, -1), side, offset(i))),
  };
}

// Where a cow stands during the song: `progress` 0 (grazing) to 1 (at the gate), with a small step's bob.
export function songSpot(home, gate, progress, t = 0, calm = false) {
  const f = Math.max(0, Math.min(1, progress));
  const way = sub(gate, home);
  const moving = f > 0.01 && f < 0.99;
  return {
    x: home.x + way.x * f,
    z: home.z + way.z * f,
    face: f > 0.01 ? faceAlong(way) : null,
    lift: moving && !calm ? Math.abs(Math.sin(t * 5)) * 0.12 : 0,
  };
}

// The walk home, per cow: from where she stands to her gate place (if not there), the hop, then the green.
// `at`: where each stands; `out`: whether each is still out (sung in, so she sets off later). Returns
// { legs: [[leg, ...] per cow], length } where a leg is { from, to, t0, t1, hop }.
export function walkPlan(lay, at, out) {
  let length = 0;
  let order = 0;
  const legs = at.map((spot, i) => {
    let t = out[i] ? STRAGGLER + i * STAGGER : order++ * STAGGER;
    const cow = [];
    const walk = (from, to) => {
      const d = len(sub(to, from));
      if (d < 0.05) return to;
      cow.push({ from, to, t0: t, t1: t + d / WALK, hop: false });
      t += d / WALK;
      return to;
    };
    let here = walk({ x: spot.x, z: spot.z }, lay.gates[i]);
    const over = add(here, lay.v, HOP_LONG);
    cow.push({ from: here, to: over, t0: t, t1: t + HOP, hop: true });
    t += HOP;
    here = walk(over, lay.greens[i]);
    length = Math.max(length, t);
    return cow;
  });
  return { legs, length: length + HOLD };
}

// Where a cow is `t` seconds into the walk home ({ x, z, face, lift }).
export function planAt(cow, t, calm = false) {
  if (!cow.length) return null;
  const leg = cow.find((l) => t < l.t1) || cow[cow.length - 1];
  const u = Math.max(0, Math.min(1, (t - leg.t0) / (leg.t1 - leg.t0 || 1)));
  const way = sub(leg.to, leg.from);
  const moving = t >= leg.t0 && t < leg.t1;
  const lift = leg.hop ? HOP_HIGH * Math.sin(Math.PI * u) : moving && !calm ? Math.abs(Math.sin(t * 5)) * 0.12 : 0;
  return { x: leg.from.x + way.x * u, z: leg.from.z + way.z * u, face: faceAlong(way), lift };
}
