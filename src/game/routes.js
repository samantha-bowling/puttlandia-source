// The route grower: a hole's shape, grown from the seed by rule. Nothing here is drawn by hand.
// docs/course-pieces.md, section 6. PURE: no three.js, no physics; only + - * / on positions.
//
// A route is laid on a coarse plan of PLOTS, square, one lane wide (`size` metres). It starts at the tee's plot
// heading up the screen (north, toward -z) and is laid one LEG at a time: straight for a few plots, then a turn
// left or right. Rules every route obeys:
//   - it never crosses itself, and no plot touches another except the ones before and after it (a turn's two
//     neighbours meet only at a corner), so there is always ground between legs for a set piece
//   - it fits the size limit, in plots
// On top of the walk, the seed may add:
//   climb     one plot of a leg becomes a slope, and everything after it is higher (or lower)
//   sidehill  the first leg is tilted across its line, gently
//   pipe      a mouth on one leg, its exit on a later one
//   fork      a detour round a plot of ground on a straight leg: the long dry way beside the short wet one
// The finished route becomes pads (src/game/course.js) and sections (one per leg, plus the detour).
//
// A classifier then names the shape (`classifyRoute`): the names on the mockup sheet are what the grower makes,
// not what it is told to make.
import { createSeededRng } from "@/game/rng";

// Directions on the plan: i is east, j is north. In the world x is east and north is -z.
export const DIRS = {
  n: { di: 0, dj: 1, x: 0, z: -1 },
  e: { di: 1, dj: 0, x: 1, z: 0 },
  s: { di: 0, dj: -1, x: 0, z: 1 },
  w: { di: -1, dj: 0, x: -1, z: 0 },
};
const LEFT = { n: "w", w: "s", s: "e", e: "n" };
const RIGHT = { n: "e", e: "s", s: "w", w: "n" };
export const MIRROR_DIR = { n: "n", s: "s", e: "w", w: "e" };

const between = (rng, lo, hi) => lo + rng() * (hi - lo);
const intBetween = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const snap = (value, step = 0.25) => Math.round(value / step) * step;
const key = (i, j) => `${i},${j}`;
const chebyshev = (a, b) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));

// What a route may be, by difficulty: how many legs, how long each, and which extras may appear.
//   legs       [fewest, most]
//   first      cells in the first leg, the tee's plot included
//   leg        new cells in each later leg (its last is the next corner, or the green)
//   climb, sidehill, pipe, fork   the chance of each
// Each leg adds about a stroke for a club player (the measured base in src/game/beat-costs.json), so each band has
// one leg count, whose empty route lands near the middle of its band: the beats then only fine-tune. About a leg
// per stroke of par, as a golfer would expect.
export const ROUTE_PLANS = {
  steady: { legs: [2, 2], first: [2, 3], leg: [2, 3], climb: 0.35, sidehill: 0.3, pipe: 0, fork: 0.2 },
  testing: { legs: [3, 3], first: [2, 3], leg: [2, 3], climb: 0.45, sidehill: 0.3, pipe: 0.3, fork: 0.25 },
  feature: { legs: [4, 4], first: [2, 3], leg: [2, 3], climb: 0.5, sidehill: 0.25, pipe: 0.35, fork: 0.3 },
  championship: { legs: [3, 3], first: [3, 3], leg: [3, 3], climb: 0.35, sidehill: 0, pipe: 0, fork: 0 },
};
export const ROUTE_LIMIT = { across: 4, along: 5 };

