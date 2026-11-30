// The outline of a district's lagoon as it is drawn: one smooth edge round all its pools, rather than the pools'
// circles one over another. PURE (no three.js), so tests can check it against where citizens walk.
//
// The pools (`lagoon.lobes`) stay the truth for everything else: walking, the shore margin, placing things. The
// drawn edge is the pools joined with a smooth minimum (the notches between two pools fill in a little), given a
// slow wobble of its own (seeded by the district, so it is the same every visit), traced, and then eased along its
// length so the bumps of each pool soften too. `lagoon.edge: "built"` (a harbour basin, a canal) keeps the join and
// the easing but no wobble, so built water stays tidy.
//
// How far the drawn edge may go past the pools: a little under the shore margin (EDGE_REACH), checked by
// tests/lagoon-shape.test.js for every district, so the water never reaches where a citizen stands.

// The smooth minimum's reach (metres): the deepest a notch between two pools fills is a quarter of it.
export const JOIN = 1.4;
// The wobble's greatest size (metres), for natural water.
export const WOBBLE = 0.24;
// How far the eased edge is averaged along its length (metres either side).
export const EASE = 1.1;
// The traced grid's step (metres).
export const STEP = 0.2;
// The furthest the drawn water may reach past the pools (metres), under the shore margin of 0.7.
export const EDGE_REACH = 0.6;

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function seeded(seed) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
}

// Polynomial smooth minimum (k the reach).
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

// Pools that touch or overlap, in groups: only pools in one group are joined smoothly, so a dry gap between two
// runs of water (the Canton's canal under each footbridge) stays dry.
function groups(lobes) {
  const of = lobes.map((_, i) => i);
  const find = (i) => (of[i] === i ? i : (of[i] = find(of[i])));
  for (let i = 0; i < lobes.length; i++) {
    for (let j = i + 1; j < lobes.length; j++) {
      const a = lobes[i];
      const b = lobes[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) <= a.r + b.r) of[find(i)] = find(j);
    }
  }
  const out = new Map();
  lobes.forEach((lobe, i) => {
    const k = find(i);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(lobe);
  });
  return [...out.values()];
}

// The field whose zero is the drawn edge: negative in the water.
export function lagoonField(district) {
  const sets = groups(district.lagoon?.lobes || []);
  const built = district.lagoon?.edge === "built";
  const rand = seeded(hash(String(district.id || "lagoon")));
  // Three slow waves whose sizes add up to WOBBLE at most.
  const waves = built ? [] : [0.5, 0.3, 0.2].map((share, i) => ({ fx: (0.25 + rand() * 0.3) * (i + 1), fz: (0.25 + rand() * 0.3) * (i + 1), p: rand() * Math.PI * 2, q: rand() * Math.PI * 2, a: WOBBLE * share }));
  return (x, z) => {
    let d = Infinity;
    for (const set of sets) {
      let own = Infinity;
      for (const l of set) {
        const e = Math.hypot(x - l.x, z - l.z) - l.r;
        own = own === Infinity ? e : smin(own, e, JOIN);
      }
      d = Math.min(d, own);
    }
    let w = 0;
    for (const v of waves) w += v.a * Math.sin(x * v.fx + v.p) * Math.cos(z * v.fz + v.q);
    return d + w;
  };
}

// The field sampled once on a grid (`box` padded for the widest level), shared by every level traced from it.
function sample(field, box) {
  const nx = Math.ceil((box.maxX - box.minX) / STEP) + 1;
  const nz = Math.ceil((box.maxZ - box.minZ) / STEP) + 1;
  const values = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) values[j * nx + i] = field(box.minX + i * STEP, box.minZ + j * STEP);
  return { box, nx, nz, values };
}

