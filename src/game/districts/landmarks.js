// Every walkable district has a landmark: the province's oddity or proudest sight, the thing a player would
// photograph (docs/province-continuity.md, decision 4). PURE DATA, no three.js.
//
// A founding district's landmark echoes its province's landmark on the map (LANDMARKS in src/lib/world.js),
// with the same model. A generated district takes its province's map landmark when it has one listed here,
// otherwise its kit theme's (THEME_LANDMARKS). Fit and tone, as for the map's: ordinary objects only, nothing
// sacred or ceremonial, no weapons. Each is a Polyfork model drawn through the usual pipeline, with a stand-in
// from primitives (src/game/district/stand-ins.js) until it arrives.
//
//   fit     the size it is drawn at on foot, in metres: { height } or { width } (its widest side)
//   size    its size at that fit [w, h, d], measured from the model (tests/fixtures/district-footprints.json),
//           so the stand-in is the model's real size
//   reach   the ground it takes, in metres from its middle: what a citizen walks round. At least its measured
//           footprint below 2 m, and its plinth (tests/district-footprints.test.js)
//   shape   its stand-in: cake, windmill, rocket, flamingo-float, cone, spire, ball, drum, disc or block
//   pedestal  a plinth it stands on, { h, r }
//
// APPEND ONLY, and never change an entry once a district uses it: a released district is frozen.
export const LANDMARK_MODELS = {
  // The founding four, as on the map.
  "layer-cake-45d142": { fit: { height: 6 }, size: [6.94, 6, 7.3], reach: 4.6, shape: "cake", pedestal: { h: 0.8, r: 4.4 } },
  "windmill-3aad49": { fit: { height: 13 }, size: [7.65, 13, 5.66], reach: 3.1, shape: "windmill", spin: { part: "sails", axis: "z", speed: 0.7, rest: Math.PI / 4 } },
  "flamingo-pool-float-be0902": { fit: { height: 4 }, size: [5, 4, 4.38], reach: 2.7, shape: "flamingo-float", bob: { amp: 0.12, speed: 0.35 } },
  "toy-rocket-e51241": { fit: { height: 12 }, size: [8.61, 12, 8.61], reach: 4.6, shape: "rocket", pedestal: { h: 0.6, r: 4.4 } },
  // The kit themes' (src/lib/province-kit.js): ordinary things, far too big.
  "lost-button-46f22a": { fit: { width: 6 }, size: [6, 1.31, 6], reach: 3.2, shape: "disc" },
  "beach-bucket-dc52dd": { fit: { height: 4 }, size: [5.56, 4, 3.77], reach: 3.1, shape: "drum" },
  "pine-cone-e36f37": { fit: { height: 6 }, size: [4.55, 6, 4.56], reach: 2.6, shape: "cone" },
  "cupcake-827a79": { fit: { height: 5 }, size: [3.09, 5, 3.09], reach: 1.9, shape: "drum" },
  "pumpkin-5f977e": { fit: { width: 5 }, size: [5, 4.16, 4.95], reach: 2.9, shape: "ball" },
  "frozen-waterfall-5d1fc6": { fit: { height: 6 }, size: [6.67, 6, 2.72], reach: 2.9, shape: "block" },
  "tumbleweed-077954": { fit: { width: 5 }, size: [5, 4.69, 4.96], reach: 2.8, shape: "ball" },
  "table-candle-lantern-a7b5af": { fit: { height: 6 }, size: [3.12, 6, 3.12], reach: 2.4, shape: "drum" },
  "traffic-cone-247748": { fit: { height: 6 }, size: [3.77, 6, 3.77], reach: 2.9, shape: "cone" },
  "volantin-398e88": { fit: { height: 7 }, size: [0.52, 7, 5.74], reach: 2.6, shape: "block" },
  "roller-skate-1c38cf": { fit: { height: 4 }, size: [1.77, 4, 3.74], reach: 2.1, shape: "block" },
  "geyser-cone-2b5033": { fit: { width: 7 }, size: [7, 2.82, 7], reach: 3.7, shape: "cone" },
  "common-daisy-6b2004": { fit: { height: 8 }, size: [4.85, 8, 4.48], reach: 2.7, shape: "spire" },
  "sensor-dish-6b1108": { fit: { height: 7 }, size: [4.4, 7, 3.36], reach: 2.5, shape: "spire" },
  "classroom-globe-16a96e": { fit: { height: 6 }, size: [4.79, 6, 3.63], reach: 1.2, shape: "ball" },
  // The frontier's and the fairs' map landmarks, for their districts to echo.
  "twisted-dead-oak-49457b": { fit: { height: 9 }, size: [10.38, 9, 5.85], reach: 2.8, shape: "spire" },
  "stone-ring-campfire-8a0c6f": { fit: { width: 6 }, size: [6, 3.53, 5.9], reach: 3.3, shape: "disc" },
  "giant-clam-6408ba": { fit: { width: 6 }, size: [4.59, 3.71, 6], reach: 3.3, shape: "ball" },
  "saguaro-cactus-6b27eb": { fit: { height: 9 }, size: [2.58, 9, 2.46], reach: 1.1, shape: "spire" },
  "old-lighthouse-48ca6c": { fit: { height: 12 }, size: [7.66, 12, 9.22], reach: 4.9, shape: "spire" },
  "jack-o-lantern-0b1ddb": { fit: { height: 4.5 }, size: [4.56, 4.5, 3.58], reach: 2.6, shape: "ball" },
  "cherry-tree-a710a9": { fit: { height: 8 }, size: [8.72, 8, 8.72], reach: 1.2, shape: "ball" },
  "giant-mushroom-cluster-868de6": { fit: { height: 6 }, size: [5, 6, 5], reach: 3.5, shape: "cone" },
  "hot-air-balloon-a2a511": { fit: { height: 9 }, size: [5.38, 9, 5.38], reach: 1.2, shape: "ball" },
  "match-ball-0e675d": { fit: { width: 4 }, size: [4, 3.92, 3.98], reach: 2.8, shape: "ball", pedestal: { h: 1, r: 2.6 } },
  "neon-sign-pylon-dcc03c": { fit: { height: 8 }, size: [2, 8, 2], reach: 1.6, shape: "spire" },
  "scarecrow-334079": { fit: { height: 6 }, size: [4.3, 6, 1.84], reach: 1, shape: "spire" },
  "candy-cane-eb113b": { fit: { height: 7 }, size: [3.09, 7, 0.79], reach: 2.2, shape: "spire", pedestal: { h: 0.5, r: 2 } },
  "sunflower-80ce15": { fit: { height: 8 }, size: [3.6, 8, 1.31], reach: 0.8, shape: "spire" },
  "sandcastle-ddc562": { fit: { width: 7 }, size: [7, 4.48, 7], reach: 4, shape: "block" },
  // The approved terrains' own districts (owner, 2026-11-23): Gate Seven's Departures Board (three storeys), Last
  // Tuesday's Time Core in its crater, Mistletoe Flats' Village Tree.
  "departures-board-7b85c8": { fit: { height: 9 }, size: [5.52, 9, 1.4], reach: 2.9, shape: "block" },
  "damaged-time-core-2fbf9b": { fit: { height: 4.5 }, size: [3.82, 4.5, 3.48], reach: 2, shape: "drum" },
  "village-christmas-tree-54277a": { fit: { height: 9 }, size: [4.4, 9, 4.4], reach: 2.4, shape: "cone" },
  "cafe-parasol-61a313": { fit: { height: 8 }, size: [8.08, 8, 8.08], reach: 1.3, shape: "spire" },
  "watchtower-140f78": { fit: { height: 12 }, size: [4.58, 12, 5.71], reach: 3.5, shape: "drum" },
  // The owner's own: The Lost Property's and Sweater Weather's (2026-11-24).
  "own-umbrella-mountain": { fit: { height: 9 }, size: [8.02, 9, 8.02], reach: 4.1, shape: "cone" },
  "own-great-cosy": { fit: { height: 12 }, size: [4.73, 12, 4.41], reach: 2.8, shape: "drum" },
};

