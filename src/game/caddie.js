// The caddie: a robot golfer that plays a hole before any person does.
//
// Every generated hole is handed to it. It finds the way from tee to cup, then plays the hole
// through with the real physics: once hitting every shot exactly as intended, and twenty times as a decent
// club player does, each stroke a little off line and a little too hard or too soft. If any round cannot
// be finished, the hole is thrown away and another is generated. The scores set the par. So no player is
// ever given a hole that cannot be finished, and par always means "what a decent player takes here".
//
// Like the physics, everything here is arithmetic that comes out the same in every browser, so the same
// seed gets the same verdict and the same par everywhere.
import { PHYS, createWorld, isZone, obstacleRadius, puttWorld, stepWorld } from "@/game/physics";
import { courseOf, heightOn, onCourse, padAt } from "@/game/course";
import { hasTimed, mechanismCycleTicks } from "@/game/mechanisms";
import { createSeededRng } from "@/game/rng";

const CELL = 0.4;
// How much room, beyond its own radius, the route keeps between the ball and anything solid.
const CLEARANCE = 0.1;
const BLOCKED = 1e9;
const MAX_STROKES = 10;
// Distance a ball rolls for each unit of starting speed: v + v*f + v*f*f + ... = v / (1 - f).
const ROLL = 1 / (1 - PHYS.friction);

// The club player: how far off line (in radians, about 2.6 degrees) and off pace (9 percent) a typical stroke is.
// Version 4 (2026-11-22): tightened from 3.4 degrees and 12 percent, because the beta's players beat the robot's
// average by 0.3 to 1.5 strokes on every layout (98 rounds, 2 players: a direction, not a measurement). Check again
// with more testers (planning doc playtest, docs/generator-v4.md).
export const AIM_SPREAD = 0.045;
export const PACE_SPREAD = 0.09;
const CLUB_ROUNDS = 20;
// Par is the club player's average score, rounded up a little: most club rounds match or beat it.
const PAR_GRACE = 0.2;
// How close (in strokes) the average may come to the point where par would round the other way before the
// club player is sent out for another twenty rounds.
const UNSURE = 0.15;

// --- The map -----------------------------------------------------------------------------------------

// Can a ball's centre be at (x, z)? Solid things only; zones (boost, molasses, ramp) are just turf.
function standable(hole, x, z, margin) {
  const r = PHYS.ballRadius + margin;
  if (Math.abs(x) > hole.width / 2 - PHYS.wallInset - margin) return false;
  if (Math.abs(z) > hole.length / 2 - PHYS.wallInset - margin) return false;
  // A shaped hole: on a pad, and clear of the course's edges. (Its pads are centred on the origin, so the grid
  // over width x length covers them.)
  const course = courseOf(hole);
  if (course.shaped && !onCourse(course, x, z, PHYS.wallInset + margin)) return false;
  for (const w of hole.walls || []) {
    // A wall that comes and goes is a way through some of the time: awkward ground, not solid.
    if (w.timed) continue;
    const ex = w.x2 - w.x1;
    const ez = w.z2 - w.z1;
    const len2 = ex * ex + ez * ez;
    let along = len2 > 0 ? ((x - w.x1) * ex + (z - w.z1) * ez) / len2 : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const dx = x - (w.x1 + ex * along);
    const dz = z - (w.z1 + ez * along);
    const reach = r + (w.t || PHYS.wallThickness) / 2;
    if (dx * dx + dz * dz < reach * reach) return false;
  }
  for (const b of hole.blocks || []) {
    if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return false;
  }
  for (const p of hole.water || []) {
    // A pond that fills and drains (the tide) is dry some of the time: awkward ground, not water.
    if (p.timed) continue;
    if (Math.abs(x - p.x) < p.w / 2 + margin + 0.15 && Math.abs(z - p.z) < p.d / 2 + margin + 0.15) return false;
  }
  for (const obs of hole.obstacles || []) {
    if (isZone(obs.type) || obs.type === "bumper") continue;
    const dx = x - obs.x;
    const dz = z - obs.z;
    // A windmill can be rolled through, but only along its tunnel.
    if (obs.type === "windmill" && Math.abs(obs.axis === "x" ? dz : dx) < 0.3) continue;
    const reach = obstacleRadius(obs.type) + r;
    if (dx * dx + dz * dz < reach * reach) return false;
  }
  return true;
}

