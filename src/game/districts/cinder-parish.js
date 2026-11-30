// The Cinder Parish on foot: a hot-spring village on a cooled lava field. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// The first frontier province to get a district of its own (owner, 2026-11-10), in place of the generated plan:
// Polyfork's Dragons Lair kit builds no place yet, so on the map the Parish was a stand-in. Its words are the
// province's own (src/lib/province-kit.js, the volcano theme): Hot Coals, Ember, Hot Spring, Toasty, Kettle,
// Simmer. The steaming pools are the village's middle, the bathhouse looks over them, the cocoa stand keeps
// everyone warm, the Ember Green has its fire pit, and the giants are the kitchen's: a toaster the size of a
// shed, a marshmallow on a stick taller than the cottages, a grill you could park in.
//
//                         north gate
//        twisted oak    cottage  |  cottage      bathhouse
//        grill            geyser | terrace           geyser
//   west gate ====== ( ring of warm stones round the springs ) ====== east gate
//      lava rock   ( Ember Green )  |  cocoa stand       cottage
//            marshmallow  cottage   |  cottage    toaster
//                         south gate
//
// The plaza ring layout (owner, 2026-11-10: each province's layout its own): the springs in the middle, the
// ring round them, and an Ember Lane straight out to each gate; the quarters between are the village.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the cocoa stand) and the gathering place ("green", now the Ember Green). Everything else
// is appended after them; never rename one. The people are the Parish's own, dealt as they always were
// (src/game/district-cast.js: each from their own seed, so a new stand changes where they stand, never who they
// are); tests/district-cinder.test.js holds them to the pinned cast.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const EMBER = "#F97316";
const ASH = "#E3D2BF";
const SPRING = "#7FD8CF";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 50 },
    { at: 180, amp: 4, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 250, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// The hot springs in the middle, walked round on the warm stones: the ring every spoke comes in to (`shorePath`).
const SPRINGS = { x: 0, z: -1 };
const RING = 8;
const springPath = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(SPRINGS.x + Math.cos(a) * RING), round(SPRINGS.z + Math.sin(a) * RING)];
});

// Four Ember Lanes, one to each gate, straight out from the ring.
const SPOKES = [
  { id: "ember-lane-north", width: 3, points: [[0, -1 - RING], [0, -24]] },
  { id: "ember-lane-east", width: 3, points: [[RING, -1], [23, -1]] },
  { id: "ember-lane-south", width: 3, points: [[0, -1 + RING], [0, 24]] },
  { id: "ember-lane-west", width: 3, points: [[-RING, -1], [-23, -1]] },
];
const GREEN = { x: -12, z: 11, r: 5 };

// The cottages, each in its own bright colour, looking in at the springs.
const cottage = (id, x, z, ry, colorway, roofA, dormer) => ({
  id,
  asset: "plate-cottage-9b52be",
  x,
  z,
  ry,
  params: { colorway, wear: "kept", dormer, roofA },
  standIn: { w: 4, h: 4.93, d: 4, wall: PAPER, roof: roofA, shape: "shop" },
});

