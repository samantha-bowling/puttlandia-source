// The lie of the land on the world map: where the ground is, how high, what colour, where the roads run,
// and where a car may not go. Pure arithmetic, no three.js: the engine (src/game/overworld.js) draws what
// this describes, and the tests check it (every hole on dry land, every road joined up).
//
// The map is ONE country with the sea round it, not a set of islands. Each province is a square block of it,
// but nothing draws the square: province colours bleed into one another over a wide, wandering border, the
// country between the places rolls a little, and the scatter of each province runs on into its neighbour's.
// In the middle of a block stands the province's place (drawn by the engine) on the same ground as the rest:
// once a place has arrived the engine hands its own ground over (`setPlaceGround`: heights, colours and any
// pond the kit has inside it), and the map takes it in, so there is no rim, no lake and no seam. Country
// lanes wander between the provinces and past each hole's small green (see Roads); no road circles a place.
// Each province has an oversized landmark out in its country (`landmarks`). Along the lanes stand roadside
// signs and, here and there, a roadside stop (a diner, a filling station, a motel): these belong to no
// province (`roadside`).
//
// `world` (built by src/routes/world.jsx from src/lib/world.js):
//   block       metres from one province's middle to the next
//   hub         { id, x, z, reach, ring, color }
//   provinces   [{ id, state: "open" | "locked", x, z, reach, ring, setting: "lawn" | "lagoon",
//                  parent, color, landmark, pois: [{ id, x, z, bearing }] }]
//   (`setting` no longer shapes the ground: every place stands on the shared country.)

import { LOCK_MODEL, outsideWater, waterById, waterShapes } from "../lib/waters";
import { WATER_COURSES } from "../lib/water-courses";
import { hashString } from "./rng";
import { greenIdOf } from "../lib/green-ids";
import { SEASON_MONTHS } from "../lib/clock";

export const WATER = -0.9;
// The roads are level, this high, everywhere.
export const ROAD_Y = 0.3;
export const ROAD_HALF_WIDTH = 3.1;
// The bridge the map stands wherever a lane crosses one of the nation's waters (Polyfork's occupation bridge): its
// length along the lane, its width, how high its deck is and how high its parapet stands over the deck, in its own
// metres. It is scaled to the crossing (bridgeScale below), so the stops on it know where its edges are.
export const BRIDGE_MODEL = Object.freeze({ asset: "road-overbridge-414614", length: 12, width: 4, deck: 6.3, parapet: 0.99 });
// The owner's covered bridge (models/props/covered-bridge.mjs, 2026-11-23), made to the plain bridge's own measures (12
// along the lane, 4 wide at the deck, the deck at 6.3), so it takes the same place at a crossing. Its colourways are
// dealt by the crossing's id.
export const COVERED_BRIDGE = Object.freeze({ asset: "own-covered-bridge", colorways: Object.freeze(["barn", "painted", "weathered"]) });
// How high a jetty's deck stands over the water, per unit of the map's scale: the dock model (lake-dock-run) has its
// walking surface 0.6 m over its own water line, and is drawn 1.5 times life size again (2 m bays at PROP_SCALE,
// fitted 1.2 bays wide over its 2.39 m), so 0.6 x 1.5 x 1.2 x 2 / 2.39 = 0.9.
export const JETTY_DECK = 0.9;
export const bridgeScale = (span) => Math.max(span / BRIDGE_MODEL.length, (ROAD_HALF_WIDTH * 2 + 1.2) / BRIDGE_MODEL.width);
// A green is drawn a little larger than it used to be, to sit among scenery drawn at the map's scale.
export const GREEN_RADIUS = 6;
// How close the car must be to a green to be "beside" it (its card offers Play). A drive ends within 2.6 of its stop,
// which is GREEN_RADIUS + 4.6 = 10.6 from the green's middle, and the car rolls on a touch: at 13 a car that had
// arrived could be left just outside, with no card (docs/milestones-review.md). 15 leaves room for that.
export const NEAR_GREEN = 15;
// Bunkers grow with the green, not with the scenery.
const BUNKER = GREEN_RADIUS / 4.4;
const LAKE_BED = -4;
// How wide the wandering border between two provinces' colours is, either side of the line.
const BLEND = 40; // times the map's scale
// How far a province's own colour leans towards its place's grass once the place has arrived.
const NEAR_PULL = 0.5;
// Offsets at which a place's own colours are looked up, for a soft edge.
const SOFT = [
  [2.2, 0.8],
  [-0.8, 2.2],
  [-2.2, -0.8],
  [0.8, -2.2],
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

// A seeded stream of numbers from 0 to 1 (mulberry32 over an FNV hash of the text), so that what is put
// where is the same for everyone and every time.
function stream(text) {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) {
    a ^= text.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Lost balls in each province each day, one of them golden.
export const BALLS_PER_PROVINCE = 10;

// Value noise on a lattice: the same everywhere, every time.
function lattice(ix, iz) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz);
  const b = lattice(ix + 1, iz);
  const c = lattice(ix, iz + 1);
  const d = lattice(ix + 1, iz + 1);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}