// Extra cost for ground that is passable but awkward: a windmill's tunnel, a sliding bumper's beat,
// molasses, and anywhere close to water.
function awkwardness(hole, x, z) {
  let cost = 0;
  for (const obs of hole.obstacles || []) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    const radius = obstacleRadius(obs.type);
    if (obs.type === "windmill" && dx * dx + dz * dz < (radius + 0.5) * (radius + 0.5)) cost += 60;
    else if (obs.type === "molasses" && dx * dx + dz * dz < (radius + 0.3) * (radius + 0.3)) cost += 30;
    else if (obs.type === "bumper") {
      const reach = (obs.travel === undefined ? PHYS.bumperTravel : obs.travel) + radius + 0.3;
      const [along, across] = obs.axis === "z" ? [dz, dx] : [dx, dz];
      if (Math.abs(along) < reach && Math.abs(across) < radius + 0.4) cost += 25;
    }
  }
  for (const p of hole.water || []) {
    if (Math.abs(x - p.x) < p.w / 2 + 0.9 && Math.abs(z - p.z) < p.d / 2 + 0.9) cost += p.timed ? 40 : 12;
  }
  // Mechanisms: a timed wall's line, sticky ground, a moving belt or current.
  for (const w of hole.walls || []) {
    if (!w.timed) continue;
    const ex = w.x2 - w.x1;
    const ez = w.z2 - w.z1;
    const len2 = ex * ex + ez * ez;
    let along = len2 > 0 ? ((x - w.x1) * ex + (z - w.z1) * ez) / len2 : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    const dx = x - (w.x1 + ex * along);
    const dz = z - (w.z1 + ez * along);
    if (dx * dx + dz * dz < 0.8 * 0.8) cost += 40;
  }
  for (const m of hole.mechanisms || []) {
    // A rover's track and a spinner's sweep: passable, but something may be in the way.
    if (m.kind === "rover") {
      for (let i = 0; i + 1 < m.path.length; i++) {
        const a = m.path[i];
        const b = m.path[i + 1];
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const len2 = ex * ex + ez * ez || 1;
        let along = ((x - a.x) * ex + (z - a.z) * ez) / len2;
        along = along < 0 ? 0 : along > 1 ? 1 : along;
        const dx = x - (a.x + ex * along);
        const dz = z - (a.z + ez * along);
        if (dx * dx + dz * dz < (m.radius + 0.5) * (m.radius + 0.5)) cost += 30;
      }
      continue;
    }
    if (m.kind === "spinner") {
      const dx = x - m.x;
      const dz = z - m.z;
      if (dx * dx + dz * dz < (m.arm + 0.4) * (m.arm + 0.4)) cost += 35;
      continue;
    }
    if (m.w === undefined) continue;
    if (Math.abs(x - m.x) > m.w / 2 || Math.abs(z - m.z) > m.d / 2) continue;
    if (m.kind === "surface" && m.friction < PHYS.friction) cost += 20;
    else if (m.kind === "current" || m.kind === "wind") cost += 15;
  }
  return cost;
}

