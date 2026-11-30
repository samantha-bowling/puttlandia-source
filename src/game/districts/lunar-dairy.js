// Lunar Dairy on foot: a moon-dust farm, its herd in the pasture and its rocket on the plinth. PURE DATA, read
// as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js
// does the arithmetic).
//
// Condensed (owner, 2026-11-10), as the Atoll was: a 26 m farm with a natural edge (`coast`) that blends into its
// country, all Polyfork models. The audit's finding was that "dairy" appeared nowhere; now the farm is the
// province: a red barn and its silos, a farmhouse and a greenhouse on Moon Lane, milk churns blown up taller than
// the barn door, landing beacons for lamps, a crawler parked as the farm's tractor, and craters in the moon dust.
//
//         north gate      silo   red barn   silo
//        (the rocket)       . . . rim walk . . .                crawler
//   west gate   Milk Bar  .    ( the crater )    .     ( pasture, with cows )   east gate
//     churn               .     asteroid         .
//      ( milking green )    . . . . . . . . . .
//            farmhouse          || Moon Lane ||       greenhouse
//                                  south gate
//
// The crater layout (owner, 2026-11-11: "show a crater with maybe a little asteroid in the middle"): the farm sits
// round a crater, the asteroid that made it still in the middle; the Rim Walk goes round the edge, landing beacons
// on it, and Moon Lane runs straight off it to the south gate between the farmhouse and the greenhouse.
//
// The rocket is the map's landmark, on foot. The pasture is fenced and walked round, never through; the cows in it
// are creatures (`creatures`): scenery, not people. They are not in the people registry, have no words, never
// follow anyone and are never companions (docs/province-continuity.md, decision 3). The milking green is open
// ground by the Milk Bar, lit for milking by moonlight.
//
// Stable ids: the buildings (milkbar, then the rest), the landmark ("landmark"), the places in `features`
// (pasture, milking-green) and each cow's id; never rename one.
import { TOWN_TINTS, bearingPoint } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const LAVENDER = "#C9B8E8";
const MOON = "#F2E7D6";

const PASTURE = { x: 14.5, z: 9, r: 5.8 };
// The crater in the middle, and the Rim Walk round its edge (a closed street).
const CRATER = { x: 0, z: -1, r: 7.5 };
const RIM = 10;
const RIM_WALK = { id: "rim-walk", width: 3, points: Array.from({ length: 21 }, (_, i) => {
  const a = (i * Math.PI * 2) / 20;
  return [Math.round((CRATER.x + Math.cos(a) * RIM) * 100) / 100, Math.round((CRATER.z + Math.sin(a) * RIM) * 100) / 100];
}) };
// The pasture's picket fence: runs round it, each facing out.
const pastureFence = Array.from({ length: 10 }, (_, i) => {
  const bearing = (i * 360) / 10;
  const at = bearingPoint(bearing, PASTURE.r - 0.3);
  return { kind: "rail", asset: "picket-fence-run-9310c1", x: round(PASTURE.x + at.x), z: round(PASTURE.z + at.z), ry: bearing, width: 3.7, params: { colorway: "classic-white", piece: "straight", tip: "point" } };
});

