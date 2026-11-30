// Part of the world map's engine (src/game/overworld.js), which wires the parts together. PURE: no three.js.
//
// BOATING (the owner, 2026-11-23; planning doc waterways-2027-draft): the Far Rower's boat on the nation's waters. The
// car module rows it (src/game/overworld/car.js, `board`, `rowTo`, `land`); this file is the water's side of it:
//   - `docksOf(ground)`: where a boat puts in and lands, every water stop but the bridges (a jetty, a bank, a landing),
//     each with its `berth` ({ x, z, yaw }), the water just off it;
//   - `afloatAt(ground, x, z)`: whether a boat can lie there (water at least BOAT_CLEAR deep, as the shore goes);
//   - `waterRoute(ground, from, to)`: the way by water from one point to another, round every bank (a grid over the
//     waters, searched, then pulled straight wherever the water allows), or null when no water joins them.
import { S } from "./constants";

// How deep into the water (metres in from the edge) the boat's middle keeps: about half its beam, so it scrapes but
// never climbs out.
export const BOAT_CLEAR = 1.4 * S;
// Rowing. Slower and heavier than the car (the owner: not a blue road): it runs on when the oars stop, and turns wide.
export const ROW_SPEED = 12;
export const ROW_ACCEL = 7;
export const ROW_DRAG = 3.2;
export const ROW_TURN = 1.4;
// How close to a dock's berth counts as alongside it.
export const NEAR_DOCK = 12 * S;
// The grid the way by water is found on (metres).
const CELL = 2 * S;

export const docksOf = (ground) => (ground?.waters?.stops || []).filter((stop) => stop.berth && stop.kind !== "bridge");

export const afloatAt = (ground, x, z) => ground.outsideWaters(x, z) < -BOAT_CLEAR;

// The grid of the waters, worked out once per ground: which cells a boat can be in.
const grids = new WeakMap();
function gridOf(ground) {
  if (grids.has(ground)) return grids.get(ground);
  const shapes = ground.waters?.shapes || [];
  if (!shapes.length) return null;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const shape of shapes) {
    const pts = shape.kind === "lake" ? shape.lobes : shape.points;
    for (const p of pts) {
      const r = (p.r || shape.half || 0) + CELL;
      x0 = Math.min(x0, p.x - r);
      x1 = Math.max(x1, p.x + r);
      z0 = Math.min(z0, p.z - r);
      z1 = Math.max(z1, p.z + r);
    }
  }
  const w = Math.ceil((x1 - x0) / CELL) + 1;
  const h = Math.ceil((z1 - z0) / CELL) + 1;
  const wet = new Uint8Array(w * h);
  // Each lobe and each stretch of river marks the cells it floats a boat in, looking only at the cells near it: the
  // same test as afloatAt (some water's edge more than BOAT_CLEAR away), shape by shape, so the same cells, but
  // without asking every water about every cell (on a phone, the whole grid that way was a felt pause).
  const cells = (cx0, cx1, cz0, cz1, wetAt) => {
    const i0 = Math.max(0, Math.ceil((cx0 - x0) / CELL));
    const i1 = Math.min(w - 1, Math.floor((cx1 - x0) / CELL));
    const j0 = Math.max(0, Math.ceil((cz0 - z0) / CELL));
    const j1 = Math.min(h - 1, Math.floor((cz1 - z0) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * w + i;
        if (!wet[k] && wetAt(x0 + i * CELL, z0 + j * CELL)) wet[k] = 1;
      }
    }
  };
  for (const shape of shapes) {
    if (shape.kind === "lake") {
      for (const lobe of shape.lobes) cells(lobe.x - lobe.r, lobe.x + lobe.r, lobe.z - lobe.r, lobe.z + lobe.r, (x, z) => Math.hypot(x - lobe.x, z - lobe.z) - lobe.r < -BOAT_CLEAR);
      continue;
    }
    const pts = shape.points;
    for (let s = 1; s < pts.length; s++) {
      const p = pts[s - 1];
      const q = pts[s];
      const ex = q.x - p.x;
      const ez = q.z - p.z;
      const reach = shape.half * Math.max(p.w ?? 1, q.w ?? 1);
      // As outsideWater measures a stretch: the nearest point on it, the river as wide there as it is.
      cells(Math.min(p.x, q.x) - reach, Math.max(p.x, q.x) + reach, Math.min(p.z, q.z) - reach, Math.max(p.z, q.z) + reach, (x, z) => {
        const t = Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez || 1)));
        const half = shape.half * ((p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t);
        return Math.hypot(p.x + ex * t - x, p.z + ez * t - z) - half < -BOAT_CLEAR;
      });
    }
  }
  const grid = { x0, z0, w, h, wet };
  grids.set(ground, grid);
  return grid;
}

// The nearest wet cell to (x, z), within a few cells.
function cellNear(grid, x, z) {
  const ci = Math.round((x - grid.x0) / CELL);
  const cj = Math.round((z - grid.z0) / CELL);
  let best = null;
  for (let r = 0; r <= 6 && !best; r++) {
    for (let j = cj - r; j <= cj + r; j++) {
      for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= grid.w || j >= grid.h || !grid.wet[j * grid.w + i]) continue;
        const d = Math.hypot(i - ci, j - cj);
        if (!best || d < best.d) best = { i, j, d };
      }
    }
  }
  return best;
}

