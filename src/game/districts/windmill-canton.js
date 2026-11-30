// Windmill Canton on foot: three windmills over a millstream, and a clock the size of a house. PURE DATA, read
// as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js
// does the arithmetic).
//
// Condensed (owner, 2026-11-10), as the Atoll was: a 26 m canton with a natural edge (`coast`) that blends into
// its country, all Polyfork models. The audit asked for a second signature only the Canton has, since windmills
// also stand in Puttington: it is the clockwork. A station clock blown up to the size of a house stands on the
// mill green, a giant weathervane on the north bank, and rainbow pinwheels, the windmills' little cousins, line
// Mill Lane.
//
//        pump house     clock tower       north gate     (the great windmill)
//        [windmill-west]   weathervane    Gift Stall  |
//   west gate  . . towpath . . . ][ . . . . . . . . ][ . . . .  ( mill green, giant clock )   east gate
//       ~ ~ ~ ~ the canal ~ ~ ~ bridge ~ ~ ~ ~ ~ ~ bridge ~ ~ (mill pond) water wheel
//              . . towpath . . . ][ . . . . . . . . ][ . . . .        [windmill-east]
//          cottage                cottage    |      cottage
//                                       south gate     signal box
//
// The canal town layout (owner, 2026-11-11: each province's layout its own): the millstream is a straight canal
// right across the Canton, a towpath along each bank (the bank path, `shorePath`), and two footbridges over it;
// Mill Lane runs from the south gate over the east bridge and on to the north gate. The windmills and the clock
// tower stand on the north bank, the cottages face the canal from the south, and the pond at its east end turns a
// water wheel. Each bridge is a dry gap in the canal's water under a footbridge model: you walk across it.
//
// Stable ids: buildings (windmill-west, windmill-east, stall, then the rest), the landmark ("landmark") and the
// places in `features` (millstream, mill-green); never rename one.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, MINT, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;

