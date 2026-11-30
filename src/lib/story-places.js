// The story-places contract: the places the story needs in each province, and the places each district offers,
// in one shared vocabulary, so the province system and the RPG layer stay in lock step
// (docs/story-places.md). PURE DATA plus two small readers. No three.js, no React.
//
// Three parts:
//   PLACE_KINDS    the kinds of place, defined once
//   DISTRICT_SPOTS which places each hand-made district offers, by kind, pointing at ids the district already
//                  has (a building, a feature, or its landmark). The district files are not edited: if one
//                  renames or removes an id named here, tests/story-places.test.js fails.
//   STORY_NEEDS    what the story needs, by province: Volume One and Volume Two today. APPEND ONLY.
// A generated district (src/game/district-generate.js) offers the frozen plan's places: its landmark, its kiosk
// and its green, under those ids, for every province.
//
// The RPG layer (behind its flags, not on main yet) reads `spotsFor` to stage a chapter's beats; the tests read
// everything. Nothing in the game reads this file yet.

export const PLACE_KINDS = {
  gathering: "Where people meet: a green, a beach, a square",
  landmark: "The province's oddity or proudest sight",
  shop: "A business with a keeper",
  hall: "Somewhere for an occasion: a tribunal, a bandstand, a marquee",
  water: "Water a duck could float on: a lagoon, a millstream, a pond",
  pasture: "Open grazing ground, with creatures as scenery",
  lookout: "A high place to see the province from",
  quiet: "A quiet corner: a bench, a jetty, a garden",
};

// What every district offers, hand-made or generated, so a dealt chapter can always find a place for each beat.
export const BASELINE = ["gathering", "landmark", "shop"];