// The walk itself: a list of cells {i, j, leg} and the legs {dir, cells: [indices]}. Null if the seed's walk
// breaks a rule (the caller tries the next seed).
function walk(rng, plan) {
  const legCount = intBetween(rng, plan.legs[0], plan.legs[1]);
  const cells = [{ i: 0, j: 0, leg: 0 }];
  const legs = [{ dir: "n", cells: [0] }];
  const taken = new Set([key(0, 0)]);
  let dir = "n";
  const free = (i, j) => {
    if (taken.has(key(i, j))) return false;
    const next = { i, j };
    // No touching anything but the last two cells laid (the one before, and the corner before that).
    for (let index = 0; index < cells.length - 2; index++) if (chebyshev(next, cells[index]) < 2) return false;
    return true;
  };
  for (let k = 0; k < legCount; k++) {
    if (k > 0) {
      dir = rng() < 0.5 ? LEFT[dir] : RIGHT[dir];
      legs.push({ dir, cells: [] });
    }
    const steps = k === 0 ? intBetween(rng, plan.first[0], plan.first[1]) - 1 : intBetween(rng, plan.leg[0], plan.leg[1]);
    for (let step = 0; step < steps; step++) {
      const last = cells[cells.length - 1];
      const i = last.i + DIRS[dir].di;
      const j = last.j + DIRS[dir].dj;
      if (!free(i, j)) return null;
      taken.add(key(i, j));
      cells.push({ i, j, leg: k });
      legs[k].cells.push(cells.length - 1);
    }
  }
  const is = cells.map((c) => c.i);
  const js = cells.map((c) => c.j);
  const across = Math.max(...is) - Math.min(...is) + 1;
  const along = Math.max(...js) - Math.min(...js) + 1;
  // Either way round: a route may run wide or tall.
  if (Math.min(across, along) > ROUTE_LIMIT.across || Math.max(across, along) > ROUTE_LIMIT.along) return null;
  return { cells, legs };
}

// Grow a route. `band` picks the plan; the seed decides everything else.
//   { size, cells, legs, heights, climbs, sidehill, pipe, fork }
export function growRoute(seed, band = "steady") {
  const plan = ROUTE_PLANS[band] || ROUTE_PLANS.steady;
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = createSeededRng(`${seed}|route|${attempt}`);
    const route = walk(rng, plan);
    if (!route) continue;
    route.size = snap(between(rng, 5.5, 6.5));
    route.band = band;
    decorate(route, rng, plan);
    return route;
  }
  return null;
}

// Cells that could take something on top: not the tee's plot, not a corner, not the green.
function middleCells(route) {
  const { cells, legs } = route;
  const corners = new Set(legs.slice(0, -1).map((leg) => leg.cells[leg.cells.length - 1]));
  return cells.map((_, index) => index).filter((index) => index > 0 && index < cells.length - 1 && !corners.has(index));
}

