// The course a hole is played on: its pads of turf, and the edges round them. Pure arithmetic, no three.js, shared
// by the physics, the robot (caddie.js) and the drawing (engine.js). docs/course-pieces.md explains the design.
//
//   pads   [{ id, x, z, w, d, y, tilt, dir }]   turf rectangles (centre and size), joined edge to edge
//            y      the surface's height at the pad's centre, in metres (0 is the ground)
//            tilt   {x, z}: rise per metre along each axis; a ball rolls toward the low side
//            dir    "n" | "e" | "s" | "w": the way play runs across it (n is toward -z, as the tee-to-cup default)
//   pipes  [{ in: {x, z}, out: {x, z}, dir: {x, z}, delay }]   one-way: in at the mouth, out at the exit
//          generator version 4 adds, both optional:
//          timed { period, share, phase? }   the mouth takes a ball only while open (the frog's mouth)
//          gate, back                        a ball slower than `gate` is turned away and rolls back out of the
//                                            mouth keeping `back` of its speed (the loop-de-loop)
//
// A hole with no pads is the old kind: one rectangle, `width` x `length`, centred on the origin. The physics keeps
// its old code for those, so every hole made before pads existed plays exactly as it always did.
//
// Like the physics, only + - * / are used on positions, so every browser agrees to the last bit. Pad positions
// are meant to sit on a 0.25 m grid, so the sides of neighbouring pads meet exactly.

// How close two numbers must be to count as the same position or height.
const SAME = 1e-6;
const HEIGHT_MATCH = 0.01;

export const hasPads = (hole) => Array.isArray(hole?.pads) && hole.pads.length > 0;

// A pad, with defaults filled in and its bounds worked out.
function padOf(raw, index) {
  const w = Number(raw.w) || 0;
  const d = Number(raw.d) || 0;
  const tilt = raw.tilt && (raw.tilt.x || raw.tilt.z) ? { x: Number(raw.tilt.x) || 0, z: Number(raw.tilt.z) || 0 } : null;
  return {
    id: raw.id || `pad-${index}`,
    x: Number(raw.x) || 0,
    z: Number(raw.z) || 0,
    w,
    d,
    y: Number(raw.y) || 0,
    tilt,
    dir: raw.dir || "n",
    minX: raw.x - w / 2,
    maxX: raw.x + w / 2,
    minZ: raw.z - d / 2,
    maxZ: raw.z + d / 2,
  };
}

// The surface's height on a pad at (x, z).
export function heightOn(pad, x, z) {
  if (!pad.tilt) return pad.y;
  return pad.y + pad.tilt.x * (x - pad.x) + pad.tilt.z * (z - pad.z);
}

// The pad under (x, z), or null. Sides count as inside; the first pad listed wins where two meet.
export function padAt(course, x, z) {
  for (const pad of course.pads) {
    if (x >= pad.minX - SAME && x <= pad.maxX + SAME && z >= pad.minZ - SAME && z <= pad.maxZ + SAME) return pad;
  }
  return null;
}

// The four sides of a pad, each a segment along one axis at a fixed coordinate, with the outward normal.
//   axis "x": the side runs along x, at z = at; axis "z": along z, at x = at
function sidesOf(pad) {
  return [
    { pad, axis: "x", at: pad.minZ, from: pad.minX, to: pad.maxX, nx: 0, nz: -1 },
    { pad, axis: "x", at: pad.maxZ, from: pad.minX, to: pad.maxX, nx: 0, nz: 1 },
    { pad, axis: "z", at: pad.minX, from: pad.minZ, to: pad.maxZ, nx: -1, nz: 0 },
    { pad, axis: "z", at: pad.maxX, from: pad.minZ, to: pad.maxZ, nx: 1, nz: 0 },
  ];
}

const pointOn = (side, t) => (side.axis === "x" ? { x: t, z: side.at } : { x: side.at, z: t });

// Do two pads meet smoothly along this stretch of a shared side: is the turf the same height at both ends?
function joins(side, other, from, to) {
  for (const t of [from, to]) {
    const p = pointOn(side, t);
    if (Math.abs(heightOn(side.pad, p.x, p.z) - heightOn(other.pad, p.x, p.z)) > HEIGHT_MATCH) return false;
  }
  return true;
}

// Every stretch of a pad's side that the ball cannot roll across: not shared with a neighbour, or shared with one
// at a different height. These are the course's edges, and they stop a ball in the air as well as on the ground.
//   [{ x1, z1, x2, z2, nx, nz, step }]   (nx, nz) points off the turf; step: a neighbour is there, at another height
export function deriveEdges(pads) {
  const sides = pads.flatMap(sidesOf);
  const edges = [];
  for (const side of sides) {
    // The stretches of this side covered by a neighbour's opposite side, and whether each joins smoothly.
    const covered = [];
    for (const other of sides) {
      if (other.pad === side.pad || other.axis !== side.axis) continue;
      if (Math.abs(other.at - side.at) > SAME) continue;
      // Opposite sides only: one faces each way.
      if (other.nx !== -side.nx || other.nz !== -side.nz) continue;
      const from = Math.max(side.from, other.from);
      const to = Math.min(side.to, other.to);
      if (to - from <= SAME) continue;
      covered.push({ from, to, smooth: joins(side, other, from, to) });
    }
    covered.sort((a, b) => a.from - b.from);
    // Walk the side: open stretches and stepped stretches become edges; smooth ones do not.
    let cursor = side.from;
    const emit = (from, to, step) => {
      if (to - from <= SAME) return;
      const a = pointOn(side, from);
      const b = pointOn(side, to);
      edges.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z, nx: side.nx, nz: side.nz, step });
    };
    for (const stretch of covered) {
      if (stretch.from > cursor) emit(cursor, stretch.from, false);
      if (!stretch.smooth) emit(Math.max(cursor, stretch.from), stretch.to, true);
      cursor = Math.max(cursor, stretch.to);
    }
    emit(cursor, side.to, false);
  }
  // A step is seen from both pads; keep it once (from the higher pad, whose retaining wall it is).
  return edges.filter((edge) => !edge.step || !edges.some((other) => other !== edge && other.step && sameSegment(edge, other) && higherFirst(other, edge, pads)));
}

