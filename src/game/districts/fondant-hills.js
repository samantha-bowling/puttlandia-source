// Fondant Hills on foot: a candy village round its green. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the
// arithmetic).
//
// Condensed (owner, 2026-11-10), as the Atoll was: a 26 m village with a natural edge (`coast`, src/game/coast.js)
// that blends into the Hills' country, all Polyfork models. The audit's finding was that the Hills read as a
// stone village with a cake beside it; now the candy is the village.
//
//                         north gate
//            cottage    ( the Layer Cake )    cottage
//         lollipop          ||              lollipop     mushroom house
//   west gate  Bandstand  ( the piazza: the green )  Tea Room     east gate
//         candy cane        ||        candy cane
//            cottage        ||          porch cottage
//            cottage        ||                    mushroom house
//                       south gate
//
// The grand avenue layout (owner, 2026-11-11: each province's layout its own): Sugar Lane, wide and straight, from
// the south gate up through the piazza to the Layer Cake at its head, lined with cherry trees and pink globe lamps;
// the homes face it, the Bandstand and the Tea Room face the piazza across the green.
//
// The homes are an eclectic mix on purpose (owner): candy-coloured thatched cottages, a porch cottage with a
// scalloped gable, and two mushroom houses, iced and sugared in the game's colours. The giants are sweets blown
// up well past life size: lollipops and candy canes taller than a person, donuts on the lawn, cupcakes and the
// gingerbread house. Sugar Lane has pink globe lamps with bunting strung across it, and cherry trees in blossom
// between them. No lagoon: the Hills are inland.
//
// Stable ids: buildings (bandstand, tearoom, then the homes), the landmark ("landmark") and the places in
// `features` ("green") are what the rest of the game names; never rename one.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD, BLUSH, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const ICING = "#FFF4E0";
const BUTTER = "#FFE9A8";
const LILAC = "#E5DCFF";

