// A district's paths drawn as footpaths (owner, 2026-11-24: "more natural forms… footpaths and less concrete"):
// the street's line smoothed into curves with a gentle meander, its width breathing a little, a ragged edge, a
// worn fringe where the grass gives way, and a speckle of grit and small stones on the surface. PURE: points and
// colours only, the same on every device (seeded by the path's id); ground.js makes the meshes.
//
// Only the drawing changes. Where people walk is the street's own line and width (district-layout.js), so no walk,
// person, prop or hole moves.
import { createSeededRng, hashString } from "../rng";

// How a district's paths are drawn (`look.paths` in its data): footpaths everywhere, but a city keeps its paving,
// with only the rounder shape (owner, 2026-11-24: Chrome Commons, Gate Seven).
export const PATH_STYLES = Object.freeze({
  footpath: Object.freeze({ meander: 0.35, breathe: 0.12, ragged: 0.09, fringe: [0.12, 0.28], grit: 0.14, trodden: 0.18, earth: 0.1, stones: 0.2, passes: 3 }),
  paved: Object.freeze({ meander: 0, breathe: 0, ragged: 0, fringe: [0.06, 0], grit: 0.03, trodden: 0, earth: 0, stones: 0, passes: 2 }),
});
export const pathStyleOf = (district) => PATH_STYLES[district?.look?.paths] || PATH_STYLES.footpath;

// A smooth noise along the path, -1..1, from a seed: a few sine waves at odd frequencies.
function wobble(seed) {
  const rng = createSeededRng(`footpath|${seed}`);
  const waves = [0.21, 0.47, 1.13].map((f) => ({ f: f * (0.8 + rng() * 0.4), p: rng() * Math.PI * 2, a: rng() }));
  const total = waves.reduce((s, w) => s + w.a, 0) || 1;
  return (s) => waves.reduce((v, w) => v + w.a * Math.sin(s * w.f + w.p), 0) / total;
}

