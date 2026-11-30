// Pink-Beak Atoll as a place you walk round: the first walkable district (docs/province-continuity.md, step 3).
// PURE DATA. No three.js: src/game/district-layout.js does the arithmetic, and the district's engine draws it.
//
// Condensed (owner, 2026-11-10): a small, busy seaside town rather than a wide beach. The island is a 27 m
// circle with a natural coastline (`coast`, src/game/coast.js) that bulges south for Main Street. The lagoon,
// its shore path and the four businesses are where they always were; everything else was pulled in round them.
// The Penny Arcade is on the north promenade, the Flamingo Tribunal on the north-west bank, the Lagoon Kiosk on
// the east shore, the Lifeguard Tower over the south-east beach. Beach huts line the north-east shore, their doors
// to the lagoon, and one has wandered off to the west. Main Street curves along the south of the lagoon with whitewashed homes either
// side, bougainvillea up their walls, lamps and bunting across the street. Palms and greenery fill the dunes.
//
//                    north gate
//        Tribunal   Penny Arcade      huts
//                  (  lagoon  )   Lagoon Kiosk   east gate
//   west gate     (         )        Big Chair
//      hut          home  home        Lifeguard Tower
//     ice cream ==== Main Street ====  beach, loungers
//         home    home    | home     sandcastle, ball
//                     south gate
//
// The camera looks north from the south, so the tall things stand north of east-west, as in Puttington.
//
// SCALE: one unit is one metre, at life size, as in Puttington: the citizen is a person and walks. The map
// draws the Atoll at MAP_SCALE (2x); the district is entered through a gate, never seen beside the map, so
// the two scales never meet on screen.
//
// MODELS: Polyfork, all of them, with their real sizes and knobs in tests/fixtures/district-catalogue.json
// (`standIn` is the real size, so the footprint is right before the model arrives). Since 2026-11-10 the
// district and the map share models on purpose (owner: the map should look like the district), so the palms
// and beach things are the same models the holes and the map use. Homes are the Mediterranean kit's cube
// house, the street and beach things are the Coast and Boardwalk kit's, the palms and ferns Pirate Cove's.
// The giant flamingo float on the lagoon is drawn from primitives (src/game/seaside-follies.js) until Polyfork's flamingo
// pool float arrives in its place (src/game/folly-models.js).
//
// LOOK: silly seaside (docs/province-lookdev.md): candy-pink paths, more water (shallows, surf, tide pools),
// white homes with bright doors and flowers, and a few beach things blown up to giant size for fun.
//
// Positions are `x`/`z` metres from the middle of the district (north is -z). `ry` is the way an item's front
// faces, in degrees clockwise from north (0 north, 90 east, 180 south).
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint, insideCoast } from "@/game/coast";
import { scatterIn } from "@/game/dressing";
import { ahead, slimKeepOut, streetFurniture } from "@/game/district-dressing";
import { signaturePieces } from "@/game/district-preview";

const { INK, PAPER, GOLD, POP, BLUSH, MINT, SKY } = TOWN_TINTS;
const SAND = "#E9D49A";
const LAGOON = "#5FD3C6";
const LIMEWASH = "#F4F1EA";
const round = (v) => Math.round(v * 100) / 100;