function decorate(route, rng, plan) {
  const { cells, legs } = route;
  const n = cells.length;
  route.heights = new Array(n).fill(0);
  route.climbs = [];
  route.sidehill = null;
  route.pipe = null;
  route.fork = null;

  // A sidehill: the first leg, tilted across, when it reaches its corner (so the next leg joins along its side).
  if (rng() < plan.sidehill && legs.length > 1 && legs[0].cells.length >= 2) {
    const grade = snap(between(rng, 0.03, 0.045), 0.005);
    // Rising toward the turn, or away from it.
    route.sidehill = { grade, up: rng() < 0.5 ? 1 : -1 };
  }

  // A fork: three plots in a straight line (a corner may be the first or the last of them; the detour then goes
  // the other way), not the tee's or the green's, with room to one side for a detour round the middle one. The
  // fork belongs to the middle plot's leg.
  if (rng() < plan.fork) {
    const options = [];
    const sideCells = new Set(route.sidehill ? legs[0].cells : []);
    for (let a = 1; a + 2 < n - 1; a++) {
      const [p, q, r] = [cells[a], cells[a + 1], cells[a + 2]];
      if (q.i - p.i !== r.i - q.i || q.j - p.j !== r.j - q.j) continue;
      if ([a, a + 1, a + 2].some((index) => sideCells.has(index))) continue;
      for (const side of ["left", "right"]) options.push({ leg: cells[a + 1].leg, at: [a, a + 1, a + 2], side });
    }
    for (const option of shuffle(rng, options)) {
      const detour = detourCells(route, option);
      if (detour) {
        route.fork = { ...option, cells: detour };
        break;
      }
    }
  }

  // A climb: one middle cell becomes a slope. Not on the sidehill, not on the fork.
  if (rng() < plan.climb) {
    const forkCells = new Set(route.fork ? route.fork.at : []);
    const sideCells = new Set(route.sidehill ? legs[0].cells : []);
    const options = middleCells(route).filter((index) => !forkCells.has(index) && !sideCells.has(index));
    if (options.length) {
      const at = options[Math.floor(rng() * options.length)];
      const rise = snap(between(rng, 0.4, 0.6), 0.05);
      route.climbs.push({ at, rise });
    }
  }

  // Heights, tee to green.
  let base = route.sidehill ? 0.2 : 0;
  const sideCells = route.sidehill ? legs[0].cells : [];
  if (route.sidehill) {
    // The next leg sits at the height of the sidehill's side it joins.
    const turn = legs[1].dir === RIGHT[legs[0].dir] ? 1 : -1;
    const lift = route.sidehill.grade * (route.size / 2) * turn * route.sidehill.up;
    base = Math.max(0, 0.2 + lift);
    // Keep the low side of the sidehill at or above the ground.
    const low = 0.2 - route.sidehill.grade * (route.size / 2);
    if (low < 0.05) {
      const raise = snap(0.05 - low + 0.05, 0.05);
      route.sidehillY = 0.2 + raise;
      base += raise;
    }
  }
  route.sidehillY = route.sidehillY || 0.2;
  for (let index = 0; index < n; index++) {
    if (sideCells.includes(index)) {
      route.heights[index] = route.sidehillY;
      continue;
    }
    const climb = route.climbs.find((c) => c.at === index);
    if (climb) {
      route.heights[index] = base + climb.rise / 2;
      base += climb.rise;
      continue;
    }
    route.heights[index] = base;
  }
  if (route.fork) route.fork.height = route.heights[route.fork.at[0]];

  // A pipe: a mouth on one leg's middle, its exit on the first middle cell of a later leg, so it skips at least
  // one corner. Never on a slope.
  if (rng() < plan.pipe && legs.length >= 2) {
    const middle = new Set(middleCells(route).filter((index) => !route.climbs.some((c) => c.at === index)));
    const forkCells = new Set(route.fork ? route.fork.at : []);
    const options = [];
    for (let a = 0; a < legs.length - 1; a++) {
      for (const mouth of legs[a].cells.filter((index) => middle.has(index) && !forkCells.has(index))) {
        for (let b = a + 1; b < legs.length; b++) {
          const exit = legs[b].cells.find((index) => middle.has(index) && !forkCells.has(index));
          if (exit !== undefined) options.push({ mouth, exit, from: a, to: b });
        }
      }
    }
    if (options.length) {
      const option = options[Math.floor(rng() * options.length)];
      route.pipe = { ...option, side: rng() < 0.5 ? -1 : 1 };
    }
  }
}