const hexToRgb = (hex) => {
  const n = parseInt(String(hex).replace("#", ""), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const PAPER = hexToRgb("#EADFC4");
const SAND = hexToRgb("#F0DFAE");
const SANDS = new Map();
// One facet in five or so a fleck: lighter grit, darker grit, now and then rust. Hashed from the facet's middle, so
// it stays put and every facet is its own.
const FLECKS = {
  grit: [hexToRgb("#a39b92"), hexToRgb("#3f3a36"), hexToRgb("#8a5340")],
  // The Moonpool's: white, a cool grey, now and then lilac, so the pale sand glints.
  glint: [hexToRgb("#ffffff"), hexToRgb("#b9bccb"), hexToRgb("#c7b8e6")],
};
function speckled(tint, x, z, kind) {
  const set = FLECKS[kind] || FLECKS.grit;
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  const k = n - Math.floor(n);
  const fleck = k < 0.12 ? set[0] : k < 0.22 ? set[1] : k < 0.25 ? set[2] : null;
  if (!fleck) return tint;
  return [tint[0] + (fleck[0] - tint[0]) * 0.75, tint[1] + (fleck[1] - tint[1]) * 0.75, tint[2] + (fleck[2] - tint[2]) * 0.75];
}
const sandOf = (shore) => {
  if (!SANDS.has(shore.sand)) SANDS.set(shore.sand, hexToRgb(shore.sand));
  return SANDS.get(shore.sand);
};
// Beaches drawn wider than the water's own sandy edge (the owner, 2026-11-28: "make the beach area more apparent"):
// the Duck Race's finish beach on the Mere's south shore, east of the Duckway's mouth. An ellipse ({ x, z } its
// middle, rx and rz its half-widths, map metres), sand fading out over its outer edge.
// Where the shore's own sand runs out, metres over the ground's zero (colorAt draws sand up to 0.2): nothing that
// grows stands below it.
export const SHORE_SAND = 0.3;
// `water`: the water a beach is on: it is drawn, and its summer things stand, only once that water has arrived and
// the beach is on dry land (the Moonpool's, by the Midnight Shire, is open sea until the Shire is open). `beach`: the
// beach a piece belongs to, where it is drawn in two.
export const BEACHES = [
  { id: "duck-race-beach", water: "mere", x: -118, z: -71, rx: 33, rz: 17 },
  // On up both banks of the river towards the finish pool and its bridge (capsules: from `a` to `b`, `r` wide).
  { id: "duck-race-beach-east", water: "mere", beach: "duck-race-beach", a: { x: -140, z: -74 }, b: { x: -142, z: -42 }, r: 9 },
  { id: "duck-race-beach-west", water: "mere", beach: "duck-race-beach", a: { x: -163, z: -72 }, b: { x: -166, z: -46 }, r: 6 },
  // Cinder Springs' west shore, below Cinder Parish (the owner, 2026-11-28: "different beaches throughout the world map
  // for flavor"): black volcanic sand. `sand` its own colour.
  { id: "cinder-springs-beach", water: "cinder-springs", a: { x: -173, z: 101 }, b: { x: -190, z: 122 }, r: 16, sand: "#6e6660", speckle: "grit" },
  { id: "cinder-springs-beach-south", water: "cinder-springs", beach: "cinder-springs-beach", a: { x: -190, z: 122 }, b: { x: -197, z: 155 }, r: 17, sand: "#6e6660", speckle: "grit" },
  // `speckle`: flecks of lighter and darker grit and a little rust through the sand (the owner, 2026-11-28).
  // Far Sound's south-west shore: a shingle beach, grey pebbles.
  // The Moonpool's north-east shore of the Midnight Shire: pale "moon sand" that glints (the owner, 2026-11-28).
  { id: "moonpool-beach", water: "moonpool", a: { x: -475.3, z: 450.8 }, b: { x: -434.8, z: 473.9 }, r: 17, sand: "#dfe0e8", speckle: "glint" },
  { id: "far-sound-beach", water: "far-sound", a: { x: 369, z: -107.6 }, b: { x: 401, z: -83 }, r: 19, sand: "#bdb6aa" },
];
// What stands on the beaches through the summer (the owner, 2026-11-28: "beach things during the summer so it aligns
// with the summer fair"): June to August, for everyone, whatever layer is up (src/game/overworld/waterside.js). The
// Duck Race's sandcastle is the story's own (src/rpg/lens/volume-two.js). `face` as a placed thing's: 0 towards +z,
// Math.PI towards the Mere.
const summerAt = (spot, prefix, face) => (id, asset, height, x, z, extra = {}) => ({ id: `${prefix}:${id}`, spot, asset, height, params: { at: "point", x, z, face, ...extra } });
const summer = summerAt("duck-race-beach", "summer-beach", Math.PI);
// Cinder Springs' black beach, looking east over the springs: geysers, a hot pool, a fire ring and a hammock.
const cinder = summerAt("cinder-springs-beach", "cinder-beach", Math.PI / 2);
// Far Sound's shingle, looking north-east over the water: boats pulled up, pots, nets, a boat shed.
const shingle = summerAt("far-sound-beach", "shingle-beach", 2.47);
// The Moonpool's moon sand, looking north-east over the water: a beach for after dark, the Midnight Shire's (cosy,
// not spooky): luminarias, lantern posts, sleeping bags and cushions for stargazing, a fire ring, the cocoa stand, a
// snowy owl on its nest box, a black swan pedalo and a swim raft out on the water.
const moon = summerAt("moonpool-beach", "moon-beach", 2.6);
// Whether a map's month ("YYYY-MM") is in the summer (clock.js SEASON_MONTHS); no month at all is today's.
export function inSummer(month, now = new Date()) {
  const m = /^\d{4}-(\d{2})$/.exec(String(month || ""));
  const n = m ? Number(m[1]) : now.getUTCMonth() + 1;
  return (SEASON_MONTHS.find((season) => season.key === "summer")?.months || []).includes(n);
}
export const BEACH_THINGS = [
  // The Mere's shore: parasols over deck chairs and towels, a row of huts behind, the kiosk at the east end, the flag.
  summer("parasol-a", "beach-parasol-fd4530", 1.8, -120, -74, { color: "#E9A23B", cap: "#FFF8E7" }),
  summer("chair-a", "striped-deck-chair-70b506", 0.9, -123, -75, { turn: -0.2, color: "#2a3f8f", cap: "#FFF8E7" }),
  summer("chair-b", "striped-deck-chair-70b506", 0.9, -117, -75.5, { turn: 0.2, color: "#e98aa6", cap: "#FFF8E7" }),
  summer("towel-a", "beach-towel-adb6c0", 0.06, -111, -76, { turn: Math.PI / 2, color: "#f2765c", cap: "#FFF8E7" }),
  summer("parasol-b", "beach-parasol-fd4530", 1.8, -100, -73, { color: "#7fb7c9", cap: "#FFF8E7" }),
  summer("towel-b", "beach-towel-adb6c0", 0.06, -97, -74.5, { turn: Math.PI / 2 + 0.2, color: "#2a3f8f", cap: "#FFF8E7" }),
  summer("towel-c", "beach-towel-adb6c0", 0.06, -103, -75, { turn: Math.PI / 2 - 0.15, color: "#e98aa6", cap: "#FFF8E7" }),
  summer("flag", "beach-flag-pole-2bf334", 3.2, -126, -69, { color: "#f2765c", cap: "#FFF8E7" }),
  summer("hut-a", "beach-hut-fc7649", 2.5, -117, -65, { color: "#FF9E8A", cap: "#f2765c", model: { colorway: "coral", stairs: true, roof: "#f2765c" } }),
  summer("hut-b", "beach-hut-fc7649", 2.5, -108, -65, { color: "#9fd8c4", cap: "#E9A23B", model: { colorway: "mint", stairs: true, roof: "#E9A23B" } }),
  summer("hut-c", "beach-hut-fc7649", 2.5, -99, -65, { color: "#7fb7c9", cap: "#f2765c", model: { colorway: "sky", stairs: true, roof: "#f2765c" } }),
  summer("kiosk", "beach-cafe-kiosk-9e8f6d", 2.2, -89, -66, { color: "#FFF8E7", cap: "#f2765c", model: { colorway: "sorbet", awning: "out", stripeA: "#f2765c", stripeB: "#FFF8E7", accent: "#E9A23B" } }),
  // Up the Duckway's east bank, looking across the river: a parasol and two chairs.
  summer("parasol-c", "beach-parasol-fd4530", 1.8, -137, -58, { face: -Math.PI / 2, color: "#f2765c", cap: "#FFF8E7" }),
  summer("chair-c", "striped-deck-chair-70b506", 0.9, -136.5, -61, { face: -Math.PI / 2, turn: 0.15, color: "#E9A23B", cap: "#FFF8E7" }),
  summer("chair-d", "striped-deck-chair-70b506", 0.9, -136.5, -55, { face: -Math.PI / 2, turn: -0.15, color: "#7fb7c9", cap: "#FFF8E7" }),
  cinder("geyser-a", "geyser-cone-2b5033", 6, -186, 108, { color: "#d8c25a", cap: "#5b5550", model: { colorway: "sulphur", climate: "lush", erupting: true } }),
  cinder("geyser-b", "geyser-cone-2b5033", 1.3, -200, 143, { color: "#d8c25a", cap: "#5b5550", model: { colorway: "sulphur", climate: "lush", erupting: false } }),
  cinder("pool", "hot-spring-pool-26312c", 0.9, -195, 128, { color: "#7fc9d8", cap: "#5b5550", model: { colorway: "blue-pool", climate: "lush", shape: "round", tiers: 2 } }),
  cinder("parasol", "beach-parasol-fd4530", 1.8, -189, 116, { color: "#f2765c", cap: "#FFF8E7" }),
  cinder("chair-a", "striped-deck-chair-70b506", 0.9, -187.5, 113.5, { turn: 0.2, color: "#f2765c", cap: "#FFF8E7" }),
  cinder("chair-b", "striped-deck-chair-70b506", 0.9, -190, 119, { turn: -0.2, color: "#E9A23B", cap: "#FFF8E7" }),
  cinder("towel", "beach-towel-adb6c0", 0.06, -196.5, 133, { turn: Math.PI / 2, color: "#E9A23B", cap: "#FFF8E7" }),
  cinder("fire", "stone-ring-campfire-8a0c6f", 0.6, -199, 138, { color: "#8a8580", cap: "#f2765c", model: { colorway: "granite-grey" } }),
  cinder("hammock", "hammock-on-posts-7d5c47", 1.4, -200, 153, { turn: Math.PI / 2, color: "#e98aa6", cap: "#8B5E3C" }),
  shingle("rowboat", "wooden-rowboat-916981", 0.8, 366.9, -112.5, { turn: 0.5, color: "#8B5E3C", cap: "#2a3f8f" }),
  shingle("dinghy", "rowing-dinghy-022673", 0.8, 371.7, -104.8, { turn: -0.3, color: "#f2765c", cap: "#FFF8E7", model: { colorway: "salmon" } }),
  shingle("shed", "beach-hut-fc7649", 2.5, 371.7, -95.9, { color: "#9fd8c4", cap: "#2a3f8f", model: { colorway: "mint", stairs: true, roof: "#2a3f8f" } }),
  shingle("pots", "lobster-pot-stack-d870f0", 1.1, 377.6, -98.8, { turn: 0.3, color: "#4f8a5b", cap: "#E9A23B", model: { colorway: "green-nylon", count: 4 } }),
  shingle("nets", "net-pile-0bd489", 0.6, 380.6, -95.2, { turn: 1.2, color: "#3d6fb0", cap: "#E9A23B", model: { colorway: "blue-nylon", floats: 0.6 } }),
  shingle("lifebuoy", "lifebuoy-on-a-post-57421b", 1.6, 385.8, -91.1, { color: "#f2765c", cap: "#FFF8E7", model: { colorway: "silvered", throwLine: true } }),
  shingle("kayak", "sea-kayak-97b592", 0.5, 392.3, -88.4, { turn: 0.4, color: "#f2765c", cap: "#2a3f8f", model: { colorway: "coral" } }),
  shingle("flag", "beach-flag-pole-2bf334", 3.2, 394.6, -84.0, { color: "#f2765c", cap: "#FFF8E7", model: { colorway: "white-paint", flag: "red" } }),
  moon("nest-box", "birdhouse-post-66d6c1", 1.8, -476.3, 452.5, { color: "#77726d", cap: "#4a4a5a", model: { colorway: "weathered-grey", mount: "top" } }),
  moon("owl", "snowy-owl-9e83d6", 0.45, -476.3, 452.5, { raise: 1.75, color: "#ebf1fc", cap: "#4a3d35" }),
  moon("luminaria-0", "paper-bag-luminaria-0e8a1a", 0.7, -471.6, 458.2, { turn: 0.0, color: "#3a3f66", cap: "#FFC247", model: { colorway: "midnight", motif: "moon-stars", lit: true } }),
  moon("luminaria-1", "paper-bag-luminaria-0e8a1a", 0.7, -464.1, 463.9, { turn: 0.9, color: "#3a3f66", cap: "#FFC247", model: { colorway: "midnight", motif: "moon-stars", lit: true } }),
  moon("luminaria-2", "paper-bag-luminaria-0e8a1a", 0.7, -456.0, 468.5, { turn: 1.8, color: "#3a3f66", cap: "#FFC247", model: { colorway: "midnight", motif: "moon-stars", lit: true } }),
  moon("luminaria-3", "paper-bag-luminaria-0e8a1a", 0.7, -447.6, 472.6, { turn: 2.7, color: "#3a3f66", cap: "#FFC247", model: { colorway: "midnight", motif: "moon-stars", lit: true } }),
  moon("lamp-a", "lantern-post-f47665", 2.6, -472.7, 452.0, { color: "#2a2e44", cap: "#FFC247" }),
  moon("lamp-b", "lantern-post-f47665", 2.6, -437.0, 472.3, { color: "#2a2e44", cap: "#FFC247" }),
  moon("lounger-a", "sun-lounger-2b2603", 0.6, -467.4, 454.0, { turn: 0.1, color: "#3d5a8a", cap: "#FFF8E7", model: { colorway: "promenade-blue" } }),
  moon("lounger-b", "sun-lounger-2b2603", 0.6, -464.9, 456.1, { turn: -0.1, color: "#3d5a8a", cap: "#FFF8E7", model: { colorway: "promenade-blue" } }),
  moon("sleeping-bag-a", "sleeping-bag-730d7d", 0.25, -460.4, 458.6, { turn: 0.3, color: "#3d6fb0", cap: "#e5d5c4", model: { colorway: "lake-blue", season: "summer" } }),
  moon("sleeping-bag-b", "sleeping-bag-730d7d", 0.25, -458.6, 460.2, { turn: -0.2, color: "#3d6fb0", cap: "#e5d5c4", model: { colorway: "lake-blue", season: "summer" } }),
  moon("blanket", "throw-blanket-f1ab26", 0.08, -455.6, 461.4, { turn: 0.6, color: "#616a7a", cap: "#e5d5c4", model: { colorway: "slate-wool", state: "draped" } }),
  moon("cushion-a", "cushion-121479", 0.3, -457.1, 462.3, { color: "#616a7a", cap: "#e5d5c4", model: { colorway: "slate-linen", shape: "round", pose: "flat" } }),
  moon("cushion-b", "cushion-121479", 0.3, -454.9, 463.1, { color: "#616a7a", cap: "#e5d5c4", model: { colorway: "slate-linen", shape: "round", pose: "flat" } }),
  moon("fire", "stone-ring-campfire-8a0c6f", 0.6, -450.1, 465.9, { color: "#8a8580", cap: "#f2765c", model: { colorway: "granite-grey" } }),
  moon("chair-a", "folding-camp-chair-2fc7d1", 0.9, -453.2, 466.6, { turn: -0.6, color: "#3d5a8a", cap: "#2a2e44" }),
  moon("chair-b", "folding-camp-chair-2fc7d1", 0.9, -448.6, 468.8, { turn: 0.6, color: "#6a5a9a", cap: "#2a2e44" }),
  moon("marshmallows", "marshmallow-stick-e955c7", 0.9, -449.3, 464.6, { turn: 0.4, color: "#c09478", cap: "#e3e2e5", model: { colorway: "silver-birch", season: "summer", toast: 0.5 } }),
  moon("tent", "dome-tent-9ee59d", 1.4, -447.6, 473.5, { color: "#52758c", cap: "#e5d5c4", model: { colorway: "turquoise", season: "summer", lit: true, fly: true } }),
  moon("cocoa", "hot-cocoa-stand-884f36", 2.2, -441.9, 474.9, { color: "#946e4b", cap: "#644024", model: { colorway: "timber", snow: 0, lit: true } }),
  moon("skiff", "lake-rowing-skiff-4916e7", 0.8, -433.3, 468.7, { turn: 0.5, color: "#3d6fb0", cap: "#e5d5c4", model: { colorway: "lake-blue", oars: "shipped", season: "summer" } }),
  moon("mushroom-0", "glowing-bonnet-mushroom-13f518", 0.5, -477.2, 455.8, { turn: 0.0, color: "#e3dfdb", cap: "#f9f6ef", model: { colorway: "moonlit", glow: "on", stage: "open" } }),
  moon("mushroom-1", "glowing-bonnet-mushroom-13f518", 0.5, -476.3, 458.0, { turn: 1.3, color: "#e3dfdb", cap: "#f9f6ef", model: { colorway: "moonlit", glow: "on", stage: "open" } }),
  moon("mushroom-2", "glowing-bonnet-mushroom-13f518", 0.5, -437.7, 477.1, { turn: 2.6, color: "#e3dfdb", cap: "#f9f6ef", model: { colorway: "moonlit", glow: "on", stage: "open" } }),
  moon("swan", "swan-pedal-boat-8dc50b", 1.6, -449.4, 452.9, { turn: 1.2, color: "#222222", cap: "#c2362f", model: { colorway: "black-swan", body: "#383432", wings: "#4a413c" } }),
  moon("raft", "swim-raft-6aefb5", 0.6, -437.5, 453.1, { color: "#3d6fb0", cap: "#e5d5c4", model: { colorway: "harbour-blue", season: "summer" } }),
  moon("lilies", "lily-pads-b0c5d0", 0.1, -467.4, 445.0, { color: "#4c5737", cap: "#e5d5c4", model: { colorway: "shaded-pool", season: "summer", blooms: 3 } }),
];

// The id and greens a zone's roads and waters are reckoned by: its own, except the season's fair, which is reckoned as
// one frozen fair (src/lib/world.js mapOf, `groundKey` and `groundGreens`), so nothing on the ground moves each season.
const groundIdOf = (zone) => zone.groundKey || zone.id;
const greensOf = (zone) => zone.groundGreens || zone.pois || [];
// Circles ({ x, z, r }) without repeats, the first of each kept.
function onceEach(circles) {
  const seen = new Set();
  return circles.filter((c) => {
    const key = `${c.x.toFixed(3)}|${c.z.toFixed(3)}|${c.r.toFixed(3)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// `options.waterCourses`: the stored courses of the arriving waters to draw by (src/lib/water-courses.js; the script that
// stores them passes its own).
// The canal locks (src/lib/waters.js LOCK_MODEL): one on each drawn water with `lock: true`, at the end where it meets
// another water, stood back from every other water's edge by half the lock's own length and a step more, so the whole
// lock is on the canal and its gates open onto the river. `s` is metres along the canal's line as the waterside reads it
// (negative: from its end); `face` turns the lock so its gates look toward the river. Each is { id, water, into, s, face, x, z }.
export function locksOf(waters) {
  const out = [];
  for (const shape of waters) {
    if (shape.kind !== "river" || !shape.lock || !shape.joined?.some(Boolean)) continue;
    const pts = shape.joined[1] ? shape.points : [...shape.points].reverse();
    const end = pts[pts.length - 1];
    const others = waters.filter((w) => w !== shape);
    const into = others.reduce((best, w) => { const d = outsideWater(w, end.x, end.z); return d < best.d ? { w, d } : best; }, { w: null, d: Infinity }).w;
    if (!into) continue;
    // Walk back up the canal until the lock's half length and a step more is clear of the river it meets.
    let back = 0;
    let at = { x: end.x, z: end.z };
    for (let i = pts.length - 1; i > 0; i--) {
      const q = pts[i];
      const p = pts[i - 1];
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      let found = false;
      for (let t = 0; t <= len; t += 0.25) {
        const x = q.x + ((p.x - q.x) * t) / len;
        const z = q.z + ((p.z - q.z) * t) / len;
        const half = shape.half * ((q.w ?? 1) + ((p.w ?? 1) - (q.w ?? 1)) * (t / len));
        const length = (LOCK_MODEL.length * 2 * half * LOCK_MODEL.over) / LOCK_MODEL.span;
        // Clear of every other water, not only the one it opens onto: a canal's last stretch can run inside another
        // river before it reaches the one it ends in (the Commons Cut through the Duckway to Buttermilk Creek).
        if (others.every((w) => outsideWater(w, x, z) > length / 2 + 2 * half * 0.25)) {
          back += t;
          at = { x, z };
          found = true;
          break;
        }
      }
      if (found) break;
      back += len;
    }
    // The river it opens onto: the water nearest the lock, which the canal reaches first (the Commons Cut meets the
    // Duckway before it ends in Buttermilk Creek).
    const onto = others.reduce((best, w) => { const d = outsideWater(w, at.x, at.z); return d < best.d ? { w, d } : best; }, { w: into, d: Infinity }).w;
    out.push(Object.freeze({ id: `${shape.id}-lock`, water: shape.id, into: onto.id, s: shape.joined[1] ? -back : back, face: shape.joined[1] ? 0 : Math.PI, x: at.x, z: at.z }));
  }
  return Object.freeze(out);
}

export function createGround(world, options = {}) {
  const block = world.block;
  const half = block / 2;
  // How much larger than life the scenery is drawn (MAP_SCALE in src/lib/world.js). Lengths that belong to
  // the land and its scenery are multiplied by it; lengths that belong to the car and the lanes are not.
  const S = world.scale || 1;
  const hub = { ...world.hub, state: "open", setting: "lawn", isHub: true, pois: [] };
  const zones = [hub, ...world.provinces].map((zone) => ({
    ...zone,
    // `options.groundColour(id, colour)`: the day's colour of a zone's ground (the frost's rime, src/game/seasons.js).
    rgb: zone.state === "locked" ? PAPER : hexToRgb(options.groundColour ? options.groundColour(zone.id, zone.color || "#8FCB6B") : zone.color || "#8FCB6B"),
    // The colour of the ground right round the place. The engine sets it once the place has arrived and
    // says what colour its own turf is, so the two meet without a line.
    nearRgb: null,
  }));
  const byId = new Map(zones.map((zone) => [zone.id, zone]));
  const open = zones.filter((zone) => zone.state === "open");

  // --- Roads ---------------------------------------------------------------------------------------
  // Country lanes, not rings and straight lines. The network is a graph:
  //   - a CROSSING where a lane passes from one open province to the next, somewhere along their border
  //     (not always the middle), and a GATE where it reaches a locked one;
  //   - a STOP beside each green, the lane running past it;
  //   - Puttington's gate, due south of its fountain, where its own road comes down to the country.
  // Inside each province its nodes are joined by the shortest set of lanes that reaches them all (a lane
  // network never crosses itself that way), each lane steering round the province's place, then bent by a
  // gentle, seeded meander and pushed clear of places and greens. Everything is the same for everyone.
  const ROAD_STEP = 3;
  // How far a lane keeps from the middle of a province: clear of its place, with a verge.
  const clearOf = (zone) => zone.reach + (zone.isHub ? 6 : 8) * S;
  const nodes = []; // { id, x, z, zoneIds: [..], kind: "crossing" | "gate" | "stop" | "town", dir?: [ux, uz], green? }
  const addNode = (node) => {
    nodes.push({ index: nodes.length, ...node });
    return nodes[nodes.length - 1];
  };
  const gates = [];
  const offsetAlong = (key, spread) => {
    const rng = stream(`${key}|crossing`);
    return (rng() * 2 - 1) * spread;
  };
  for (let i = 0; i < zones.length; i++) {
    for (let j = i + 1; j < zones.length; j++) {
      const a = zones[i];
      const b = zones[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const nextDoor = (Math.abs(Math.abs(dx) - block) < 1 && Math.abs(dz) < 1) || (Math.abs(Math.abs(dz) - block) < 1 && Math.abs(dx) < 1);
      if (!nextDoor) continue;
      const ux = dx / block;
      const uz = dz / block;
      // Along the border, a different way for each pair, and well clear of either side's greens. The season's fair
      // is reckoned as one frozen fair (`groundKey`, `groundGreens`: src/lib/world.js mapOf), so its borders are not
      // re-laid each season.
      const key = [groundIdOf(a), groundIdOf(b)].sort().join("~");
      const holes = [...greensOf(a), ...greensOf(b)];
      let slide = 0;
      for (let attempt = 0; attempt < 12; attempt++) {
        const candidate = attempt === 11 ? 0 : offsetAlong(`${key}#${attempt}`, 26 * S);
        const cx = (a.x + b.x) / 2 + uz * candidate;
        const cz = (a.z + b.z) / 2 + ux * candidate;
        slide = candidate;
        if (holes.every((poi) => Math.hypot(poi.x - cx, poi.z - cz) > 22 * S)) break;
      }
      const mx = (a.x + b.x) / 2 + uz * slide;
      const mz = (a.z + b.z) / 2 + ux * slide;
      if (a.state === "open" && b.state === "open") {
        addNode({ id: `${groundIdOf(a)}~${groundIdOf(b)}`, kind: "crossing", x: mx, z: mz, zoneIds: [a.id, b.id], dir: [ux, uz] });
        continue;
      }
      const [openOne, lockedOne, sign] = a.state === "open" ? [a, b, 1] : [b, a, -1];
      if (openOne.state !== "open" || lockedOne.state !== "locked" || lockedOne.parent !== openOne.id) continue;
      // The gate stands a little back from the border, on the open side.
      const gx = mx - sign * ux * 5;
      const gz = mz - sign * uz * 5;
      addNode({ id: `gate:${lockedOne.id}`, kind: "gate", x: gx, z: gz, zoneIds: [openOne.id], dir: [sign * ux, sign * uz] });
      gates.push({ id: lockedOne.id, x: gx, z: gz, ux: sign * ux, uz: sign * uz });
    }
  }
  // Each green has its stop beside it, the lane running past at a tangent, on the side that faces most of
  // its province's other nodes.
  const greens = [];
  for (const zone of open) {
    for (const poi of zone.pois || []) {
      const rx = Math.cos(poi.bearing);
      const rz = Math.sin(poi.bearing);
      const options = [
        [-rz, rx],
        [rz, -rx],
      ];
      const others = nodes.filter((node) => node.zoneIds.includes(zone.id));
      const score = ([tx, tz]) => others.reduce((sum, node) => sum + Math.hypot(poi.x + tx * 9 * S - node.x, poi.z + tz * 9 * S - node.z), 0);
      const [tx, tz] = options.sort((p, q) => score(p) - score(q))[0];
      const off = GREEN_RADIUS + 4.6;
      const stop = { x: poi.x + tx * off, z: poi.z + tz * off };
      const green = { id: poi.id, zoneId: zone.id, x: poi.x, z: poi.z, bearing: Math.atan2(poi.z - stop.z, poi.x - stop.x), stop };
      greens.push(green);
      addNode({ id: `stop:${poi.id}`, kind: "stop", x: stop.x, z: stop.z, zoneIds: [zone.id], dir: [tx, tz], green });
    }
  }
  // --- The nation's waters (src/lib/waters.js): lakes and rivers in the country between the provinces ----------
  const waters = waterShapes({
    block,
    scale: S,
    // The waters that have arrived by the map's month, those that came with their provinces as stored.
    month: world.month || null,
    courses: options.waterCourses || WATER_COURSES,
    variants: options.waterVariants || {},
    slotOf: (id) => {
      const zone = byId.get(id);
      return zone ? [Math.round(zone.x / block), Math.round(zone.z / block)] : null;
    },
    reachOf: (id) => byId.get(id)?.reach || 0,
    // Clear of the greens and places on the map, and of every place that will ever be (`reserved`: every province,
    // drawn or not, and the Border Crossing), so a water never changes with what a player has open. The season's fair
    // counts as one frozen fair (`groundGreens`).
    // Each circle once (the first time it comes), in the order the map has always given them: a river is pushed out
    // of the circles in turn, so a circle given twice would push it twice.
    // (Building the stored courses, `npm run waters:courses`: the provinces' landmarks too, for the waters that arrive.)
    avoidArriving: options.waterAvoid || [],
    avoid: onceEach([
      ...zones.flatMap((zone) => greensOf(zone).map((poi) => ({ x: poi.x, z: poi.z, r: GREEN_RADIUS + 14 * S }))),
      ...zones.map((zone) => ({ x: zone.x, z: zone.z, r: (zone.reach || 0) + 4 * S })),
      ...(world.reserved || []).flatMap((place) => [{ x: place.x, z: place.z, r: (place.reach || 0) + 4 * S }, ...(place.greens || []).map((g) => ({ x: g.x, z: g.z, r: GREEN_RADIUS + 14 * S }))]),
    ]),
  }).map((shape) => {
    const pts = shape.kind === "lake" ? shape.lobes.map((l) => ({ x: l.x, z: l.z, r: l.r })) : shape.points.map((p) => ({ ...p, r: shape.half }));
    const pad = 30 * S;
    return { ...shape, box: { x0: Math.min(...pts.map((p) => p.x - p.r)) - pad, x1: Math.max(...pts.map((p) => p.x + p.r)) + pad, z0: Math.min(...pts.map((p) => p.z - p.r)) - pad, z1: Math.max(...pts.map((p) => p.z + p.r)) + pad } };
  });
  // Metres outside the nearest of the nation's waters (negative in it), or Infinity far from all of them.
  function outsideWaters(x, z) {
    let best = Infinity;
    for (const shape of waters) {
      if (x < shape.box.x0 || x > shape.box.x1 || z < shape.box.z0 || z > shape.box.z1) continue;
      best = Math.min(best, outsideWater(shape, x, z));
    }
    return best;
  }
  // The same, with the waters blended where they meet (the owner, 2026-11-28: "more natural, softer shapes" where a
  // river runs into a lake): a smooth minimum of the distances, so the land's corner at a mouth is
  // rounded off by MOUTH_ROUND metres rather than coming to a point. The drawn ground only (`drawnHeightAt`, for
  // src/game/overworld/land.js): what stands and is sited by the water (landings, bridges, locks) keeps to the waters'
  // own edges, so it stays put whichever waters have arrived.
  const MOUTH_ROUND = 12 * S;
  function outsideWatersSoft(x, z) {
    // Blended only between a lake and the rivers that run into it, so two rivers running side by side are not
    // widened into one.
    let lake = Infinity;
    let river = Infinity;
    for (const shape of waters) {
      if (x < shape.box.x0 || x > shape.box.x1 || z < shape.box.z0 || z > shape.box.z1) continue;
      // A lake's lobes run together too, so its shore has no points where two of them meet (the Mere's, by the beach).
      const d = shape.kind === "lake" ? softLake(shape, x, z) : outsideWater(shape, x, z);
      if (shape.kind === "lake") lake = Math.min(lake, d);
      else river = Math.min(river, d);
    }
    let out = lake === Infinity || river === Infinity ? Math.min(lake, river) : smoothMin(lake, river, MOUTH_ROUND);
    // Where one river runs into another (the owner, 2026-11-28: "soften the other river mouths where it makes
    // sense"): the two blended near the join only, faded out over JOIN_REACH, so they stay their own shapes upstream.
    for (const join of joins) {
      const away = Math.hypot(x - join.x, z - join.z);
      if (away >= JOIN_REACH) continue;
      const k = MOUTH_ROUND * (1 - smooth(JOIN_REACH * 0.5, JOIN_REACH, away));
      if (k > 0) out = Math.min(out, smoothMin(outsideWater(join.a, x, z), outsideWater(join.b, x, z), k));
    }
    return out;
  }
  // Only the two nearest lobes are blended, so a shore of many lobes is rounded where two meet and not pulled back.
  // The rounding eases off by the water stops and the bridges' ends (a stop sat on a point of land between two of the
  // Mere's lobes would have been drawn into the water), so what stands at the water keeps its own edge.
  // Not until the stops and bridges are laid (the country's props are sited before them, by the rounding alone).
  let keepHard = null;
  let laidOut = false;
  function drawnWet(x, z) {
    if (!laidOut) return outsideWatersSoft(x, z);
    if (!keepHard) {
      keepHard = [
        ...waterStops.flatMap((stop) => [stop.seat, stop.bank, stop.foot, stop.cast, stop.park].filter((p) => p && Number.isFinite(p.x))),
        ...bridges.flatMap((bridge) => [-1, 1].map((end) => ({ x: bridge.x + Math.sin(bridge.yaw) * BRIDGE_MODEL.length * bridgeScale(bridge.span) * 0.5 * end, z: bridge.z + Math.cos(bridge.yaw) * BRIDGE_MODEL.length * bridgeScale(bridge.span) * 0.5 * end }))),
      ];
    }
    const soft = outsideWatersSoft(x, z);
    let keep = 0;
    for (const p of keepHard) {
      const away = Math.hypot(x - p.x, z - p.z);
      if (away < 14 * S) keep = Math.max(keep, 1 - smooth(5 * S, 14 * S, away));
    }
    return keep > 0 ? soft + (outsideWaters(x, z) - soft) * keep : soft;
  }
  const LOBE_ROUND = 8 * S;
  function softLake(shape, x, z) {
    let a = Infinity;
    let b = Infinity;
    for (const lobe of shape.lobes) {
      const d = Math.hypot(x - lobe.x, z - lobe.z) - lobe.r;
      if (d < a) [a, b] = [d, a];
      else if (d < b) b = d;
    }
    return b === Infinity ? a : smoothMin(a, b, LOBE_ROUND);
  }
  function smoothMin(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - (h * h * k) / 4;
  }
  // The river joins: a river's end in another river and not in a lake (Cinder Run off the Duckway, the Commons Cut into
  // Buttermilk Creek, ...).
  const JOIN_REACH = 40 * S;
  const JOIN_SKEW = Math.cos((35 * Math.PI) / 180);
  // The rivers' courses about the join, as unit vectors, the river from its end 15 metres in and the other along its
  // own line where the end meets it; side by side if within 35 degrees of each other.
  function sideBySide(river, end, other) {
    const pts = river.points;
    const inward = end === pts[0] ? pts : [...pts].reverse();
    const far = inward.find((p) => Math.hypot(p.x - end.x, p.z - end.z) > 15 * S) || inward[inward.length - 1];
    let k = 0;
    for (let i = 1; i < other.points.length; i++) if (Math.hypot(other.points[i].x - end.x, other.points[i].z - end.z) < Math.hypot(other.points[k].x - end.x, other.points[k].z - end.z)) k = i;
    const p = other.points[Math.max(0, k - 1)];
    const q = other.points[Math.min(other.points.length - 1, k + 1)];
    const ax = far.x - end.x, az = far.z - end.z, bx = q.x - p.x, bz = q.z - p.z;
    const cos = Math.abs(ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
    return cos > JOIN_SKEW;
  }
  const joins = [];
  for (const shape of waters) {
    if (shape.kind !== "river") continue;
    for (const end of [shape.points[0], shape.points[shape.points.length - 1]]) {
      if (waters.some((lake) => lake.kind === "lake" && outsideWater(lake, end.x, end.z) < 2 * S)) continue;
      const other = waters.find((it) => it !== shape && it.kind === "river" && outsideWater(it, end.x, end.z) < 2 * S);
      // Only where they meet at an angle: two rivers running side by side into their join would be run together into
      // one wide water, the strip of land between them drawn away (Holding Pattern into the Koi Stream).
      if (other && !sideBySide(shape, end, other)) joins.push({ x: end.x, z: end.z, a: shape, b: other, id: `${shape.id}>${other.id}` });
    }
  }
  // Whether (x, z) is within `within` metres of the nation's waters (or in one): the same answer as
  // `outsideWaters(x, z) < within`, from a grid of the waters' pieces, so it is quick (the lanes are laid onto their
  // bridges with many thousands of these questions, and a phone rebuilds the map on every arrival).
  const WET_CELL = 16 * S;
  // Two grids: one for "over the water" (within a couple of metres), one for a lane's verge.
  const WET_REACH = [2 * S, ROAD_HALF_WIDTH + 5 * S];
  let wetGrids = null;
  // Built when first asked, after the springs are drawn back from the lanes (which shortens a river).
  function buildWetGrids() {
    wetGrids = WET_REACH.map((most) => {
      const grid = new Map();
      const put = (x0, x1, z0, z1, item) => {
        for (let ix = Math.floor(x0 / WET_CELL); ix <= Math.floor(x1 / WET_CELL); ix++) {
          for (let iz = Math.floor(z0 / WET_CELL); iz <= Math.floor(z1 / WET_CELL); iz++) {
            const key = `${ix},${iz}`;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push(item);
          }
        }
      };
      for (const shape of waters) {
        if (shape.kind === "lake") {
          for (const lobe of shape.lobes) put(lobe.x - lobe.r - most, lobe.x + lobe.r + most, lobe.z - lobe.r - most, lobe.z + lobe.r + most, { lobe });
          continue;
        }
        const pts = shape.points;
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1];
          const q = pts[i];
          const reach = shape.half * Math.max(p.w ?? 1, q.w ?? 1) + most;
          put(Math.min(p.x, q.x) - reach, Math.max(p.x, q.x) + reach, Math.min(p.z, q.z) - reach, Math.max(p.z, q.z) + reach, { p, q, half: shape.half });
        }
      }
      return { most, grid };
    });
  }
  function nearWater(x, z, within) {
    if (!wetGrids) buildWetGrids();
    const use = wetGrids.find((g) => within <= g.most);
    if (!use) return outsideWaters(x, z) < within;
    const items = use.grid.get(`${Math.floor(x / WET_CELL)},${Math.floor(z / WET_CELL)}`);
    if (!items) return false;
    for (const item of items) {
      if (item.lobe) {
        if (Math.hypot(x - item.lobe.x, z - item.lobe.z) - item.lobe.r < within) return true;
        continue;
      }
      const { p, q, half } = item;
      const ex = q.x - p.x;
      const ez = q.z - p.z;
      const t = Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez || 1)));
      const h = half * ((p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t);
      if (Math.hypot(p.x + ex * t - x, p.z + ez * t - z) - h < within) return true;
    }
    return false;
  }

  // Where the car pulls up for Puttington: south of the fountain, where the town's own road comes down.
  const townGate = { x: hub.x, z: hub.z + hub.ring };
  const townNode = addNode({ id: "town", kind: "town", x: townGate.x, z: townGate.z, zoneIds: [hub.id], dir: [0, 1] });
  // The town's road comes straight down from the gate to a fork a little way south, and the lanes of the
  // country leave from there, so they never squeeze in round the gate itself.
  const townFork = addNode({ id: "town-fork", kind: "fork", x: townGate.x, z: townGate.z + 20 * S, zoneIds: [hub.id] });
  // A YARD where the road ends in a block with no holes of its own (the Border Crossing's lawn between
  // arrivals): just outside its place, on the side its road comes in from, so the road from its neighbour runs
  // on to the customs booth rather than stopping at the border (docs/province-continuity.md, Findings).
  for (const zone of open) {
    if (zone.isHub || (zone.pois || []).length) continue;
    const way = nodes.find((node) => node.kind === "crossing" && node.zoneIds.includes(zone.id));
    if (!way) continue;
    const l = Math.hypot(way.x - zone.x, way.z - zone.z) || 1;
    const d = clearOf(zone) + 6 * S;
    addNode({ id: `yard:${zone.id}`, kind: "yard", x: zone.x + ((way.x - zone.x) / l) * d, z: zone.z + ((way.z - zone.z) / l) * d, zoneIds: [zone.id] });
  }

  // A first course for a lane from a to b inside `zone`: straight, or round the place if that is in the way.
  function course(a, b, zone) {
    const R = clearOf(zone);
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const t = clamp(((zone.x - a.x) * ex + (zone.z - a.z) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    const near = Math.hypot(a.x + ex * t - zone.x, a.z + ez * t - zone.z);
    if (near > R) return [a, b];
    const from = Math.atan2(a.z - zone.z, a.x - zone.x);
    const to = Math.atan2(b.z - zone.z, b.x - zone.x);
    let sweep = to - from;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    const points = [a];
    const steps = Math.max(2, Math.ceil(Math.abs(sweep) / 0.35));
    for (let k = 1; k < steps; k++) {
      const angle = from + (sweep * k) / steps;
      // A little wider in the middle of the bend, like a lane round a field.
      const r = R + 6 * S + Math.sin((Math.PI * k) / steps) * 6 * S;
      points.push({ x: zone.x + Math.cos(angle) * r, z: zone.z + Math.sin(angle) * r });
    }
    points.push(b);
    return points;
  }
  // How much further than `clearOf` the lanes keep from a place at a given angle round it: 0 to 16 m (times
  // the map's scale), varying smoothly and differently round every place.
  function roomRound(zone, angle) {
    const seed = (zone.x * 0.0131 + zone.z * 0.0071) % 97;
    return noise(Math.cos(angle) * 1.6 + seed, Math.sin(angle) * 1.6 + seed * 0.61) * 16 * S;
  }
  const courseLength = (points) => points.reduce((sum, p, k) => (k ? sum + Math.hypot(p.x - points[k - 1].x, p.z - points[k - 1].z) : 0), 0);

  // A node's lane leaves it along its own direction (a crossing straight over the border, a stop past its
  // green): a lead point that far out, towards the other end.
  // A stop's lane passes its green at a tangent: across the stop's own direction (which points from the
  // green), one way or the other. Where a stop has two or more lanes, they leave it in opposite directions,
  // so the lane runs on past the green rather than turning back round it (see `passing`, set below).
  const passing = new Map(); // `${edgeIndex}:${nodeIndex}` -> 1 | -1
  function lead(node, other, distance, edgeIndex = -1) {
    if (!node.dir) return null;
    let [dx, dz] = node.dir;
    if (node.kind === "stop") {
      // One lane: straight out from the green. Two or more: along the tangent, each its own way.
      const sign = passing.get(`${edgeIndex}:${node.index}`);
      if (sign) [dx, dz] = [-dz * sign, dx * sign];
    } else if (node.kind === "crossing" || node.kind === "gate") {
      // Into whichever province the lane belongs to: away from the border.
      if ((other.x - node.x) * dx + (other.z - node.z) * dz < 0) [dx, dz] = [-dx, -dz];
    } else if (node.kind === "town") [dx, dz] = [0, 1];
    return { x: node.x + dx * distance, z: node.z + dz * distance };
  }

  // Each open zone's lanes: the shortest set of courses that joins all its nodes.
  const edges = []; // { a, b, zoneId, points: [{ x, z }], length }
  for (const zone of open) {
    // A toll gate is the end of its lane, never a way through: the gates join last, each to its nearest.
    const all = nodes.filter((node) => node.zoneIds.includes(zone.id));
    if (zone.isHub) edges.push({ a: townNode.index, b: townFork.index, zoneId: zone.id });
    const mine = all.filter((node) => node.kind !== "gate" && node.kind !== "town");
    const tollGates = all.filter((node) => node.kind === "gate");
    if (mine.length < 2 && !tollGates.length) continue;
    const joined = new Set([mine[0].index]);
    const cost = (p, q) => courseLength(course(p, q, zone));
    while (joined.size < mine.length) {
      let best = null;
      for (const p of mine) {
        if (!joined.has(p.index)) continue;
        for (const q of mine) {
          if (joined.has(q.index)) continue;
          const c = cost(p, q);
          if (!best || c < best.c) best = { p, q, c };
        }
      }
      joined.add(best.q.index);
      edges.push({ a: best.p.index, b: best.q.index, zoneId: zone.id });
    }
    for (const gate of tollGates) {
      if (!mine.length) continue;
      const nearest = [...mine].sort((p, q) => cost(gate, p) - cost(gate, q))[0];
      edges.push({ a: nearest.index, b: gate.index, zoneId: zone.id });
    }
  }

  // The lanes themselves: lead out of each end, round the place if need be, densified, bent, smoothed and
  // kept clear of places, greens, and the province's border (a lane belongs to its province).
  function lay(edge) {
    const zone = byId.get(edge.zoneId);
    const a = nodes[edge.a];
    const b = nodes[edge.b];
    const gap = Math.hypot(b.x - a.x, b.z - a.z);
    const leadLength = Math.min(12 * S, gap * 0.25);
    const la = lead(a, b, leadLength, edge.index);
    const lb = lead(b, a, leadLength, edge.index);
    const rough = [a, ...(la ? [la] : []), ...course(la || a, lb || b, zone).slice(1, -1), ...(lb ? [lb] : []), b];
    // Densify.
    const dense = [];
    for (let k = 0; k < rough.length - 1; k++) {
      const p = rough[k];
      const q = rough[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / ROAD_STEP));
      for (let i = 0; i < n; i++) dense.push({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n });
    }
    dense.push({ x: b.x, z: b.z });
    // Bend: a seeded meander across the lane, nothing at either end.
    const seed = stream(`${a.id}|${b.id}|meander`)() * 50;
    const total = dense.length - 1;
    const bent = dense.map((p, i) => {
      if (i === 0 || i === total) return p;
      const prev = dense[i - 1];
      const next = dense[i + 1];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const tl = Math.hypot(tx, tz) || 1;
      const t = i / total;
      const taper = Math.sin(Math.PI * t) ** 0.8;
      const along = (i * ROAD_STEP) / (34 * S);
      const w = ((noise(along + seed, seed * 0.37) - 0.5) * 2 * 9 + (noise(along * 2.3 + seed, 4.1) - 0.5) * 2 * 3) * S;
      return { x: p.x + (-tz / tl) * w * taper, z: p.z + (tx / tl) * w * taper };
    });
    // Only what is near this lane can be in its way (the lane moves a few metres at most from here on).
    let bx0 = Infinity;
    let bx1 = -Infinity;
    let bz0 = Infinity;
    let bz1 = -Infinity;
    for (const p of bent) {
      bx0 = Math.min(bx0, p.x);
      bx1 = Math.max(bx1, p.x);
      bz0 = Math.min(bz0, p.z);
      bz1 = Math.max(bz1, p.z);
    }
    const nearBox = (x, z, r) => x + r >= bx0 - 30 && x - r <= bx1 + 30 && z + r >= bz0 - 30 && z - r <= bz1 + 30;
    const nearPlaces = open.filter((other) => nearBox(other.x, other.z, clearOf(other)));
    const nearGreens = greens.filter((green) => nearBox(green.x, green.z, GREEN_RADIUS + ROAD_HALF_WIDTH + 1.4));
    const nearGates = gates.filter((gate) => nearBox(gate.x, gate.z, ROAD_HALF_WIDTH + 6.2));
    // Keep a point clear of places, greens and gates, and inside its own province's block.
    const zoneNodes = nodes.filter((node) => node.zoneIds.includes(zone.id));
    const keepClear = (q) => {
      // Clear of every open place, by a margin that wanders round it (`roomRound`), so a lane does not trace
      // a perfect circle; the extra fades out near the lane's nodes, which stay where they are.
      for (const other of nearPlaces) {
        let nearNode = Infinity;
        for (const node of zoneNodes) nearNode = Math.min(nearNode, Math.hypot(q.x - node.x, q.z - node.z));
        const R = clearOf(other) + roomRound(other, Math.atan2(q.z - other.z, q.x - other.x)) * smooth(10 * S, 36 * S, nearNode);
        const d = Math.hypot(q.x - other.x, q.z - other.z);
        if (d < R && d > 0) {
          q.x = other.x + ((q.x - other.x) / d) * R;
          q.z = other.z + ((q.z - other.z) / d) * R;
        }
      }
      // Clear of every green but its own (whose stop it passes, at a verge's width).
      for (const green of nearGreens) {
        const keep = GREEN_RADIUS + ROAD_HALF_WIDTH + 1.4;
        const d = Math.hypot(q.x - green.x, q.z - green.z);
        if (d < keep && d > 0) {
          q.x = green.x + ((q.x - green.x) / d) * keep;
          q.z = green.z + ((q.z - green.z) / d) * keep;
        }
      }
      // Clear of every toll gate but one it leads to.
      for (const gate of nearGates) {
        if ((a.kind === "gate" && a.x === gate.x && a.z === gate.z) || (b.kind === "gate" && b.x === gate.x && b.z === gate.z)) continue;
        const keep = ROAD_HALF_WIDTH + 2.2 + 4;
        const d = Math.hypot(q.x - gate.x, q.z - gate.z);
        if (d < keep && d > 0) {
          q.x = gate.x + ((q.x - gate.x) / d) * keep;
          q.z = gate.z + ((q.z - gate.z) / d) * keep;
        }
      }
      // Inside its own province's block.
      const limit = half - ROAD_HALF_WIDTH - 2;
      q.x = clamp(q.x, zone.x - limit, zone.x + limit);
      q.z = clamp(q.z, zone.z - limit, zone.z + limit);
      return q;
    };
    // The first step out of each end follows its node's own direction (over the border, past the green, down
    // from the town), so a lane never leaves a node with a hook.
    const head = (node, other) => {
      const out = lead(node, other, ROAD_STEP, edge.index);
      return out ? keepClear({ ...out }) : null;
    };
    const headA = head(a, b);
    const headB = head(b, a);
    // Smooth, then keep clear, over and over: a few passes of plain smoothing, then passes that only ease
    // the corners still sharper than a lane should take (about a 14 m radius at most), each followed by the
    // keep-clear step, until the lane runs as one smooth curve that still keeps its distances.
    // A green is passed at about 10.5 m from its middle, so a lane may bend that tightly round one, never more.
    const MAX_TURN = ROAD_STEP / 10;
    let points = bent.map((p) => ({ ...p }));
    const pin = () => {
      if (points.length <= 4) return;
      if (headA) points[1] = { ...headA };
      if (headB) points[points.length - 2] = { ...headB };
    };
    const turnAt = (i) => {
      const prev = points[i - 1];
      const p = points[i];
      const next = points[i + 1];
      const ax = p.x - prev.x;
      const az = p.z - prev.z;
      const bx = next.x - p.x;
      const bz = next.z - p.z;
      return Math.acos(clamp((ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), -1, 1));
    };
    pin();
    // In place (each point sees its neighbour's new position), which settles rather than see-sawing.
    for (let pass = 0; pass < 60; pass++) {
      const easeAll = pass < 4;
      let sharp = 0;
      const n = points.length;
      for (let i = 2; i < n - 2; i++) {
        // A corner at a pinned point (the first step out of an end) is eased by moving its free neighbour.
        const pinned = (i === 2 && turnAt(1) > MAX_TURN) || (i === n - 3 && turnAt(n - 2) > MAX_TURN);
        if (!easeAll && !pinned && turnAt(i) <= MAX_TURN) continue;
        sharp += 1;
        const prev = points[i - 1];
        const next = points[i + 1];
        const p = points[i];
        points[i] = keepClear({ x: (prev.x + p.x * 2 + next.x) / 4, z: (prev.z + p.z * 2 + next.z) / 4 });
      }
      pin();
      if (!easeAll && !sharp) break;
    }
    // Where an end's first step still meets the rest in a tight corner (a third lane into a stop, a lane
    // turning straight along the border it has just crossed), that first step gives way too.
    for (let pass = 0; pass < 24; pass++) {
      let sharp = 0;
      for (let i = 1; i < points.length - 1; i++) {
        if (turnAt(i) <= MAX_TURN * 1.5) continue;
        sharp += 1;
        const prev = points[i - 1];
        const next = points[i + 1];
        const p = points[i];
        points[i] = keepClear({ x: (prev.x + p.x * 2 + next.x) / 4, z: (prev.z + p.z * 2 + next.z) / 4 });
      }
      if (!sharp) break;
    }
    // Evenly spaced again (smoothing bunches points on the inside of bends), ends kept exactly.
    {
      const lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
      const total = lengths[lengths.length - 1];
      const n = Math.max(2, Math.round(total / ROAD_STEP));
      const even = [];
      let k = 0;
      for (let j = 0; j <= n; j++) {
        const at = (total * j) / n;
        while (k < points.length - 2 && lengths[k + 1] < at) k++;
        const span = lengths[k + 1] - lengths[k] || 1;
        const t = clamp((at - lengths[k]) / span, 0, 1);
        even.push({ x: points[k].x + (points[k + 1].x - points[k].x) * t, z: points[k].z + (points[k + 1].z - points[k].z) * t });
      }
      even[0] = { x: a.x, z: a.z };
      even[even.length - 1] = { x: b.x, z: b.z };
      points = even;
    }
    edge.points = points;
    edge.length = courseLength(points);
    edge.zone = zone.id;
  }
  edges.forEach((edge, index) => {
    edge.index = index;
  });
  // Now that each stop's lanes are known, the stop moves round its green to suit them. A stop on one lane
  // sits on the side of the green that faces it, so the lane comes straight up to the green. A stop on two
  // or more sits where the line between the two furthest-apart ends passes the green, so the lane runs on
  // past it at a tangent instead of turning back round it.
  for (const node of nodes) {
    if (node.kind !== "stop") continue;
    const green = node.green;
    const off = GREEN_RADIUS + 4.6;
    const mineEdges = edges.filter((edge) => edge.a === node.index || edge.b === node.index);
    const otherOf = (edge) => nodes[edge.a === node.index ? edge.b : edge.a];
    const unit = (x, z) => {
      const l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    };
    let dir = node.dir;
    let pair = null;
    if (mineEdges.length === 1) {
      const other = otherOf(mineEdges[0]);
      dir = unit(other.x - green.x, other.z - green.z);
    } else if (mineEdges.length >= 2) {
      let widest = -Infinity;
      for (let i = 0; i < mineEdges.length; i++) {
        for (let j = i + 1; j < mineEdges.length; j++) {
          const p = otherOf(mineEdges[i]);
          const q = otherOf(mineEdges[j]);
          const [ux, uz] = unit(p.x - green.x, p.z - green.z);
          const [vx, vz] = unit(q.x - green.x, q.z - green.z);
          const angle = Math.acos(clamp(ux * vx + uz * vz, -1, 1));
          if (angle > widest) {
            widest = angle;
            pair = [mineEdges[i], mineEdges[j]];
          }
        }
      }
      const p = otherOf(pair[0]);
      const q = otherOf(pair[1]);
      const [ax, az] = unit(q.x - p.x, q.z - p.z);
      const t = (green.x - p.x) * ax + (green.z - p.z) * az;
      const fx = p.x + ax * t - green.x;
      const fz = p.z + az * t - green.z;
      // The side of the green the line passes; if it runs right over the middle, whichever side the old stop was.
      dir = Math.hypot(fx, fz) > 0.5 ? unit(fx, fz) : node.dir;
    }
    node.dir = dir;
    node.x = green.x + dir[0] * off;
    node.z = green.z + dir[1] * off;
    green.stop = { x: node.x, z: node.z };
    green.bearing = Math.atan2(green.z - node.z, green.x - node.x);
    if (!pair) continue;
    // Which way along the tangent each lane leaves.
    const [px, pz] = [-dir[1], dir[0]];
    const reach = (edge) => {
      const other = otherOf(edge);
      return (other.x - node.x) * px + (other.z - node.z) * pz;
    };
    const first = reach(pair[0]) >= reach(pair[1]) ? 1 : -1;
    passing.set(`${pair[0].index}:${node.index}`, first);
    passing.set(`${pair[1].index}:${node.index}`, -first);
    for (const edge of mineEdges) if (!pair.includes(edge)) passing.set(`${edge.index}:${node.index}`, Math.sign(reach(edge)) || 1);
  }
  for (const edge of edges) lay(edge);

  // Highways: the lanes above are the shortest set that reaches every node, so getting from one side of a
  // province to the other can mean going all the way round its place. Where that detour is long, a second,
  // straighter road joins two of the province's border crossings (or Puttington's fork) through the open
  // country, so the car can cut across. At most one per province, and only where it keeps clear of every
  // other lane (it may share its first stretch out of a crossing, where it forks off). Drawn with a centre
  // line, so they read as the bigger roads.
  {
    const laneDistance = (from, to) => {
      // Along the lanes already laid, by Dijkstra over the nodes.
      const dist = new Array(nodes.length).fill(Infinity);
      const done = new Array(nodes.length).fill(false);
      dist[from] = 0;
      for (;;) {
        let current = -1;
        for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < Infinity && (current < 0 || dist[i] < dist[current])) current = i;
        if (current < 0 || current === to) break;
        done[current] = true;
        for (const edge of edges) {
          if (edge.a !== current && edge.b !== current) continue;
          const next = edge.a === current ? edge.b : edge.a;
          dist[next] = Math.min(dist[next], dist[current] + edge.length);
        }
      }
      return dist[to];
    };
    const SHARE = 30 * S;
    const boxOf = (edge, pad) => {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (const p of edge.points) {
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        z0 = Math.min(z0, p.z);
        z1 = Math.max(z1, p.z);
      }
      return { x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad };
    };
    const clearOfLanes = (candidate) => {
      const ends = [nodes[candidate.a], nodes[candidate.b]];
      const keep = ROAD_HALF_WIDTH * 2 + 8 * S;
      const box = boxOf(candidate, keep);
      const near = edges.filter((edge) => {
        if (edge === candidate) return false;
        const other = boxOf(edge, 0);
        return other.x1 >= box.x0 && other.x0 <= box.x1 && other.z1 >= box.z0 && other.z0 <= box.z1;
      });
      for (const p of candidate.points) {
        if (ends.some((end) => Math.hypot(p.x - end.x, p.z - end.z) < SHARE)) continue;
        for (const edge of near) for (const q of edge.points) if (Math.abs(p.x - q.x) < keep && Math.abs(p.z - q.z) < keep && Math.hypot(p.x - q.x, p.z - q.z) < keep) return false;
      }
      return true;
    };
    // A highway must still leave the province somewhere for its landmark (the same test `landmarks` uses
    // below, with the lanes measured directly).
    const roomForLandmark = (zone, candidate) => {
      const spec = zone.landmark;
      if (!spec || zone.isHub) return true;
      const radius = spec.radius || 6;
      const lanes = [...edges.filter((edge) => edge.zoneId === zone.id), candidate];
      const road = (x, z) => {
        let best = Infinity;
        for (const edge of lanes) for (const p of edge.points) best = Math.min(best, Math.hypot(p.x - x, p.z - z));
        return best;
      };
      for (let k = 0; k < 48; k++) {
        const angle = (k / 48) * Math.PI * 2;
        for (const share of [0.35, 0.55, 0.75]) {
          const distance = clearOf(zone) + radius + 2 * S + (half - clearOf(zone) - radius - 6 * S) * share;
          const x = zone.x + Math.cos(angle) * distance;
          const z = zone.z + Math.sin(angle) * distance;
          if (Math.abs(x - zone.x) > half - radius - 4 || Math.abs(z - zone.z) > half - radius - 4) continue;
          if (greens.some((green) => Math.hypot(green.x - x, green.z - z) < GREEN_RADIUS + radius + 8 * S)) continue;
          if (road(x, z) >= radius + ROAD_HALF_WIDTH + 3 + ROAD_STEP) return true;
        }
      }
      return false;
    };
    for (const zone of open) {
      const ends = nodes.filter((node) => node.zoneIds.includes(zone.id) && (node.kind === "crossing" || node.kind === "fork"));
      const options = [];
      for (let i = 0; i < ends.length; i++) {
        for (let j = i + 1; j < ends.length; j++) {
          const p = ends[i];
          const q = ends[j];
          const straight = Math.hypot(q.x - p.x, q.z - p.z);
          if (straight < 60 * S) continue;
          const detour = laneDistance(p.index, q.index) / straight;
          if (detour > 1.6) options.push({ p, q, detour });
        }
      }
      options.sort((m, n) => n.detour - m.detour);
      for (const { p, q } of options) {
        const candidate = { a: p.index, b: q.index, zoneId: zone.id, highway: true, index: edges.length };
        lay(candidate);
        if (!clearOfLanes(candidate) || !roomForLandmark(zone, candidate)) continue;
        edges.push(candidate);
        break;
      }
    }
  }

  // A stream rises clear of the lanes (the owner, 2026-11-24): a lane that crossed a river where it rises, at its narrow
  // free end, stood an 18 m bridge over a trickle, and the canal lock beside it on dry ground (the Duckway's spring,
  // under the lane from Windmill Canton's first hole). The free end is drawn back, a point at a time, until no lane
  // comes within SPRING_CLEAR of the first stretch of water, and it narrows again from there as a spring does.
  {
    const SPRING_CLEAR = 6 * S;
    const HEAD = 3; // points: the stretch of a free end that must be clear
    for (const shape of waters) {
      // Only a launch water: a water that arrives later is drawn exactly as its stored course (#341), never moved.
      if (shape.kind !== "river" || !shape.joined || shape.stored) continue;
      const ramp = Math.max(1, shape.points.length * 0.12);
      for (const end of [0, 1]) {
        if (shape.joined[end]) continue;
        let cut = 0;
        const headOf = () => {
          const pts = end === 0 ? shape.points.slice(cut, cut + HEAD) : shape.points.slice(shape.points.length - cut - HEAD, shape.points.length - cut);
          return { kind: "river", half: shape.half, points: pts.map((p, i) => ({ ...p, w: 0.35 + (0.65 * (end === 0 ? i : HEAD - 1 - i)) / ramp })) };
        };
        const crossed = () => {
          const head = headOf();
          return edges.some((edge) => (edge.points || []).some((p) => outsideWater(head, p.x, p.z) < SPRING_CLEAR));
        };
        while (cut < Math.floor(shape.points.length / 4) && crossed()) cut++;
        if (!cut) continue;
        shape.points = end === 0 ? shape.points.slice(cut) : shape.points.slice(0, shape.points.length - cut);
        wetGrids = null;
        const n = shape.points.length;
        shape.points = shape.points.map((p, i) => {
          const from = end === 0 ? i : n - 1 - i;
          return from < ramp ? { ...p, w: Math.min(p.w ?? 1, 0.35 + (0.65 * from) / ramp) } : p;
        });
      }
    }
  }

  // Where a lane crosses water it runs straight: over the water and on for a short run-off past each bank, along the
  // line from its last dry point before the water to its first dry point after (the owner, 2026-11-24: a lane that bent
  // on the water left the straight bridge at an angle to the road, hard to drive over; one turned 89 degrees at a
  // bridge's end). A bend that was on the water comes off it, onto the land past the run-off. A lane's two ends stay
  // where they are, and so does every point not near a crossing.
  const straightened = []; // { was, from, to }: each crossing laid straight, and where it was deepest before
  const squaredRuns = []; // { from, to }: the straight of each crossing laid square
  {
    const RUN_OFF = 6 * S;
    const wet = (p) => nearWater(p.x, p.z, 1 * S);
    // A crossing of a river or canal is laid SQUARE across it (the owner, 2026-11-27, planning doc bridges-review-2026-11-27):
    // a lane that met the water at a slant had its bridge laid along the slant, the road bending off both ends of the
    // deck (Timber Run's at the frost fair's lane), a bridge lying along a creek, and its deck ending in the water. So
    // the crossing goes over at one of the river's own points (two lanes that cross together pick the same one and
    // share the deck), at right angles to its flow, or as near as the land allows (SKEWS), and the lane comes onto it
    // straight for APPROACH past each end of the deck before it bends back to its own way, no tighter than a lane bends
    // anywhere else. A lake, or a crossing no square line fits (another water at the bank, a green or a place in the
    // way, a lane too short to bend), is straightened as before.
    const APPROACH = 6 * S; // straight road past each end of the deck
    // ...or, where the lane has little room to come round (it ran along the bank), a shorter straight, never under 2.5 m.
    const APPROACHES = [APPROACH, 4 * S, 2.5 * S];
    const OVERHANG = 1.5 * S; // the deck past each bank (a bridge is its span plus 3 m)
    const BANK_MAX = 30 * S;
    const SKEWS = [0, 10, 20, 30, 40].map((d) => (d * Math.PI) / 180);
    // The sharpest turn per road step on the way back to the lane: a lane's own (ROAD_STEP / 10) first, then as much as a
    // lane's ends allow, where nothing gentler fits.
    const BENDS = [ROAD_STEP / 10, ROAD_STEP / 6.6];
    let BEND = BENDS[0];
    const JOINS = [10 * S, 15 * S, 22 * S, 30 * S];
    // How far a kept point of the lane may sit back towards the water from the straight's end (a lane that runs on
    // along the bank past the crossing, which the bend turns into from the side).
    const SIDLE = 4 * S;
    const riverAt = (p) => {
      let best = null;
      for (const shape of waters) {
        if (p.x < shape.box.x0 || p.x > shape.box.x1 || p.z < shape.box.z0 || p.z > shape.box.z1) continue;
        const out = outsideWater(shape, p.x, p.z);
        if (!best || out < best.out) best = { shape, out };
      }
      return best && best.shape.kind === "river" ? best.shape : null;
    };
    // How near a green and a place a point is. Only those near where the work is are looked at (`nearHere`, set for
    // each crossing and each lane): beyond NEAR_R nothing it moves can come close (cheap on a phone, which rebuilds the
    // map on every arrival).
    const NEAR_R = 160 * S;
    let nearBy = { greens, zones: open };
    const nearHere = (pts) => {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (const p of pts) {
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        z0 = Math.min(z0, p.z);
        z1 = Math.max(z1, p.z);
      }
      const inBox = (q, r) => q.x > x0 - r && q.x < x1 + r && q.z > z0 - r && q.z < z1 + r;
      nearBy = { greens: greens.filter((g) => inBox(g, NEAR_R)), zones: open.filter((zone) => inBox(zone, NEAR_R + clearOf(zone))) };
    };
    const clearance = (p) => {
      let g = Infinity;
      for (const green of nearBy.greens) g = Math.min(g, Math.hypot(p.x - green.x, p.z - green.z) - GREEN_RADIUS);
      let z = Infinity;
      for (const zone of nearBy.zones) z = Math.min(z, Math.hypot(p.x - zone.x, p.z - zone.z) - clearOf(zone));
      return { g, z };
    };
    const turnOf = (a, b, c) => {
      const ax = b.x - a.x;
      const az = b.z - a.z;
      const bx = c.x - b.x;
      const bz = c.z - b.z;
      return Math.acos(clamp((ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), -1, 1));
    };
    // Evenly every road step along a polyline, its two ends exact.
    const evenly = (line) => {
      const lengths = [0];
      for (let k = 1; k < line.length; k++) lengths.push(lengths[k - 1] + Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z));
      const total = lengths[lengths.length - 1];
      const n = Math.max(1, Math.round(total / ROAD_STEP));
      const out = [];
      let k = 0;
      for (let m = 0; m <= n; m++) {
        const at = (total * m) / n;
        while (k < line.length - 2 && lengths[k + 1] < at) k++;
        const t = clamp((at - lengths[k]) / (lengths[k + 1] - lengths[k] || 1), 0, 1);
        out.push({ x: line[k].x + (line[k + 1].x - line[k].x) * t, z: line[k].z + (line[k + 1].z - line[k].z) * t });
      }
      out[0] = { x: line[0].x, z: line[0].z };
      out[n] = { x: line[line.length - 1].x, z: line[line.length - 1].z };
      return out;
    };
    // A smooth bend from p (leaving along t0) to q (arriving along t1): a cubic Hermite curve, finely sampled.
    const bend = (p, t0, q, t1) => {
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      const out = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const h00 = 2 * t * t * t - 3 * t * t + 1;
        const h10 = t * t * t - 2 * t * t + t;
        const h01 = -2 * t * t * t + 3 * t * t;
        const h11 = t * t * t - t * t;
        out.push({ x: h00 * p.x + h10 * l * t0.x + h01 * q.x + h11 * l * t1.x, z: h00 * p.z + h10 * l * t0.z + h01 * q.z + h11 * l * t1.z });
      }
      return out;
    };
    const unit = (x, z) => {
      const l = Math.hypot(x, z) || 1;
      return { x: x / l, z: z / l };
    };
    const laid = []; // { shape, C, dir, end }: the square crossings laid so far
    // A crossing keeps 20 m from a landing's spot, or 14 m where nothing further off can be laid.
    let LANDING_CLEAR = 10 * S;
    // (Where its jetty meets the water: on a river, the river's middle nearest the spot the car parks at.)
    const landingSpots = waters
      .filter((shape) => shape.landing)
      .map((shape) => {
        if (shape.kind !== "river") return shape.landing;
        let best = shape.points[0];
        for (const q of shape.points) if (Math.hypot(q.x - shape.landing.x, q.z - shape.landing.z) < Math.hypot(best.x - shape.landing.x, best.z - shape.landing.z)) best = q;
        return best;
      });
    // A lane's stretch of water nearest `p` within `r` (its first and last points over it, the deepest): null if none.
    const runNear = (pts, p, r) => {
      let best = null;
      for (let i = 1; i < pts.length - 1; i++) {
        if (!wet(pts[i])) continue;
        let j = i;
        while (j + 1 < pts.length - 1 && wet(pts[j + 1])) j++;
        let deep = i;
        for (let k = i; k <= j; k++) if (outsideWaters(pts[k].x, pts[k].z) < outsideWaters(pts[deep].x, pts[deep].z)) deep = k;
        const d = Math.min(...pts.slice(i, j + 1).map((q) => Math.hypot(q.x - p.x, q.z - p.z)));
        if (d < r && (!best || d < best.d)) best = { ai: i - 1, bi: j + 1, deep, d };
        i = j;
      }
      return best;
    };
    // A line over at C along dir: where its banks are (tA back, tB on) and how far past each it stays dry (dry0, dry1,
    // from C, each measured a metre at a time). The same for every lane and every approach tried on it, so worked out once.
    const lines = new Map();
    const lineOver = (C, dir) => {
      const key = `${C.x},${C.z},${dir.x},${dir.z}`;
      let got = lines.get(key);
      if (got) return got;
      const at = (t) => ({ x: C.x + dir.x * t, z: C.z + dir.z * t });
      let tA = 0;
      while (tA < BANK_MAX && wet(at(-tA))) tA += 0.5;
      let tB = 0;
      while (tB < BANK_MAX && wet(at(tB))) tB += 0.5;
      // Measured only as far as a lane asks (`dryTo`), and kept.
      const seen = [
        { t: tA + 1, wetAt: Infinity, sign: -1 },
        { t: tB + 1, wetAt: Infinity, sign: 1 },
      ];
      const dryTo = (side, reach) => {
        const s = seen[side];
        while (s.t <= reach && s.wetAt === Infinity) {
          if (wet(at(s.sign * s.t))) s.wetAt = s.t;
          else s.t += 1;
        }
        return reach < s.wetAt;
      };
      got = { tA, tB, dryTo };
      lines.set(key, got);
      return got;
    };
    // How one lane goes over on a given line: `tryOn(C, dir, fix0, fix1, approach)` gives its new points, or null.
    const laneOver = (pts, ai, bi) => {
      const last = pts.length - 1;
      // What the lane passed before (its nearest approach to a green and a place), never made worse than that.
      const before = { g: Infinity, z: Infinity };
      for (let k = Math.max(0, ai - 20); k <= Math.min(last, bi + 20); k++) {
        const c = clearance(pts[k]);
        before.g = Math.min(before.g, c.g);
        before.z = Math.min(before.z, c.z);
      }
      const tangent = (k) => (k <= 0 ? unit(pts[1].x - pts[0].x, pts[1].z - pts[0].z) : k >= last ? unit(pts[last].x - pts[last - 1].x, pts[last].z - pts[last - 1].z) : unit(pts[k + 1].x - pts[k - 1].x, pts[k + 1].z - pts[k - 1].z));
      // One line over at C along dir. An end of the lane near the water (a fork or a stop just past the bank) is met by
      // the straight itself (`fix`): the line is aimed at it and runs on to it, with no bend on that side.
      return (C, dir, fix0, fix1, approach) => {
        const at = (t) => ({ x: C.x + dir.x * t, z: C.z + dir.z * t });
        const { tA, tB, dryTo } = lineOver(C, dir);
        if (tA >= BANK_MAX || tB >= BANK_MAX) return null;
        const reach0 = fix0 ? Math.hypot(pts[0].x - C.x, pts[0].z - C.z) : tA + OVERHANG + approach;
        const reach1 = fix1 ? Math.hypot(pts[last].x - C.x, pts[last].z - C.z) : tB + OVERHANG + approach;
        if (reach0 < tA + OVERHANG + 1 * S || reach1 < tB + OVERHANG + 1 * S) return null;
        // Dry past both banks, all the way along the straight.
        if (!dryTo(0, reach0) || !dryTo(1, reach1)) return null;
        // Clear of every landing's pinned spot (a landing never moves; a bridge over its jetty or its berth would put the
        // boat under the deck: the Sound Channel's, Timber Run's under the summer fair's lane).
        if (landingSpots.some((q) => toSegment(q.x, q.z, at(-tA - OVERHANG), at(tB + OVERHANG)) < LANDING_CLEAR)) return null;
        const S0 = fix0 ? { x: pts[0].x, z: pts[0].z } : at(-reach0);
        const S1 = fix1 ? { x: pts[last].x, z: pts[last].z } : at(reach1);
        for (const join of JOINS) {
          // The lane's own points kept: back along it until it is `join` from the straight's end, and not past it.
          let k0 = 0;
          if (!fix0) {
            k0 = ai;
            while (k0 > 0 && (Math.hypot(pts[k0].x - S0.x, pts[k0].z - S0.z) < join || (pts[k0].x - S0.x) * dir.x + (pts[k0].z - S0.z) * dir.z > SIDLE)) k0--;
            if ((pts[k0].x - S0.x) * dir.x + (pts[k0].z - S0.z) * dir.z > SIDLE) return null;
          }
          let k1 = last;
          if (!fix1) {
            k1 = bi;
            while (k1 < last && (Math.hypot(pts[k1].x - S1.x, pts[k1].z - S1.z) < join || (pts[k1].x - S1.x) * dir.x + (pts[k1].z - S1.z) * dir.z < -SIDLE)) k1++;
            if ((pts[k1].x - S1.x) * dir.x + (pts[k1].z - S1.z) * dir.z < -SIDLE) return null;
          }
          // (Quickly out where a bend could not be gentle enough even turning evenly all the way: the turn it has to make,
          // over a road a little longer than the gap, is more than BEND a road step.)
          const tooTight = (from, t, to) => {
            const turn = Math.acos(clamp(t.x * dir.x + t.z * dir.z, -1, 1));
            return (turn * ROAD_STEP) / (Math.hypot(to.x - from.x, to.z - from.z) * 1.6 || 1) > BEND;
          };
          if ((!fix0 && tooTight(pts[k0], tangent(k0), S0)) || (!fix1 && tooTight(S1, tangent(k1), pts[k1]))) continue;
          const line = [...(fix0 ? [S0] : bend(pts[k0], tangent(k0), S0, dir)), ...(fix1 ? [S1] : bend(S1, dir, pts[k1], tangent(k1)))];
          const middle = evenly(line);
          const out = [...pts.slice(0, k0), ...middle, ...pts.slice(k1 + 1)];
          // Bends no tighter than BEND per road step, from the lane's last kept point to its first kept again.
          let ok = true;
          for (let k = Math.max(1, k0); k < Math.min(out.length - 1, k0 + middle.length) && ok; k++) if (turnOf(out[k - 1], out[k], out[k + 1]) > BEND) ok = false;
          if (!ok) continue;
          // Off the water (but over the crossing itself), and no nearer a green or a place than the lane went before.
          for (const p of middle) {
            const along = (p.x - C.x) * dir.x + (p.z - C.z) * dir.z;
            const side = Math.abs((p.x - C.x) * dir.z - (p.z - C.z) * dir.x);
            const onDeck = side < 1 && along >= -tA - 0.5 && along <= tB + 0.5;
            if (!onDeck && wet(p)) ok = false;
            const c = clearance(p);
            if (c.g < Math.min(before.g, 3) || c.z < Math.min(before.z, 0)) ok = false;
            if (!ok) break;
          }
          if (!ok) continue;
          return { points: out, from: S0, to: S1, resume: k0 + middle.length - 1 };
        }
        return null;
      };
    };
    function squareCrossing(...args) {
      // (The nearer clearance only on a water still to arrive or newly arrived, whose landing was placed by the lanes of
      // its day; a launch water keeps the wider one, or its lane as it was.)
      const stored = riverAt(args[0][args[3]])?.stored;
      for (const bend of BENDS) {
        for (const clear of stored ? [10 * S, 7 * S] : [10 * S]) {
          BEND = bend;
          LANDING_CLEAR = clear;
          const got = squareAt(...args);
          if (got) return got;
        }
      }
      return null;
    }
    // A crossing whose deck would stand beside or across one already laid over the same water, without standing on it
    // (Timber Run's summer fair, 2026-11-28: two lanes from one meeting, one square, one at a slant on its own deck
    // overlapping the first). One whose middle is on the other's deck is that bridge (the bridges below), so it is fine.
    const deckHalfWidth = (from, to) => (BRIDGE_MODEL.width * bridgeScale(Math.hypot(to.x - from.x, to.z - from.z) + 3 * S)) / 2;
    const twinOf = (shape, got) =>
      laid.some((c) => {
        if (c.shape !== shape || !c.from) return false;
        const lx = c.to.x - c.from.x;
        const lz = c.to.z - c.from.z;
        const len = Math.hypot(lx, lz) || 1;
        const w = deckHalfWidth(c.from, c.to);
        const rel = (p) => ({ along: ((p.x - c.from.x) * lx + (p.z - c.from.z) * lz) / len, side: Math.abs((p.x - c.from.x) * lz - (p.z - c.from.z) * lx) / len });
        const mid = rel({ x: (got.from.x + got.to.x) / 2, z: (got.from.z + got.to.z) / 2 });
        if (mid.side <= w && mid.along >= -1.5 * S && mid.along <= len + 1.5 * S) return false;
        const reach = w + deckHalfWidth(got.from, got.to) + 3 * S;
        for (let t = 0; t <= 1; t += 0.125) {
          const q = rel({ x: got.from.x + (got.to.x - got.from.x) * t, z: got.from.z + (got.to.z - got.from.z) * t });
          if (q.side < reach && q.along > -1.5 * S && q.along < len + 1.5 * S) return true;
        }
        return false;
      });
    function squareAt(pts, ai, bi, deep, edge) {
      const shape = riverAt(pts[deep]);
      if (!shape) return null;
      nearHere([pts[deep]]);
      const last = pts.length - 1;
      // The lane's own way through, from a little before the water to a little after.
      const H = unit(pts[Math.min(last, bi + 4)].x - pts[Math.max(0, ai - 4)].x, pts[Math.min(last, bi + 4)].z - pts[Math.max(0, ai - 4)].z);
      const rp = shape.points;
      // The river's own points along the lane's stretch of water (a lane that ran down a creek may cross it anywhere it
      // ran), nearest the deepest first.
      const near = (q) => pts.slice(ai, bi + 1).some((p) => Math.hypot(q.x - p.x, q.z - p.z) < shape.half + 8 * S);
      const order = rp
        .map((q, k) => ({ k, d: Math.hypot(q.x - pts[deep].x, q.z - pts[deep].z) }))
        .filter(({ k, d }) => d < 16 * S || near(rp[k]))
        .sort((u, v) => u.d - v.d)
        .slice(0, 8);
      const tryOn = laneOver(pts, ai, bi);
      // A crossing another lane already laid here is taken first, line and all, so lanes that go over together share
      // one deck rather than two side by side; met at the same lane end (the meeting both run to) as that lane met it.
      for (const c of laid) {
        if (c.shape !== shape || !near(c.C)) continue;
        const dir = c.dir.x * H.x + c.dir.z * H.z < 0 ? { x: -c.dir.x, z: -c.dir.z } : c.dir;
        const atEnd = (p) => Boolean(c.end) && Math.hypot(p.x - c.end.x, p.z - c.end.z) < 1;
        for (const approach of APPROACHES) {
          const got = tryOn(c.C, dir, atEnd(pts[0]), atEnd(pts[last]), approach);
          if (got) return { ...got, also: [] };
        }
        // Failing that (two lanes from a meeting by Timber Run's bank, Dec 2027: the second laid on a deck of its own,
        // overlapping the first's): a lane end on that line by the bank, though the first lane was not aimed at it, is
        // met by the straight itself, the line turned the last few degrees to run through it if need be (a deck through
        // the same middle, so the same bridge); and the lane may bend off it a little tighter than a crossing of its own
        // (one deck with a firmer turn past the bank, not a second beside it).
        if (c.end) continue;
        const onIt = (p) => Math.abs((p.x - c.C.x) * c.dir.z - (p.z - c.C.z) * c.dir.x) < 1.5 * S && Math.abs((p.x - c.C.x) * c.dir.x + (p.z - c.C.z) * c.dir.z) < 30 * S;
        const [on0, on1] = [onIt(pts[0]), onIt(pts[last])];
        if (!on0 && !on1) continue;
        const lines = [dir];
        for (const p of [on0 && pts[0], on1 && pts[last]].filter(Boolean)) {
          let aim = unit(c.C.x - p.x, c.C.z - p.z);
          if (aim.x * dir.x + aim.z * dir.z < 0) aim = { x: -aim.x, z: -aim.z };
          if (aim.x * dir.x + aim.z * dir.z > Math.cos((8 * Math.PI) / 180)) lines.push(aim);
        }
        const own = BEND;
        for (const bend of [own, own * 1.5, own * 2]) {
          BEND = bend;
          for (const line of lines) {
            for (const approach of APPROACHES) {
              const got = tryOn(c.C, line, on0, on1, approach);
              if (got) {
                BEND = own;
                return { ...got, also: [] };
              }
            }
          }
        }
        BEND = own;
      }
      // Where the line is aimed at a meeting by the bank, the other lanes from that meeting that cross the same water
      // nearby go over on it too (they fan out from one deck), each bending off to its own way past the far bank; the
      // line is laid only if every one of them can. (A meeting whose lanes cannot share a line is left to stand back
      // from its bridge, below.)
      const siblingsAt = (n) =>
        edges
          .filter((e) => e !== edge && (e.a === n || e.b === n) && (e.points || []).length >= 4)
          .map((e) => ({ e, run: runNear(e.points, nodes[n], 20 * S) }))
          .filter((x) => x.run && riverAt(x.e.points[x.run.deep]) === shape);
      const withSiblings = (C, dir, fix0, fix1, approach) => {
        const got = tryOn(C, dir, fix0, fix1, approach);
        if (!got) return null;
        const also = [];
        for (const [fixed, n] of [
          [fix0, edge.a],
          [fix1, edge.b],
        ]) {
          if (!fixed) continue;
          for (const { e, run } of siblingsAt(n)) {
            // The line from the meeting outwards, as this lane runs.
            const away = fixed === fix0 ? dir : { x: -dir.x, z: -dir.z };
            const own = e.a === n ? away : { x: -away.x, z: -away.z };
            const sp = e.points;
            const res = laneOver(sp, run.ai, run.bi)(C, own, e.a === n, e.b === n, approach);
            if (!res) return null;
            also.push({ e, res, was: { x: sp[run.deep].x, z: sp[run.deep].z } });
          }
        }
        return { ...got, also };
      };
      for (const skew of SKEWS) {
        for (const { k: v } of order) {
          if (v === 0 || v === rp.length - 1) continue;
          const C = { x: rp[v].x, z: rp[v].z };
          const flow = unit(rp[v + 1].x - rp[v - 1].x, rp[v + 1].z - rp[v - 1].z);
          let n = { x: -flow.z, z: flow.x };
          if (n.x * H.x + n.z * H.z < 0) n = { x: -n.x, z: -n.z };
          for (const [fix0, fix1] of [
            [false, false],
            [true, false],
            [false, true],
          ]) {
            // Square (turned towards the lane's own way by no more than `skew`), or aimed at the lane's end.
            let dir;
            if (fix0 || fix1) {
              const end = fix1 ? pts[last] : pts[0];
              dir = fix1 ? unit(end.x - C.x, end.z - C.z) : unit(C.x - end.x, C.z - end.z);
              const off = Math.acos(clamp(dir.x * n.x + dir.z * n.z, -1, 1));
              if (off > skew + 1e-9 || (skew > 0 && off <= skew - (10 * Math.PI) / 180)) continue;
            } else {
              const off = Math.atan2(n.x * H.z - n.z * H.x, n.x * H.x + n.z * H.z);
              if (skew > 0 && Math.abs(off) < skew - (10 * Math.PI) / 180) continue;
              const turn = Math.sign(off) * Math.min(Math.abs(off), skew);
              dir = { x: n.x * Math.cos(turn) + n.z * Math.sin(turn), z: -n.x * Math.sin(turn) + n.z * Math.cos(turn) };
            }
            for (const approach of APPROACHES) {
              const got = fix0 || fix1 ? withSiblings(C, dir, fix0, fix1, approach) : tryOn(C, dir, false, false, approach);
              if (!got || twinOf(shape, got)) continue;
              laid.push({ shape, C, dir, from: got.from, to: got.to, end: fix0 ? { ...pts[0] } : fix1 ? { ...pts[last] } : null });
              return { ...got, also: got.also || [] };
            }
          }
        }
      }
      return null;
    }
    // A border crossing that lands in the water (Buttermilk Creek, east of Puttington: the lane from town came over the
    // creek to it, one lane went straight back over and another on, so the bridge turned 90 degrees at its end, with
    // a fork on the water): the crossing moves to the bank where most of its lanes come out of the water, those lanes
    // lose their wet ends, and a lane that comes out on the far bank goes over from there, straight.
    nodes.forEach((node, n) => {
      if (node.kind !== "crossing" || !wet(node)) return;
      const ends = edges
        .filter((e) => e.a === n || e.b === n)
        .map((e) => {
          const pts = e.a === n ? e.points : [...e.points].reverse();
          let d = 0;
          while (d < pts.length - 1 && wet(pts[d])) d++;
          return { e, pts, d, dry: pts[d] };
        });
      if (ends.length < 2 || ends.some((x) => x.d >= x.pts.length - 1)) return;
      // The bank most of them come out on.
      const near = (x, y) => Math.hypot(x.dry.x - y.dry.x, x.dry.z - y.dry.z) < 6 * S;
      const best = ends.map((x) => ({ x, n: ends.filter((y) => near(x, y)).length })).sort((u, v) => v.n - u.n)[0];
      if (best.n < 2) return;
      const group = ends.filter((y) => near(best.x, y));
      const at = { x: group.reduce((t, y) => t + y.dry.x, 0) / group.length, z: group.reduce((t, y) => t + y.dry.z, 0) / group.length };
      node.x = at.x;
      node.z = at.z;
      for (const y of ends) {
        let rest = y.pts.slice(y.d + (group.includes(y) ? 1 : 0));
        if (!group.includes(y)) {
          // Over the water from the bank, a point every few metres, to where it comes out.
          const q = rest[0];
          const l = Math.hypot(q.x - at.x, q.z - at.z);
          const n2 = Math.max(1, Math.round(l / ROAD_STEP));
          const over = Array.from({ length: n2 - 1 }, (_, k) => ({ x: at.x + ((q.x - at.x) * (k + 1)) / n2, z: at.z + ((q.z - at.z) * (k + 1)) / n2 }));
          rest = [...over, ...rest];
        }
        const pts = [at, ...rest];
        y.e.points = y.e.a === n ? pts : pts.reverse();
        y.e.length = courseLength(y.e.points);
      }
    });
    // A fork stands back from a bridge (the owner, 2026-11-24): lanes met at a bridge's end (the town's fork, over
    // Tumbleweed Wash, the first thing seen when the map opens), or two lanes went over one bridge side by side and
    // parted on the far bank (Buttermilk Creek's and Cinder Run's crossings), so a bridge ran straight into a three-way
    // junction. Now a bridge lands on one lane and the fork comes FORK_BACK after it, on both banks: the meeting moves
    // back from the near bank along the bridge's line, and lanes that went over together share one lane over and part
    // at a new fork that far past the far bank. Only at a fork, crossing or yard (a stop and a gate stand where they
    // must), only where all the lanes that cross there use the one bridge, and only where every lane meets it on dry
    // land; otherwise it is left as it was.
    const FORK_BACK = 8 * S;
    // Over every water (the owner, 2026-11-27; it was the launch waters only, so that nothing launched moved when a
    // water arrived, #341). A meeting by the bank of an arriving water stands back too, even near a launch water: the
    // owner accepted the Duckway's upper bank stop moving about 0.4 m when the Commons Cut arrives (2026-11-27), so the
    // summer fair's two lanes over the Cut share one deck rather than one running on the water.
    const inBox = (shape, p) => p.x >= shape.box.x0 && p.x <= shape.box.x1 && p.z >= shape.box.z0 && p.z <= shape.box.z1;
    const wetLaunch = (p) => waters.some((shape) => inBox(shape, p) && outsideWater(shape, p.x, p.z) < 1 * S);
    const along = (pts, k) => {
      let d = 0;
      for (let i = 1; i <= k; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      return d;
    };
    const dryLine = (a, b) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(l / (1 * S)));
      for (let k = 0; k <= n; k++) if (wetLaunch({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n })) return false;
      return true;
    };
    const fill = (a, b) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(l / ROAD_STEP));
      return Array.from({ length: n - 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 1)) / n, z: a.z + ((b.z - a.z) * (k + 1)) / n }));
    };
    // A lane's first point a road step from `from` and not back behind it (the way (ux, uz)), short of its end: a lane
    // may turn off sideways at a fork, never double back to the bridge.
    const ahead = (pts, from, ux, uz) => {
      let k = 1;
      while (k < pts.length - 1 && ((pts[k].x - from.x) * ux + (pts[k].z - from.z) * uz < -0.5 * S || Math.hypot(pts[k].x - from.x, pts[k].z - from.z) < ROAD_STEP)) k++;
      return k;
    };
    // Where a lane that went over picks up again from a fork past the far bank: its nearest point to the fork among the
    // next few past the bank, still past it (never back towards the bridge), a road step from the fork; -1 if none.
    const rejoin = (y, c, bank, ux, uz) => {
      let best = -1;
      for (let k = y.j + 2; k < Math.min(y.pts.length - 1, y.j + 20); k++) {
        const p = y.pts[k];
        if ((p.x - bank.x) * ux + (p.z - bank.z) * uz < 2 * S || Math.hypot(p.x - c.x, p.z - c.z) < ROAD_STEP) continue;
        if (best < 0 || Math.hypot(p.x - c.x, p.z - c.z) < Math.hypot(y.pts[best].x - c.x, y.pts[best].z - c.z)) best = k;
      }
      return best;
    };
    const onNearCount = (ends) => ends.filter((y) => !y.crosses).length;
    const orient = (e, n) => (e.a === n ? e.points : [...e.points].reverse());
    const set = (e, n, pts) => {
      e.points = e.a === n ? pts : [...pts].reverse();
      e.length = courseLength(e.points);
    };
    for (const node of [...nodes]) {
      const n = node.index;
      if (!["fork", "crossing", "yard"].includes(node.kind)) continue;
      const ends = edges
        .filter((e) => e.a === n || e.b === n)
        .map((e) => {
          const pts = orient(e, n);
          // The lane's first stretch of water near the meeting (a meeting at the water's edge is not a crossing).
          let i = pts.findIndex((p) => wetLaunch(p));
          let j = i;
          while (i >= 0 && j + 1 < pts.length && wetLaunch(pts[j + 1])) j++;
          if (i === 0 && along(pts, j) < 2 * S) {
            i = pts.findIndex((p, k) => k > j && wetLaunch(p));
            j = i;
            while (i >= 0 && j + 1 < pts.length && wetLaunch(pts[j + 1])) j++;
          }
          const crosses = i >= 0 && j + 1 < pts.length && along(pts, Math.max(0, i - 1)) < FORK_BACK;
          return { e, pts, i, j, crosses };
        });
      const over = ends.filter((y) => y.crosses);
      if (ends.length < 2 || !over.length) continue;
      const far = over[0].pts[over[0].j + 1];
      if (over.some((y) => Math.hypot(y.pts[y.j + 1].x - far.x, y.pts[y.j + 1].z - far.z) > 6 * S)) {
        // The meeting is on the wrong bank: most of its lanes fan out back over the water from it (the town's fork,
        // south of Tumbleweed Wash, three lanes splaying over one bridge). It crosses to the other bank, FORK_BACK
        // along the shortest of those lanes, and the one lane on this bank goes over to it by that lane's bridge.
        if (onNearCount(ends) > 1) continue;
        const t = [...over].sort((u, v) => u.pts.length - v.pts.length)[0];
        const bank = t.pts[t.j + 1];
        const l2 = Math.hypot(bank.x - t.pts[t.j].x, bank.z - t.pts[t.j].z) || 1;
        const vx = (bank.x - t.pts[t.j].x) / l2;
        const vz = (bank.z - t.pts[t.j].z) / l2;
        // Half way to the lane's far end at most (the town's gate is close behind the Wash's bank).
        const dry = courseLength(t.pts.slice(t.j + 1));
        for (const back of [FORK_BACK, FORK_BACK * 0.75, FORK_BACK * 0.5].map((b) => Math.min(b, dry / 2))) {
          const c = { x: bank.x + vx * back, z: bank.z + vz * back };
          if (!dryLine(bank, c)) continue;
          const kt = ahead(t.pts, c, vx, vz);
          if (kt >= t.pts.length - 1 || !dryLine(c, t.pts[kt])) continue;
          const rest = over.filter((y) => y !== t).map((y) => {
            let k = y.j + 1;
            while (k < y.pts.length - 1 && Math.hypot(y.pts[k].x - c.x, y.pts[k].z - c.z) < ROAD_STEP) k++;
            return { y, k };
          });
          if (rest.some(({ y, k }) => k >= y.pts.length - 1 || !dryLine(c, y.pts[k]))) continue;
          const back2 = [c, ...fill(c, bank), ...t.pts.slice(0, t.j + 2).reverse()].filter((p, k, a) => k === 0 || Math.hypot(p.x - a[k - 1].x, p.z - a[k - 1].z) > 1e-6);
          for (const y of ends.filter((y) => !y.crosses)) set(y.e, n, [...back2, ...y.pts.slice(1)]);
          set(t.e, n, [c, ...fill(c, t.pts[kt]), ...t.pts.slice(kt)]);
          for (const { y, k } of rest) set(y.e, n, [c, ...fill(c, y.pts[k]), ...y.pts.slice(k)]);
          node.x = c.x;
          node.z = c.z;
          break;
        }
        continue;
      }
      const first = over[0];
      const near = first.i > 0 ? first.pts[first.i - 1] : first.pts[0];
      const l = Math.hypot(near.x - far.x, near.z - far.z) || 1;
      const ux = (near.x - far.x) / l;
      const uz = (near.z - far.z) / l;
      const onNear = ends.filter((y) => !y.crosses);
      // Find both new meetings before changing anything.
      let at = null;
      if (onNear.length) {
        for (const back of [FORK_BACK, FORK_BACK * 0.75, FORK_BACK * 0.5]) {
          const c = { x: near.x + ux * back, z: near.z + uz * back };
          // (From a step in, where the old meeting stood at the water's very edge.)
          if (!dryLine(first.i > 0 ? near : { x: near.x + ux * 2 * S, z: near.z + uz * 2 * S }, c)) continue;
          // The lanes on this bank leave it straight on, away from the bridge, for a road step (a border crossing
          // runs on over the border), then go their own ways.
          const lead = { x: c.x + ux * ROAD_STEP, z: c.z + uz * ROAD_STEP };
          if (!dryLine(c, lead)) continue;
          if (onNear.some((y) => { const k = ahead(y.pts, lead, ux, uz); return k >= y.pts.length - 1 || !dryLine(lead, y.pts[k]); })) continue;
          at = c;
          break;
        }
      }
      let split = null;
      if (over.length >= 2) {
        for (const back of [FORK_BACK, FORK_BACK * 0.75, FORK_BACK * 0.5]) {
          const c = { x: far.x - ux * back, z: far.z - uz * back };
          if (!dryLine(far, c)) continue;
          if (over.some((y) => { const k = rejoin(y, c, far, -ux, -uz); return k < 0 || !dryLine(c, y.pts[k]); })) continue;
          split = c;
          break;
        }
      }
      if (!at && !split) continue;
      const meet = at || { x: node.x, z: node.z };
      if (at) {
        node.x = at.x;
        node.z = at.z;
        const lead = { x: at.x + ux * ROAD_STEP, z: at.z + uz * ROAD_STEP };
        for (const y of onNear) {
          const k = ahead(y.pts, lead, ux, uz);
          set(y.e, n, [at, lead, ...fill(lead, y.pts[k]), ...y.pts.slice(k)]);
        }
      }
      // Over the bridge: from the meeting to the near bank, the lane's own way over, to the far bank.
      const bridgeOf = (y) => [meet, ...(at ? fill(meet, near) : []), ...y.pts.slice(at ? Math.max(0, y.i - 1) : 1, y.j + 2)].filter((p, k, a) => k === 0 || Math.hypot(p.x - a[k - 1].x, p.z - a[k - 1].z) > 1e-6);
      if (split) {
        const steady = over.find((y) => !byId.get(y.e.zoneId)?.groundKey) || over[0];
        const fork = addNode({ id: `fork-past:${node.id.replace(/~/g, "+")}`, kind: "fork", x: split.x, z: split.z, zoneIds: [...new Set(over.flatMap((y) => nodes[y.e.a === n ? y.e.b : y.e.a].zoneIds || []))] });
        const trunk = [...bridgeOf(steady), ...fill(far, split), split];
        edges.push({ a: n, b: fork.index, zoneId: steady.e.zoneId, index: edges.length, points: trunk, length: courseLength(trunk) });
        for (const y of over) {
          const k = rejoin(y, split, far, -ux, -uz);
          if (y.e.a === n) y.e.a = fork.index;
          else y.e.b = fork.index;
          set(y.e, fork.index, [split, ...fill(split, y.pts[k]), ...y.pts.slice(k)]);
        }
      } else if (at) {
        for (const y of over) set(y.e, n, [...bridgeOf(y), ...y.pts.slice(y.j + 2)]);
      }
    }
    // The crossings are laid square after the forks have stood back from the water, so a lane that ran to a meeting
    // at the bank is laid onto its bridge from where the meeting stands now.
    for (const edge of edges) {
      if (!edge.points || edge.points.length < 4) continue;
      let moved = false;
      for (let i = 1; i < edge.points.length - 1; i++) {
        const pts = edge.points;
        const last = pts.length - 1;
        if (!wet(pts[i])) continue;
        let j = i;
        while (j + 1 < last && wet(pts[j + 1])) j++;
        const ai = i - 1;
        const bi = j + 1;
        // Where this crossing was deepest before it was straightened: its bridge keeps the name it had there.
        let deep = i;
        for (let k = i; k <= j; k++) if (outsideWaters(pts[k].x, pts[k].z) < outsideWaters(pts[deep].x, pts[deep].z)) deep = k;
        const was = { x: pts[deep].x, z: pts[deep].z };
        // Over a river or canal: square across it, with a straight approach (squareCrossing, below).
        // A stretch already laid square (a lane that went over with another, below) is left as it is.
        if (squaredRuns.some((c) => pts.slice(i, j + 1).every((p) => toSegment(p.x, p.z, c.from, c.to) < 0.5))) {
          i = bi;
          continue;
        }
        const squared = squareCrossing(pts, ai, bi, deep, edge);
        if (squared) {
          edge.points = squared.points;
          straightened.push({ was, from: squared.from, to: squared.to });
          squaredRuns.push({ from: squared.from, to: squared.to });
          for (const { e, res, was: theirs } of squared.also) {
            e.points = res.points;
            e.length = courseLength(e.points);
            straightened.push({ was: theirs, from: res.from, to: res.to });
            squaredRuns.push({ from: res.from, to: res.to });
          }
          moved = true;
          i = squared.resume;
          continue;
        }
        const A = pts[ai];
        const B = pts[bi];
        const l = Math.hypot(B.x - A.x, B.z - A.z);
        if (l < 1e-6) {
          i = bi;
          continue;
        }
        const ux = (B.x - A.x) / l;
        const uz = (B.z - A.z) / l;
        // Over the water: evenly along the line from A to B.
        for (let k = ai + 1; k < bi; k++) {
          const t = (k - ai) / (bi - ai);
          pts[k] = { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t };
        }
        // The run-offs: points within RUN_OFF of a bank (by the way the lane went) laid on, straight, before A and
        // after B, never a lane's end.
        // Eased in: fully on the line at the bank, the lane's own way by RUN_OFF; a point the line would put in the
        // water is left where it was, and so is everything past it.
        const ease = (k, from, sign, gone) => {
          const w = 1 - gone / RUN_OFF;
          const on = { x: from.x + sign * ux * gone, z: from.z + sign * uz * gone };
          const next = { x: pts[k].x + (on.x - pts[k].x) * w, z: pts[k].z + (on.z - pts[k].z) * w };
          if (wet(next)) return false;
          pts[k] = next;
          return true;
        };
        let gone = 0;
        for (let k = ai - 1; k > 0; k--) {
          gone += Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z);
          if (gone > RUN_OFF || !ease(k, A, -1, gone)) break;
        }
        gone = 0;
        for (let k = bi + 1; k < last; k++) {
          gone += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
          if (gone > RUN_OFF || !ease(k, B, 1, gone)) break;
        }
        straightened.push({ was, from: { x: A.x, z: A.z }, to: { x: B.x, z: B.z } });
        moved = true;
        i = bi;
      }
      if (moved) edge.length = courseLength(edge.points);
    }
    // A verge between a lane and the water (the owner, 2026-11-27: roads ran along the banks almost touching the water,
    // the town's fork beside Tumbleweed Wash among them). Lanes are laid before the waters are thought of, so here
    // every lane is eased off the water until its edge is VERGE clear of it, except where it goes over (its crossings,
    // laid above, and their straight approaches) and its two ends, which stay where they are. A point is never moved
    // nearer a green or a place than it was, and the lane is then smoothed back to its usual bends.
    {
      // The lane's middle from the water: its edge 9 m clear (and past the 12 m a bank stop's lane point keeps, below).
      const VERGE = ROAD_HALF_WIDTH + 4.5 * S;
      const KINK_NEAR = 40 * S; // how far from the water a sharp kink in a lane is smoothed out
      const onCrossing = (p) => wet(p) || straightened.some((c) => toSegment(p.x, p.z, c.from, c.to) < 0.6);
      const away = (p) => {
        const h = 0.5;
        const gx = outsideWaters(p.x + h, p.z) - outsideWaters(p.x - h, p.z);
        const gz = outsideWaters(p.x, p.z + h) - outsideWaters(p.x, p.z - h);
        return unit(gx, gz);
      };
      for (const edge of edges) {
        const pts = edge.points;
        if (!pts || pts.length < 6) continue;
        const last = pts.length - 1;
        nearHere(pts);
        const fixed = pts.map((p, k) => k < 2 || k > last - 2 || onCrossing(p));
        const was = pts.map((p) => ({ x: p.x, z: p.z }));
        // Nothing to do on a lane that keeps its verge everywhere it is free to move, and has no sharp kink near the
        // water (where a fork stood back from a bridge or a crossing was laid square, a lane could zigzag: the Commons
        // Cut's summer-fair fork, 2026-11-27).
        const kinked = (k) => k >= 2 && k <= last - 2 && !fixed[k] && turnOf(pts[k - 1], pts[k], pts[k + 1]) > BENDS[1] * 0.8 && outsideWaters(pts[k].x, pts[k].z) < KINK_NEAR;
        if (!pts.some((p, k) => (!fixed[k] && nearWater(p.x, p.z, VERGE)) || kinked(k))) continue;
        // Easing back to the lane's own bends from a crossing's straight, and the verge, both near water: only within
        // reach of the water is anything moved.
        let moved = false;
        for (let pass = 0; pass < 40; pass++) {
          let changed = false;
          for (let k = 2; k <= last - 2; k++) {
            if (fixed[k]) continue;
            const p = pts[k];
            if (!nearWater(p.x, p.z, VERGE)) continue;
            const gap = outsideWaters(p.x, p.z);
            if (gap >= VERGE || !Number.isFinite(gap)) continue;
            const u = away(p);
            const step = Math.min(VERGE - gap, 1.5);
            const q = { x: p.x + u.x * step, z: p.z + u.z * step };
            const was = clearance(p);
            const now = clearance(q);
            if (now.g < Math.min(was.g, 3) || now.z < Math.min(was.z, 0)) continue;
            pts[k] = q;
            changed = true;
          }
          // Smoothed back: a point that bends too sharply moves towards its neighbours, unless that takes it nearer the
          // water than the verge (or than it is).
          for (let k = 2; k <= last - 2; k++) {
            if (fixed[k] || turnOf(pts[k - 1], pts[k], pts[k + 1]) <= BENDS[1] * 0.8) continue;
            const q = { x: (pts[k - 1].x + pts[k].x * 2 + pts[k + 1].x) / 4, z: (pts[k - 1].z + pts[k].z * 2 + pts[k + 1].z) / 4 };
            if (nearWater(q.x, q.z, VERGE) && outsideWaters(q.x, q.z) < Math.min(VERGE, outsideWaters(pts[k].x, pts[k].z))) continue;
            const was = clearance(pts[k]);
            const now = clearance(q);
            if (now.g < Math.min(was.g, 3) || now.z < Math.min(was.z, 0)) continue;
            pts[k] = q;
            changed = true;
          }
          if (!changed) break;
          moved = true;
        }
        if (!moved) continue;
        // A road step apart again where it moved (easing a bend outwards stretches it); every point it did not move is
        // left exactly where it was (a bank stop parks on a lane point: re-spacing the whole lane moved the Duckway's
        // when the Commons Cut arrived, #341).
        // Each stretch that moved on its own (a lane can pass two waters: a water arriving by its far end must not
        // re-space the stretch by the other).
        const runs = [];
        pts.forEach((p, k) => {
          if (p.x === was[k].x && p.z === was[k].z) return;
          const run = runs[runs.length - 1];
          if (run && k - run[1] <= 2) run[1] = k;
          else runs.push([k, k]);
        });
        if (!runs.length) continue;
        let out = [];
        let from = 0;
        for (const [a, b] of runs) {
          const lo = Math.max(from, a - 1);
          const hi = Math.min(last, b + 1);
          out = [...out, ...pts.slice(from, lo), ...evenly(pts.slice(lo, hi + 1))];
          from = hi + 1;
        }
        edge.points = [...out, ...pts.slice(from)];
        edge.length = courseLength(edge.points);
      }
    }
  }

  // Every little piece of lane, filed on a coarse grid so "how far is the nearest road" stays cheap.
  const CELL = 16;
  const ROAD_SEARCH = 48 * S;
  const pieces = []; // { ax, az, bx, bz, edge, k }
  const roadGrid = new Map();
  for (const edge of edges) {
    for (let k = 0; k < edge.points.length - 1; k++) {
      const p = edge.points[k];
      const q = edge.points[k + 1];
      const piece = { ax: p.x, az: p.z, bx: q.x, bz: q.z, edge, k };
      pieces.push(piece);
      for (let cx = Math.floor(Math.min(p.x, q.x) / CELL); cx <= Math.floor(Math.max(p.x, q.x) / CELL); cx++) {
        for (let cz = Math.floor(Math.min(p.z, q.z) / CELL); cz <= Math.floor(Math.max(p.z, q.z) / CELL); cz++) {
          const key = `${cx},${cz}`;
          if (!roadGrid.has(key)) roadGrid.set(key, []);
          roadGrid.get(key).push(piece);
        }
      }
    }
  }
  function nearestPiece(x, z, within = ROAD_SEARCH) {
    const reachCells = Math.ceil(within / CELL);
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    let best = null;
    for (let i = -reachCells; i <= reachCells; i++) {
      for (let j = -reachCells; j <= reachCells; j++) {
        const list = roadGrid.get(`${cx + i},${cz + j}`);
        if (!list) continue;
        for (const piece of list) {
          const ex = piece.bx - piece.ax;
          const ez = piece.bz - piece.az;
          const t = clamp(((x - piece.ax) * ex + (z - piece.az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
          const d = Math.hypot(x - (piece.ax + ex * t), z - (piece.az + ez * t));
          if (!best || d < best.d) best = { piece, t, d };
        }
      }
    }
    return best;
  }
  // Metres to the middle of the nearest road (anything past ROAD_SEARCH is "far": ROAD_SEARCH).
  // `within` limits the search (and the answer) for callers that only care about nearby roads.
  function distRoad(x, z, within = ROAD_SEARCH) {
    const near = nearestPiece(x, z, within);
    return near ? Math.min(near.d, within) : within;
  }
  function distGreen(x, z) {
    let best = Infinity;
    for (const green of greens) {
      if (Math.abs(x - green.x) > GREEN_RADIUS + 10 || Math.abs(z - green.z) > GREEN_RADIUS + 10) continue;
      best = Math.min(best, Math.hypot(x - green.x, z - green.z));
    }
    return best;
  }

  // Metres outside the nearest roadside stop's yard (negative inside). See `roadside` below.
  // (Landmarks keep a yard of level ground too; see `landmarks` below.)
  let rests = [];
  let yards = [];
  const landmarks = []; // filled once the lanes are laid (see Landmarks below)
  const pondAt = (x, z) => {
    for (const mark of landmarks) {
      if (!mark.pond) continue;
      const d = Math.hypot(x - mark.x, z - mark.z);
      if (d < mark.pond + 2) return { mark, d };
    }
    return null;
  };
  function distRest(x, z) {
    let best = Infinity;
    for (const rest of yards) {
      if (Math.abs(x - rest.x) > rest.radius + 14 * S || Math.abs(z - rest.z) > rest.radius + 14 * S) continue;
      best = Math.min(best, Math.hypot(x - rest.x, z - rest.z) - rest.radius);
    }
    return best;
  }

  // --- The ground ----------------------------------------------------------------------------------
  function zoneAt(x, z) {
    let best = zones[0];
    let bestD = Infinity;
    for (const zone of zones) {
      const d = Math.max(Math.abs(x - zone.x), Math.abs(z - zone.z));
      if (d < bestD) {
        bestD = d;
        best = zone;
      }
    }
    return best;
  }
  // Metres outside the land's outline (negative inside): the union of the blocks, grown a little. Each block
  // reaches right through any next-door block, so a shared border is never a coast (no dip, no crease), and
  // the boxes are joined with a smooth minimum, so the land's inside corners are bays rather than notches.
  const SHORE_OUT = 30 * S;
  const has = new Set(zones.map((zone) => `${Math.round(zone.x / block)},${Math.round(zone.z / block)}`));
  // A box for each block, and one for each pair of next-door blocks spanning the two of them, so that the
  // border between them is deep inside a box.
  const out = half + SHORE_OUT;
  const boxes = [];
  for (const zone of zones) {
    boxes.push({ minX: zone.x - out, maxX: zone.x + out, minZ: zone.z - out, maxZ: zone.z + out });
    const sx = Math.round(zone.x / block);
    const sz = Math.round(zone.z / block);
    if (has.has(`${sx + 1},${sz}`)) boxes.push({ minX: zone.x - out, maxX: zone.x + block + out, minZ: zone.z - out, maxZ: zone.z + out });
    if (has.has(`${sx},${sz + 1}`)) boxes.push({ minX: zone.x - out, maxX: zone.x + out, minZ: zone.z - out, maxZ: zone.z + block + out });
  }
  const ROUND = 40 * S;
  function outline(x, z) {
    // The two nearest boxes, joined smoothly (joining every box would round the coast more with each one).
    let first = Infinity;
    let second = Infinity;
    for (const box of boxes) {
      const qx = Math.max(box.minX - x, x - box.maxX);
      const qz = Math.max(box.minZ - z, z - box.maxZ);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
      if (d < first) {
        second = first;
        first = d;
      } else if (d < second) second = d;
    }
    if (second === Infinity) return first;
    const h = Math.max(ROUND - (second - first), 0) / ROUND;
    return first - (h * h * ROUND) / 4;
  }

  // --- A place's own ground --------------------------------------------------------------------------
  // Once a place has arrived the engine hands over the ground it was built on, sampled on a square grid in
  // world metres: { x0, z0, step, n, heights, rgb }. `heights` (n x n, world metres, NaN where the kit says
  // nothing) puts the place's hills and hollows, and any pond it has inside it, into the map's own ground;
  // `rgb` (n x n x 3, NaN where the kit says nothing) paints it the kit's colours. Both fade into the country
  // before the lanes, which stay level.
  const placeGrounds = new Map();
  function samplePlace(grid, values, x, z, stride = 1, offset = 0) {
    const fx = (x - grid.x0) / grid.step;
    const fz = (z - grid.z0) / grid.step;
    if (fx < 0 || fz < 0 || fx > grid.n - 1 || fz > grid.n - 1) return NaN;
    const i = Math.min(grid.n - 2, Math.floor(fx));
    const j = Math.min(grid.n - 2, Math.floor(fz));
    const tx = fx - i;
    const tz = fz - j;
    const at = (ii, jj) => values[(jj * grid.n + ii) * stride + offset];
    const a = at(i, j);
    const b = at(i + 1, j);
    const c = at(i, j + 1);
    const d = at(i + 1, j + 1);
    // Next to a gap, the nearest corner rather than a blend with nothing.
    if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(c) || Number.isNaN(d)) {
      return at(tx < 0.5 ? i : i + 1, tz < 0.5 ? j : j + 1);
    }
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }

  // How far a point is out in the open country, from 0 (beside a place's road) to 1 (well clear of all of
  // them): the country rolls a little more there.
  function countryAt(x, z) {
    let near = Infinity;
    for (const zone of open) near = Math.min(near, Math.hypot(x - zone.x, z - zone.z) - clearOf(zone));
    return smooth(8 * S, 42 * S, near);
  }

  function heightAt(x, z, soft = false) {
    // The coast wanders in and out of the square outline.
    const wander = ((noise(x / (55 * S) + 7.1, z / (55 * S) - 3.3) - 0.5) * 30 + (noise(x / (19 * S), z / (19 * S)) - 0.5) * 9) * S;
    const inland = -(outline(x, z) + wander + 16 * S);
    let h = 0.5 + 1.6 * noise(x / (42 * S) + 1.7, z / (42 * S) + 9.2) + 0.5 * noise(x / (13 * S), z / (13 * S));
    // Low rolling hills out in the country between the provinces, so a border is a stretch of countryside
    // rather than a line.
    h += countryAt(x, z) * 2.2 * S * (noise(x / (34 * S) - 4.2, z / (34 * S) + 6.1) - 0.25);
    h = LAKE_BED + (h - LAKE_BED) * smooth(0, 14 * S, inland);
    for (const zone of open) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      if (Math.abs(dx) > zone.reach + 9 * S || Math.abs(dz) > zone.reach + 9 * S) continue;
      const d = Math.hypot(dx, dz);
      // The place's own ground once it has arrived; until then level, a hair under its floor. Past what the
      // place stands on, the country comes back in gently, so the ground round a place is never a flat disc.
      let floor = -0.03;
      const grid = placeGrounds.get(zone.id);
      let own = Number.NaN;
      if (grid?.heights) own = samplePlace(grid, grid.heights, x, z);
      if (!Number.isNaN(own)) floor = own;
      else if (grid?.core) floor += (h - floor) * smooth(grid.core + 2, Math.max(grid.core + 6, zone.reach - 4), d);
      const w = 1 - smooth(zone.reach, zone.reach + 7 * S, d);
      h += (floor - h) * w;
    }
    // The nation's waters: the ground falls away to a bed under the water, over a bank a few metres wide.
    const wet = soft ? drawnWet(x, z) : outsideWaters(x, z);
    if (wet < 6 * S) h += (WATER - 1.8 - h) * (1 - smooth(-2 * S, 6 * S, wet));
    // Level under the roads, the greens and the roadside stops, easing back into the country either side.
    const road = Math.min(distRoad(x, z, 16) - ROAD_HALF_WIDTH - 1.2, distGreen(x, z) - GREEN_RADIUS - 1, distRest(x, z) - 1);
    // The cutting (or bank) widens with the height it has to make up, so its steepest part is no steeper
    // than 1 in 5 (an eased slope is at its steepest 1.5 times its average).
    const ease = Math.max(9, Math.abs(h - ROAD_Y) * 7.5);
    // Over the nation's waters a lane is a bridge: only the deck's own width is kept level (the bridge's model stands
    // on it), so the water runs on either side rather than being dammed by a causeway.
    if (wet < 3 * S) {
      if (road < -1.2) h = ROAD_Y;
    } else if (road < ease) h += (ROAD_Y - h) * (1 - smooth(0, ease, road));
    // A landmark that stands in its own pond.
    const pond = landmarks.length ? pondAt(x, z) : null;
    if (pond) h += (WATER - 1.3 - h) * (1 - smooth(pond.mark.pond - 2, pond.mark.pond, pond.d));
    return h;
  }

  // The ground's colour at a point, into `out` ([r, g, b], 0 to 1). Each province has its own, and they
  // bleed into one another over a wide border that wanders, so no square is ever drawn. Round a place the
  // ground takes the place's own colours; near the water the grass gives way to sand.
  function colorAt(x, z, h, out) {
    const fx = x / S;
    const fz = z / S;
    const wx = x + ((noise(fx / 61 + 3.1, fz / 61 - 5.3) - 0.5) * 70 + (noise(fx / 17 + 9, fz / 17) - 0.5) * 16) * S;
    const wz = z + ((noise(fx / 61 - 7.7, fz / 61 + 2.2) - 0.5) * 70 + (noise(fx / 17, fz / 17 + 4) - 0.5) * 16) * S;
    let r = 0;
    let g = 0;
    let b = 0;
    let sum = 0;
    for (const zone of zones) {
      const d = Math.max(Math.abs(wx - zone.x), Math.abs(wz - zone.z));
      if (d >= half + BLEND * S) continue;
      const w = 1 - smooth(half - BLEND * S, half + BLEND * S, d);
      if (w <= 0) continue;
      let c = zone.rgb;
      if (zone.nearRgb) {
        const t = smooth(zone.reach + 3 * S, zone.reach + 26 * S, Math.hypot(x - zone.x, z - zone.z));
        c = [zone.nearRgb[0] + (c[0] - zone.nearRgb[0]) * t, zone.nearRgb[1] + (c[1] - zone.nearRgb[1]) * t, zone.nearRgb[2] + (c[2] - zone.nearRgb[2]) * t];
      }
      r += c[0] * w;
      g += c[1] * w;
      b += c[2] * w;
      sum += w;
    }
    if (sum > 0) {
      r /= sum;
      g /= sum;
      b /= sum;
    } else {
      const c = zoneAt(wx, wz).rgb;
      [r, g, b] = c;
    }
    // Lighter and darker patches, so a lawn is not one flat colour.
    const patch = 1 + (noise(fx / 23 + 3, fz / 23 + 8) - 0.5) * 0.2 + (noise(x / 7, z / 7) - 0.5) * 0.07;
    r *= patch;
    g *= patch;
    b *= patch;
    // A place's own colours, under and just round it.
    for (const zone of open) {
      const grid = placeGrounds.get(zone.id);
      if (!grid?.rgb) continue;
      const d = Math.hypot(x - zone.x, z - zone.z);
      if (d > zone.reach + 2) continue;
      // Four looks a little apart, so the edge of the place's own colours is soft, not a line of cells.
      let kr = 0;
      let kg = 0;
      let kb = 0;
      let found = 0;
      for (const [ox, oz] of SOFT) {
        const sr = samplePlace(grid, grid.rgb, x + ox, z + oz, 3, 0);
        if (Number.isNaN(sr)) continue;
        kr += sr;
        kg += samplePlace(grid, grid.rgb, x + ox, z + oz, 3, 1);
        kb += samplePlace(grid, grid.rgb, x + ox, z + oz, 3, 2);
        found += 1;
      }
      if (!found) continue;
      // Out to a little past what the place stands on, then the country's own colours again.
      const fadeFrom = grid.core ? Math.min(grid.core + 2, zone.reach - 10) : zone.reach - 10;
      let t = (1 - smooth(fadeFrom, Math.max(fadeFrom + 8, Math.min(zone.reach + 2, (grid.core || zone.reach) + 16)), d)) * (found / SOFT.length);
      // A kit's beach is the kit's sea's: where that sea is now land, its sand gives way to the country.
      if (grid.shore) t *= smooth(0.05, 0.7, h);
      r += (kr / found - r) * t;
      g += (kg / found - g) * t;
      b += (kb / found - b) * t;
    }
    let beach = 1 - smooth(-0.75, 0.2, h);
    let sand = SAND;
    for (const shore of liveBeaches()) {
      // A wandering edge, not a drawn ellipse.
      const e = beachReach(shore, x, z) + (noise(x / (6 * S), z / (6 * S)) - 0.5) * 0.35;
      if (e < 1) beach = Math.max(beach, 1 - smooth(0.55, 1, e));
      // A beach of its own colour (Cinder Springs' black sand, Far Sound's shingle) takes the water's edge with it a
      // little way either side, so its sand does not stop at a golden rim.
      if (shore.sand && e < 1.6) {
        const own = 1 - smooth(1, 1.6, e);
        let tint = sandOf(shore);
        if (shore.speckle) tint = speckled(tint, x, z, shore.speckle);
        sand = [sand[0] + (tint[0] - sand[0]) * own, sand[1] + (tint[1] - sand[1]) * own, sand[2] + (tint[2] - sand[2]) * own];
      }
    }
    out[0] = clamp(r + (sand[0] - r) * beach, 0, 1);
    out[1] = clamp(g + (sand[1] - g) * beach, 0, 1);
    out[2] = clamp(b + (sand[2] - b) * beach, 0, 1);
    return out;
  }

  // The beaches on this map: their water arrived, and the beach on dry land. Worked out on first asking, once the
  // ground's heights can be.
  let beachesHere = null;
  function liveBeaches() {
    if (!beachesHere) {
      const present = new Set(waters.map((shape) => shape.id));
      // Some of it dry: a few points over its shape, along its spine (or across its middle) and half its width either side.
      const points = (shore) => {
        const size = beachSize(shore);
        const along = shore.a && shore.b ? [0, 0.5, 1].map((t) => ({ x: shore.a.x + (shore.b.x - shore.a.x) * t, z: shore.a.z + (shore.b.z - shore.a.z) * t })) : [shore];
        return along.flatMap((p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => ({ x: p.x + u * size * 0.5, z: p.z + v * size * 0.5 })));
      };
      beachesHere = BEACHES.filter((shore) => present.has(shore.water) && points(shore).some((p) => heightAt(p.x, p.z) > SHORE_SAND + 0.5));
    }
    return beachesHere;
  }
  // A beach's half-width in metres, the yardstick beachReach measures by.
  const beachSize = (shore) => (shore.a && shore.b ? shore.r : Math.min(shore.rx, shore.rz));
  // How far into a beach's shape (x, z) is: under 1 inside, 0 on its spine or at its middle.
  function beachReach(shore, x, z) {
    if (shore.a && shore.b) {
      const vx = shore.b.x - shore.a.x;
      const vz = shore.b.z - shore.a.z;
      const t = Math.max(0, Math.min(1, ((x - shore.a.x) * vx + (z - shore.a.z) * vz) / (vx * vx + vz * vz || 1)));
      return Math.hypot(x - (shore.a.x + vx * t), z - (shore.a.z + vz * t)) / shore.r;
    }
    return Math.hypot((x - shore.x) / shore.rx, (z - shore.z) / shore.rz);
  }

  // --- Where the car may not go --------------------------------------------------------------------
  // null if a car of that radius may stand there; otherwise why not: { kind: "water" | "place" | "locked", id? }.
  function blockedAt(x, z, radius = 1.6) {
    const zone = zoneAt(x, z);
    if (zone.state === "locked" && Math.abs(x - zone.x) < half && Math.abs(z - zone.z) < half) return { kind: "locked", id: zone.id };
    // The road to a locked province is open as far as the bar of its gate.
    for (const gate of gates) {
      const along = (x - gate.x) * gate.ux + (z - gate.z) * gate.uz;
      const across = Math.abs((x - gate.x) * gate.uz - (z - gate.z) * gate.ux);
      if (along > -radius && along < 12 && across < ROAD_HALF_WIDTH + 2.2) return { kind: "locked", id: gate.id };
    }
    for (const place of open) {
      // As far as the place's own things reach, once it has said; until then its whole room.
      // Puttington's room runs on to the edge of its Big Loop, whose attractions the map draws (overworld.js).
      const limit = (placeGrounds.get(place.id)?.core || place.reach) + (place.isHub ? 5 * S : 0) + radius;
      const dx = x - place.x;
      const dz = z - place.z;
      if (Math.abs(dx) < limit && Math.abs(dz) < limit && dx * dx + dz * dz < limit * limit) return { kind: "place", id: place.id };
    }
    if (heightAt(x, z) < WATER + 0.35) return { kind: "water" };
    return null;
  }

  // --- Finding the way by road -----------------------------------------------------------------------
  // The lanes as a graph: from where the car is, along the lane it is nearest to, then lane by lane to a
  // green's stop or to Puttington's gate. A list of points a few metres apart, or null if there is no such
  // place.
  const linksOf = nodes.map(() => []);
  for (const edge of edges) {
    linksOf[edge.a].push({ edge, to: edge.b });
    linksOf[edge.b].push({ edge, to: edge.a });
  }
  const stopOf = new Map(nodes.filter((node) => node.kind === "stop").map((node) => [node.green.id, node]));
  // A green's stop for a place: the map knows a green by its front place's id, and a back place (`<province>:3` to
  // `:5`) is reached at the green it shares (src/lib/green-ids.js; owner 2026-11-26: a back place is delivered at the
  // green that holds it).
  const stopOfPlace = (id) => stopOf.get(greenIdOf(id)) || null;
  // Where a drive ends: Puttington's gate, a green's stop, or a yard (the Border Crossing's, where the road ends at a
  // block with no holes: { kind: "yard", id: "<zone id>" }).
  function goalOf(target) {
    if (target?.kind === "town") return townNode;
    if (target?.kind === "yard") return nodes.find((node) => node.kind === "yard" && node.id === `yard:${target.id}`) || null;
    return stopOfPlace(target?.id);
  }
  // The way to `target` from `from` ({ x, z }): a list of points along the lanes, or null for nowhere the road goes.
  // One of the nation's water stops ({ kind: "water", id }) is a point part-way along a lane: the way there is the
  // shorter of the ways in from either end of that lane (or straight along it, when the car is already on it).
  function routeTo(from, target) {
    if (target?.kind === "water") return routeToWater(from, stopOfWater.get(target.id));
    return routeToGoal(from, goalOf(target));
  }
  function routeToWater(from, stop) {
    if (!stop || !edges.length) return null;
    const { edge, k } = stop.road;
    const pts = edge.points;
    const near = nearestPiece(from.x, from.z, ROAD_SEARCH * 3);
    if (near && near.piece.edge === edge) {
      const out = [];
      if (near.d > 1) out.push({ x: near.piece.ax + (near.piece.bx - near.piece.ax) * near.t, z: near.piece.az + (near.piece.bz - near.piece.az) * near.t });
      if (near.piece.k < k) for (let i = near.piece.k + 1; i <= k; i++) out.push({ x: pts[i].x, z: pts[i].z });
      else for (let i = near.piece.k; i >= k; i--) out.push({ x: pts[i].x, z: pts[i].z });
      return out.length ? out : [{ x: pts[k].x, z: pts[k].z }];
    }
    const length = (list) => list.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - list[i - 1].x, p.z - list[i - 1].z) : 0), 0);
    const ways = [];
    const viaA = routeToGoal(from, nodes[edge.a]);
    if (viaA) ways.push([...viaA, ...pts.slice(1, k + 1).map((p) => ({ x: p.x, z: p.z }))]);
    const viaB = routeToGoal(from, nodes[edge.b]);
    if (viaB) ways.push([...viaB, ...pts.slice(k, pts.length - 1).reverse().map((p) => ({ x: p.x, z: p.z }))]);
    if (!ways.length) return null;
    return ways.sort((p, q) => length(p) - length(q))[0];
  }
  function routeToGoal(from, goal) {
    if (!goal || !edges.length) return null;
    let near = nearestPiece(from.x, from.z, ROAD_SEARCH * 3);
    if (!near) {
      // Far from any lane: make for the nearest bit of road there is.
      let best = null;
      for (const piece of pieces) {
        const d = Math.hypot(from.x - piece.ax, from.z - piece.az);
        if (!best || d < best.d) best = { piece, t: 0, d };
      }
      near = best;
    }
    const { piece, t } = near;
    const edge = piece.edge;
    const onRoad = { x: piece.ax + (piece.bx - piece.ax) * t, z: piece.az + (piece.bz - piece.az) * t };
    // Arc length along the lane to where the car joins it.
    let along = 0;
    for (let k = 0; k < piece.k; k++) along += Math.hypot(edge.points[k + 1].x - edge.points[k].x, edge.points[k + 1].z - edge.points[k].z);
    along += Math.hypot(onRoad.x - edge.points[piece.k].x, onRoad.z - edge.points[piece.k].z);
    const dist = new Array(nodes.length).fill(Infinity);
    const prev = new Array(nodes.length).fill(null);
    dist[edge.a] = along;
    prev[edge.a] = { start: "a" };
    if (edge.length - along < dist[edge.b]) {
      dist[edge.b] = edge.length - along;
      prev[edge.b] = { start: "b" };
    }
    const done = new Array(nodes.length).fill(false);
    for (;;) {
      let current = -1;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && (current < 0 || dist[i] < dist[current])) current = i;
      if (current < 0 || dist[current] === Infinity) break;
      done[current] = true;
      if (current === goal.index) break;
      for (const link of linksOf[current]) {
        const next = dist[current] + link.edge.length;
        if (next < dist[link.to]) {
          dist[link.to] = next;
          prev[link.to] = { from: current, edge: link.edge };
        }
      }
    }
    if (dist[goal.index] === Infinity) return null;
    const chain = [];
    for (let at = goal.index; prev[at] && prev[at].from !== undefined; at = prev[at].from) chain.unshift({ node: at, edge: prev[at].edge, from: prev[at].from });
    const first = chain.length ? chain[0].from : goal.index;
    const points = [];
    if (near.d > 1) points.push(onRoad);
    // Along the lane the car is on, to the node the way goes through.
    if (first === edge.a) for (let k = piece.k; k >= 0; k--) points.push({ x: edge.points[k].x, z: edge.points[k].z });
    else for (let k = piece.k + 1; k < edge.points.length; k++) points.push({ x: edge.points[k].x, z: edge.points[k].z });
    for (const step of chain) {
      const list = step.edge.a === step.from ? step.edge.points : [...step.edge.points].reverse();
      for (let k = 1; k < list.length; k++) points.push({ x: list[k].x, z: list[k].z });
    }
    return points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 0.3);
  }

  // Where a newcomer's car starts: a little way out of Puttington, on the lane from its gate.
  // Five road steps out (where it has always started). The town's fork can stand nearer the gate than that (moved to
  // the town side of Tumbleweed Wash, 2026-11-24), so the way runs on past it along the lane that goes straightest on,
  // and the car never starts in the town's own card's reach.
  const start = (() => {
    const link = linksOf[townNode.index][0];
    if (!link) return { x: townGate.x, z: townGate.z + 6, heading: 0 };
    let list = link.edge.a === townNode.index ? link.edge.points : [...link.edge.points].reverse();
    const fork = link.edge.a === townNode.index ? link.edge.b : link.edge.a;
    if (list.length < 7 && list.length >= 2) {
      // The way the road runs from the gate (its last step can turn into the fork).
      const ux = list.at(-1).x - list[0].x;
      const uz = list.at(-1).z - list[0].z;
      const on = linksOf[fork]
        .filter((l) => l.edge !== link.edge && (l.edge.points || []).length >= 2)
        .map((l) => (l.edge.a === fork ? l.edge.points : [...l.edge.points].reverse()))
        .sort((p, q) => {
          const along = (pts) => -((pts[1].x - pts[0].x) * ux + (pts[1].z - pts[0].z) * uz) / (Math.hypot(pts[1].x - pts[0].x, pts[1].z - pts[0].z) || 1);
          return along(p) - along(q);
        })[0];
      if (on) list = [...list, ...on.slice(1)];
    }
    const k = Math.min(list.length - 2, 5);
    return { x: list[k].x, z: list[k].z, heading: Math.atan2(list[k + 1].x - list[k].x, list[k + 1].z - list[k].z) };
  })();

  // --- Set dressing round the greens ---------------------------------------------------------------
  // Where things stand round a green: on the side away from the road, so the car's way in is clear. The
  // engine decides WHAT stands in each slot (the province's kit's props, or primitives); this says where.
  //   slots: [{ kind: "feature" | "small", x, z, yaw }]
  // Greens had bunkers and tee markers too; the owner took them away (2026-11-16: golf furniture, not mini golf's).
  // Their places are still worked out, and then dropped, so every other prop stands where it always has.
  const TAU_ = Math.PI * 2;
  function dressingFor(green) {
    const rng = stream(`${green.id}|dressing`);
    const side = rng() < 0.5 ? 1 : -1;
    const slots = [];
    const at = (kind, degrees, distance, extra = {}) => {
      const angle = green.bearing + (degrees * Math.PI) / 180;
      const x = green.x + Math.cos(angle) * distance;
      const z = green.z + Math.sin(angle) * distance;
      // Clear of the roads, the path in, and the water.
      // Big pieces keep further back: at the map's scale they are as big as the car, and the camera looks
      // over the lane at the green.
      const clearance = kind === "marker" ? 1.6 : kind === "feature" ? 4.5 * S : 1.6 * S;
      if (distRoad(x, z) < ROAD_HALF_WIDTH + clearance || heightAt(x, z) < 0.2) return;
      // Nor on a beach (the owner, 2026-11-28: no trees on the sand).
      if (liveBeaches().some((shore) => beachReach(shore, x, z) < 1.1 + clearance / beachSize(shore))) return;
      // Turned to face the green, more or less.
      slots.push({ kind, x, z, yaw: Math.atan2(green.x - x, green.z - z) + (rng() - 0.5) * 0.7, ...extra });
    };
    // 0 degrees is straight on past the green, away from the lane; 180 is the path back to the lane. The big
    // pieces stand on the far side, so from the car (and the camera behind it) they frame the green rather
    // than hide it. Distances past the green's edge are in scenery metres (times S): the props are that big.
    at("feature", side * (38 + rng() * 22), GREEN_RADIUS + 6 * S);
    at("bunker", -side * (48 + rng() * 20), GREEN_RADIUS + 3.4 * BUNKER, { size: (2.3 + rng() * 0.9) * BUNKER });
    at("bunker", side * (118 + rng() * 10), GREEN_RADIUS + 3 * BUNKER, { size: (1.7 + rng() * 0.6) * BUNKER });
    // A second, further piece on the other side, so a green reads as a place from any angle.
    at("feature", -side * (52 + rng() * 22), GREEN_RADIUS + 7.5 * S);
    for (const degrees of [-112, -78, -18, 14, 96, 128]) at("small", degrees + (rng() - 0.5) * 16, GREEN_RADIUS + (2.4 + rng() * 2.6) * S);
    // And a looser ring further out, where the green gives way to the country.
    for (const degrees of [-146, -44, 40, 150]) at("small", degrees + (rng() - 0.5) * 20, GREEN_RADIUS + (6.2 + rng() * 2.4) * S);
    // Two tee markers where the path meets the green.
    for (const offset of [-1, 1]) at("marker", 180 + offset * 34, GREEN_RADIUS + 0.5);
    return slots.filter((slot) => slot.kind !== "bunker" && slot.kind !== "marker");
  }
  const dressing = greens.map((green) => ({ id: green.id, zoneId: green.zoneId, slots: dressingFor(green) }));
  // Where a few trees and their undergrowth gather near each green: the engine plants a grove there.
  const groves = greens.map((green) => {
    const rng = stream(`${green.id}|grove`);
    const angle = green.bearing + (rng() - 0.5) * 1.1;
    const distance = GREEN_RADIUS + (9 + rng() * 5) * S;
    return { zoneId: green.zoneId, x: green.x + Math.cos(angle) * distance, z: green.z + Math.sin(angle) * distance };
  });

  // --- Roadside -------------------------------------------------------------------------------------
  // What stands along the straight roads between provinces, belonging to none of them: signs at either end
  // of a road and along it, a billboard on the longer ones, and on some a roadside stop set back in its own
  // yard. Where things stand is decided here; the engine decides what model stands in each spot (the
  // ROADSIDE pieces in src/game/overworld.js, from Polyfork's Roadside Americana kit).
  //   signs: [{ id, kind: "mileage" | "shield" | "speed" | "billboard", x, z, yaw }]
  //   rests: [{ id, kind, x, z, yaw, radius }]   yaw turns the stop's front (+z) to face the road
  // A model faces +Z; `yaw` is the turn about Y that points that face where it should look.
  const facing = (fx, fz) => Math.atan2(fx, fz);
  const REST_KINDS = [
    { kind: "diner", radius: 10 * S },
    { kind: "filling-station", radius: 11 * S },
    { kind: "motel", radius: 11 * S },
    { kind: "water-tower", radius: 6.5 * S },
    { kind: "fruit-stand", radius: 7 * S },
    { kind: "souvenirs", radius: 8 * S },
  ];
  const signs = [];
  // A point `distance` metres along a lane from its a end, with the way the lane runs there.
  function along(edge, distance) {
    let left = clamp(distance, 0, edge.length);
    for (let k = 0; k < edge.points.length - 1; k++) {
      const p = edge.points[k];
      const q = edge.points[k + 1];
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      if (left <= l || k === edge.points.length - 2) {
        const t = l ? Math.min(1, left / l) : 0;
        return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, ux: (q.x - p.x) / (l || 1), uz: (q.z - p.z) / (l || 1) };
      }
      left -= l;
    }
    const last = edge.points[edge.points.length - 1];
    return { x: last.x, z: last.z, ux: 1, uz: 0 };
  }
  // Off to one side of the lane: side 1 is the right of a car going from a to b.
  const beside = (at, side, off) => ({ ...at, x: at.x - at.uz * side * off, z: at.z + at.ux * side * off });
  // On the verge: off the road, clear of the greens, in open country, and dry (off the nation's waters and their banks).
  const onVerge = (x, z, min = ROAD_HALF_WIDTH + 1) => distRoad(x, z) > min && greens.every((green) => Math.hypot(x - green.x, z - green.z) > GREEN_RADIUS + 1.5) && zoneAt(x, z).state === "open" && outsideWaters(x, z) > 6 * S;
  // --- Landmarks ---------------------------------------------------------------------------------
  // Each province's oversized roadside attraction (`landmark` in src/lib/world.js): out in its country, near
  // enough a lane to be seen from the car, clear of the place, the greens and the lanes themselves.
  //   [{ id, zoneId, x, z, yaw, radius, pond? }]
  for (const zone of open) {
    const spec = zone.landmark;
    if (!spec || zone.isHub) continue;
    const radius = spec.radius || 6;
    const rng = stream(`${zone.id}|landmark`);
    let best = null;
    // Roomy first; then, for a province whose country is crowded (a big place, greens all round), closer to
    // its greens and its lanes, so no province is left without its landmark.
    for (const { greenRoom, roadRoom, edge } of [
      { greenRoom: 8 * S, roadRoom: 3, edge: 4 },
      { greenRoom: 2 * S, roadRoom: 1, edge: 1 },
    ]) {
      if (best) break;
      for (let k = 0; k < 48; k++) {
        const angle = (k / 48) * Math.PI * 2 + rng() * 0.1;
        for (const share of [0.15, 0.35, 0.55, 0.75]) {
          const distance = clearOf(zone) + radius + 2 * S + (half - clearOf(zone) - radius - 6 * S) * share;
          const x = zone.x + Math.cos(angle) * distance;
          const z = zone.z + Math.sin(angle) * distance;
          const road = distRoad(x, z);
          if (road < radius + ROAD_HALF_WIDTH + roadRoom) continue;
          if (greens.some((green) => Math.hypot(green.x - x, green.z - z) < GREEN_RADIUS + radius + greenRoom)) continue;
          if (zoneAt(x, z) !== zone || Math.abs(x - zone.x) > half - radius - edge || Math.abs(z - zone.z) > half - radius - edge) continue;
          // Clear of the waters that arrive from May 2027, with room for a bank (the 2027 review, 2026-11-25): no
          // landmark moves until one of those comes to it. (The waters before them were reviewed with the landmarks
          // where they stand, and the Duckway's pinned bank stops are placed round them.)
          if (waters.some((w) => w.stored && (waterById(w.id)?.arrives || "") >= "2027-05" && outsideWater(w, x, z) < radius + 3 * S)) continue;
          // Seen from a lane, but not on top of it; and not where the gates are.
          const score = Math.abs(road - (radius + ROAD_HALF_WIDTH + 9 * S)) + rng() * 3;
          if (!best || score < best.score) best = { x, z, score };
        }
      }
    }
    if (!best) continue;
    // Facing the nearest lane.
    const near = nearestPiece(best.x, best.z, 64 * S);
    const fx = near ? near.piece.ax + (near.piece.bx - near.piece.ax) * near.t - best.x : 0;
    const fz = near ? near.piece.az + (near.piece.bz - near.piece.az) * near.t - best.z : 1;
    landmarks.push({ id: `${zone.id}#landmark`, zoneId: zone.id, x: best.x, z: best.z, yaw: facing(fx, fz), radius, pond: spec.pond || 0 });
  }
  yards = [...landmarks];
  {
    const placed = [];
    const used = new Set();
    const edgeId = (edge) => `${nodes[edge.a].id}>${nodes[edge.b].id}`;
    const verge = ROAD_HALF_WIDTH + 1.8 * S;
    // Where several lanes meet one border, each would put up its own post on the same bit of verge; one is enough.
    const roomFor = (x, z) => signs.every((sign) => Math.hypot(sign.x - x, sign.z - z) > 12 * S);
    for (const edge of edges) {
      const id = edgeId(edge);
      const rng = stream(`${id}|roadside`);
      // A mileage post on the right-hand verge before every border, facing the car about to cross it.
      for (const [end, towards] of [
        [edge.b, 1],
        [edge.a, -1],
      ]) {
        const kind = nodes[end].kind;
        if ((kind !== "crossing" && kind !== "gate" && kind !== "town") || edge.length < 26 * S) continue;
        const at = along(edge, towards > 0 ? edge.length - 9 * S : 9 * S);
        const go = { ...at, ux: at.ux * towards, uz: at.uz * towards };
        const spot = beside(go, 1, verge);
        if (onVerge(spot.x, spot.z) && roomFor(spot.x, spot.z)) signs.push({ id: `${id}#${end}`, kind: "mileage", x: spot.x, z: spot.z, yaw: facing(-go.ux, -go.uz) });
      }
      // A route shield one way and a speed limit the other on the longer lanes.
      if (edge.length > 70 * S) {
        const one = along(edge, edge.length * 0.36);
        const shield = beside(one, 1, verge);
        if (onVerge(shield.x, shield.z) && roomFor(shield.x, shield.z)) signs.push({ id: `${id}#shield`, kind: "shield", x: shield.x, z: shield.z, yaw: facing(-one.ux, -one.uz) });
        const other = along(edge, edge.length * 0.64);
        const back = { ...other, ux: -other.ux, uz: -other.uz };
        const speed = beside(back, 1, verge);
        if (onVerge(speed.x, speed.z) && roomFor(speed.x, speed.z)) signs.push({ id: `${id}#speed`, kind: "speed", x: speed.x, z: speed.z, yaw: facing(-back.ux, -back.uz) });
      }
      // A billboard set back on the longest, turned a little towards the traffic it is for.
      if (edge.length > 95 * S) {
        const side0 = rng() < 0.5 ? 1 : -1;
        const share0 = 0.45 + rng() * 0.1;
        // Where it was dealt; else the other side, then a little further along or back (a lane that runs by the water
        // has its verge on one side only: the bridges review, 2026-11-27, when lanes were eased off the banks).
        for (const [side, share] of [
          [side0, share0],
          [-side0, share0],
          [side0, share0 - 0.12],
          [-side0, share0 - 0.12],
          [side0, share0 + 0.12],
          [-side0, share0 + 0.12],
        ]) {
          const at = along(edge, edge.length * share);
          const board = beside(at, side, ROAD_HALF_WIDTH + 9.5 * S);
          // Facing the lane: back towards it, and a little along it.
          const fx = at.uz * side - at.ux * 0.35;
          const fz = -at.ux * side - at.uz * 0.35;
          if (onVerge(board.x, board.z, ROAD_HALF_WIDTH + 6 * S) && open.every((zone) => Math.hypot(board.x - zone.x, board.z - zone.z) > clearOf(zone))) {
            signs.push({ id: `${id}#billboard`, kind: "billboard", x: board.x, z: board.z, yaw: facing(fx, fz) });
            break;
          }
        }
      }
    }
    // Roadside stops, beside the longest lanes first, so the biggest stops get the most room.
    const byLength = [...edges].sort((p, q) => q.length - p.length || edgeId(p).localeCompare(edgeId(q)));
    for (const edge of byLength) {
      if (edge.length < 60 * S) continue;
      const id = edgeId(edge);
      const rng = stream(`${id}|rest`);
      const kinds = REST_KINDS.filter((entry) => !used.has(entry.kind));
      if (!kinds.length) break;
      const pick = kinds[Math.floor(rng() * kinds.length)];
      let done = false;
      for (const t of [0.5, 0.38, 0.62]) {
        for (const side of rng() < 0.5 ? [1, -1] : [-1, 1]) {
          const at = along(edge, edge.length * t);
          const spot = beside(at, side, ROAD_HALF_WIDTH + 1.5 * S + pick.radius);
          const clear =
            distRoad(spot.x, spot.z) > pick.radius + ROAD_HALF_WIDTH + 0.5 &&
            open.every((zone) => Math.hypot(spot.x - zone.x, spot.z - zone.z) > clearOf(zone) + pick.radius) &&
            zones.every((zone) => zone.state !== "locked" || Math.max(Math.abs(spot.x - zone.x), Math.abs(spot.z - zone.z)) > half + pick.radius) &&
            greens.every((green) => Math.hypot(spot.x - green.x, spot.z - green.z) > GREEN_RADIUS + pick.radius + 4 * S) &&
            [...landmarks, ...placed].every((other) => Math.hypot(spot.x - other.x, spot.z - other.z) > other.radius + pick.radius + 12 * S) &&
            signs.every((sign) => Math.hypot(spot.x - sign.x, spot.z - sign.z) > pick.radius + (sign.kind === "billboard" ? 6 : 1.5) * S) &&
            [0, 1, 2, 3, 4, 5].every((k) => heightAt(spot.x + Math.cos(k) * pick.radius, spot.z + Math.sin(k) * pick.radius) > 0.2) &&
            outsideWaters(spot.x, spot.z) > pick.radius + 6 * S;
          if (!clear) continue;
          // Facing the lane.
          placed.push({ id: `${id}#${pick.kind}`, kind: pick.kind, x: spot.x, z: spot.z, yaw: facing(at.uz * side, -at.ux * side), radius: pick.radius });
          used.add(pick.kind);
          done = true;
          break;
        }
        if (done) break;
      }
    }
    rests = placed;
    yards = [...landmarks, ...rests];
  }

  // --- Out in the country ---------------------------------------------------------------------------
  // A few of each province's own things stood about its open country, away from the greens, so the land
  // between the places reads as lived in and not just planted. Small clusters: one larger piece with two or
  // three small ones round it. The engine decides what stands in each slot, as it does round the greens.
  //   [{ zoneId, kind: "feature" | "small", x, z, yaw }]
  const countryProps = [];
  for (const zone of open) {
    if (zone.isHub) continue;
    const rng = stream(`${zone.id}|country`);
    const clusters = [];
    const freeAt = (x, z, clearance) =>
      distRoad(x, z) > ROAD_HALF_WIDTH + clearance &&
      distGreen(x, z) > GREEN_RADIUS + clearance + 4 * S &&
      distRest(x, z) > clearance + 2 * S &&
      signs.every((sign) => Math.hypot(x - sign.x, z - sign.z) > clearance + 1.5 * S) &&
      heightAt(x, z) > 0.5 &&
      // Off the sand: the shore as drawn (its mouths rounded) and the beaches (the owner, 2026-11-28).
      heightAt(x, z, true) > 0.5 &&
      !liveBeaches().some((shore) => beachReach(shore, x, z) < 1.1 + (clearance + 2 * S) / beachSize(shore)) &&
      zoneAt(x, z).state === "open";
    for (let tries = 0; tries < 160 && clusters.length < 5; tries++) {
      const angle = rng() * TAU_;
      // Out past the place and its verge, and a little over the border: the country is shared.
      const distance = clearOf(zone) + 10 * S + rng() * (half - clearOf(zone) - 8 * S);
      const x = zone.x + Math.cos(angle) * distance;
      const z = zone.z + Math.sin(angle) * distance;
      if (!freeAt(x, z, 5 * S) || clusters.some((other) => Math.hypot(other.x - x, other.z - z) < 26 * S)) continue;
      clusters.push({ x, z });
      countryProps.push({ zoneId: zone.id, kind: "feature", x, z, yaw: rng() * TAU_ });
      const smalls = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < smalls; k++) {
        const a = rng() * TAU_;
        const d = (4 + rng() * 3) * S;
        const sx = x + Math.cos(a) * d;
        const sz = z + Math.sin(a) * d;
        if (freeAt(sx, sz, 2.5 * S)) countryProps.push({ zoneId: zone.id, kind: "small", x: sx, z: sz, yaw: rng() * TAU_ });
      }
    }
  }

  // --- Lost balls ----------------------------------------------------------------------------------
  // Golf balls to collect, laid out afresh each day (`day` is any text that changes daily). Some lie on the
  // roads, where a passing car picks them up; the rest are out in the country, and each province's golden
  // one is well away from any road. Every one is somewhere the car can get to.
  function ballSpots(day) {
    const spots = [];
    for (const zone of open) {
      // The Border Crossing's lawn between arrivals is a customs yard, not a province: no lost balls there.
      if (zone.id === "border-crossing") continue;
      const rng = stream(`${zone.id}|balls|${day}`);
      const mine = [];
      const far = (x, z, gap) => mine.every((other) => Math.hypot(other.x - x, other.z - z) > gap);
      const free = (x, z) =>
        !blockedAt(x, z, 2.2) &&
        greens.every((green) => Math.hypot(green.x - x, green.z - z) > GREEN_RADIUS + 3) &&
        distRest(x, z) > 2 &&
        countryProps.every((prop) => Math.hypot(prop.x - x, prop.z - z) > (prop.kind === "feature" ? 4 : 2));
      const put = (x, z, golden = false) => {
        const spot = { id: `${zone.id}#${golden ? "g" : mine.length}`, zoneId: zone.id, x, z, golden };
        mine.push(spot);
        spots.push(spot);
      };
      // On its lanes, for a passing car.
      const lanes = edges.filter((edge) => edge.zoneId === zone.id && edge.length > 10);
      for (let tries = 0; tries < 60 && lanes.length && mine.length < 4; tries++) {
        const lane = lanes[Math.floor(rng() * lanes.length)];
        const at = along(lane, lane.length * (0.1 + rng() * 0.8));
        const x = at.x + (rng() - 0.5) * ROAD_HALF_WIDTH * 1.2 * -at.uz;
        const z = at.z + (rng() - 0.5) * ROAD_HALF_WIDTH * 1.2 * at.ux;
        if (free(x, z) && far(x, z, 14)) put(x, z);
      }
      // Out in the country.
      for (let tries = 0; tries < 400 && mine.length < BALLS_PER_PROVINCE - 1; tries++) {
        const x = zone.x + (rng() * 2 - 1) * (half - 6);
        const z = zone.z + (rng() * 2 - 1) * (half - 6);
        if (heightAt(x, z) > 0.5 && distRoad(x, z) > ROAD_HALF_WIDTH + 2.5 && free(x, z) && far(x, z, 12)) put(x, z);
      }
      // The golden one: as far from a road as a first few guesses can find.
      let best = null;
      for (let tries = 0; tries < 80; tries++) {
        const x = zone.x + (rng() * 2 - 1) * (half - 8);
        const z = zone.z + (rng() * 2 - 1) * (half - 8);
        if (heightAt(x, z) < 0.5 || !free(x, z) || !far(x, z, 8)) continue;
        const d = distRoad(x, z);
        if (!best || d > best.d) best = { x, z, d };
      }
      if (best) put(best.x, best.z, true);
    }
    return spots;
  }

  // Where a lane crosses one of the nation's waters: a bridge, along the lane, as long as the water is wide there.
  // A bridge belongs to the water nearest its middle (where the Duckway runs through the Mere, the Mere's), and is
  // named by where it stands, to the nearest 8 metres (a lane to a province's hole can lie a metre or so differently
  // from month to month, the Border Crossing's visitor beside it; the boating network, 2026-11-23). Opening another province (more lanes) never renames one already there, and with the
  // season's fair reckoned as one frozen fair the lanes over the waters are the same every season
  // (tests/waters-steady.test.js).
  //   [{ id, water, x, z, yaw, span, edge, first, last }]: `edge` the lane, `first`..`last` its points over water
  // (Where a crossing is over two waters, the one that was there first: an arriving water never takes a bridge from the
  // waters before it.)
  const arrivedIn = (shape) => waterById(shape.id)?.arrives || "";
  const nearestWater = (x, z) => {
    let best = null;
    for (const shape of waters) {
      // (A lane point is over water only inside a water's box: outside every box there is no nearest that matters.)
      if (x < shape.box.x0 || x > shape.box.x1 || z < shape.box.z0 || z > shape.box.z1) continue;
      const out = outsideWater(shape, x, z);
      const better = !best || (out < 0 && best.out < 0 ? arrivedIn(shape) < arrivedIn(best.shape) || (arrivedIn(shape) === arrivedIn(best.shape) && out < best.out) : out < best.out);
      if (better) best = { shape, out };
    }
    return best;
  };
  // A bridge over a water that arrived with its province is named by where along its stored course it crosses (every
  // 40 metres or so), not by the lane's exact place, which moves a few metres as provinces arrive: so it keeps its
  // name, and whether it is covered, from month to month.
  const alongId = (shape, x, z) => {
    let near = 0;
    let nd = Infinity;
    shape.points.forEach((q, i) => {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < nd) [nd, near] = [d, i];
    });
    return `${shape.id}-bridge-at${Math.round(near / 5)}`;
  };
  const bridges = [];
  for (const edge of edges) {
    const pts = edge.points || [];
    let run = null; // { first, deepest, last, depth }: indices of the lane's points over water
    const close = () => {
      if (!run) return;
      const a = pts[Math.max(0, run.first - 1)];
      const b = pts[Math.min(pts.length - 1, run.last + 1)];
      const mid = pts[run.deepest];
      const span = Math.hypot(b.x - a.x, b.z - a.z);
      // The deck stands midway between the banks (not at the lane's deepest point, which on a long crossing left one
      // end of the deck short of its bank, the owner, 2026-11-27), along the crossing.
      const centre = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      // Two lanes that share a stretch cross once: a crossing already on another lane's deck is that bridge. Any other
      // crossing has its own, however near (a second lane 9 m from Timber Run's bridge ran over the water on no deck).
      const onDeck = (other) => {
        const ux = Math.sin(other.yaw);
        const uz = Math.cos(other.yaw);
        const half = (BRIDGE_MODEL.length * bridgeScale(other.span)) / 2;
        const w = (BRIDGE_MODEL.width * bridgeScale(other.span)) / 2;
        return [centre, mid].every((p) => Math.abs((p.x - other.x) * ux + (p.z - other.z) * uz) <= half && Math.abs((p.x - other.x) * uz - (p.z - other.z) * ux) <= w);
      };
      if (span > 2 && !bridges.some(onDeck)) {
        // The earlier water at a crossing over two (#341, nearestWater).
        const shape = nearestWater(mid.x, mid.z).shape;
        const water = shape.id;
        // Named by where the crossing was before its lane was laid straight (a bridge's id is what its fishing stop and
        // the race's checkpoints are known by, on players' devices too, so straightening never renames one).
        const onLine = (c) => {
          const lx = c.to.x - c.from.x;
          const lz = c.to.z - c.from.z;
          const l2 = lx * lx + lz * lz || 1;
          const t = clamp(((mid.x - c.from.x) * lx + (mid.z - c.from.z) * lz) / l2, 0, 1);
          return Math.hypot(c.from.x + lx * t - mid.x, c.from.z + lz * t - mid.z);
        };
        const before = straightened.filter((c) => onLine(c) < 1.5 * S).sort((u, v) => Math.hypot(u.was.x - mid.x, u.was.z - mid.z) - Math.hypot(v.was.x - mid.x, v.was.z - mid.z))[0];
        const named = before ? before.was : mid;
        // An arriving river's bridges are named by their place along it (#341), so they keep their ids as other waters
        // arrive; a launch water's by the grid, as they always were. Two crossings of one winding river never share one.
        const id = shape.stored && shape.kind === "river" ? alongId(shape, named.x, named.z) : `${water}-bridge-${Math.round(named.x / (4 * S))}_${Math.round(named.z / (4 * S))}`;
        bridges.push({ id: bridges.some((b) => b.id === id) ? `${id}b` : id, water, x: centre.x, z: centre.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), span: span + 3 * S, edge, first: run.first, last: run.last });
      }
      run = null;
    };
    for (let i = 0; i < pts.length; i++) {
      const near = waters.length ? nearestWater(pts[i].x, pts[i].z) : null;
      if (near && near.out < 1 * S) {
        if (!run) run = { first: i, deepest: i, last: i, depth: near.out };
        run.last = i;
        if (near.out < run.depth) {
          run.depth = near.out;
          run.deepest = i;
        }
      } else close();
    }
    close();
  }

  // Where a car can stop to fish (milestone 5 section 9.1), worked out from each water's shape and the lanes:
  //   a lake: a JETTY from the shore nearest a lane, out into the water, the car parked on the lane;
  //   any water: each BRIDGE, fished from its parapet, the car parked on the lane short of it.
  //   [{ id, water, kind: "jetty" | "bridge", park: { x, z }, bank: { x, z }, cast: { x, z }, yaw, length?, shore?,
  //     road: { edge, k } }]: `road` is the lane point the car parks at (for the drive there).
  const waterStops = [];
  // A jetty comes off a lane that stays put: not one of the season's fair's own lanes, which are laid afresh to each
  // season's greens (unless no other lane comes near).
  const seasonal = (edge) => Boolean(byId.get(edge.zoneId)?.groundKey);
  // Every green as every season has it, which a stop's car keeps well clear of (so the hole's card never takes the
  // stop's place: src/game/overworld/car.js, NEAR_GREEN against NEAR_WATER).
  const allGreens = onceEach(zones.flatMap((zone) => greensOf(zone).map((g) => ({ x: g.x, z: g.z, r: GREEN_RADIUS }))));
  const parkClear = (x, z) => allGreens.every((g) => Math.hypot(g.x - x, g.z - z) > g.r + 22 * S);
  // A landing whose car parks further off than a lane-side landing ever is (a lane-side spot is at most 34 S from the
  // water) is a boat-only jetty for that player: the car meets them at the nearest lane they have (the owner,
  // 2026-11-25).
  const farPark = (park, shore) => Math.hypot(park.x - shore.x, park.z - shore.z) > 45 * S;
  // The lane point nearest a landing's pinned spot, where the car is brought round: { p, out, edge, k, lane }. Clear of
  // every green and of every other stop's parking (src/game/overworld/car.js, NEAR_WATER 9 S, with room), so the car
  // parked there is at this stop and no other (the 2027 review, 2026-11-25); the nearest of any lane if none is.
  const landingLane = (spot, out) => {
    let near = null;
    let any = null;
    for (const edge of edges) {
      if (seasonal(edge)) continue;
      (edge.points || []).forEach((q, k) => {
        const d = Math.hypot(q.x - spot.x, q.z - spot.z);
        if (!any || d < any.d) any = { d, edge, k, lane: q };
        if (near && d >= near.d) return;
        if (!parkClear(q.x, q.z)) return;
        if (waterStops.some((stop) => stop.park && Math.hypot(stop.park.x - q.x, stop.park.z - q.z) < 12 * S)) return;
        near = { d, edge, k, lane: q };
      });
    }
    const pick = near || any;
    return pick && { p: spot, out, edge: pick.edge, k: pick.k, lane: pick.lane };
  };
  for (const shape of waters) {
    // A water marked `fishing: false` (src/lib/waters.js) has a LANDING instead, the same timber jetty with no plaque or
    // rowboat: where a boat puts in (boating, 2026-11-23), and fished from once its water has fish (2026-11-27).
    if (shape.kind !== "lake") continue;
    const fishing = shape.fishing !== false;
    let best = null;
    const near = (edge) => (edge.points || []).some((p) => {
      const out = outsideWater(shape, p.x, p.z);
      return out >= 6 * S && out <= 40 * S;
    });
    const steady = edges.filter((edge) => !seasonal(edge) && near(edge));
    // A landing is drawn from its pinned spot (src/lib/waters.js, `landing`), never the nearest lane of the day: the
    // lanes grow as provinces open, and a landing's jetty must stay where it is (the waters review, 2026-11-23). Its car
    // parks on the lane nearest that spot, which can shift a few metres when a new lane opens close by.
    if (shape.landing) best = landingLane(shape.landing, outsideWater(shape, shape.landing.x, shape.landing.z));
    else for (const edge of steady.length ? steady : edges) {
      (edge.points || []).forEach((p, k) => {
        const out = outsideWater(shape, p.x, p.z);
        if (out < 6 * S || out > 40 * S) return;
        if (!parkClear(p.x, p.z)) return;
        // The car parks off any bridge, a few lengths short of it (the owner, 2026-11-23: never the jetty on a bridge).
        if (bridges.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.span / 2 + 5 * S)) return;
        // And the walk from the car to the jetty's foot clear of the roadside's lay-bys.
        const l = Math.hypot(shape.x - p.x, shape.z - p.z) || 1;
        const foot = { x: p.x + ((shape.x - p.x) / l) * out, z: p.z + ((shape.z - p.z) / l) * out };
        if (rests.some((rest) => toSegment(rest.x, rest.z, p, foot) < rest.radius + 4 * S)) return;
        if (!best || out < best.out) best = { p, out, edge, k };
      });
    }
    if (!best) continue;
    const length = 14 * S;
    // From the lane towards the middle of the lake, to the water's edge; the jetty starts a step back on the bank, so
    // it meets the land.
    const jettyAlong = (angle) => {
      const a0 = Math.atan2(shape.x - best.p.x, shape.z - best.p.z) + angle;
      const ux = Math.sin(a0);
      const uz = Math.cos(a0);
      let t = 0;
      // (A boat-only jetty finds the shore from the water's own outline, not the ground's height, which a province's
      // district nearby can lift a little for one player and not another; it has no lane to hold it.)
      const ashore = (x, z) => (shape.landingBoatOnly ? outsideWater(shape, x, z) > 0 : heightAt(x, z) > WATER + 0.3);
      while (t < best.out + 60 * S && ashore(best.p.x + ux * t, best.p.z + uz * t)) t += 0.5;
      t = Math.max(0, t - 2 * S);
      const shore = { x: best.p.x + ux * t, z: best.p.z + uz * t };
      // How close it comes to a bridge (its middle, less half its span), from the car to the jetty's end.
      const end = { x: shore.x + ux * length, z: shore.z + uz * length };
      const room = Math.min(Infinity, ...bridges.map((b) => toSegment(b.x, b.z, shore, end) - b.span / 2));
      // Over water the whole way out past its landing (its first 4 metres stand on the bank).
      let wet = true;
      for (let d = 4 * S; d <= length; d += 2 * S) if (heightAt(shore.x + ux * d, shore.z + uz * d) >= WATER) wet = false;
      return { ux, uz, shore, room, wet };
    };
    // Where a bridge stands by the lane (the Duckway runs past the Mere), the jetty turns along the shore away from it,
    // a landing beside the bridge rather than into it (the owner, 2026-11-23): the least turn that keeps 10 metres
    // clear, its end still over water.
    let way = jettyAlong(0);
    if (way.room < 10 * S) {
      for (let k = 1; k <= 14 && way.room < 10 * S; k++) {
        const tries = [jettyAlong((k * Math.PI) / 36), jettyAlong((-k * Math.PI) / 36)].filter((w) => w.wet);
        const pick = tries.sort((a, b) => b.room - a.room)[0];
        if (pick && pick.room > way.room) way = pick;
      }
    }
    const { ux, uz, shore } = way;
    // A roadside sign that stood on the jetty's own footing (from a step behind its foot to its end) gives way.
    const jettyEnd = { x: shore.x + ux * length, z: shore.z + uz * length };
    const jettyBack = { x: shore.x - ux * 6 * S, z: shore.z - uz * 6 * S };
    for (let i = signs.length - 1; i >= 0; i--) if (toSegment(signs[i].x, signs[i].z, jettyBack, jettyEnd) < 5 * S) signs.splice(i, 1);
    const end = { x: shore.x + ux * length, z: shore.z + uz * length };
    // The deck stands a little over the water (the dock model's deck, at the map's scale of props: JETTY_DECK).
    const deck = WATER + JETTY_DECK * S;
    waterStops.push({
      id: `${shape.id}-${fishing ? "jetty" : "landing"}`,
      water: shape.id,
      kind: fishing ? "jetty" : "landing",
      // Boat-only for this player when it was stored so, or when the nearest lane they have is a long way off.
      ...(!fishing && (shape.landingBoatOnly || farPark(best.lane || best.p, shore)) ? { boatOnly: true } : {}),
      park: { x: (best.lane || best.p).x, z: (best.lane || best.p).z },
      shore,
      // Sat at the end, the box and the rod a step back along the deck; the line goes in a little beyond.
      seat: { x: end.x - ux * 0.6 * S, z: end.z - uz * 0.6 * S, y: deck },
      bank: { x: end.x - ux * 1.6 * S, z: end.z - uz * 1.6 * S, y: deck },
      cast: { x: end.x + ux * 4 * S, z: end.z + uz * 4 * S },
      // Where its board stands: on the bank at the jetty's foot, the other side from the plaque.
      foot: (() => {
        // The first of a few places beside the foot that is dry and off the lane.
        for (const [back, aside] of [[1, 3], [2, 3], [0.5, 4.5], [2.5, 5]]) {
          const x = shore.x - ux * back * S - uz * aside * S;
          const z = shore.z - uz * back * S + ux * aside * S;
          if (heightAt(x, z) > WATER + 0.3 && distRoad(x, z) > ROAD_HALF_WIDTH + 1.5 * S) return { x, z, y: heightAt(x, z) };
        }
        return { x: shore.x, z: shore.z, y: Math.max(WATER, heightAt(shore.x, shore.z)) };
      })(),
      // Hazard's plaque on its post: a step back from the jetty's foot and a little to one side, on the bank.
      ...(fishing ? { plaque: { x: shore.x - ux * 4.5 * S + uz * 3.75 * S, z: shore.z - uz * 4.5 * S - ux * 3.75 * S } } : {}),
      // The Far Rower's rowboat, tied alongside the jetty part-way out (drawn by the map; the Mere's postcard view).
      // (Alongside by 1.2 of the jetty's 2-metre bays at the map's prop scale, 1.5 S: roadside.js's own `bay`.)
      ...(fishing ? { boat: { x: shore.x + ux * length * 0.6 + uz * 2 * 1.5 * S * 1.2, z: shore.z + uz * length * 0.6 - ux * 2 * 1.5 * S * 1.2 } } : {}),
      // Where a boat lies to put in or land (boating): just off the jetty's end.
      berth: { x: end.x + ux * 4 * S, z: end.z + uz * 4 * S, yaw: Math.atan2(ux, uz) },
      yaw: Math.atan2(ux, uz),
      length,
      road: { edge: best.edge, k: best.k },
    });
  }
  for (const bridge of bridges) {
    if (waters.find((w) => w.id === bridge.water)?.fishing === false) continue;
    const ux = Math.sin(bridge.yaw);
    const uz = Math.cos(bridge.yaw);
    // Parked on the lane a little short of the bridge (the end nearer the lane's start), on dry road.
    const pts = bridge.edge.points;
    let k = Math.max(0, bridge.first - 1);
    while (k > 0 && Math.hypot(pts[k].x - pts[bridge.first].x, pts[k].z - pts[bridge.first].z) < 4 * S) k -= 1;
    // Sat on a parapet, half-way over, on whichever side has the deeper water close by; the line goes over the side,
    // clear of the bridge's own width. The box and the rod stand on the deck just inside the parapet.
    const scale = bridgeScale(bridge.span);
    const half = (BRIDGE_MODEL.width * scale) / 2;
    const shape = waters.find((w) => w.id === bridge.water);
    let cast = null;
    for (const side of [1, -1]) {
      for (let d = half + 2 * S; d <= half + 9 * S; d += 0.5 * S) {
        const x = bridge.x + uz * d * side;
        const z = bridge.z - ux * d * side;
        const depth = outsideWater(shape, x, z);
        if (depth < -1 * S && (!cast || depth < cast.depth - 0.5 * S)) cast = { x, z, side, depth };
      }
    }
    if (!cast) continue;
    const edge = half - 0.25 * scale;
    const inside = half - 0.9 * scale;
    waterStops.push({
      id: bridge.id,
      water: bridge.water,
      kind: "bridge",
      park: { x: pts[k].x, z: pts[k].z },
      // Its board on the verge where the car parks, on the side the citizen sits.
      foot: (() => {
        const j = Math.min(pts.length - 1, k + 1);
        const vx = pts[j].x - pts[k].x || 1e-6;
        const vz = pts[j].z - pts[k].z;
        const l = Math.hypot(vx, vz);
        // (A step further out where another lane runs close: a lane laid square onto its bridge can pass near the verge.)
        for (const step of [2, 3, 4.5, 6]) {
          const x = pts[k].x + (vz / l) * (ROAD_HALF_WIDTH + step * S) * cast.side;
          const z = pts[k].z - (vx / l) * (ROAD_HALF_WIDTH + step * S) * cast.side;
          if (step === 6 || (distRoad(x, z) > ROAD_HALF_WIDTH + 1.5 * S && heightAt(x, z) > WATER + 0.3)) return { x, z, y: heightAt(x, z) };
        }
        return null;
      })(),
      seat: { x: bridge.x + uz * edge * cast.side, z: bridge.z - ux * edge * cast.side, y: ROAD_Y + BRIDGE_MODEL.parapet * scale },
      bank: { x: bridge.x + uz * inside * cast.side, z: bridge.z - ux * inside * cast.side, y: ROAD_Y },
      cast: { x: cast.x, z: cast.z },
      yaw: bridge.yaw,
      // The parapet the citizen sits on, end to end (its end posts stand about this far apart), for bunting tied along it.
      parapetLength: BRIDGE_MODEL.length * scale,
      road: { edge: bridge.edge, k },
    });
  }
  // A river's two BANK stops (the owner, 2026-11-23): sat on the grass at the water's edge, the car parked on the
  // lane nearest the river along its upper reach (the first half, from where it rises) and its lower (the second),
  // clear of its bridges and the jetty. Named by the reach, never by where they stand, so the boating work can move
  // a river without renaming them. Only from lanes that stay put (not the season's fair's), and clear of the greens
  // as every season has them, so a bank stop is the same in every month.
  //   [{ id: "<water>-bank-upper" | "<water>-bank-lower", kind: "bank", reach: "upper" | "lower", ...as a jetty }]
  for (const shape of waters) {
    if (shape.kind !== "river" || shape.points.length < 8) continue;
    // A river marked for fishing has its two bank stops; one marked `fishing: false` a landing near its middle (fished
    // from once its water has fish).
    const fishing = shape.fishing !== false;
    const n = shape.points.length;
    // Only lane points near the river are measured against it (cheap on a phone: the map is rebuilt on every arrival).
    const box = shape.points.reduce((b, q) => ({ minX: Math.min(b.minX, q.x), maxX: Math.max(b.maxX, q.x), minZ: Math.min(b.minZ, q.z), maxZ: Math.max(b.maxZ, q.z) }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
    const nearBox = (p) => p.x > box.minX - 50 * S && p.x < box.maxX + 50 * S && p.z > box.minZ - 50 * S && p.z < box.maxZ + 50 * S;
    const taken = waterStops.map((stop) => stop.bank);
    for (const [reach, lo, hi] of fishing ? [["upper", 0, 0.5], ["lower", 0.5, 0.92]] : [["landing", 0.15, 0.85]]) {
      let best = null;
      // A landing from its pinned spot (src/lib/waters.js, `landing`), as a lake's: the same whatever lanes are open.
      const pinned = reach === "landing" && shape.landing ? landingLane(shape.landing, 0) : null;
      for (const edge of pinned ? [{ points: [pinned.p], pinned }] : edges) {
        if (!edge.pinned && seasonal(edge)) continue;
        (edge.points || []).forEach((p, k) => {
          if (!nearBox(p) || !parkClear(p.x, p.z)) return;
          const out = outsideWater(shape, p.x, p.z);
          if (out < 6 * S || out > 40 * S) return;
          // The river's nearest point, and how far along the river that is.
          let near = 0;
          let nd = Infinity;
          shape.points.forEach((q, i) => {
            const d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < nd) {
              nd = d;
              near = i;
            }
          });
          const along = near / (n - 1);
          if (along < lo || along > hi) return;
          const q = shape.points[near];
          if (taken.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 20 * S)) return;
          if (allGreens.some((g) => Math.hypot(g.x - q.x, g.z - q.z) < g.r + 14 * S)) return;
          // Its board, on the verge towards the river (a step further out if another lane runs close), clear of every lane.
          const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
          let foot = null;
          for (const step of [2, 3, 4.5, 6]) {
            const fx = p.x + ((q.x - p.x) / l) * (ROAD_HALF_WIDTH + step * S);
            const fz = p.z + ((q.z - p.z) / l) * (ROAD_HALF_WIDTH + step * S);
            if (distRoad(fx, fz) >= ROAD_HALF_WIDTH + 1.5 * S && heightAt(fx, fz) > WATER + 0.3) {
              foot = { x: fx, z: fz, y: heightAt(fx, fz) };
              break;
            }
          }
          // (A pinned landing keeps its board a step out even if a lane since opened close by.)
          if (!foot && edge.pinned) foot = { x: p.x + ((q.x - p.x) / l) * (ROAD_HALF_WIDTH + 2 * S), z: p.z + ((q.z - p.z) / l) * (ROAD_HALF_WIDTH + 2 * S) };
          if (foot && !foot.y) foot.y = heightAt(foot.x, foot.z);
          if (!foot) return;
          if (edge.pinned) best = { p, k: edge.pinned.k, edge: edge.pinned.edge, out, q, foot, lane: edge.pinned.lane };
          else if (!best || out < best.out - 0.01) best = { p, k, edge, out, q, foot };
        });
      }
      if (!best) continue;
      const { p, q } = best;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      const ux = dx / l;
      const uz = dz / l;
      // From the lane towards the river, to the water's edge; sat a step back from it on the grass.
      let t = 0;
      // (A boat-only jetty finds the water's edge from the river's own outline: see the lakes' `ashore`.)
      const ashore = (x, z) => (shape.landingBoatOnly ? outsideWater(shape, x, z) > 0 : heightAt(x, z) > WATER + 0.3);
      while (t < l && ashore(p.x + ux * t, p.z + uz * t)) t += 0.5;
      const edgeAt = { x: p.x + ux * t, z: p.z + uz * t };
      const seat = { x: edgeAt.x - ux * 1.4 * S, z: edgeAt.z - uz * 1.4 * S };
      seat.y = Math.max(WATER, heightAt(seat.x, seat.z));
      const bank = { x: seat.x - ux * 0.8 * S, z: seat.z - uz * 0.8 * S };
      bank.y = Math.max(WATER, heightAt(bank.x, bank.z));
      // The line goes in a couple of metres out, where the water is a little deep (towards the middle if it must), so
      // the bank camera has the citizen and the float in one picture, as at a bridge.
      let c = 2.5 * S;
      // (Where the river runs into a lake, the Duckway into the Mere, the line may go in at the mouth.)
      while (c < l && outsideWaters(edgeAt.x + ux * c, edgeAt.z + uz * c) > -0.6 * S) c += 0.5 * S;
      const cast = { x: edgeAt.x + ux * c, z: edgeAt.z + uz * c };
      // The river's way along at the berth, for a boat lying there.
      const at = shape.points.reduce((b, q, i) => (Math.hypot(q.x - cast.x, q.z - cast.z) < b.d ? { d: Math.hypot(q.x - cast.x, q.z - cast.z), i } : b), { d: Infinity, i: 0 }).i;
      const qa = shape.points[Math.max(0, at - 1)];
      const qb = shape.points[Math.min(shape.points.length - 1, at + 1)];
      waterStops.push({
        id: fishing ? `${shape.id}-bank-${reach}` : `${shape.id}-landing`,
        water: shape.id,
        kind: fishing ? "bank" : "landing",
        ...(!fishing && (shape.landingBoatOnly || farPark(best.lane || p, edgeAt)) ? { boatOnly: true } : {}),
        ...(fishing ? { reach } : { shore: { x: edgeAt.x - ux * 2 * S, z: edgeAt.z - uz * 2 * S }, length: 6 * S }),
        park: { x: (best.lane || p).x, z: (best.lane || p).z },
        // Its board on the verge between the lane and the seat.
        foot: best.foot,
        seat,
        bank,
        cast,
        berth: (() => {
          // Out from the line's spot to where a boat floats clear (src/game/overworld/boat.js, BOAT_CLEAR), the
          // river's way along.
          let b = 0;
          while (b < 10 * S && outsideWater(shape, cast.x + ux * b, cast.z + uz * b) > -1.6 * S) b += 0.5 * S;
          if (outsideWater(shape, cast.x + ux * b, cast.z + uz * b) <= -1.6 * S) return { x: cast.x + ux * b, z: cast.z + uz * b, yaw: Math.atan2(qb.x - qa.x, qb.z - qa.z) };
          // Where the river is too narrow there for a boat (by a spring, which tapers), the berth is the nearest
          // point along its middle with room for one: clear of the bank by the boat's own clearance and half a cell of
          // the way-finding grid (src/game/overworld/boat.js, BOAT_CLEAR 1.4 S and CELL 2 S), so the stop can still be
          // rowed to. Its seat and line stay put.
          const deep = shape.points
            .map((q, i) => ({ q, i, d: Math.hypot(q.x - cast.x, q.z - cast.z) }))
            .filter(({ q }) => outsideWater(shape, q.x, q.z) <= -2.4 * S)
            .sort((m, n) => m.d - n.d)[0];
          if (!deep) return { x: cast.x + ux * b, z: cast.z + uz * b, yaw: Math.atan2(qb.x - qa.x, qb.z - qa.z) };
          const da = shape.points[Math.max(0, deep.i - 1)];
          const db = shape.points[Math.min(shape.points.length - 1, deep.i + 1)];
          return { x: deep.q.x, z: deep.q.z, yaw: Math.atan2(db.x - da.x, db.z - da.z) };
        })(),
        yaw: Math.atan2(ux, uz),
        road: { edge: best.edge, k: best.k },
      });
      taken.push(bank);
    }
  }
  const stopOfWater = new Map(waterStops.map((stop) => [stop.id, stop]));
  // Which crossings are covered bridges (the owner, 2026-11-23): never one somebody fishes from (the citizen sits on its
  // parapet), and of the rest about one in four, dealt by the crossing's id, so a bridge is covered or not for
  // everyone, for good; and the ways onto Puttington's island, always.
  // Only a true crossing, across the river rather than along it (a lane that runs down a river's first reach is
  // drawn as a long bridge lying along the water; a building on that would sit lengthwise over the river).
  const across = (bridge) => {
    const shape = waters.find((w) => w.id === bridge.water);
    if (!shape || shape.kind !== "river") return true;
    let near = 0;
    shape.points.forEach((q, i) => {
      if (Math.hypot(q.x - bridge.x, q.z - bridge.z) < Math.hypot(shape.points[near].x - bridge.x, shape.points[near].z - bridge.z)) near = i;
    });
    const a = shape.points[Math.max(0, near - 2)];
    const c = shape.points[Math.min(shape.points.length - 1, near + 2)];
    const l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return Math.abs((Math.sin(bridge.yaw) * (c.x - a.x) + Math.cos(bridge.yaw) * (c.z - a.z)) / l) < 0.6;
  };
  // Only where a covered bridge makes sense (the owner, 2026-11-24, replacing "the ways onto the island, always"): one
  // lane over it and nothing else meeting it there, the lane straight on and straight off, and never on the Duckway,
  // whose bridges are the race's (bunting and bank folk on them) and whose head is the canal lock. Covered bridges had
  // stood where the lanes out of Puttington fork, a second lane running through a wall, and over the lock.
  const CLEAR = 3 * S;
  const lonely = (bridge) =>
    edges.every((other) => other === bridge.edge || !(other.points || []).some((p) => Math.hypot(p.x - bridge.x, p.z - bridge.z) < bridge.span / 2 + CLEAR));
  const straightOn = (bridge) => {
    const pts = bridge.edge.points;
    const off = (p, q) => {
      const a = Math.atan2(q.x - p.x, q.z - p.z);
      let d = Math.abs(((bridge.yaw - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      return Math.min(d, Math.PI - d);
    };
    const enter = off(pts[Math.max(0, bridge.first - 1)], pts[bridge.first]);
    const exit = off(pts[bridge.last], pts[Math.min(pts.length - 1, bridge.last + 1)]);
    return Math.max(enter, exit) < (15 * Math.PI) / 180;
  };
  for (const bridge of bridges) {
    const deal = hashString(`covered|${bridge.id}`);
    // The ways onto Puttington's island, over the Ring's channels, where they are clean.
    // (A lane over the Ring, or a lane out of town over the Duckway's town stretch, the island's north side.)
    const ring = Boolean(waters.find((w) => w.id === bridge.water)?.ring);
    const outOfTown = Boolean(byId.get(bridge.edge.zoneId)?.isHub) || nodes[bridge.edge.a]?.kind === "town" || nodes[bridge.edge.b]?.kind === "town";
    // (And not just short of a green's stop: a stop moves round its green as other lanes come and go, which can turn the
    // crossing month to month, so the bridge by it would be covered some months and plain in others, the Purl's in 2028.)
    const byStop = [bridge.edge.a, bridge.edge.b].some((n) => nodes[n]?.kind === "stop" && Math.hypot(nodes[n].x - bridge.x, nodes[n].z - bridge.z) < (BRIDGE_MODEL.length * bridgeScale(bridge.span)) / 2 + 20 * S);
    const clean = bridge.water !== "duckway" && lonely(bridge) && straightOn(bridge) && !byStop;
    // Only a true crossing, and not so long a span that the bridge, fitted to it, would tower over the lane.
    bridge.covered = !stopOfWater.has(bridge.id) && clean && across(bridge) && bridge.span <= 28 * S && (ring || outOfTown || deal % 4 === 3);
    if (bridge.covered) bridge.colorway = COVERED_BRIDGE.colorways[Math.floor(deal / 4) % COVERED_BRIDGE.colorways.length];
  }

  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const zone of zones) {
    bounds.minX = Math.min(bounds.minX, zone.x - half);
    bounds.maxX = Math.max(bounds.maxX, zone.x + half);
    bounds.minZ = Math.min(bounds.minZ, zone.z - half);
    bounds.maxZ = Math.max(bounds.maxZ, zone.z + half);
  }

  laidOut = true;
  return {
    zones,
    byId,
    // The lanes: [{ id, zoneId, points: [{ x, z }], length, ends: [kind, kind] }], drawn by the engine.
    roads: edges.map((edge) => ({ id: `${nodes[edge.a].id}>${nodes[edge.b].id}`, zoneId: edge.zoneId, points: edge.points, length: edge.length, ends: [nodes[edge.a].kind, nodes[edge.b].kind], highway: Boolean(edge.highway) })),
    gates,
    greens,
    townGate,
    start,
    bounds,
    heightAt,
    colorAt,
    drawnHeightAt: (x, z) => heightAt(x, z, true),
    // The map's month ("YYYY-MM"), for what comes and goes with the seasons (the summer beach).
    month: world.month || null,
    // Whether (x, z) is on one of the drawn beaches, or within `pad` metres of one (a tree's crown kept off it).
    onBeach: (x, z, pad = 0) => liveBeaches().some((shore) => beachReach(shore, x, z) < 1.1 + pad / beachSize(shore)),
    // The beaches drawn on this map (ids), for the summer things that stand on them (src/game/overworld/waterside.js).
    beaches: () => new Set(liveBeaches().map((shore) => shore.beach || shore.id)),
    distRoad,
    zoneAt,
    blockedAt,
    routeTo,
    // Where a drive to `target` ends ({ x, z }), or null for nowhere the road goes.
    whereIs(target) {
      if (target?.kind === "water") {
        const stop = stopOfWater.get(target.id);
        return stop ? { x: stop.park.x, z: stop.park.z } : null;
      }
      const goal = goalOf(target);
      return goal ? { x: goal.x, z: goal.z } : null;
    },
    // Where a green's stop is on its lane, for a car set down there (the delegation's coach).
    stopAt(target) {
      const node = target?.kind === "town" ? townNode : stopOfPlace(target?.id);
      return node ? { x: node.x, z: node.z } : null;
    },
    dressing,
    groves,
    ballSpots,
    roadside: { signs, rests },
    // The nation's waters (src/lib/waters.js): their shapes, and the bridges where lanes cross them.
    waters: { shapes: waters, bridges, stops: waterStops, locks: locksOf(waters) },
    // Metres outside the nearest of the nation's waters (negative in one), Infinity far from all of them.
    outsideWaters,
    landmarks,
    // Where lanes meet (for a round patch of road, so the joins are clean), and where a lane ends in a yard
    // (a turning place).
    junctions: nodes.filter((node) => linksOf[node.index].length >= 2 || (node.kind === "yard" && linksOf[node.index].length)).map((node) => ({ x: node.x, z: node.z })),
    countryProps,
    distRest,
    // The engine tells the ground what colour a place's own turf is, once it knows.
    // The province's country leans half way to it as well, so the place's grass and its province's read as
    // one land rather than a lawn set in a field of another colour.
    setNearColor(id, rgb) {
      const zone = byId.get(id);
      if (!zone) return;
      zone.baseRgb = zone.baseRgb || zone.rgb;
      zone.nearRgb = rgb;
      zone.rgb = rgb ? zone.baseRgb.map((v, k) => v + (rgb[k] - v) * NEAR_PULL) : zone.baseRgb;
    },
    // ...and, when it can, the ground the place was built on (see `samplePlace`). Returns the square of the
    // map whose heights and colours that changes, { minX, maxX, minZ, maxZ }, or null.
    setPlaceGround(id, grid) {
      const zone = byId.get(id);
      if (!zone || zone.state !== "open") return null;
      if (grid && Number.isFinite(grid.x0) && Number.isFinite(grid.z0) && grid.step > 0 && grid.n >= 2) placeGrounds.set(id, grid);
      else placeGrounds.delete(id);
      const r = zone.reach + 8;
      return { minX: zone.x - r, maxX: zone.x + r, minZ: zone.z - r, maxZ: zone.z + r };
    },
  };
}
// How far (x, z) is from the segment from a to b ({ x, z } each). PURE.
function toSegment(x, z, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}