// A grid over the lane, and for every square the cost of the cheapest roll from there to the cup.
// One flood from the cup answers "which way now?" for every position at once.
export function surveyHole(hole) {
  const cols = Math.ceil(hole.width / CELL);
  const rows = Math.ceil(hole.length / CELL);
  const x0 = -hole.width / 2 + CELL / 2;
  const z0 = -hole.length / 2 + CELL / 2;
  const count = cols * rows;
  const open = new Uint8Array(count);
  const step = new Float64Array(count);
  const cost = new Float64Array(count).fill(BLOCKED);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * CELL;
      const z = z0 + j * CELL;
      if (!standable(hole, x, z, CLEARANCE)) continue;
      open[j * cols + i] = 1;
      step[j * cols + i] = awkwardness(hole, x, z);
    }
  }
  const survey = { hole, cols, rows, x0, z0, open, cost };
  const cupCell = nearestOpen(survey, hole.cup.x, hole.cup.z);
  if (cupCell < 0) return survey;

  // Slopes: rolling uphill costs more, in proportion to the climb (a metre of climb about as much as four
  // metres of flat). Pipes: a way from the square at a mouth to the square at its exit, for a little more than
  // a step.
  const course = courseOf(hole);
  const heights = course.tilted ? new Float64Array(count) : null;
  if (heights) {
    for (let cell = 0; cell < count; cell++) {
      const i = cell % cols;
      const x = x0 + i * CELL;
      const z = z0 + ((cell - i) / cols) * CELL;
      const pad = padAt(course, x, z);
      heights[cell] = pad ? heightOn(pad, x, z) : 0;
    }
  }
  const pipesInto = new Map(); // exit square -> mouth squares (a pipe's, or a geyser's landing)
  const jump = (fromX, fromZ, toX, toZ) => {
    const exit = nearestOpen(survey, toX, toZ);
    const mouth = nearestOpen(survey, fromX, fromZ);
    if (exit < 0 || mouth < 0) return;
    if (!pipesInto.has(exit)) pipesInto.set(exit, []);
    pipesInto.get(exit).push(mouth);
  };
  for (const pipe of course.pipes) jump(pipe.in.x, pipe.in.z, pipe.out.x, pipe.out.z);
  // A geyser throws the ball to about where its flight would end, unslowed in the air.
  for (const m of hole.mechanisms || []) {
    if (m.kind !== "launcher") continue;
    const air = m.air || PHYS.airTicks;
    jump(m.x, m.z, m.x + m.throw.x * air, m.z + m.throw.z * air);
  }

  // Dijkstra, with a binary heap ordered by (cost, square) so ties always break the same way.
  const heap = [];
  const push = (c, cell) => {
    let n = heap.length;
    heap.push([c, cell]);
    while (n > 0) {
      const parent = (n - 1) >> 1;
      const p = heap[parent];
      if (p[0] < c || (p[0] === c && p[1] <= cell)) break;
      heap[n] = p;
      n = parent;
    }
    heap[n] = [c, cell];
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let n = 0;
      for (;;) {
        let child = 2 * n + 1;
        if (child >= heap.length) break;
        const right = child + 1;
        if (right < heap.length && (heap[right][0] < heap[child][0] || (heap[right][0] === heap[child][0] && heap[right][1] < heap[child][1]))) child = right;
        if (last[0] < heap[child][0] || (last[0] === heap[child][0] && last[1] <= heap[child][1])) break;
        heap[n] = heap[child];
        n = child;
      }
      heap[n] = last;
    }
    return top;
  };

  cost[cupCell] = 0;
  push(0, cupCell);
  while (heap.length) {
    const [c, cell] = pop();
    if (c > cost[cell]) continue;
    const i = cell % cols;
    const j = (cell - i) / cols;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const next = nj * cols + ni;
        if (!open[next]) continue;
        // No cutting corners between two blocked squares.
        if (di && dj && (!open[j * cols + ni] || !open[nj * cols + i])) continue;
        // The flood runs from the cup, so the ball rolls from `next` to `cell`: uphill if `cell` is higher.
        const climb = heights && heights[cell] > heights[next] ? (heights[cell] - heights[next]) * 400 : 0;
        const total = c + (di && dj ? 14 : 10) + step[next] + climb;
        if (total < cost[next]) {
          cost[next] = total;
          push(total, next);
        }
      }
    }
    for (const mouth of pipesInto.get(cell) || []) {
      const total = c + 12;
      if (total < cost[mouth]) {
        cost[mouth] = total;
        push(total, mouth);
      }
    }
  }
  return survey;
}

function cellAt(survey, x, z) {
  const i = Math.floor((x + survey.hole.width / 2) / CELL);
  const j = Math.floor((z + survey.hole.length / 2) / CELL);
  if (i < 0 || j < 0 || i >= survey.cols || j >= survey.rows) return -1;
  return j * survey.cols + i;
}

