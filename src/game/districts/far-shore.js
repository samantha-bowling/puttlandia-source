// The Far Shore on foot: a breezy harbour at the edge of the map. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-10), in place of the generated plan: Polyfork's Easter Island kit builds no
// place yet, so on the map the Shore was a stand-in, and the kit's statues are sacred to the people they belong
// to, which the game's rules keep out. The province's own words (the seaside theme): Driftwood, Rock Pool,
// Lighthouse, Shipshape, Salt Water. Pink-Beak Atoll is the warm beach; the Far Shore is the windy north one:
// green turf to the water, the lighthouse on its headland, a harbour with its boathouse, beach huts
// and thatched cottages on Harbour Row, boats pulled up on the grass, and kites taller than the lighthouse door.
//
//                               north gate
//   lighthouse  cottage   cottage         kite   anchor   kite
//     boathouse      tea hut            ( the Harbour Green )    kite   lobster pots
//   west gate ======== Harbour Row: the seafront, lamps and blue bunting ======== east gate
//                 ~ ~ ~ ~ ~ ~ the harbour, walked round on the quay ~ ~ ~ ~ ~ ~     flag
//                  beach hut     beach hut      south gate      beach hut     dinghy
//
// The waterfront layout (owner, 2026-11-10: each province's layout its own): one straight seafront across the
// village, the harbour along all of it, the village behind and the beach huts across the water.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the
// business ("kiosk", now the tea hut) and the gathering place ("green", now the Harbour Green). Everything else is
// appended after them; never rename one. The people are the Shore's own, dealt as they always were
// (src/game/district-cast.js), at stands of their own.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, GOLD, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const TURF = "#C8E39C";

const COAST = {
  radius: 26,
  bumps: [
    { at: 45, amp: 3, width: 40 },
    { at: 180, amp: 3, width: 45 },
    { at: 120, amp: 1.5, width: 35 },
    { at: 290, amp: -1, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 3, at: 97 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 3, at: 263 },
];

// The harbour basin, walked round on the quay (`shorePath`).
// Long and low, the whole width of the village: the quay goes all the way round it.
const HARBOUR = { x: 0, z: 11 };
const quay = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI * 2) / 16;
  return [round(HARBOUR.x + Math.cos(a) * 15), round(HARBOUR.z + Math.sin(a) * 7.5)];
});

// Harbour Row: the seafront, straight across from the west gate to the east, the harbour all along it.
const HARBOUR_ROW = { id: "harbour-row", width: 3, points: [[-23, 3], [23, 3]] };
const GREEN = { x: 9, z: -8, r: 5 };

const beachHut = (id, x, z, ry, colorway) => ({
  id,
  asset: "beach-hut-fc7649",
  x,
  z,
  ry,
  params: { colorway, stairs: true },
  standIn: { w: 4, h: 4.93, d: 4.91, wall: PAPER, roof: POP, shape: "shop" },
});
const cottage = (id, x, z, ry, colorway) => ({
  id,
  asset: "thatched-cottage-0e63f5",
  x,
  z,
  ry,
  params: { colorway, chimney: true },
  standIn: { w: 6, h: 5.06, d: 3.97, wall: PAPER, roof: GOLD, shape: "shop" },
});

// The way in from the north gate to the rest of the paths, round the buildings (the paths review, owner 2026-11-24).
const NORTH_GATE_LANE = { id: "north-gate-lane", width: 2.4, points: [[0, -20.8], [1, -14.9], [0, -8.9], [0, -3], [0, 3]] };

