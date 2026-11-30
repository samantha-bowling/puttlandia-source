// The hero hazards of generator version 4 (docs/models/hazards-holes-handoff.md; the owner's canvas "Puttlandia v4 Holes").
// Each is built from the physics' existing parts, so the robot rates it with the same rules as everything else:
//
//   drawbridge  a castle astride the lane with a moat in front. While the bridge is down the strip under it is dry
//               and the tunnel is open; while it is up the strip is water and the gate is a wall. The rest of the moat
//               is always water, except a dry edge on one side (the safe way round)
//   frog        a frog whose mouth opens for part of each cycle: open, a ball at the tongue is swallowed into a pipe
//               that comes out at `exit`; shut, the lips are a wall
//   tunnels     a façade across the lane with three doors, each a pipe to its own fixed `exits[i]`
//   pendulum    a clock's bob swinging across a gate between two posts; it always blocks
//   loop        a loop-de-loop: a pipe with a speed gate. Fast enough, round and out of the far side; too slow, back out
//   turntable   a disc that carries a rolling ball round
//
// A hazard is written in its own frame: centred on (0, 0), its front toward +z (the tee), play running toward -z.
// `dir` turns it to face a leg running n (toward -z, the default), s, e or w, by exact quarter turns. The model is drawn
// at the same place and turn (src/game/hole/devices.js); every size here is the model's own (models/hazards/README.md),
// placed 1:1.
//
// `buildHazard(spec)` returns the parts to add to the hole: { walls, blocks, water, pipes, mechanisms }. Nothing here
// uses Math.sin, Math.cos or random numbers: the generator chooses every number and passes it in.

export const HAZARD_KINDS = ["drawbridge", "frog", "tunnels", "pendulum", "loop", "turntable"];

// The models' measured footprints (three.js 0.180.0, default params), for the generator's placing.
export const HAZARD_SIZE = {
  drawbridge: { w: 3.98, d: 1.76 },
  frog: { w: 3.34, d: 3.24 },
  tunnels: { w: 6.62, d: 1.5 },
  pendulum: { w: 7.92, d: 1.03 },
  loop: { w: 3.42, d: 4.4 },
  turntable: { w: 4.2, d: 4.2 },
};

// Turning the hazard's frame onto the hole: exact, with no trigonometry.
function turner(spec) {
  const ox = Number(spec.x) || 0;
  const oz = Number(spec.z) || 0;
  switch (spec.dir) {
    case "s":
      return { at: (x, z) => ({ x: ox - x, z: oz - z }), way: (x, z) => ({ x: -x, z: -z }), swap: false };
    case "e":
      return { at: (x, z) => ({ x: ox - z, z: oz + x }), way: (x, z) => ({ x: -z, z: x }), swap: true };
    case "w":
      return { at: (x, z) => ({ x: ox + z, z: oz - x }), way: (x, z) => ({ x: z, z: -x }), swap: true };
    default:
      return { at: (x, z) => ({ x: ox + x, z: oz + z }), way: (x, z) => ({ x, z }), swap: false };
  }
}

// To the centimetre, like everything else stored, so a mirrored hole is exactly the original turned.
const round = (n) => Math.round(n * 100) / 100;

// The tag on the parts a hazard's model stands over (its body, its gate), so the engine can hide those stand-ins once
// the model arrives (src/game/hole/heroes.js). Physics never reads it.
export const hazardTag = (spec) => `${round(Number(spec.x) || 0)},${round(Number(spec.z) || 0)}`;

function parts(spec) {
  const t = turner(spec);
  const tag = hazardTag(spec);
  const out = { walls: [], blocks: [], water: [], pipes: [], mechanisms: [] };
  const rect = (x0, x1, z0, z1, extra) => {
    const c = t.at((x0 + x1) / 2, (z0 + z1) / 2);
    const w = Math.abs(x1 - x0);
    const d = Math.abs(z1 - z0);
    return { x: round(c.x), z: round(c.z), w: round(t.swap ? d : w), d: round(t.swap ? w : d), ...(extra || {}) };
  };
  return {
    t,
    out,
    block: (x0, x1, z0, z1) => out.blocks.push(rect(x0, x1, z0, z1, { hz: tag })),
    filler: (x0, x1, z0, z1) => out.blocks.push(rect(x0, x1, z0, z1)),
    pond: (x0, x1, z0, z1, timed) => out.water.push(rect(x0, x1, z0, z1, timed ? { timed } : undefined)),
    wall: (x0, z0, x1, z1, timed) => {
      const a = t.at(x0, z0);
      const b = t.at(x1, z1);
      out.walls.push({ x1: round(a.x), z1: round(a.z), x2: round(b.x), z2: round(b.z), ...(timed ? { timed } : {}), hz: tag });
    },
    pipe: (inX, inZ, exit, extra) => {
      const a = t.at(inX, inZ);
      out.pipes.push({ in: { x: round(a.x), z: round(a.z) }, out: { x: exit.x, z: exit.z }, dir: exit.dir, ...(extra || {}), hz: tag });
    },
  };
}