const COAST = {
  radius: 26,
  bumps: [
    { at: 180, amp: 4, width: 40 },
    { at: 35, amp: 2, width: 35 },
    { at: 255, amp: -1.5, width: 30 },
    { at: 110, amp: 1.5, width: 30 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  // The north gate's way in bends round the layer cake to Sugar Lane (paths review, owner 2026-11-25).
  { side: "north", offset: 0, at: 3, spawnInset: 6, way: [[-4.5, -17.2], [-4.6, -12], [-2.7, -8.4], [0, -7]] },
  { side: "east", offset: 4, at: 95 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 2, at: 268 },
];

// Sugar Lane, the grand avenue: straight up from the south gate, through the piazza, to the Layer Cake.
const SUGAR_LANE = { id: "sugar-lane", width: 5, points: [[0, 24], [0, -9]] };

// The homes that are buildings (real size, as the catalogue has them). The mushroom houses are blown up from a
// garden ornament, so they stand among the props, as the gingerbread house does.
const cottage = (id, x, z, ry, colorway, plaster, thatch) => ({
  id,
  asset: "thatched-cottage-0e63f5",
  x,
  z,
  ry,
  params: { colorway, plaster, thatch },
  standIn: { w: 6, h: 5.06, d: 3.97, wall: plaster, roof: thatch, shape: "shop" },
});
const HOMES = [
  cottage("home-1", -8.5, 19, 90, "lime-oak", "#FFD0DB", ICING),
  {
    id: "home-2",
    asset: "porch-front-cottage-620c29",
    x: 10,
    z: 17,
    ry: 270,
    params: { colorway: "sage-cottage", gableTrim: "scallop", siding: "#BDF0DC", trim: PAPER, roof: POP, door: GOLD },
    standIn: { w: 8, h: 7.72, d: 8, wall: "#BDF0DC", roof: POP, shape: "shop" },
  },
  cottage("home-3", -8.5, 10.5, 90, "moss-oak", BUTTER, "#FFD6E5"),
  cottage("home-4", -10, -13, 90, "olive-shutter", LILAC, ICING),
  cottage("home-5", 10, -13, 270, "lime-oak", "#CFE6FF", "#FFD0DB"),
];

// The way in from the east and west gates to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const EAST_GATE_LANE = { id: "east-gate-lane", width: 2.4, points: [[21.7, 1.9], [15.3, 1.8], [8.6, 3.5], [0, 1.9]] };
const WEST_GATE_LANE = { id: "west-gate-lane", width: 2.4, points: [[-19.3, 0.7], [-18.2, -4.3], [-9.7, -6.6], [-4.7, -2.7], [0, 0.7]] };

const PLACE = {
  id: "fondant-hills",
  setting: "inland",
  half: 31,
  walkHalf: 28,
  ground: "#C9E3A0",
  coast: COAST,
  lagoon: { colour: "#7CC6E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  // On a coastline the fence follows `coast`; `inset` is kept as the furthest it reaches in x or z.
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "cottage-cream", piece: "straight", tip: "round" } },
  streets: [SUGAR_LANE, EAST_GATE_LANE, WEST_GATE_LANE],

  // The landmark: the map's layer cake, on its plinth at the top of the green.
  landmark: landmarkFrom("layer-cake-45d142", { x: 1, z: -13, ry: 180, colour: "#FFD6E5" }),

  buildings: [
    {
      id: "bandstand",
      // Where the village bake is judged: the one roof in the Hills big enough for every entrant.
      asset: "promenade-bandstand-1a71b5",
      x: -11.5,
      z: 1,
      ry: 90,
      label: "fondantBandstand",
      keeper: "bandmaster",
      params: { colorway: "promenade", entrance: "four", roof: BLUSH, iron: PAPER },
      standIn: { w: 8, h: 6.47, d: 8, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    {
      id: "tearoom",
      asset: "coffee-kiosk-406d3e",
      x: 12,
      z: -1.5,
      ry: -90,
      label: "fondantTeaRoom",
      keeper: "tearoom-proprietor",
      params: { colorway: "terracotta", hatch: "open" },
      standIn: { w: 4, h: 3.2, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    ...HOMES,
  ],

  // Named places: { id, x, z, r }, drawn in `colour` when they have one. `solid` ones are walked round.
  features: [
    // The village green: where the Hills gather, and where the bake's entries are carried across.
    { id: "green", x: 0, z: 1.5, r: 6.5, colour: "#B3DB8C" },
  ],

  // `height` (or `width`) is the size a model is drawn at: the sweets are blown up well past life size on purpose.
  props: [
    ...[
      [-5.5, 6, 45],
      [5.5, 6, -45],
      [5.5, -3.5, -135],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "campus-bench-0d6036", x, z, ry, width: 2, solid: 1, params: { colorway: "oak-and-iron" } })),
    // The giants. Lollipops taller than a person, by the green and at the edges of the lawns.
    ...[
      [-5, -8.5, 4.2, "cherry-cream"],
      [7, -8, 3.6, "blue-raspberry"],
      [-20, 4.5, 4.4, "grape"],
      [18, -3.5, 3.8, "mint"],
    ].map(([x, z, height, colorway]) => ({ kind: "parasol", asset: "lollipop-6b90e0", x, z, ry: (x * 37) % 360, height, solid: 0.35, params: { colorway } })),
    // Candy canes at the corners of the green, and one by the cake.
    ...[
      [-4, 11.5, 3.2, 0],
      [4.5, 11.5, 3, 200],
      [-5, -19, 3.4, 120],
    ].map(([x, z, height, ry]) => ({ kind: "post", asset: "candy-cane-eb113b", x, z, ry, height, solid: 0.35, params: { colorway: "peppermint" } })),
    // Donuts on the lawns, as big as a garden pond.
    { kind: "tub", asset: "donut-a82577", x: 18, z: -9, ry: 30, width: 3, solid: 1.5 },
    { kind: "tub", asset: "donut-a82577", x: 7.5, z: -21, ry: 200, width: 2.6, solid: 1.3 },
    // Cupcakes and the gingerbread house: bakes left out on the grass, too big to enter.
    { kind: "tub", asset: "cupcake-827a79", x: -5, z: -5.5, ry: -30, height: 2.2, solid: 0.9, params: { colorway: "mint-chip" } },
    { kind: "tub", asset: "cupcake-827a79", x: 17, z: 4.4, ry: 20, height: 1.9, solid: 0.8, params: { colorway: "classic" } },
    { kind: "crate", asset: "gingerbread-house-8b9049", x: -19.5, z: -7.5, ry: 120, height: 3, solid: 2.4, params: { colorway: "honey" } },
    // The mushroom houses: garden ornaments the size of a cottage, iced in the game's colours.
    { kind: "crate", asset: "mushroom-cottage-1135d1", x: 17.5, z: 8.5, ry: 270, height: 4.4, solid: 2.4, params: { colorway: "amanita", cap: POP, trim: PAPER, door: SKY } },
    { kind: "crate", asset: "mushroom-cottage-1135d1", x: 15.5, z: -17, ry: 250, height: 4.1, solid: 2.2, params: { colorway: "blueberry", cap: LILAC, trim: PAPER, door: GOLD } },
    // Flower beds by the homes' doors.
    ...[
      [-5.5, 15, 90, "cottage-mix"],
      [-5.5, 7.5, 90, "sun-border"],
      [5.5, 21, 270, "cottage-mix"],
      [-5.5, -10.5, 90, "meadow-blue"],
    ].map(([x, z, ry, colorway]) => ({ kind: "decor", asset: "flower-bed-708e73", x, z, ry, width: 1.6, detail: true, params: { colorway, season: "summer" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "larch-and-lime" } };
    }),
  ],

  look: { surround: "#9CC76A", path: "#FFD6E5", wet: "#9DB37A" },
  // On the map the Hills are drawn as themselves (owner, 2026-11-10), from these same models
  // (src/game/overworld/district-place.js), in place of Polyfork's medieval village kit.
  onMap: true,
  // The founding cast (docs/founding-casts.md): where each stands and what they wear; words in src/people/cast.js.
  residents: [
    // Bodies are pool bodies; each is built adult.
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "bandmaster", role: "keeper", building: "bandstand", asset: "doorman-3f2e09", x: -4.8, z: 3.4, ry: 90, params: { age: "old", colorway: "maroon", build: 1.1, skin: "#B07A55" } },
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "tearoom-proprietor", role: "keeper", building: "tearoom", asset: "waiter-73dab1", x: 8.5, z: -3.5, ry: -90, params: { age: "old", apron: "#FFD6E5", build: 1.1, skin: "#E2B590", expression: "warm" } },
    { id: "village-crier", role: "greeter", asset: "tour-guide-1b0428", x: 0, z: 7, ry: 180, params: { age: "adult", flag: "#FFC533" } },
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "head-judge", role: "custodian", asset: "professor-14dc4d", x: -1, z: -4.5, ry: 180, params: { age: "old", coat: "#5A5680", build: 1.1, skin: "#C98E6A" } },
    { id: "sponge-champion", role: "local", asset: "diner-waitress-60f6a1", x: -3.5, z: 1, ry: 120, params: { age: "adult", colorway: "rose" } },
    { id: "gingerbread-builder", role: "local", walk: "potter", asset: "street-vendor-139de3", x: -20, z: -4.5, ry: 135, params: { age: "adult", apron: "#C68E5E" } },
  ],
  creatures: [],
};