const PLACE = {
  id: "far-shore",
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: TURF,
  coast: COAST,
  lagoon: {
    colour: "#4FA3D9",
    lobes: [
      { x: -10.3, z: 11, r: 2 },
      { x: -7, z: 11.4, r: 3.1 },
      { x: -2.4, z: 10.6, r: 3.3 },
      { x: 2.4, z: 11.4, r: 2.8 },
      { x: 7, z: 10.8, r: 3.3 },
      { x: 10.3, z: 11, r: 2 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: quay,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "round" } },
  streets: [HARBOUR_ROW, NORTH_GATE_LANE],

  // The landmark: the map's lighthouse, on the headland.
  landmark: landmarkFrom("old-lighthouse-48ca6c", { x: -20.5, z: -7.5, ry: 60, params: { colorway: "harbour-red" }, colour: POP }),

  buildings: [
    // The generated plan's business, kept by id: the Shore's is the tea hut.
    {
      id: "kiosk",
      asset: "refreshment-kiosk-406f65",
      x: -4,
      z: -3,
      ry: 180,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "claret", sign: "teas", hatch: 1 },
      standIn: { w: 3, h: 3.16, d: 2.96, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "boathouse", asset: "boathouse-cf20e6", x: -13, z: -4, ry: 180, params: { colorway: "aegean-blue", roof: "vault", doors: "open", whitewash: 0.8 }, standIn: { w: 4, h: 5.3, d: 8, wall: PAPER, roof: SKY, shape: "shop" } },
    beachHut("home-1", -13, 20, 20, "coral"),
    beachHut("home-2", -6.5, 22, 0, "mint"),
    beachHut("home-3", 6, 22.5, 0, "buttermilk"),
    cottage("home-4", -13, -13.5, 180, "barn-red"),
    cottage("home-5", -4.5, -16.5, 180, "olive-shutter"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: the Harbour Green, where the kites are flown.
    { id: "green", ...GREEN, colour: "#BFDB8A" },
  ],
  // Drawn only: the sand on the far side of the harbour.
  patches: [
    { x: -4, z: 20.5, r: 3.6, colour: "#E9E0BE" },
    { x: 7, z: 20.5, r: 3, colour: "#E9E0BE" },
  ],

  props: [
    // The giants: kites taller than the lighthouse door, flown round the green; the anchor the harbour is named for.
    ...[
      [3.5, -10, 300, "estrella"],
      [14.5, -10, 40, "tricolour"],
      [9, -14.5, 170, "ojo"],
    ].map(([x, z, ry, colorway]) => ({ kind: "post", giant: true, asset: "volantin-398e88", x, z, ry, height: 9, solid: 0.3, params: { colorway, line: "flying", billow: 0.7 } })),
    { kind: "crate", giant: true, asset: "admiralty-anchor-bd6882", x: 3.5, z: -3, ry: 25, height: 4.5, solid: 1.6, params: { colorway: "deep-verdigris", stock: true } },
    // The harbour's fishing fleet, two boats riding at their moorings, and deck chairs on the sand across the water.
    ...[
      [-5, 11.2, 95, "harbour-blue"],
      [5.5, 11, 265, "salmon"],
    ].map(([x, z, ry, colorway]) => ({ kind: "decor", asset: "small-fishing-boat-4ac0e3", x, z, ry, width: 2.2, params: { colorway, parked: false, buoys: 4 } })),
    ...[
      [-2.5, 19.5, 200, "promenade-blue"],
      [10.4, 18.6, 185, "shell-pink"],
      [9, 19.8, 160, "marram-green"],
    ].map(([x, z, ry, colorway]) => ({ kind: "decor", asset: "striped-deck-chair-70b506", x, z, ry, width: 0.7, detail: true, params: { colorway } })),
    // Boats pulled up on the grass, and the harbour's bollards and pots.
    { kind: "boat", asset: "rowing-dinghy-022673", x: 13, z: 19.5, ry: 30, solid: 1.8, params: { colorway: "salmon" } },
    { kind: "boat", asset: "rowing-dinghy-022673", x: 8.5, z: -19, ry: 300, solid: 1.8, params: { colorway: "aqua" } },
    ...[-5, 5].map((x) => ({ kind: "post", asset: "mooring-bollard-2d4bc9", x, z: 5.6, ry: 0, width: 0.9, solid: 0.45, params: { colorway: "black-paint", rope: true } })),
    { kind: "crate", asset: "lobster-pot-stack-d870f0", x: 19, z: -3, ry: 15, width: 1.2, solid: 0.6, params: { colorway: "green-nylon", count: 4 } },
    { kind: "post", asset: "beach-flag-pole-2bf334", x: 18, z: 13, ry: 300, height: 6, solid: 0.4, params: { colorway: "white-paint", flag: "red" } },
    { kind: "post", asset: "windsock-d5df79", x: -6, z: -21, ry: 120, height: 6.5, solid: 0.4, params: { colorway: "international-orange", wind: 0.8 } },
    { kind: "post", asset: "lifebuoy-on-a-post-57421b", x: -16, z: 6, ry: 120, height: 1.6, solid: 0.4, params: { colorway: "silvered", throwLine: true } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.4);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "sun-bleached" } };
    }),
  ],
  creatures: [],
  look: { surround: "#A9B86A", path: "#F1E6C8", wet: "#93A35C" },
  // On the map the Shore is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// The Shore's people, dealt as they always were, standing in the harbour (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -2.5, z: 0, ry: 180 },
  { id: "greeter", role: "greeter", x: 2, z: -7, ry: 180 },
  { id: "custodian", role: "custodian", x: -17.5, z: 0, ry: 90 },
  { id: "local-1", role: "local", x: -9, z: 0, ry: 180 },
  { id: "local-2", role: "local", x: 9, z: 0, ry: 180 },
  { id: "local-3", role: "local", x: 1.5, z: 19.5, ry: 0 },
];
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4 }];
// Harbour Row: seafront lamps, with blue bunting strung across.
const ROW = streetFurniture({ ...PLACE, residents: RESIDENTS }, HARBOUR_ROW, {
  lamp: { asset: "seafront-lamp-post-28bada", height: 4, params: { colorway: "duck-egg", panes: "six" } },
  bunting: { asset: "bunting-run-2ac207", at: 3.4, sag: 0.7, params: { colorway: "harbour-blues", piece: "straight" } },
  spacing: 6,
  keep: GREEN_OPEN,
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...ROW], residents: RESIDENTS };

// A few windswept trees, and marram, sea holly and bushes in the turf.
const GREENS = greenery(FIXED, {
  seed: "far-shore",
  keep: GREEN_OPEN,
  trees: {
    count: 8,
    make: (spot, rng) => ({ kind: "bush", asset: "ornamental-front-yard-tree-c6781a", height: round(3.6 + rng() * 1.2), solid: 0.45, params: { colorway: "garden-green", season: "summer" } }),
  },
  low: {
    count: 34,
    make: (spot, rng, i) => {
      if (i % 3 === 0) return { kind: "decor", asset: "marram-grass-tuft-8c7a99", height: round(1.2 + rng() * 0.4), r: 0.5, params: { colorway: "high-summer" } };
      if (i % 3 === 1) return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: i % 2 ? "summer-bush" : "spring-flush" } };
      return { kind: "decor", asset: "sea-holly-clump-ce3bc6", width: round(1 + rng() * 0.4), r: 0.4, detail: true, params: { colorway: "high-summer" } };
    },
  },
});

export const FAR_SHORE = { ...FIXED, props: [...FIXED.props, ...GREENS] };