function shuffle(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// The five cells of a detour round the middle of three, or null if it would touch the rest of the route.
function detourCells(route, option) {
  const { cells, legs } = route;
  const dir = legs[option.leg].dir;
  const sideDir = option.side === "left" ? LEFT[dir] : RIGHT[dir];
  const s = DIRS[sideDir];
  const [a, , c] = option.at.map((index) => cells[index]);
  const b = cells[option.at[1]];
  const out = [
    { i: a.i + s.di, j: a.j + s.dj },
    { i: a.i + 2 * s.di, j: a.j + 2 * s.dj },
    { i: b.i + 2 * s.di, j: b.j + 2 * s.dj },
    { i: c.i + 2 * s.di, j: c.j + 2 * s.dj },
    { i: c.i + s.di, j: c.j + s.dj },
  ];
  const near = new Set([option.at[0] - 1, ...option.at, option.at[2] + 1]);
  for (const cell of out) {
    for (let index = 0; index < cells.length; index++) {
      const d = chebyshev(cell, cells[index]);
      if (d === 0) return null;
      // Beside the three it goes round (and diagonally by their neighbours) is fine; anywhere else, no touching.
      if (d < 2 && !near.has(index)) return null;
      if (d < 2 && near.has(index) && !option.at.includes(index)) {
        // The cells before and after the three may meet the detour only at a corner.
        if (Math.abs(cell.i - cells[index].i) + Math.abs(cell.j - cells[index].j) < 2) return null;
      }
    }
  }
  const is = [...cells, ...out].map((cell) => cell.i);
  const js = [...cells, ...out].map((cell) => cell.j);
  const across = Math.max(...is) - Math.min(...is) + 1;
  const along = Math.max(...js) - Math.min(...js) + 1;
  if (Math.min(across, along) > ROUTE_LIMIT.across || Math.max(across, along) > ROUTE_LIMIT.along) return null;
  return out;
}

// --- From plots to pads ------------------------------------------------------------------------------------

// The route as course pieces, centred on the origin:
//   pads       for src/game/course.js
//   sections   tee to green: { key, leg, dir, pads: [ids], cells: [indices], role }; a fork's detour is a section
//              of its own (role "detour"), listed after the leg it leaves
//   cellAt     each cell's world centre, height and leg, for the composer
//   offCourse  plots inside the route's bounds that the route does not use, for set pieces
export function routeToCourse(route) {
  const { cells, legs, size } = route;
  const is = [...cells, ...(route.fork ? route.fork.cells : [])].map((cell) => cell.i);
  const js = [...cells, ...(route.fork ? route.fork.cells : [])].map((cell) => cell.j);
  const ci = (Math.min(...is) + Math.max(...is)) / 2;
  const cj = (Math.min(...js) + Math.max(...js)) / 2;
  const worldOf = (cell) => ({ x: (cell.i - ci) * size, z: -(cell.j - cj) * size });
  const pads = [];
  const sections = [];
  const slopeAt = new Map(route.climbs.map((climb) => [climb.at, climb]));
  const cellAt = cells.map((cell, index) => ({ ...worldOf(cell), y: route.heights[index], leg: cell.leg, index }));

  legs.forEach((leg, k) => {
    const section = { key: `leg-${k + 1}`, leg: k, dir: leg.dir, pads: [], cells: [...leg.cells], role: k === 0 ? "tee" : k === legs.length - 1 ? "green" : "leg" };
    if (legs.length === 1) section.role = "tee";
    // Runs of cells at one height become one pad; a slope is a pad of its own; the sidehill leg is one pad.
    let run = [];
    const flush = () => {
      if (!run.length) return;
      const pad = padOfCells(run.map((index) => cells[index]), worldOf, size, route.heights[run[0]], `p${pads.length}`);
      if (k === 0 && route.sidehill) {
        const across = DIRS[RIGHT[leg.dir]];
        pad.tilt = { x: across.x * route.sidehill.grade * route.sidehill.up, z: across.z * route.sidehill.grade * route.sidehill.up };
        if (!pad.tilt.x) delete pad.tilt.x;
        if (!pad.tilt.z) delete pad.tilt.z;
        pad.tilt = { x: pad.tilt.x || 0, z: pad.tilt.z || 0 };
      }
      pad.dir = leg.dir;
      pads.push(pad);
      section.pads.push(pad.id);
      run = [];
    };
    for (const index of leg.cells) {
      const climb = slopeAt.get(index);
      if (climb) {
        flush();
        const pad = padOfCells([cells[index]], worldOf, size, route.heights[index], `p${pads.length}`);
        const d = DIRS[leg.dir];
        const grade = climb.rise / size;
        pad.tilt = { x: d.x * grade, z: d.z * grade };
        pad.dir = leg.dir;
        pad.slope = true;
        pads.push(pad);
        section.pads.push(pad.id);
        continue;
      }
      if (run.length && route.heights[run[run.length - 1]] !== route.heights[index]) flush();
      run.push(index);
    }
    flush();
    sections.push(section);
    if (route.fork && route.fork.leg === k) {
      const f = route.fork.cells;
      const detour = { key: "detour", leg: k, dir: leg.dir, pads: [], cells: [], role: "detour" };
      for (const group of [[f[0]], [f[1], f[2], f[3]], [f[4]]]) {
        const pad = padOfCells(group, worldOf, size, route.fork.height, `p${pads.length}`);
        pad.dir = leg.dir;
        pads.push(pad);
        detour.pads.push(pad.id);
      }
      detour.world = f.map(worldOf);
      sections.push(detour);
    }
  });

  // Ground inside the route's bounds that it does not use: where set pieces can stand.
  const used = new Set([...cells, ...(route.fork ? route.fork.cells : [])].map((cell) => key(cell.i, cell.j)));
  const offCourse = [];
  for (let i = Math.min(...is); i <= Math.max(...is); i++) {
    for (let j = Math.min(...js); j <= Math.max(...js); j++) {
      if (used.has(key(i, j))) continue;
      // How much of the route is round it: a plot inside a turn scores higher than one on the outside.
      let around = 0;
      for (const cell of [...cells, ...(route.fork ? route.fork.cells : [])]) if (chebyshev(cell, { i, j }) === 1) around += 1;
      offCourse.push({ ...worldOf({ i, j }), w: size, d: size, around });
    }
  }
  return {
    pads,
    sections,
    cellAt,
    offCourse,
    width: (Math.max(...is) - Math.min(...is) + 1) * size,
    length: (Math.max(...js) - Math.min(...js) + 1) * size,
  };
}

function padOfCells(group, worldOf, size, y, id) {
  const points = group.map(worldOf);
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const minX = Math.min(...xs) - size / 2;
  const maxX = Math.max(...xs) + size / 2;
  const minZ = Math.min(...zs) - size / 2;
  const maxZ = Math.max(...zs) + size / 2;
  return { id, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ, y };
}

// --- Naming the shape -----------------------------------------------------------------------------------------

// What the grower made, in words. The order matters: a fork is a fork before it is anything else.
//   { shape, tags: [...] }   shape is one of SHAPES; tags list the extras (climb, sidehill, pipe, fork)
export const SHAPES = ["straight", "l", "hairpin", "zigzag", "staircase", "switchback", "fork", "terrace", "pipe", "winding"];
export function classifyRoute(route) {
  const { legs } = route;
  const tags = [];
  if (route.climbs.length) tags.push("climb");
  if (route.sidehill) tags.push("sidehill");
  if (route.pipe) tags.push("pipe");
  if (route.fork) tags.push("fork");
  // Each turn, left (-1) or right (1).
  const turns = [];
  for (let k = 1; k < legs.length; k++) turns.push(legs[k].dir === RIGHT[legs[k - 1].dir] ? 1 : -1);
  const uTurns = turns.filter((t, k) => k > 0 && t === turns[k - 1]).length;
  const alternating = turns.length >= 2 && turns.every((t, k) => k === 0 || t !== turns[k - 1]);
  const shortLegs = legs.slice(1, -1).every((leg) => leg.cells.length <= 2);
  let shape;
  if (route.fork) shape = "fork";
  else if (route.pipe) shape = "pipe";
  else if (legs.length === 1) shape = route.climbs.length ? "terrace" : "straight";
  else if (legs.length === 2) shape = route.climbs.length ? "terrace" : "l";
  else if (uTurns >= 2) shape = "switchback";
  else if (uTurns === 1 && legs.length === 3) shape = "hairpin";
  else if (alternating && shortLegs && legs.length >= 4) shape = "staircase";
  else if (alternating) shape = "zigzag";
  else shape = "winding";
  return { shape, tags };
}
