// The car's Finish past paint: decals and trims (docs/economy.md, section 11.2; docs/design/m5-pastimes.md, 7.10). Pure
// data, no imports. Two sources:
//
// - FINISH_DESIGNS: thirteen hand-made designs, each dealt once: the Grand Opening's, the permanent shelf's, and (later)
//   show prizes. A shop piece names one by `design`.
// - The generator (owner, 2026-11-14; the mockups "Ministry Permits: second round", row 14): a month's decal is a MOTIF
//   in two of the month's theme colours, and its trim a TRIM_PART in a finish or the month's colours (a mascot from
//   MASCOTS), named from the theme's words as balls and trails are. A shop piece names one by `motif` and `colors`
//   (and `number` for the roundel), or by `part` with `finish`, `colors` and `mascot`.
//
// APPEND-ONLY, every list: ids are stored on devices, through the shop pieces that carry them.
//
// A decal is drawn on the car as a texture (src/lib/decal-art.js draws it; src/game/car-finish.js places it):
//   anchor  "flank" (both sides, mirrored unless `mirror` is false), "sill" (low on both sides) or "bonnet" (on top)
//   u       where along the car its centre sits, 0 at the front, 1 at the back
//   v       how high, 0 at the bottom of the side's band, 1 at its top (FINISH_BAND in src/lib/garage.js)
//   w       its length, as a share of the car's length; `aspect` its height over its length
// A trim is a part drawn from primitives on the car (`part`: rings, strip, mascot, flaps, spots). Nothing a decal or a
// trim does changes how a car drives.
export const FINISH_DESIGNS = Object.freeze([
  Object.freeze({ id: "pinstripe", kind: "decal", name: "Pinstripe", color: "#1F1B4D", anchor: "flank", u: 0.5, v: 0.78, w: 0.86, aspect: 0.06 }),
  Object.freeze({ id: "seven", kind: "decal", name: "The Seven", color: "#FFFFFF", anchor: "flank", u: 0.52, v: 0.5, w: 0.22, aspect: 1, mirror: false }),
  Object.freeze({ id: "racing-stripe", kind: "decal", name: "Racing Stripe", color: "#FFFFFF", anchor: "bonnet", u: 0.13, w: 0.24, aspect: 0.7 }),
  Object.freeze({ id: "flames", kind: "decal", name: "Flames", color: "#F2622E", anchor: "flank", u: 0.5, v: 0.45, w: 0.6, aspect: 0.32 }),
  Object.freeze({ id: "daisies", kind: "decal", name: "Daisies", color: "#FFFFFF", anchor: "flank", u: 0.5, v: 0.32, w: 0.46, aspect: 0.32, mirror: false }),
  Object.freeze({ id: "chequers", kind: "decal", name: "Checkers", color: "#1F1B4D", anchor: "sill", u: 0.5, v: 0.12, w: 0.6, aspect: 0.09 }),
  Object.freeze({ id: "windmill-sails", kind: "decal", name: "Windmill Sails", color: "#1B2F5E", anchor: "flank", u: 0.5, v: 0.5, w: 0.2, aspect: 1, mirror: false }),
  Object.freeze({ id: "flamingo", kind: "decal", name: "Flamingo", color: "#F48FB1", anchor: "flank", u: 0.5, v: 0.5, w: 0.26, aspect: 1.1 }),
  Object.freeze({ id: "whitewalls", kind: "trim", name: "Whitewalls", color: "#FFFFFF", part: "rings", colors: Object.freeze(["#FFFFFF"]) }),
  Object.freeze({ id: "chrome-strip", kind: "trim", name: "Chrome Strip", color: "#C9CED8", part: "strip", finish: "chrome" }),
  Object.freeze({ id: "bonnet-duck", kind: "trim", name: "Hood Duck", color: "#FFD43B", part: "mascot", mascot: "duck", colors: Object.freeze(["#FFD43B", "#F2622E"]) }),
  Object.freeze({ id: "mud-flaps", kind: "trim", name: "Mud Flaps", color: "#1F1B4D", part: "flaps", colors: Object.freeze(["#1F1B4D"]) }),
  Object.freeze({ id: "spotlamps", kind: "trim", name: "Spotlights", color: "#E8EBF2", part: "spots" }),
  // The car show's prize decals (docs/design/m5-pastimes.md 7.10): a Puttington sight, one a month, for First Prize or
  // better; never sold (SHOW_PRIZES in src/economy/prizes.js holds the pieces).
  Object.freeze({ id: "bandstand", kind: "decal", name: "The Bandstand", color: "#FFC533", anchor: "flank", u: 0.5, v: 0.5, w: 0.24, aspect: 1, source: "show" }),
  Object.freeze({ id: "duck-pond", kind: "decal", name: "The Duck Pond", color: "#9CC9E8", anchor: "flank", u: 0.5, v: 0.42, w: 0.3, aspect: 0.8, source: "show" }),
  // Volume Two's race day (docs/design/m8-volume-two.md 6.3): a checkered flag crossed with a duck's silhouette, ink and
  // gold, held from the race chapter's claim ("quest:v2-race", once it is due: from the volume's opening day) and never
  // sold (STORY_PRIZES in src/economy/prizes.js holds the piece; storyPrizesIn reads the claim).
  Object.freeze({ id: "marshal", kind: "decal", name: "The Marshal", color: "#FFC533", anchor: "flank", u: 0.5, v: 0.5, w: 0.26, aspect: 1, mirror: false, source: "ministry" }),
]);