// --- Generated from the layout above, the same on every device ----------------------------------------------

// The green is left open for the gathering.
const GREEN_OPEN = [{ x: 0, z: 1.5, r: 5 }];
// The avenue's head is kept clear, so the Layer Cake is seen all the way up it.
const CAKE_VIEW = [{ x: 0, z: -7, r: 4.5 }];
const LANE = streetFurniture(PLACE, SUGAR_LANE, {
  lamp: { asset: "globe-lamp-346cb6", height: 4, params: { colorway: "park-green", iron: POP, globe: PAPER } },
  bunting: { asset: "bunting-run-2ac207", at: 3.05, sag: 0.8, params: { colorway: "seaside-pastel", piece: "straight" } },
  keep: [...GREEN_OPEN, ...CAKE_VIEW],
  treeSpacing: 10,
  tree: (spot, i) => ({ kind: "bush", asset: "cherry-tree-a710a9", ry: (i * 67) % 360, height: 4.6 + (i % 3) * 0.4, solid: 0.4, params: { colorway: i % 2 ? "kasumi" : "yoshino", season: "spring" } }),
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE] };

// Blossom and shade trees over the lawns, then bushes and sunflowers between them.
const GREENS = greenery(FIXED, {
  clear: GATES.filter((gate) => gate.way).map((gate) => ({ points: gate.way, width: 2.4 })),
  seed: "fondant-hills",
  keep: [...GREEN_OPEN, { x: 0, z: -8, r: 5.5 }],
  trees: {
    count: 10,
    make: (spot, rng, i) =>
      i % 2 === 1
        ? { kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4.5 + rng() * 1.5), solid: 0.6, params: { colorway: "spring-lime", season: "summer" } }
        : { kind: "bush", asset: "cherry-tree-a710a9", height: round(4 + rng() * 1.5), solid: 0.45, params: { colorway: ["kasumi", "yoshino", "satozakura"][i % 3], season: "spring" } },
  },
  low: {
    count: 26,
    make: (spot, rng, i) => {
      if (i % 4 === 3) return { kind: "decor", asset: "sunflower-80ce15", height: round(1.7 + rng() * 0.5), r: 0.4, params: { colorway: "golden", season: "summer" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.9 + rng() * 0.5), solid: 0.6, params: { colorway: i % 2 ? "spring-flush" : "summer-bush" } };
    },
  },
});

export const FONDANT = { ...FIXED, props: [...FIXED.props, ...GREENS] };