// The open square nearest a point (a ball resting against a wall sits in a closed one).
function nearestOpen(survey, x, z) {
  const start = cellAt(survey, x, z);
  if (start >= 0 && survey.open[start]) return start;
  const ci = Math.floor((x + survey.hole.width / 2) / CELL);
  const cj = Math.floor((z + survey.hole.length / 2) / CELL);
  for (let ring = 1; ring <= 4; ring++) {
    let best = -1;
    let bestD = Infinity;
    for (let dj = -ring; dj <= ring; dj++) {
      for (let di = -ring; di <= ring; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
        const i = ci + di;
        const j = cj + dj;
        if (i < 0 || j < 0 || i >= survey.cols || j >= survey.rows) continue;
        const cell = j * survey.cols + i;
        if (!survey.open[cell]) continue;
        const d = di * di + dj * dj;
        if (d < bestD) {
          bestD = d;
          best = cell;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

// Is the cup reachable at all from here? (The first thing asked of any new hole.)
export function routeCost(survey, x, z) {
  const cell = nearestOpen(survey, x, z);
  return cell < 0 ? BLOCKED : survey.cost[cell];
}

// The squares from a position down to the cup, always stepping to the cheapest neighbour.
function routeFrom(survey, x, z) {
  const { cols, rows, cost, open } = survey;
  let cell = nearestOpen(survey, x, z);
  const route = [];
  if (cell < 0 || cost[cell] >= BLOCKED) return route;
  for (let guard = 0; guard < cols * rows && cost[cell] > 0; guard++) {
    const i = cell % cols;
    const j = (cell - i) / cols;
    let best = -1;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const next = nj * cols + ni;
        if (!open[next]) continue;
        if (di && dj && (!open[j * cols + ni] || !open[nj * cols + i])) continue;
        if (best < 0 || cost[next] < cost[best]) best = next;
      }
    }
    if (best < 0 || cost[best] >= cost[cell]) break;
    cell = best;
    route.push({ x: survey.x0 + (cell % cols) * CELL, z: survey.z0 + ((cell - (cell % cols)) / cols) * CELL });
  }
  return route;
}

// Can the ball roll in a straight line from a to b without touching anything solid?
function clearLine(hole, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const steps = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.15));
  for (let i = 1; i <= steps; i++) {
    if (!standable(hole, ax + (dx * i) / steps, az + (dz * i) / steps, 0.03)) return false;
  }
  return true;
}

// How many straight rolls the route needs: the hole's "legs". One leg means the cup is in plain sight.
export function countLegs(survey) {
  const { hole } = survey;
  let x = hole.tee.x;
  let z = hole.tee.z;
  let legs = 0;
  for (let guard = 0; guard < 12; guard++) {
    legs += 1;
    if (clearLine(hole, x, z, hole.cup.x, hole.cup.z)) return legs;
    const route = routeFrom(survey, x, z);
    let far = null;
    for (const point of route) if (clearLine(hole, x, z, point.x, point.z)) far = point;
    if (!far) return legs + 1;
    x = far.x;
    z = far.z;
  }
  return legs;
}

// --- The robots --------------------------------------------------------------------------------------

// A copy of the world, so a shot can be tried without being taken. The walls, planters and ponds never change,
// so the copy shares them; only what moves is copied.
export function cloneWorld(world) {
  return {
    ...world,
    ball: { ...world.ball },
    lastRest: { ...world.lastRest },
    obstacles: world.obstacles.map((obs) => ({ ...obs })),
  };
}

export function roll(world, vx, vz) {
  if (!puttWorld(world, vx, vz)) return false;
  for (let tick = 0; tick < 1500 && world.moving; tick++) stepWorld(world);
  return !world.moving;
}

// --- Judging where a ball ends up ----------------------------------------------------------------------
//
// The robot judges a shot by how many strokes it would still need from where the ball stops: none if it
// dropped; otherwise one more if the cup is in plain sight, two if it is round a corner, and a little more
// the further away it is (about one stroke for every ten metres of route). Each ball in the water adds its
// stroke on top. So a bold putt that drops one time in three can beat a safe one that always leaves a
// tricky second, and a line along a pond's edge costs what it should.

// Which squares can see the cup in a straight line, worked out once per hole, the first time it is needed
// (the generator surveys holes far more often than it rates them).
function sightOf(survey) {
  if (survey.sight) return survey.sight;
  const { hole, cols, rows, x0, z0, open } = survey;
  const sight = new Uint8Array(cols * rows);
  for (let cell = 0; cell < cols * rows; cell++) {
    if (!open[cell]) continue;
    const i = cell % cols;
    const j = (cell - i) / cols;
    if (clearLine(hole, x0 + i * CELL, z0 + j * CELL, hole.cup.x, hole.cup.z)) sight[cell] = 1;
  }
  survey.sight = sight;
  return sight;
}

const STROKES_PER_COST = 1 / 250; // the route cost of ten metres is about 250
const LOST = 6; // somewhere the route cannot reach

function strokesToGo(survey, world, penaltiesBefore) {
  const penalties = world.penalties - penaltiesBefore;
  if (world.sunk) return penalties;
  if (world.moving) return LOST + penalties;
  const cell = nearestOpen(survey, world.ball.x, world.ball.z);
  if (cell < 0 || survey.cost[cell] >= BLOCKED) return LOST + penalties;
  return 1 + (sightOf(survey)[cell] ? 0 : 1) + survey.cost[cell] * STROKES_PER_COST + penalties;
}

// --- Choosing a shot ------------------------------------------------------------------------------------

// Sixteen directions, a sixteenth of a turn apart (cosine and sine written out, as everywhere here).
const C1 = 0.9238795325112867;
const C2 = 0.7071067811865476;
const C3 = 0.3826834323650898;
const FAN = [
  [1, 0], [C1, C3], [C2, C2], [C3, C1], [0, 1], [-C3, C1], [-C2, C2], [-C1, C3],
  [-1, 0], [-C1, -C3], [-C2, -C2], [-C3, -C1], [0, -1], [C3, -C1], [C2, -C2], [C1, -C3],
];
// How far, in metres, a shot down each of those directions is hit to roll on flat turf.
const FAN_DISTANCES = [2, 4.5, 8, 13];
const SLOPED_DISTANCES = [2, 4.5, 8, 13, 19];
// A typical club player's miss, in spreads (`AIM_SPREAD`, `PACE_SPREAD`): a fixed, balanced set, so every
// shot is tried against the same misses and the comparison is fair.
const MISSES = [
  [-1.2, 0],
  [1.2, 0],
  [0, -1.2],
  [0, 1.2],
];
const SHORTLIST = 3;
// How long a player will wait for a windmill's shutters, in ticks, tried in this order.
const WAITS = [0, 8, 16, 24, 32, 40];
// For a hole with timed mechanisms: eight moments spread over its slowest cycle (and the windmill's own waits).
function timedWaits(hole) {
  const cycle = mechanismCycleTicks(hole);
  const out = new Set(WAITS);
  for (let k = 1; k < 8; k++) out.add(Math.round((cycle * k) / 8));
  return [...out].sort((a, b) => a - b);
}
// Inside this distance, with the cup in sight, it is a putt: only lines at the cup are considered.
const PUTT_RANGE = 3.5;

// Turn a direction by a small angle (radians), by the series for cosine and sine.
function turn(ux, uz, angle) {
  const cos = 1 - (angle * angle) / 2;
  const sin = angle - (angle * angle * angle) / 6;
  return [ux * cos - uz * sin, ux * sin + uz * cos];
}

const speedFor = (metres) => Math.max(0.05, Math.min(PHYS.maxPuttSpeed, metres / ROLL));

// Every shot worth a look from where the ball lies.
function candidates(survey, world) {
  const { hole, ball } = world;
  const shots = [];
  const add = (ux, uz, speed) => shots.push({ ux, uz, speed });
  const toward = (tx, tz) => {
    const dx = tx - ball.x;
    const dz = tz - ball.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    return dist < 0.05 ? null : { ux: dx / dist, uz: dz / dist, dist };
  };
  const cup = toward(hole.cup.x, hole.cup.z);
  if (!cup) return shots;
  const inSight = clearLine(hole, ball.x, ball.z, hole.cup.x, hole.cup.z);

  // A putt: at the cup and a little either side, firm enough to drop and to run past.
  if (inSight && cup.dist < PUTT_RANGE) {
    for (const angle of [0, -0.03, 0.03, -0.06, 0.06]) {
      const [ux, uz] = turn(cup.ux, cup.uz, angle);
      for (const past of [0.4, 1, 1.8]) add(ux, uz, speedFor(cup.dist + past));
    }
    return shots;
  }

  // At the cup, whether or not it is in sight (off a wall, round a planter): the distance, and beyond.
  for (const past of [0.6, 1.5, 3]) add(cup.ux, cup.uz, speedFor(cup.dist + past));
  // Along the route: the farthest point in sight, and one partway, to stop there or run on.
  const route = routeFrom(survey, ball.x, ball.z);
  let far = -1;
  for (let i = 0; i < route.length; i++) if (clearLine(hole, ball.x, ball.z, route[i].x, route[i].z)) far = i;
  if (far >= 0) {
    for (const index of far > 5 ? [far, Math.floor(far * 0.6)] : [far]) {
      const aim = toward(route[index].x, route[index].z);
      if (aim) {
        // Stopping at a point on the route is the safe play; it always goes to the final comparison.
        shots.push({ ux: aim.ux, uz: aim.uz, speed: speedFor(aim.dist + 0.3), safe: true });
        add(aim.ux, aim.uz, speedFor(aim.dist + 1.5));
      }
    }
  }
  // And all round: the directions of the sixteen that head the way the route goes (up to a little past
  // square to it), at four lengths each. This is where bank shots are found.
  const head = far >= 0 ? toward(route[far].x, route[far].z) || cup : cup;
  // On a course with slopes, a longer one too: a putt up a hill needs more than the flat says.
  const distances = courseOf(hole).tilted ? SLOPED_DISTANCES : FAN_DISTANCES;
  for (const [ux, uz] of FAN) {
    if (ux * head.ux + uz * head.uz < -0.39) continue;
    for (const metres of distances) add(ux, uz, speedFor(metres));
  }
  return shots;
}

// Try a shot on a copy of the world, as hit or with a miss on it.
function tryShot(survey, world, shot, aimMiss = 0, paceMiss = 0) {
  const trial = cloneWorld(world);
  const [ux, uz] = aimMiss ? turn(shot.ux, shot.uz, aimMiss) : [shot.ux, shot.uz];
  const speed = Math.max(0.05, Math.min(PHYS.maxPuttSpeed, shot.speed * (1 + paceMiss)));
  roll(trial, ux * speed, uz * speed);
  return strokesToGo(survey, trial, world.penalties);
}

// What a shot is worth when hit the way people hit them: the average over a perfect strike and the typical
// misses.
function expectedStrokes(survey, world, shot) {
  let total = tryShot(survey, world, shot);
  for (const [aim, pace] of MISSES) total += tryShot(survey, world, shot, aim * AIM_SPREAD, pace * PACE_SPREAD);
  return total / (MISSES.length + 1);
}

// The best few of a list of shots, each tried once as hit. Ties go to the earlier shot, so the choice is the
// same on every device.
// On a hole with something on a clock (a drawbridge, a frog's mouth, a pendulum), a shot is judged at its best moment
// within the cycle as well as now, so a short way that is only open part of the time is still seen (version 4).
function bestMoment(survey, world, shot) {
  let value = tryShot(survey, world, shot);
  const moments = survey.moments;
  if (!moments) return value;
  for (const ticks of moments) {
    const ahead = cloneWorld(world);
    for (let i = 0; i < ticks; i++) stepWorld(ahead);
    const later = tryShot(survey, ahead, shot);
    if (later < value) value = later;
  }
  return value;
}

function best(survey, world, shots, count) {
  const scored = shots.map((shot, index) => ({ shot, index, value: survey.moments ? bestMoment(survey, world, shot) : tryShot(survey, world, shot) }));
  scored.sort((a, b) => a.value - b.value || a.index - b.index);
  return scored.slice(0, count);
}

// The caddie's advice. Every candidate is tried as hit; the best few are fine-tuned (a touch either side, a
// touch firmer and softer); then the best few of those are tried against a club player's typical misses,
// and the one that leaves the fewest strokes on average is the advice. A line that only works when hit
// perfectly, or that flirts with the water, loses to one that works when hit as people hit them.
//
// The long search only depends on where the ball lies, so it is done once per spot and remembered for the
// rest of the rating (`survey.advice`); the misses are tried afresh each time, because the windmills and
// bumpers will have moved.
// `bold`: the advice for a perfect putter (the robot's perfect round): every shot is judged as struck, so the short way
// through a hero is taken when it is the shorter way. Everyone else is advised against their misses.
function advise(survey, world, bold = false) {
  const memo = survey.advice || (survey.advice = new Map());
  const spot = `${Math.round(world.ball.x * 4)},${Math.round(world.ball.z * 4)}`;
  let shortlist = memo.get(spot);
  if (!shortlist) {
    const all = candidates(survey, world);
    const first = best(survey, world, all, SHORTLIST);
    const tuned = [];
    for (const { shot } of first) {
      tuned.push(shot);
      for (const angle of [-0.026, 0.026]) {
        const [ux, uz] = turn(shot.ux, shot.uz, angle);
        tuned.push({ ux, uz, speed: shot.speed });
      }
      for (const pace of [0.9, 1.1]) tuned.push({ ux: shot.ux, uz: shot.uz, speed: Math.min(PHYS.maxPuttSpeed, shot.speed * pace) });
    }
    shortlist = best(survey, world, tuned, SHORTLIST).map((entry) => entry.shot);
    // The safe plays are always weighed too: a line that only the best-struck putt survives must beat them
    // when hit the way people hit them, not just when hit perfectly.
    for (const shot of all) if (shot.safe && !shortlist.includes(shot)) shortlist.push(shot);
    memo.set(spot, shortlist);
  }
  let choice = shortlist[0] || { ux: 0, uz: -1, speed: speedFor(3) };
  let choiceValue = Infinity;
  for (const shot of shortlist) {
    const value = bold ? (survey.moments ? bestMoment(survey, world, shot) : tryShot(survey, world, shot)) : expectedStrokes(survey, world, shot);
    if (value < choiceValue) {
      choiceValue = value;
      choice = shot;
    }
  }
  return choice;
}

// How long one full cycle of the hole's slowest moving obstacle takes, in ticks: a windmill's quarter turn
// or a bumper's beat. The robots start their rounds anywhere in it.
function cycleTicks(hole) {
  let longest = 60;
  for (const obs of hole.obstacles || []) {
    const speed = obs.speed || 1;
    if (obs.type === "windmill") longest = Math.max(longest, 1.5707963267948966 / (0.035 * speed));
    if (obs.type === "bumper") longest = Math.max(longest, 1 / (0.016 * 0.35 * speed));
  }
  return Math.ceil(Math.max(longest, mechanismCycleTicks(hole)));
}

// One round of the hole. Each stroke takes the caddie's advice and hits it the way `hand(stroke, careful)`
// says: {cos, sin} turn the aim off line, `power` scales the speed. `careful` is true for the stroke after a
// ball in the water. `warmup` ticks run first, so different rounds meet the windmills at different moments,
// and `pause(stroke)` ticks pass between strokes while the player walks up and lines up the next.
export function playRound(survey, hand, warmup = 7, pause = () => 150, bold = false) {
  const world = createWorld(survey.hole);
  // A shaped hole's sections: which one each stroke was played from.
  const sectionOf = survey.hole.sections ? sectionFinder(survey.hole) : null;
  const bySection = sectionOf ? new Array(survey.hole.sections.length).fill(0) : null;
  for (let i = 0; i < warmup; i++) stepWorld(world);
  let putts = 0;
  let careful = false;
  const mills = (survey.hole.obstacles || []).some((obs) => obs.type === "windmill");
  // With something on a clock (a geyser, a phantom wall, the tide, a gust), people wait for its moment too: the
  // robot tries eight moments across the slowest cycle.
  const timed = hasTimed(survey.hole);
  const waits = timed ? timedWaits(survey.hole) : WAITS;
  while (!world.sunk && world.strokes < MAX_STROKES) {
    const shot = advise(survey, world, bold);
    // With a windmill about, people wait for the shutters: the robot does too, up to most of a quarter turn.
    if (mills || timed) {
      let wait = 0;
      let waitValue = Infinity;
      for (const ticks of waits) {
        const ahead = cloneWorld(world);
        for (let i = 0; i < ticks; i++) stepWorld(ahead);
        const value = bold ? tryShot(survey, ahead, shot) : expectedStrokes(survey, ahead, shot);
        if (value < waitValue) {
          waitValue = value;
          wait = ticks;
        }
      }
      for (let i = 0; i < wait; i++) stepWorld(world);
    }
    if (bySection) {
      const at = sectionOf(world.ball.x, world.ball.z);
      if (at >= 0) bySection[at] += 1;
    }
    const { cos, sin, power } = hand(putts, careful);
    const speed = Math.max(0.05, Math.min(PHYS.maxPuttSpeed, shot.speed * power));
    const penalties = world.penalties;
    if (!roll(world, (shot.ux * cos - shot.uz * sin) * speed, (shot.ux * sin + shot.uz * cos) * speed)) break;
    careful = world.penalties > penalties;
    putts += 1;
    if (world.sunk) break;
    for (let i = 0, wait = pause(putts); i < wait; i++) stepWorld(world);
  }
  return { finished: world.sunk, strokes: world.strokes, penalties: world.penalties, bySection };
}

// Which section of a shaped hole a spot is in: the section whose pads hold it.
function sectionFinder(hole) {
  const course = courseOf(hole);
  const owner = new Map();
  hole.sections.forEach((section, index) => {
    for (const id of section.pads || []) owner.set(id, index);
  });
  return (x, z) => {
    const pad = padAt(course, x, z);
    return pad && owner.has(pad.id) ? owner.get(pad.id) : -1;
  };
}

// A bell-shaped random number (mean 0, spread 1) from four dice. No logarithms or cosines, so every
// browser rolls the same.
function bell(rng) {
  return (rng() + rng() + rng() + rng() - 2) * 1.7320508075688772;
}

// A club player's round: every stroke off line and off pace by a random amount. The stroke after a ball in
// the water gets more concentration, and is less than half as wild. They start at any moment of the hole's
// cycle and take two to six seconds over each next stroke.
function clubRound(survey, rng, cycle) {
  const hand = (stroke, careful) => {
    const focus = careful ? 0.4 : 1;
    const aim = bell(rng) * AIM_SPREAD * focus;
    const pace = bell(rng) * PACE_SPREAD * focus;
    // Cosine and sine of a small angle, by their series.
    return { cos: 1 - (aim * aim) / 2, sin: aim - (aim * aim * aim) / 6, power: 1 + pace };
  };
  return playRound(survey, hand, 5 + Math.floor(rng() * cycle), () => 120 + Math.floor(rng() * 240));
}

// The verdict on a hole: can it be played, and what is its par?
//   ok        every round finished
//   par       the club player's average, rounded up a little, kept between 2 and 5
//   pro       the score with every shot hit exactly as the caddie advised
//   scores    the club rounds, best first: twenty, or forty when twenty leave par in doubt
//   average   their mean
//   luck      how widely the rounds' strokes spread, water penalties left out (standard deviation)
//   legs      straight rolls the route needs
// `quick: true` plays eight club rounds instead of twenty and never sends for more: a rough verdict, for the
// composer to steer by (src/game/composer.js). A hole is never given its par from a quick verdict.
const QUICK_ROUNDS = 8;
export function rateHole(hole, options = {}) {
  const survey = surveyHole(hole);
  if (routeCost(survey, hole.tee.x, hole.tee.z) >= BLOCKED) return { ok: false, reason: "no route from tee to cup" };
  // Shots are judged at their best moment in the hole's cycle too, where anything is on a clock (version 4).
  const cycleLength = cycleTicks(hole);
  if (hasTimed(hole) || (hole.obstacles || []).some((obs) => obs.type === "windmill")) survey.moments = [Math.round(cycleLength / 3), Math.round((cycleLength * 2) / 3)];
  // The perfect round is a perfect putter's: it takes the short way when it is the shorter way (version 4), so a hero's
  // short way is the birdie line and the rule that a perfect round beats par can be met through it.
  const pro = playRound(survey, () => ({ cos: 1, sin: 0, power: 1 }), 7, () => 150, true);
  if (!pro.finished) return { ok: false, reason: "a perfect round could not finish" };
  const rng = createSeededRng(`${JSON.stringify([hole.width, hole.length, hole.tee, hole.cup, hole.obstacles.length])}|club`);
  const cycle = cycleLength;
  const scores = [];
  const dry = []; // each round's strokes without its water penalties
  let wetRounds = 0;
  const sectionTotals = hole.sections ? new Array(hole.sections.length).fill(0) : null;
  const play = (rounds) => {
    for (let i = 0; i < rounds; i++) {
      const round = clubRound(survey, rng, cycle);
      if (!round.finished) return false;
      scores.push(round.strokes);
      dry.push(round.strokes - round.penalties);
      if (round.penalties > 0) wetRounds += 1;
      if (sectionTotals) round.bySection.forEach((n, k) => (sectionTotals[k] += n));
    }
    return true;
  };
  if (!play(options.quick ? QUICK_ROUNDS : CLUB_ROUNDS)) return { ok: false, reason: "a club round could not finish" };
  // Par is the average rounded; when twenty rounds leave the average near the point where it would round the
  // other way, twenty more settle it.
  const lean = (sum) => {
    const x = sum / scores.length + PAR_GRACE;
    const part = x - Math.floor(x);
    return part < 0.5 ? 0.5 - part : part - 0.5;
  };
  if (!options.quick && lean(scores.reduce((sum, score) => sum + score, 0)) < UNSURE && !play(CLUB_ROUNDS)) return { ok: false, reason: "a club round could not finish" };
  scores.sort((a, b) => a - b);
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const par = Math.max(2, Math.min(5, Math.round(average + PAR_GRACE)));
  // How much the rounds differ once the water is taken out: bounces and timing, not aim. A pond punishes a
  // poor line and that is the point of it; a hole whose scores scatter on dry land is a lottery.
  const dryAverage = dry.reduce((sum, score) => sum + score, 0) / dry.length;
  let spread = 0;
  for (const score of dry) spread += (score - dryAverage) * (score - dryAverage);
  const luck = Math.sqrt(spread / dry.length);
  // How often a club round put a ball in the water, how far the average sits from where par would round the other
  // way, and (shaped holes) the strokes each section took on average.
  const wet = wetRounds / scores.length;
  const margin = lean(average * scores.length);
  const verdict = { ok: true, par, pro: pro.strokes, scores, average, luck, legs: countLegs(survey), wet, margin };
  if (sectionTotals) verdict.sections = sectionTotals.map((n) => n / scores.length);
  if (options.quick) verdict.quick = true;
  return verdict;
}

// The way a ball would go from the tee to the cup, as points: the generator stands obstacles in its way
// when it is asked for a harder hole.
export function routeLine(hole) {
  const survey = surveyHole(hole);
  return [{ x: hole.tee.x, z: hole.tee.z }, ...routeFrom(survey, hole.tee.x, hole.tee.z)];
}

// Used by the generator while it places things: would the hole still have a route with this in it?
export function hasRoute(hole) {
  const survey = surveyHole(hole);
  return routeCost(survey, hole.tee.x, hole.tee.z) < BLOCKED;
}
