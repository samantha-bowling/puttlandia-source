// Marshmallow Lakes on foot: a lakeside summer camp. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of Polyfork's campground kit on the map
// (its log cabins were strewn over the country by the map's scatter; they are not any more). The province's own
// words (the woodland theme): Acorn, Pine Cone, Toadstool, Woodpile, Birdsong, Mossy, Bark. The campfire ring is the
// landmark, as on the map, and the camp's heart; the lake has its canoes; the Sing-Along Lawn is where everyone
// gathers; the snack shack is the camp's business; the picnic shelter is its mess. The giants are the wood's: pine
// cones as tall as a tent is wide, an acorn cup you could sit in, a glowing toadstool taller than the cabins, and the
// marshmallow on a stick the province is named for. Nothing that shoots and nothing sacred, as the game's rules ask.
//
//                   north gate      ~ ~ ~ the lake ~ ~ ~        dome tent
//     dome tent       ~ ~ ~                           ~ ~ ~          hammock
//     wall tent   ~ ~ ~    marshmallow   ( campfire ring )   ~ ~ ~   wall tent
//   west gate        ~ ~ ~ ~        cordwood          ~ ~ ~ ~                   east gate
//     A-frame cabin   canoe            |           canoe rack       glowing toadstool
//     pine cone   ( Sing-Along Lawn )  |  snack shack   picnic shelter
//         A-frame cabin      dome tent | acorn
//                                 south gate
//
// The lakeshore layout (owner, 2026-11-10: each province's layout its own): the lake is a horseshoe round a point
// of land, the campfire on the point; the Lakeside Trail runs straight up from the south gate onto it, and the camp
// is on the shore behind.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the snack shack) and the gathering place ("green", now the Sing-Along Lawn). Everything
// else is appended after them; never rename one. The people are the camp's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const PINE = "#2F6B47";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 250, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 330, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The lake, a horseshoe round the campfire's point, walked round on the shore path (`shorePath`).
const LAKE = { x: 1, z: -8.5 };
const shore = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI * 2) / 16;
  return [round(LAKE.x + Math.cos(a) * 15), round(LAKE.z + Math.sin(a) * 12)];
});

// The Lakeside Trail: straight up from the south gate, through the camp and out onto the point.
const TRAIL = { id: "lakeside-trail", width: 3, points: [[0, 23], [0, -1]] };
const GREEN = { x: -11, z: 11, r: 5 };
const FIRE = { x: 1, z: -6 };

const cabin = (id, x, z, ry, colorway) => ({
  id,
  asset: "a-frame-cabin-6cb550",
  x,
  z,
  ry,
  params: { colorway, season: "summer", stovepipe: true },
  standIn: { w: 4, h: 6.16, d: 8, wall: PAPER, roof: PINE, shape: "shop" },
});

