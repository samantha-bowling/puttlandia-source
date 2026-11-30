// The Autumnal Festival on foot: the harvest fair, every autumn. PURE DATA, read as Pink-Beak Atoll's is
// (src/game/districts/pink-beak-atoll.js explains every field; src/game/district-layout.js does the arithmetic).
//
// The season's fair (owner, 2026-11-10), in place of the generated plan and of the cozy farm kit on the map. One
// layout for every year's fair (`harvest-fair-<year>`): the people are that year's own, dealt for its id, so each
// autumn brings new faces to the same field. The season's words: Pumpkin Spice, Leaf Pile, Hay Ride, Cider, Acorn
// Cap, Harvest Moon, Woolly Jumper, Toffee Apple, Crunchy Leaf, Corn Maze, Pie Crust, Wheelbarrow Ride. The scarecrow
// is the landmark, as on the map, in the pumpkin field; the pie stall is the business; the Leaf Pile Square is the
// middle (the fair's signature on the course is the leaf pile). The giants are the harvest table's: a toffee apple, a
// cherry pie and an acorn the size of a hay wagon.
//
//            north gate
//     scarecrow  ||      red barn        ||   orchard, apple bobbing
//   =============++======================++============= east gate
//     pie stall  ||  ( Leaf Pile Square ) ||   hay ride, tractor
//   west gate ===++======================++==============
//     cider stall, acorn  || hay bale ring ||   toffee apple     cherry pie
//                ||                    south gate
//
// The grid layout (owner, 2026-11-10: each province's layout its own): the corn maze's four lanes, two each way,
// crossing in a #, with the square in the middle and the fair in the eight plots round it. Each gate comes in on a
// different lane, so the four make a pinwheel.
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
const RUST = "#B5532A";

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

// The lanes are at 7 either side of the middle; each gate is on one of them.
const LANE = 7;
const GATES = [
  { side: "north", offset: 0, at: 344, spawnInset: 6 },
  { side: "east", offset: 0, at: 74 },
  { side: "south", offset: 0, at: 164 },
  { side: "west", offset: 0, at: 254 },
];
const LANES = [
  { id: "west-lane", width: 3, points: [[-LANE, -23], [-LANE, 22]] },
  { id: "east-lane", width: 3, points: [[LANE, -22], [LANE, 23]] },
  { id: "north-lane", width: 3, points: [[-22, -LANE], [23, -LANE]] },
  { id: "south-lane", width: 3, points: [[-23, LANE], [22, LANE]] },
];
const CROSSINGS = [-LANE, LANE].flatMap((x) => [-LANE, LANE].map((z) => ({ x, z, r: 3 })));
const GREEN = { x: 0, z: 0, r: 4.5 };
const PUMPKIN_FIELD = { x: -15, z: -15 };

