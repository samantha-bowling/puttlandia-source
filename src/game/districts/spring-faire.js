// The Spring Faire on foot: the blossom fair, every spring. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// The season's fair (owner, 2026-11-10), in place of the generated plan and of the cozy farm kit on the map. One
// layout for every year's fair (`blossom-fair-<year>`), with that year's people. The season's words: Cherry Petal,
// Daffodil, Lamb, Raincoat, Puddle, Spring Clean, Picnic, Bunny Hop, Fresh Mown, Birdsong, Tadpole, Kite Day. The
// sunflower is the landmark, as on the map, in the middle of everything on its flower bed; six paths run out from it
// like the ribbons of a maypole (the fair's signature on the course is the maypole); the flower stall is the
// business; the Maypole Lawn is the gathering place, for the dancing. The giants are the gardener's spring: a kite
// for Kite Day, a sunflower seed, a seedling just up, and a watering can.
//
//                    north gate
//     potting shed     \  |  /      bandstand
//     beehives          \ | /              ( Maypole Lawn )
//     watering can ------( sunflower )------  flower stall
//     kite                / | \
//   west gate            /  |  \          picnic tables, sunflower seed
//          tadpole pond     |      east gate
//                      south gate
//
// A cherry blossom festival in cartoon colours (owner, 2026-11-11: "cherry blossom festival... a vibrant cartoon
// version"): every path lined with cherry trees in flower and lit paper lanterns, food stalls open under the blossom,
// fallen petals pink on the grass.
//
// The star layout (owner, 2026-11-10: each province's layout its own): six paths out from the middle, four of them
// to the gates and two to the Maypole Lawn and the watering can; the fair stands in the wedges between.
//
// Stable ids: the plan's (`landmark`, building `kiosk`, feature `green`) first, then the fair's own appended; never
// rename one. The places a story can name are the district's own `spots` (src/lib/story-places.js `spotsFor`).
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const MEADOW = "#6FA84F";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 90, amp: 1.5, width: 35 },
    { at: 270, amp: 1.5, width: 35 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

// A point `r` out from the middle at bearing `at` (degrees, 0 north, 90 east), as the gates are given.
const out = (at, r) => {
  const a = (at * Math.PI) / 180;
  return [round(Math.sin(a) * r), round(-Math.cos(a) * r)];
};
const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 120 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 240 },
];
// The six paths: four to the gates, two to what stands at their ends.
const HUB = 3.5;
const SPOKES = [
  { at: 0, to: 23 },
  { at: 60, to: 13 },
  { at: 120, to: 23 },
  { at: 180, to: 24 },
  { at: 240, to: 23 },
  { at: 300, to: 13 },
].map(({ at, to }) => ({ id: `ribbon-${at}`, width: 3, points: [out(at, HUB), out(at, to)] }));
const [lawnX, lawnZ] = out(60, 17.5);
const GREEN = { x: lawnX, z: lawnZ, r: 4.5 };
const [canX, canZ] = out(300, 16);
const POND = { x: -7, z: 12.5 };
const pondPath = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POND.x + Math.cos(a) * 5), round(POND.z + Math.sin(a) * 5)];
});