// Whether the straight line from a to b stays afloat all the way.
// The same points as ever, every eighth first: a line that runs aground mostly does so for a good stretch, so the
// far shots the straightening tries and throws away are thrown away after a few looks, not all of them.
function clear(ground, a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL * 0.5));
  const at = (k) => afloatAt(ground, a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n);
  for (let k = 8; k < n; k += 8) if (!at(k)) return false;
  for (let k = 1; k < n; k++) if (k % 8 && !at(k)) return false;
  return true;
}

// The grid of the waters, for the tests: which cells a boat can be in.
export const waterGrid = (ground) => gridOf(ground);

// The way by water from `from` to `to` ({ x, z } each): a list of points ending at `to`, or null.
export function waterRoute(ground, from, to) {
  const grid = gridOf(ground);
  if (!grid) return null;
  const a = cellNear(grid, from.x, from.z);
  const b = cellNear(grid, to.x, to.z);
  if (!a || !b) return null;
  const { w, h, wet } = grid;
  const start = a.j * w + a.i;
  const goal = b.j * w + b.i;
  // A* over the wet cells, eight ways round, the open cells in a binary heap.
  const cost = new Float32Array(w * h).fill(Infinity);
  const came = new Int32Array(w * h).fill(-1);
  const done = new Uint8Array(w * h);
  const heap = [];
  const push = (k, f) => {
    heap.push([f, k]);
    for (let i = heap.length - 1; i > 0; ) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0];
    const end = heap.pop();
    if (heap.length) {
      heap[0] = end;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top[1];
  };
  const guess = (k) => Math.hypot((k % w) - b.i, Math.floor(k / w) - b.j);
  cost[start] = 0;
  push(start, guess(start));
  while (heap.length) {
    const cur = pop();
    if (cur === goal) break;
    if (done[cur]) continue;
    done[cur] = 1;
    const ci = cur % w;
    const cj = Math.floor(cur / w);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di;
        const nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
        const nk = nj * w + ni;
        if (!wet[nk] || done[nk]) continue;
        // No cutting a corner between two dry cells.
        if (di && dj && (!wet[cj * w + ni] || !wet[nj * w + ci])) continue;
        const c = cost[cur] + (di && dj ? Math.SQRT2 : 1);
        if (c < cost[nk]) {
          cost[nk] = c;
          came[nk] = cur;
          push(nk, c + guess(nk));
        }
      }
    }
  }
  if (start !== goal && came[goal] < 0) return null;
  const cells = [];
  for (let k = goal; k >= 0; k = k === start ? -1 : came[k]) cells.push({ x: grid.x0 + (k % w) * CELL, z: grid.z0 + Math.floor(k / w) * CELL });
  cells.reverse();
  const path = [{ x: from.x, z: from.z }, ...cells, { x: to.x, z: to.z }];
  // Pulled straight: from each point, on to the furthest one in plain water.
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = path.length - 1;
    while (j > i + 1 && !clear(ground, path[i], path[j])) j -= 1;
    out.push(path[j]);
    i = j;
  }
  return out;
}

// Which stretch of water each wet cell is in (cells joined eight ways round, no corner cut between dry cells, as the
// route goes), worked out once for each map: so whether two places are joined by water is one look, not a search.
const parts = new WeakMap();
function partsOf(ground, grid) {
  if (parts.has(ground)) return parts.get(ground);
  const { w, h, wet } = grid;
  const part = new Int32Array(w * h).fill(-1);
  let n = 0;
  const stack = [];
  for (let k0 = 0; k0 < w * h; k0++) {
    if (!wet[k0] || part[k0] >= 0) continue;
    part[k0] = n;
    stack.push(k0);
    while (stack.length) {
      const cur = stack.pop();
      const ci = cur % w;
      const cj = Math.floor(cur / w);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ni = ci + di;
          const nj = cj + dj;
          if ((!di && !dj) || ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
          const nk = nj * w + ni;
          if (!wet[nk] || part[nk] >= 0) continue;
          if (di && dj && (!wet[cj * w + ni] || !wet[nj * w + ci])) continue;
          part[nk] = n;
          stack.push(nk);
        }
      }
    }
    n += 1;
  }
  parts.set(ground, part);
  return part;
}

// Whether water a boat floats in joins a and b ({ x, z } each).
export function joinedByWater(ground, a, b) {
  const grid = gridOf(ground);
  if (!grid) return false;
  const ca = cellNear(grid, a.x, a.z);
  const cb = cellNear(grid, b.x, b.z);
  if (!ca || !cb) return false;
  const part = partsOf(ground, grid);
  return part[ca.j * grid.w + ca.i] === part[cb.j * grid.w + cb.i];
}

// The dock a boat is alongside, or null.
export function dockNear(ground, x, z) {
  let best = null;
  for (const dock of docksOf(ground)) {
    const d = Math.hypot(dock.berth.x - x, dock.berth.z - z);
    if (d < NEAR_DOCK && (!best || d < best.d)) best = { dock, d };
  }
  return best ? best.dock : null;
}
