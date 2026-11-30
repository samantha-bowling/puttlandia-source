// Which Polyfork asset plays which role. PURE DATA: add an obstacle look, a scenery prop or a whole
// province by editing this file, with no engine changes.
//
// Asset ids come from the Polyfork catalogue (https://polyfork.dev/assets, or GET /api/assets?q=…).
// Every entry is loaded at runtime from the CDN (see polyfork.js); none of these files live in this repo.
//
// `params` are the asset's own knobs (GET https://polyfork.dev/cdn/<id>-params.json lists them). Values
// starting with "$" are replaced with the active province's palette, so props match the course:
//   $turf  $wall  $floor  $accent  $cream  $ink  $flag
//
// Polyfork models are real-world scale; a mini-golf course is a miniature. `height` (or `width`) is the
// size the model is scaled to, in course units.

// The windmill sits on a plinth with a tunnel for the ball; this is the plinth's height.
export const WINDMILL_PLINTH_HEIGHT = 0.95;

export const OBSTACLE_MODELS = {
  windmill: {
    asset: "windmill-3aad49",
    height: 3.2,
    lift: WINDMILL_PLINTH_HEIGHT,
    params: { stone: "$cream", mortar: "$accent", timber: "$wall", darkTimber: "$ink", sails: "4" },
    // The sails are open to the ball when they form an X, hence the quarter-turn offset.
    spin: { part: "sails", axis: "z", offset: Math.PI / 4 },
  },
  gnome: {
    asset: "frontyard-gnome-997876",
    height: 1.35,
    params: { hat: "$wall", plinth: false },
  },
  flamingo: {
    asset: "flamingo-pool-float-be0902",
    height: 1.15,
    idle: "bob",
  },
  bumper: {
    asset: "cupcake-827a79",
    height: 1.35,
    params: { paper: "$wall", cream: "$cream" },
    idle: "wiggle",
  },
  boost: {
    asset: "takeaway-coffee-cup-1fd6dd",
    height: 0.9,
    offset: [1.02, 0, 0.3],
    params: { sleeve: "$wall", size: "large" },
  },
  molasses: {
    asset: "barrel-aadc94",
    height: 0.85,
    offset: [-0.55, 0, -0.95],
    // Tipped on its side, which is how the molasses got out.
    tilt: [0, 0.6, Math.PI / 2],
    params: { lid: false },
  },
  ramp: {
    asset: "concrete-skate-bump-c47f03",
    width: 1.75,
    params: { piece: "low-hump", concrete: "$accent", scuff: "$cream", wear: 0 },
  },
};

// The pin in the cup. Its pole flexes (rig "pole") when a putt drops.
export const FLAG_MODEL = {
  asset: "corner-flag-0b43b0",
  height: 3,
  params: { pennant: "triangle", cloth: "$flag", hoist: "$ink", pole: "$cream", sport: "soccer" },
  flex: { part: "pole", axis: "x" },
};

// Dropped onto the cup for a hole-in-one.
// The arrow over the next place to go in Puttington (owner, 2026-11-16): Polyfork's cursor, in the game's gold with
// a deep-gold back and an ink line (body, muted, glow). `height` in town units; `turn` turns its tip (top left as made)
// to point straight down. The town's own drawn arrow stands in until it arrives.
export const CUE_MODEL = { asset: "arrow-cursor-7d5415", height: 1.75, turn: (161 * Math.PI) / 180, params: { state: "idle", softness: 0.6, body: "#FFC533", muted: "#D99700", glow: "#1E1B4B" } };

export const CROWN_MODEL = { asset: "crown-a294ce", height: 0.75, params: { colorway: "royal-gold", ruin: 0 } };

// Scenery bands, relative to the course:
//   near    small props hugging the walls        far     big props further out
//   sky     things that float above the far end  clouds  the horizon
// Motion (all optional): spin {part, axis, speed}  rock {part, axis, degrees, speed}  bob {amp, speed}  drift {radius, speed}
const COMMON_SCENERY = [
  { asset: "round-bush-cd2ac0", height: 0.8, count: 5, band: "near" },
  { asset: "ornamental-front-yard-tree-c6781a", height: 3.4, count: 3, band: "far" },
  {
    asset: "wildflower-68d3a1",
    height: 0.75,
    count: 6,
    band: "near",
    variants: [{ colorway: "meadow-gold" }, { colorway: "poppy-red" }, { colorway: "thistle-violet" }],
  },
  {
    asset: "spring-rider-c8b8d8",
    height: 1.3,
    count: 1,
    band: "near",
    params: { body: "duck", colorway: "sunshine" },
    rock: { part: "rocker", axis: "x", degrees: 12, speed: 2.6 },
  },
  { asset: "hot-air-balloon-a2a511", height: 3.4, count: 2, band: "sky", drift: { radius: 1.6, speed: 0.22 }, bob: { amp: 0.35, speed: 0.6 } },
  { asset: "towering-cloud-2e00f1", height: 5.5, count: 4, band: "clouds" },
];

