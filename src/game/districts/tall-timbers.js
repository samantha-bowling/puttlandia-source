// The Tall Timbers on foot: a timber village under the giant pines. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan and of the forest kit on the map. The
// province's own words (the woodland theme): Leaf Litter, Woodpile, Birdsong, Mossy, Bark. Marshmallow Lakes is the
// summer camp; the Timbers are the deep wood: giant pines taller than anything else in the country, the giant mushrooms
// (the map's landmark) in their glade, the Mossy Pool, the ranger's stand, refuge huts, woodpiles. The
// giants are the forest floor's, blown up: a moss cushion you could lie in, a birdhouse
// for a bird the size of a dog, beehives taller than the beekeeper, a hollow log you could walk through. Nothing that
// chops: no axes, as the game's rules ask.
//
//          north gate          giant pine
//            \\  refuge hut      ~ Mossy Pool ~       giant mushrooms    giant pine
//   woodpile  )                  ~ ~ ~ ~         fungus log      beehives
//   refuge hut  \\                                 birdhouse
//   west gate     ~ ~ Timber Trail, winding ~ ~ ~ ~ ~ )                     east gate
//   ranger's stand   ( the Glade )   hollow log      ( moss cushion
//      giant pine                                 /
//             refuge hut           south gate      refuge hut
//
// The winding trail layout (owner, 2026-11-10: each province's layout its own): no street, but the Timber Trail,
// winding from the north gate to the south through the wood like an S, the pool in one bend and the Glade in the other.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the ranger's stand) and the gathering place ("green", now the Glade). Everything else is
// appended after them; never rename one. The people are the Timbers' own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const FOREST = "#2F6B47";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 290, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: -4, at: 345, spawnInset: 6 },
  { side: "east", offset: 4, at: 95 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The Mossy Pool, walked round on its bank (`shorePath`).
const POOL = { x: 4, z: -13 };
const bank = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POOL.x + Math.cos(a) * 6.4), round(POOL.z + Math.sin(a) * 6.4)];
});

// The Timber Trail: an S through the wood, from the north gate to the south.
const TRAIL = { id: "timber-trail", width: 3, points: [[-6, -23], [-12, -15], [-9, -6], [2, -2], [9, 4], [6, 13], [0, 22]] };
const GREEN = { x: -9, z: 8, r: 5.5 };

const hut = (id, x, z, ry, colorway) => ({
  id,
  asset: "mountain-refuge-hut-32ab1e",
  x,
  z,
  ry,
  params: { colorway, bench: true, snowfall: 0 },
  standIn: { w: 6, h: 4.41, d: 6, wall: PAPER, roof: FOREST, shape: "shop" },
});