const COAST = {
  radius: 26,
  bumps: [
    { at: 180, amp: 4, width: 40 },
    { at: 70, amp: 2, width: 35 },
    { at: 300, amp: 1.5, width: 30 },
    { at: 230, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: -4, at: 330, spawnInset: 6 },
  { side: "east", offset: 6, at: 95 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 268 },
];

// Moon Lane: straight off the Rim Walk to the south gate.
const MOON_LANE = { id: "moon-lane", width: 3, points: [[0, CRATER.z + RIM + 1], [0, 24]] };
const MILKING = { x: -13, z: 11, r: 4.5 };

// The way in from the west gate to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const WEST_GATE_LANE = { id: "west-gate-lane", width: 2.4, points: [[-20.9, 0.7], [-16.5, -2], [-16, -4.5], [-14, -4.5], [-10, -1]] };

const PLACE = {
  id: "lunar-dairy",
  setting: "inland",
  half: 31,
  walkHalf: 28,
  ground: "#E0CDBA",
  coast: COAST,
  lagoon: { colour: "#9FB8D8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  // On a coastline the fence follows `coast`; `inset` is kept as the furthest it reaches in x or z.
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "flat" } },
  streets: [RIM_WALK, MOON_LANE, WEST_GATE_LANE],

  // The landmark: the map's toy rocket, red and white, four fins, on its plinth.
  landmark: landmarkFrom("toy-rocket-e51241", { x: -13, z: -12, ry: 180, params: { colorway: "red-white", fins: "4" }, colour: POP }),

  buildings: [
    {
      id: "milkbar",
      asset: "ice-cream-kiosk-on-40a568",
      x: -16,
      z: 2,
      ry: 90,
      label: "dairyMilkBar",
      keeper: "milkbar-keeper",
      params: { colorway: "mint" },
      standIn: { w: 1.99, h: 2.84, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The farmyard: the barn and its silos over the pasture, in moon colours.
    { id: "barn", asset: "red-barn-d41683", x: 1, z: -19, ry: 180, params: { colorway: "classic-red", season: "summer", roof: LAVENDER, trim: PAPER }, standIn: { w: 6, h: 7.26, d: 7, wall: POP, roof: LAVENDER, shape: "shop" } },
    { id: "silo-west", asset: "grain-silo-58ca67", x: -6, z: -21, ry: 180, params: { colorway: "cream-slate", season: "summer", roof: LAVENDER }, standIn: { w: 3, h: 7.31, d: 3, wall: MOON, roof: LAVENDER, shape: "tower" } },
    { id: "silo-east", asset: "grain-silo-58ca67", x: 8.5, z: -21.5, ry: 180, params: { colorway: "galvanised-sage", season: "summer", shell: LAVENDER, roof: PAPER }, standIn: { w: 3, h: 7.31, d: 3, wall: LAVENDER, roof: PAPER, shape: "tower" } },
    // The homes on Moon Lane: the farmhouse, and the greenhouse where the moon grass is brought on.
    { id: "farmhouse", asset: "gabled-farmhouse-c7534f", x: -8, z: 21, ry: 0, params: { colorway: "cream-plaster", season: "summer", plaster: MOON, roof: SKY, door: POP, shutter: GOLD }, standIn: { w: 6, h: 6.23, d: 5, wall: MOON, roof: SKY, shape: "shop" } },
    { id: "greenhouse", asset: "greenhouse-53ab6d", x: 7, z: 21, ry: 0, params: { colorway: "sage-frame", season: "summer", frame: PAPER, door: POP }, standIn: { w: 4, h: 4.45, d: 6, wall: PAPER, roof: SKY, shape: "shop" } },
  ],

  features: [
    // The pasture: fenced, walked round, the herd inside.
    { id: "pasture", ...PASTURE, colour: "#BFD38E", solid: true },
    // The milking green: open ground by the Milk Bar, where the Dairy gathers to milk by moonlight.
    { id: "milking-green", ...MILKING, colour: "#EDE3D2" },
  ],
  // Drawn only: the moon dust's darker patches, under the craters.
  patches: [
    { x: CRATER.x, z: CRATER.z, r: CRATER.r, colour: "#C9B39B" },
    { x: 17, z: 18, r: 2.2, colour: "#CDB79F" },
    { x: -21, z: -4, r: 1.6, colour: "#CDB79F" },
  ],

  // `height` is the size a model is drawn at: the milk churns are blown up taller than the barn door on purpose.
  props: [
    ...pastureFence,
    ...[
      [MILKING.x - 4, MILKING.z + 1.5, 90],
      [MILKING.x, MILKING.z + 4, 0],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "campus-bench-0d6036", x, z, ry, width: 2, solid: 1, params: { colorway: "weathered-grey" } })),
    // The giants: milk churns taller than a person, by the Milk Bar and the lane.
    ...[
      [-19.5, -4, 3, "dairy-blue"],
      [-8, 16, 2.6, "brushed-steel"],
      [14.5, 17.5, 3.3, "creamery-copper"],
    ].map(([x, z, height, colorway]) => ({ kind: "tub", asset: "milk-churn-895735", x, z, ry: (x * 41) % 360, height, solid: height * 0.3, params: { colorway, season: "summer", fill: "full" } })),
    // The farm's tractor: a moon crawler, parked on the north-east lawn.
    { kind: "boat", asset: "tracked-crawler-a7c5ff", x: 20, z: -12, ry: 200, solid: 2.6, params: { colorway: "hazard-amber", deckKit: "railed", accent: POP } },
    // Craters in the moon dust, walked straight over.
    ...[
      [17, 18, 4.5],
      [-21, -4, 3.6],
    ].map(([x, z, width]) => ({ kind: "decor", asset: "crater-terrain-blob-bd6af6", x, z, ry: (x * 23) % 360, width, params: { colorway: "weathered-ochre" } })),
    // The crater itself, walked down into, and the little asteroid that made it, still in the middle.
    { kind: "decor", giant: true, asset: "crater-terrain-blob-bd6af6", x: CRATER.x, z: CRATER.z, ry: 20, width: CRATER.r * 2, params: { colorway: "weathered-ochre" } },
    { kind: "crate", giant: true, asset: "medium-asteroid-ba674f", x: CRATER.x, z: CRATER.z, ry: 40, height: 3.4, solid: 1.7, params: { colorway: "iron-rust" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "larch-and-lime" } };
    }),
  ],
  // The herd: creatures, not citizens (see the top of this file).
  creatures: [
    { id: "cow-buttercup", kind: "cow", asset: "cow-base", x: 13, z: 7.5, ry: 60, height: 1.46 },
    { id: "cow-clover", kind: "cow", asset: "cow-base", x: 17, z: 9, ry: 200, height: 1.46 },
    { id: "cow-primrose", kind: "cow", asset: "cow-base", x: 14, z: 11.5, ry: 300, height: 1.46 },
  ],
  look: { surround: "#C9A58A", path: "#F2E7D6", sky: LAVENDER, wet: "#BFA88F" },
  // On the map the Dairy is drawn as itself (owner, 2026-11-10), from these same models
  // (src/game/overworld/district-place.js), in place of Polyfork's space base kit.
  onMap: true,
  // The founding cast (docs/founding-casts.md): where each stands and what they wear; words in src/people/cast.js.
  // The Herd Singer and the Moon Farmer stand outside the pasture's fence: it is walked round, never through.
  residents: [
    // Bodies are pool bodies; each is built adult.
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "milkbar-keeper", role: "keeper", building: "milkbar", asset: "diner-waitress-60f6a1", x: -12.8, z: 3.5, ry: 90, params: { age: "adult", colorway: "turquoise", build: 1.04, skin: "#C68A64", hair: "#3B2A20" } },
    { id: "moonwalk-guide", role: "greeter", asset: "tour-guide-1b0428", x: -1, z: 13, ry: 180, params: { age: "adult", coat: "#E5DCFF" } },
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "herd-singer", role: "custodian", asset: "cafe-customer-ca7e8e", x: 12.5, z: -4, ry: 70, params: { age: "old", coat: "#FFE9A8", build: 1.06, skin: "#9C6A48", expression: "warm" } },
    { id: "moon-farmer", role: "local", asset: "groundskeeper-3e5578", x: 19.5, z: -3, ry: -100, params: { age: "adult", suit: "#9FB8D8" } },
    { id: "stargazer", role: "local", asset: "student-in-a-hoodie-7c8223", x: -7, z: 10, ry: 30, params: { age: "adult", coat: "#5B8DEF" } },
  ],
};