export const THEME_SCENERY = {
  "candyland-duchy": [
    {
      asset: "lollipop-6b90e0",
      height: 2.5,
      count: 6,
      band: "near",
      variants: [{ colorway: "cherry-cream" }, { colorway: "mint" }, { colorway: "grape" }, { colorway: "blue-raspberry" }],
    },
    { asset: "candy-cane-eb113b", height: 2.1, count: 4, band: "near", variants: [{ colorway: "peppermint" }, { colorway: "spearmint" }] },
    { asset: "ice-cream-cone-9d3d4b", height: 2.6, count: 3, band: "far", variants: [{ colorway: "strawberry-cream" }, { colorway: "mint-chip" }] },
    { asset: "layer-cake-45d142", height: 1.7, count: 2, band: "far", variants: [{ colorway: "strawberry-cream" }, { colorway: "lemon-blueberry" }] },
    { asset: "donut-d150f1", width: 1.5, count: 3, band: "near", variants: [{ colorway: "strawberry" }, { colorway: "blueberry" }, { colorway: "matcha" }] },
    { asset: "mushroom-cottage-1135d1", height: 2.8, count: 1, band: "far", params: { colorway: "amanita" } },
    { asset: "chocolate-fountain-5d6fa7", height: 2.3, count: 1, band: "far" },
  ],
  "flamingo-lagoon": [
    { asset: "palm-tree-a307da", height: 5.2, count: 4, band: "far" },
    {
      asset: "flamingo-pool-float-be0902",
      height: 1.5,
      count: 3,
      band: "near",
      variants: [{ colorway: "hot-pink" }, { colorway: "lagoon" }, { colorway: "vegas-gold" }],
      bob: { amp: 0.06, speed: 1.4 },
    },
    { asset: "beach-ball-4b2a9b", height: 0.8, count: 3, band: "near", params: { strand: false }, variants: [{ colorway: "sherbet" }, { colorway: "sea-glass" }] },
    { asset: "beach-parasol-fd4530", height: 2.5, count: 2, band: "far", variants: [{ colorway: "seaside-pastel" }, { colorway: "shell-and-cream" }] },
    { asset: "sandcastle-ddc562", height: 0.95, count: 2, band: "near" },
    {
      asset: "rubber-duck-e41831",
      height: 0.95,
      count: 3,
      band: "near",
      variants: [{ colorway: "classic-yellow" }, { colorway: "bubblegum-pink" }, { colorway: "sky-blue" }],
      bob: { amp: 0.05, speed: 1.8 },
    },
  ],
  "clockwork-windmills": [
    {
      asset: "windmill-3aad49",
      height: 5.6,
      count: 2,
      band: "far",
      variants: [{ colorway: "red-cap" }, { colorway: "sage-frame" }],
      spin: { part: "sails", axis: "z", speed: 0.9 },
    },
    {
      asset: "remolino-pinwheel-1ca67e",
      height: 1.7,
      count: 6,
      band: "near",
      params: { colorway: "rainbow", vanes: 8 },
      spin: { part: "head", axis: "z", speed: 5 },
    },
    { asset: "weathervane-4b2013", height: 2.3, count: 2, band: "near", params: { wear: "kept" }, spin: { part: "vane", axis: "y", speed: 1.4 } },
    {
      asset: "clock-tower-752081",
      height: 7.5,
      count: 1,
      band: "far",
      // The Ministry of Breezes runs its clocks fast. Very fast.
      spin: { part: "minute-hand-front", axis: "z", speed: -3 },
    },
    { asset: "station-clock-post-eaaf63", height: 3.2, count: 2, band: "far", params: { colorway: "royal-blue" }, spin: { part: "hand-minute", axis: "z", speed: -2 } },
  ],
  "moon-cheese-links": [
    // No cheese in the Polyfork catalogue yet, so the Protectorate makes do with gouda-coloured boulders.
    { asset: "garden-rock-7f5d60", height: 0.9, count: 6, band: "near", params: { stone: "$accent", facets: "chunky" } },
    { asset: "toy-rocket-e51241", height: 2.6, count: 3, band: "far", variants: [{ colorway: "red-white" }, { colorway: "navy-gold" }, { colorway: "moon-mono" }] },
    { asset: "giant-mushroom-cluster-868de6", height: 1.7, count: 3, band: "near", params: { colorway: "honey-amber" } },
    { asset: "eggshell-half-d30a1c", height: 1.3, count: 2, band: "far", params: { colorway: "hen" } },
    {
      asset: "comm-satellite-fdc2cd",
      width: 3.2,
      count: 1,
      band: "sky",
      params: { colorway: "polar-white" },
      drift: { radius: 2.4, speed: 0.3 },
      spin: { part: "dish-boom", axis: "y", speed: 0.8 },
    },
  ],
};

