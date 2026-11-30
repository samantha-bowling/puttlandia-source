// Blossom Prefecture on foot: a garden town in full bloom. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan: Polyfork's Medieval Japan kit builds no
// place yet, so on the map the Prefecture was a stand-in. The province's own words (the garden theme): Petal, Best
// in Bloom, Watering Can, Picnic Blanket, Greenhouse, Seed Packet. A garden town, not a shrine: nothing sacred,
// as the game's rules ask. The grand cherry is the landmark, as on the map; the koi pond is the middle; the tea
// house serves the Viewing Lawn; the Flower Show is held in a flowerpot the size of a house; the greenhouse and
// the conservatory bring the blooms on; and the giants are the gardener's: daisies taller than the townhouses, a
// watering can the size of a car, a wheelbarrow to match.
//
//          north gate        (the Flower Show, in its flowerpot)        east gate
//              \\          daisy                             greenhouse  /
//               \\                ~ koi pond ~                          /
//   grand cherry  \\               ~ ~ ~ ~                    watering can
//   west gate      \\  local                               /     conservatory
//     tea house   ( Viewing Lawn )   \\    Petal Lane   /     wheelbarrow
//        daisy                        \\    forks     /
//          townhouse                     | south gate |     townhouse
//
// The fork layout (owner, 2026-11-10: each province's layout its own): Petal Lane comes in from the south gate and
// forks in two, one way to the north gate and one to the east, the koi pond and the Flower Show in the fork.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the tea house) and the gathering place ("green", now the Viewing Lawn). Everything else
// is appended after them; never rename one. The people are the Prefecture's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const BLOSSOM = "#F7B6CF";

const COAST = {
  radius: 26,
  bumps: [
    { at: 0, amp: 3, width: 45 },
    { at: 180, amp: 3, width: 45 },
    { at: 100, amp: 1.5, width: 35 },
    { at: 300, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 330, spawnInset: 6 },
  { side: "east", offset: 0, at: 30, sign: 1.7 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 265 },
];

// The koi pond, walked round on its stepping path (`shorePath`).
const POND = { x: 0, z: -6 };
const pondPath = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POND.x + Math.cos(a) * 6.2), round(POND.z + Math.sin(a) * 6.2)];
});

// Petal Lane: up from the south gate, then forking, one way to the north gate and one to the east.
const PETAL_LANE = { id: "petal-lane", width: 3, points: [[0, 23], [0, 8], [-9, -2], [-12, -21]] };
const PETAL_FORK = { id: "petal-lane-east", width: 3, points: [[0, 8], [9, -2], [12, -21]] };
const GREEN = { x: -9, z: 10, r: 5 };

const townhouse = (id, x, z, ry, colorway, shopfront) => ({
  id,
  asset: "machiya-townhouse-8ef64e",
  x,
  z,
  ry,
  params: { colorway, season: "spring", storeys: "2", shopfront },
  standIn: { w: 8, h: 7.66, d: 4, wall: PAPER, roof: SKY, shape: "shop" },
});