const PLACE = {
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#CFEBA9",
  coast: COAST,
  lagoon: {
    colour: "#7CC4D9",
    lobes: [
      { x: POND.x - 0.6, z: POND.z, r: 2.2 },
      { x: POND.x + 1.2, z: POND.z - 0.8, r: 1.6 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: pondPath,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "cottage-cream", piece: "straight", tip: "point" } },
  streets: SPOKES,

  // The landmark: the map's sunflower, in the middle of everything.
  landmark: landmarkFrom("sunflower-80ce15", { x: 0, z: 0, ry: 160, params: {}, colour: GOLD }),

  buildings: [
    // The plan's business, kept by id: the fair's is the flower stall, between the lawn's path and the east gate's.
    {
      id: "kiosk",
      asset: "market-stall-94937d",
      x: 13.5,
      z: 1,
      ry: 270,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "greengrocer" },
      standIn: { w: 2, h: 2, d: 1.1, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "bandstand", asset: "promenade-bandstand-1a71b5", x: 8.3, z: -14.4, ry: 210, params: { colorway: "sea-green", tide: 0, entrance: "four" }, standIn: { w: 8, h: 6.5, d: 8, wall: PAPER, roof: MEADOW, shape: "shop" } },
    { id: "potting-shed", asset: "tool-shed-f61f49", x: -8, z: -13, ry: 150, params: { colorway: "sun-bleached", season: "spring" }, standIn: { w: 2, h: 2.6, d: 2, wall: PAPER, roof: MEADOW, shape: "shop" } },
  ],

  features: [
    // The plan's gathering place, kept by id: the Maypole Lawn, at the end of its own path.
    { id: "green", ...GREEN, colour: "#B8DD8E" },
  ],
  // Drawn only: the flower bed round the sunflower, and the puddles.
  patches: [
    { x: 0, z: 0, r: 2.6, colour: "#C99A6B" },
    { x: 14, z: 13, r: 1.4, colour: "#B9D9E6" },
    { x: -15, z: 6, r: 1.1, colour: "#B9D9E6" },
    // Fallen cherry petals, pink on the grass.
    ...[
      [9, -4, 2.2],
      [-9, -4, 1.8],
      [4, 9, 2],
      [-12, -18, 2],
      [17, -2, 1.6],
      [-3, -9, 1.5],
    ].map(([x, z, r]) => ({ x, z, r, colour: "#F6C6D6" })),
  ],

  props: [
    // The festival's food stalls, open, their lanterns lit: noodles, sweets and tea under the blossom.
    ...[
      [16, 6.5, 250, "sakura"],
      [-4.5, 19, 160, "matcha-cream"],
      [-17, 6.5, 100, "shoyu-red"],
    ].map(([x, z, ry, colorway]) => ({ kind: "crate", asset: "ramen-yatai-stall-53974b", x, z, ry, width: 1.9, solid: 1, params: { colorway, state: "open", screen: true } })),
    // The picnic.
    ...[
      [9, 10.5, 30],
      [12.5, 14.5, 80],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "heavy-timber-picnic-table-1ac060", x, z, ry, width: 1.9, solid: 1, params: { colorway: "honey-pine", season: "spring" } })),
    // The potting shed's: beehives and flower beds.
    ...[
      [-12.5, -11, "orchard-pastel"],
      [-13.5, -14, "barn-red"],
    ].map(([x, z, colorway]) => ({ kind: "crate", asset: "beehive-2e70bf", x, z, ry: 70, height: 1, solid: 0.5, params: { colorway, season: "spring", landingBoard: true } })),
    // Reeds at the tadpole pond.
    ...[
      [POND.x - 3.4, POND.z - 1.5],
      [POND.x + 2.8, POND.z + 1.8],
    ].map(([x, z]) => ({ kind: "decor", asset: "cattail-reed-6abbb3", x, z, ry: (x * 37) % 360, height: 1.2, r: 0.3, params: { colorway: "spring-shoot", stage: "young" } })),
    // The giants: the gardener's spring, blown up.
    { kind: "post", giant: true, asset: "volantin-398e88", x: -15, z: 0, ry: 75, height: 7, solid: 0.4, params: { colorway: "estrella", line: "flying" } },
    { kind: "crate", giant: true, asset: "watering-can-b22758", x: canX, z: canZ, ry: 120, height: 3.2, solid: 1.6, params: { colorway: "barn-red", season: "spring" } },
    { kind: "post", giant: true, asset: "sprouting-seedling-e0b9f1", x: -17.5, z: -5, ry: 30, height: 3.5, solid: 0.6, params: { colorway: "garden", growth: "seed-leaves" } },
    { kind: "crate", giant: true, asset: "sunflower-seed-b4fbbd", x: 6, z: 17, ry: 40, width: 3, solid: 1.1, params: { colorway: "striped", husk: "whole" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "larch-and-lime" } };
    }),
  ],
  creatures: [],
  look: { surround: "#A8D48A", path: "#F2EAD3", wet: "#8FBF73" },
  // On the map the fair is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
  // Its room on the map is the farm's, as it always was: the fair's holes and their greens stay where they stood.
  map: { reach: 33 },
  // The places a story can name.
  spots: [
    { id: "landmark", kind: "landmark", tags: ["sunflower"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["flower-stall"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["maypole-lawn"], feature: "green" },
    { id: "bandstand", kind: "hall", tags: ["bandstand"], building: "bandstand" },
  ],
};

// The fair's people, dealt for that year's fair, standing about the faire (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 10.8, z: 1, ry: 270 },
  { id: "greeter", role: "greeter", x: 2.5, z: 6, ry: 180 },
  { id: "custodian", role: "custodian", x: -4, z: -2.5, ry: 90 },
  { id: "local-1", role: "local", x: 5, z: -7.5, ry: 30 },
  { id: "local-2", role: "local", x: -11, z: 5, ry: 90 },
  { id: "local-3", role: "local", x: 9.5, z: 16, ry: 300 },
];

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4.5 }];
const BED_OPEN = [{ x: 0, z: 0, r: 3.5 }];

