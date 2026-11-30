// Starting points for the Province Builder (docs/province-builder.md). PURE and deterministic.
//   generateLayout(seed): a whole primitive province from a seed: coastline, water, landmark, a main street with
//     its businesses, gates, and generated homes and dressing along the street.
//   layoutFromDistrict(district): a hand-made district read back into a layout, so its look can be reused.
import { bearingOf } from "@/game/coast";
import { createSeededRng } from "@/game/rng";
import { gatePoint } from "@/game/district-layout";
import { normaliseLayout } from "./format";

const round = (v) => Math.round(v * 10) / 10;

const PALETTES = [
  { ground: "#E9D49A", path: "#FFC2D3", water: "#5FD3C6", walls: ["#FFF8E7", "#FFD0DB", "#CFE6FF"], roof: "#F0527A" },
  { ground: "#DCE8B0", path: "#F3EDDC", water: "#7CC6E8", walls: ["#FFE9A8", "#BDF0DC", "#FFF8E7"], roof: "#1F1B4D" },
  { ground: "#F0E8D2", path: "#FFE9A8", water: "#8FD9C8", walls: ["#E5DCFF", "#FFD0DB", "#FFF8E7"], roof: "#087A56" },
];

export function generateLayout(seed = "PROVINCE-1") {
  const rng = createSeededRng(`layout:${seed}`);
  const between = (a, b) => a + (b - a) * rng();
  const palette = PALETTES[Math.floor(rng() * PALETTES.length)];
  const radius = Math.round(between(38, 43));
  const bumps = [{ at: 180, amp: 5, width: 45 }, ...Array.from({ length: 3 }, (_, i) => ({ at: Math.round(40 + i * 100 + between(-20, 20)), amp: round(between(-3, 3)), width: Math.round(between(25, 50)) }))];
  const main = { x: round(between(-7, 5)), z: round(between(-12, -8)), r: round(between(6, 7.5)) };
  const side = rng() < 0.5 ? -1 : 1;
  const second = { x: round(main.x + side * between(6, 7.5)), z: round(main.z + between(-2, 2)), r: round(between(3.5, 4.5)) };
  const street = Math.round(radius * 0.52);
  const span = Math.round(radius * 0.5);
  const shapes = [
    { shape: "shop", label: "Shop", w: 8, d: 4, h: 4.5 },
    { shape: "kiosk", label: "Kiosk", w: 4, d: 4, h: 3.5 },
    { shape: "tower", label: "Lookout", w: 4, d: 4, h: 6 },
  ];
  return normaliseLayout({
    id: `province-${String(seed).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "1"}`,
    name: "New province",
    seed,
    terrain: { ground: palette.ground, path: palette.path, water: palette.water, coast: { radius, bumps }, lagoon: [main, second] },
    gates: [{ at: Math.round(between(80, 100)) }, { at: Math.round(between(260, 280)) }, { at: Math.round(between(350, 370)) % 360 }, { at: Math.round(between(160, 170)) }],
    paths: [{ id: "main-street", width: 3.2, points: [[-span, street - 3], [-Math.round(span / 2), street], [Math.round(span / 2), street], [span, street - 3]] }],
    landmark: { kind: "flamingo-float", x: main.x, z: main.z, size: 1, floats: true, colour: "#FF8FB1" },
    buildings: shapes.map((s, i) => ({ id: s.shape, ...s, x: (i - 1) * 12, z: street - 8, ry: 180, wall: palette.walls[i], roof: palette.roof })),
    homes: [],
    dressing: [
      { id: "parasol-1", kind: "parasol", x: round(main.x - side * (main.r + 4)), z: round(main.z + 3), colour: "#F0527A" },
      { id: "beach-ball", kind: "beach-ball", x: round(main.x - 2), z: round(main.z + main.r + 4), colour: "#FFC533" },
    ],
    generate: { seed, homes: 6, dressing: 14 },
  });
}

// A district's primitive shape, read back: its coast (or its square as a circle), its gates by bearing, its
// streets and shore path, its businesses, its other buildings and cottages as homes, its follies as dressing.
// Generated pieces come across as they stand, so the plan matches the district exactly.
export function layoutFromDistrict(district, name = district.id) {
  const follies = district.follies || [];
  const dressingKind = (kind) => (kind === "beach-ball" || kind === "parasol" ? kind : ["lamp", "planter", "mailbox", "bench"].includes(kind) ? kind : null);
  return normaliseLayout({
    id: district.id,
    name,
    seed: district.id,
    terrain: {
      ground: district.ground,
      path: district.look?.path,
      water: district.lagoon.colour,
      coast: district.coast ? { radius: district.coast.radius, bumps: district.coast.bumps } : { radius: district.half, bumps: [] },
      lagoon: district.lagoon.lobes,
    },
    gates: district.gates.map((gate) => ({ at: gate.at ?? Math.round(bearingOf(gatePoint(district, gate))) })),
    paths: [...(district.streets || []).map((s) => ({ id: s.id, width: s.width, points: s.points })), ...(district.shorePath?.length ? [{ id: "shore-path", width: 1.5, points: [...district.shorePath, district.shorePath[0]] }] : [])],
    landmark: { kind: district.landmark.floats ? "flamingo-float" : "beach-ball", x: district.landmark.x, z: district.landmark.z, size: 1, floats: Boolean(district.landmark.floats), colour: district.look?.flamingo },
    buildings: district.buildings.filter((b) => b.label).map((b) => ({ id: b.id, label: b.id, shape: b.standIn.shape, x: b.x, z: b.z, ry: b.ry, w: b.standIn.w, d: b.standIn.d, h: b.standIn.h, wall: b.standIn.wall, roof: b.standIn.roof })),
    homes: [
      ...district.buildings.filter((b) => !b.label).map((b) => ({ id: b.id, x: b.x, z: b.z, ry: b.ry, w: b.standIn.w, d: b.standIn.d, h: b.standIn.h, wall: b.standIn.wall, roof: b.standIn.roof })),
      ...follies.filter((f) => f.kind === "cottage").map((f) => ({ id: f.id, x: f.x, z: f.z, ry: f.ry, w: f.w, d: f.d, h: f.h, wall: f.wall, roof: f.roof })),
    ],
    dressing: follies
      .filter((f) => dressingKind(f.kind))
      .map((f, i) => ({ id: f.id || `${f.kind}-${i + 1}`, kind: f.kind, x: f.x, z: f.z, ry: f.ry || 0, colour: f.colour || f.canopy })),
    generate: { seed: district.id, homes: 0, dressing: 0 },
  });
}