// Marching squares over the sampled field at `level`: closed loops of { x, z }.
function trace({ box, nx, nz, values }, level) {
  const at = (i, j) => values[j * nx + i] - level;
  // Edges keyed by cell edge; each segment joins two edge points.
  const point = (i0, j0, i1, j1) => {
    const a = at(i0, j0);
    const b = at(i1, j1);
    const t = a / (a - b);
    return { x: box.minX + (i0 + (i1 - i0) * t) * STEP, z: box.minZ + (j0 + (j1 - j0) * t) * STEP };
  };
  const key = (i0, j0, i1, j1) => (i0 < i1 || (i0 === i1 && j0 < j1) ? `${i0},${j0},${i1},${j1}` : `${i1},${j1},${i0},${j0}`);
  const next = new Map();
  const where = new Map();
  for (let j = 0; j + 1 < nz; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const inside = c.map(([a, b]) => at(a, b) < 0);
      const cross = [];
      for (let e = 0; e < 4; e++) {
        const [a, b] = [c[e], c[(e + 1) % 4]];
        if (inside[e] !== inside[(e + 1) % 4]) cross.push(key(a[0], a[1], b[0], b[1])), where.set(key(a[0], a[1], b[0], b[1]), point(a[0], a[1], b[0], b[1]));
      }
      // Pair the crossings (edges 0-3: the cell's sides in turn). In a saddle (four), the cell's middle value
      // says which two opposite corners are joined through it: the other two are cut off, each by the pair of
      // sides that meet at it (corner 1 by sides 0 and 1, corner 3 by 2 and 3; corner 0 by 3 and 0, corner 2 by 1
      // and 2).
      const pairs = [];
      if (cross.length === 2) pairs.push([cross[0], cross[1]]);
      else if (cross.length === 4) {
        const mid = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 < 0;
        if (mid === inside[0]) pairs.push([cross[0], cross[1]], [cross[2], cross[3]]);
        else pairs.push([cross[3], cross[0]], [cross[1], cross[2]]);
      }
      for (const [a, b] of pairs) {
        if (!next.has(a)) next.set(a, []);
        if (!next.has(b)) next.set(b, []);
        next.get(a).push(b);
        next.get(b).push(a);
      }
    }
  }
  const loops = [];
  const seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let prev = null;
    let here = start;
    while (here && !seen.has(here)) {
      seen.add(here);
      loop.push(where.get(here));
      const ways = next.get(here) || [];
      const go = ways.find((k) => k !== prev && !seen.has(k));
      prev = here;
      here = go;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

// Even spacing, then a running average along the loop (EASE metres either side).
function ease(loop, spacing = 0.25) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let t = carry;
    while (t < len) {
      out.push({ x: a.x + ((b.x - a.x) * t) / len, z: a.z + ((b.z - a.z) * t) / len });
      t += spacing;
    }
    carry = t - len;
  }
  const n = out.length;
  const w = Math.max(1, Math.round(EASE / spacing));
  if (n < 2 * w + 3) return out;
  return out.map((_, i) => {
    let x = 0;
    let z = 0;
    for (let k = -w; k <= w; k++) {
      const p = out[(i + k + n) % n];
      x += p.x;
      z += p.z;
    }
    return { x: x / (2 * w + 1), z: z / (2 * w + 1) };
  });
}

export function area(loop) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i];
    const q = loop[(i + 1) % loop.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
}

export function insideLoop(loop, x, z) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i];
    const b = loop[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// The drawn outline at `level` metres out from the edge: [{ outer: [{x,z}], holes: [[{x,z}]] }]. The field is
// sampled once per district (padded for its widest level, the wet edge) and each level cached, since every visit
// draws the same.
const grids = new Map();
const cache = new Map();
export function lagoonOutline(district, level = 0) {
  const lobes = district.lagoon?.lobes || [];
  if (!lobes.length) return [];
  const id = `${district.id}|${district.lagoon.edge || ""}|${lobes.map((l) => `${l.x},${l.z},${l.r}`).join(";")}`;
  if (cache.has(`${id}|${level}`)) return cache.get(`${id}|${level}`);
  if (!grids.has(id)) {
    const pad = Math.max(level, district.shoreMargin || 0) + JOIN + 1;
    const box = {
      minX: Math.min(...lobes.map((l) => l.x - l.r)) - pad,
      maxX: Math.max(...lobes.map((l) => l.x + l.r)) + pad,
      minZ: Math.min(...lobes.map((l) => l.z - l.r)) - pad,
      maxZ: Math.max(...lobes.map((l) => l.z + l.r)) + pad,
    };
    grids.set(id, sample(lagoonField(district), box));
  }
  const loops = trace(grids.get(id), level).map((loop) => ease(loop));
  loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const shapes = [];
  for (const loop of loops) {
    const owner = shapes.find((s) => insideLoop(s.outer, loop[0].x, loop[0].z) && !s.holes.some((h) => insideLoop(h, loop[0].x, loop[0].z)));
    if (owner) owner.holes.push(area(loop) > 0 ? loop : [...loop].reverse());
    else shapes.push({ outer: area(loop) > 0 ? [...loop].reverse() : loop, holes: [] });
  }
  cache.set(`${id}|${level}`, shapes);
  return shapes;
}

// Whether a point is in the drawn water (at `level`).
export function inDrawnWater(district, x, z, level = 0) {
  return lagoonOutline(district, level).some((s) => insideLoop(s.outer, x, z) && !s.holes.some((h) => insideLoop(h, x, z)));
}
