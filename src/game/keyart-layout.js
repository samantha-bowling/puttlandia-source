// The Grand Old Hole: Puttlandia's key art, the scene behind the main menu.
// PURE DATA. No three.js: the engine (keyart.js) draws what this says.
//
// One quintessential mini golf hole on its own small island: tee, a gatehouse to putt through, a windmill
// with a tunnel, a pipe, and a cup beside a lighthouse. Round it, a pond with a bridge, a promenade, and the
// citizens of a tiny eccentric nation going about their day. It belongs to no province and no daily hole.
//
// Seen from above (north is -z, the camera looks north from the south):
//
//            oak        [ windmill ]        oak     lighthouse
//      dinosaur   .------- leg B -------.
//                 |    bench  pond       |  pipe
//      gatehouse [A]    == bridge ==    [C]
//                 |    ring path         |
//         tee  ---'   kiosk  |  cart     '--- cup, gnome officials
//                    ticket booth, flag
//                  ~ promenade, fence, beach ~
//
// Units are metres. People are real size and so are the things they walk among; the landmarks are the size
// a mini golf course builds them (a windmill you could nearly see over). `height` / `width` is the size a
// model is scaled to. `ry` is degrees about Y; a Polyfork model's front faces +z (south, the camera) at 0.
// `hung: true` keeps a model at Polyfork's own size and height instead, for a piece made to fit another (the
// bunting between the lamp posts). Bushes and flowers under a prop's real footprint are cleared once it loads.
//
// To change which model plays a part, edit its `asset`. Find ids with GET https://polyfork.dev/api/assets?q=<words>
// and an asset's knobs with GET https://polyfork.dev/cdn/<id>-params.json.
//
// Motion (all optional), the same words asset-manifest.js uses:
//   spin {part, axis, speed}   rock {part, axis, degrees, speed}   bob {amp, speed}   drift {radius, speed}

// The game palette (tailwind.config.js), so the art and the menu over it are one thing.
const INK = "#1F1B4D";
const PAPER = "#FFF8E7";
const GOLD = "#FFC533";
const POP = "#F0527A";
const BLUSH = "#FFD0DB";
const MINT = "#BDF0DC";
const TURF = "#12B886";

