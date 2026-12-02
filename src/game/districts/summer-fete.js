// The Summer Fete on foot: the summer fair, every summer. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// The season's fair (owner, 2026-11-10), in place of the generated plan and of the cozy farm kit on the map. One
// layout for every year's fair (`summer-fair-<year>`), with that year's people. The season's words: Ice Cream, Beach
// Ball, Sun Cream, Lemonade, Paddle Pool, Flip Flop, Garden Hose, Watermelon, Heatwave, Sandal, Ice Cube, Hammock. A
// village fete on the hottest lawn in the country, a long way from the sea: the sandcastle is the landmark, as on
// the map, in its own sandpit; the paddling pool is in the middle; the ice cream kiosk is the business; the Fete Lawn
// is the gathering place. The path winds in from the south gate like a garden hose to the paddling pool (the fair's
// signature on the course is the sprinkler run). The giants are a heatwave's: a watermelon slice and a beach ball.
//
//                         north gate
//            . . . . . . . . . . . . . . . . . .
//          .       ( the Fete Lawn )             .        deck chairs
//   west gate   sandcastle   ~ paddling pool ~  .  .  east gate
//          .    .        . . . . . .         .    beach huts
//          .  lemonade stall      .  .  .  .     watermelon
//            . . beach ball         ice cream kiosk
//                     south gate
//
// A seaside fete in cartoon colours (owner, 2026-11-11: "those cliche fairs... a vibrant cartoon version"): striped
// beach huts in a row, striped tents for the tombola, the cake stall and the coconut shy, parasols round the pool.
//
// The spiral layout (owner, 2026-11-10: each province's layout its own): one path, coiled like a hose, from the south
// gate round and round in to the paddling pool; the fete stands between its coils.
//
// Stable ids: the plan's (`landmark`, building `kiosk`, feature `green`) first, then the fair's own appended; never
// rename one. The places a story can name are the district's own `spots` (src/lib/story-places.js `spotsFor`).
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER, POP, SKY } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;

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

const GATES = [
  { side: "north", offset: 0, at: 0, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 270 },
];

// A point `r` out from the middle at bearing `at` (degrees, 0 north, 90 east), as the gates are given.
const out = (at, r) => {
  const a = (at * Math.PI) / 180;
  return [round(Math.sin(a) * r), round(-Math.cos(a) * r)];
};
// The hose: in from the south gate and clockwise round, 400 degrees, from 22 metres out to 9.
const COIL = { from: 22, to: 9, turn: 400 };
const radiusAt = (turned) => COIL.from - ((COIL.from - COIL.to) * turned) / COIL.turn;
const HOSE = { id: "the-hose", width: 3, points: [[0, 24], ...Array.from({ length: COIL.turn / 20 + 1 }, (_, i) => out(180 + i * 20, radiusAt(i * 20)))] };
const POOL = { x: 0, z: 0 };
const poolPath = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI * 2) / 12;
  return [round(POOL.x + Math.cos(a) * 4.8), round(POOL.z + Math.sin(a) * 4.8)];
});
// Where the coils leave room: the lawn to the north, the sandpit to the west.
const [lawnX, lawnZ] = out(10, 10.5);
const GREEN = { x: lawnX, z: lawnZ, r: 3.6 };
const [pitX, pitZ] = out(285, 11);

const hut = (id, x, z, ry, colorway) => ({
  id,
  asset: "beach-hut-fc7649",
  x,
  z,
  ry,
  params: { colorway, tide: 0, stairs: false },
  standIn: { w: 4, h: 4.9, d: 4.9, wall: PAPER, roof: POP, shape: "shop" },
});

