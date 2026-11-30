// A layout made into its whole primitive scene: every authored piece, the generated variety joined to it, where
// each gate and door is, and the miniature for the map (docs/province-builder.md). PURE and deterministic, so the
// plan, the checks, the miniature and the build-time command all see the same scene.
import { coastPoint, insideCoast } from "@/game/coast";
import { dressStreets, homesAlong, pathKeepOut } from "@/game/dressing";
import { miniaturePieces } from "@/game/district-preview";
import { DRESSING_KINDS, SHOWPIECE_KINDS, primitiveRadius } from "@/game/primitive-kinds";
import { normaliseLayout } from "./format";

const DEG = Math.PI / 180;

// The same margins as a walkable district (src/game/districts/pink-beak-atoll.js, `coast`).
export const SCENE = Object.freeze({ fenceInset: 1.5, spawnInset: 6.5, walkInset: 3, citizen: 0.42, shore: 0.9, pond: 8.5, scale: 0.6 });

const LANDMARK_R = { "flamingo-float": 2.4, "beach-ball": 1.6, parasol: 1.2 };

function doorOf(item) {
  const out = item.r + SCENE.citizen + 0.3;
  return { x: item.x + Math.sin(item.ry * DEG) * out, z: item.z - Math.cos(item.ry * DEG) * out };
}

export function sceneOf(input) {
  const layout = normaliseLayout(input);
  const { terrain } = layout;
  const coast = terrain.coast;
  const lagoon = terrain.lagoon;
  const gates = layout.gates.map((g, i) => ({ id: `gate-${i + 1}`, at: g.at, point: coastPoint(coast, g.at, SCENE.fenceInset), spawn: coastPoint(coast, g.at, SCENE.spawnInset) }));
  const landmark = { ...layout.landmark, r: LANDMARK_R[layout.landmark.kind] * layout.landmark.size };
  const buildings = layout.buildings.map((b) => {
    const r = Math.hypot(b.w, b.d) / 2;
    return { ...b, list: "buildings", r, door: doorOf({ ...b, r }) };
  });
  const authoredHomes = layout.homes.map((h) => {
    const r = Math.hypot(h.w, h.d) / 2;
    return { ...h, kind: "cottage", list: "homes", r, door: doorOf({ ...h, r }) };
  });
  const authoredDressing = layout.dressing.map((d) => ({ ...d, list: "dressing", r: primitiveRadius(d) }));

  const lanes = gates.flatMap((g) => [0, 0.25, 0.5, 0.75, 1].map((k) => ({ x: g.point.x + (g.spawn.x - g.point.x) * k, z: g.point.z + (g.spawn.z - g.point.z) * k, r: 2.4 })));
  const wet = lagoon.map((l) => ({ ...l, r: l.r + SCENE.shore + 0.5 }));
  const doors = [...buildings, ...authoredHomes].map((item) => ({ ...item.door, r: 0.9 }));
  const fixed = [...wet, ...lanes, ...pathKeepOut(layout.paths), landmark, ...buildings, ...authoredHomes, ...authoredDressing, ...doors];
  const inside = (p, r) => insideCoast(coast, p, SCENE.walkInset + r);
  const paths = layout.paths.filter((p) => p.points.length >= 2);
  const generatedHomes = homesAlong({ seed: `${layout.generate.seed}:homes`, paths, count: layout.generate.homes, keepOut: fixed, inside }).map((h) => {
    const r = primitiveRadius(h);
    return { ...h, r, door: doorOf({ ...h, r }) };
  });
  const generatedDressing = dressStreets({
    seed: `${layout.generate.seed}:dressing`,
    paths,
    count: layout.generate.dressing,
    kinds: DRESSING_KINDS,
    keepOut: [...fixed, ...generatedHomes, ...generatedHomes.map((h) => ({ ...h.door, r: 0.8 }))],
    inside,
    colours: { lamp: terrain.path, planter: "#12B886", mailbox: "#F0527A", bench: "#5B8DEF" },
  }).map((d) => ({ ...d, r: primitiveRadius(d) }));

  const homes = [...authoredHomes, ...generatedHomes];
  const dressing = [...authoredDressing, ...generatedDressing];
  const scale = SCENE.scale;
  const showpieces = [
    ...buildings.filter((b) => b.label).slice(0, 3).map((b) => ({ x: b.x, z: b.z, piece: { kind: "building", ref: b.id, shape: b.shape, w: b.w * scale, d: b.d * scale, h: b.h * scale, wall: b.wall, roof: b.roof, radius: (Math.max(b.w, b.d) * scale) / 2 } })),
    ...homes.slice(0, 3).map((h) => ({ x: h.x, z: h.z, piece: { kind: "cottage", ref: h.id, w: h.w * scale, d: h.d * scale, h: h.h * scale, wall: h.wall, roof: h.roof, radius: (Math.max(h.w, h.d) * scale) / 2 } })),
    ...dressing.filter((d) => SHOWPIECE_KINDS.includes(d.kind)).slice(0, 2).map((d) => ({ x: d.x, z: d.z, piece: { kind: d.kind, ref: d.id, colour: d.colour, radius: 1 } })),
  ];
  return { layout, coast, lagoon, gates, paths: layout.paths, landmark, buildings, homes, dressing, miniature: miniaturePieces(landmark, showpieces) };
}