// The Lost Property on foot. The province is the lost property office, and the
// office is the size of a town: the counter is the high street, pigeonholes are the houses, the square is a
// monument of unclaimed luggage, and the last train of the day stands at the platform and never quite leaves.
//
//            buffer stop  ===== platform, canopy, the Last Train ===== locomotive ===== viaduct >  Mountain of
//                        Clerk's office (station)          golf ball bin                        Umbrellas
//     west gate   the stacks (shelves)   ( the square: luggage monument )   pigeonholes          east gate
//                 pigeonholes    ||  the Counter (ticket window, giant bell)  pigeonholes
//                 coat racks     ||   coat racks
//                           south gate (the cutting)
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
const CHALK = "#EFEADC";
const DOWNS = "#9BB36A";
const TICKET = "#8A6A45";
const UMBRELLA = "#3F6FB5";

// A long east lobe for the viaduct, a shoulder north-west behind the station, pinched in at the south cutting.
const COAST = {
  radius: 25,
  bumps: [
    { at: 75, amp: 9, width: 34 },
    { at: 305, amp: 4, width: 40 },
    { at: 190, amp: -2.5, width: 26 },
    { at: 25, amp: 2, width: 25 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};
const GATES = [
  { side: "south", offset: 0, at: 180 },
  { side: "west", offset: 0, at: 250 },
  { side: "east", offset: 0, at: 100 },
];

const LINE_Z = -14.5;
const SQUARE = { x: 1, z: 1.5, r: 5.5 };
const COUNTER_STREET = { id: "counter-street", width: 3.5, points: [[0, 25], [0.5, SQUARE.z + SQUARE.r - 0.6]] };
// The cutting pinches the coast in at the south gate: no lamp stands nearer to it than this.
const GATE_OPEN = [{ x: 0, z: 22.5, r: 3 }];
const PLATFORM_LANE = { id: "platform-lane", width: 3, points: [[1, SQUARE.z - SQUARE.r], [1, LINE_Z + 5]] };
const WEST_LANE = { id: "west-lane", width: 3, points: [[-24, 9.5], [SQUARE.x - SQUARE.r + 0.6, 3]] };
const EAST_LANE = { id: "east-lane", width: 3, points: [[SQUARE.x + SQUARE.r - 0.6, 1], [14, -1], [20.5, -5.5]] };

// The pigeonholes are the houses: a wall of cubbyholes blown up to two storeys, each waiting for something.
// The houses: brick lineside huts, each with its pigeonhole board by the door, full of what it is waiting for.
const hut = (id, x, z, ry, colorway) => ({ id, asset: "lineside-hut-2b43ff", x, z, ry, params: { colorway, door: 0.4, gableWindow: true, wear: 0.2 }, standIn: { w: 4, h: 5.9, d: 4, wall: PAPER, roof: TICKET, shape: "shop" } });
const pigeonholes = (x, z, ry, colorway) => ({ kind: "crate", asset: "pigeonhole-key-wall-7e7a35", x, z, ry, height: 2.2, solid: 0.3, params: { colorway, keys: "scattered", rows: 4 } });

const PLACE = {
  id: "x-countryside-railway-terrain-421c5b",
  setting: "inland",
  half: 36,
  walkHalf: 32,
  ground: DOWNS,
  coast: COAST,
  lagoon: { colour: "#5FB8E6", lobes: [] },
  shoreMargin: 0.7,
  shorePath: [],
  citizenRadius: 0.42,
  gates: GATES,
  spawnInset: 23.5,
  fence: { asset: "lineside-fence-run-3a64f5", inset: 33, length: 4, gap: 6, params: {} },
  streets: [COUNTER_STREET, PLATFORM_LANE, WEST_LANE, EAST_LANE],

  // The Mountain of Umbrellas at the viaduct's end: every umbrella ever left on a train (the owner's model).
  landmark: landmarkFrom("own-umbrella-mountain", { x: 24, z: -6, ry: 0, params: { colorway: "every-colour" }, colour: UMBRELLA }),

  buildings: [
    // The business: the Counter, where you claim things. The ticket window, with the giant bell beside it.
    {
      id: "kiosk",
      asset: "ticket-office-window-516c59",
      x: 5.5,
      z: 8,
      ry: 180,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "chocolate", hatch: 1, door: 0.3, signBoard: true, wear: 0.3 },
      standIn: { w: 1.92, h: 2.51, d: 1.15, wall: PAPER, roof: TICKET, shape: "kiosk" },
    },
    // The Clerk of Found Things' office: the old station building, its hall full of shelves.
    { id: "office", asset: "lineside-hut-2b43ff", x: -15, z: -3, ry: 90, params: { colorway: "buff-brick", door: 0.6, gableWindow: true, chimneyHeight: 1, wear: 0.2 }, standIn: { w: 4, h: 5.9, d: 4, wall: PAPER, roof: TICKET, shape: "shop" } },
    { id: "water-tower", asset: "water-tower-dd6200", x: -20, z: -8, ry: 90, params: { colorway: "green-tank", form: "tank-house", wear: 0.3 }, standIn: { w: 3.9, h: 7.9, d: 4, wall: PAPER, roof: TICKET, shape: "tower" } },
    hut("home-1", -5, 12.5, 90, "red-brick"),
    hut("home-2", 5, 14, 270, "cream-brown"),
    hut("home-3", -5, 19, 90, "buff-brick"),
    hut("home-4", 13.5, 5, 250, "blue-brick"),
  ],

  features: [{ id: "green", ...SQUARE, colour: CHALK }],
  patches: [],

  props: [
    // Each house's pigeonhole board, by its door on the Counter.
    pigeonholes(-2.6, 10.2, 90, "oak-baize"),
    pigeonholes(2.6, 11.2, 270, "cherry-bordeaux"),
    pigeonholes(-2.6, 21.8, 90, "walnut-charcoal"),
    pigeonholes(11, 7.8, 250, "oak-baize"),
    // The railway across the north, the platform and its canopy, the Last Train that never quite leaves.
    ...[-22, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18].map((x) => ({ kind: "decor", asset: "straight-track-d4cf38", x, z: LINE_Z, ry: 90, width: 4, r: 0.1, params: { colorway: "limestone", wear: 0.3 } })),
    { kind: "crate", asset: "buffer-stop-4871fc", x: -24, z: LINE_Z, ry: 90, width: 3, solid: 1, params: { colorway: "company-green", style: "timber-baulk" } },
    ...[-6.8, -2.4, 2, 6.4].map((x, i, all) => ({ kind: "crate", asset: "platform-run-3738d0", x, z: LINE_Z + 3.4, ry: 0, width: 4.4, solid: 1.6, params: { colorway: "buff-brick", piece: i === 0 ? "ramp" : i === all.length - 1 ? "ramp-reversed" : "straight", backWall: false } })),
    ...[-2.4, 2].map((x) => ({ kind: "decor", asset: "platform-canopy-run-bc2275", x, z: LINE_Z + 3.6, ry: 0, width: 4, r: 0.3, params: { colorway: "cream-brown", piece: "straight", valance: "dagger" } })),
    { kind: "crate", asset: "passenger-carriage-de9d58", x: -4, z: LINE_Z, ry: 90, height: 3.6, solid: 1.4, params: { colorway: "maroon-cream", era: "maroon-cream", wear: 0.2 } },
    { kind: "crate", asset: "tender-steam-locomotive-8e2a82", x: 11.5, z: LINE_Z, ry: 90, height: 3.8, solid: 1.4, params: { colorway: "deep-green", livery: "deep-green", firebox: "belpaire" } },
    { kind: "sign", asset: "a-running-in-board-e66b1e", x: -6, z: LINE_Z + 5.4, ry: 0, width: 4, solid: 0.3, params: { colorway: "chocolate" } },
    ...[-4, 3.4].map((x) => ({ kind: "bench", asset: "station-bench-5f56b4", x, z: LINE_Z + 5.4, ry: 180, width: 1.6, solid: 0.6, params: { colorway: "brown-cream", back: "name-board" } })),
    // The viaduct over the cutting, carrying the line out east to the umbrellas.
    { kind: "crate", asset: "stone-viaduct-span-0bd731", x: 23, z: LINE_Z, ry: 90, height: 3.2, solid: 2.4, params: { colorway: "limestone", piece: "end", bays: 2, wear: 0.3 } },
    // Umbrellas that have rolled off the Mountain: open, half-open, furled and one blown inside out.
    ...[
      [17.5, -1.2, "open", "pillar-red", 3.2],
      [29.6, -1.6, "half", "cab-yellow", 3],
      [30.2, -9.6, "inverted", "two-tone", 3.4],
      [19, -10.8, "closed", "city-black", 3.6],
      [24.8, 0.6, "closed", "umbrella-blue", 3.2],
    ].map(([x, z, state, colorway, height], i) => ({ kind: "parasol", giant: true, asset: "own-rain-umbrella", x, z, ry: i * 71, height, solid: state === "closed" ? 0.3 : 0.5, params: { state, colorway } })),
    // Lost things, blown up: a glove still waiting for its other half, a bowler on the luggage, tags on the boards.
    { kind: "crate", giant: true, asset: "own-lost-glove", x: 2.6, z: 18, ry: 200, width: 1.6, solid: 0.6, params: { style: "knitted", hand: "left", colorway: "cranberry" } },
    { kind: "crate", giant: true, asset: "own-lost-hat", x: -4.6, z: -3.6, ry: 30, width: 1.8, solid: 0.8, params: { style: "bowler", colorway: "charcoal" } },
    ...[[-2.3, 9.2, 90], [2.3, 10.2, 270], [-2.3, 20.8, 90]].map(([x, z, ry]) => ({ kind: "decor", asset: "own-luggage-tag", x, z, ry, height: 1.2, r: 0.2, params: { colorway: "manila" } })),
    // And at their own size, left about: gloves on the benches, a hat on a barrow, an umbrella by the bench.
    ...[[-4.4, LINE_Z + 5.4, "right", "navy-leather"], [3.8, LINE_Z + 5.4, "left", "moss"]].map(([x, z, hand, colorway]) => ({ kind: "decor", asset: "own-lost-glove", x, z, ry: 40, width: 0.25, r: 0.1, detail: true, params: { hand, colorway } })),
    { kind: "decor", asset: "own-lost-hat", x: -9.3, z: LINE_Z + 5.4, ry: 70, width: 0.32, r: 0.1, detail: true, params: { style: "flat-cap", colorway: "tweed-brown" } },
    { kind: "decor", asset: "own-rain-umbrella", x: -3.1, z: LINE_Z + 5.9, ry: 15, height: 0.9, r: 0.1, detail: true, params: { state: "closed", colorway: "city-black" } },
    // The square: a monument of unclaimed luggage on its north side (one trunk keeps humming), room to gather in front.
    { kind: "crate", giant: true, asset: "travelling-trunk-2616ab", x: SQUARE.x, z: SQUARE.z - 3, ry: 15, height: 2.4, solid: 1.3, params: { colorway: "tan", lid: "shut", straps: true, wear: 0.5 } },
    ...[
      [-2.2, -2.6, 70, "deep-green", 1.5],
      [2.6, -1.6, 200, "maroon", 1.6],
      [3.4, -3.6, 120, "royal-blue", 1.2],
      [-1, -0.9, 300, "black", 1.3],
    ].map(([dx, dz, ry, colorway, height]) => ({ kind: "crate", giant: true, asset: "travelling-trunk-2616ab", x: SQUARE.x + dx, z: SQUARE.z + dz, ry, height, solid: 0.7, params: { colorway, lid: "shut", straps: true, wear: 0.4 } })),
    // The game's lost golf balls: a ball bin the size of a shed, full.
    { kind: "crate", giant: true, asset: "ball-bin-3198fe", x: 8.5, z: -5.5, ry: 200, height: 3.2, solid: 1.6, params: { colorway: "varnished-timber", fill: 1 } },
    // The Counter's bell, blown up: ring it and the Clerk comes.
    { kind: "post", giant: true, asset: "brass-service-bell-5677fb", x: 7.8, z: 7.4, ry: 0, height: 1.3, solid: 0.7, params: { colorway: "antique-brass" } },
    // A garment bag the size of a door, hung on a coat rack the size of a tree.
    { kind: "post", giant: true, asset: "coat-rack-57bbbc", x: -7, z: -4.5, ry: 30, height: 5.5, solid: 0.6, params: { colorway: "oak-chrome", form: "hook-tree", occupancy: 1, hangers: 6 } },
    // The stacks: shelf runs in the open, lost things filed by the weather they were lost in.
    ...[14, 16.5, 19].flatMap((z) => [-13, -10.5].map((x) => ({ kind: "crate", asset: "library-shelf-run-570904", x, z, ry: 0, width: 2.4, solid: 0.5, detail: true, params: { colorway: "varnished-1975", piece: "run", doubleSided: true, shelves: 5 } }))),
    ...[[-15.5, 14], [-15.5, 17]].map(([x, z]) => ({ kind: "crate", asset: "wire-shelving-rack-799aec", x, z, ry: 90, width: 1.6, solid: 0.5, detail: true, params: { colorway: "brass", load: "tins" } })),
    ...[[-17, 12.5], [-17, 11]].map(([x, z]) => ({ kind: "crate", asset: "filing-cabinet-f8a251", x, z, ry: 90, height: 1.1, solid: 0.4, detail: true, params: { colorway: "sand-steel", drawers: 4 } })),
    // The Porter's barrows and the luggage carts, loaded, about the platform and the counter.
    ...[
      [-9.5, LINE_Z + 5.5, 90, "trunk"],
      [7.5, LINE_Z + 5.5, 270, "parcels"],
      [-3, 7, 0, "trunk"],
    ].map(([x, z, ry, load]) => ({ kind: "crate", asset: "platform-barrow-784665", x, z, ry, width: 1.4, solid: 0.6, detail: true, params: { colorway: "red-brown", load } })),
    ...[[8.5, 13, 270], [-9.5, 7.5, 70]].map(([x, z, ry]) => ({ kind: "crate", asset: "brass-luggage-cart-e9f20a", x, z, ry, width: 2, solid: 0.6, detail: true, params: { colorway: "emerald-salon", endPanels: "bars", hangingBar: true } })),
    ...[[2.6, 19.6, "sealed"], [3, 20.2, "open"], [3, 21, "splayed"], [9, 2.5, "sealed"]].map(([x, z, state]) => ({ kind: "crate", asset: "cardboard-delivery-box-59cc68", x, z, ry: 20, width: 0.9, solid: 0.3, detail: true, params: { colorway: "kraft-brown", state } })),
    ...[[-4.2, 0.6, 40], [6.6, -2.6, 300], [-2.4, 8.6, 10]].map(([x, z, ry]) => ({ kind: "crate", asset: "suitcase-6c392f", x, z, ry, width: 0.9, solid: 0.3, detail: true, params: { colorway: "ivory-green" } })),
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.6);
      return { kind: "sign", asset: "lineside-sign-post-7a08b9", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: {} };
    }),
  ],
  creatures: [],
  look: { surround: "#B9C78E", path: CHALK, wet: "#AEBB86" },
  onMap: true,
};

