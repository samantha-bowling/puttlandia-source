// How a citizen gets from A to B across the square: in straight lines, stepping round the fountain and the
// furniture. Pure arithmetic, no three.js, so it can be tested on thousands of walks (tests/town.test.js).
import { TOWN, onPaving, townObstacles } from "@/game/town-layout";

// The point on segment a-b nearest to c, and how far along the segment it is (0 at a, 1 at b).
function nearestOnSegment(a, b, c) {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len2 = ex * ex + ez * ez;
  let t = len2 > 0 ? ((c.x - a.x) * ex + (c.z - a.z) * ez) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return { x: a.x + ex * t, z: a.z + ez * t, t };
}

// The first obstacle the straight walk from a to b would bump into, or null.
function firstBump(a, b, obstacles, clearance) {
  let best = null;
  for (const o of obstacles) {
    const reach = o.r + clearance;
    // Standing inside its margin already (just stepped off a bench): it cannot be walked round, only left.
    const fromA = Math.sqrt((a.x - o.x) * (a.x - o.x) + (a.z - o.z) * (a.z - o.z));
    if (fromA < reach) continue;
    const q = nearestOnSegment(a, b, o);
    const d = Math.sqrt((q.x - o.x) * (q.x - o.x) + (q.z - o.z) * (q.z - o.z));
    if (d >= reach - 1e-9) continue;
    if (!best || q.t < best.q.t) best = { o, q, d };
  }
  return best;
}

function legs(a, b, obstacles, clearance, depth) {
  const bump = depth > 0 ? firstBump(a, b, obstacles, clearance) : null;
  if (!bump) return [b];
  const { o, q, d } = bump;
  // Step out sideways from the obstacle, past its margin, on whichever side the walk already leans.
  let nx = q.x - o.x;
  let nz = q.z - o.z;
  if (d < 1e-6) {
    // Dead centre: either side will do. Take the left of the direction of travel.
    nx = -(b.z - a.z);
    nz = b.x - a.x;
  }
  const n = Math.sqrt(nx * nx + nz * nz) || 1;
  // Out past its margin; further, if that would land inside another obstacle's (the overlapping circles of
  // one wide building).
  const inside = (p) => obstacles.some((other) => Math.hypot(p.x - other.x, p.z - other.z) < other.r + clearance);
  let out = o.r + clearance + 0.45;
  let waypoint = { x: o.x + (nx / n) * out, z: o.z + (nz / n) * out };
  for (let tries = 0; tries < 8 && inside(waypoint); tries++) {
    out += 0.5;
    waypoint = { x: o.x + (nx / n) * out, z: o.z + (nz / n) * out };
  }
  return [...legs(a, waypoint, obstacles, clearance, depth - 1), ...legs(waypoint, b, obstacles, clearance, depth - 1)];
}

// Straight lines from `from` to `to`, stepping round every round obstacle in the way. Shared by Puttington
// and the walkable districts (src/game/district-layout.js), which have no road mouth to pass through.
export function routeAround(from, to, obstacles, clearance) {
  return legs(from, to, obstacles, clearance, 5);
}

// The points to walk through, in order, ending at `to`. `from` and `to` should already be places a citizen
// can stand (clampToWalkable).
export function planRoute(from, to, obstacles = townObstacles(), clearance = TOWN.citizenRadius) {
  const route = [];
  let start = from;
  // The road meets the square at its southern edge: going between the two means going through that mouth,
  // not across the grass.
  if (onPaving(from) !== onPaving(to)) {
    const mouth = { x: 0, z: TOWN.walkRadius - 0.6 };
    route.push(...legs(start, mouth, obstacles, clearance, 5));
    start = mouth;
  }
  route.push(...legs(start, to, obstacles, clearance, 5));
  return route;
}

// How close the walk a-b comes to bumping into anything: negative means it would. For the tests.
export function legClearance(a, b, obstacles = townObstacles(), clearance = TOWN.citizenRadius) {
  let worst = Infinity;
  for (const o of obstacles) {
    const q = nearestOnSegment(a, b, o);
    const d = Math.sqrt((q.x - o.x) * (q.x - o.x) + (q.z - o.z) * (q.z - o.z));
    worst = Math.min(worst, d - o.r - clearance);
  }
  return worst;
}