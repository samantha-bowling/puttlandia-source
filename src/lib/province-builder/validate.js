// The Province Builder's checks (docs/province-builder.md): the same for the in-app builder and the build-time
// command. PURE. Each problem is { level: "error" | "warn", code, vars, at }: the words are builderProblem_<code>
// in src/lib/strings.js, `at` is where to ring it on the plan (or null).
import { coastRange, insideCoast } from "@/game/coast";
import { PRIMITIVES, STAND_IN_MESHES } from "@/game/primitive-kinds";
import { SCENE } from "./scene";

export const BUDGET = Object.freeze({ phone: 480, desktop: 900 });
export const MIN_COAST = 22;
export const MIN_HOMES = 2;
const CELL = 0.75;

const nameOf = (item) => item.label || item.id;

// About how many things the renderer draws for the scene: the ground and sea, the fence runs, the water, the
// paths, then every piece by its kind.
export function meshCount(scene) {
  let n = 6 + Math.ceil((2 * Math.PI * scene.coast.radius) / 4) + scene.lagoon.length * 3 + scene.paths.length + scene.gates.length * 2 + 5;
  for (const b of scene.buildings) n += STAND_IN_MESHES[b.shape] || 6;
  n += scene.homes.length * PRIMITIVES.cottage.meshes;
  for (const d of scene.dressing) n += PRIMITIVES[d.kind]?.meshes || 3;
  return n;
}

// Which ground a citizen can stand on, in cells, and which of it can be walked to from the first gate.
function walkGrid(scene, solids) {
  const { max } = coastRange(scene.coast);
  const half = Math.ceil((max + 1) / CELL);
  const size = half * 2 + 1;
  const wet = scene.lagoon.map((l) => ({ ...l, r: l.r + SCENE.shore }));
  const free = new Uint8Array(size * size);
  const at = (i, j) => ({ x: (i - half) * CELL, z: (j - half) * CELL });
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const p = at(i, j);
      if (!insideCoast(scene.coast, p, SCENE.walkInset)) continue;
      const hit = (c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + SCENE.citizen;
      if (wet.some(hit) || solids.some(hit)) continue;
      free[j * size + i] = 1;
    }
  }
  const cellOf = (p) => {
    const ci = Math.round(p.x / CELL) + half;
    const cj = Math.round(p.z / CELL) + half;
    let best = -1;
    let bestD = Infinity;
    for (let dj = -2; dj <= 2; dj++) {
      for (let di = -2; di <= 2; di++) {
        const i = ci + di;
        const j = cj + dj;
        if (i < 0 || j < 0 || i >= size || j >= size || !free[j * size + i]) continue;
        const q = at(i, j);
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < bestD && d <= 1.5) (best = j * size + i), (bestD = d);
      }
    }
    return best;
  };
  const reached = new Uint8Array(size * size);
  const flood = (start) => {
    if (start < 0) return;
    const queue = [start];
    reached[start] = 1;
    while (queue.length) {
      const c = queue.pop();
      const i = c % size;
      const j = (c - i) / size;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
        const n = nj * size + ni;
        if (free[n] && !reached[n]) (reached[n] = 1), queue.push(n);
      }
    }
  };
  return { cellOf, flood, reached: (cell) => cell >= 0 && reached[cell] === 1 };
}

export function validateScene(scene) {
  const problems = [];
  const add = (level, code, vars = {}, at = null) => problems.push({ level, code, vars, at: at ? { x: at.x, z: at.z } : null });
  const { coast, landmark } = scene;

  const { min } = coastRange(coast);
  if (min < MIN_COAST) add("error", "coastSmall", { r: Math.round(min), min: MIN_COAST });
  for (const path of scene.paths) if (path.points.length < 2) add("error", "pathShort", { what: path.id }, path.points[0] ? { x: path.points[0][0], z: path.points[0][1] } : null);

  const wet = scene.lagoon.map((l) => ({ ...l, r: l.r + SCENE.shore }));
  const pieces = [...scene.buildings, ...scene.homes, ...scene.dressing];
  for (const item of [...pieces, landmark]) {
    if (!insideCoast(coast, item, SCENE.fenceInset + item.r)) add("error", "outside", { what: nameOf(item) }, item);
    else if (!(item === landmark && landmark.floats) && wet.some((l) => Math.hypot(item.x - l.x, item.z - l.z) < l.r + item.r)) add("error", "inWater", { what: nameOf(item) }, item);
  }
  if (landmark.floats && !scene.lagoon.some((l) => Math.hypot(landmark.x - l.x, landmark.z - l.z) < l.r)) add("error", "dryFloat", {}, landmark);

  const solids = [...scene.buildings, ...scene.homes, ...scene.dressing.filter((d) => PRIMITIVES[d.kind]?.solid), ...(landmark.floats ? [] : [{ ...landmark, id: "landmark" }])];
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i];
      const b = solids[j];
      if (a.generated && b.generated) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 0.05) add("error", "overlap", { what: nameOf(a), other: nameOf(b) }, a);
    }
  }

  if (!scene.gates.length) add("error", "noGate");
  else {
    const grid = walkGrid(scene, solids);
    const spawns = scene.gates.map((g) => ({ gate: g, cell: grid.cellOf(g.spawn) }));
    for (const { gate, cell } of spawns) if (cell < 0) add("error", "gateBlocked", { what: gate.id }, gate.spawn);
    grid.flood(spawns.find((s) => s.cell >= 0)?.cell ?? -1);
    const targets = [
      ...spawns.filter((s) => s.cell >= 0).map((s) => ({ what: s.gate.id, at: s.gate.spawn })),
      ...scene.buildings.map((b) => ({ what: nameOf(b), at: b.door })),
      ...scene.homes.map((h) => ({ what: nameOf(h), at: h.door })),
    ];
    for (const target of targets) if (!grid.reached(grid.cellOf(target.at))) add("error", "unreachable", { what: target.what }, target.at);
  }

  if (!scene.buildings.some((b) => b.label)) add("error", "noBusiness");
  if (scene.homes.length < MIN_HOMES) add("error", "fewHomes", { n: scene.homes.length, min: MIN_HOMES });
  if (!scene.paths.length) add("error", "noPath");
  if (!scene.miniature.length) add("warn", "noMiniature");

  const meshes = meshCount(scene);
  if (meshes > BUDGET.desktop) add("error", "budgetDesktop", { meshes, budget: BUDGET.desktop });
  else if (meshes > BUDGET.phone) add("warn", "budgetPhone", { meshes, budget: BUDGET.phone });

  return problems.sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1));
}