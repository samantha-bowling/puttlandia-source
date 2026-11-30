// The Soggy Bottom on foot: a fishing hamlet on the flats at low tide, where everything is a little damp. PURE DATA,
// read as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every field;
// src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the coral reef kit on the map. The
// province's own words (the seaside theme): Low Tide, Rock Pool, Barnacle, Salt Water. Not the Atoll's warm beach
// nor the Far Shore's harbour: a marsh pool full of reeds, duckboards over the wet grass, a fish shack on stilts,
// nets and pots and barrels, and the giant clam on its plinth, as on the map. The giants are the weather's: paper
// umbrellas the size of a gazebo, a rubber duck stranded by the tide, a starfish you could lie on, cattails taller
// than the huts, and a tide post that measures how soggy it is today.
//
//     north-west gate     fish shack             rubber duck
//          \\  nets          ~ ~ marsh pool, reeds ~ ~       cattails
//      wash house  \\                ~ ~ ~ ~ ~         tide post         east gate
//                   //               fishing rods              giant clam
//   ( Puddle Green )  \\     starfish
//      umbrella         //          umbrella
//     lineside hut       \\  ==========  south-east gate
//
// The zigzag layout (owner, 2026-11-10: each province's layout its own): no street, but Puddle Lane, laid on the
// driest ground there is, zigzagging corner to corner across the flats, the marsh pool off to one side.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the fish shack) and the gathering place ("green", now the Puddle Green). Everything else is
// appended after them; never rename one. The people are the Bottom's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const TEAL = "#2F8F8A";

const COAST = {
  radius: 26,
  bumps: [
    { at: 20, amp: 2.5, width: 40 },
    { at: 180, amp: 3, width: 45 },
    { at: 100, amp: 1.5, width: 35 },
    { at: 300, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 315, spawnInset: 6, sign: -1 },
  { side: "east", offset: 0, at: 80 },
  { side: "south", offset: 0, at: 135 },
  { side: "west", offset: 0, at: 240 },
];

// The marsh pool, walked round on its bank (`shorePath`).
const POOL = { x: 7, z: -10 };
const bank = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POOL.x + Math.cos(a) * 7.5), round(POOL.z + Math.sin(a) * 7.5)];
});

// Puddle Lane: zigzagging corner to corner, from the north-west gate to the south-east.
const PUDDLE_LANE = { id: "puddle-lane", width: 3, points: [[-17, -16], [-7, -13], [-10, -4], [1, 1], [-1, 10], [10, 13], [17, 17]] };
const GREEN = { x: -12, z: 9, r: 5 };

const hut = (id, x, z, ry, colorway) => ({
  id,
  asset: "lineside-hut-2b43ff",
  x,
  z,
  ry,
  params: { colorway, gableWindow: true },
  standIn: { w: 4, h: 5.87, d: 4, wall: PAPER, roof: POP, shape: "shop" },
});

// The way in from the west gate to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const WEST_GATE_LANE = { id: "west-gate-lane", width: 2.4, points: [[-18.2, 10.5], [-14.8, 5], [-11.5, -0.5], [-10, -4]] };