const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 7.2, z: 10, ry: 200 },
  { id: "greeter", role: "greeter", x: -0.8, z: 17.2, ry: 180 },
  { id: "custodian", role: "custodian", x: -7.5, z: 0, ry: 90 },
  { id: "local-1", role: "local", x: -1, z: LINE_Z + 5.6, ry: 180 },
  { id: "local-2", role: "local", x: -8, z: 17.5, ry: 90 },
  { id: "local-3", role: "local", x: 5.5, z: LINE_Z + 5.8, ry: 200 },
];
const KIT_CLOTHES = {
  "keeper-kiosk": { asset: "motel-clerk-950c39", params: {} },
  custodian: { asset: "station-master-1d6a0a", params: {} },
  "local-1": { asset: "porter-e4e566", params: {} },
  "local-3": { asset: "passenger-ac425a", params: {} },
};
// The body swaps to the province's clothes; the look they were dealt (age, figure, build, skin, hair, or `dealt`:
// the knobs that body has) stays.
function inKitClothes(resident) {
  const wear = KIT_CLOTHES[resident.id];
  if (!wear) return resident;
  const kept = Object.fromEntries((wear.dealt || ["age", "figure", "build", "skin", "hair"]).filter((knob) => resident.params[knob] !== undefined).map((knob) => [knob, resident.params[knob]]));
  return { ...resident, asset: wear.asset, params: { ...wear.params, ...kept } };
}
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS).map(inKitClothes);