// The coastline: a 27 m circle, bulging south for Main Street. The fence stands `fenceInset` in from the water,
// a visitor arrives `spawnInset` in, and a citizen keeps `walkInset` in.
const COAST = {
  radius: 27,
  bumps: [
    { at: 180, amp: 5, width: 40 },
    { at: 300, amp: -1, width: 35 },
    { at: 75, amp: 3, width: 30 },
    { at: 225, amp: 1.5, width: 25 },
    { at: 20, amp: -1, width: 30 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

// One gate on each side. `side` and `offset` say which way the road comes in; `at` is the bearing where it
// meets the coastline. The north gate's path runs further in, so a visitor arrives on the promenade.
const GATES = [
  { side: "north", offset: 3.5, at: 7, spawnInset: 8 },
  { side: "east", offset: 3.5, at: 97 },
  { side: "south", offset: 7.5, at: 165 },
  { side: "west", offset: -0.5, at: 269 },
];

const MAIN_STREET = { id: "main-street", width: 3.2, points: [[-19, 11], [-12, 16.5], [-4, 18.5], [4, 18.5], [9, 16.5]] };

// The homes: Polyfork's cube house, whitewashed, its door and shutters in the four village colours. Two face
// the street from the lagoon side, three from the south; all single storey, as in Puttington.
const DOORS = ["aegean-blue", "ochre-yellow", "island-green", "oxblood-red"];
const HOME_SPOTS = [
  // id, x, z, ry, storeys (more than one changes the model's height from the catalogue's, so the test says no)
  ["home-1", -13, 22, 20, 1],
  ["home-2", -6.5, 23.5, 0, 1],
  ["home-3", 0, 23.8, 355, 1],
  ["home-4", -2.5, 13.2, 180, 1],
  ["home-5", 4, 12.8, 180, 1],
];
const HOMES = HOME_SPOTS.map(([id, x, z, ry, storeys], i) => ({
  id,
  asset: "cube-house-module-a9b8e8",
  x,
  z,
  ry,
  params: { colorway: DOORS[i % DOORS.length], storeys, sideWindow: "both", roof: "terrace", whitewash: 0.15, shutters: 1 },
  standIn: { w: 4, h: 3 * storeys, d: 4, wall: LIMEWASH, roof: SKY, shape: "shop" },
}));

const PLACE = {
  id: "pink-beak-atoll",
  // The furthest the coast comes from the middle, rounded up: the ground the district stands in.
  half: 33,
  // How far from the middle a citizen may walk in x or z at most; the coastline (`coast.walkInset`) decides.
  walkHalf: 30,
  ground: SAND,
  coast: COAST,
  // The lagoon is the union of these overlapping pools of water. A citizen keeps `shoreMargin` metres
  // further off than the water itself: its wet edge.
  lagoon: {
    colour: LAGOON,
    lobes: [
      { x: -5, z: -3, r: 7.5 },
      { x: 3, z: -6, r: 5.5 },
      { x: -9, z: 4, r: 4.5 },
    ],
  },
  shoreMargin: 0.9,
  citizenRadius: 0.42,

  // The shore path, in order round the lagoon: a walk that would cross the water goes along it instead.
  // Every straight stretch between two neighbours stays clear of the wet edge (tests/district.test.js).
  shorePath: [
    [-5, -12.6],
    [3, -13.6],
    [8, -12.6],
    [10.2, -9],
    [10.2, -2],
    [4, 4.5],
    [-2.5, 7.8],
    [-9.5, 11.5],
    [-14, 10],
    [-15.6, 5.5],
    [-15.2, -3],
    [-12, -10.5],
  ],

  gates: GATES,
  // On a coastline the gates and fence follow `coast`; `spawnInset` and the fence's `inset` are the square edge's
  // numbers, and `inset` is kept as the furthest the fence reaches in x or z (the outer bound the tests check).
  spawnInset: 23.5,
  fence: { asset: "dune-fence-run-120153", inset: 31, length: 4, gap: 6, params: { colorway: "salt-silver", piece: "straight" } },

  // The streets: paved bands a visitor walks along (drawn in `look.path`).
  streets: [MAIN_STREET],

  // The businesses. `label` is the sign (src/lib/strings.js); a building without one is scenery. Each faces
  // the water, more or less. `keeper` is each business's keeper.
  buildings: [
    {
      id: "tribunal",
      // The Flamingo Tribunal sits in a seafront shelter. It is the only covered seating on the Atoll.
      asset: "promenade-shelter-788f46",
      x: -16,
      z: -11,
      ry: 125,
      label: "atollTribunal",
      keeper: "tribunal-clerk",
      params: { colorway: "promenade", piece: "single", tide: 0, weather: 0, frame: POP, boards: PAPER, bench: INK },
      standIn: { w: 4, h: 2.4, d: 1.98, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    {
      id: "arcade",
      asset: "amusement-arcade-front-e1caee",
      x: -6,
      z: -17,
      ry: 180,
      label: "atollArcade",
      keeper: "arcade-attendant",
      params: { colorway: "rock-candy", parapet: "crested", booth: "right", gameLeft: "hook-a-duck", gameRight: "tin-can-alley", tide: 0, weather: 0, band: POP, sign: PAPER },
      standIn: { w: 8, h: 4.5, d: 4, wall: BLUSH, roof: POP, shape: "shop" },
    },
    {
      id: "kiosk",
      asset: "beach-cafe-kiosk-9e8f6d",
      x: 14,
      z: -6,
      ry: -90,
      label: "atollKiosk",
      keeper: "kiosk-keeper",
      params: { colorway: "sorbet", awning: "out", tide: 0, weather: 0, stripeA: POP, stripeB: PAPER, accent: GOLD },
      standIn: { w: 4, h: 3.46, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
    },
    {
      id: "lookout",
      asset: "lifeguard-tower-183c37",
      x: 18,
      z: 9,
      ry: 120,
      label: "atollLookout",
      keeper: "lifeguard",
      params: { colorway: "sea-glass", tide: 0, weather: 0, accent: POP },
      standIn: { w: 4, h: 6.16, d: 4, wall: MINT, roof: POP, shape: "tower" },
    },
    // Beach huts in the four colours the kit comes in: three along the north-east shore, and one that wandered
    // off to the west beach. Each hut's understudy wears its colourway.
    ...[
      [21, -9.5, 265, "coral", "#FF9E8A", POP],
      [15.5, -14.5, 235, "mint", MINT, GOLD],
      [9, -17.5, 205, "sky", SKY, POP],
      [-19.5, 8, 70, "buttermilk", "#FFE9A8", SKY],
    ].map(([x, z, ry, colorway, wall, roof]) => ({
      id: `hut-${colorway}`,
      asset: "beach-hut-fc7649",
      x,
      z,
      ry,
      // Bright roofs, so the huts read from the road and from across the lagoon.
      params: { colorway, tide: 0, weather: 0.2, stairs: true, roof },
      standIn: { w: 4, h: 4.93, d: 4.91, wall, roof, shape: "shop" },
    })),
    // The ice cream cart at the west end of Main Street, strawberry.
    {
      id: "ice-cream-cart",
      asset: "ice-cream-kiosk-on-40a568",
      x: -17.5,
      z: 16.5,
      ry: 45,
      params: { colorway: "strawberry", tide: 0, weather: 0, hatch: 1 },
      standIn: { w: 1.99, h: 2.84, d: 4, wall: BLUSH, roof: PAPER, shape: "kiosk" },
    },
    ...HOMES,
  ],

  // Furniture and dressing. `solid` is the radius a citizen walks round. `detail: true` is left out on phones.
  // `lift` (metres) floats a prop above the sand, on foot and on the map; a lifted prop takes no `solid`.
  // `height` (or `width`) is the size the model is drawn at: a few beach things are blown up well past life
  // size on purpose (the giant beach ball, bucket, sandcastle, parasols and the Big Chair).
  props: [
    // Benches, each looking at the water, back from the shore path.
    ...[
      [4.6, -15.5, 180],
      [-17.5, 2.5, 90],
      [-7.5, 12.5, 0],
      [15.2, 3, -90],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "back-to-back-promenade-8c153b", x, z, ry, width: 2, solid: 1, params: { colorway: "promenade-blue", plinth: false, tide: 0 } })),
    // Lifebuoys on the wet sand at the water's edge, where nobody walks.
    ...[
      [-5, -11, 180],
      [3, -12, 180],
      [-14, 4, 90],
      [8.6, -3.6, -65],
    ].map(([x, z, ry]) => ({ kind: "post", asset: "lifebuoy-on-a-post-57421b", x, z, ry, solid: 0.4, params: { colorway: "silvered", red: POP, tide: 0 } })),
    // The lifeguard's flag, by the tower.
    { kind: "post", asset: "beach-flag-pole-2bf334", x: 21, z: 12.5, height: 6, solid: 0.4, params: { colorway: "white-paint", flag: "lifeguard", flagRed: POP, flagYellow: GOLD } },
    // A signpost beside every gate's path, where it comes off the dunes onto the open sand, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      const side = ahead(gate.at + 90, 2.5);
      return { kind: "sign", asset: "seafront-wayfinding-post-67fc84", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.4, params: { colorway: "promenade-white", pointing: "split", tide: 0 } };
    }),
    // The south-east beach: loungers, towels and three giant parasols.
    ...[
      [8.5, 9.5, -35],
      [11.8, 9, -15],
      [14.5, 14, -60],
    ].map(([x, z, ry]) => ({ kind: "lounger", asset: "sun-lounger-2b2603", x, z, ry, solid: 0.9, params: { colorway: "shell-pink", stripe: POP, tide: 0 } })),
    { kind: "decor", asset: "beach-towel-adb6c0", x: 9.5, z: 13.5, ry: 12, params: { colorway: "sea-glass", design: "stripes", stripe: POP } },
    { kind: "decor", asset: "beach-towel-adb6c0", x: 12.8, z: 16.8, ry: -10, params: { colorway: "harbour-blue", design: "cabana", stripe: SKY } },
    ...[
      [10.2, 11.5, 4.6, POP, PAPER, GOLD],
      [16, 16.5, 4.2, GOLD, POP, SKY],
      [13.2, -2.8, 4, SKY, PAPER, POP],
    ].map(([x, z, height, canvasA, canvasB, canvasC]) => ({ kind: "parasol", asset: "beach-parasol-fd4530", x, z, height, solid: 0.35, params: { colorway: "seaside-pastel", open: 1, canvasA, canvasB, canvasC } })),
    // The giants: a beach ball the size of a car, a bucket and spade you could sit in, a sandcastle with a
    // flag on it taller than the architect, and the Big Chair by the kiosk, for someone very tall.
    { kind: "ball", asset: "beach-ball-4b2a9b", x: 8, z: 21.2, ry: 30, height: 2.4, solid: 1.25, params: { colorway: "sherbet", firmness: 1, panelMint: MINT, panelCream: PAPER, panelSky: SKY, panelApricot: GOLD, panelSage: "#12B886", panelRose: POP, capWhite: PAPER } },
    { kind: "tub", asset: "beach-bucket-dc52dd", x: 16.5, z: 19.5, ry: -30, height: 1.7, solid: 1, params: { colorway: "candy", contents: "sand", spade: true, body: POP, band: GOLD } },
    { kind: "tub", asset: "sandcastle-ddc562", x: 13.5, z: 19.5, ry: 200, height: 2.2, solid: 1.4, params: { colorway: "golden-beach", build: 1, flag: POP } },
    { kind: "chair", asset: "striped-deck-chair-70b506", x: 19.5, z: -3.5, ry: 90, height: 3.4, solid: 1.3, params: { colorway: "shell-pink", stripes: 1, canvasDark: POP, canvasLight: PAPER } },
    // By the west gate, the fishing gear, and a dinghy pulled up on the west beach.
    { kind: "crate", asset: "lobster-pot-stack-d870f0", x: -20.5, z: -6.5, ry: 30, solid: 0.5, params: { colorway: "green-nylon" } },
    { kind: "boat", asset: "rowing-dinghy-022673", x: -21, z: 13.5, ry: 20, solid: 1.3, params: { colorway: "salmon" } },
    // The lifeguard's boards, laid on the sand by the tower, and a kayak beside the huts.
    { kind: "decor", asset: "rescue-and-paddle-board-79a2a0", x: 21.5, z: 6.5, ry: 10, params: { colorway: "candy", board: "rescue" } },
    { kind: "decor", asset: "rescue-and-paddle-board-79a2a0", x: 22.8, z: 7.2, ry: 18, params: { colorway: "surf-club", board: "paddle" } },
    { kind: "boat", asset: "sea-kayak-97b592", x: 12.5, z: -20.8, ry: 100, solid: 1.2, params: { colorway: "coral", hull: POP } },
    // Rock pools on the sand.
    { kind: "decor", asset: "rock-pool-937f01", x: -17, z: -16, ry: 40, params: { colorway: "chalk", anemone: BLUSH } },
    { kind: "decor", asset: "rock-pool-937f01", x: 19.5, z: -17.5, params: { colorway: "sandstone", anemone: POP } },
    // Shells on the beach, gulls who were here first and crabs on the wet sand.
    { kind: "decor", asset: "shell-scatter-6d36b7", x: 11, z: 18.5, ry: 20, detail: true, params: { colorway: "lilac", count: "26" } },
    { kind: "decor", asset: "shell-scatter-6d36b7", x: -18.5, z: 3, ry: 120, detail: true, params: { colorway: "tideline", count: "14" } },
    ...[
      [-1, -11.8, 200],
      [-3, 9.5, 20],
      [18.4, 2.6, 270],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "herring-gull-55c3da", x, z, ry, detail: true })),
    ...[
      [2, -11.6, 30],
      [-14.8, 7.6, 120],
      [9.4, -1.5, 260],
      [-1.5, 6.8, 200],
    ].map(([x, z, ry]) => ({ kind: "decor", asset: "shore-crab-6889f5", x, z, ry, height: 0.3, detail: true, params: { shell: POP, claw: "#FF6F61", size: 1.4 } })),
  ],

  // --- The silly-seaside look (docs/province-lookdev.md) ----------------------------------------------------
  // Colours the ground is drawn in: a candy-pink shore path, pale shallows round every pool, and surf.
  look: { path: "#FFC2D3", shallows: "#A6EDE3", foam: "#FFFFFF", flamingo: "#FF8FB1" },
  // Puddles the tide left on the sand: ankle-deep, drawn only. A citizen paddles straight through them.
  tidePools: [
    { x: -20, z: 9.5, r: 1.3 },
    { x: 18.5, z: -16, r: 1.2 },
    { x: 6.5, z: -20.5, r: 1.1 },
  ],
  // Follies: drawn from primitives (src/game/seaside-follies.js), then swapped for a model where one exists
  // (src/game/folly-models.js: the flamingo float is Polyfork's flamingo pool float). Only the giant flamingo float is
  // left: it rides the lagoon and bobs.
  follies: [{ id: "flamingo-float", kind: "flamingo-float", x: -9.5, z: 4.6, ry: 40, scale: 0.55, pink: "#FFB3C9", bob: { amp: 0.08, speed: 0.5 } }],

  // On the map the Atoll is drawn as itself (owner, 2026-11-10): this district is the province's place there,
  // with the same models, instead of Polyfork's Pirate Cove kit (src/game/overworld/district-place.js).
  onMap: true,
  // The landmark's pond on the map still takes the lagoon's colour and a pink kerb, and with no CDN the
  // landmark is the district's own flamingo float. No miniature is drawn round it any more: the whole
  // district is on the map (src/game/overworld/roadside.js).
  preview: {
    kerb: "#FF8FB1",
    lagoon: LAGOON,
    scale: 0.6,
    landmarkStandIn: "flamingo-float",
    signature: [],
  },

  // The landmark: the map's flamingo float, afloat in the lagoon's biggest pool and bobbing, as on the map.
  // Until the model arrives it is the district's own flamingo float folly (src/game/seaside-follies.js).
  landmark: landmarkFrom("flamingo-pool-float-be0902", { x: -5.5, z: -3.5, ry: 150, params: { colorway: "hot-pink" }, colour: "#FF8FB1", floats: true }),

  // Named places: { id, x, z, r }. Stable ids, as for buildings and residents: never rename one.
  features: [
    // The lagoon, the Atoll's water (its pools are `lagoon.lobes`).
    { id: "lagoon", x: -4, z: -2.5, r: 11 },
    // The south-east beach, among the loungers: where the Atoll gathers. (Its id is older than the beach's move.)
    { id: "south-beach", x: 12, z: 13.5, r: 5.5 },
  ],
  creatures: [],

  // Who is about: where each stands and what they wear. Who they are and what they say is the people
  // registry's (src/people/registry.js, key local:pink-beak-atoll:<id>; words in src/people/cast.js).
  // `role` (and `building` for a keeper) is the story-roles contract's (src/lib/story-roles.js). `walk` is how
  // they go about their day (src/game/district-walkers.js): keepers potter by their business, the rest roam,
  // unless it says otherwise.
  residents: [
    { id: "swimmer", role: "local", walk: "stay", asset: "swimmer-in-a-wetsuit-9fca8f", x: 6, z: -1.2, ry: -120, params: { suitAccent: POP } },
    { id: "lifeguard", role: "keeper", building: "lookout", asset: "lifeguard-321302", x: 16, z: 12.5, ry: -90, params: { shirt: POP } },
    // The founding cast (docs/founding-casts.md). Appended, never inserted.
    // Bodies are pool bodies, each built adult.
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "tribunal-clerk", role: "keeper", building: "tribunal", asset: "professor-14dc4d", x: -14.5, z: -8, ry: 125, params: { age: "adult", coat: INK, build: 1.02, skin: "#8A5A3C" } },
    { id: "arcade-attendant", role: "keeper", building: "arcade", asset: "stage-magician-2ecd48", x: -8, z: -13, ry: 180, params: { age: "adult", colorway: "claret" } },
    // Their own face and build (the owner, 2026-11-24, with their own portraits): no longer the twin of the person who
    // shares their body (src/rpg/portraits.js).
    { id: "kiosk-keeper", role: "keeper", building: "kiosk", asset: "barista-505240", x: 11, z: -9.5, ry: -90, params: { age: "adult", apron: BLUSH, build: 1.02, skin: "#6B4430", expression: "warm" } },
    { id: "beach-warden", role: "greeter", asset: "holidaymaker-in-a-sun-2ba5e5", x: 11, z: 13, ry: 180, params: { age: "adult", shirt: GOLD } },
    { id: "flamingo-registrar", role: "custodian", asset: "suburban-resident-a9db9c", x: -19, z: -6.5, ry: 100, params: { age: "adult", shirt: "#FF8FB1" } },
    { id: "sandcastle-architect", role: "local", walk: "potter", asset: "cafe-customer-ca7e8e", x: 11.3, z: 19.8, ry: 90, params: { age: "adult", coat: POP } },
  ],
};

