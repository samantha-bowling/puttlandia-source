// How people get about Puttington: the paths as a network, where there is to go, and the way there.
// PURE ARITHMETIC, no three.js, so it can be tested (tests/town.test.js).
//
// The paths (TOWN.paths and TOWN.loop in town-layout.js) become a graph of points about a metre apart:
// the two rings round the fountain, the spokes to the doors, the road, the footpaths and the Big Loop.
// Points that coincide are one node, which is how the paths join. A walker asks for somewhere to go
// (a stop), gets the shortest way there along the network, walks it, lingers, and asks again.
//
// The player's citizen uses it too: in the square they walk straight across the paving (town-path.js);
// beyond it, they keep to the paths.
import { TOWN, bearingPoint, buildingPosition, clampToWalkable, doorPoint, landmarkPosition, onPaving, onRoad, propPosition, townObstacles, villageSpurs } from "./town-layout";
import { planRoute } from "./town-path";
import { createSeededRng } from "./rng";

const STEP = 1.1; // metres between points along a path
const RING_STEP = 10; // degrees between points round a ring, at least

const round = (v) => Math.round(v * 100) / 100 + 0; // + 0 turns -0 into 0, so keys match
const keyOf = (p) => `${round(p.x)},${round(p.z)}`;
const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));

// Bearings in (-180, 180], so the same bearing always makes the same key.
const norm = (b) => {
  let v = ((b % 360) + 360) % 360;
  if (v > 180) v -= 360;
  return round(v);
};

// Evenly spaced points along a polyline, keeping its ends.
function resample(points, step = STEP) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const d = dist(a, b);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

// A circle round the fountain, cut at every bearing in `cuts` (and at least every RING_STEP degrees).
// Returns the arcs between neighbouring cuts, each a list of points.
function ringArcs(radius, cuts) {
  const set = new Set(cuts.map(norm));
  for (let b = -180 + RING_STEP; b <= 180; b += RING_STEP) set.add(norm(b));
  const bearings = [...set].sort((a, b) => a - b);
  const arcs = [];
  for (let i = 0; i < bearings.length; i++) {
    const from = bearings[i];
    let to = bearings[(i + 1) % bearings.length];
    if (to <= from) to += 360;
    const n = Math.max(1, Math.ceil(((to - from) * Math.PI * radius) / 180 / STEP));
    const pts = [];
    for (let k = 0; k <= n; k++) pts.push(bearingPoint(k === n ? norm(to) : from + ((to - from) * k) / n, radius));
    arcs.push(pts);
  }
  return arcs;
}