const COAST = {
  radius: 26,
  bumps: [
    { at: 180, amp: 4, width: 40 },
    { at: 60, amp: 2, width: 35 },
    { at: 290, amp: -1, width: 30 },
    { at: 230, amp: 1.5, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 5, spawnInset: 6 },
  { side: "east", offset: 0, at: 95 },
  { side: "south", offset: 0, at: 176 },
  { side: "west", offset: 0, at: 278 },
];

// The canal: three runs of water with a dry gap under each footbridge, and the mill pond at its east end.
const CANAL_Z = 3;
const CANAL_R = 1.8;
const RUNS = [
  [-19, -9.6],
  [-6.4, 0.6],
  [3.4, 8],
];
const BRIDGES = [-8, 2];
const canalLobes = [
  ...RUNS.flatMap(([from, to]) => {
    const n = Math.max(2, Math.round((to - from) / 2.2) + 1);
    return Array.from({ length: n }, (_, i) => ({ x: round(from + ((to - from) * i) / (n - 1)), z: CANAL_Z, r: CANAL_R }));
  }),
  { x: 10, z: CANAL_Z, r: 3 },
];
// Mill Lane: from the south gate, over the east bridge, on to the north gate.
const MILL_LANE = { id: "mill-lane", width: 2.6, points: [[BRIDGES[1], 24], [BRIDGES[1], -24]] };

const windmill = (id, x, z, ry, colorway, sails) => ({
  id,
  asset: "windmill-3aad49",
  x,
  z,
  ry,
  params: { colorway, sails },
  standIn: { w: 5.65, h: 9.6, d: 4.18, wall: PAPER, roof: POP, shape: "tower" },
});
// Bright roofs (`slate`), so the cottages read from across the stream and from the road.
const cottage = (id, x, z, ry, colorway, paint, slate) => ({
  id,
  asset: "crossing-keeper-s-cottage-de49a4",
  x,
  z,
  ry,
  params: { colorway, paint, slate },
  standIn: { w: 8, h: 6.86, d: 3.99, wall: PAPER, roof: slate, shape: "shop" },
});

const PLACE = {
  id: "windmill-canton",
  setting: "inland",
  half: 31,
  walkHalf: 28,
  ground: "#CFE0A0",
  coast: COAST,
  // The canal and its mill pond: water a citizen walks along on the towpaths and crosses on the bridges.
  lagoon: { colour: "#5FB8E6", lobes: canalLobes, edge: "built" },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  // The towpaths, one on each bank, round the canal's ends and the pond.
  shorePath: [
    [-22.3, CANAL_Z],
    [-20.6, CANAL_Z - 3.3],
    [-19, CANAL_Z - 3.6],
    [-8, CANAL_Z - 3.6],
    [3, CANAL_Z - 3.6],
    [7, CANAL_Z - 3.6],
    [10, CANAL_Z - 5.2],
    [14.4, CANAL_Z - 2.8],
    [15.3, CANAL_Z + 1],
    [13, CANAL_Z + 4.9],
    [9.5, CANAL_Z + 5.4],
    [7, CANAL_Z + 3.6],
    [3, CANAL_Z + 3.6],
    [-8, CANAL_Z + 3.6],
    [-19, CANAL_Z + 3.6],
    [-20.6, CANAL_Z + 3.3],
  ],
  gates: GATES,
  spawnInset: 23.5,
  // On a coastline the fence follows `coast`; `inset` is kept as the furthest it reaches in x or z.
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "flat" } },
  streets: [MILL_LANE],

  // The landmark: the map's windmill, bigger than its neighbours, sails turning.
  landmark: landmarkFrom("windmill-3aad49", { x: 11.5, z: -13, ry: 180, params: { colorway: "cream-stone", sails: "4" }, colour: MINT }),

  buildings: [
    windmill("windmill-west", -14, -8, 160, "red-cap", "5"),
    windmill("windmill-east", 18, 11, -100, "sage-frame", "4"),
    {
      id: "stall",
      asset: "coffee-kiosk-406d3e",
      x: -3,
      z: -5.5,
      ry: 180,
      label: "cantonStall",
      keeper: "stallholder",
      params: { colorway: "oak", hatch: "open" },
      standIn: { w: 4, h: 3.2, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    cottage("home-1", -16, 11, 0, "red-brick", POP, "#5B8DEF"),
    cottage("home-2", -3, 11.5, 0, "green-cream", "#12B886", POP),
    cottage("home-3", 8, 13, 0, "chocolate-cream", SKY, "#FFC533"),
    // The clock tower over the stall: the Canton keeps time for the windmills.
    { id: "clock-tower", asset: "clock-tower-752081", x: -6, z: -16, ry: 180, params: { colorway: "as-founded", founded: "1890", banner: POP, dial: PAPER }, standIn: { w: 3, h: 12.8, d: 3, wall: PAPER, roof: POP, shape: "tower" } },
    // The signal box over the east lawn, and the pump house at the spring.
    { id: "signal-box", asset: "signal-box-f57a2d", x: 9, z: 21, ry: 0, params: { colorway: "green-cream" }, standIn: { w: 7.96, h: 8.18, d: 3.97, wall: PAPER, roof: MINT, shape: "shop" } },
    { id: "pump-house", asset: "water-pump-house-121270", x: -16, z: -16, ry: 150, params: { colorway: "royal-blue", door: "open" }, standIn: { w: 4, h: 6.2, d: 4, wall: SKY, roof: PAPER, shape: "shop" } },
  ],

  features: [
    // The millstream, spring to mill pond: the Canton's water.
    { id: "millstream", x: -5, z: CANAL_Z, r: 13 },
    // The mill green, east of the pond, under the giant clock: where the Canton gathers.
    { id: "mill-green", x: 18, z: -3, r: 4.5, colour: "#BCD98E" },
  ],

  // `height` is the size a model is drawn at: the clock, the weathervane and the pinwheels are blown up on purpose.
  props: [
    // The footbridges over the canal, walked across.
    ...BRIDGES.map((x) => ({ kind: "decor", asset: "creek-footbridge-d35cf7", x, z: CANAL_Z, ry: 90, width: 4.4, params: { colorway: "honey-pine", season: "summer", posts: 4 } })),
    // The water wheel the pond turns.
    { kind: "decor", asset: "stream-water-wheel-ea2d68", x: 13.2, z: CANAL_Z, ry: 90, height: 3.2, params: { colorway: "river-cedar", season: "summer" } },
    // Reeds at the canal's wet edges, where nobody walks.
    ...[
      [-19.5, CANAL_Z + 1],
      [-12, CANAL_Z - 1.4],
      [5, CANAL_Z + 1.4],
      [8.5, CANAL_Z - 2.2],
    ].map(([x, z]) => ({ kind: "decor", asset: "river-reed-cluster-cba87e", x, z, height: 1.4, params: { colorway: "river-green", climate: "lush" } })),
    // The giants: a station clock the size of a house on the mill green, keeping the Canton's time, and a
    // weathervane taller than the stall on the north bank.
    { kind: "post", asset: "station-clock-post-eaaf63", x: 20, z: -6.5, ry: 200, height: 9, solid: 0.9, params: { colorway: "royal-blue", faces: "double", dial: PAPER, hands: "#1E1B4B" } },
    { kind: "post", asset: "weathervane-4b2013", x: -10, z: -11, ry: 30, height: 6, solid: 0.6, params: { colorway: "mint-enamel", wear: "kept", vaneShape: "bird" } },
    ...[
      [14.5, -6, 135],
      [21.5, -0.5, 270],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "alpine-bench-32fa62", x, z, ry, width: 2, solid: 1, params: { colorway: "weathered-larch" } })),
    // Garden beds by the cottages' doors, in the railway's colours.
    ...[
      [-16, 8.2, 0],
      [-3, 8.7, 0],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "station-garden-bed-d369e3", x, z, ry, width: 3, detail: true, params: { colorway: "red-white-gold" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "larch-and-lime" } };
    }),
  ],

  look: { surround: "#B4C768", path: "#E9DDB8", wet: "#A9BC78", shallows: "#A9DDF0" },
  // On the map the Canton is drawn as itself (owner, 2026-11-10), from these same models
  // (src/game/overworld/district-place.js), in place of Polyfork's countryside railway kit.
  onMap: true,
  // The founding cast (docs/founding-casts.md): where each stands and what they wear; words in src/people/cast.js.
  residents: [
    // Bodies are pool bodies; each is built adult.
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "stallholder", role: "keeper", building: "stall", asset: "street-vendor-139de3", x: -1.5, z: -2, ry: 180, params: { age: "adult", apron: "#BDF0DC", build: 0.96, skin: "#7A4E34", hair: "#2B2B2B", expression: "warm" } },
    { id: "lock-keeper", role: "greeter", asset: "fisherman-in-waders-6dc25e", x: 4, z: 7.5, ry: 200, params: { age: "adult", coat: "#12B886" } },
    { id: "turn-counter", role: "custodian", asset: "professor-14dc4d", x: 7.5, z: -9, ry: 160, params: { age: "adult", coat: "#087A56" } },
    { id: "west-miller", role: "local", asset: "barista-505240", x: -10, z: -4.5, ry: 160, params: { age: "adult", apron: POP } },
    { id: "east-miller", role: "local", asset: "waiter-73dab1", x: 14.5, z: 8.5, ry: -120, params: { age: "adult", shirt: "#CFE6FF" } },
  ],
  creatures: [],
};