// --- Generated from the layout above, the same on every device ----------------------------------------------

// Each home's flowers: bougainvillea up its right-hand wall and a pot of basil either side of the door.
const BRACTS = ["magenta", "coral", "violet", "crimson"];
function homeFlowers(home, i) {
  const side = ahead(home.ry + 90, 2.25);
  const front = ahead(home.ry, 2.35);
  const across = ahead(home.ry + 90, 1.3);
  return [
    { kind: "decor", asset: "bougainvillea-cb4728", x: round(home.x + side.x), z: round(home.z + side.z), ry: (home.ry + 90) % 360, width: 3.4, params: { colorway: BRACTS[i % BRACTS.length], spread: "full", bloom: 1, variation: "abc"[i % 3] } },
    ...[-1, 1].map((s) => ({ kind: "decor", asset: "basil-pot-125949", x: round(home.x + front.x + across.x * s), z: round(home.z + front.z + across.z * s), ry: home.ry, height: 0.75, detail: true, params: { colorway: "aegean-band", growth: 1 } })),
  ];
}

// Main Street: lamps on both verges, at least 6.5 m apart on a side, wherever the homes leave a gap; bunting
// strung across the street from each lamp on the lagoon side to the nearest lamp opposite (3.5 to 6 m off, the
// lengths Polyfork's run is made in); and a palm in every other gap, so the street is lined with them.
const LAMP = { asset: "seafront-lamp-post-28bada", height: 4, params: { colorway: "duck-egg", panes: "six", column: SKY, base: PAPER } };
const BUNTING = { asset: "bunting-run-2ac207", at: 3.35, sag: 0.8, params: { colorway: "fete-warm", piece: "straight" } };
const FLOWERS = HOMES.flatMap(homeFlowers);
// The south-east beach is left open for the gathering.
const BEACH_OPEN = [{ x: 12, z: 13.5, r: 2.5 }];
// The way in from the east gate is left clear of greenery (paths review, owner 2026-11-25).
const EAST_WAY = [
  { x: 19.6, z: 1.4, r: 1.7 },
  { x: 16.2, z: 0.1, r: 1.7 },
  { x: 13, z: -1.1, r: 1.7 },
];
const STREET = streetFurniture(PLACE, MAIN_STREET, {
  lamp: LAMP,
  bunting: BUNTING,
  keep: BEACH_OPEN,
  tree: (spot, i) => ({ kind: "palm", asset: "palm-tree-a307da", ry: (i * 67) % 360, height: 7 + (i % 3) * 0.6, solid: 0.35, params: { colorway: "cove-palm", windLean: 0.2, coconuts: 1 } }),
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...FLOWERS, ...STREET] };