const PLACE = {
  setting: "inland",
  half: 32,
  walkHalf: 28,
  ground: "#E3D396",
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "picket-fence-run-9310c1", inset: 30, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "dogEar" } },
  streets: LANES,

  // The landmark: the map's scarecrow, keeping the pumpkin field.
  landmark: landmarkFrom("scarecrow-334079", { x: PUMPKIN_FIELD.x, z: PUMPKIN_FIELD.z, ry: 135, params: {}, colour: RUST }),

  buildings: [
    // The plan's business, kept by id: the fair's is the pie stall, on the west lane.
    {
      id: "kiosk",
      asset: "welcome-week-tent-stall-c27020",
      x: -14,
      z: 0,
      ry: 90,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "sage-and-sand", walls: "back", banner: true },
      standIn: { w: 3, h: 3, d: 3, wall: PAPER, roof: RUST, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The red barn, where the pies and the biggest pumpkin are judged.
    { id: "barn", asset: "red-barn-d41683", x: 0, z: -16, ry: 180, params: { colorway: "classic-red", season: "autumn", cupola: true }, standIn: { w: 6, h: 7.3, d: 7, wall: PAPER, roof: RUST, shape: "shop" } },
    { id: "apple-stall", asset: "market-stall-94937d", x: 15, z: -12, ry: 270, params: { colorway: "harvest-fair" }, standIn: { w: 2, h: 2, d: 1.1, wall: PAPER, roof: POP, shape: "kiosk" } },
    { id: "cider-stall", asset: "market-stall-94937d", x: -13.5, z: 10, ry: 0, params: { colorway: "market-day" }, standIn: { w: 2, h: 2, d: 1.1, wall: PAPER, roof: GOLD, shape: "kiosk" } },
  ],

  features: [
    // The plan's gathering place, kept by id: the Leaf Pile Square, in the middle of the maze.
    { id: "green", ...GREEN, colour: "#D9B26A" },
  ],
  // Drawn only: the pumpkin field's turned earth.
  patches: [{ x: PUMPKIN_FIELD.x, z: PUMPKIN_FIELD.z, r: 4.2, colour: "#9C7C55" }],

  props: [
    // The Leaf Pile Square: four piles at its corners, raked and waiting.
    ...[
      [-3.6, -3.6],
      [3.6, -3.6],
      [-3.6, 3.6],
      [3.6, 3.6],
    ].map(([x, z], i) => ({ kind: "decor", asset: "raked-leaf-pile-a0d860", x, z, ry: i * 70, width: 2.2, r: 0.9, params: { colorway: ["maple-fire", "october-mix", "early-gold", "late-brown"][i], state: "raked" } })),
    // The pumpkin field round the scarecrow.
    ...[
      [-18, -13],
      [-12.5, -17.5],
      [-17.5, -18],
      [-12, -12.5],
    ].map(([x, z], i) => ({ kind: "decor", asset: "pumpkin-crop-7de137", x, z, ry: i * 80, width: 1.2, r: 0.5, params: { colorway: i % 2 ? "red-kuri" : "field-pumpkin", season: "autumn", growth: "ripe" } })),
    // The orchard's apple bobbing, and the hay ride waiting with its tractor.
    { kind: "tub", asset: "apple-bobbing-tub-d1872e", x: 12, z: -15.5, ry: 0, width: 1.4, solid: 0.8, params: { colorway: "pumpkin-party", apples: 7 } },
    { kind: "crate", asset: "hayride-wagon-1641de", x: 16, z: 1.5, ry: 0, width: 5, solid: 1.4, params: { colorway: "barn-red", load: "bales", bunting: true } },
    { kind: "crate", asset: "compact-tractor-35b84b", x: 16, z: -4.5, ry: 0, width: 2.8, solid: 1.2, params: { colorway: "harvest-red", season: "autumn" } },
    // The hay bale ring on the south plot.
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI * 2) / 6 + 0.3;
      return { kind: "tub", asset: "straw-bale-56facd", x: round(Math.cos(a) * 3.2), z: round(15 + Math.sin(a) * 3.2), ry: (i * 60) % 360, height: 1.1, solid: 0.7, params: { colorway: "golden-wheat", bale: "round" } };
    }),
    { kind: "crate", asset: "basket-of-produce-7420cf", x: -11.5, z: 2.5, ry: 30, width: 0.6, solid: 0.35, detail: true, params: { colorway: "harvest", season: "autumn", produce: "apples" } },
    // The corn maze itself: walls of corn round the south-east plot, open to the lanes, the toffee apple inside.
    ...[
      [11, 9.2, 0, "straight"],
      [19.5, 9.2, 0, "straight"],
      [9.2, 11.5, 90, "straight"],
      [9.2, 19.5, 90, "end"],
    ].map(([x, z, ry, piece]) => ({ kind: "rail", asset: "corn-maze-wall-run-22b0da", x, z, ry, width: 4, params: { colorway: "harvest-gold", piece, ears: 0.6 } })),
    // Corn stalk bundles at the crossings' corners, and the biggest pumpkin of the year by the judging barn.
    ...[
      [-9.4, -9.4],
      [9.4, -9.4],
      [-9.4, 9.4],
    ].map(([x, z], i) => ({ kind: "post", asset: "tied-corn-stalk-bundle-c1d042", x, z, ry: i * 70, height: 2.2, solid: 0.6, params: { colorway: "harvest", bow: true } })),
    { kind: "tub", giant: true, asset: "pumpkin-5f977e", x: 6, z: -12.5, ry: 30, height: 2.6, solid: 1.6, params: { colorway: "field" } },
    // The giants: the harvest table's, blown up.
    { kind: "crate", giant: true, asset: "apple-b15012", x: 15, z: 14, ry: 20, height: 3.2, solid: 1.5, params: { colorway: "dark-heritage" } },
    { kind: "tub", giant: true, asset: "pie-c27178", x: 17, z: 19.5, ry: 0, width: 3.6, solid: 1.8, params: { colorway: "cherry" } },
    { kind: "crate", giant: true, asset: "acorn-6b2dd9", x: -15, z: 14, ry: 40, height: 3, solid: 1.3, params: {} },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#C8B25A", path: "#EBDDB5", wet: "#B39F4E" },
  // On the map the fair is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
  // Its room on the map is the farm's, as it always was: the fair's holes and their greens stay where they stood.
  map: { reach: 33 },
  // The places a story can name.
  spots: [
    { id: "landmark", kind: "landmark", tags: ["scarecrow"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["pie-stall"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["leaf-pile-square"], feature: "green" },
    { id: "barn", kind: "hall", tags: ["judging"], building: "barn" },
  ],
};

// The fair's people, dealt for that year's fair, standing about the field (roles: src/lib/story-roles.js).
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: -10.4, z: 1.5, ry: 90 },
  { id: "greeter", role: "greeter", x: 3.5, z: -10, ry: 180 },
  { id: "custodian", role: "custodian", x: -11, z: -10.5, ry: 315 },
  { id: "local-1", role: "local", x: 1.5, z: 2.5, ry: 200 },
  { id: "local-2", role: "local", x: 11.5, z: 3, ry: 90 },
  { id: "local-3", role: "local", x: 4.5, z: 15.5, ry: 270 },
];

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: 4.5 }];
const FIELD_OPEN = [{ x: PUMPKIN_FIELD.x, z: PUMPKIN_FIELD.z, r: 4.5 }];
const RING_OPEN = [{ x: 0, z: 15, r: 4.5 }];
// No lamp or tree in the corn.
const CORN_OPEN = PLACE.props.filter((p) => p.asset === "corn-maze-wall-run-22b0da").map((p) => ({ x: p.x, z: p.z, r: 2.6 }));