// The fair for one year (`blossom-fair-<year>`): the same faire, that year's people.
export function springFaire(id) {
  const residents = dealCast({ id }, STANDS);
  const base = { ...PLACE, id, residents };
  // The six paths: lamp posts and pastel bunting.
  const ribbons = SPOKES.flatMap((street) =>
    streetFurniture(base, street, {
      // A cherry blossom festival's: lit paper lanterns, pastel bunting, and cherry trees in flower along every path.
      lamp: { asset: "andon-floor-lantern-b1b7ea", height: 1.7, params: { colorway: "pale-hinoki", season: "spring", lit: true } },
      bunting: { asset: "bunting-run-2ac207", at: 1.6, sag: 0.4, params: { colorway: "seaside-pastel", piece: "straight" } },
      spacing: 6,
      tree: (spot, i) => ({ kind: "bush", asset: "cherry-tree-a710a9", ry: (i * 67) % 360, height: 4.6 + (i % 3) * 0.4, solid: 0.4, params: { colorway: ["satozakura", "kasumi", "yoshino"][i % 3], season: "spring" } }),
      treeSpacing: 7,
      // Clear of the middle, where the six paths meet and their lamps would crowd.
      keep: [...GREEN_OPEN, { x: 0, z: 0, r: 6 }],
    })
  );
  const fixed = { ...base, props: [...PLACE.props, ...ribbons] };
  // Blossoming plum and fruit trees, and flower beds, wildflowers and bushes in flower.
  const greens = greenery(fixed, {
    seed: "spring-faire",
    keep: [...GREEN_OPEN, ...BED_OPEN],
    trees: {
      count: 12,
      make: (spot, rng, i) =>
        i % 2
          ? { kind: "bush", asset: "plum-tree-565179", height: round(3 + rng() * 0.8), solid: 0.4, params: { colorway: "orchard-plum", season: "spring" } }
          : { kind: "bush", asset: "cherry-tree-a710a9", height: round(4.4 + rng() * 1.2), solid: 0.45, params: { colorway: ["satozakura", "kasumi", "yoshino"][i % 3], season: "spring" } },
    },
    low: {
      count: 32,
      make: (spot, rng, i) => {
        if (i % 3 === 0) return { kind: "decor", asset: "flower-bed-708e73", width: round(1.2 + rng() * 0.4), r: 0.6, detail: true, params: { colorway: i % 2 ? "cottage-mix" : "meadow-blue", season: "spring" } };
        if (i % 3 === 1) return { kind: "decor", asset: "wildflower-plant-cf4279", height: round(0.5 + rng() * 0.3), r: 0.3, params: { colorway: i % 2 ? "daisy-white" : "marigold", wear: "kept" } };
        return { kind: "bush", asset: "leafy-bush-d37bba", height: round(0.8 + rng() * 0.4), solid: 0.5, params: { colorway: "spring-flush", adorn: "flowers", wear: "kept" } };
      },
    },
  });
  return { ...fixed, props: [...fixed.props, ...greens] };
}
