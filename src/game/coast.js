// A district's natural coastline (docs/province-builder.md): the edge of a walkable district that is not a square.
// PURE: no three.js. Shared by the district (src/game/district-layout.js, src/game/district/ground.js) and the
// Province Builder (src/lib/province-builder/), so both draw and check the very same edge.
//
// A coastline is a circle of `radius` metres pushed out and pulled in by `bumps`, each { at, amp, width }: `amp`
// metres at the bearing `at` (degrees clockwise from north, north is -z), fading out over about `width` degrees.
// Every bearing has exactly one radius, so the outline never crosses itself and "inside" is one comparison.
const DEG = Math.PI / 180;
const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

// The bearing of a point seen from the middle, 0 to 360.
export function bearingOf(point) {
  return (Math.atan2(point.x, -point.z) / DEG + 360) % 360;
}

export function coastRadius(coast, bearing) {
  let r = coast.radius;
  for (const bump of coast.bumps || []) {
    const d = wrap(bearing - bump.at) / bump.width;
    r += bump.amp * Math.exp(-d * d);
  }
  return r;
}

// The point on the coast at a bearing, `inset` metres in from the water's edge.
export function coastPoint(coast, bearing, inset = 0) {
  const r = coastRadius(coast, bearing) - inset;
  return { x: Math.sin(bearing * DEG) * r, z: -Math.cos(bearing * DEG) * r };
}

// The whole edge, `count` points clockwise from north.
export function coastOutline(coast, inset = 0, count = 96) {
  return Array.from({ length: count }, (_, i) => coastPoint(coast, (i * 360) / count, inset));
}

export function insideCoast(coast, point, inset = 0) {
  const d = Math.hypot(point.x, point.z);
  return d < 1e-9 || d <= coastRadius(coast, bearingOf(point)) - inset;
}

// A point past the line `inset` in from the edge, brought back to it along the way out from the middle.
export function pullInside(coast, point, inset = 0) {
  if (insideCoast(coast, point, inset)) return point;
  return coastPoint(coast, bearingOf(point), inset + 0.01);
}

// The nearest and furthest the coast comes, in metres from the middle.
export function coastRange(coast) {
  let min = Infinity;
  let max = -Infinity;
  for (let b = 0; b < 360; b += 1) {
    const r = coastRadius(coast, b);
    min = Math.min(min, r);
    max = Math.max(max, r);
  }
  return { min, max };
}

// Runs of fence `length` metres long along the line `inset` in from the edge, stretched a little so they meet
// all the way round, leaving a `gap` metres wide at each gate point. Each is { x, z, ry }: ry in radians, the
// way three.js turns a rail that lies along x.
export function coastRuns(coast, { inset, length, gates = [], gap }) {
  const ring = coastOutline(coast, inset, 720);
  const segments = [];
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    segments.push({ a, b, l, start: total });
    total += l;
  }
  const count = Math.max(1, Math.floor(total / length));
  const step = total / count;
  const pieces = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const s = (k + 0.5) * step;
    while (segments[j].start + segments[j].l < s) j++;
    const { a, b, l, start } = segments[j];
    const t = (s - start) / l;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < gap / 2 + length / 2)) continue;
    const tx = (b.x - a.x) / l;
    const tz = (b.z - a.z) / l;
    pieces.push({ x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, ry: Math.atan2(-tz, tx) });
  }
  return pieces;
}