// A kit theme's landmark, for a generated district whose province has none on the map. One per theme in
// KIT_THEMES; a new theme adds its line here.
export const THEME_LANDMARKS = {
  general: "lost-button-46f22a",
  seaside: "beach-bucket-dc52dd",
  woodland: "pine-cone-e36f37",
  sweets: "cupcake-827a79",
  farm: "pumpkin-5f977e",
  frost: "frozen-waterfall-5d1fc6",
  desert: "tumbleweed-077954",
  night: "table-candle-lantern-a7b5af",
  city: "traffic-cone-247748",
  sky: "volantin-398e88",
  sport: "roller-skate-1c38cf",
  volcano: "geyser-cone-2b5033",
  garden: "common-daisy-6b2004",
  space: "sensor-dish-6b1108",
  castle: "classroom-globe-16a96e",
};

// A district's landmark, from a model in the table: where it stands, which way it faces and its colour while
// the model loads. `params` are the model's knobs (a founding landmark's are the map's). Null if the model is
// not in the table.
export function landmarkFrom(asset, { x, z, ry = 180, params = {}, colour = "#FFC533", ...extra } = {}) {
  const model = LANDMARK_MODELS[asset];
  if (!model) return null;
  return { id: "landmark", asset, params, x, z, ry, ...model, colour, ...extra };
}