// Each hand-made district's places. `building`, `feature` or `landmark: true` names what the spot is, by an id the
// district already has; `lagoon: true` is the district's own water (its `lagoon` pools), fished from a bank worked out
// from them (lagoonBank in src/game/district-layout.js; milestone 5 section 9.2, the frontier provinces' lakes). `tags` narrow the kind, for a story need that asks for one in particular.
export const DISTRICT_SPOTS = {
  "pink-beak-atoll": [
    { id: "tribunal", kind: "hall", tags: ["tribunal"], building: "tribunal" },
    { id: "lagoon", kind: "water", tags: ["lagoon"], feature: "lagoon" },
    { id: "south-beach", kind: "gathering", tags: ["beach"], feature: "south-beach" },
    { id: "arcade", kind: "shop", building: "arcade" },
    { id: "kiosk", kind: "shop", building: "kiosk" },
    { id: "lookout", kind: "lookout", building: "lookout" },
    { id: "landmark", kind: "landmark", landmark: true },
  ],
  "fondant-hills": [
    { id: "bandstand", kind: "hall", tags: ["judging"], building: "bandstand" },
    { id: "tearoom", kind: "shop", building: "tearoom" },
    { id: "green", kind: "gathering", feature: "green" },
    { id: "landmark", kind: "landmark", tags: ["layer-cake"], landmark: true },
  ],
  "windmill-canton": [
    { id: "windmill-west", kind: "landmark", tags: ["windmills"], building: "windmill-west" },
    { id: "windmill-east", kind: "landmark", tags: ["windmills"], building: "windmill-east" },
    { id: "landmark", kind: "landmark", tags: ["windmills"], landmark: true },
    { id: "millstream", kind: "water", tags: ["millstream"], feature: "millstream" },
    { id: "mill-green", kind: "gathering", feature: "mill-green" },
    { id: "stall", kind: "shop", building: "stall" },
  ],
  "lunar-dairy": [
    { id: "pasture", kind: "pasture", tags: ["cows"], feature: "pasture" },
    { id: "milking-green", kind: "gathering", tags: ["moonlight"], feature: "milking-green" },
    { id: "milkbar", kind: "shop", building: "milkbar" },
    { id: "landmark", kind: "landmark", tags: ["rocket"], landmark: true },
  ],
  // A frontier province's own district (owner, 2026-11-10) keeps the generated plan's places, the same ids, first.
  "cinder-parish": [
    { id: "landmark", kind: "landmark", tags: ["twisted-oak"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["cocoa"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["fire-pit"], feature: "green" },
    { id: "bathhouse", kind: "hall", tags: ["hot-springs"], building: "bathhouse" },
  ],
  "far-shore": [
    { id: "landmark", kind: "landmark", tags: ["lighthouse"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["tea"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["kites"], feature: "green" },
    { id: "boathouse", kind: "quiet", tags: ["harbour"], building: "boathouse" },
    { id: "lake", kind: "water", tags: ["harbour"], lagoon: true },
  ],
  "blossom-prefecture": [
    { id: "landmark", kind: "landmark", tags: ["cherry"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["tea"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["blossom"], feature: "green" },
    { id: "flower-show", kind: "hall", tags: ["judging", "flowers"], building: "flower-show" },
    { id: "greenhouse", kind: "quiet", tags: ["garden"], building: "greenhouse" },
  ],
  "marshmallow-lakes": [
    { id: "landmark", kind: "landmark", tags: ["campfire"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["snacks"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["sing-along"], feature: "green" },
    { id: "picnic-shelter", kind: "hall", tags: ["mess"], building: "picnic-shelter" },
    { id: "lake", kind: "water", tags: ["lake"], lagoon: true },
  ],
  "soggy-bottom": [
    { id: "landmark", kind: "landmark", tags: ["clam"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["fish"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["puddles"], feature: "green" },
    { id: "lake", kind: "water", tags: ["pond"], lagoon: true },
  ],
  "tumbleweed-territory": [
    { id: "landmark", kind: "landmark", tags: ["saguaro"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["diner"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["crossroads"], feature: "green" },
    { id: "general-store", kind: "shop", tags: ["store"], building: "general-store" },
    { id: "water-tower", kind: "lookout", tags: ["water-tower"], building: "water-tower" },
  ],
  "midnight-shire": [
    { id: "landmark", kind: "landmark", tags: ["jack-o-lantern"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["pumpkins"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["moonlight"], feature: "green" },
    { id: "hay-barn", kind: "quiet", tags: ["barn"], building: "hay-barn" },
  ],
  "tall-timbers": [
    { id: "landmark", kind: "landmark", tags: ["mushrooms"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["ranger"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["glade"], feature: "green" },
  ],
  "upper-air": [
    { id: "landmark", kind: "landmark", tags: ["hot-air-balloon"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["weather-stand"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["launch-field"], feature: "green" },
    { id: "boiler-hall", kind: "hall", tags: ["boiler-hall"], building: "boiler-hall" },
    { id: "windpump", kind: "lookout", tags: ["windpump"], building: "windpump" },
  ],
  "grand-bleachers": [
    { id: "landmark", kind: "landmark", tags: ["match-ball"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["refreshment-kiosk"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["pitch"], feature: "green" },
    { id: "press-box", kind: "lookout", tags: ["press-box"], building: "press-box" },
    { id: "players-tunnel", kind: "hall", tags: ["players-tunnel"], building: "players-tunnel" },
  ],
  "chrome-commons": [
    { id: "landmark", kind: "landmark", tags: ["neon-pylon"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["coffee-kiosk"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["timetable-square"], feature: "green" },
    { id: "vertical-farm", kind: "lookout", tags: ["vertical-farm"], building: "vertical-farm" },
  ],
  // Its own district (owner, 2026-11-23).
  "x-airport-terrain-0871f3": [
    { id: "landmark", kind: "landmark", tags: ["departures-board"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["coffee"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["carousel"], feature: "green" },
  ],
  // Its own district (owner, 2026-11-23).
  "x-chronos-hearth-terrain-764465": [
    { id: "landmark", kind: "landmark", tags: ["time-core"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["post"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["campfire"], feature: "green" },
  ],
  // Its own district (owner, 2026-11-23).
  "x-christmas-village-terrain-662c58": [
    { id: "landmark", kind: "landmark", tags: ["village-tree"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["hot-cocoa"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["ice-rink"], feature: "green" },
    // The frozen river, fished through the ice (its pools are the district's lagoon).
    { id: "lake", kind: "water", tags: ["lake", "river"], lagoon: true },
  ],
  // Their own districts (owner, 2026-11-24).
  "x-countryside-railway-terrain-421c5b": [
    { id: "landmark", kind: "landmark", tags: ["umbrellas"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["counter"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["luggage-square"], feature: "green" },
  ],
  "x-medieval-village-terrain-60051b": [
    { id: "landmark", kind: "landmark", tags: ["tower"], landmark: true },
    { id: "kiosk", kind: "shop", tags: ["wool-shop"], building: "kiosk" },
    { id: "green", kind: "gathering", tags: ["wool-market"], feature: "green" },
  ],
};

// A generated district's places: the frozen plan's, the same ids for every province.
export const GENERATED_SPOTS = [
  { id: "landmark", kind: "landmark", landmark: true },
  { id: "kiosk", kind: "shop", building: "kiosk" },
  { id: "green", kind: "gathering", feature: "green" },
];

// What the story needs. APPEND ONLY: an id here is something a volume's data will point at. `for` is the story
// that asked (docs/volumes/); `tags` must all be on the spot that meets it.
export const STORY_NEEDS = [
  // Volume One: the Census (docs/volumes/volume-one.md)
  { id: "v1-fondant-bake", province: "fondant-hills", kind: "hall", tags: ["judging"], for: "volume-one" },
  { id: "v1-canton-windmills", province: "windmill-canton", kind: "landmark", tags: ["windmills"], for: "volume-one" },
  { id: "v1-atoll-tribunal", province: "pink-beak-atoll", kind: "hall", tags: ["tribunal"], for: "volume-one" },
  { id: "v1-dairy-pasture", province: "lunar-dairy", kind: "pasture", tags: ["cows"], for: "volume-one" },
  { id: "v1-dairy-milking", province: "lunar-dairy", kind: "gathering", tags: ["moonlight"], for: "volume-one" },
  // Volume Two: the Great Duck Race (docs/volumes/volume-two.md)
  { id: "v2-canton-start", province: "windmill-canton", kind: "water", tags: ["millstream"], for: "volume-two" },
  { id: "v2-atoll-finish", province: "pink-beak-atoll", kind: "water", tags: ["lagoon"], for: "volume-two" },
  { id: "v2-atoll-tribunal", province: "pink-beak-atoll", kind: "hall", tags: ["tribunal"], for: "volume-two" },
];

// A district's places. A district may declare its own (`district.spots`, the same shape), which is how the province
// engine says what a richer generated district offers; otherwise a hand-made district's list here, or the frozen
// generated plan's.
export function spotsFor(district) {
  if (!district) return [];
  if (Array.isArray(district.spots)) return district.spots;
  if (district.generated) return GENERATED_SPOTS;
  return DISTRICT_SPOTS[district.id] || [];
}

// The spots that meet a need: the right kind, carrying every tag the need asks for.
export function spotsMeeting(district, need) {
  const tags = need.tags || [];
  return spotsFor(district).filter((spot) => spot.kind === need.kind && tags.every((tag) => (spot.tags || []).includes(tag)));
}

// Puttington's places (milestone 5, H4; docs/design/m5-pastimes.md 8.2), in the same vocabulary, so a layer treats
// the town as it treats a district. Each points at something the town already has (src/game/town-layout.js): a
// business (`building`), an attraction on the Big Loop (`attraction`), a piece of the village (`village`), the
// fountain or the road arch. Kept apart from DISTRICT_SPOTS, which lists the walkable districts and nothing else.
// tests/puttington-spots.test.js keeps every id real. APPEND ONLY: a pastime stores spot ids.
export const PUTTINGTON = "puttington";
export const PUTTINGTON_SPOTS = [
  { id: "duck-pond", kind: "water", tags: ["pond", "duck"], attraction: "duck" },
  { id: "fountain", kind: "gathering", tags: ["fountain"], fountain: true },
  { id: "green", kind: "hall", tags: ["judging", "fair", "bandstand"], village: "park" },
  { id: "water-tower", kind: "lookout", tags: ["water-tower"], village: "water-tower" },
  { id: "rank", kind: "gathering", tags: ["cab-rank"], arch: true },
  { id: "library-west", kind: "quiet", tags: ["library"], village: "library-west" },
  { id: "library-east", kind: "quiet", tags: ["library"], village: "library-east" },
  { id: "school", kind: "gathering", tags: ["school"], village: "school" },
  ...["golfball", "windmill", "duck", "rocket", "donut", "pineapple", "gnome", "mushrooms", "hotdog", "snail", "dinosaur"].map((id) => ({ id, kind: "landmark", tags: [id], attraction: id })),
  ...["records", "proshop", "post", "clubhouse", "workshop", "gazette", "garage", "booth"].map((id) => ({ id, kind: "shop", tags: [id], building: id })),
  // The allotment round the Lodging House: its kitchen garden, greenhouse and beehives.
  { id: "allotment", kind: "quiet", tags: ["garden"], village: "lodging-house" },
];

// The places of a place on the story's map: Puttington's, or a district's (`spotsFor`).
export function placeSpots(place, district = null) {
  if (place === PUTTINGTON) return PUTTINGTON_SPOTS;
  return spotsFor(district);
}