// --- Generated from the layout above, the same on every device ----------------------------------------------

// The milking green is left open for the gathering.
const GREEN_OPEN = [{ x: MILKING.x, z: MILKING.z, r: 4 }];
const CRATER_OPEN = [{ x: CRATER.x, z: CRATER.z, r: RIM + 1.6 }];
// The Rim Walk and Moon Lane: landing beacons for lamps, a little taller than the kit makes them.
const LANE = [RIM_WALK, MOON_LANE].flatMap((street) =>
  streetFurniture(PLACE, street, {
    lamp: { asset: "landing-beacon-389372", height: 1.8, params: { colorway: "astro-orange", lampState: "on" } },
    // Round the rim, fewer: a ring of them on both sides reads as a fence.
    spacing: street === RIM_WALK ? 15 : 9,
    keep: street === MOON_LANE ? [...GREEN_OPEN, { x: CRATER.x, z: CRATER.z + RIM, r: 2.5 }] : GREEN_OPEN,
  })
);
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE] };

// A few copper-leaf trees on the moon dust, and bushes between them: a sparse farm, not a garden.
const GREENS = greenery(FIXED, {
  seed: "lunar-dairy",
  keep: [...GREEN_OPEN, ...CRATER_OPEN, { x: PASTURE.x, z: PASTURE.z, r: PASTURE.r + 1 }],
  trees: {
    count: 7,
    make: (spot, rng) => ({ kind: "bush", asset: "ornamental-front-yard-tree-c6781a", height: round(3.8 + rng() * 1.4), solid: 0.45, params: { colorway: "copper-leaf", season: "autumn" } }),
  },
  low: {
    count: 16,
    make: (spot, rng, i) => ({ kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: i % 2 ? "deep-shade" : "autumn-turn" } }),
  },
});

export const DAIRY = { ...FIXED, props: [...FIXED.props, ...GREENS] };