// The fair for one year (`harvest-fair-<year>`): the same field, that year's people.
export function autumnalFestival(id) {
  const residents = dealCast({ id }, STANDS);
  const base = { ...PLACE, id, residents };
  // The lanes: lantern posts and warm bunting, clear of the crossings.
  const lanes = LANES.flatMap((street) =>
    streetFurniture(base, street, {
      lamp: { asset: "lantern-post-f47665", height: 3, params: { colorway: "oak-lantern" } },
      bunting: { asset: "bunting-run-2ac207", at: 2.6, sag: 0.6, params: { colorway: "fete-warm", piece: "straight" } },
      spacing: 9,
      keep: [...GREEN_OPEN, ...CROSSINGS, ...CORN_OPEN],
      // Maples turning along every lane.
      tree: (spot, i) => ({ kind: "bush", asset: "maple-tree-65fa12", ry: (i * 67) % 360, height: 4.6 + (i % 3) * 0.4, solid: 0.5, params: { colorway: i % 2 ? "turning-maple" : "autumn-gold" } }),
      treeSpacing: 11,
    })
  );
  const fixed = { ...base, props: [...PLACE.props, ...lanes] };
  // Maples turning and apple trees, and hay, pumpkins and leaf piles between them.
  const greens = greenery(fixed, {
    seed: "autumnal-festival",
    keep: [...GREEN_OPEN, ...FIELD_OPEN, ...RING_OPEN, ...CORN_OPEN],
    trees: {
      count: 12,
      make: (spot, rng, i) =>
        i % 3 === 2
          ? { kind: "bush", asset: "apple-tree-ef0ba0", height: round(3.2 + rng() * 0.8), solid: 0.45, params: { colorway: "orchard-red", season: "autumn" } }
          : { kind: "bush", asset: "maple-tree-65fa12", height: round(4.5 + rng() * 1.5), solid: 0.55, params: { colorway: i % 2 ? "turning-maple" : "autumn-gold" } },
    },
    low: {
      count: 28,
      make: (spot, rng, i) => {
        if (i % 3 === 0) return { kind: "decor", asset: "hay-bale-079e8c", width: round(1 + rng() * 0.3), r: 0.5, params: { colorway: "rich-gold", season: "autumn" } };
        if (i % 3 === 1) return { kind: "decor", asset: "raked-leaf-pile-a0d860", width: round(1 + rng() * 0.4), r: 0.5, params: { colorway: "october-mix", state: "settled" } };
        return { kind: "bush", asset: "round-bush-cd2ac0", height: round(0.8 + rng() * 0.5), solid: 0.55, params: { colorway: "autumn-turn" } };
      },
    },
  });
  return { ...fixed, props: [...fixed.props, ...greens] };
}