// The generator's motifs: drawn in any two colours with an outline that reads on any paint (src/lib/decal-art.js).
// `noun` names it ("Snowglobe Flames"); a `numbered` motif carries a number 1 to 99 ("Foam Finger No. 42").
export const MOTIFS = Object.freeze([
  Object.freeze({ id: "flames", noun: "Flames", anchor: "flank", u: 0.5, v: 0.45, w: 0.6, aspect: 0.32 }),
  Object.freeze({ id: "bolt", noun: "Bolt", anchor: "flank", u: 0.5, v: 0.5, w: 0.5, aspect: 0.32 }),
  Object.freeze({ id: "stars", noun: "Stars", anchor: "flank", u: 0.5, v: 0.45, w: 0.5, aspect: 0.36, mirror: false }),
  Object.freeze({ id: "scallops", noun: "Scallops", anchor: "flank", u: 0.5, v: 0.78, w: 0.8, aspect: 0.16 }),
  Object.freeze({ id: "roundel", noun: "No.", anchor: "flank", u: 0.52, v: 0.5, w: 0.22, aspect: 1, mirror: false, numbered: true }),
  Object.freeze({ id: "pinstripe", noun: "Pinstripe", anchor: "flank", u: 0.5, v: 0.78, w: 0.86, aspect: 0.06 }),
  Object.freeze({ id: "chequers", noun: "Checkers", anchor: "sill", u: 0.5, v: 0.12, w: 0.6, aspect: 0.09 }),
  Object.freeze({ id: "polka-dots", noun: "Polka Dots", anchor: "flank", u: 0.5, v: 0.45, w: 0.5, aspect: 0.36, mirror: false }),
  Object.freeze({ id: "heart", noun: "Heart", anchor: "flank", u: 0.52, v: 0.5, w: 0.2, aspect: 0.9, mirror: false }),
  Object.freeze({ id: "crown", noun: "Crown", anchor: "flank", u: 0.52, v: 0.5, w: 0.24, aspect: 0.75, mirror: false }),
]);