// --- Generated from the layout above, the same on every device ----------------------------------------------

// The mill green is left open for the gathering, under the clock.
const GREEN_OPEN = [{ x: 18, z: -3, r: 4 }];
// The bridges' ends are kept clear.
const BRIDGE_ENDS = BRIDGES.flatMap((x) => [CANAL_Z - 3.2, CANAL_Z + 3.2].map((z) => ({ x, z, r: 1.6 })));
// Mill Lane: the railway's station lamps, and rainbow pinwheels between them.
const LANE = streetFurniture(PLACE, MILL_LANE, {
  lamp: { asset: "campus-lamp-post-579291", height: 4.5, params: { colorway: "heritage-green" } },
  keep: [...GREEN_OPEN, ...BRIDGE_ENDS],
  treeSpacing: 3.5,
  tree: (spot, i) => ({ kind: "parasol", asset: "remolino-pinwheel-1ca67e", ry: (i * 53) % 360, height: 2.6 + (i % 3) * 0.3, solid: 0.25, params: { colorway: i % 2 ? "rainbow" : "tricolour" } }),
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE] };

// Shade trees over the lawns; sunflowers, bushes and garden beds between them.
const GREENS = greenery(FIXED, {
  seed: "windmill-canton",
  keep: GREEN_OPEN,
  trees: {
    count: 12,
    make: (spot, rng, i) =>
      i % 2
        ? { kind: "bush", asset: "ornamental-front-yard-tree-c6781a", height: round(4 + rng() * 1.2), solid: 0.45, params: { colorway: "garden-green", season: "summer" } }
        : { kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(5.5 + rng() * 2), solid: 0.6, params: { colorway: "spring-lime", season: "summer" } },
  },
  low: {
    count: 30,
    make: (spot, rng, i) => {
      if (i % 3 !== 2) return { kind: "decor", asset: "sunflower-80ce15", height: round(1.8 + rng() * 0.6), r: 0.4, params: { colorway: i % 2 ? "golden" : "autumn-beauty", season: "summer" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.9 + rng() * 0.5), solid: 0.6, params: { colorway: "summer-bush" } };
    },
  },
});

export const CANTON = { ...FIXED, props: [...FIXED.props, ...GREENS] };