const PLACE = {
  id: "marshmallow-lakes",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#CFE3A8",
  coast: COAST,
  lagoon: {
    colour: "#5FB4E0",
    lobes: [
      { x: -7.5, z: -4.8, r: 3 },
      { x: -7.5, z: -11, r: 3.2 },
      { x: -3, z: -15, r: 3 },
      { x: 3, z: -15.5, r: 3.2 },
      { x: 8.5, z: -12, r: 3.2 },
      { x: 10, z: -5.5, r: 3 },
      // Between the six, so the horseshoe is one lake.
      { x: -7.6, z: -8, r: 2.6 },
      { x: -5.4, z: -13.3, r: 2.4 },
      { x: 0, z: -15.4, r: 2.4 },
      { x: 5.8, z: -14, r: 2.4 },
      { x: 9.5, z: -8.7, r: 2.6 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: shore,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "flat" } },
  streets: [TRAIL],

  // The landmark: the map's campfire ring, lit, the camp's heart.
  landmark: landmarkFrom("stone-ring-campfire-8a0c6f", { x: FIRE.x, z: FIRE.z, ry: 0, params: { colorway: "granite-grey" }, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the camp's is the snack shack.
    {
      id: "kiosk",
      asset: "container-snack-kiosk-7036e5",
      x: 5.5,
      z: 10,
      ry: 270,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "fresh-paint", paint: "safety-yellow", flap: "open", snacks: true },
      standIn: { w: 6, h: 3, d: 2, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "picnic-shelter", asset: "park-picnic-shelter-9548a3", x: 11.5, z: 16, ry: 0, params: { colorway: "green-park", roofEnds: "open-gable", braces: true }, standIn: { w: 8, h: 6.3, d: 8, wall: PAPER, roof: PINE, shape: "shop" } },
    cabin("home-1", -17, 4, 90, "forest-green"),
    cabin("home-2", -8, 20.5, 90, "slate-and-blue"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Sing-Along Lawn.
    { id: "green", ...GREEN, colour: "#B8DA8C" },
  ],
  patches: [
    { x: FIRE.x, z: FIRE.z, r: 4.6, colour: "#D8C9A6" },
    { x: -3, z: 3, r: 2, colour: "#D8C9A6" },
  ],

  props: [
    // Folding chairs round the campfire.
    ...[0, 90, 180, 270].map((deg, i) => {
      const a = ((deg + 45) * Math.PI) / 180;
      return { kind: "chair", asset: "folding-camp-chair-2fc7d1", x: round(FIRE.x + Math.cos(a) * 4.4), z: round(FIRE.z + Math.sin(a) * 4.4), ry: (deg + 45 + 270) % 360, height: 0.9, solid: 0.4, detail: true, params: { colorway: ["tomato", "turquoise", "sunflower", "forest"][i] } };
    }),
    // The tents: the camp's other bedrooms.
    { kind: "crate", asset: "canvas-wall-tent-de8a04", x: -18, z: -5.5, ry: 120, width: 4, solid: 2.2, params: { colorway: "faded-orange", season: "summer", lantern: true } },
    { kind: "crate", asset: "canvas-wall-tent-de8a04", x: 19.5, z: -6, ry: 200, width: 4, solid: 2.2, params: { colorway: "cream", season: "summer", stovepipe: true } },
    ...[
      [-17, -15, 30, "tomato"],
      [5, 20.5, 250, "turquoise"],
    ].map(([x, z, ry, colorway]) => ({ kind: "crate", asset: "dome-tent-9ee59d", x, z, ry, width: 3, solid: 1.6, params: { colorway, season: "summer", fly: true } })),
    // The lake's canoes, racked and pulled up.
    { kind: "boat", asset: "canoe-rack-c8126e", x: 12, z: 4, ry: 40, width: 4.9, solid: 2.3, params: { colorway: "lakeside", count: 3 } },
    { kind: "boat", asset: "camp-canoe-c65d2a", x: -6, z: 6, ry: 80, solid: 2.4, params: { colorway: "chestnut", season: "summer" } },
    { kind: "bench", asset: "hammock-on-posts-7d5c47", x: 19, z: -12.5, ry: 70, width: 3.8, solid: 1.9, params: { colorway: "faded-orange", size: "double", season: "summer" } },
    { kind: "crate", asset: "cordwood-pile-b5229b", x: 5, z: -1, ry: 15, width: 2, solid: 1, params: { colorway: "birch", season: "summer" } },
    // The giants: the wood's, blown up, and the marshmallow on its stick.
    ...[
      [-19, 13, 70, "russet"],
      [16, -17.5, 200, "dry-brown"],
    ].map(([x, z, ry, colorway]) => ({ kind: "tub", giant: true, asset: "pine-cone-e36f37", x, z, ry, height: 6, solid: 2.3, params: { colorway, open: 0.7 } })),
    { kind: "tub", giant: true, asset: "acorn-cup-0ed13c", x: 3.5, z: 15.5, ry: 30, height: 3, solid: 1.9, params: { colorway: "ripe-oak" } },
    { kind: "post", giant: true, asset: "glowing-bonnet-mushroom-13f518", x: 20, z: 8, ry: 0, height: 7.5, solid: 1.3, params: { colorway: "honey", glow: "on", stage: "open" } },
    { kind: "post", giant: true, asset: "marshmallow-stick-e955c7", x: 0.5, z: -11.8, ry: 330, height: 10, solid: 0.45, params: { colorway: "silver-birch", season: "summer", toast: 0.4, marshmallows: 3 } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#9FC27A", path: "#E8DCC0", wet: "#86A866" },
  // On the map the camp is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The camp's people, dealt as they always were, standing about the camp (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 2.7, z: 8.5, ry: 270 },
  { id: "greeter", role: "greeter", x: -2.5, z: 18, ry: 90 },
  { id: "custodian", role: "custodian", x: 5, z: -5.5, ry: 250 },
  { id: "local-1", role: "local", x: -10, z: 4, ry: 90 },
  { id: "local-2", role: "local", x: -3, z: 9, ry: 60 },
  { id: "local-3", role: "local", x: 16.5, z: 10.5, ry: 200 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
const FIRE_OPEN = [{ x: FIRE.x, z: FIRE.z, r: 5.2 }];
// Lakeside Trail: green lamps, with warm bunting strung across.
const TRAIL_FURNITURE = streetFurniture({ ...PLACE, residents: RESIDENTS }, TRAIL, {
  lamp: { asset: "campus-lamp-post-579291", height: 4, params: { colorway: "heritage-green", founded: "1960" } },
  bunting: { asset: "bunting-run-2ac207", at: 3.2, sag: 0.7, params: { colorway: "fete-warm", piece: "straight" } },
  spacing: 6,
  keep: GREEN_OPEN,
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...TRAIL_FURNITURE], residents: RESIDENTS };

// Tall pines and birches, and bushes and mossy boulders between them.
// Nothing grows on the way in from the west gate (paths review, owner 2026-11-25).
const GATE_WAY = { points: [[-24.1, 0], [-20.1, 0], [-12.9, -3.9]], width: 2.4 };
const GREENS = greenery(FIXED, {
  clear: [GATE_WAY],
  seed: "marshmallow-lakes",
  keep: [...GREEN_OPEN, ...FIRE_OPEN],
  trees: {
    count: 14,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "birch-tree-181b33", height: round(5 + rng() * 1.5), solid: 0.4, params: { colorway: "summer-birch" } }
        : { kind: "bush", asset: "tall-pine-tree-ab4108", height: round(6 + rng() * 2.5), solid: 0.6, params: { colorway: i % 2 ? "deep-pine" : "spring-fir", season: "summer" } },
  },
  low: {
    count: 28,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "fern-covered-boulder-2e0375", width: round(1.5 + rng() * 0.6), r: 0.7, params: { colorway: "riverbank", climate: "lush" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: i % 2 ? "summer-bush" : "deep-shade" } };
    },
  },
});

export const MARSHMALLOW_LAKES = { ...FIXED, props: [...FIXED.props, ...GREENS] };