// The generator's trims: what a part is made of. `finishes` for a metal part; `colors` how many of the month's colours
// it takes; a mascot's shape from MASCOTS.
export const TRIM_PARTS = Object.freeze([
  Object.freeze({ id: "strip", noun: "Strip", finishes: Object.freeze(["chrome", "brass", "copper"]), colors: 0 }),
  Object.freeze({ id: "rings", noun: "Walls", colors: 1 }),
  Object.freeze({ id: "flaps", noun: "Flaps", colors: 2 }),
  Object.freeze({ id: "mascot", noun: "", colors: 2 }),
]);

export const FINISH_METALS = Object.freeze({
  chrome: Object.freeze({ word: "Chrome", color: "#E3E7EF", metalness: 0.85, roughness: 0.22 }),
  brass: Object.freeze({ word: "Brass", color: "#E2B84A", metalness: 0.9, roughness: 0.3 }),
  copper: Object.freeze({ word: "Copper", color: "#C8733A", metalness: 0.9, roughness: 0.3 }),
});

// Bonnet mascots (owner, 2026-11-14), each from primitives in two colours.
export const MASCOTS = Object.freeze([
  Object.freeze({ id: "duck", noun: "Duck" }),
  Object.freeze({ id: "flamingo", noun: "Flamingo" }),
  Object.freeze({ id: "star", noun: "Star" }),
  Object.freeze({ id: "rocket", noun: "Rocket" }),
  Object.freeze({ id: "windmill", noun: "Windmill" }),
  Object.freeze({ id: "cow", noun: "Cow" }),
  Object.freeze({ id: "cupcake", noun: "Cupcake" }),
]);

export const FINISH_KINDS = Object.freeze(["decal", "trim"]);

export function designById(id) {
  return FINISH_DESIGNS.find((design) => design.id === id) || null;
}

export function motifById(id) {
  return MOTIFS.find((motif) => motif.id === id) || null;
}

export function trimPartById(id) {
  return TRIM_PARTS.find((part) => part.id === id) || null;
}

export function mascotById(id) {
  return MASCOTS.find((mascot) => mascot.id === id) || null;
}

const HEX = /^#[0-9A-F]{6}$/i;

// What a car draws for a decal or trim piece, from the piece's own fields: a hand-made design, or a generated one.
// Null for anything it does not know. The car and the shelf both draw from this, never from the piece's name.
export function finishLook(piece) {
  if (!piece) return null;
  if (piece.design) {
    const design = designById(piece.design);
    if (!design || design.kind !== piece.kind) return null;
    if (design.kind === "decal") return { kind: "decal", design: design.id, shape: design };
    return { kind: "trim", part: design.part, finish: design.finish || null, colors: design.colors || [], mascot: design.mascot || null };
  }
  if (piece.kind === "decal") {
    const motif = motifById(piece.motif);
    const colors = Array.isArray(piece.colors) ? piece.colors : [];
    if (!motif || colors.length !== 2 || !colors.every((c) => HEX.test(String(c)))) return null;
    return { kind: "decal", motif: motif.id, colors: [...colors], number: motif.numbered ? piece.number : null, shape: motif };
  }
  if (piece.kind === "trim") {
    const part = trimPartById(piece.part);
    const colors = Array.isArray(piece.colors) ? piece.colors : [];
    if (!part || colors.length !== part.colors || !colors.every((c) => HEX.test(String(c)))) return null;
    if (part.finishes && !part.finishes.includes(piece.finish)) return null;
    if (part.id === "mascot" && !mascotById(piece.mascot)) return null;
    return { kind: "trim", part: part.id, finish: piece.finish || null, colors: [...colors], mascot: piece.mascot || null };
  }
  return null;
}

// A look as one string, so an engine can tell two finishes of the same car apart.
export function lookKey(look) {
  if (!look) return "";
  if (look.design) return look.design;
  if (look.kind === "decal") return `${look.motif}:${look.colors.join("+")}${look.number ? `:${look.number}` : ""}`;
  return `${look.part}:${look.finish || ""}:${look.colors.join("+")}:${look.mascot || ""}`;
}