export const KEYART = {
  // Radii from the island's centre: the lawn, the top of the beach, and where the sand goes under the sea.
  island: { lawn: 15.4, sand: 16.5, shore: 19.6, sea: -0.9 },

  // Degrees and metres. The camera sways `sway` degrees either side of `azimuth`, once every `period` seconds.
  // `fitRadius` and `fitHeight` are the part of the island that must stay in view on any screen; where the
  // clear part of the canvas is at least `wideFrom` pixels across, `fitRadiusWide` is used instead.
  camera: { target: [0, 1.4, 0.6], elevation: 23, azimuth: -7, sway: 10, period: 60, fov: 30, fitRadius: 14.2, fitRadiusWide: 16.4, wideFrom: 700, fitHeight: 6.5 },

  // The hole. A lane `halfWidth` either side of a centre line with rounded corners, tee first, cup last.
  lane: {
    halfWidth: 1.25,
    corner: 2.4,
    points: [
      [-8.5, 7.5],
      [-8.5, -5.5],
      [8.5, -5.5],
      [8.5, 6.5],
    ],
    green: 1.9, // the round green the cup sits in
    stripe: 0.8, // length of one stripe of the kerb
  },
  // How long the ball takes from tee to cup, and how long the hole celebrates before the next putt.
  ball: { radius: 0.27, seconds: 9.5, rest: 3.4 },
  // Places the ball leaves the ground: a hump to ride over, a tunnel to vanish into.
  bumps: [{ x: 8.5, z: -2.3, radius: 1.15, height: 0.42 }],
  tunnels: [{ x: 0, z: -5.5, radius: 2.05 }],

  pond: { x: 0, z: 2.2, rx: 2.15, rz: 3.3 },
  // The path round the pond, the straight walk across it, the walk in from the beach, and the promenade.
  ring: { x: 0, z: 2.2, rx: 5.4, rz: 4.8, width: 1.6 },
  entrance: { from: 15.3, width: 2.1 },
  promenade: { radius: 13.95, from: 22, to: 158, width: 1.4 },
  bridge: {
    asset: "arched-foot-bridge-0da34f",
    x: 0,
    z: 2.2,
    ry: 0,
    width: 5.5,
    deck: 0.78, // how high a walker stands at the top of the arch
    params: { length: 4.8, arch: 0.7, plank: PAPER, deck: BLUSH, beam: POP, stone: PAPER, stoneCap: GOLD },
    standIn: { w: 5.5, h: 0.9, d: 1.5, color: POP },
  },
  fence: { asset: "picket-fence-run-9310c1", radius: 15.05, piece: 4, params: { colorway: "classic-white", piece: "straight" }, gaps: [[80, 100], [306, 346]] },

  // The windmill stands on a plinth with a tunnel through it, as it does in the game.
  windmill: {
    asset: "windmill-3aad49",
    x: 0,
    z: -5.5,
    height: 7.6,
    plinth: { w: 4.3, d: 3.6, h: 1.15 },
    params: { stone: PAPER, mortar: GOLD, timber: POP, darkTimber: INK, sails: "4" },
    spin: { part: "sails", axis: "z", speed: 0.9 },
    standIn: { w: 2.8, h: 7.6, d: 2.8, color: PAPER, top: POP },
  },

  // The pin in the cup (its pole shivers when a putt drops), and the crown a hole in one earns.
  flag: { asset: "corner-flag-0b43b0", ry: 90, height: 3.3, flex: "pole", params: { pennant: "triangle", cloth: GOLD, hoist: INK, pole: PAPER, sport: "soccer" }, tint: { cloth: "flag" } },
  crown: { asset: "crown-a294ce", width: 1, params: { colorway: "royal-gold", ruin: 0 } },

  // THE DAILY TOUCH. The island is the same every day except for what today's hole lends it:
  //   - today's EVENT puts its obstacle on show, on a turntable in the middle of the walk in, and (where the
  //     event crowds the lane with an obstacle) on the lane itself, in both `slots`;
  //   - today's PROVINCE lends its colours to anything with a `tint` (the flagpole's flag, the pin, the
  //     turntable's band). `tint: { cloth: "wall" }` means "the `cloth` knob takes today's wall colour".
  // The menu passes `today = { event, colours: { wall, accent, flag } }` to the engine; with none, the lane
  // keeps its usual gnome and cupcake and the turntable is not built.
  daily: {
    exhibit: { x: 0, z: 11.1, plaza: 2.05, plinth: { radius: 0.95, height: 0.55 }, turn: 0.45 },
    // On the lane, off the ball's line. `usual` is what stands there on a day with no lane obstacle.
    slots: [
      { x: -9.25, z: 4.9, ry: 150, usual: "gnome" },
      { x: 7.7, z: 4.1, ry: 0, usual: "bumper" },
    ],
    // Every DETERMINISTIC_EVENTS[...].modifier in src/lib/game-data/calendar.js, and the model it puts on show.
    events: {
      forgiving_par: "crown",
      extra_gnomes: "gnome",
      turbo_pads: "boost",
      bouncy_flamingos: "flamingo",
      extra_molasses: "molasses",
      windmill_friday: "windmill",
      carnival_bumpers: "bumper",
    },
    // `show` is the model's height on the turntable; `lane` its height on the lane (none: never on the lane).
    models: {
      gnome: { asset: "frontyard-gnome-997876", params: { hat: GOLD, plinth: false }, show: 2, lane: 0.95 },
      bumper: { asset: "cupcake-827a79", params: { paper: POP, cream: PAPER }, show: 1.9, lane: 1.05 },
      boost: { asset: "takeaway-coffee-cup-1fd6dd", params: { sleeve: POP, size: "large" }, show: 1.9, lane: 0.95 },
      flamingo: { asset: "flamingo-pool-float-be0902", params: { colorway: "hot-pink" }, show: 1.9, lane: 1.1 },
      molasses: { asset: "barrel-aadc94", params: { lid: false }, show: 1.7, lane: 0.9 },
      // Not a copy of the big one behind it. That one is cream and pink with four sails; this is a squat toy
      // of a mill in mint and green, with a steep cap and five long gold sails.
      windmill: {
        asset: "windmill-3aad49",
        params: { stone: MINT, mortar: PAPER, timber: TURF, darkTimber: GOLD, sails: "5", tallness: 0.75, batter: 0.6, capPitch: 1.3, sailSpan: 1.15 },
        show: 2.8,
        spin: { part: "sails", axis: "z", speed: 1.8 },
      },
      crown: { asset: "crown-a294ce", params: { colorway: "royal-gold", ruin: 0 }, show: 1.1 },
    },
  },

  props: [
    // --- Landmarks ------------------------------------------------------------------------------
    {
      asset: "village-gatehouse-181a9e",
      x: -8.5,
      z: 1.4,
      width: 4.5,
      params: { colorway: "red-shingle", gateState: "wide", plaster: PAPER, shingle: POP, timber: INK },
      standIn: { w: 4.5, h: 5, d: 1.5, color: PAPER, top: POP },
    },
    {
      asset: "old-lighthouse-48ca6c",
      x: 12.3,
      z: -7.9,
      ry: -35,
      height: 9.2,
      params: { colorway: "harbour-red", stripe: POP, band: PAPER, jetty: false },
      standIn: { w: 2.6, h: 9, d: 2.6, color: PAPER, top: POP },
    },
    {
      asset: "concrete-full-pipe-section-00e1b6",
      x: 8.5,
      z: 1.2,
      height: 2.3,
      params: { piece: "full-pipe", graffiti: "none", weathering: 0, concrete: BLUSH, coping: POP, pads: GOLD },
      standIn: { w: 2.2, h: 2.2, d: 2.2, color: BLUSH },
    },
    {
      asset: "concrete-skate-bump-c47f03",
      x: 8.5,
      z: -2.3,
      width: 2.3,
      params: { piece: "low-hump", concrete: GOLD, scuff: PAPER, wear: 0 },
    },
    // The national dinosaur. Nobody remembers commissioning it.
    {
      asset: "brachiosaurus-base",
      x: -12.4,
      z: -5.6,
      ry: 62,
      height: 7,
      params: { coat: "#F58FA8", flank: "#F7A9BC", belly: "#FFE3EA", mottle: POP, muzzle: "#F7A9BC" },
      standIn: { w: 2, h: 6.5, d: 5, color: BLUSH },
    },
    // A gnome of some standing, and three officials at the cup.
    { asset: "frontyard-gnome-997876", x: -12.7, z: 1.2, ry: 80, height: 2.7, params: { colorway: "meadow", hat: POP } },
    { asset: "frontyard-gnome-997876", x: 11, z: 5.6, ry: -100, height: 0.85, params: { colorway: "classic-blue", plinth: false }, cheer: true },
    { asset: "frontyard-gnome-997876", x: 11.1, z: 4.6, ry: -90, height: 0.85, params: { colorway: "meadow", hat: POP, plinth: false }, cheer: true },
    { asset: "frontyard-gnome-997876", x: 11.1, z: 3.6, ry: -80, height: 0.85, params: { colorway: "woodland", hat: GOLD, plinth: false }, cheer: true },

    // Nothing that stands still goes on the promenade, the ring path or the walk in: citizens walk those
    // (tests/keyart.test.js checks the promenade and the ring).
    // --- The way in ------------------------------------------------------------------------------
    { asset: "ticket-booth-d127f8", x: 3.2, z: 11.4, ry: -90, height: 2.6, params: { colorway: "pale-lid", block: BLUSH, coping: POP, plinth: PAPER, precast: PAPER, sign: GOLD, blind: POP }, standIn: { w: 2.2, h: 2.6, d: 2.2, color: PAPER, top: POP } },
    { asset: "ice-cream-kiosk-on-40a568", x: -5.3, z: 10.8, ry: -90, height: 2.9, params: { colorway: "strawberry" }, standIn: { w: 4, h: 2.8, d: 2, color: BLUSH } },
    { asset: "hot-dog-cart-115192", x: 4.7, z: 8.9, ry: -150, height: 2.4, params: { colorway: "papaya-red" } },
    { asset: "barrel-organ-cart-30799d", x: -5.3, z: 8.6, ry: 140, height: 1.6, params: { colorway: "granate" }, spin: { part: "crank", axis: "x", speed: 4 } },
    { asset: "flagpole-7b7806", x: 2.9, z: 14.97, height: 6.4, params: { colorway: "painted-cream", flag: "flown", cloth: POP }, tint: { cloth: "wall" } },
    // The Ministry of Breezes runs its clocks fast.
    { asset: "station-clock-post-eaaf63", x: -2.6, z: 12, height: 3.5, params: { colorway: "royal-blue" }, spin: { part: "hand-minute", axis: "z", speed: -2 } },
    { asset: "signpost-8287c3", x: -3.5, z: 14.8, ry: -12, height: 2.7, params: { colorway: "painted-red" } },
    // The gate. The bunting is a kit piece made to hang between these lamp posts: at its own size, a run of
    // `length` metres has its cord ends at the posts' bunting ring (3.22 m up a 4 m post). So the posts stay at
    // their own 4 m, stand `length` apart, and the bunting is `hung` (not scaled, not set down on the ground).
    { asset: "seafront-lamp-post-28bada", x: -1.9, z: 15, height: 4, params: { colorway: "salt-white" } },
    { asset: "seafront-lamp-post-28bada", x: 1.9, z: 15, height: 4, params: { colorway: "salt-white" } },
    { asset: "bunting-run-2ac207", x: 0, z: 15, hung: true, params: { colorway: "fete-warm", piece: "swag", length: 3.8 } },
    { asset: "spring-rider-c8b8d8", x: 6.1, z: 11.1, ry: -40, height: 1.1, params: { body: "duck", colorway: "sunshine" }, rock: { part: "rocker", axis: "x", degrees: 12, speed: 2.6 } },

    // --- Round the pond ---------------------------------------------------------------------------
    { asset: "park-bench-dc8b62", x: -3.6, z: 0.3, ry: 90, width: 1.9, params: { iron: POP, wood: PAPER } },
    { asset: "park-bench-dc8b62", x: 3.6, z: 4.2, ry: -90, width: 1.9, params: { iron: POP, wood: PAPER } },
    { asset: "globe-lamp-346cb6", x: 4.5, z: 7, height: 3.6, params: { colorway: "harbor-blue" } },
    { asset: "globe-lamp-346cb6", x: -4.5, z: 7, height: 3.6, params: { colorway: "harbor-blue" } },
    { asset: "globe-lamp-346cb6", x: 4.5, z: -2.6, height: 3.6, params: { colorway: "harbor-blue" } },
    { asset: "globe-lamp-346cb6", x: -4.5, z: -2.6, height: 3.6, params: { colorway: "harbor-blue" } },
    { asset: "flamingo-pool-float-be0902", x: 0.5, z: 3.9, ry: 30, height: 1.5, params: { colorway: "hot-pink" }, afloat: true, bob: { amp: 0.05, speed: 1.4 }, drift: { radius: 0.35, speed: 0.25 } },
    { asset: "rubber-duck-e41831", x: -0.7, z: 0.9, ry: 100, height: 0.5, afloat: true, bob: { amp: 0.04, speed: 1.8 } },
    { asset: "rubber-duck-e41831", x: 0.2, z: 0.2, ry: 60, height: 0.5, params: { colorway: "bubblegum-pink" }, afloat: true, bob: { amp: 0.04, speed: 1.6 } },
    { asset: "rubber-duck-e41831", x: -0.9, z: 4.9, ry: -40, height: 0.5, params: { colorway: "sky-blue" }, afloat: true, bob: { amp: 0.04, speed: 2 } },
    ...[
      [-10.4, 6.6],
      [-10.4, 4.3],
      [-6.6, 6.6],
      [-6.6, 4.3],
    ].map(([x, z]) => ({ asset: "remolino-pinwheel-1ca67e", x, z, height: 1.7, params: { colorway: "rainbow" }, spin: { part: "head", axis: "z", speed: 5 } })),

    // --- Greenery --------------------------------------------------------------------------------
    { asset: "oak-tree-50ee7c", x: -6.6, z: -11.4, height: 5.6, params: { leaf: "#6FB55E", leafHi: "#9BD37A" }, standIn: { tree: true, h: 5.6, color: "#7DBB6A" } },
    { asset: "oak-tree-50ee7c", x: 6.2, z: -12.2, ry: 120, height: 5.2, params: { leaf: "#6FB55E", leafHi: "#9BD37A" }, standIn: { tree: true, h: 5.2, color: "#7DBB6A" } },
    { asset: "ornamental-front-yard-tree-c6781a", x: -13.6, z: 4.4, height: 4.4, params: { colorway: "nursery-lime" }, standIn: { tree: true, h: 4.4, color: "#9BD37A" } },
    { asset: "ornamental-front-yard-tree-c6781a", x: 13.5, z: 2.4, ry: 90, height: 4.2, params: { season: "spring" }, standIn: { tree: true, h: 4.2, color: "#F7A9BC" } },
    { asset: "palm-tree-a307da", x: 10.1, z: -11.9, height: 5.8, shore: true, standIn: { tree: true, h: 5.8, color: "#7DBB6A" } },
    { asset: "palm-tree-a307da", x: 14.3, z: -1.6, ry: 200, height: 5 },
    { asset: "flower-bed-708e73", x: -2.2, z: 9.6, width: 1.7, params: { colorway: "cottage-mix" } },
    { asset: "flower-bed-708e73", x: 2.2, z: 9.2, width: 1.7, params: { colorway: "sun-border" } },

    // --- The beach (`shore: true` sets a thing down on the sand, wherever the slope puts it) --------
    { asset: "palm-tree-a307da", x: -12.2, z: 12.2, ry: 60, height: 5.4, shore: true },
    { asset: "palm-tree-a307da", x: 15, z: 8.5, ry: 300, height: 5, shore: true },
    { asset: "beach-parasol-fd4530", x: 11.7, z: 12.7, height: 2.4, params: { colorway: "seaside-pastel" }, shore: true },
    { asset: "striped-deck-chair-70b506", x: 10.6, z: 13.5, ry: 20, height: 1, params: { colorway: "shell-pink" }, shore: true },
    { asset: "striped-deck-chair-70b506", x: 12.7, z: 11.8, ry: 60, height: 1, params: { colorway: "seaglass" }, shore: true },
    { asset: "sandcastle-ddc562", x: -14.6, z: 9.2, width: 2.6, params: { flag: POP }, shore: true },
    { asset: "rowboat-c42d85", x: -6.4, z: 16.6, ry: 68, width: 3.2, params: { hull: POP, sheer: PAPER, inner: PAPER }, shore: true },
  ],

  // Small things strewn over the lawn, kept off the lane, the paths and everything above. Same every visit.
  scatter: [
    { asset: "round-bush-cd2ac0", count: 12, height: 0.9, clear: 1.3, variants: [{ colorway: "summer-bush" }, { colorway: "spring-flush" }] },
    { asset: "wildflower-68d3a1", count: 22, height: 0.7, clear: 0.6, variants: [{ colorway: "meadow-gold" }, { colorway: "poppy-red" }, { colorway: "thistle-violet" }, { colorway: "snow-daisy" }] },
  ],

  // Citizens. All from the approved pool (citizens.js). A walker follows a `route`; `at` is where on it they
  // start (0 to 1), `lane` how far off its centre line they keep, so two can pass. The rest stand about.
  citizenScale: 1.2,
  citizens: [
    { asset: "tour-guide-1b0428", route: "promenade", at: 0.3, speed: 1.25 },
    { asset: "backpacker-f56207", route: "promenade", at: 0.3, behind: 1.5, speed: 1.25 },
    { asset: "student-with-backpack-65d2b4", route: "promenade", at: 0.3, behind: 2.9, speed: 1.25 },
    { asset: "holidaymaker-in-a-sun-2ba5e5", route: "ring", at: 0.08, lane: 0.38, speed: 1.3 },
    { asset: "pirate-captain-91f545", route: "ringBack", at: 0.3, lane: 0.38, speed: 1.45 },
    { asset: "scuba-diver-bdd1c8", route: "crossFront", at: 0.12, speed: 1.1 },
    { asset: "astronaut-explorer-323482", route: "crossBack", at: 0.55, speed: 1.2 },
    { asset: "stage-magician-2ecd48", route: "ring", at: 0.6, lane: 0.38, speed: 1.5 },
    { asset: "professor-14dc4d", route: "ringBack", at: 0.78, lane: 0.38, speed: 1.05 },
    { asset: "bellhop-053c4d", route: "crossBack", at: 0.05, speed: 1.6 },
    { asset: "roller-skater-841ec1", route: "promenade", at: 0.78, speed: 2.1 },
    // Standing about.
    { asset: "suburban-resident-a9db9c", x: -7.75, z: 7.7, ry: -90, role: "golfer" },
    { asset: "team-mascot-abf426", x: 6.4, z: 8.6, ry: 135 },
    { asset: "street-vendor-139de3", x: 5.8, z: 10, ry: -150 },
    { asset: "station-master-1d6a0a", x: 1.55, z: 11.9, ry: -90 },
    { asset: "spectator-d086fe", x: -11, z: 3, ry: 80 },
    { asset: "lake-angler-1c4740", x: 7.4, z: 15.3, ry: 20, shore: true },
  ],

  // The sky and the sea.
  sky: [
    { asset: "hot-air-balloon-a2a511", x: -12, y: 12.5, z: -17, height: 4.2, drift: { radius: 1.8, speed: 0.2 }, bob: { amp: 0.5, speed: 0.5 } },
    { asset: "hot-air-balloon-a2a511", x: 15, y: 16, z: -24, height: 4.6, drift: { radius: 2.2, speed: 0.16 }, bob: { amp: 0.6, speed: 0.4 } },
    { asset: "hot-air-balloon-a2a511", x: 3, y: 20, z: -34, height: 4, drift: { radius: 2.6, speed: 0.14 }, bob: { amp: 0.5, speed: 0.45 } },
    { asset: "towering-cloud-2e00f1", x: -38, y: 3, z: -44, height: 9 },
    { asset: "towering-cloud-2e00f1", x: 34, y: 5, z: -50, ry: 90, height: 11 },
    { asset: "towering-cloud-2e00f1", x: -6, y: 8, z: -70, ry: 200, height: 12 },
    { asset: "towering-cloud-2e00f1", x: 58, y: 4, z: -22, ry: 40, height: 9 },
    { asset: "towering-cloud-2e00f1", x: -58, y: 6, z: -12, ry: 300, height: 10 },
    // Somebody is always arriving.
    { asset: "pirate-sloop-d8ead0", height: 6.5, params: { sail: PAPER, trim: POP, gunPorts: 0 }, sail: { radius: 26.5, speed: 0.035, from: 215 }, bob: { amp: 0.12, speed: 0.9 } },
  ],
};

export function keyArtAssetIds(layout = KEYART) {
  const ids = new Set([layout.bridge.asset, layout.fence.asset, layout.windmill.asset, layout.flag.asset, layout.crown.asset]);
  for (const list of [layout.props, layout.scatter, layout.citizens, layout.sky, Object.values(layout.daily.models)]) for (const item of list) ids.add(item.asset);
  return [...ids];
}

export const KEYART_TINTS = { INK, PAPER, GOLD, POP, BLUSH, MINT, TURF };
