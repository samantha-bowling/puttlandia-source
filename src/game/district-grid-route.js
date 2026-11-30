// A walk across a district with a natural coastline (src/game/coast.js): a search over a half-metre grid of
// standing places, then pulled tight into as few straight legs as keep clear of everything. The greedy
// step-round of src/game/town-path.js gets lost on long walks past rows of buildings; this does not.
// Pure arithmetic, no three.js. Returns null when there is no way, so the caller can fall back.

const CELL = 0.5;
// Grid cells keep this much further off than a citizen must, so the short legs between them never graze.
const SLACK = 0.15;

const grids = new WeakMap();

function segmentNear(a, b, c) {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len2 = ex * ex + ez * ez;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * ex + (c.z - a.z) * ez) / len2)) : 0;
  return Math.hypot(a.x + ex * t - c.x, a.z + ez * t - c.z);
}

// The free cells for these obstacles, worked out once per obstacle list.
function gridFor(district, obstacles, inside) {
  let byDistrict = grids.get(obstacles);
  if (!byDistrict) grids.set(obstacles, (byDistrict = new Map()));
  if (byDistrict.has(district.id)) return byDistrict.get(district.id);
  const size = Math.ceil((district.half * 2) / CELL) + 1;
  const free = new Uint8Array(size * size);
  const clear = district.citizenRadius + SLACK;
  for (let iz = 0; iz < size; iz++) {
    for (let ix = 0; ix < size; ix++) {
      const p = { x: -district.half + ix * CELL, z: -district.half + iz * CELL };
      if (inside(p) && obstacles.every((o) => Math.hypot(p.x - o.x, p.z - o.z) >= o.r + clear)) free[iz * size + ix] = 1;
    }
  }
  const grid = { size, free };
  byDistrict.set(district.id, grid);
  return grid;
}

export function gridRoute(district, from, to, obstacles, inside) {
  const { size, free } = gridFor(district, obstacles, inside);
  const point = (i) => ({ x: -district.half + (i % size) * CELL, z: -district.half + Math.floor(i / size) * CELL });
  const clearLeg = (a, b) => {
    if (!obstacles.every((o) => segmentNear(a, b, o) >= o.r + district.citizenRadius)) return false;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / CELL);
    for (let s = 1; s < steps; s++) if (!inside({ x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps })) return false;
    return true;
  };
  if (clearLeg(from, to)) return [to];
  // The free cell nearest a point that it can walk to straight.
  const join = (p) => {
    const cx = Math.round((p.x + district.half) / CELL);
    const cz = Math.round((p.z + district.half) / CELL);
    for (let ring = 0; ring < 8; ring++) {
      let best = -1;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const ix = cx + dx;
          const iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= size || iz >= size || !free[iz * size + ix]) continue;
          const i = iz * size + ix;
          if (clearLeg(p, point(i)) && (best < 0 || Math.hypot(point(i).x - p.x, point(i).z - p.z) < Math.hypot(point(best).x - p.x, point(best).z - p.z))) best = i;
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  const start = join(from);
  const goal = join(to);
  if (start < 0 || goal < 0) return null;

  // A* over the cells, eight ways.
  const cost = new Float64Array(size * size).fill(Infinity);
  const came = new Int32Array(size * size).fill(-1);
  const done = new Uint8Array(size * size);
  const g = point(goal);
  const h = (i) => {
    const p = point(i);
    return Math.hypot(p.x - g.x, p.z - g.z);
  };
  const open = [[h(start), start]];
  cost[start] = 0;
  const push = (item) => {
    open.push(item);
    for (let i = open.length - 1; i > 0; ) {
      const parent = (i - 1) >> 1;
      if (open[parent][0] <= open[i][0]) break;
      [open[parent], open[i]] = [open[i], open[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = open[0];
    const last = open.pop();
    if (open.length) {
      open[0] = last;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < open.length && open[l][0] < open[m][0]) m = l;
        if (r < open.length && open[r][0] < open[m][0]) m = r;
        if (m === i) break;
        [open[m], open[i]] = [open[i], open[m]];
        i = m;
      }
    }
    return top;
  };
  while (open.length) {
    const [, i] = pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === goal) break;
    const ix = i % size;
    const iz = Math.floor(i / size);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = ix + dx;
        const nz = iz + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const n = nz * size + nx;
        if (!free[n] || done[n]) continue;
        if (dx && dz && (!free[iz * size + nx] || !free[nz * size + ix])) continue;
        const next = cost[i] + (dx && dz ? Math.SQRT2 : 1) * CELL;
        if (next < cost[n]) {
          cost[n] = next;
          came[n] = i;
          push([next + h(n), n]);
        }
      }
    }
  }
  if (!done[goal]) return null;
  const cells = [];
  for (let i = goal; i !== -1; i = came[i]) cells.push(point(i));
  cells.reverse();

  // Pulled tight: from where the citizen is, straight to the furthest point along the way it can reach.
  const way = [...cells, to];
  const route = [];
  let at = from;
  let k = 0;
  while (k < way.length - 1) {
    let next = k;
    for (let j = way.length - 1; j > k; j--) {
      if (clearLeg(at, way[j])) {
        next = j;
        break;
      }
    }
    if (next === k) next = k + 1;
    at = way[next];
    route.push(at);
    k = next;
  }
  return route;
}