const SQUARE_OPEN = [{ x: SQUARE.x, z: SQUARE.z, r: SQUARE.r + 2 }];
const LINE_OPEN = [{ x: -1, z: LINE_Z + 2, r: 4 }, ...[-20, -12, -4, 4, 12, 20].map((x) => ({ x, z: LINE_Z + 1, r: 4.5 }))];
const UMBRELLAS_OPEN = [{ x: 24, z: -6, r: 7.5 }];
// The Counter: station lamps, coat racks with somebody's hat between them.
const STREET = streetFurniture({ ...PLACE, residents: RESIDENTS }, COUNTER_STREET, {
  lamp: { asset: "station-lamp-post-7d14dd", height: 3.8, params: { colorway: "brown-cream", post: "cast-iron" } },
  spacing: 7,
  treeSpacing: 4,
  keep: [...SQUARE_OPEN, ...GATE_OPEN],
  tree: (spot, i) => ({ kind: "post", asset: "coat-rack-57bbbc", ry: (i * 61) % 360, height: 2, solid: 0.3, params: { colorway: i % 2 ? "oak-chrome" : "graphite-felt", form: "hook-tree", occupancy: 0.8, hangers: 3 } }),
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...STREET], residents: RESIDENTS };

// Lineside planting: buddleia in the cuttings, ash trees, cow parsley gone over (it is September).
const GREENS = greenery(FIXED, {
  seed: "lost-property",
  keep: [...SQUARE_OPEN, ...LINE_OPEN, ...UMBRELLAS_OPEN],
  trees: {
    count: 12,
    make: (spot, rng, i) =>
      i % 3 === 2
        ? { kind: "bush", asset: "lineside-buddleia-36cd9a", height: round(2.4 + rng() * 0.6), solid: 0.6, params: { colorway: i % 2 ? "lineside-purple" : "white-profusion", bloom: 0.7 } }
        : { kind: "bush", asset: "lineside-tree-97e02a", height: round(6 + rng() * 2), solid: 0.6, params: { colorway: "autumn", species: "ash" } },
  },
  low: {
    count: 26,
    make: (spot, rng) => ({ kind: "decor", asset: "lineside-cow-parsley-4a8bfd", height: round(1 + rng() * 0.3), r: 0.4, params: { colorway: "may-verge", season: "gone-over" } }),
  },
});

export const LOST_PROPERTY = { ...FIXED, props: [...FIXED.props, ...GREENS] };
