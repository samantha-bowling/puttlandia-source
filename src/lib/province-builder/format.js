// The Province Builder's layout: one plain-JSON description of a whole primitive province (docs/province-builder.md).
// PURE. The in-app builder (/surveyor/builder), its drafts and the build-time command (qa/province-builder.qa.js)
// all read and write exactly this, through normaliseLayout, so a draft, an export and a build-time file of the
// same layout are the same bytes. A layout is authoring data: nothing a player runs ever reads one.
export const LAYOUT_FORMAT = "puttlandia/province-layout";
export const LAYOUT_VERSION = 1;

export const SHAPES = Object.freeze(["shop", "kiosk", "tower"]);
export const LANDMARK_KINDS = Object.freeze(["flamingo-float", "beach-ball", "parasol"]);
export const DRESSING_CHOICES = Object.freeze(["lamp", "planter", "mailbox", "bench", "parasol", "beach-ball"]);

export const LIMITS = Object.freeze({
  coord: [-70, 70],
  radius: [12, 60],
  amp: [-15, 15],
  spread: [5, 120],
  lobe: [1, 16],
  size: [0.5, 3],
  side: [1.5, 12],
  height: [1.5, 10],
  pathWidth: [1, 6],
  homes: [0, 24],
  dressing: [0, 60],
});
export const MAX = Object.freeze({ bumps: 8, lobes: 6, gates: 6, paths: 6, points: 16, buildings: 12, homes: 24, dressing: 60 });

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, k = 100) => Math.round(v * k) / k;
const num = (v, [lo, hi], fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? round(clamp(n, lo, hi)) : fallback;
};
const colour = (v, fallback) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : fallback);
const words = (v, max, fallback) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);
const slug = (v) => (typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v) ? v : null);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((item) => item && typeof item === "object") : []);
const bearing = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? round(((n % 360) + 360) % 360, 10) : 0;
};

// Any input, from a draft, a file or an edit, made into a complete, valid-shaped layout. Idempotent.
export function normaliseLayout(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const terrain = r.terrain && typeof r.terrain === "object" ? r.terrain : {};
  const coast = terrain.coast && typeof terrain.coast === "object" ? terrain.coast : {};
  const lm = r.landmark && typeof r.landmark === "object" ? r.landmark : {};
  const gen = r.generate && typeof r.generate === "object" ? r.generate : {};
  const seed = words(r.seed, 60, "PROVINCE-1");
  const ids = new Set();
  const idFor = (id, prefix, i) => {
    const base = slug(id) || `${prefix}-${i + 1}`;
    let v = base;
    // A number, trimmed to fit: an id already at the limit must still become a different one.
    for (let n = 2; ids.has(v); n++) v = `${base.slice(0, 40 - String(n).length - 1)}-${n}`;
    ids.add(v);
    return v;
  };
  const xz = (item) => ({ x: num(item.x, LIMITS.coord, 0), z: num(item.z, LIMITS.coord, 0) });
  const box = (item, w, d, h) => ({ w: num(item.w, LIMITS.side, w), d: num(item.d, LIMITS.side, d), h: num(item.h, LIMITS.height, h) });
  return {
    id: slug(r.id) || "new-province",
    name: words(r.name, 40, "New province"),
    seed,
    terrain: {
      ground: colour(terrain.ground, "#E9D49A"),
      path: colour(terrain.path, "#FFC2D3"),
      water: colour(terrain.water, "#5FD3C6"),
      coast: {
        radius: num(coast.radius, LIMITS.radius, 40),
        bumps: list(coast.bumps, MAX.bumps).map((b) => ({ at: bearing(b.at), amp: num(b.amp, LIMITS.amp, 0), width: num(b.width, LIMITS.spread, 40) })),
      },
      lagoon: list(terrain.lagoon, MAX.lobes).map((l) => ({ ...xz(l), r: num(l.r, LIMITS.lobe, 4) })),
    },
    gates: list(r.gates, MAX.gates).map((g) => ({ at: bearing(g.at) })),
    paths: list(r.paths, MAX.paths).map((p, i) => ({
      id: idFor(p.id, "path", i),
      width: num(p.width, LIMITS.pathWidth, 3),
      points: (Array.isArray(p.points) ? p.points : [])
        .filter((pt) => Array.isArray(pt))
        .slice(0, MAX.points)
        .map(([x, z]) => [num(x, LIMITS.coord, 0), num(z, LIMITS.coord, 0)]),
    })),
    landmark: {
      kind: LANDMARK_KINDS.includes(lm.kind) ? lm.kind : "flamingo-float",
      ...xz(lm),
      size: num(lm.size, LIMITS.size, 1),
      floats: Boolean(lm.floats),
      colour: colour(lm.colour, "#FF8FB1"),
    },
    buildings: list(r.buildings, MAX.buildings).map((b, i) => ({
      id: idFor(b.id, "building", i),
      label: words(b.label, 40, ""),
      shape: SHAPES.includes(b.shape) ? b.shape : "shop",
      ...xz(b),
      ry: bearing(b.ry),
      ...box(b, 6, 4, 4),
      wall: colour(b.wall, "#FFF8E7"),
      roof: colour(b.roof, "#F0527A"),
    })),
    homes: list(r.homes, MAX.homes).map((h, i) => ({ id: idFor(h.id, "home", i), ...xz(h), ry: bearing(h.ry), ...box(h, 4.4, 4, 4.2), wall: colour(h.wall, "#FFE9A8"), roof: colour(h.roof, "#F0527A") })),
    dressing: list(r.dressing, MAX.dressing).map((d, i) => ({
      id: idFor(d.id, "dressing", i),
      kind: DRESSING_CHOICES.includes(d.kind) ? d.kind : "lamp",
      ...xz(d),
      ry: bearing(d.ry),
      colour: colour(d.colour, "#F0527A"),
    })),
    generate: {
      seed: words(gen.seed, 60, seed),
      homes: Math.round(num(gen.homes, LIMITS.homes, 0)),
      dressing: Math.round(num(gen.dressing, LIMITS.dressing, 0)),
    },
  };
}

// The portable file: the layout under its format and version. Drafts store exactly this text.
export function exportLayout(layout) {
  return JSON.stringify({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, ...normaliseLayout(layout) }, null, 2);
}

// A file or a draft back to a layout: { layout } or { error: "format" | "json" }.
export function importLayout(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text));
  } catch {
    return { error: "json" };
  }
  if (!parsed || parsed.format !== LAYOUT_FORMAT || parsed.version !== LAYOUT_VERSION) return { error: "format" };
  return { layout: normaliseLayout(parsed) };
}

// The command to rebuild from a layout's seed, safe to paste into a shell. A seed is free text and an imported file
// can hold anything, so it goes in single quotes, where a shell runs nothing.
export function seedCommand(seed) {
  return `SEED='${String(seed).replace(/'/g, `'\\''`)}' npm run province:build`;
}