// ---------------------------------------------------------------------------------------------------
// The network
// ---------------------------------------------------------------------------------------------------
function buildNetwork() {
  const { paths, loop } = TOWN;
  const nodes = []; // { id, x, z }
  const byKey = new Map();
  const edges = new Map(); // id -> [{ to, cost }]
  const segments = []; // [a, b] node pairs, for finding the nearest point on a path

  function node(p) {
    const key = keyOf(p);
    if (byKey.has(key)) return byKey.get(key);
    const n = { id: nodes.length, x: round(p.x), z: round(p.z) };
    nodes.push(n);
    byKey.set(key, n);
    edges.set(n.id, []);
    return n;
  }
  function link(a, b) {
    if (a.id === b.id) return;
    const cost = dist(a, b);
    if (edges.get(a.id).some((e) => e.to === b.id)) return;
    edges.get(a.id).push({ to: b.id, cost });
    edges.get(b.id).push({ to: a.id, cost });
    segments.push([a, b]);
  }
  function chain(points) {
    let prev = null;
    for (const p of points) {
      const n = node(p);
      if (prev) link(prev, n);
      prev = n;
    }
  }

  const spokes = paths.spokes;
  const footStarts = paths.footpaths.map((f) => f.points[0]);
  const footEnds = paths.footpaths.map((f) => f.points[f.points.length - 1]);
  const benches = TOWN.props.filter((p) => p.kind === "bench").map((p) => p.bearing);
  const stopsOnLoop = TOWN.landmarks.filter((l) => l.stop !== false).map((l) => l.bearing);

  // Rings, cut wherever something joins them.
  for (const ring of paths.rings) {
    const cuts = [...spokes, 180];
    if (ring.id === "inner") cuts.push(...benches, 0, 90, -90);
    for (const [b, r] of footStarts) if (Math.abs(r - ring.radius) < 1e-6) cuts.push(b);
    for (const arc of ringArcs(ring.radius, cuts)) chain(arc);
  }
  // The Big Loop.
  const spurs = villageSpurs();
  for (const arc of ringArcs(loop.radius, [...footEnds.map(([b]) => b), 180, ...stopsOnLoop, ...spurs.map((spur) => spur.bearing)])) chain(arc);
  // Garden paths off the loop, to the homes, the school and the park.
  for (const spur of spurs) chain(resample([bearingPoint(spur.bearing, loop.radius), bearingPoint(spur.bearing, spur.to)]));

  // Spokes: fountain ring, promenade, door.
  const inner = paths.rings.find((r) => r.id === "inner").radius;
  const prom = paths.rings.find((r) => r.id === "promenade").radius;
  for (const b of spokes) {
    const building = TOWN.buildings.find((x) => norm(x.bearing) === norm(b));
    const door = building ? doorPoint(building) : bearingPoint(b, TOWN.walkRadius - 0.5);
    chain(resample([bearingPoint(b, inner), bearingPoint(b, prom)]));
    chain(resample([bearingPoint(b, prom), door]));
  }
  // The road, from the fountain ring out past the Big Loop.
  const roadPts = [bearingPoint(180, inner), bearingPoint(180, prom), bearingPoint(180, loop.radius), { x: 0, z: paths.road.to }];
  chain(resample(roadPts.slice(0, 2)));
  chain(resample(roadPts.slice(1, 3)));
  chain(resample(roadPts.slice(2, 4)));
  // Footpaths.
  for (const f of paths.footpaths) {
    const pts = f.points.map(([b, r]) => bearingPoint(b, r));
    // Snap the ends to the exact ring points, so they join.
    chain(resample(pts));
  }
  return { nodes, edges, segments, byKey };
}

let network = null;
export function townNetwork() {
  if (!network) network = buildNetwork();
  return network;
}

// The node nearest a point.
export function nearestNode(p, { inPlaza } = {}) {
  const { nodes } = townNetwork();
  let best = null;
  let bestD = Infinity;
  for (const n of nodes) {
    if (inPlaza !== undefined && inPlaza !== isPlaza(n)) continue;
    const d = dist(n, p);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// The nearest point on any path to `p`, and how far it is.
export function nearestOnNetwork(p) {
  const { segments } = townNetwork();
  let best = null;
  let bestD = Infinity;
  for (const [a, b] of segments) {
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len2 = ex * ex + ez * ez || 1;
    let t = ((p.x - a.x) * ex + (p.z - a.z) * ez) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const q = { x: a.x + ex * t, z: a.z + ez * t };
    const d = dist(q, p);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { point: best, distance: bestD };
}

// The shortest way between two nodes, as a list of nodes (Dijkstra; the network is a few hundred nodes).
export function shortestPath(fromId, toId) {
  const { nodes, edges } = townNetwork();
  const distTo = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-1);
  const done = new Uint8Array(nodes.length);
  distTo[fromId] = 0;
  for (;;) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!done[i] && distTo[i] < best) {
        best = distTo[i];
        u = i;
      }
    }
    if (u === -1 || u === toId) break;
    done[u] = 1;
    for (const e of edges.get(u)) {
      const nd = distTo[u] + e.cost;
      if (nd < distTo[e.to]) {
        distTo[e.to] = nd;
        prev[e.to] = u;
      }
    }
  }
  if (distTo[toId] === Infinity) return null;
  const out = [];
  for (let at = toId; at !== -1; at = prev[at]) out.push(nodes[at]);
  return out.reverse();
}

// In the square (on the paving or the road through it), as opposed to out on the paths.
export function isPlaza(p) {
  return onPaving(p) || onRoad(p);
}

