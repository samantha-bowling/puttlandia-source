// The garden's tonics (docs/design/produce-show.md, phase 2): what a player can do to a growing vegetable plant so its
// vegetables come up different when it ripens. Constants only, so the garden's save code (src/game/home-layout.js) can
// read them without a loop of imports; what tonics do is src/game/crop-dress.js, how a plant is tended
// src/game/tonics.js, where tonics come from src/rpg/tonics.js.
//
// APPEND-ONLY: ids are kept in saves (a spot's `treat`, the garden's `treated` and `almanac`).
//   only    the one plant it works on (a vegetable's own signature tonic), or absent for any vegetable plant
//   finish  a finish drawn on the vegetables (src/game/surface.js)
//   season  the season it can be used in (Frosted, in Frost)
//   earned  never in the starter tin or the monthly round: won at the show (phase 3)
//   shape, moves, colour, face  what kind of change it is (phase 4a), for the Almanac and the picker
export const TONICS = Object.freeze(Object.assign(Object.create(null), {
  curl: Object.freeze({ only: "marrow" }),
  egg: Object.freeze({ only: "eggplant" }),
  cloud: Object.freeze({ only: "broccoli" }),
  topsy: Object.freeze({ only: "carrot" }),
  dragon: Object.freeze({ only: "chilli" }),
  float: Object.freeze({}),
  ghost: Object.freeze({ earned: true }),
  giant: Object.freeze({ earned: true }),
  face: Object.freeze({}),
  moustache: Object.freeze({}),
  glitter: Object.freeze({ finish: "glitter" }),
  glazed: Object.freeze({ finish: "glazed" }),
  velvet: Object.freeze({ finish: "velvet" }),
  frosted: Object.freeze({ finish: "frosted", season: "frost" }),
  glow: Object.freeze({ finish: "glow" }),
  // Phase 4a (docs/design/produce-show.md, section 2): shape, presence, colour, finish and faces.
  tiny: Object.freeze({ shape: true }),
  squash: Object.freeze({ shape: true }),
  stretch: Object.freeze({ shape: true }),
  wobble: Object.freeze({ moves: true }),
  spin: Object.freeze({ moves: true }),
  shy: Object.freeze({ moves: true }),
  hop: Object.freeze({ moves: true }),
  music: Object.freeze({ moves: true }),
  paint: Object.freeze({ colour: true }),
  midnight: Object.freeze({ colour: true }),
  sunset: Object.freeze({ colour: true }),
  inside: Object.freeze({ colour: true }),
  stripes: Object.freeze({ colour: true }),
  prism: Object.freeze({ finish: "prism" }),
  polka: Object.freeze({ finish: "polka" }),
  marble: Object.freeze({ finish: "marble" }),
  choc: Object.freeze({ finish: "choc" }),
  pearl: Object.freeze({ finish: "pearl" }),
  sleepy: Object.freeze({ face: true }),
  sing: Object.freeze({ face: true }),
}));
export const TONIC_IDS = Object.freeze(Object.keys(TONICS));
export const isTonic = (id) => typeof id === "string" && Boolean(TONICS[id]);
// The most tonics one plant can take: one while young, one more once leafy.
export const MOST_TONICS = 2;

// The named hybrids (phase 4b, docs/design/produce-show.md 2.6): two tonics that make something of their own, with a
// twist (src/game/crop-dress.js). `only`: the one vegetable it grows on. APPEND ONLY: an id is the Almanac's.
export const HYBRIDS = Object.freeze(Object.assign(Object.create(null), {
  daydreamer: Object.freeze({ pair: ["float", "face"] }),
  haunt: Object.freeze({ pair: ["ghost", "face"] }),
  bigcheese: Object.freeze({ pair: ["giant", "face"] }),
  hose: Object.freeze({ pair: ["curl", "stretch"], only: "marrow" }),
  bonfire: Object.freeze({ pair: ["dragon", "glow"], only: "chilli" }),
  fog: Object.freeze({ pair: ["cloud", "ghost"], only: "broccoli" }),
  escapee: Object.freeze({ pair: ["topsy", "hop"], only: "carrot" }),
  disco: Object.freeze({ pair: ["paint", "glitter"] }),
  quail: Object.freeze({ pair: ["egg", "tiny"], only: "eggplant" }),
  choir: Object.freeze({ pair: ["music", "sing"] }),
  waltz: Object.freeze({ pair: ["spin", "music"] }),
}));
export const HYBRID_IDS = Object.freeze(Object.keys(HYBRIDS));
// The named hybrid two tonics on a plant make, or null.
export function hybridOf(plant, treat = []) {
  if (!Array.isArray(treat) || treat.length !== 2) return null;
  for (const id of HYBRID_IDS) {
    const h = HYBRIDS[id];
    if ((!h.only || h.only === plant) && h.pair.every((t) => treat.includes(t))) return id;
  }
  return null;
}
// A tonic id as a save keeps it: by shape, so a build that does not know a newer tonic still keeps it.
export const TONIC_ID = /^[a-z]{2,16}$/;