const PLACE = {
  id: "soggy-bottom",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#CBDC98",
  coast: COAST,
  lagoon: {
    colour: "#3FA596",
    lobes: [
      { x: 5.5, z: -9.5, r: 3.2 },
      { x: 9.5, z: -11, r: 2.6 },
      { x: 7, z: -6.8, r: 1.9 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: bank,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "point" } },
  streets: [PUDDLE_LANE, WEST_GATE_LANE],

  // The landmark: the map's giant clam, on its plinth.
  landmark: landmarkFrom("giant-clam-6408ba", { x: 17, z: 4, ry: 250, params: {}, colour: TEAL }),

  buildings: [
    // The generated plan's business, kept by id: the Bottom's is the fish shack on its stilts.
    {
      id: "kiosk",
      asset: "fisherman-shack-ea9b2b",
      x: -3,
      z: -20,
      ry: 180,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "harbour-teal", stiltHeight: 0.8 },
      standIn: { w: 4.72, h: 5.45, d: 4.26, wall: PAPER, roof: TEAL, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    hut("home-1", -8, 19.5, 0, "signal-red"),
    hut("home-2", 4, 21, 0, "royal-blue"),
    { id: "home-3", asset: "timber-wash-house-c7e7d5", x: -17, z: -5, ry: 90, params: { colorway: "falu-red", season: "summer", washTrough: true }, standIn: { w: 8, h: 3.19, d: 4, wall: PAPER, roof: POP, shape: "shop" } },
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Puddle Green.
    { id: "green", ...GREEN, colour: "#B5D27E" },
  ],
  // Drawn only: puddles in the grass.
  patches: [
    { x: -4, z: 4, r: 2, colour: "#B8D3C9" },
    { x: 9, z: 18, r: 1.6, colour: "#B8D3C9" },
    { x: -17, z: 15, r: 1.4, colour: "#B8D3C9" },
  ],

  props: [
    // The giants: the weather's, blown up.
    ...[
      [-6, 13.5, 30, "vermilion-bangasa"],
      [11, 7, 200, "indigo-janome"],
    ].map(([x, z, ry, colorway]) => ({ kind: "parasol", giant: true, asset: "bangasa-paper-umbrella-402f7b", x, z, ry, height: 4.5, solid: 0.4, params: { colorway, open: "open", season: "summer" } })),
    { kind: "tub", giant: true, asset: "rubber-duck-e41831", x: 9, z: -21, ry: 160, height: 3.2, solid: 1.6, params: { colorway: "classic-yellow", beakOpen: 0.4 } },
    { kind: "decor", giant: true, asset: "blue-linckia-starfish-e07dd3", x: 6, z: 4, ry: 40, width: 4, params: { colorway: "coral-red", pose: "flat" } },
    ...[
      [-3, -9, 5.5],
      [16, -13, 4.6],
      [13, -1, 5],
    ].map(([x, z, height]) => ({ kind: "post", giant: true, asset: "cattail-reed-6abbb3", x, z, ry: (x * 37) % 360, height, solid: 0.4, params: { colorway: "summer-green", stage: "seeding" } })),
    { kind: "post", giant: true, asset: "tide-post-11a866", x: 15.5, z: -6.5, ry: 250, height: 5, solid: 0.5, params: { colorway: "greenheart", face: "gauge", tide: 0.3 } },
    // The marsh pool's giants: lily pads the size of a dinghy, and a frog sitting on the biggest one.
    ...[
      [5, -10, 5.5, "summer-pond"],
      [9.8, -11.6, 4.2, "blush-lily"],
      [7.2, -7, 3, "summer-pond"],
    ].map(([x, z, width, colorway]) => ({ kind: "decor", giant: true, asset: "lily-pads-b0c5d0", x, z, ry: (x * 53) % 360, width, lift: 0.04, params: { colorway, season: "summer", count: 4, padSize: 1, blooms: 2 } })),
    { kind: "decor", giant: true, asset: "beelzebufo-giant-frog-29beae", x: 5, z: -10, ry: 200, height: 1.3, lift: 0.12, params: { coat: "#5FA040", blotches: "#2F6B2A", belly: "#F2E7A8" } },
    // The fish shack's yard: nets, pots and barrels.
    { kind: "crate", asset: "net-pile-0bd489", x: -8.5, z: -20, ry: 80, width: 2.5, solid: 1.2, params: { colorway: "blue-nylon", floats: 0.6 } },
    { kind: "crate", asset: "lobster-trap-8a3f07", x: 2, z: -20.5, ry: 20, width: 1, solid: 0.5, detail: true, params: { colorway: "weathered-cedar" } },
    { kind: "tub", asset: "wooden-barrel-6afab0", x: -6, z: -17.5, ry: 0, height: 1, solid: 0.45, detail: true, params: { colorway: "oak-iron" } },
    // Fishing rods propped at the pool's edge.
    ...[
      [-1, -11, 300],
      [12, -2.5, 140],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "propped-fishing-rod-072978", x, z, ry, width: 2.2, detail: true, params: { colorway: "lake-green", season: "summer", floatStyle: "bobber" } })),
    // Duckboards over the wettest grass.
    ...[
      [-15, 1, 0],
      [15, 10, 90],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "duckboard-walkway-b523bc", x, z, ry, width: 4, params: { colorway: "tarred-black" } })),
    // A signpost beside every gate's path, facing in (`sign: -1` on the other side, off the lane).
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90 * (gate.sign ?? 1), 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "weathered-silver" } };
    }),
  ],
  creatures: [],
  look: { surround: "#A8BF80", path: "#EFE6CB", wet: "#93A86C" },
  // On the map the Bottom is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Bottom's people, dealt as they always were, standing about the flats (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -1.5, z: -16.5, ry: 180 },
  { id: "greeter", role: "greeter", x: -3.5, z: 5, ry: 90 },
  { id: "custodian", role: "custodian", x: 12.5, z: 3, ry: 90 },
  { id: "local-1", role: "local", x: -6.5, z: 7, ry: 270 },
  { id: "local-2", role: "local", x: 9, z: 9.5, ry: 0 },
  { id: "local-3", role: "local", x: -13, z: 17, ry: 45 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// Puddle Lane: garland lamps, with harbour-blue bunting strung across.
const LANE = streetFurniture({ ...PLACE, residents: RESIDENTS }, PUDDLE_LANE, {
  lamp: { asset: "garland-lamp-post-af02f0", height: 3.8, params: { colorway: "slate-blue", lit: true } },
  bunting: { asset: "bunting-run-2ac207", at: 3.2, sag: 0.7, params: { colorway: "harbour-blues", piece: "straight" } },
  spacing: 6,
  keep: GREEN_OPEN,
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE], residents: RESIDENTS };

// Shade trees and willow coppice, and reed beds, cattails and bushes in the wet grass.
const GREENS = greenery(FIXED, {
  seed: "soggy-bottom",
  keep: GREEN_OPEN,
  trees: {
    count: 11,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "managed-withy-coppice-5b7759", height: round(3.2 + rng() * 1), solid: 0.5, params: { colorway: "golden-osier", stage: "full", season: "summer" } }
        : { kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4.5 + rng() * 1.5), solid: 0.6, params: { colorway: "spring-lime", season: "summer" } },
  },
  low: {
    count: 32,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "reed-bed-bbbefb", width: round(2 + rng() * 0.8), r: 0.9, params: { colorway: "lake-green", season: "summer" } };
      if (i % 3 === 1) return { kind: "decor", asset: "cattail-reed-6abbb3", height: round(1.3 + rng() * 0.5), r: 0.3, params: { colorway: "summer-green", stage: "mature" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.4), solid: 0.55, params: { colorway: "deep-shade" } };
    },
  },
});

export const SOGGY_BOTTOM = { ...FIXED, props: [...FIXED.props, ...GREENS] };