// Each corner held to its last few metres: a point is put either side of it, `reach` back along each leg, so the
// rounding below only works inside that reach and a long leg stays where the street is (a 90° bend ends about half a
// metre inside its corner, not metres; review, 2026-11-24).
const CORNER_REACH = 2;
function heldCorners(points) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i + 1 < points.length; i++) {
    const a = points[i - 1];
    const p = points[i];
    const b = points[i + 1];
    const la = Math.hypot(p.x - a.x, p.z - a.z);
    const lb = Math.hypot(b.x - p.x, b.z - p.z);
    if (la > 1e-6) {
      const k = Math.min(CORNER_REACH, la / 2) / la;
      out.push({ x: p.x + (a.x - p.x) * k, z: p.z + (a.z - p.z) * k });
    }
    out.push(p);
    if (lb > 1e-6) {
      const k = Math.min(CORNER_REACH, lb / 2) / lb;
      out.push({ x: p.x + (b.x - p.x) * k, z: p.z + (b.z - p.z) * k });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

// Chaikin corner cutting: corners rounded, the ends kept where they are.
function rounded(points, passes = 3) {
  let pts = heldCorners(points);
  for (let n = 0; n < passes; n++) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

// Evenly spaced points along a polyline, about `step` apart.
function resample(points, step) {
  const out = [points[0]];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

// The footpath's centre line and half-width at each point: rounded corners, a meander that dies away at both
// ends (so it still meets the gate, the green or the next street where the street does), a width that breathes.
export function footpathLine(points, width, seed, style = PATH_STYLES.footpath) {
  const { meander, breathe, passes } = style;
  let pts = points.map(([x, z]) => ({ x, z }));
  // A ring (the shore path) comes back to where it began. Its seam is moved to the middle of its first side, so the
  // corner it began on is rounded like any other, and the two ends meet on a straight, the same way and width.
  const closed = pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 1e-6;
  if (closed) {
    const mid = { x: (pts[0].x + pts[1].x) / 2, z: (pts[0].z + pts[1].z) / 2 };
    pts = [mid, ...pts.slice(1), mid];
  }
  const base = resample(rounded(pts, passes), 0.6);
  const side = wobble(`${seed}|side`);
  const girth = wobble(`${seed}|width`);
  let s = 0;
  const lengths = base.map((p, i) => (i ? (s += Math.hypot(p.x - base[i - 1].x, p.z - base[i - 1].z)) : 0));
  const total = s || 1;
  return base.map((p, i) => {
    const a = base[Math.max(0, i - 1)];
    const b = base[Math.min(base.length - 1, i + 1)];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const n = { x: -(b.z - a.z) / d, z: (b.x - a.x) / d };
    const t = lengths[i];
    const fade = Math.min(1, t / 3, (total - t) / 3);
    const off = side(t) * meander * fade;
    return { x: p.x + n.x * off, z: p.z + n.z * off, nx: n.x, nz: n.z, half: (width / 2) * (1 + girth(t * 1.7) * breathe * (closed ? fade : 1)), t };
  });
}

const hex = (c) => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
const solid = (c) => [...c, 1];
// What the middle of a path is trodden towards: an earthy brown, a little of it.
const TRODDEN = [0.45, 0.36, 0.26];
const clear = (c) => [...c, 0];
const mix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);
const shade = (c, k) => c.map((v) => Math.max(0, Math.min(1, v * k)));

// The footpath as flat triangles in the ground's plane (x, z), with a colour at every corner:
//   fringe: a worn band beyond the edge, the path's colour fading out over it, its outer edge ragged;
//   path:   the surface across in `across` strips, each corner speckled a little lighter or darker;
//   stones: small irregular pebbles scattered on it, a shade darker or lighter than the path.
// Returns { positions: [x, z, ...] per vertex, colors: [r, g, b, a, ...] }, three vertices a triangle: the fringe's
// outer edge is clear (alpha 0), so the path fades into whatever ground it lies on, lit or not.
export function footpathMesh(points, width, { seed, path, style = PATH_STYLES.footpath, across = 4 } = {}) {
  const line = footpathLine(points, width, seed, style);
  const rng = createSeededRng(`footpath|${seed}|grit`);
  const pathRGB = mix(hex(path), TRODDEN, style.earth);
  const fringeRGB = pathRGB;
  const positions = [];
  const colors = [];
  const tri = (pts, cols) => {
    for (let k = 0; k < 3; k++) {
      positions.push(pts[k].x, pts[k].z);
      colors.push(...cols[k]);
    }
  };
  const ragged = wobble(`${seed}|edge`);
  // Rows of vertices across the path at each point: fringe-out, edge, strips..., edge, fringe-out.
  const rows = line.map((p) => {
    const row = [];
    const [soft, rough] = style.fringe;
    const fringe = soft + rough * (0.5 + 0.5 * ragged(p.t * 2.3));
    const fringeR = soft + rough * (0.5 + 0.5 * ragged(p.t * 2.3 + 40));
    const edgeL = p.half * (1 + style.ragged * ragged(p.t * 3.1));
    const edgeR = p.half * (1 + style.ragged * ragged(p.t * 3.1 + 17));
    row.push({ x: p.x + p.nx * (edgeL + fringe), z: p.z + p.nz * (edgeL + fringe), c: clear(fringeRGB) });
    for (let j = 0; j <= across; j++) {
      const k = j / across;
      const o = edgeL * (1 - k) - edgeR * k;
      // Trodden harder down the middle, looser and paler at the sides, and gritty all over.
      const middle = 1 - Math.abs(k - 0.5) * 2;
      const grit = 1 - style.grit * 0.7 + rng() * style.grit;
      row.push({ x: p.x + p.nx * o, z: p.z + p.nz * o, c: solid(shade(mix(pathRGB, TRODDEN, style.trodden * middle), grit)) });
    }
    row.push({ x: p.x - p.nx * (edgeR + fringeR), z: p.z - p.nz * (edgeR + fringeR), c: clear(fringeRGB) });
    return row;
  });
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    for (let j = 0; j + 1 < a.length; j++) {
      // The fringe's outer corners fade into the grass's own colour; the rest is the path's.
      tri([a[j], b[j], b[j + 1]], [a[j].c, b[j].c, b[j + 1].c]);
      tri([a[j], b[j + 1], a[j + 1]], [a[j].c, b[j + 1].c, a[j + 1].c]);
    }
  }
  if (style.stones) {
    // A few small stones a metre, never on the fringe.
    const lightStone = solid(shade(pathRGB, 1.08));
    const darkStone = solid(shade(mix(pathRGB, [0.35, 0.3, 0.25], 0.35), 1));
    for (const p of line) {
      if (rng() > style.stones) continue;
      const along = (rng() - 0.5) * 0.5;
      const off = (rng() * 2 - 1) * p.half * 0.8;
      const cx = p.x + p.nx * off - p.nz * along;
      const cz = p.z + p.nz * off + p.nx * along;
      const r = 0.09 + rng() * 0.14;
      const c = rng() < 0.6 ? darkStone : lightStone;
      const sides = 5;
      const turn = rng() * Math.PI;
      for (let k = 0; k < sides; k++) {
        const a0 = turn + (k / sides) * Math.PI * 2;
        const a1 = turn + ((k + 1) / sides) * Math.PI * 2;
        const r0 = r * (0.75 + 0.25 * Math.sin(k * 2.1 + turn));
        const r1 = r * (0.75 + 0.25 * Math.sin((k + 1) * 2.1 + turn));
        tri([{ x: cx, z: cz }, { x: cx + Math.cos(a0) * r0 * 1.3, z: cz + Math.sin(a0) * r0 }, { x: cx + Math.cos(a1) * r1 * 1.3, z: cz + Math.sin(a1) * r1 }], [c, c, c]);
      }
    }
  }
  return { positions, colors };
}

// A round end where a path stops (at a green, a gate, a door), so it never ends square: a soft disc.
export function footpathCap(x, z, r, { path, seed, style = PATH_STYLES.footpath }) {
  const rng = createSeededRng(`footpath|${seed}|cap`);
  const pathRGB = solid(mix(hex(path), TRODDEN, style.earth));
  const edgeRGB = clear(mix(hex(path), TRODDEN, style.earth));
  const positions = [];
  const colors = [];
  const n = 14;
  const outer = r + Math.max(0.06, style.fringe[0] + style.fringe[1]);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2;
    const a1 = ((k + 1) / n) * Math.PI * 2;
    const w0 = 1 + (rng() - 0.5) * style.ragged * 1.3;
    const w1 = 1 + (rng() - 0.5) * style.ragged * 1.3;
    positions.push(x, z, x + Math.cos(a0) * r * w0, z + Math.sin(a0) * r * w0, x + Math.cos(a1) * r * w1, z + Math.sin(a1) * r * w1);
    colors.push(...pathRGB, ...pathRGB, ...pathRGB);
    positions.push(x + Math.cos(a0) * r * w0, z + Math.sin(a0) * r * w0, x + Math.cos(a0) * outer, z + Math.sin(a0) * outer, x + Math.cos(a1) * outer, z + Math.sin(a1) * outer);
    colors.push(...pathRGB, ...edgeRGB, ...edgeRGB);
    positions.push(x + Math.cos(a0) * r * w0, z + Math.sin(a0) * r * w0, x + Math.cos(a1) * outer, z + Math.sin(a1) * outer, x + Math.cos(a1) * r * w1, z + Math.sin(a1) * r * w1);
    colors.push(...pathRGB, ...edgeRGB, ...pathRGB);
  }
  return { positions, colors };
}

// A green as a lawn of its own shape rather than a perfect circle (owner, 2026-11-24): its edge wanders in and out
// round the circle the district gives it (by at most 1.4 × `amount` of its radius; nothing stands by a green's edge, so the place to stand is the same),
// and fades over a narrow fringe like the paths'. Same return shape as footpathMesh; `colour` is the green's.
export function greenOutline(x, z, r, seed, amount = 0.12) {
  const at = greenEdge(r, seed, amount);
  const n = Math.max(24, Math.round(r * 9));
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const reach = at(a);
    return { x: x + Math.cos(a) * reach, z: z + Math.sin(a) * reach };
  });
}