const PLACE = {
  id: "cinder-parish",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: ASH,
  coast: COAST,
  lagoon: {
    colour: SPRING,
    lobes: [
      { x: -1.8, z: 0, r: 3.2 },
      { x: 2.4, z: -2.2, r: 2.8 },
      { x: -0.5, z: -4.4, r: 2 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: springPath,
  gates: GATES,
  spawnInset: 23.5,
  // On a coastline the fence follows `coast`; `inset` is kept as the furthest it reaches in x or z.
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "flat" } },
  streets: SPOKES,

  // The landmark: the map's twisted oak, the one tree the old lava left standing, in the north-west quarter.
  landmark: landmarkFrom("twisted-dead-oak-49457b", { x: -14, z: -13, ry: 150, params: { colorway: "storm-brown" }, colour: EMBER }),

  buildings: [
    // The generated plan's business, kept by id: the Parish's is the cocoa stand, in the south-east quarter.
    {
      id: "kiosk",
      asset: "hot-cocoa-stand-884f36",
      x: 11,
      z: 9,
      ry: 315,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "christmas-red", snow: 0, lit: true, mugs: 6 },
      standIn: { w: 4, h: 5.98, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The bathhouse, in the north-east quarter, looking in at the springs.
    { id: "bathhouse", asset: "bathhouse-4ac41a", x: 13, z: -13, ry: 225, params: { colorway: "cedar-and-clay", gablet: "karahafu", chimney: 1 }, standIn: { w: 8, h: 11, d: 8, wall: PAPER, roof: POP, shape: "shop" } },
    cottage("home-1", -6.5, -19, 0, "oxide-orange", SKY, true),
    cottage("home-2", 6.5, -21, 0, "mint-plate", POP, false),
    cottage("home-3", -6.5, 18, 180, "barn-red", GOLD, true),
    cottage("home-4", 6.5, 18.5, 180, "cream-verdigris", EMBER, false),
    cottage("home-5", 19, 8, 270, "oxide-orange", POP, true),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Ember Green, round its fire pit, in the south-west quarter.
    { id: "green", ...GREEN, colour: "#EBC9A2" },
  ],
  // Drawn only: the old lava's darker patches.
  patches: [
    { x: -18, z: -6, r: 2.4, colour: "#B9A48F" },
    { x: 17, z: -6, r: 2, colour: "#B9A48F" },
    { x: -9, z: -23, r: 1.8, colour: "#B9A48F" },
  ],

  // `height` and `width` are the size a model is drawn at: the giants are blown up on purpose.
  props: [
    // The Ember Green's fire pit, and log benches round it.
    { kind: "tub", asset: "stone-fire-pit-4136b0", x: GREEN.x - 3.5, z: GREEN.z + 1.5, width: 1.8, solid: 0.9, params: { colorway: "granite-hearth", flameHeight: 1 } },
    ...[
      [GREEN.x - 6, GREEN.z + 1.5, 90],
      [GREEN.x - 3.5, GREEN.z + 4, 0],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "hearth-log-bench-c3c5ec", x, z, ry, width: 2, solid: 0.9, params: { colorway: "campfire-oak", era: "timber", condition: "intact" } })),
    // The giants: the Parish's kitchen, blown up.
    { kind: "crate", giant: true, asset: "toaster-0d6c5c", x: 14, z: 16, ry: 200, height: 2.4, solid: 1.7, params: { colorway: "diner-red", pop: 1, toast: "#E9A94B" } },
    { kind: "post", giant: true, asset: "marshmallow-stick-e955c7", x: -5, z: 9.5, ry: 30, height: 9, solid: 0.45, params: { colorway: "red-dogwood", season: "autumn", toast: 0.7, marshmallows: 3 } },
    { kind: "crate", giant: true, asset: "backyard-barbecue-grill-84d4ef", x: -17, z: -7, ry: 80, height: 3.4, solid: 2.2, params: { colorway: "brick-red", type: "kettle", lidOpen: true } },
    // The springs' terrace and the geysers, steaming.
    { kind: "tub", asset: "hot-spring-pool-26312c", x: 5.5, z: -13, ry: 60, width: 3, solid: 1.4, params: { colorway: "blue-pool", climate: "lush", shape: "round", tiers: 2 } },
    ...[
      [15, -5, 0.8],
      [-5.5, -12, 0],
    ].map(([x, z, erupting]) => ({ kind: "tub", asset: "geyser-cone-2b5033", x, z, ry: (x * 31) % 360, width: 3.2, solid: 1.5, params: { colorway: "sulphur", climate: "lush", erupting } })),
    // Basalt and lava rock, still warm.
    ...[
      [-20, -13, 3.6, "charcoal"],
      [20, -14, 3.2, "blue-basalt"],
      [-14, 21, 3, "weathered-grey"],
    ].map(([x, z, height, colorway]) => ({ kind: "crate", asset: "basalt-column-outcrop-f1339d", x, z, ry: (x * 17) % 360, height, solid: 1.1, params: { colorway, climate: "lush" } })),
    ...[
      [-15, 3],
      [12, 3],
    ].map(([x, z]) => ({ kind: "crate", asset: "lava-rock-pile-d56d19", x, z, ry: (z * 29) % 360, width: 2, solid: 0.9, params: { colorway: "red-scoria", climate: "lush", lava: true } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#B7A08C", path: "#EEDCC4", wet: "#A38D78" },
  // On the map the Parish is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Parish's people, dealt as they always were, standing in the village (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 7.5, z: 6.5, ry: 315 },
  { id: "greeter", role: "greeter", x: -7.5, z: 7, ry: 135 },
  { id: "custodian", role: "custodian", x: -9, z: -11, ry: 315 },
  { id: "local-1", role: "local", x: 4, z: 10, ry: 0 },
  { id: "local-2", role: "local", x: 11, z: -4.5, ry: 270 },
  { id: "local-3", role: "local", x: -9, z: 4.5, ry: 45 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

// The Ember Green is left open for the gathering.
const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// The Ember Lanes: garland lamps, lit, with bunting strung across.
const LANES = SPOKES.flatMap((street) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "garland-lamp-post-af02f0", height: 4, params: { colorway: "bronze-gold", lit: true, ribbon: EMBER } },
    bunting: { asset: "bunting-run-2ac207", at: 3.4, sag: 0.7, params: { colorway: "fete-warm", piece: "straight" } },
    spacing: 6,
    keep: GREEN_OPEN,
  })
);
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANES], residents: RESIDENTS };

// Scorched trees that came back green, and ferny boulders and scoria between them.
const GREENS = greenery(FIXED, {
  seed: "cinder-parish",
  keep: GREEN_OPEN,
  trees: {
    count: 13,
    make: (spot, rng, i) => ({ kind: "bush", asset: "scorched-tree-e927a3", height: round(4.5 + rng() * 1.8), solid: 0.5, params: { colorway: i % 3 === 2 ? "old-burn" : "sunlit-bank", climate: "lush", scorch: round(0.2 + rng() * 0.3) } }),
  },
  low: {
    count: 36,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "fern-covered-boulder-2e0375", width: round(1.6 + rng() * 0.6), r: 0.7, params: { colorway: "red-scoria", climate: "lush" } };
      if (i % 3 === 1) return { kind: "decor", asset: "volcanic-boulder-cluster-7e29ea", width: round(1.3 + rng() * 0.5), r: 0.6, params: { colorway: "red-scoria", climate: "lush", size: "small" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: "autumn-turn" } };
    },
  },
});

export const CINDER = { ...FIXED, props: [...FIXED.props, ...GREENS] };
