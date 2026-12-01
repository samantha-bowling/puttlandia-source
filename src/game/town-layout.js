// Puttington: the capital's town square, where a player lands before heading out to the provinces.
// PURE DATA plus the arithmetic that places things. No three.js: the engine (town.js) draws what this says.
//
// It is dressed like the key art behind the main menu ("The Grand Old Hole", src/game/keyart-layout.js):
// the same palette, globe lamps, bunting and balloons, a pink dinosaur nobody
// remembers commissioning, and citizens going about their day. The difference is that this is a place
// you use, so the businesses stand round one ring with their doors on the paving.
//
// The square, seen from above (north is -z, the camera looks north from the south):
//
//                         Records Office
//             Pro Shop          |          Post Office
//                    \     [ fountain ]     /
//        Clubhouse --       benches        -- Workshop
//                    /                      \
//             Gazette         |  Booth      Garage
//                        road south
//
// Nothing big stands south of east-west: that side of the square is between the camera and the citizen.
//
// Units are metres. Polyfork models are real-world scale and the citizen is a person, so nothing here is
// shrunk the way a mini-golf course is: a building is only scaled down if it is too wide for its plot.
//
// To change which model plays a building, a bench or a tree, edit the `asset` ids here. Find ids with
// GET https://polyfork.dev/api/assets?q=<words> and an asset's knobs with
// GET https://polyfork.dev/cdn/<id>-params.json. Every building and street prop has a stand-in drawn from
// primitives, shown until the model arrives and kept if the CDN cannot be reached; keep that when adding
// things. Pure decoration (`kind: "decor"`) has none: it simply appears when it arrives.
//
// `tint: { knob: "wall" | "accent" | "flag" }` gives a knob today's province colour, as in the key art.

const DEG = Math.PI / 180;

// The game palette (tailwind.config.js), shared with the key art.
const INK = "#1F1B4D";
const PAPER = "#FFF8E7";
const GOLD = "#FFC533";
const POP = "#F0527A";
const BLUSH = "#FFD0DB";
const MINT = "#BDF0DC";
const TURF = "#12B886";
const SKY = "#5B8DEF";
const TEAL = "#2CC5B4";
const BENCH_GREEN = "#2F7D4F";
export const TOWN_TINTS = { INK, PAPER, GOLD, POP, BLUSH, MINT, TURF, SKY, TEAL, BENCH_GREEN };

// The lamps round the square, by bearing: between the doors, and a pair either side of the road.
const LAMP_BEARINGS = [-140, -100, -60, -20, 20, 60, 100, 140];
const LAMP_RADIUS = 10.65;
// Four metres, like the key art's lamp posts: tall enough that bunting tied under the globe clears a head.
const LAMP_HEIGHT = 4;

// A bearing is degrees clockwise from north, as on a compass.
export function bearingPoint(bearing, radius) {
  return { x: Math.sin(bearing * DEG) * radius, z: -Math.cos(bearing * DEG) * radius };
}