// ---------------------------------------------------------------------------------------------------
// Stops: everywhere a walker might be heading
// ---------------------------------------------------------------------------------------------------
// Each is { id, where: "square" | "loop", node, look }: the node to stand on and the point to face.
let stopList = null;
export function townStops() {
  if (stopList) return stopList;
  const stops = [];
  const add = (id, where, at, look) => {
    const node = nearestNode(at);
    stops.push({ id, where, node: node.id, look });
  };
  for (const building of TOWN.buildings) add(`door:${building.id}`, "square", doorPoint(building), buildingPosition(building));
  const inner = TOWN.paths.rings.find((r) => r.id === "inner").radius;
  for (const prop of TOWN.props.filter((p) => p.kind === "bench")) add(`bench:${prop.bearing}`, "square", bearingPoint(prop.bearing, inner), propPosition(prop));
  for (const b of [0, 90, -90]) add(`fountain:${b}`, "square", bearingPoint(b, inner), { x: 0, z: 0 });
  const cafe = TOWN.props.find((p) => p.asset === "cafe-parasol-61a313");
  if (cafe) add("cafe", "square", nearestOnNetwork(propPosition(cafe)).point, propPosition(cafe));
  for (const landmark of TOWN.landmarks) {
    if (landmark.stop === false) continue;
    const at = landmarkPosition(landmark);
    add(`landmark:${landmark.id}`, "loop", bearingPoint(landmark.bearing, TOWN.loop.radius), at);
  }
  // The village: walkers call at the homes, play in the park and go to school.
  for (const spur of villageSpurs()) {
    const spot = TOWN.village.find((entry) => entry.id === spur.id);
    add(`${spur.kind}:${spur.id}`, "loop", bearingPoint(spur.bearing, spur.to), bearingPoint(spot.bearing, spot.radius));
  }
  add("edge-of-town", "loop", { x: 0, z: TOWN.paths.road.to }, { x: 0, z: TOWN.paths.road.to + 10 });
  stopList = stops;
  return stops;
}

// ---------------------------------------------------------------------------------------------------
// Walkers: a seeded mind of their own
// ---------------------------------------------------------------------------------------------------
// `roams` (0 to 1) is how much they prefer the Big Loop. Returns { start(), next(fromNodeId) }: next gives
// { stop, points, linger } (points from the node they are on to the stop, linger in seconds).
export function createWalkerMind({ seed, roams = 0.5 }) {
  const rng = createSeededRng(`walker|${seed}`);
  const stops = townStops();
  const square = stops.filter((s) => s.where === "square");
  const loopStops = stops.filter((s) => s.where === "loop");
  let last = null;
  const pick = () => {
    const pool = rng() < roams ? loopStops : square;
    let stop = pool[Math.floor(rng() * pool.length)];
    if (last && stop.id === last.id) stop = pool[(pool.indexOf(stop) + 1) % pool.length];
    last = stop;
    return stop;
  };
  return {
    // Somewhere to begin: a stop, so they start out looking as if they meant to be there.
    start() {
      const stop = pick();
      return { stop, linger: 1 + rng() * 6 };
    },
    next(fromNodeId) {
      const stop = pick();
      const path = shortestPath(fromNodeId, stop.node) || [townNetwork().nodes[fromNodeId]];
      return { stop, points: path.map((n) => ({ x: n.x, z: n.z, node: n.id })), linger: 2.5 + rng() * 6 };
    },
  };
}

// ---------------------------------------------------------------------------------------------------
// The player's citizen
// ---------------------------------------------------------------------------------------------------
// Where a tap sends the citizen: anywhere in the square (town-layout's clampToWalkable), or the nearest
// point on a path beyond it, if the tap is near one.
export const TAP_REACH = 6;
export function resolveTap(point, obstacles = townObstacles()) {
  if (isPlaza(point)) return clampToWalkable(point, obstacles);
  const near = nearestOnNetwork(point);
  if (near.distance <= TAP_REACH && !isPlaza(near.point)) return near.point;
  return clampToWalkable(point, obstacles);
}