const PLACE = {
  id: "tall-timbers",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#BFD9A0",
  coast: COAST,
  lagoon: {
    colour: "#4E9C8A",
    lobes: [
      { x: 3, z: -12.5, r: 3 },
      { x: 6.5, z: -14, r: 2.2 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: bank,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "flat" } },
  streets: [TRAIL],

  // The landmark: the map's giant mushrooms, in their glade.
  landmark: landmarkFrom("giant-mushroom-cluster-868de6", { x: 14, z: -16, ry: 160, params: {}, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Timbers' is the ranger's stand.
    {
      id: "kiosk",
      asset: "souvenir-stand-4ab3f6",
      x: -18,
      z: 4,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "sunflower", open: true, signWord: "curios" },
      standIn: { w: 4, h: 3.97, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    hut("home-1", -12, 21.5, 0, "storm-pine"),
    hut("home-2", -17.5, -10.5, 90, "silvered-larch"),
    hut("home-3", 9.5, 22, 350, "high-granite"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Glade.
    { id: "green", ...GREEN, colour: "#A9CF84" },
  ],
  patches: [
    { x: 14, z: -6, r: 2.2, colour: "#9DBF7A" },
    { x: -18, z: -14, r: 2, colour: "#9DBF7A" },
  ],

  props: [
    // The Tall Timbers themselves: giant pines taller than anything else in the country (owner, 2026-11-23: evergreens;
    // the dawn redwoods' tufted crowns read as palms).
    ...[
      [-1, -21, 18, "shadow-spruce"],
      [19, -12, 16, "deep-pine"],
      [-20, 13, 15, "spring-fir"],
    ].map(([x, z, height, colorway]) => ({ kind: "bush", giant: true, asset: "tall-pine-tree-ab4108", x, z, ry: (x * 41) % 360, height, solid: 1.4, params: { colorway, season: "summer" } })),
    // The giants: the forest floor's, blown up.
    { kind: "tub", giant: true, asset: "moss-cushion-2eabef", x: 14, z: 8, ry: 30, width: 4.5, solid: 2, params: { colorway: "meadow-green", capsules: "ripe" } },
    { kind: "post", giant: true, asset: "birdhouse-post-66d6c1", x: 14, z: -2, ry: 250, height: 5, solid: 0.7, params: { colorway: "cedar-and-red", mount: "top" } },
    ...[
      [17.5, -4.5, "orchard-pastel"],
      [15, -7, "barn-red"],
    ].map(([x, z, colorway]) => ({ kind: "crate", giant: true, asset: "beehive-2e70bf", x, z, ry: 250, height: 2.6, solid: 1, params: { colorway, season: "summer", landingBoard: true } })),
    { kind: "crate", giant: true, asset: "hollow-log-329fd7", x: -1.5, z: 8, ry: 80, width: 6, solid: 1.6, params: { colorway: "redwood", climate: "lush", ferns: 0.8 } },
    // Woodpiles and a fungus log.
    { kind: "crate", asset: "firewood-stack-810f49", x: -15, z: -17, ry: 90, width: 2, solid: 0.8, params: { colorway: "red-cedar", season: "summer" } },
    { kind: "crate", asset: "bracket-fungus-log-2deef4", x: 13, z: -10, ry: 20, width: 5, solid: 1, params: { colorway: "valley-damp", climate: "lush" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#7FB56A", path: "#E2D6B4", wet: "#6C9A59" },
  // On the map the Timbers are drawn as themselves, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Timbers' people, dealt as they always were, standing about the wood (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -14.6, z: 5.5, ry: 90 },
  { id: "greeter", role: "greeter", x: -3, z: 15, ry: 180 },
  { id: "custodian", role: "custodian", x: 16, z: -11, ry: 200 },
  { id: "local-1", role: "local", x: -5, z: -1, ry: 90 },
  { id: "local-2", role: "local", x: 12, z: 11, ry: 270 },
  { id: "local-3", role: "local", x: -4, z: 18, ry: 225 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// Timber Trail: lantern posts, warm bunting, and young pines along it (owner, 2026-11-23: evergreens, nothing
// tropical; the tree ferns that stood here read as palms).
const TRAIL_FURNITURE = streetFurniture({ ...PLACE, residents: RESIDENTS }, TRAIL, {
  lamp: { asset: "lantern-post-f47665", height: 3, params: { colorway: "creosote-pine" } },
  bunting: { asset: "bunting-run-2ac207", at: 2.6, sag: 0.6, params: { colorway: "fete-warm", piece: "straight" } },
  spacing: 6,
  keep: GREEN_OPEN,
  tree: (spot, i) => ({ kind: "bush", asset: "young-pine-0d7695", ry: (i * 71) % 360, height: 4.5 + (i % 3) * 0.6, solid: 0.5, params: { colorway: i % 2 ? "deep-forest" : "fresh-green", season: "summer" } }),
  treeSpacing: 9,
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...TRAIL_FURNITURE], residents: RESIDENTS };

// Tall pines and young pines, all evergreen (owner, 2026-11-23), and ferns, mossy stumps and bushes between them.
// Nothing grows on the way in from the east gate (paths review, owner 2026-11-25).
const GATE_WAY = { points: [[26, 2.3], [22, 1.9], [9, 4]], width: 2.4 };
const GREENS = greenery(FIXED, {
  clear: [GATE_WAY],
  seed: "tall-timbers",
  keep: GREEN_OPEN,
  trees: {
    count: 20,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "young-pine-0d7695", height: round(4.5 + rng() * 1.5), solid: 0.45, params: { colorway: i % 2 ? "deep-forest" : "fresh-green", season: "summer" } }
        : { kind: "bush", asset: "tall-pine-tree-ab4108", height: round(7 + rng() * 2.5), solid: 0.6, params: { colorway: i % 2 ? "shadow-spruce" : "deep-pine", season: "summer" } },
  },
  low: {
    count: 32,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "fern-clump-90ff4b", width: round(1.6 + rng() * 0.5), r: 0.7, params: { colorway: "royal-green", climate: "lush" } };
      if (i % 3 === 1) return { kind: "decor", asset: "moss-covered-stump-7253ab", height: round(0.9 + rng() * 0.4), r: 0.5, params: { colorway: "valley-floor", climate: "lush" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: "deep-shade" } };
    },
  },
});

export const TALL_TIMBERS = { ...FIXED, props: [...FIXED.props, ...GREENS] };