const PLACE = {
  id: "blossom-prefecture",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#DDEBC2",
  coast: COAST,
  lagoon: {
    colour: "#6FC3E8",
    lobes: [
      { x: -1, z: -5.5, r: 2.8 },
      { x: 2, z: -7, r: 2.4 },
      { x: 0.5, z: -3.2, r: 1.6 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: pondPath,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "cottage-cream", piece: "straight", tip: "round" } },
  streets: [PETAL_LANE, PETAL_FORK],

  // The landmark: the map's grand cherry, in full bloom.
  landmark: landmarkFrom("cherry-tree-a710a9", { x: -18, z: -6, ry: 180, params: { colorway: "yoshino", season: "spring" }, colour: BLOSSOM }),

  buildings: [
    // The generated plan's business, kept by id: the Prefecture's is the tea house on the Viewing Lawn.
    {
      id: "kiosk",
      asset: "open-front-teahouse-c7dd18",
      x: -17.5,
      z: 8,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "new-cedar", season: "spring", sideWall: "half", lit: true },
      standIn: { w: 4, h: 3.83, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The Flower Show, held in a flowerpot the size of a house.
    { id: "flower-show", asset: "upturned-clay-flowerpot-de9221", x: 1.5, z: -19.5, ry: 180, params: { colorway: "terracotta", door: "doorway", bloom: 1 }, standIn: { w: 10, h: 10, d: 9.84, wall: "#D9774B", roof: "#C2633B", shape: "tower" } },
    { id: "greenhouse", asset: "greenhouse-53ab6d", x: 18, z: -14.5, ry: 225, params: { colorway: "sage-frame", season: "spring" }, standIn: { w: 4, h: 4.45, d: 6, wall: PAPER, roof: SKY, shape: "shop" } },
    { id: "conservatory", asset: "glass-conservatory-a938d5", x: 18, z: 6, ry: 270, params: { colorway: "mint-iron", wear: "kept", plants: 1 }, standIn: { w: 4, h: 6, d: 4, wall: PAPER, roof: SKY, shape: "shop" } },
    townhouse("home-1", -9, 22, 0, "machiya-town", "koshi"),
    townhouse("home-2", 9, 22, 350, "slate-and-lime", "open"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Viewing Lawn, under the blossom.
    { id: "green", ...GREEN, colour: "#C6E3A0" },
  ],
  patches: [
    { x: 14, z: 15, r: 2, colour: "#F3D6E2" },
    { x: -16, z: -16, r: 2.2, colour: "#F3D6E2" },
  ],

  props: [
    // Picnic tables at the edge of the Viewing Lawn.
    ...[
      [GREEN.x - 5.6, GREEN.z + 1, 90],
      [GREEN.x + 5.6, GREEN.z - 0.5, 90],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "heavy-timber-picnic-table-1ac060", x, z, ry, width: 1.9, solid: 1, params: { colorway: "honey-pine", season: "spring" } })),
    // The giants: the gardener's, blown up.
    ...[
      [-4, 15, 20, "golden"],
      [7, 7, 200, "crimson"],
      [-6, -13, 110, "snow-white"],
    ].map(([x, z, ry, colorway]) => ({ kind: "post", giant: true, asset: "common-daisy-6b2004", x, z, ry, height: 8, solid: 0.5, params: { colorway, bloom: "open" } })),
    { kind: "crate", giant: true, asset: "watering-can-b22758", x: 17, z: -4, ry: 110, height: 3.5, solid: 1.8, params: { colorway: "barn-red", season: "spring" } },
    { kind: "crate", giant: true, asset: "wheelbarrow-0f8406", x: 13, z: 9.5, ry: 230, height: 2.2, solid: 1.6, params: { colorway: "green-paint", season: "spring", fill: "soil" } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      // `sign`: how far out to the side it stands, in metres of 2.4 (paths review, owner 2026-11-25: off the lane).
      const side = ahead(gate.at + 90, 2.4 * (gate.sign ?? 1));
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "larch-and-lime" } };
    }),
  ],
  creatures: [],
  look: { surround: "#A9C98A", path: "#F4E8D6", wet: "#8FAF73" },
  // On the map the Prefecture is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Prefecture's people, dealt as they always were, standing in the gardens (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -14.1, z: 9.6, ry: 90 },
  { id: "greeter", role: "greeter", x: 3, z: 16, ry: 270 },
  { id: "custodian", role: "custodian", x: -14, z: -3, ry: 270 },
  { id: "local-1", role: "local", x: 5, z: 3, ry: 300 },
  { id: "local-2", role: "local", x: 10, z: 12, ry: -120 },
  { id: "local-3", role: "local", x: -7, z: -1.5, ry: 45 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// Nothing grows under the grand cherry's canopy (its measured footprint, tests/district-footprints.test.js).
const UNDER_CHERRY = [{ x: PLACE.landmark.x, z: PLACE.landmark.z, r: 4.6 }];
// Petal Lane: floor lanterns, lit, with pastel bunting strung across.
// The fork's own lamps keep clear of the lane's where the two meet.
const AT_THE_FORK = [{ x: PETAL_FORK.points[0][0], z: PETAL_FORK.points[0][1], r: 3 }];
const LANE = [PETAL_LANE, PETAL_FORK].flatMap((street) =>
  streetFurniture({ ...PLACE, residents: RESIDENTS }, street, {
    lamp: { asset: "andon-floor-lantern-b1b7ea", height: 1.6, params: { colorway: "pale-hinoki", season: "spring", lit: true } },
    bunting: { asset: "bunting-run-2ac207", at: 1.5, sag: 0.4, params: { colorway: "seaside-pastel", piece: "straight" } },
    spacing: 5,
    keep: street === PETAL_FORK ? [...GREEN_OPEN, ...AT_THE_FORK] : GREEN_OPEN,
    tree: (spot, i) => ({ kind: "bush", asset: "cherry-tree-a710a9", ry: (i * 67) % 360, height: 4.4 + (i % 3) * 0.4, solid: 0.4, params: { colorway: i % 2 ? "kasumi" : "satozakura", season: "spring" } }),
    treeSpacing: 9,
  })
);
const FIXED = { ...PLACE, props: [...PLACE.props, ...LANE], residents: RESIDENTS };

// Cherries and maples, and azaleas and flower beds between them.
const GREENS = greenery(FIXED, {
  seed: "blossom-prefecture",
  keep: [...GREEN_OPEN, ...UNDER_CHERRY],
  trees: {
    count: 12,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "japanese-maple-d2fb29", height: round(3 + rng() * 1), solid: 0.5, params: { colorway: "beni", season: "spring" } }
        : { kind: "bush", asset: "cherry-tree-a710a9", height: round(4.2 + rng() * 1.2), solid: 0.45, params: { colorway: ["yoshino", "satozakura", "kasumi"][i % 3], season: "spring" } },
  },
  low: {
    count: 34,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "bush", asset: "azalea-bush-7bb14d", height: round(0.9 + rng() * 0.4), solid: 0.5, params: { colorway: i % 2 ? "satsuki-magenta" : "usu-pink", season: "spring" } };
      if (i % 3 === 1) return { kind: "decor", asset: "flower-bed-708e73", width: round(1.3 + rng() * 0.4), r: 0.6, detail: true, params: { colorway: i % 2 ? "cottage-mix" : "meadow-blue", season: "spring" } };
      return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.4), solid: 0.55, params: { colorway: "spring-flush" } };
    },
  },
});

export const BLOSSOM_PREFECTURE = { ...FIXED, props: [...FIXED.props, ...GREENS] };