// The way from `from` to `to`, both places a citizen can stand. Across the square it is straight lines round
// the furniture; anywhere beyond, along the paths.
export function planWalk(from, to, obstacles = townObstacles()) {
  if (isPlaza(from) && isPlaza(to)) return planRoute(from, to, obstacles);
  const route = [];
  // Get onto the network: in the square, walk to the nearest path node in the square first.
  const start = isPlaza(from) ? nearestNode(from, { inPlaza: true }) : nearestNode(from);
  if (isPlaza(from)) route.push(...planRoute(from, start, obstacles));
  else route.push({ x: start.x, z: start.z });
  const end = isPlaza(to) ? nearestNode(to, { inPlaza: true }) : nearestNode(to);
  const path = shortestPath(start.id, end.id) || [start];
  for (const n of path.slice(1)) route.push({ x: n.x, z: n.z });
  if (isPlaza(to)) route.push(...planRoute(end, to, obstacles));
  else route.push({ x: to.x, z: to.z });
  return route;
}

// The way back for a walker who stood somewhere off the paths for a while (a judge at the car show's table,
// src/lib/placed.js `stands`): onto the nearest path, then along the paths to the stop they were bound for.
export function wayBack(here, stopNodeId, obstacles = townObstacles()) {
  const stop = townNetwork().nodes[stopNodeId];
  if (!stop) return [];
  return planWalk(here, { x: stop.x, z: stop.z }, obstacles);
}

// ---------------------------------------------------------------------------------------------------
// Walking by holding a way (src/game/steer.js)
// ---------------------------------------------------------------------------------------------------
// How far from a path's middle a citizen walking by keys may stray: the Big Loop is 1.7 m across and the footpaths
// 1.3 m, so a little over half the wider, enough to walk round someone on the narrower without leaving the gravel.
export const PATH_STRAY = 0.95;
// Whether a citizen can stand here: on the paving or the road and clear of the furniture, or out on a path.
// Where a gathering stands (docs/cinema.md, moment 11): up to `count` spots on a ring round (x, z), only where a
// citizen may stand (`canStand`), round the far side and the flanks of the point as seen from `avoid` (where the
// camera looks from), never more than `maxOffset` radians either side of straight behind it, so nobody stands between
// the camera and the point. Fewer spots when the ring is crowded; none without a point. PURE.
export const GATHER = Object.freeze({ radius: 2.6, maxOffset: 1.4, first: 0.25, step: 0.32 });
export function gatherRing({ x, z, count, avoid = null, canStand = () => true, radius = GATHER.radius, maxOffset = GATHER.maxOffset }) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !(count > 0)) return [];
  // Straight behind the point, from the camera's side.
  const away = avoid ? Math.atan2(x - avoid.x, z - avoid.z) : 0;
  const spots = [];
  for (let i = 0; spots.length < count; i++) {
    const offset = GATHER.first + Math.floor(i / 2) * GATHER.step;
    if (offset > maxOffset) break;
    const a = away + (i % 2 ? 1 : -1) * offset;
    const at = { x: x + Math.sin(a) * radius, z: z + Math.cos(a) * radius };
    if (canStand(at)) spots.push(at);
  }
  return spots;
}

export function canStandInTown(p, obstacles = townObstacles()) {
  const r = TOWN.citizenRadius;
  const clear = obstacles.every((o) => (p.x - o.x) * (p.x - o.x) + (p.z - o.z) * (p.z - o.z) >= (o.r + r) * (o.r + r));
  if (!clear) return false;
  if (isPlaza(p) && Math.hypot(p.x, p.z) <= TOWN.walkRadius) return true;
  if (onRoad(p)) return true;
  return nearestOnNetwork(p).distance <= PATH_STRAY;
}
// Somewhere near enough the walks that someone who has ended up off them may walk back.
export function nearTownWalks(p) {
  return Math.hypot(p.x, p.z) <= TOWN.walkRadius + 1 || nearestOnNetwork(p).distance <= PATH_STRAY * 3;
}