// How far a green's edge (greenOutline) reaches from its middle at angle a (radians, from +x toward +z).
export function greenEdge(r, seed, amount = 0.12) {
  const lumps = wobble(`${seed}|green`);
  return (a) => r * (1 + amount * lumps(a * 3.2) + amount * 0.4 * lumps(a * 7.9 + 11));
}

// `rings`: extra rings between the middle and the edge (fractions of the way out), for a lawn that must bend with
// the ground (the map's) rather than lie flat from its middle to its edge.
export function greenMesh(x, z, r, { colour, seed, amount = 0.12, fringe = 0.35, rings = [] }) {
  const edge = greenOutline(x, z, r, seed, amount);
  const inner = solid(hex(colour));
  const outer = clear(hex(colour));
  const positions = [];
  const colors = [];
  const toward = (p, k) => ({ x: x + (p.x - x) * k, z: z + (p.z - z) * k });
  for (let k = 0; k < edge.length; k++) {
    const a = edge[k];
    const b = edge[(k + 1) % edge.length];
    const out = (p) => {
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.hypot(dx, dz) || 1;
      return { x: p.x + (dx / d) * fringe, z: p.z + (dz / d) * fringe };
    };
    const steps = [...rings, 1];
    const first = toward(a, steps[0]);
    const second = toward(b, steps[0]);
    positions.push(x, z, first.x, first.z, second.x, second.z);
    colors.push(...inner, ...inner, ...inner);
    for (let i = 0; i + 1 < steps.length; i++) {
      const ia = toward(a, steps[i]);
      const ib = toward(b, steps[i]);
      const oa = toward(a, steps[i + 1]);
      const ob = toward(b, steps[i + 1]);
      positions.push(ia.x, ia.z, oa.x, oa.z, ob.x, ob.z, ia.x, ia.z, ob.x, ob.z, ib.x, ib.z);
      colors.push(...inner, ...inner, ...inner, ...inner, ...inner, ...inner);
    }
    const ao = out(a);
    const bo = out(b);
    positions.push(a.x, a.z, ao.x, ao.z, bo.x, bo.z, a.x, a.z, bo.x, bo.z, b.x, b.z);
    colors.push(...inner, ...outer, ...outer, ...inner, ...outer, ...inner);
  }
  return { positions, colors };
}