const sameSegment = (a, b) =>
  (Math.abs(a.x1 - b.x1) < SAME && Math.abs(a.z1 - b.z1) < SAME && Math.abs(a.x2 - b.x2) < SAME && Math.abs(a.z2 - b.z2) < SAME) ||
  (Math.abs(a.x1 - b.x2) < SAME && Math.abs(a.z1 - b.z2) < SAME && Math.abs(a.x2 - b.x1) < SAME && Math.abs(a.z2 - b.z1) < SAME);

// Of two copies of a step, which to keep: the one belonging to the pad that is higher at the step's middle.
function higherFirst(a, b, pads) {
  const mx = (a.x1 + a.x2) / 2;
  const mz = (a.z1 + a.z2) / 2;
  // Each copy's own pad is just inside it, against its normal.
  const own = (edge) => padAt({ pads }, mx - edge.nx * 0.01, mz - edge.nz * 0.01);
  const ha = own(a) ? heightOn(own(a), mx, mz) : 0;
  const hb = own(b) ? heightOn(own(b), mx, mz) : 0;
  return ha > hb || (ha === hb && pads.indexOf(own(a)) < pads.indexOf(own(b)));
}

// The course of a hole, worked out once per hole object: its pads (one covering the whole lane, for a hole
// without pads), edges, pipes and bounds.
const courses = new WeakMap();
export function courseOf(hole) {
  if (hole && typeof hole === "object" && courses.has(hole)) return courses.get(hole);
  const shaped = hasPads(hole);
  const pads = shaped ? hole.pads.map(padOf) : [padOf({ x: 0, z: 0, w: hole.width, d: hole.length }, 0)];
  const course = {
    shaped,
    pads,
    edges: shaped ? deriveEdges(pads) : [],
    pipes: (hole.pipes || []).map(pipeOf),
    tilted: pads.some((pad) => pad.tilt),
    minX: Math.min(...pads.map((pad) => pad.minX)),
    maxX: Math.max(...pads.map((pad) => pad.maxX)),
    minZ: Math.min(...pads.map((pad) => pad.minZ)),
    maxZ: Math.max(...pads.map((pad) => pad.maxZ)),
  };
  if (hole && typeof hole === "object") courses.set(hole, course);
  return course;
}

function pipeOf(raw) {
  const dx = Number(raw.dir?.x) || 0;
  const dz = Number(raw.dir?.z) || 0;
  const length = Math.sqrt(dx * dx + dz * dz) || 1;
  return {
    in: { x: Number(raw.in?.x) || 0, z: Number(raw.in?.z) || 0 },
    out: { x: Number(raw.out?.x) || 0, z: Number(raw.out?.z) || 0 },
    dir: { x: dx / length, z: dz / length },
    delay: Math.max(1, Math.floor(Number(raw.delay) || 40)),
    ...(raw.timed && raw.timed.period > 0 ? { timed: raw.timed } : {}),
    ...(Number(raw.gate) > 0 ? { gate: Number(raw.gate), back: Number(raw.back) > 0 ? Number(raw.back) : 0.6 } : {}),
  };
}

// Is (x, z) on the turf, at least `margin` in from every edge? (The robot's map, and the generator's.)
export function onCourse(course, x, z, margin) {
  if (!padAt(course, x, z)) return false;
  for (const edge of course.edges) {
    if (distanceToSegment(x, z, edge) < margin) return false;
  }
  return true;
}

export function distanceToSegment(x, z, s) {
  const ex = s.x2 - s.x1;
  const ez = s.z2 - s.z1;
  const len2 = ex * ex + ez * ez;
  let along = len2 > 0 ? ((x - s.x1) * ex + (z - s.z1) * ez) / len2 : 0;
  along = along < 0 ? 0 : along > 1 ? 1 : along;
  const dx = x - (s.x1 + ex * along);
  const dz = z - (s.z1 + ez * along);
  return Math.sqrt(dx * dx + dz * dz);
}

// The bounding box of a list of pads, as the hole's width and length and the offset of its centre. The generator
// centres a shaped hole on the origin with this, so `width` and `length` keep meaning what they always have.
export function boundsOf(pads) {
  const list = pads.map(padOf);
  const minX = Math.min(...list.map((pad) => pad.minX));
  const maxX = Math.max(...list.map((pad) => pad.maxX));
  const minZ = Math.min(...list.map((pad) => pad.minZ));
  const maxZ = Math.max(...list.map((pad) => pad.maxZ));
  return { width: maxX - minX, length: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}