// Everything a hazard needs, its half-width across the lane (`lane`: the lane's width there, to wall the hazard in).
export function buildHazard(spec) {
  const { t, out, block, filler, pond, wall, pipe } = parts(spec);
  const lane = Number(spec.lane) || 6.5;
  const half = lane / 2;
  // Fill the lane from a hazard's outer edge to the lane's side, so nothing slips round its ends.
  const fill = (edge, z0, z1) => {
    if (half - edge > 0.05) {
      filler(-half, -edge, z0, z1);
      filler(edge, half, z0, z1);
    }
  };
  switch (spec.kind) {
    case "drawbridge": {
      // `down`: the share of each period the bridge is down. While it is up, a gate stands across the near end of the
      // bridge's strip (where the lowered deck meets the bank, the moat's tee side), so nothing can start across. The
      // strip itself is always dry: a ball already on the deck when the bridge rises rolls on through the castle (no
      // ball can be caught in water it cannot leave; adversarial review 2026-11-23, finding 1).
      const up = { period: spec.period, share: round(1 - spec.down), phase: spec.phase || 0 };
      const gap = 0.75;
      const castle = 1.99;
      block(-castle, -gap, -0.88, 0.88);
      block(gap, castle, -0.88, 0.88);
      const moat = Number(spec.moat) || 2.1;
      const z0 = 0.88;
      const z1 = 0.88 + moat;
      wall(-gap, z1, gap, z1, up);
      // The dry edge: `dry` metres of turf left at one side (`side` -1 left, 1 right), the safe way round.
      const dry = Number(spec.dry) || 0;
      const left = spec.side === -1 ? -half + dry : -half;
      const right = spec.side === -1 ? half : half - dry;
      if (-gap - left > 0.05) pond(left, -gap, z0, z1);
      if (right - gap > 0.05) pond(gap, right, z0, z1);
      break;
    }
    case "frog": {
      const open = round(spec.open);
      const shut = { period: spec.period, share: round(1 - open), phase: spec.phase || 0 };
      const mouth = 0.6;
      block(-1.67, 1.67, -1.53, 0.4);
      block(-1.67, -mouth, 0.4, 1.0);
      block(mouth, 1.67, 0.4, 1.0);
      wall(-mouth, 1.0, mouth, 1.0, shut);
      // Open exactly when the lips are not there.
      pipe(0, 0.75, spec.exit, { timed: { period: spec.period, share: open, phase: round(((spec.phase || 0) + open) % 1) }, delay: spec.delay || 45 });
      // No filler: the way round the frog is the long way (a pair of frogs fills the lane between them).
      break;
    }
    case "tunnels": {
      const span = Number(spec.span) || 6;
      const step = (1.95 * span) / 6;
      const outer = span / 2 + 0.31;
      const door = 0.5;
      const doors = [-step, 0, step];
      let from = -outer;
      for (const x of doors) {
        block(from, x - door, -0.72, 0.78);
        block(x - door, x + door, -0.72, -0.25);
        from = x + door;
      }
      block(from, outer, -0.72, 0.78);
      doors.forEach((x, i) => pipe(x, 0.15, spec.exits[i], { delay: spec.delay || 40 }));
      fill(outer, -0.72, 0.78);
      break;
    }
    case "pendulum": {
      const span = Number(spec.span) || 6.4;
      const inner = span / 2;
      block(-inner - 0.36, -inner, -0.25, 0.25);
      block(inner, inner + 0.36, -0.25, 0.25);
      fill(inner + 0.36, -0.25, 0.25);
      const c = t.at(0, 0);
      out.mechanisms.push({
        kind: "pendulum",
        x: round(c.x),
        z: round(c.z),
        length: 3.55,
        swing: 0.698,
        half: 0.65,
        t: 0.25,
        period: spec.period,
        ...(spec.phase ? { phase: spec.phase } : {}),
        ...(t.swap ? { axis: "z" } : {}),
        ...(spec.dir === "s" || spec.dir === "w" ? { dir: -1 } : {}),
      });
      break;
    }
    case "loop": {
      block(-1.71, 1.71, -1.75, 1.75);
      const exit = t.at(0.7, -2.2);
      const way = t.way(0, -1);
      pipe(-0.7, 2.2, { x: round(exit.x), z: round(exit.z), dir: way }, { gate: spec.gate, back: spec.back || 0.6, delay: spec.delay || 50 });
      break;
    }
    case "turntable": {
      const c = t.at(0, 0);
      out.mechanisms.push({ kind: "turntable", x: round(c.x), z: round(c.z), r: 2.1, period: spec.period, ...(spec.spin === -1 ? { dir: -1 } : {}) });
      break;
    }
    default:
      break;
  }
  return out;
}

// Add a hazard's parts to a hole (a new object; the hole is not changed). The hazard itself is listed in
// `hole.hazards` for drawing.
export function withHazard(hole, spec) {
  const add = buildHazard(spec);
  return {
    ...hole,
    walls: [...(hole.walls || []), ...add.walls],
    blocks: [...(hole.blocks || []), ...add.blocks],
    water: [...(hole.water || []), ...add.water],
    pipes: [...(hole.pipes || []), ...add.pipes],
    mechanisms: [...(hole.mechanisms || []), ...add.mechanisms],
    hazards: [...(hole.hazards || []), spec],
  };
}