export const TOWN = {
  // The paved circle.
  plazaRadius: 11,
  // How far from the centre a citizen can walk: the paving, less a margin at its edge.
  walkRadius: 10.3,
  // The road south, out to the provinces. It starts inside the plaza and runs `length` beyond its edge.
  road: { halfWidth: 2.3, length: 6.5 },
  // Where a citizen stands when they arrive in town.
  spawn: { x: 0, z: 7.6 },
  // Room a walking citizen keeps from anything solid.
  citizenRadius: 0.42,
  // Building fronts stand this far beyond the edge of the paving.
  setback: 1.3,

  fountain: {
    asset: "campus-plaza-fountain-a0cab1",
    // The model is scaled to this width, so what the citizen walks round is what is drawn.
    radius: 2.3,
    params: { colorway: "honey-sandstone", stone: PAPER, trim: GOLD, water: "#6FD0C8" },
  },

  // Eight businesses round the ring, each at a `bearing`, front to the fountain. `door` is where the model's door
  // is along its front, in metres from the middle (+ to the right as you face it), measured on the model at its
  // fitted size; the building stands aside by that much so the door meets its path (owner, 2026-11-16).
  // `maxWidth` is the plot: a wider model is scaled down to fit (or `height`, for a small one, sets its size
  // outright). `standIn` is the understudy's size and colours, and the footprint used until the model has been
  // measured. `keeper` is who
  // minds the shop: a citizen from the approved pool (citizens.js) standing beside the door (`side` 1 is
  // clockwise of it). What they say is src/people/cast.js, by building id.
  buildings: [
    {
      id: "records",
      asset: "clock-tower-752081",
      bearing: 0,
      maxWidth: 7,
      label: "townRecords",
      params: { storeys: 3, tone: 0, field: PAPER, trim: GOLD, roof: POP, dial: PAPER, iron: INK, banner: POP },
      standIn: { w: 5, h: 10, d: 5, wall: PAPER, roof: POP, shape: "tower" },
      keeper: { id: "professor-14dc4d", side: 1 },
    },
    {
      id: "proshop",
      asset: "general-store-a2187a",
      bearing: -40,
      maxWidth: 8,
      // Its double doors are a metre left of the middle of its 8 m front.
      door: -1,
      label: "townProShop",
      params: { width: "8", parapet: "pediment", weather: 0, siding: PAPER, trim: POP, deck: "#D9A066", door: INK, roof: POP, sign: GOLD, stripe: POP, canvas: PAPER },
      standIn: { w: 7, h: 4.6, d: 6, wall: PAPER, roof: POP, shape: "shop" },
      keeper: { id: "groundskeeper-3e5578", side: 1 },
    },
    {
      id: "post",
      asset: "telegraph-and-post-office-71d3ff",
      bearing: 40,
      maxWidth: 8,
      // Its door is at the left end of its 4 m front, by the window and the letterbox.
      door: -1.1,
      label: "townPost",
      params: { parapet: "pediment", weather: 0, siding: MINT, trim: TURF, deck: "#D9A066", door: POP, roof: INK, fascia: PAPER },
      standIn: { w: 7, h: 4.6, d: 6, wall: MINT, roof: TURF, shape: "shop" },
      keeper: { id: "delivery-courier-327e30", side: -1 },
    },
    {
      id: "clubhouse",
      // A roadside diner at its real size (8 m by 4 m), striped in the game's pink and cream. It replaced the
      // streamline dining car, which is 16 m long: squeezed into this plot it shrank to half size and read as a
      // grey trailer rather than the town's cafe.
      asset: "street-diner-40fc87",
      bearing: -80,
      maxWidth: 8.5,
      label: "townClubhouse",
      params: { colorway: "cherry-chrome", stripeA: POP, stripeB: PAPER, sign: GOLD, trim: PAPER, door: INK },
      standIn: { w: 8, h: 5.4, d: 4, wall: PAPER, roof: POP, shape: "shop" },
      keeper: { id: "diner-waitress-60f6a1", side: 1 },
    },
    {
      id: "workshop",
      asset: "blacksmith-s-shop-9c5f43",
      bearing: 80,
      maxWidth: 7.5,
      label: "townWorkshop",
      params: { weather: 0, rust: 0, boards: "#FFE9A8", frame: INK, soot: "#E8DCC0", roof: TURF, stone: PAPER, floor: "#D9A066", sign: PAPER, leather: POP },
      standIn: { w: 6, h: 4, d: 5.5, wall: "#FFE9A8", roof: TURF, shape: "shop" },
      keeper: { id: "tradesman-1707b9", side: -1 },
    },
    {
      id: "gazette",
      asset: "newsstand-6dfd65",
      bearing: -120,
      maxWidth: 4.5,
      label: "townGazette",
      params: { colorway: "harbor-blue", green: SKY, cover1: POP, cover2: GOLD, cover3: TEAL, cover4: PAPER, cover5: INK, shutter: "open" },
      standIn: { w: 3.4, h: 2.9, d: 2.4, wall: "#CFE6FF", roof: SKY, shape: "kiosk" },
      keeper: { id: "street-vendor-139de3", side: 1 },
    },
    {
      id: "garage",
      asset: "service-bay-garage-aaf8e0",
      bearing: 120,
      maxWidth: 7.5,
      label: "townGarage",
      params: { colorway: "turquoise", wear: 0, door: 0.85, stucco: PAPER, trim: TEAL, roof: POP, steel: PAPER },
      standIn: { w: 7, h: 4.2, d: 6, wall: PAPER, roof: TEAL, shape: "shop" },
      keeper: { id: "village-mechanic-508a0a", side: -1 },
    },
    // The Starter's Booth is small, so it squeezes in beside the road out of town, where the day's hole leaves.
    {
      id: "booth",
      asset: "ticket-booth-d127f8",
      bearing: 160,
      maxWidth: 3.2,
      height: 2.8,
      label: "townBooth",
      params: { colorway: "pale-lid", matchday: 0.8, block: BLUSH, coping: POP, plinth: PAPER, precast: PAPER, sign: GOLD, blind: POP },
      tint: { blind: "wall" },
      standIn: { w: 2.4, h: 2.8, d: 2.4, wall: BLUSH, roof: POP, shape: "kiosk" },
      keeper: { id: "station-master-1d6a0a", side: -1 },
    },
  ],

  // Street furniture, greenery and decoration. `solid` is the radius a citizen walks round; things beyond
  // the paving need none. `face: "centre"` turns the model's front to the fountain; `ry` turns it that many
  // degrees instead. Motion, as in the key art: spin {part, axis, speed}, rock {part, axis, degrees, speed},
  // bob {amp, speed}, drift {radius, speed}. `sky: true` casts no shadow. `pad` sets the thing on a round
  // patch of paving that many metres across, so nothing stands about on bare grass.
  // `lean` tips a model over by that many degrees (its top towards its own -x, before `ry` turns it), and
  // `puddle` lays a flat blob on the grass on the side it leans to ({ colour, length, width, at: metres out}).
  props: [
    // Benches round the fountain, facing it, between the spokes. Park green, with cream slats.
    ...[20, -20, 140, -140].map((bearing) => ({ kind: "bench", asset: "park-bench-dc8b62", bearing, radius: 6.1, width: 1.9, solid: 1, face: "centre", params: { colorway: "park-green", iron: BENCH_GREEN, wood: PAPER } })),
    // Lamps between the doors. They stand on the outer band of the paving, beyond where anyone walks, so
    // nobody is squeezed against them. The bunting is strung between them (`TOWN.bunting`).
    ...LAMP_BEARINGS.map((bearing) => ({ kind: "lamp", asset: "globe-lamp-346cb6", bearing, radius: LAMP_RADIUS, height: LAMP_HEIGHT, params: { colorway: "harbor-blue" } })),
    // A flower planter inside the paving by the road (the other side has the Starter's Booth).
    { kind: "planter", asset: "flower-planter-500ed2", bearing: -158, radius: 9.9, width: 1.3, solid: 0.8, face: "centre", params: { colorway: "whitewashed", bloomA: POP, bloomB: GOLD } },
    // Trees and bushes on the grass, between and behind the buildings, clear of the footpaths.
    // (None due south of the square: that is where the camera usually stands.)
    ...[8, -8, -150].map((bearing) => ({ kind: "tree", asset: "oak-tree-50ee7c", bearing, radius: 21, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } })),
    ...[60, -60].map((bearing) => ({ kind: "tree", asset: "ornamental-front-yard-tree-c6781a", bearing, radius: 18, height: 5, params: { season: "spring" } })),
    // The west one stands back from the cafe's parasol, so the cafe has its own bit of lawn.
    ...[[100, 19.5], [-80, 22.3]].map(([bearing, radius]) => ({ kind: "tree", asset: "ornamental-front-yard-tree-c6781a", bearing, radius, ry: bearing < 0 ? 92 : undefined, height: 4.6, params: { colorway: "nursery-lime" } })),
    // The maple behind the Pro Shop stands further back: the shop's roof is wide enough to reach its leaves.
    ...[40, -40].map((bearing) => ({ kind: "tree", asset: "maple-tree-65fa12", bearing, radius: bearing === -40 ? 23.1 : 22, height: 8 })),
    // South-west of the road a slim birch, not a third maple: the maple there and the oak beside it read as one
    // heavy clump from the camera.
    { kind: "tree", asset: "birch-tree-181b33", bearing: -170, radius: 22, ry: 40, height: 6, params: { colorway: "spring-birch" } },
    // Bushes in the gaps between the shops, each placed (and turned) where the real models leave room: the
    // Pro Shop and the Garage are wide, so there is no bush beside the clock tower's west path or the Garage's
    // north-west corner, and the one beside the Post Office is a smaller one.
    { kind: "bush", asset: "round-bush-cd2ac0", x: 5.8, z: -11.9, ry: 69, height: 0.7, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "round-bush-cd2ac0", bearing: 60, radius: 12.4, ry: 196.5, height: 1, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: 13.5, z: 2, ry: 111, height: 1, params: { colorway: "summer-bush" } },
    // Flower beds either side of the road where it leaves the paving.
    { kind: "decor", asset: "flower-bed-708e73", x: -6.9, z: 11.1, width: 1.7, params: { colorway: "cottage-mix" } },
    { kind: "decor", asset: "flower-bed-708e73", x: 3.9, z: 15.7, width: 1.7, params: { colorway: "sun-border" } },
    // By the road out: the signpost to the provinces on one side, today's flag (in the province's colour) on
    // the other. The post office's mailbox and the clock stand on the outer band of the paving.
    { kind: "signpost", asset: "signpost-8287c3", x: 3.5, z: 17.4, height: 2.6, params: { colorway: "painted-red" } },
    { kind: "decor", asset: "flagpole-7b7806", x: -4.5, z: 16.2, height: 6.4, pad: 1.4, params: { colorway: "painted-cream", flag: "flown", cloth: POP }, tint: { cloth: "wall" } },
    { kind: "mailbox", asset: "mailbox-8e36e8", bearing: 52, radius: 10.7, height: 1.2, face: "centre" },
    // The Home & Garden seed rack, on the Pro Shop's step the other side of its door from the groundskeeper: the
    // counter inside sells its seeds (owner, 2026-11-23). The owner's own model, models/props/seed-rack.mjs.
    { kind: "decor", asset: "own-seed-rack", bearing: -46, radius: 11.55, height: 1.5, face: "centre", params: { colorway: "garden" } },
    // The Ministry of Breezes runs its clocks fast.
    { kind: "decor", asset: "station-clock-post-eaaf63", bearing: -30, radius: 10.7, height: 3.5, face: "centre", params: { colorway: "royal-blue" }, spin: { part: "hand-minute", axis: "z", speed: -2 } },

    // --- Behind the Clubhouse, beside the footpath: a parasol and a table, on their own patch of paving --
    { kind: "decor", asset: "cafe-parasol-61a313", bearing: -98, radius: 18.5, height: 2.5, pad: 3.6, params: { colorway: "bistro-red", stripes: "alternate", canvas: POP, stripe: PAPER } },
    { kind: "decor", asset: "cafe-table-set-1868d1", bearing: -98, radius: 18.5, width: 1.6, params: { colorway: "pale-birch", chairs: 3 } },

    // --- Beside the garage: a pump, and the car that is yours (the hatchback everyone is issued) --------
    { kind: "decor", asset: "globe-gas-pump-b8e80d", bearing: 131.9, radius: 20.8, ry: -60, height: 1.9, pad: 1.6, params: { colorway: "cream", wear: 0, body: PAPER, lens: POP } },
    { kind: "decor", asset: "compact-hatchback-386417", bearing: 137.7, radius: 18.3, ry: 225, width: 3.8, pad: 5, params: { colorway: "off-white", doors: "3-door", body: "#F7F5EF" } },

    // --- Fete things on the grass by the road -----------------------------------------------------------
    { kind: "decor", asset: "ice-cream-kiosk-on-40a568", bearing: -160, radius: 13.6, ry: 150, height: 2.9, pad: 4, params: { colorway: "strawberry" } },
    // The duck rider plays in Puttington Green; the pinwheels are in the mushroom cottage's garden.
    { kind: "decor", asset: "spring-rider-c8b8d8", x: -32.42, z: -3.41, ry: 17, height: 1.1, detail: true, params: { body: "duck", colorway: "sunshine" }, rock: { part: "rocker", axis: "x", degrees: 12, speed: 2.6 } },
    ...[
      [-22.86, 20.94],
      [-19.05, 23.95],
    ].map(([x, z]) => ({ kind: "decor", asset: "remolino-pinwheel-1ca67e", x, z, height: 1.7, detail: true, params: { colorway: "rainbow" }, spin: { part: "head", axis: "z", speed: 5 } })),

    // --- The sky ---------------------------------------------------------------------------------------
    { kind: "decor", asset: "hot-air-balloon-a2a511", x: -20, y: 17, z: -40, height: 4.4, sky: true, drift: { radius: 1.8, speed: 0.2 }, bob: { amp: 0.5, speed: 0.5 } },
    { kind: "decor", asset: "hot-air-balloon-a2a511", x: 26, y: 20, z: -44, height: 4.8, sky: true, drift: { radius: 2.2, speed: 0.16 }, bob: { amp: 0.6, speed: 0.4 } },
    { kind: "decor", asset: "hot-air-balloon-a2a511", x: 3, y: 25, z: -58, height: 4.2, sky: true, drift: { radius: 2.6, speed: 0.14 }, bob: { amp: 0.5, speed: 0.45 } },
    { kind: "decor", asset: "towering-cloud-2e00f1", x: -54, y: 6, z: -82, height: 12, sky: true },
    { kind: "decor", asset: "towering-cloud-2e00f1", x: 50, y: 8, z: -90, ry: 90, height: 14, sky: true },
    { kind: "decor", asset: "towering-cloud-2e00f1", x: -4, y: 12, z: -110, ry: 200, height: 15, sky: true },
    // --- Greenery between the shops and the Big Loop -------------------------------------------------
    // Small clumps (a tree, a shrub or two, something low) in the open lawns behind the shops, spread
    // organically: each piece was placed against the real models' footprints, clear of every path. Ferns,
    // grass, rocks, sunflowers and flower beds are `detail`, so phones skip them.
    { kind: "tree", asset: "birch-tree-181b33", x: 22.15, z: -11.92, ry: 104, height: 6, params: { colorway: "spring-birch" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: 24.7, z: 0.84, ry: 276.5, height: 2.2, params: { colorway: "nursery-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 16.05, z: -12.76, ry: 229, height: 1.1, params: { shape: "hydrangea", colorway: "spring-flush" } },
    { kind: "decor", asset: "fern-plant-1559b8", x: 19.84, z: -13.63, ry: 135, height: 0.8, detail: true, params: { colorway: "forest-green" } },
    { kind: "decor", asset: "grass-tuft-a40a08", x: 18.25, z: -14.99, ry: 19, height: 0.5, detail: true, params: { colorway: "meadow" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 22.89, z: -6.48, ry: 284.4, height: 5, params: { colorway: "sakura" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 20.88, z: 6.76, ry: 301, height: 1, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 24.26, z: 5.89, ry: 202, height: 1, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "decor", asset: "medium-rock-e08405", x: 22.79, z: 8.77, ry: 165, width: 1.2, detail: true, params: { colorway: "mossy-shade" } },
    { kind: "decor", asset: "grass-tuft-a40a08", x: 24.38, z: 2.88, ry: 229, height: 0.5, detail: true, params: { colorway: "meadow" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 18.22, z: 13.97, ry: 255, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 16.33, z: 17.17, ry: 126, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: 17.54, z: 11.81, ry: 209, height: 1, params: { colorway: "summer-bush" } },
    { kind: "decor", asset: "sunflower-80ce15", x: 15.6, z: 15.06, ry: 205, height: 1.8, detail: true, params: { colorway: "golden", season: "summer" } },
    { kind: "decor", asset: "sunflower-80ce15", x: 18.44, z: 17.29, ry: 111, height: 1.8, detail: true, params: { colorway: "golden", season: "summer" } },
    { kind: "decor", asset: "grass-tuft-a40a08", x: 20.01, z: 15.63, ry: 171, height: 0.5, detail: true, params: { colorway: "meadow" } },
    { kind: "tree", asset: "young-pine-0d7695", x: 7.5, z: 22.82, ry: 301, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: 4.11, z: 24.73, ry: 357.2, height: 2.2, params: { colorway: "nursery-green" } },
    { kind: "decor", asset: "fern-plant-1559b8", x: 10.13, z: 22.51, ry: 270, height: 0.8, detail: true, params: { colorway: "forest-green" } },
    { kind: "decor", asset: "medium-rock-e08405", x: 5.51, z: 18.35, ry: 58, width: 1.2, detail: true, params: { colorway: "mossy-shade" } },
    { kind: "tree", asset: "birch-tree-181b33", x: -24.42, z: -1.46, ry: 92.4, height: 6, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -20.99, z: -12.76, ry: 167, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: -18.91, z: -7.61, ry: 121, height: 1.1, params: { shape: "hydrangea", colorway: "spring-flush" } },
    { kind: "decor", asset: "fern-plant-1559b8", x: -17.51, z: -10.87, ry: 46, height: 0.8, detail: true, params: { colorway: "forest-green" } },
    { kind: "decor", asset: "grass-tuft-a40a08", x: -22.99, z: -10.43, ry: 5, height: 0.5, detail: true, params: { colorway: "meadow" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 9.82, z: -17.3, ry: 229, height: 5, params: { colorway: "sakura" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 12.02, z: -20.08, ry: 246, height: 1, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "decor", asset: "fern-plant-1559b8", x: 8.67, z: -14.93, ry: 202, height: 0.8, detail: true, params: { colorway: "forest-green" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -15.01, z: 14.04, ry: 334, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: -20.7, z: 12.5, ry: 329, height: 1.1, params: { shape: "hydrangea", colorway: "spring-flush" } },
    { kind: "decor", asset: "flower-bed-708e73", x: -18.25, z: 14.11, ry: 109, width: 1.7, detail: true, params: { colorway: "cottage-mix" } },
    { kind: "decor", asset: "grass-tuft-a40a08", x: -16.25, z: 10.28, ry: 19, height: 0.5, detail: true, params: { colorway: "meadow" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -11.38, z: -19.01, ry: 157, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: -13.39, z: -17.63, ry: 46, height: 2.2, params: { colorway: "nursery-green" } },
    { kind: "decor", asset: "medium-rock-e08405", x: -8.8, z: -19.5, ry: 123, width: 1.2, detail: true, params: { colorway: "mossy-shade" } },

    // --- The diner's side of town: picnic tables on the lawn behind it, and out past the Big Loop a row of
    // oversized snacks (the hot dog's friends: a snack truck and an ice cream cone stuck point first in the
    // grass), giant mushrooms by the mushroom cottage, and a tree with a swing. Placed against the real
    // footprints, clear of every path; small pieces are `detail`, so phones skip them.
    { kind: "decor", asset: "food-truck-3c4e0e", x: -41.54, z: 8.07, ry: 189.0, width: 6.53, params: { colorway: "cream", hatch: "open" } },
    { kind: "decor", asset: "picnic-table-4ee33a", x: -19.75, z: -1.38, ry: 176.0, width: 1.8, params: { colorway: "diner-red" } },
    { kind: "decor", asset: "picnic-table-4ee33a", x: -14.5, z: 9.87, ry: 214.3, width: 1.8, params: { colorway: "diner-red" } },
    { kind: "decor", asset: "garden-birdbath-9671de", x: -20.86, z: 8.43, ry: 0.0, height: 0.9, detail: true, params: { colorway: "painted-concrete", contents: "water" } },
    { kind: "decor", asset: "birdhouse-post-66d6c1", x: -23.49, z: 0.82, ry: 92.0, height: 1.8, detail: true, params: { colorway: "cedar-and-red", mount: "top" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: -21.17, z: -7.05, ry: 30.0, height: 1, params: { colorway: "summer-bush" } },
    { kind: "decor", asset: "giant-mushroom-cluster-868de6", x: -34.53, z: 18.37, ry: 112.0, height: 4, params: { colorway: "honey-amber" } },
    // Somebody dropped it: lying on its side (tipped 72 degrees about its point, so the scoop rests on the
    // grass), melting into a pink puddle.
    { kind: "decor", asset: "ice-cream-cone-9d3d4b", x: -46.25, z: -11.5, ry: 90, height: 5, lean: 72, puddle: { colour: "#F7A9BC", length: 3.4, width: 2.4, at: 3.5 }, params: { colorway: "strawberry-cream" } },
    { kind: "decor", asset: "giant-mushroom-cluster-868de6", x: -32.74, z: 24.67, ry: 127.0, height: 4, params: { colorway: "honey-amber" } },
    { kind: "decor", asset: "picnic-table-4ee33a", x: -40.4, z: 2.54, ry: 183.6, width: 1.8, params: { colorway: "diner-red" } },
    { kind: "tree", asset: "lakeside-swing-tree-02c084", x: -42.65, z: 17.23, ry: 112.0, height: 9, params: { colorway: "lakeside-oak", season: "summer" } },

    // The puffball, moved off the Big Loop into the mushroom cottage's garden with the giant mushrooms.
    { kind: "decor", asset: "puffball-mushroom-3b1324", x: -29.99, z: 27.96, ry: 133, height: 3.6, params: { colorway: "pear" } },

    // --- Out east, between the duck and the rocket: the town's allotment round the Lodging House, its kitchen
    // garden (a greenhouse, a potting shed, a
    // scarecrow, beehives and flower beds), and behind the Garage, past the donut, a second car in for
    // service with its tyres and drums.
    { kind: "decor", asset: "muscle-car-60s-524d46", x: 36.98, z: 18.84, ry: 333.0, width: 4.74, params: { colorway: "lagoon-cream" } },
    { kind: "decor", asset: "tyre-stack-ad4692", x: 33.68, z: 20.64, ry: 0.0, height: 0.8, detail: true, params: { colorway: "whitewall" } },
    { kind: "decor", asset: "tyre-stack-ad4692", x: 33.87, z: 22.08, ry: 0.0, height: 0.8, detail: true, params: { colorway: "whitewall" } },
    { kind: "decor", asset: "oil-drum-386c30", x: 35.53, z: 15.92, ry: 0.0, height: 0.9, detail: true, params: { colorway: "hazard-red" } },
    { kind: "decor", asset: "oil-drum-386c30", x: 35.5, z: 17.37, ry: 0.0, height: 0.9, detail: true, params: { colorway: "hazard-red" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 21.25, z: 12.12, ry: 70.0, height: 6, params: { colorway: "spring-birch" } },
    { kind: "decor", asset: "greenhouse-53ab6d", x: 41.13, z: -7.03, ry: 10.0, width: 6, params: { colorway: "sage-frame", season: "summer" } },
    { kind: "decor", asset: "backyard-garden-shed-38d79f", x: 42.99, z: -0.75, ry: 271.0, height: 3, params: { colorway: "seaside-boards", doorState: "ajar", material: "painted-timber" } },
    { kind: "decor", asset: "scarecrow-334079", x: 38.14, z: -10.96, ry: 285.0, height: 1.9, params: { colorway: "meadow-green", season: "summer" } },
    { kind: "decor", asset: "flower-bed-708e73", x: 38.44, z: -13.03, ry: 287.5, width: 1.7, detail: true, params: { colorway: "cottage-mix" } },
    { kind: "decor", asset: "flower-bed-708e73", x: 39.9, z: -11.4, ry: 283.0, width: 1.7, detail: true, params: { colorway: "cottage-mix" } },
    { kind: "decor", asset: "wheelbarrow-0f8406", x: 37.41, z: -2.92, ry: 35.0, height: 0.7, detail: true, params: { colorway: "red-paint", fill: "soil", season: "summer" } },
    { kind: "decor", asset: "beehive-2e70bf", x: 36.82, z: -15.63, ry: 293.0, height: 0.9, detail: true, params: { colorway: "orchard-pastel", season: "summer" } },
    { kind: "decor", asset: "beehive-2e70bf", x: 38.17, z: -14.96, ry: 291.4, height: 0.9, detail: true, params: { colorway: "orchard-pastel", season: "summer" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 43.76, z: 4.6, ry: 10.0, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 36.89, z: -23.05, ry: 200.0, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "young-pine-0d7695", x: 24.26, z: -2.05, ry: 198.8, height: 3.5, params: { colorway: "fresh-green" } },

    // --- The edge of town: a loose belt of trees (with a shrub at every other one) from about 41 to 55 m out,
    // spread so no stretch of the horizon is bare lawn, whichever way the camera is turned. Every other
    // tree is `detail`, so a phone draws half of them.
    { kind: "tree", asset: "maple-tree-65fa12", x: -30.7, z: 45.58, ry: 261.4, height: 8 },
    { kind: "tree", asset: "maple-tree-65fa12", x: -27.56, z: -46.08, ry: 352.9, height: 8, detail: true },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 3.37, z: -53.72, ry: 100.8, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 31.96, z: 43.28, ry: 181.0, height: 4, detail: true, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "oak-tree-50ee7c", x: 26.46, z: -46.43, ry: 57.7, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: -47.71, z: -24.7, ry: 74.1, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "oak-tree-50ee7c", x: -4.62, z: 53.23, ry: 325.4, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 42.42, z: 32.82, ry: 121.8, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -53.27, z: 3.83, ry: 258.8, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -11.42, z: -52.07, ry: 67.6, height: 4, detail: true, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "young-pine-0d7695", x: 49.84, z: 18.43, ry: 226.7, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 37.81, z: -34.86, ry: 342.4, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "oak-tree-50ee7c", x: -36.8, z: -35.8, ry: 163.2, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -42.17, z: 33.09, ry: 31.5, height: 4, detail: true, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: -18.84, z: 50.54, ry: 331.2, height: 5, params: { colorway: "sakura" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: -52.04, z: -10.4, ry: 115.5, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 14.92, z: -50.57, ry: 113.1, height: 6, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "oak-tree-50ee7c", x: 8.67, z: 52.38, ry: 209.4, height: 7, detail: true, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 53.75, z: -3.08, ry: 93.0, height: 6, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 20.88, z: 49.6, ry: 111.1, height: 6, detail: true, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "maple-tree-65fa12", x: 52.56, z: 8.67, ry: 201.4, height: 8 },
    { kind: "tree", asset: "young-pine-0d7695", x: 1.6, z: -47.6, ry: 191.3, height: 3.5, detail: true, params: { colorway: "fresh-green" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 45.62, z: -27.92, ry: 23.8, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "birch-tree-181b33", x: -17.33, z: -44.55, ry: 116.8, height: 6, detail: true, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -17.97, z: 33.02, ry: 131.0, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 33.14, z: 32.93, ry: 35.7, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -54.02, z: 10.15, ry: 92.6, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "oak-tree-50ee7c", x: -24.11, z: -37.34, ry: 348.3, height: 7, detail: true, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "maple-tree-65fa12", x: 24.03, z: 39.06, ry: 127.9, height: 8 },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: -32.02, z: 34.02, ry: 112.1, height: 5, detail: true, params: { colorway: "sakura" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: 23.42, z: -36.2, ry: 358.6, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -39.01, z: -24.73, ry: 207.3, height: 4, detail: true, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -47.77, z: 26.57, ry: 63.1, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -10.77, z: 44.17, ry: 264.6, height: 3.5, detail: true, params: { colorway: "fresh-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: -28.53, z: 39.37, ry: 281.9, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: 6.09, z: -52.63, ry: 21.8, height: 1, detail: true, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: -54.76, z: -1.58, ry: 73.6, height: 2.2, detail: true, params: { colorway: "nursery-green" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: 48.16, z: 15.75, ry: 238.0, height: 1, detail: true, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: -33.79, z: -28.88, ry: 160.3, height: 2.2, detail: true, params: { colorway: "nursery-green" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: -15.8, z: 42.12, ry: 149.4, height: 2.2, detail: true, params: { colorway: "nursery-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 16.59, z: -47.44, ry: 62.0, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: 51.24, z: -5.42, ry: 222.9, height: 1, detail: true, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 49.47, z: 10.01, ry: 156.6, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: 32.1, z: -31.37, ry: 203.8, height: 2.2, detail: true, params: { colorway: "nursery-green" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: -24.56, z: 37.51, ry: 128.4, height: 1, detail: true, params: { colorway: "summer-bush" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: -48.41, z: 13.49, ry: 8.9, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 27.1, z: 37.66, ry: 335.5, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 21.06, z: -34.04, ry: 137.5, height: 1, detail: true, params: { shape: "ball", colorway: "boxwood-green" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: -51.61, z: 17.78, ry: 236.6, height: 1, detail: true, params: { colorway: "summer-bush" } },
  ],

  // Bunting, strung lamp to lamp round the square (every pair of neighbouring lamps in LAMP_BEARINGS, but not
  // across the road). Worked out from the lamps, so moving a lamp moves its bunting. The road arch carries its
  // own. Polyfork's run is made to be hung: its cord ends are `length` apart at 3.2 m up, and `length` goes up
  // to 6 m. The lamps stand about 7 m apart, so the engine builds the nearest length and stretches it along
  // the cord to meet the poles, tied on at `at` (the collar under the globe), `reach` out from the pole's
  // middle. `sag` squashes it a little so the lowest pennant stays above a citizen's head. Use the "straight"
  // piece: the "swag" has a second, deep bight that hangs to shoulder height.
  bunting: { asset: "bunting-run-2ac207", at: 3.05, reach: 0.25, sag: 0.8, params: { colorway: "fete-warm", piece: "straight" } },

  // The arch where the road leaves the square: two striped posts, a sign board, bunting between.
  arch: { z: 10.8, halfSpan: 2.75, height: 4.2, post: 0.32, board: { w: 6.2, h: 0.9 }, bunting: 3.3 },

  // THE BIG LOOP: a trail round the whole town, `radius` metres out, past a dozen roadside oddities. Four
  // footpaths and the road join it to the square (`TOWN.paths`). Every attraction stands just outside the
  // trail at its `bearing`; walkers stop on the trail in front of it and admire it.
  //   asset       a Polyfork model, scaled to `height` (or `width`); or `shape` for one drawn here
  //   pedestal    { h, r }: a striped drum it stands on      pond { r }: a pond it sits in
  //   pad         a round patch of paving under it
  //   ballAlong   degrees past it that today's golden ball lies, when it is by this one (TOWN_BALL.along otherwise)
  loop: { radius: 27, width: 1.7 },
  landmarks: [
    // Due north, where everyone can see it from the square: a golf ball the size of a shed, on its tee.
    { id: "golfball", shape: "golfball", bearing: 0, radius: 31, ball: 2.3, tee: 1.4 },
    // The windmill every mini golf nation is owed.
    { id: "windmill", asset: "windmill-3aad49", bearing: 32, radius: 31, height: 9, pad: 5, params: { stone: PAPER, mortar: GOLD, timber: POP, darkTimber: INK, sails: "4" }, spin: { part: "sails", axis: "z", speed: 0.9 } },
    { id: "duck", asset: "rubber-duck-e41831", bearing: 62, radius: 31.5, height: 4.2, pond: { r: 3.2 }, params: { colorway: "classic-yellow" }, bob: { amp: 0.12, speed: 0.8 } },
    { id: "rocket", asset: "toy-rocket-e51241", bearing: 92, radius: 31.3, height: 8, pedestal: { h: 0.6, r: 2.5 }, params: { colorway: "red-white", fins: "4" } },
    { id: "donut", asset: "donut-a82577", bearing: 122, radius: 31, width: 4.2, pedestal: { h: 1.4, r: 2.3 }, spin: { self: true, speed: 0.3 }, ballAlong: -5 },
    { id: "pineapple", asset: "pineapple-bb287a", bearing: 152, radius: 31, height: 6, pad: 4.6, params: { colorway: "classic" } },
    { id: "trailhead", asset: "trailhead-sign-aa29e1", bearing: 172, radius: 29.2, height: 2.6, params: { colorway: "park-brown", boardContent: "trail-map", wear: 0 } },
    { id: "gnome", asset: "frontyard-gnome-997876", bearing: -152, radius: 31, height: 5.5, params: { colorway: "meadow", hat: POP } },
    { id: "mushrooms", asset: "glowing-bonnet-mushroom-13f518", bearing: -122, radius: 31.5, height: 6.5, params: { colorway: "honey", glow: "on", stage: "open", cap: POP, gill: PAPER, stem: PAPER } },
    { id: "hotdog", asset: "hotdog-4e86d3", bearing: -92, radius: 31, width: 5, pedestal: { h: 1.2, r: 1.9 }, params: { colorway: "classic" } },
    { id: "snail", asset: "turbo-snail-6b500c", bearing: -62, radius: 31, height: 3.2, pad: 4, params: { shell: POP, band: GOLD, body: "#B9A6FF" }, ballAlong: 8 },
    // The national dinosaur. Nobody remembers commissioning it.
    { id: "dinosaur", asset: "brachiosaurus-base", bearing: -32, radius: 32.5, ry: 50, height: 8.5, params: { coat: "#F58FA8", flank: "#F7A9BC", belly: "#FFE3EA", mottle: POP, muzzle: "#F7A9BC" } },
  ],

  // THE VILLAGE: homes, a park and a schoolhouse outside the Big Loop, in the gaps between its attractions,
  // all facing the town, so walking the loop is walking down a street. Polyfork's neighborhood kit, every home
  // a single storey. Placed (and checked) against the real models' footprints, not the understudies'.
  //   home/school/park: { bearing, radius, depth } (`depth` is the model's, so the garden path ends at its
  //   front), `fit` (how fitModel sizes it), `stop` (walkers visit), `spur` (a garden path off the loop).
  //   Homes also get a picket fence either side of the path and a mailbox; `detail` pieces are left out on
  //   phones, to keep the square quick there.
  village: [
    { id: "home-north", kind: "home", asset: "single-storey-ranch-house-3880ea", bearing: 16, radius: 36, depth: 6.67, fit: { maxWidth: 10 }, params: { colorway: "mint-ranch", chimney: true } },
    { id: "home-north-west", kind: "home", asset: "two-storey-family-house-c63c4a", bearing: -16, radius: 36.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "colonial-white", storeys: 1, roofForm: "side-gable", dormer: false } },
    { id: "home-west", kind: "home", asset: "porch-front-cottage-620c29", bearing: -47, radius: 36.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "sage-cottage", dormer: false } },
    { id: "home-east", kind: "home", asset: "porch-front-cottage-620c29", bearing: 47.5, radius: 36.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "brick-red", dormer: false, gableTrim: "scallop" } },
    { id: "home-far-east", kind: "home", asset: "two-storey-family-house-c63c4a", bearing: 107, radius: 36.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "harbor-blue", storeys: 1, roofForm: "front-gable", dormer: false } },
    { id: "home-south-east", kind: "home", asset: "single-storey-ranch-house-3880ea", bearing: 137, radius: 36, depth: 6.67, fit: { maxWidth: 10 }, params: { colorway: "sand-ranch" } },
    { id: "home-south", kind: "home", asset: "porch-front-cottage-620c29", bearing: -164.5, radius: 37, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "sand-cottage", dormer: false } },
    // The Chronicle's homes (docs/npc-engine.md): their residents come and go (src/chronicle/). The Lodging House
    // by the duck, where newcomers take a room; No. 1 Loop Lane, past the puffball, which changes hands. Both are
    // single storey, like every home, and reuse measured shapes. Loop Lane has no picket fence (`yard: false`): the
    // little free library and the hot dog are its front garden. What stands outside them on a given day (a
    // removal van on moving day, a sign while one stands empty) is TOWN.chronicleHomes.
    { id: "lodging-house", kind: "home", asset: "single-storey-ranch-house-3880ea", bearing: 77, radius: 36, depth: 6.67, fit: { maxWidth: 10 }, params: { colorway: "cream-ranch" } },
    { id: "loop-lane-1", kind: "home", asset: "porch-front-cottage-620c29", bearing: -102, radius: 36.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "slate-white", dormer: false }, yard: false },
    // The plot behind the giant golf ball: a cottage nobody lives in, "To let" for everyone. Ministry Permits gives
    // it to a player who takes the layer up (docs/home.md); through their own view of the world the board comes
    // down. Its board is `TOWN.plot`. It sits further back than its neighbours, past the ball, with no fence: set
  // back to 51 m on 2026-11-30 (owner), as at 44.5 m it met home-north-west's back corner. Its bearing stays,
  // since its garden path runs straight in from the loop and at -5.5 degrees it clears the golf ball.
    { id: "the-plot", kind: "plot", asset: "porch-front-cottage-620c29", bearing: -5.5, radius: 51, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "sand-cottage", dormer: false }, yard: false },
    // Whoever lives among the giant mushrooms lives in one.
    { id: "home-mushroom", kind: "home", asset: "mushroom-cottage-1135d1", bearing: -137, radius: 35.5, depth: 4.4, fit: { height: 4.2 }, params: { colorway: "amanita", chimney: true, flowers: 2 } },
    // The schoolhouse, by the road out of town, its bus parked beside it and swings in the yard.
    { id: "school", kind: "school", asset: "one-room-schoolhouse-107ec9", bearing: 162, radius: 41.5, depth: 8, fit: { maxWidth: 8 }, params: { colorway: "chalk-white", depth: 8 } },
    { id: "school-bus", kind: "prop", asset: "yellow-school-bus-0fd3b6", bearing: 173, radius: 40, fit: { maxWidth: 9 }, params: { size: "short", door: "open" } },
    { id: "school-swings", kind: "prop", asset: "backyard-swing-set-38637e", bearing: 155, radius: 35.5, fit: { maxWidth: 9 }, params: { colorway: "harbour-blue" } },
    // Puttington Green, between the hot dog and the snail: a bandstand and a playground. The playground's pieces
    // marked `aside` are kept as models of their own, so a layer's placed thing can clear them away for a while
    // (`clears` in src/lib/placed.js: the car show's weekend, when the row of cars and its bunting stand there).
    { id: "park", kind: "park", asset: "promenade-bandstand-1a71b5", bearing: -77, radius: 40, depth: 6.5, fit: { maxWidth: 6.5 }, params: { colorway: "sea-green", entrance: "two" } },
    { id: "park-swings", kind: "prop", asset: "backyard-swing-set-38637e", bearing: -68, radius: 35.5, fit: { maxWidth: 9 }, params: { colorway: "park-green" }, aside: true },
    { id: "park-slide", kind: "prop", asset: "playground-slide-8b764c", bearing: -86, radius: 35.5, turn: 90, fit: { maxWidth: 9 }, params: { colorway: "sunny-yellow", form: "wavy" }, aside: true },
    { id: "park-roundabout", kind: "prop", asset: "playground-roundabout-e4d43b", bearing: -69, radius: 39.3, fit: { maxWidth: 9 }, params: { colorway: "sun-faded-red", diameter: 2.4 }, aside: true },
    { id: "park-seesaw", kind: "prop", asset: "teeter-totter-ee9c62", bearing: -63, radius: 39.5, turn: 30, fit: { maxWidth: 9 }, detail: true, params: { colorway: "playground" }, aside: true },
    { id: "park-picnic-1", kind: "prop", asset: "campsite-picnic-table-361d51", bearing: -89, radius: 40, fit: { maxWidth: 9 }, detail: true, params: { colorway: "fresh-cedar" }, aside: true },
    { id: "park-picnic-2", kind: "prop", asset: "campsite-picnic-table-361d51", bearing: -84, radius: 43, fit: { maxWidth: 9 }, detail: true, params: { colorway: "fresh-cedar" }, aside: true },
    // The water tower: the town's skyline, far behind the duck.
    { id: "water-tower", kind: "prop", asset: "water-tower-7eb7ec", bearing: 72, radius: 48, fit: { height: 18 }, params: { colorway: "cherry-red", tiers: 2 } },
    // Little free libraries by the loop.
    { id: "library-west", kind: "prop", asset: "little-free-library-post-755dd2", bearing: -100, radius: 28.9, fit: { maxWidth: 9 }, detail: true, params: { colorway: "mint-and-slate", state: "open" } },
    { id: "library-east", kind: "prop", asset: "little-free-library-post-755dd2", bearing: 100, radius: 28.9, fit: { maxWidth: 9 }, detail: true, params: { colorway: "barn-red", state: "open" } },
  ],
  // The homes the Chronicle's residents live in, by village id: which Chronicle places (src/chronicle/content.js
  // SLOTS) are inside, where a removal van parks on the day someone moves in (`van`: beside the house, nose to
  // the town), and where the sign goes while it stands empty (`sign`: in the front garden, beside the path;
  // none for the Lodging House, which always has a room). Bearings and radii like the village's own.
  chronicleHomes: {
    "lodging-house": { places: ["lodging"], van: { bearing: 88.5, radius: 37 }, sign: null },
    "loop-lane-1": { places: ["loopLane1"], van: { bearing: -114, radius: 39 }, sign: { bearing: -105.5, radius: 31.4 } },
  },
  // The plot behind the golf ball (TOWN.village, "the-plot"): its "To let" board, in the front garden beside the
  // path. Everyone sees it; a player whose cottage it is does not (the town engine's `setOwnHome`), so it is never
  // merged with the rest of the village.
  plot: { home: "the-plot", sign: { bearing: -3.6, radius: 45.9 } },
  van: { asset: "boxy-delivery-van-a3ceae", fit: { maxWidth: 9 }, params: { colorway: "arc-white" } },
  forSale: { asset: "yard-sign-f1882f", fit: { maxWidth: 9 }, params: { colorway: "realtor-cream", face: "for-sale" } },

  // A home's picket fence and mailbox.
  yard: {
    // How far the fence stands back from the edge of the Big Loop.
    setback: 1.1,
    fence: { asset: "picket-fence-run-9310c1", run: 4, params: { colorway: "classic-white", piece: "straight" } },
    mailbox: { asset: "mailbox-8e36e8", height: 1.2 },
  },

  // The paths everyone walks, the square's and the Big Loop's: pure geometry, turned into a network by
  // src/game/town-nav.js. Rings are { radius } circles round the fountain; spokes and footpaths are lists of
  // [bearing, radius] points, joined where they share a point.
  paths: {
    rings: [
      { id: "inner", radius: 4 },
      { id: "promenade", radius: 8 },
    ],
    // Fountain ring to each door (the road is the spoke at 180).
    spokes: [0, -40, 40, -80, 80, -120, 120, 160],
    // Out from the promenade, off the paving, and on to the Big Loop.
    footpaths: [
      { id: "north-east", points: [[14, 8], [14, 10.3], [16, 15], [19, 20], [25, 27]] },
      { id: "north-west", points: [[-14, 8], [-14, 10.3], [-16, 15], [-19, 20], [-25, 27]] },
      { id: "cafe", points: [[-106, 8], [-106, 10.3], [-106, 12.2], [-106, 15], [-106, 27]] },
      { id: "car", points: [[147, 8], [147, 10.3], [147, 14], [147, 20], [147, 27]] },
    ],
    // The road south, from the fountain ring out past the Big Loop to the edge of town.
    road: { from: 4, to: 36 },
    width: 1.3,
  },

  // THE STATUE: after a player's first hole in one, a gold statue of their own citizen, arms up, on a plinth
  // by the fountain (between the spokes to the Workshop and the Pro Shop, clear of the rings). A star on the
  // plinth for each province they have aced in. Its spot is kept clear for it whether or not it is up, so
  // nobody's walk changes the day it arrives.
  statue: { bearing: -100, radius: 6.1, solid: 0.85, plinth: { radius: 0.62, height: 0.95 }, height: 1.9 },

  // THE DAILY TOUCH, as in the key art: today's event puts its obstacle on show on a turntable on the grass
  // just past the Starter's Booth, by the Garage's footpath. Every DETERMINISTIC_EVENTS[...].modifier
  // in src/lib/game-data/calendar.js needs an entry in `events`; a test fails until it has one.
  daily: {
    exhibit: { x: 7, z: 15.1, plinth: { radius: 0.75, height: 0.5 }, turn: 0.45 },
    events: {
      forgiving_par: "crown",
      extra_gnomes: "gnome",
      turbo_pads: "boost",
      bouncy_flamingos: "flamingo",
      extra_molasses: "molasses",
      windmill_friday: "windmill",
      carnival_bumpers: "bumper",
    },
    // `show` is the model's height on the turntable.
    models: {
      gnome: { asset: "frontyard-gnome-997876", params: { hat: GOLD, plinth: false }, show: 1.7 },
      bumper: { asset: "cupcake-827a79", params: { paper: POP, cream: PAPER }, show: 1.5 },
      boost: { asset: "takeaway-coffee-cup-1fd6dd", params: { sleeve: POP, size: "large" }, show: 1.5 },
      flamingo: { asset: "flamingo-pool-float-be0902", params: { colorway: "hot-pink" }, show: 1.5 },
      molasses: { asset: "barrel-aadc94", params: { lid: false }, show: 1.3 },
      windmill: {
        asset: "windmill-3aad49",
        params: { stone: MINT, mortar: PAPER, timber: TURF, darkTimber: GOLD, sails: "5", tallness: 0.75, batter: 0.6, capPitch: 1.3, sailSpan: 1.15 },
        show: 2.4,
        spin: { part: "sails", axis: "z", speed: 1.8 },
      },
      crown: { asset: "crown-a294ce", params: { colorway: "royal-gold", ruin: 0 }, show: 0.9 },
    },
  },

  // Citizens who are not you. Shopkeepers stand at their doors (see `keeper` above); these wander. Each picks
  // somewhere to go (a door, a bench, the fountain, the booth, the cafe, one of the Big Loop's attractions,
  // the edge of town), walks there along the paths, lingers, and picks again (src/game/town-nav.js). `roams`
  // is how much they prefer the Big Loop to the square (0 to 1). `who` is the person, and never changes;
  // `id` is their body from the approved pool (citizens.js), which can. What each says is src/people/cast.js,
  // by `who`. Their order here is fixed: phones leave out every
  // fourth walker and low-end ones every second, by place in this list.
  walkers: [
    { who: "holidaymaker", id: "holidaymaker-in-a-sun-2ba5e5", roams: 0.4, speed: 1.15 },
    { who: "pirate-captain", id: "pirate-captain-91f545", roams: 0.6, speed: 1.3 },
    { who: "astronaut", id: "astronaut-explorer-323482", roams: 0.5, speed: 0.95 },
    { who: "roller-skater", id: "roller-skater-841ec1", roams: 0.7, speed: 2.2 },
    { who: "mascot", id: "team-mascot-abf426", roams: 0.2, speed: 1.1 },
    { who: "magician", id: "stage-magician-2ecd48", roams: 0.2, speed: 1.05 },
    { who: "backpacker", id: "backpacker-f56207", roams: 0.8, speed: 1.2 },
    { who: "tour-guide", id: "tour-guide-1b0428", roams: 0.7, speed: 1.1 },
    { who: "hiker", id: "hiker-3d1a41", roams: 0.9, speed: 1.25 },
    { who: "ranger", id: "park-ranger-c1697e", roams: 0.8, speed: 1.1 },
    { who: "angler", id: "lake-angler-1c4740", roams: 0.6, speed: 0.9 },
    { who: "student", id: "student-with-backpack-65d2b4", roams: 0.3, speed: 1.3 },
    { who: "cafe-regular", id: "cafe-customer-ca7e8e", roams: 0.1, speed: 1.0 },
    { who: "longboarder", id: "longboarder-0ea806", roams: 0.6, speed: 2.0 },
    { who: "townswoman", id: "townswoman-5aa87f", roams: 0.3, speed: 1.05 },
    { who: "trainspotter", id: "passenger-ac425a", roams: 0.5, speed: 1.0 },
  ],
  // How long a tapped citizen talks for, and how close (in screen pixels) a tap has to land to reach them.
  talk: { seconds: 4.7, reach: 46 },
};

export function propPosition(prop) {
  return prop.bearing === undefined ? { x: prop.x, z: prop.z } : bearingPoint(prop.bearing, prop.radius);
}

// Which way a building's front faces, as a bearing: to the fountain.
export function buildingFacing(building) {
  return (building.bearing + 180) % 360;
}

// The same, as a turn about Y for a Polyfork model (whose front faces +z when unturned).
export function bearingYaw(bearing) {
  const out = bearingPoint(bearing, 1);
  return Math.atan2(out.x, out.z);
}
export function buildingYaw(building) {
  return bearingYaw(buildingFacing(building));
}

// Where a building stands. `depth` is how far back it goes (the stand-in's, until the model is measured):
// its front stays on the same line whatever its depth.
// A building whose door is not in the middle of its front (its `door`) stands that far to one side, so its door
// is on its bearing: the spoke across the paving and the path from the paving's edge lead straight to it.
export function buildingPosition(building, depth = building.standIn.d) {
  const at = bearingPoint(building.bearing, TOWN.plazaRadius + TOWN.setback + depth / 2);
  if (!building.door) return at;
  // The model's +x, once turned to face the fountain: to the right of anyone looking at its front.
  const face = bearingPoint(buildingFacing(building), 1);
  return { x: at.x - building.door * face.z, z: at.z + building.door * face.x };
}

// The middle of a building's front: where its sign goes.
export function buildingFront(building) {
  return bearingPoint(building.bearing, TOWN.plazaRadius + TOWN.setback - 0.3);
}

// Where a citizen stops to "go in": on the paving, in front of the door.
export function doorPoint(building) {
  return bearingPoint(building.bearing, TOWN.walkRadius - 0.5);
}

// Where a building's keeper stands, and the bearing they face: beside the door, on the side `side` says.
export function keeperSpot(building) {
  const k = building.keeper;
  if (!k) return null;
  const bearing = building.bearing + k.side * 6.5;
  const at = bearingPoint(bearing, TOWN.walkRadius - 1.25);
  // Facing the middle of the square, turned a little towards their own door.
  return { x: at.x, z: at.z, face: (bearing + 180 + k.side * 18 + 360) % 360 };
}

export function buildingById(id) {
  return TOWN.buildings.find((building) => building.id === id) || null;
}

// The round things on the paving a citizen has to walk round: the fountain, the solid props and the keepers
// standing at their doors. (Walkers are not obstacles: they step round the player, not the other way.)
export function townObstacles() {
  const list = [{ x: 0, z: 0, r: TOWN.fountain.radius }];
  const statue = statuePosition();
  list.push({ x: statue.x, z: statue.z, r: TOWN.statue.solid });
  for (const prop of TOWN.props) {
    if (!prop.solid) continue;
    const at = propPosition(prop);
    list.push({ x: at.x, z: at.z, r: prop.solid });
  }
  for (const building of TOWN.buildings) {
    const spot = keeperSpot(building);
    if (spot && onPaving(spot)) list.push({ x: spot.x, z: spot.z, r: 0.38 });
  }
  return list;
}

// Where the statue of the player stands.
export function statuePosition() {
  return bearingPoint(TOWN.statue.bearing, TOWN.statue.radius);
}

export function onRoad(point) {
  return Math.abs(point.x) <= TOWN.road.halfWidth && point.z > 0 && point.z <= TOWN.plazaRadius + TOWN.road.length;
}

export function onPaving(point) {
  return point.x * point.x + point.z * point.z <= TOWN.walkRadius * TOWN.walkRadius;
}

// The nearest place to `point` that a citizen can actually stand: on the paving or the road, and clear of
// the fountain and the furniture.
export function clampToWalkable(point, obstacles = townObstacles()) {
  let x = point.x;
  let z = point.z;
  if (!onPaving({ x, z }) && !onRoad({ x, z })) {
    // Off the edge. South of the square and near the road, step onto the road; otherwise back to the paving.
    const roadEnd = TOWN.plazaRadius + TOWN.road.length;
    if (z > TOWN.walkRadius * 0.85 && Math.abs(x) < TOWN.road.halfWidth * 2.5) {
      x = Math.max(-TOWN.road.halfWidth, Math.min(TOWN.road.halfWidth, x));
      z = Math.min(z, roadEnd);
    } else {
      // A hair inside the edge, so rounding cannot leave it a hair outside.
      const d = Math.sqrt(x * x + z * z) || 1;
      x = (x / d) * (TOWN.walkRadius - 0.01);
      z = (z / d) * (TOWN.walkRadius - 0.01);
    }
  }
  const clearOfAll = (px, pz) =>
    obstacles.every((o) => (px - o.x) * (px - o.x) + (pz - o.z) * (pz - o.z) >= (o.r + TOWN.citizenRadius) * (o.r + TOWN.citizenRadius));
  for (const o of obstacles) {
    const dx = x - o.x;
    const dz = z - o.z;
    const reach = o.r + TOWN.citizenRadius + 0.05;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d >= reach) continue;
    // Step straight out of it (south, if standing dead centre). If that side is off the paving or in
    // something else, try the far side, then either flank.
    const ux = d > 1e-6 ? dx / d : 0;
    const uz = d > 1e-6 ? dz / d : 1;
    const sides = [
      [ux, uz],
      [-ux, -uz],
      [-uz, ux],
      [uz, -ux],
    ];
    for (const [sx, sz] of sides) {
      const px = o.x + sx * reach;
      const pz = o.z + sz * reach;
      if ((onPaving({ x: px, z: pz }) || onRoad({ x: px, z: pz })) && clearOfAll(px, pz)) {
        x = px;
        z = pz;
        break;
      }
    }
  }
  return { x, z };
}

// Every Polyfork asset the square uses, so they can be requested up front.
export function townAssetIds() {
  const ids = new Set([TOWN.fountain.asset, TOWN.bunting.asset]);
  for (const building of TOWN.buildings) ids.add(building.asset);
  for (const prop of TOWN.props) ids.add(prop.asset);
  for (const landmark of TOWN.landmarks) if (landmark.asset) ids.add(landmark.asset);
  for (const model of Object.values(TOWN.daily.models)) ids.add(model.asset);
  for (const spot of TOWN.village) ids.add(spot.asset);
  ids.add(TOWN.yard.fence.asset);
  ids.add(TOWN.yard.mailbox.asset);
  return [...ids];
}


// The bunting round the square: one swag between each pair of neighbouring lamps (not across the road),
// from the lamps' own positions. Each is { x, z, length, yaw }: its middle, how long it is, and the turn about
// Y that lies it along the line between the two lamps.
export function buntingSpans() {
  const lamps = TOWN.props.filter((prop) => prop.kind === "lamp").map((prop) => ({ bearing: prop.bearing, ...propPosition(prop) }));
  lamps.sort((a, b) => a.bearing - b.bearing);
  const spans = [];
  for (let i = 0; i + 1 < lamps.length; i++) {
    const a = lamps[i];
    const b = lamps[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    // From pole to pole: the cord is tied round each pole, not run to its middle.
    const length = Math.sqrt(dx * dx + dz * dz) - TOWN.bunting.reach * 2;
    spans.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, length, yaw: -Math.atan2(dz, dx) });
  }
  return spans;
}

// Where an attraction on the Big Loop stands, and the turn that faces it to the town.
export function landmarkPosition(landmark) {
  const at = bearingPoint(landmark.bearing, landmark.radius);
  return { x: at.x, z: at.z, yaw: landmark.ry !== undefined ? (landmark.ry * Math.PI) / 180 : bearingYaw((landmark.bearing + 180) % 360) };
}

// How much ground an attraction takes up, as a radius: its pond, pad or pedestal, or half its size.
export function landmarkReach(landmark) {
  if (landmark.pond) return landmark.pond.r;
  if (landmark.shape === "golfball") return landmark.ball;
  const size = landmark.width || (landmark.height ? landmark.height * 0.55 : 2);
  return Math.max(landmark.pad ? landmark.pad / 2 : 0, landmark.pedestal ? landmark.pedestal.r : 0, Math.min(size / 2, 3.2));
}

// Everything the village puts on the ground, worked out from TOWN.village: each piece is { id, kind, asset,
// x, z, yaw (radians), fit, params, detail }. A home brings its picket fence (two runs along the street side
// of its front garden, either side of the garden path) and a mailbox at the gate.
export function villagePieces({ chronicle } = {}) {
  const out = [];
  for (const spot of TOWN.village) {
    const at = bearingPoint(spot.bearing, spot.radius);
    const yaw = bearingYaw((spot.bearing + 180) % 360) + ((spot.turn || 0) * Math.PI) / 180;
    out.push({ id: spot.id, kind: spot.kind, asset: spot.asset, x: at.x, z: at.z, yaw, fit: spot.fit, params: spot.params, detail: Boolean(spot.detail), ...(spot.aside ? { aside: true } : {}) });
    if (spot.kind !== "home" || spot.yard === false) continue;
    const street = TOWN.loop.radius + TOWN.loop.width / 2 + TOWN.yard.setback;
    const fenceAt = bearingPoint(spot.bearing, street);
    // Along the street: the tangent at this bearing.
    const tx = Math.cos((spot.bearing * Math.PI) / 180);
    const tz = Math.sin((spot.bearing * Math.PI) / 180);
    const { fence, mailbox } = TOWN.yard;
    for (const side of [-1, 1]) {
      const reach = 0.75 + fence.run / 2;
      out.push({ id: `${spot.id}:fence${side}`, kind: "fence", asset: fence.asset, x: fenceAt.x + tx * side * reach, z: fenceAt.z + tz * side * reach, yaw: bearingYaw((spot.bearing + 180) % 360), fit: { maxWidth: 9 }, params: fence.params, detail: true });
    }
    // At the street, between the loop and the fence, beside the gate.
    const box = bearingPoint(spot.bearing, street - 0.5);
    out.push({ id: `${spot.id}:mailbox`, kind: "mailbox", asset: mailbox.asset, x: box.x + tx * 1.1, z: box.z + tz * 1.1, yaw: bearingYaw((spot.bearing + 180) % 360), fit: { height: mailbox.height }, params: {}, detail: true });
  }
  return [...out, ...chroniclePieces(chronicle), ...plotPieces()];
}

// The plot's "To let" board ({ ..., own: true }: the engine keeps it apart, to take it down for its owner). A
// `board`, not a Chronicle home's `sign`: nobody moves in or out of it.
export function plotPieces() {
  const { sign } = TOWN.plot;
  const at = bearingPoint(sign.bearing, sign.radius);
  return [{ id: `${TOWN.plot.home}:board`, kind: "board", asset: TOWN.forSale.asset, x: at.x, z: at.z, yaw: bearingYaw((sign.bearing + 180) % 360), fit: TOWN.forSale.fit, params: TOWN.forSale.params, detail: false, own: true }];
}

// What stands outside the Chronicle's homes today: a removal van where someone moves in (`chronicle.vans`, home
// ids), a sign where a home stands empty (`chronicle.vacant`). "all" puts every one of them down, which is how
// the footprint test checks they fit (placedModels).
export function chroniclePieces(chronicle) {
  if (!chronicle) return [];
  const all = chronicle === "all";
  const out = [];
  for (const [id, home] of Object.entries(TOWN.chronicleHomes)) {
    if (home.van && (all || chronicle.vans?.includes(id))) {
      const at = bearingPoint(home.van.bearing, home.van.radius);
      out.push({ id: `${id}:van`, kind: "van", asset: TOWN.van.asset, x: at.x, z: at.z, yaw: bearingYaw((home.van.bearing + 180) % 360), fit: TOWN.van.fit, params: TOWN.van.params, detail: false });
    }
    if (home.sign && (all || chronicle.vacant?.includes(id))) {
      const at = bearingPoint(home.sign.bearing, home.sign.radius);
      out.push({ id: `${id}:sign`, kind: "sign", asset: TOWN.forSale.asset, x: at.x, z: at.z, yaw: bearingYaw((home.sign.bearing + 180) % 360), fit: TOWN.forSale.fit, params: TOWN.forSale.params, detail: false });
    }
  }
  return out;
}

// The plot behind the golf ball, as geometry: { id, x, z, half, height } for the box a tap is tested against (as a
// home's is), and `door`, where the citizen stands at the end of its garden path.
export function plotSpot() {
  const spot = TOWN.village.find((entry) => entry.id === TOWN.plot.home);
  const at = bearingPoint(spot.bearing, spot.radius);
  const door = bearingPoint(spot.bearing, spot.radius - spot.depth / 2 - 0.6);
  return { id: spot.id, x: at.x, z: at.z, half: spot.depth / 2, height: 4.4, door };
}

// The garden paths off the Big Loop, to the front of every home, the school and the park: { id, bearing, to }.
export function villageSpurs() {
  return TOWN.village.filter((spot) => spot.depth).map((spot) => ({ id: spot.id, kind: spot.kind, bearing: spot.bearing, to: spot.radius - spot.depth / 2 - 0.6 }));
}

// Every home round the Big Loop that can be tapped, as geometry: { id, x, z, half (metres, half its width
// across), height }. The engine tests a tap against a box this size, since the homes themselves are merged
// into one mesh once the square has loaded. Who lives in each, and what they say, is the people registry
// (src/people/registry.js, `townHouseholds`).
export function homeSpots() {
  return TOWN.village
    .filter((spot) => spot.kind === "home")
    .map((spot) => {
      const at = bearingPoint(spot.bearing, spot.radius);
      const height = spot.fit.height || 4.4;
      const wide = spot.fit.maxWidth || spot.fit.width || spot.depth;
      return { id: spot.id, x: at.x, z: at.z, half: Math.max(spot.depth, wide * 0.8) / 2, height };
    });
}

// THE GOLDEN BALL: every day one golden ball is lost somewhere on the Big Loop, by one of its attractions,
// lying on the town side of the trail. Walk past it and it is found: it counts as five towards cars, as a golden
// ball on the map does (src/lib/lost-balls.js). Everyone has it in the same place on the same (UTC) day.
export const TOWN_BALL = { radius: 0.22, reach: 1.6, along: 5, inset: 0.45 };

function dayHash(day) {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Today's ball: { id ("town:<day>"), landmark (the attraction's id), x, z }. `day` is ballDay()'s "YYYY-MM-DD".
export function townBallSpot(day) {
  const stops = TOWN.landmarks.filter((landmark) => landmark.stop !== false);
  const landmark = stops[dayHash(day) % stops.length];
  const r = TOWN.loop.radius - TOWN.loop.width / 2 - TOWN_BALL.inset;
  // A few degrees past the attraction, so it is not under the walkers who stop to admire it; the other way if
  // that would put it on the road.
  const along = landmark.ballAlong ?? TOWN_BALL.along;
  let at = bearingPoint(landmark.bearing + along, r);
  if (onRoad(at)) at = bearingPoint(landmark.bearing - along, r);
  return { id: `town:${day}`, landmark: landmark.id, x: at.x, z: at.z };
}

// Where to walk to pick it up: the middle of the trail beside it.
export function townBallStep(spot) {
  const r = Math.hypot(spot.x, spot.z) || 1;
  return { x: (spot.x / r) * TOWN.loop.radius, z: (spot.z / r) * TOWN.loop.radius };
}

// Which way a prop in TOWN.props faces, in radians: its own `ry`, the fountain (`face: "centre"`), or, for a
// tree or bush, a turn of its own worked out from its place in the list, so a row of them is not a row of
// copies. `index` is its index in TOWN.props.
export function propYaw(prop, index) {
  if (prop.ry !== undefined) return (prop.ry * Math.PI) / 180;
  const at = propPosition(prop);
  if (prop.face === "centre") return Math.atan2(-at.x, -at.z);
  if (prop.kind === "tree" || prop.kind === "bush") return (index * 2.399) % (Math.PI * 2);
  return 0;
}

// How a model is sized, as fitModel takes it: { height } | { width } | { maxWidth }.
function fitOf(spec) {
  if (spec.fit) return spec.fit;
  if (spec.height) return { height: spec.height };
  if (spec.width) return { width: spec.width };
  return { maxWidth: spec.maxWidth };
}

// Every Polyfork model the square places on the ground, where and how: { id, kind, asset, fit, params, x, z,
// yaw }. Buildings stand back by their real depth, so `depthOf(building)` gives it (the understudy's, unless
// told otherwise). Leaves out what is in the sky, the bunting (overhead) and the daily exhibit (it changes).
// The tests check these against the real models' measured footprints (tests/fixtures/town-footprints.json).
export function placedModels(depthOf = (building) => building.standIn.d) {
  const out = [];
  for (const building of TOWN.buildings) {
    const at = buildingPosition(building, depthOf(building));
    out.push({ id: building.id, kind: "building", asset: building.asset, fit: building.height ? { height: building.height } : { maxWidth: building.maxWidth }, params: building.params, x: at.x, z: at.z, yaw: buildingYaw(building) });
  }
  TOWN.props.forEach((prop, index) => {
    if (prop.sky) return;
    const at = propPosition(prop);
    out.push({ id: `${prop.kind}@${at.x.toFixed(1)},${at.z.toFixed(1)}`, kind: prop.kind, asset: prop.asset, fit: fitOf(prop), params: prop.params, x: at.x, z: at.z, yaw: propYaw(prop, index), ...(prop.lean ? { lean: prop.lean } : {}) });
  });
  for (const landmark of TOWN.landmarks) {
    if (!landmark.asset) continue;
    const at = landmarkPosition(landmark);
    out.push({ id: landmark.id, kind: "landmark", asset: landmark.asset, fit: fitOf(landmark), params: landmark.params, x: at.x, z: at.z, yaw: at.yaw });
  }
  for (const piece of villagePieces({ chronicle: "all" })) out.push({ id: piece.id, kind: piece.kind, asset: piece.asset, fit: piece.fit, params: piece.params, x: piece.x, z: piece.z, yaw: piece.yaw });
  out.push({ id: "fountain", kind: "fountain", asset: TOWN.fountain.asset, fit: { width: TOWN.fountain.radius * 2 }, params: TOWN.fountain.params, x: 0, z: 0, yaw: 0 });
  return out;
}

// The knobs that change a model's shape, not just its colours: what a footprint depends on.
export function shapeKey(model) {
  const knobs = Object.entries(model.params || {})
    .filter(([key, value]) => key !== "colorway" && key !== "tint" && !(typeof value === "string" && value.startsWith("#")))
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const [[fitKind, fitValue]] = Object.entries(model.fit);
  const lean = model.lean ? `,lean=${model.lean}` : "";
  return `${model.asset}|${fitKind}:${fitValue}|${knobs.map(([k, v]) => `${k}=${v}`).join(",")}${lean}`;
}