export const footpathSeed = (district, id) => hashString(`${district.id}|${id}`).toString(36);

// Footpath or lawn parts ({ positions: [x, z...], colors: [r, g, b, a...] }) as one flat BufferGeometry in the ground's
// plane, ready to lie down (rotated -90° about x), its vertex colours turned from sRGB to the linear light three.js
// reads them as. three.js is passed in (cdn.js says why).
export function groundGeometry(THREE, parts) {
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const positions = [];
  const colors = [];
  for (const { positions: p, colors: c } of parts) {
    for (let i = 0; i < p.length; i += 2) positions.push(p[i], -p[i + 1], 0);
    for (let i = 0; i < c.length; i += 4) colors.push(toLinear(c[i]), toLinear(c[i + 1]), toLinear(c[i + 2]), c[i + 3]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  // Facing straight up once laid down, for a lit material (the map's); an unlit one ignores it.
  const normals = new Float32Array(positions.length);
  for (let i = 2; i < normals.length; i += 3) normals[i] = 1;
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return geometry;
}

// A district's ways ({ id, points, width, loop }) as footpath parts, each open end capped: what ground.js draws on foot
// (shore path, gate paths, streets) and, for the streets, what the map lays over its ground.
export function wayParts(district, ways, path, style = pathStyleOf(district)) {
  const parts = [];
  for (const way of ways) {
    if (way.points.length < 2) continue;
    const seed = footpathSeed(district, way.id);
    parts.push(footpathMesh(way.points, way.width, { seed, path, style }));
    if (way.loop) continue;
    for (const [x, z] of [way.points[0], way.points[way.points.length - 1]]) parts.push(footpathCap(x, z, way.width / 2, { path, seed: `${seed}|${x}|${z}`, style }));
  }
  return parts;
}