// Scenery for the provinces of the world map (src/lib/world.js): the frontier, and the seasonal fairs.
// Keyed by the province's theme id. Each uses props from the kit its terrain comes from, so the dressing
// belongs to the ground it stands on. Trees, rocks and ordinary objects only: nothing sacred, nothing
// ceremonial, no graves and no weapons, whatever else the kit contains.
Object.assign(THEME_SCENERY, {
  "cinder-parish": [
    { asset: "garden-rock-7f5d60", height: 1.1, count: 6, band: "near", params: { stone: "$wall", facets: "chunky" } },
    { asset: "dead-tree-6795fa", height: 4.2, count: 4, band: "far" },
    { asset: "stone-ring-campfire-8a0c6f", height: 0.7, count: 2, band: "near" },
  ],
  "marshmallow-lakes": [
    { asset: "campground-pine-stand-0bf4f2", height: 5.5, count: 4, band: "far" },
    { asset: "dome-tent-9ee59d", height: 1.6, count: 2, band: "far" },
    { asset: "stone-ring-campfire-8a0c6f", height: 0.7, count: 2, band: "near" },
    { asset: "split-log-bench-289780", height: 0.8, count: 2, band: "near" },
  ],
  "soggy-bottom": [
    { asset: "brain-coral-head-7db21a", height: 1.1, count: 4, band: "near" },
    { asset: "soft-coral-tree-450af0", height: 3.2, count: 4, band: "far" },
    { asset: "giant-clam-6408ba", height: 0.9, count: 2, band: "near" },
    { asset: "starfish-772749", width: 0.9, count: 3, band: "near" },
  ],
  "tumbleweed-territory": [
    { asset: "saguaro-cactus-6b27eb", height: 4, count: 4, band: "far" },
    { asset: "tumbleweed-2caa1a", height: 0.9, count: 4, band: "near" },
    { asset: "sagebrush-700b03", height: 0.8, count: 4, band: "near" },
    { asset: "water-tower-on-a-dbc730", height: 6.5, count: 1, band: "far" },
  ],
  "far-shore": [
    { asset: "banana-plant-978d7f", height: 3, count: 4, band: "far" },
    { asset: "toromiro-tree-a50794", height: 4, count: 3, band: "far" },
    { asset: "basalt-boulder-a1929c", height: 1, count: 5, band: "near" },
    { asset: "sugar-cane-clump-b53666", height: 1.8, count: 3, band: "near" },
  ],
  "midnight-shire": [
    { asset: "jack-o-lantern-0b1ddb", height: 0.8, count: 5, band: "near" },
    { asset: "twisted-dead-oak-49457b", height: 5, count: 3, band: "far" },
    { asset: "potted-autumn-mums-08db8c", height: 0.8, count: 3, band: "near" },
    { asset: "porch-straw-bale-c47f80", height: 0.7, count: 3, band: "near" },
  ],
  "blossom-prefecture": [
    { asset: "cherry-tree-a710a9", height: 4.6, count: 4, band: "far" },
    { asset: "japanese-maple-d2fb29", height: 3.6, count: 2, band: "far" },
    { asset: "bamboo-stalk-e4d362", height: 3.4, count: 4, band: "near" },
    { asset: "azalea-bush-7bb14d", height: 0.9, count: 4, band: "near" },
  ],
  "tall-timbers": [
    { asset: "tall-pine-tree-ab4108", height: 6.5, count: 5, band: "far" },
    { asset: "toadstool-257a4a", height: 0.7, count: 4, band: "near" },
    { asset: "fern-plant-1559b8", height: 0.8, count: 4, band: "near" },
    { asset: "fallen-log-1685fb", width: 2.2, count: 2, band: "near" },
  ],
  "upper-air": [
    { asset: "fruit-tree-4bb1af", height: 3.6, count: 3, band: "far" },
    { asset: "brass-water-tower-b0c6d9", height: 6, count: 1, band: "far" },
    { asset: "weathervane-4b2013", height: 2.3, count: 2, band: "near", params: { wear: "kept" }, spin: { part: "vane", axis: "y", speed: 1.4 } },
    { asset: "leafy-bush-d37bba", height: 0.9, count: 4, band: "near" },
  ],
  "grand-bleachers": [
    { asset: "corner-flag-0b43b0", height: 1.8, count: 4, band: "near" },
    { asset: "match-ball-0e675d", height: 0.5, count: 3, band: "near" },
    { asset: "floodlight-mast-4482be", height: 8, count: 2, band: "far" },
    { asset: "match-scoreboard-58f51e", height: 4, count: 1, band: "far" },
  ],
  "chrome-commons": [
    { asset: "sculptural-canopy-tree-681c3d", height: 4.4, count: 4, band: "far" },
    { asset: "faceted-shrub-blob-04ce6b", height: 0.9, count: 5, band: "near" },
    { asset: "neon-sign-pylon-dcc03c", height: 4.5, count: 2, band: "far" },
    { asset: "pastel-flowering-plant-d16a03", height: 0.8, count: 4, band: "near" },
  ],
  "harvest-fair": [
    { asset: "maple-tree-65fa12", height: 5, count: 4, band: "far" },
    { asset: "pumpkin-crop-7de137", height: 0.6, count: 5, band: "near" },
    { asset: "hay-bale-079e8c", height: 0.9, count: 4, band: "near" },
    { asset: "scarecrow-334079", height: 2.2, count: 1, band: "near" },
    { asset: "raked-leaf-pile-a0d860", height: 0.6, count: 3, band: "near" },
    { asset: "sunflower-80ce15", height: 1.8, count: 3, band: "near" },
  ],
  "frost-fair": [
    { asset: "campground-pine-stand-0bf4f2", height: 5.5, count: 4, band: "far" },
    { asset: "tall-pine-tree-ab4108", height: 6.5, count: 3, band: "far" },
    { asset: "stone-ring-campfire-8a0c6f", height: 0.7, count: 2, band: "near" },
    { asset: "garden-rock-7f5d60", height: 0.9, count: 5, band: "near", params: { stone: "$cream", facets: "chunky" } },
  ],
  "blossom-fair": [
    { asset: "orchard-apple-tree-b21f85", height: 4.2, count: 4, band: "far" },
    { asset: "flower-planter-500ed2", height: 0.8, count: 4, band: "near" },
    { asset: "flower-bed-708e73", height: 0.5, count: 3, band: "near" },
    { asset: "beehive-2e70bf", height: 1, count: 2, band: "near" },
  ],
  "summer-fair": [
    { asset: "palm-tree-a307da", height: 5.2, count: 4, band: "far" },
    { asset: "beach-parasol-fd4530", height: 2.5, count: 3, band: "far", variants: [{ colorway: "seaside-pastel" }, { colorway: "shell-and-cream" }] },
    { asset: "striped-deck-chair-70b506", height: 1, count: 3, band: "near" },
    { asset: "sandcastle-ddc562", height: 0.95, count: 2, band: "near" },
    { asset: "beach-ball-4b2a9b", height: 0.8, count: 3, band: "near", params: { strand: false } },
  ],
});