const PLACE = {
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#D3EE8E",
  coast: COAST,
  lagoon: {
    colour: "#6FD0E8",
    lobes: [
      { x: POOL.x - 0.5, z: POOL.z, r: 2.2 },
      { x: POOL.x + 1.1, z: POOL.z + 0.7, r: 1.5 },
    ],
  },
  shoreMargin: 0.7,
  citizenRadius: 0.42,
  shorePath: poolPath,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "classic-white", piece: "straight", tip: "point" } },
  streets: [HOSE],

  // The landmark: the map's sandcastle, in its sandpit between the coils.
  landmark: landmarkFrom("sandcastle-ddc562", { x: pitX, z: pitZ, ry: 100, params: {}, colour: POP }),

  buildings: [
    // The plan's business, kept by id: the fair's is the ice cream kiosk, at the hose's south-east coil.
    {
      id: "kiosk",
      asset: "ice-cream-kiosk-on-40a568",
      x: 15,
      z: 13,
      ry: 315,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "strawberry", tide: 0 },
      standIn: { w: 2, h: 2.8, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    { id: "lemonade-stall", asset: "market-stall-94937d", x: -11, z: 14.5, ry: 45, params: { colorway: "market-day" }, standIn: { w: 2, h: 2, d: 1.1, wall: PAPER, roof: SKY, shape: "kiosk" } },
    // The changing huts, for the paddling.
    hut("hut-1", 17, -12, 270, "coral"),
    hut("hut-2", 18.5, -5.5, 270, "buttermilk"),
    hut("hut-3", 13.5, -17.5, 240, "sky"),
  ],

  features: [
    // The plan's gathering place, kept by id: the Fete Lawn, inside the last coil.
    { id: "green", ...GREEN, colour: "#C3E07E" },
  ],
  // Drawn only: the sandpit round the sandcastle.
  patches: [{ x: pitX, z: pitZ, r: 4.8, colour: "#EBD9A4" }],

  props: [
    // Deck chairs and parasols on the lawn's edge, and by the huts.
    ...[
      [4, 7.5, 200, "seaglass"],
      [-3.5, 7, 160, "shell-pink"],
      [-3, -11, 160, "promenade-blue"],
    ].map(([x, z, ry, colorway]) => ({ kind: "lounger", asset: "striped-deck-chair-70b506", x, z, ry, width: 0.9, solid: 0.6, params: { colorway, tide: 0 } })),
    ...[
      [9, -13],
      [-5.5, -12],
    ].map(([x, z]) => ({ kind: "parasol", asset: "beach-parasol-fd4530", x, z, height: 2.6, solid: 0.35, params: { colorway: "seaside-pastel", open: 1, tide: 0 } })),
    // The fete's marquee, on the Fete Lawn between the tombola and the cake stall (owner, 2026-12-01): the owner's fete
    // kit (public/models/fete-kit.mjs, `marquee`). Open-sided, so the fete gathers under it: only its centre pole is
    // solid, a metre back from the lawn's middle, so the gathering place stays somewhere to stand.
    { kind: "crate", asset: "own-fete-kit", x: 2, z: -11.3, ry: 190, height: 3.2, solid: 0.3, params: { kind: "marquee", colorway: "village" } },
    // The fete's tents: the tombola, the cake stall and the coconut shy, every one striped.
    ...[
      [-7.5, -10, 150, "campus-crimson"],
      [8.5, -7.5, 220, "sage-and-sand"],
      [-11.5, 9, 80, "campus-crimson"],
    ].map(([x, z, ry, colorway]) => ({ kind: "crate", asset: "welcome-week-tent-stall-c27020", x, z, ry, width: 3, solid: 1.6, params: { colorway, banner: true, walls: "back" } })),
    // Parasols and deck chairs round the paddling pool.
    ...[
      [5.5, 5],
      [-6, 4.5],
    ].map(([x, z]) => ({ kind: "parasol", asset: "beach-parasol-fd4530", x, z, height: 2.6, solid: 0.35, params: { colorway: "seaside-pastel", open: 1, dome: 1, tide: 0 } })),
    { kind: "tub", asset: "garden-birdbath-9671de", x: -21, z: -7, ry: 0, height: 1, solid: 0.45, params: { colorway: "painted-concrete", contents: "water" } },
    // The giants: a heatwave's, blown up.
    { kind: "crate", giant: true, asset: "watermelon-slice-bd255f", x: 9.5, z: 19.5, ry: 250, width: 3.6, solid: 1.4, params: { colorway: "classic" } },
    { kind: "ball", giant: true, asset: "beach-ball-4b2a9b", x: -3, z: 13, ry: 30, height: 2.6, solid: 1.3, params: { colorway: "sherbet", tide: 0 } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "sun-bleached" } };
    }),
  ],
  creatures: [],
  look: { surround: "#B4DE62", path: "#FFF0C9", wet: "#9FBC58" },
  // On the map the fair is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
  // Its room on the map is the farm's, as it always was: the fair's holes and their greens stay where they stood.
  map: { reach: 33 },
  // The places a story can name.
  spots: [
    { id: "landmark", kind: "landmark", tags: ["sandcastle"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["ice-cream"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["fete-lawn"], feature: "green" },
    { id: "lemonade-stall", kind: "shop", tags: ["lemonade"], building: "lemonade-stall" },
  ],
};

// The fair's people, dealt for that year's fair, standing about the fete (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 12.2, z: 10.2, ry: 315 },
  { id: "greeter", role: "greeter", x: 3.5, z: 19, ry: 0 },
  { id: "custodian", role: "custodian", x: -5, z: -5.5, ry: 120 },
  { id: "local-1", role: "local", x: 4.5, z: -4, ry: 200 },
  { id: "local-2", role: "local", x: 15, z: 4.5, ry: 270 },
  { id: "local-3", role: "local", x: -8.5, z: 11.5, ry: 45 },
];

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 3.6 }];
const PIT_OPEN = [{ x: pitX, z: pitZ, r: 5 }];

