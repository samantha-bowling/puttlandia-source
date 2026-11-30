// Each province's landmark, as data: drawn on the world map (src/lib/world.js scales it to the map) and, at hole
// size, as the set piece a shaped hole wraps round (src/game/hole/models.js; docs/course-pieces.md, section 8).
// PURE DATA.
//
// Each province's landmark on the map: one oversized, slightly absurd roadside attraction in the province's
// theme, in the spirit of Puttington's Big Loop, standing out in its country beside a lane so it can be seen
// from the car. Polyfork assets (linked, never copied), at the map's scale in metres: `height` or `width` is
// the size it is drawn at; `radius` is the ground it needs. `spin` turns a part, `bob` floats it, `pond` sets
// it in a little round pond (that radius), `pedestal` stands it on a plinth. Fit and tone apply: ordinary
// objects only, nothing sacred or ceremonial, no weapons. A province with no entry has no landmark; terrain
// approved later gets none until one is chosen for it here.
export const LANDMARKS = Object.freeze({
  "fondant-hills": { asset: "layer-cake-45d142", height: 9, radius: 7, pedestal: { h: 1.2, r: 5.5 } },
  "windmill-canton": { asset: "windmill-3aad49", height: 17, radius: 7.5, params: { sails: "4" }, spin: { part: "sails", axis: "z", speed: 0.7 } },
  "pink-beak-atoll": { asset: "flamingo-pool-float-be0902", height: 8, radius: 11, pond: 8.5, bob: { amp: 0.25, speed: 0.7 } },
  "lunar-dairy": { asset: "toy-rocket-e51241", height: 17, radius: 6.5, params: { colorway: "red-white", fins: "4" }, pedestal: { h: 0.8, r: 4.2 } },
  "harvest-fair": { asset: "scarecrow-334079", height: 12, radius: 6 },
  "frost-fair": { asset: "candy-cane-eb113b", height: 13, radius: 5, pedestal: { h: 0.6, r: 3 } },
  "blossom-fair": { asset: "sunflower-80ce15", height: 13, radius: 5 },
  "summer-fair": { asset: "sandcastle-ddc562", width: 11, radius: 8 },
  "cinder-parish": { asset: "twisted-dead-oak-49457b", height: 15, radius: 7 },
  "marshmallow-lakes": { asset: "stone-ring-campfire-8a0c6f", width: 9, radius: 7.5 },
  "soggy-bottom": { asset: "giant-clam-6408ba", width: 10, radius: 8, pedestal: { h: 0.5, r: 6 } },
  "tumbleweed-territory": { asset: "saguaro-cactus-6b27eb", height: 16, radius: 6 },
  "far-shore": { asset: "old-lighthouse-48ca6c", height: 18, radius: 6.5 },
  "midnight-shire": { asset: "jack-o-lantern-0b1ddb", height: 8, radius: 7 },
  "blossom-prefecture": { asset: "cherry-tree-a710a9", height: 16, radius: 8, params: { colorway: "yoshino", season: "spring" } },
  "tall-timbers": { asset: "giant-mushroom-cluster-868de6", height: 11, radius: 7 },
  "upper-air": { asset: "hot-air-balloon-a2a511", height: 13, radius: 6, bob: { amp: 1.2, speed: 0.35 }, lift: 6 },
  "grand-bleachers": { asset: "match-ball-0e675d", width: 8, radius: 6, pedestal: { h: 1.4, r: 4 }, spin: { self: true, speed: 0.25 } },
  "chrome-commons": { asset: "neon-sign-pylon-dcc03c", height: 13, radius: 5 },
  // Approved terrain (owner, 2026-11-23), each its district's own landmark: Gate Seven's Departures Board, Last
  // Tuesday's Time Core humming teal, Mistletoe Flats' Village Tree.
  "x-airport-terrain-0871f3": { asset: "departures-board-7b85c8", height: 15, radius: 6, params: { colorway: "terminal-white", columns: "pair", legend: "full" } },
  "x-chronos-hearth-terrain-764465": { asset: "damaged-time-core-2fbf9b", height: 11, radius: 6.5, params: { colorway: "verdigris-relic", power: "flickering", damage: "cracked" } },
  "x-christmas-village-terrain-662c58": { asset: "village-christmas-tree-54277a", height: 14, radius: 5.5, params: { colorway: "classic", decorations: "full", lights: "multicolour", lit: true, snow: 0.6 } },
  "x-countryside-railway-terrain-421c5b": { asset: "own-umbrella-mountain", height: 12, radius: 5.5, params: { colorway: "every-colour" } },
  "x-medieval-village-terrain-60051b": { asset: "own-great-cosy", height: 14, radius: 5, params: { colorway: "harvest" } },
});

// The founding provinces' holes are dressed in the game's original themes, which keep their own ids.
const FOUNDING_THEMES = { "candyland-duchy": "fondant-hills", "clockwork-windmills": "windmill-canton", "flamingo-lagoon": "pink-beak-atoll", "moon-cheese-links": "lunar-dairy" };

// The landmark for a hole's province: by the province, or by the theme it is dressed in (a daily hole wears a
// province's theme; a fair's theme is its own id). Null when it has none.
export function landmarkFor({ provinceId, themeId } = {}) {
  return LANDMARKS[provinceId] || LANDMARKS[themeId] || LANDMARKS[FOUNDING_THEMES[themeId]] || null;
}