// What grows on a planter and what floats in a pond, in every province.
export const TERRAIN_PROPS = {
  planter: { asset: "round-bush-cd2ac0", height: 0.8 },
  pond: {
    asset: "rubber-duck-e41831",
    height: 0.62,
    variants: [{ colorway: "classic-yellow" }, { colorway: "bubblegum-pink" }, { colorway: "sky-blue" }],
    bob: { amp: 0.04, speed: 1.7 },
  },
};

export function sceneryForTheme(themeId) {
  return [...(THEME_SCENERY[themeId] || []), ...COMMON_SCENERY];
}

// Replace "$token" values with palette colours. Everything else passes through untouched.
export function resolveParams(params, palette) {
  if (!params) return undefined;
  const out = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.startsWith("$")) {
      // An unknown token is dropped so the asset keeps its own default for that knob.
      const colour = palette[value.slice(1)];
      if (colour) out[key] = colour;
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Every asset id a hole needs, so they can be requested up front.
export function assetIdsForHole(hole) {
  const ids = new Set([FLAG_MODEL.asset]);
  for (const obs of hole.obstacles || []) {
    const model = OBSTACLE_MODELS[obs.type];
    if (model) ids.add(model.asset);
  }
  for (const item of sceneryForTheme(hole.theme?.id)) ids.add(item.asset);
  if (hole.blocks?.length) ids.add(TERRAIN_PROPS.planter.asset);
  if (hole.water?.length) ids.add(TERRAIN_PROPS.pond.asset);
  return [...ids];
}