// Palms first, tall and a little too tall, in the dunes, round the lagoon and beside the buildings; then the
// low greenery between them. Out in the dunes, between the citizens' walk and the fence, is fair game.
const inDunes = (spot, r) => insideCoast(COAST, spot, COAST.fenceInset + 0.6 + r);
const PALM_GREENS = ["cove-palm", "jungle-shade", "cove-palm", "sun-bleached"];
const PALMS = scatterIn({
  seed: "pink-beak-atoll:palms",
  count: 30,
  half: 31,
  step: 2.2,
  gap: 1.6,
  keepOut: slimKeepOut(FIXED, [...BEACH_OPEN, ...EAST_WAY]),
  inside: inDunes,
  make: (spot, rng, i) => {
    const tall = rng() < 0.75;
    return tall
      ? { kind: "palm", asset: "palm-tree-a307da", height: round(6.5 + rng() * 3.5), solid: 0.35, params: { colorway: PALM_GREENS[i % PALM_GREENS.length], windLean: round(0.2 + rng() * 0.6), coconuts: 1 } }
      : { kind: "palm", asset: "palm-sapling-ef7ae4", height: round(2 + rng()), solid: 0.4, params: { colorway: "cove-palm" } };
  },
});
const LOW_GREENS = scatterIn({
  seed: "pink-beak-atoll:greens",
  count: 44,
  half: 31,
  step: 1.8,
  gap: 0.25,
  keepOut: [...slimKeepOut(FIXED, [...BEACH_OPEN, ...EAST_WAY]), ...PALMS.map((p) => ({ x: p.x, z: p.z, r: 0.5 }))],
  inside: inDunes,
  make: (spot, rng, i) => {
    const pick = i % 6;
    if (pick === 0) return { kind: "bush", asset: "tamarisk-bush-ba4337", height: round(1.6 + rng() * 0.6), solid: 0.9, params: { colorway: "high-summer", blossom: BLUSH } };
    if (pick === 1 || pick === 4) return { kind: "decor", asset: "tropical-fern-bush-c70147", height: round(0.9 + rng() * 0.5), r: 0.6, params: { colorway: pick === 1 ? "cove-fern" : "new-growth" } };
    if (pick === 2) return { kind: "decor", asset: "sea-holly-clump-ce3bc6", height: 0.6, r: 0.4, detail: true, params: { colorway: "high-summer" } };
    return { kind: "decor", asset: "marram-grass-tuft-8c7a99", height: 0.9, r: 0.4, detail: true, params: { colorway: "high-summer" } };
  },
});

const DRESSED = { ...FIXED, props: [...FIXED.props, ...PALMS, ...LOW_GREENS] };

export const ATOLL = { ...DRESSED, preview: { ...PLACE.preview, pieces: signaturePieces(DRESSED, PLACE.preview.signature) } };