// The fair for one year (`summer-fair-<year>`): the same fete, that year's people.
export function summerFete(id) {
  const residents = dealCast({ id }, STANDS);
  const base = { ...PLACE, id, residents };
  // The hose: lamp posts, with bunting across.
  const hose = streetFurniture(base, HOSE, {
    lamp: { asset: "campus-lamp-post-579291", height: 3.4, params: { colorway: "warm-stone", founded: "1890" } },
    bunting: { asset: "bunting-run-2ac207", at: 2.8, sag: 0.6, params: { colorway: "fete-warm", piece: "straight" } },
    spacing: 8,
    keep: [...GREEN_OPEN, ...PIT_OPEN],
  });
  const fixed = { ...base, props: [...PLACE.props, ...hose] };
  // Shade trees, and bushes and wildflowers in the long grass.
  const greens = greenery(fixed, {
    seed: "summer-fete",
    keep: [...GREEN_OPEN, ...PIT_OPEN],
    trees: {
      count: 10,
      make: (spot, rng) => ({ kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4.5 + rng() * 1.5), solid: 0.6, params: { colorway: "spring-lime", season: "summer" } }),
    },
    low: {
      count: 34,
      make: (spot, rng, i) =>
        i % 3 === 0
          ? { kind: "decor", asset: "flower-bed-708e73", width: round(1.3 + rng() * 0.4), r: 0.6, detail: true, params: { colorway: i % 2 ? "cottage-mix" : "meadow-blue", season: "summer" } }
          : i % 3 === 1
            ? { kind: "decor", asset: "wildflower-plant-cf4279", height: round(0.5 + rng() * 0.3), r: 0.3, params: { colorway: i % 2 ? "meadow-poppy" : "cornflower-blue", wear: "kept" } }
            : { kind: "bush", asset: "leafy-bush-d37bba", height: round(0.8 + rng() * 0.4), solid: 0.5, params: { colorway: "summer-green", adorn: "flowers", wear: "kept" } },
    },
  });
  return { ...fixed, props: [...fixed.props, ...greens] };
}
