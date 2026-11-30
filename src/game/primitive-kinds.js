// The primitive pieces a province can be built from with no model at all (docs/province-builder.md). PURE DATA.
// Each is drawn by src/game/seaside-follies.js (or src/game/stand-ins.js for a building's understudy).
// `meshes` is how many things the renderer draws for one, for the draw budget; `r` the ground it takes.
export const PRIMITIVES = Object.freeze({
  cottage: { meshes: 5, solid: true },
  "flamingo-float": { meshes: 5, r: 2.4 },
  parasol: { meshes: 4, r: 0.35, solid: true },
  "beach-ball": { meshes: 6, r: 0.9, solid: true },
  lamp: { meshes: 3, r: 0.3, solid: true },
  planter: { meshes: 2, r: 0.5, solid: true },
  mailbox: { meshes: 3, r: 0.3, solid: true },
  bench: { meshes: 2, r: 0.9, solid: true },
});

// A building's understudy, by shape (src/game/stand-ins.js).
export const STAND_IN_MESHES = Object.freeze({ shop: 6, kiosk: 4, tower: 4 });

// What the street dressing is chosen from, and the bigger pieces that also show in the map's miniature.
export const DRESSING_KINDS = Object.freeze(["lamp", "planter", "mailbox", "bench"]);
export const SHOWPIECE_KINDS = Object.freeze(["parasol", "beach-ball"]);

export function primitiveRadius(item) {
  if (item.kind === "cottage") return Math.hypot(item.w, item.d) / 2;
  if (item.kind === "beach-ball") return item.radius || 0.9;
  if (item.kind === "flamingo-float") return 2.4 * (item.scale || 1);
  return PRIMITIVES[item.kind]?.r ?? 0.5;
}