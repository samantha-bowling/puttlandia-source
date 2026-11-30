// The year on Polyfork's models (docs/seasons.md; the garden's own rules in docs/home.md 9.1). PURE DATA and arithmetic,
// no three.js except what a caller hands in.
//
// The game's season (`seasonFor` in src/lib/clock.js, given as `weatherOn(day).season`: harvest Sep to Nov, frost Dec
// to Feb, blossom Mar to May, summer Jun to Aug) given to each Polyfork model in its own words. Summer is every model
// exactly as it has always stood. Keyed by asset id; each entry says, per season, the knobs to set (null takes a knob
// away, so the colorway's own colours come through). Every value was checked against the model's params on
// polyfork.dev (GET https://polyfork.dev/cdn/<id>-params.json) on 2026-11-28; tests/seasons.test.js keeps the options
// that were checked and fails on any value that is not one of them.
//
// What never takes the season, wherever it stands: what the player grows (a bed's crops, the flower beds, the
// sunflower), people, terrains and kits. The garden's pillar (docs/home.md 1) is that nothing the player tends looks
// worse for the time of year, so the crops and flowers are left out of the table altogether, in town too.
//
// Where it applies: a place that follows the year (`SEASONAL_PLACES`, below). A themed province keeps its own look all
// year, on foot, on the map and on its holes alike (the districts and the map are the same models in the same look,
// owner 2026-11-10). The menu's key art never takes it (owner 2026-11-28: it stays the signature image).

// The four, in the year's order from the fair's start (as GARDEN_SEASONS always was).
export const SEASONS = ["harvest", "frost", "blossom", "summer"];

// Most of Polyfork's season knobs read spring, summer, autumn and winter.
const YEAR_KNOB = { harvest: { season: "autumn" }, frost: { season: "winter" }, blossom: { season: "spring" } };
// A tree the player has put in their own garden keeps its leaves through the frost (its autumn), so it never stands bare
// in the garden as if it had died; beyond the fence the trees go bare as they please.
const GARDEN_TREE = { ...YEAR_KNOB, inGarden: { frost: { season: "autumn" } } };
// An evergreen that only knows snow: snow on the boughs in the frost, nothing else all year.
const SNOW_ONLY = { frost: { season: "snow" } };

export const SEASON_LOOKS = {
  // ---- The garden's own table (PR #406, 2026-11-28), unchanged. ----
  // Beyond the fence.
  "apple-tree-ef0ba0": GARDEN_TREE,
  // The oak keeps its brown leaves through the winter, as oaks do (its "dead-oak" is a blighted tree: never used). The
  // town's oaks set their own crown colours, which are dropped so the colorway shows.
  "oak-tree-50ee7c": { harvest: { colorway: "autumn-oak", leaf: null, leafHi: null }, frost: { colorway: "autumn-oak", leaf: null, leafHi: null }, blossom: { colorway: "blossom-oak", leaf: null, leafHi: null } },
  "birch-tree-181b33": { harvest: { colorway: "autumn-birch" }, frost: { colorway: "autumn-birch" } },
  // The cherry has no bare winter: it flowers pale instead, like a winter-flowering cherry.
  "cherry-blossom-tree-3f7ab7": { harvest: { colorway: "autumn-gold" }, frost: { colorway: "pale-blossom" } },
  "maple-tree-65fa12": { harvest: { colorway: "deep-crimson" }, frost: { colorway: "winter-bare" }, blossom: { colorway: "summer-green" } },
  "young-pine-0d7695": SNOW_ONLY,
  "round-bush-cd2ac0": { harvest: { colorway: "autumn-turn" }, blossom: { colorway: "spring-flush" } },
  "columnar-evergreen-shrub-35a00b": { blossom: { colorway: "spring-flush" } },
  "trimmed-foundation-shrub-616ce0": { blossom: { colorway: "spring-flush" } },
  // In the garden: what the weather leaves on a built thing (petals, leaves, a cap of snow), and the trees.
  "watering-can-b22758": YEAR_KNOB,
  "heavy-timber-picnic-table-1ac060": YEAR_KNOB,
  "wheelbarrow-0f8406": YEAR_KNOB,
  "potting-bench-3a85ec": YEAR_KNOB,
  "compost-heap-dfec38": YEAR_KNOB,
  "hammock-on-posts-7d5c47": YEAR_KNOB,
  "greenhouse-53ab6d": YEAR_KNOB,
  "lakeside-swing-tree-02c084": GARDEN_TREE,
  "string-light-run-01ba14": YEAR_KNOB,
  "garden-rock-7f5d60": YEAR_KNOB,
  "camp-notice-board-c0be42": YEAR_KNOB,

  // ---- The rest of the nation (2026-11-28). ----
  // Trees with a season knob: real geometry, not a tint (the maple and the cherry go bare in winter, the plum and the
  // front-yard tree flower in spring).
  "plum-tree-565179": YEAR_KNOB,
  "ornamental-front-yard-tree-c6781a": YEAR_KNOB,
  "cherry-tree-a710a9": YEAR_KNOB,
  "japanese-maple-d2fb29": YEAR_KNOB,
  // The shade tree has no spring: it is in leaf from blossom on.
  "broad-canopy-shade-tree-e7c4a2": { harvest: { season: "autumn" }, frost: { season: "winter" } },
  // The orchard apple's year is its own: fruiting in the harvest, bare in the frost, in blossom in the spring.
  "orchard-apple-tree-b21f85": { harvest: { season: "fruiting" }, frost: { season: "bare" }, blossom: { season: "blossom" } },
  // The fruit tree turns by colorway and drops its fruit by stage.
  "fruit-tree-4bb1af": { harvest: { colorway: "autumn-gold" }, frost: { stage: "bare" }, blossom: { colorway: "spring-bloom", stage: "blossom" } },
  // The broadleaf oak keeps its brown leaves through the winter, as the village oak does.
  "broadleaf-oak-997c22": { harvest: { colorway: "autumn-oak" }, frost: { colorway: "autumn-oak" }, blossom: { colorway: "spring-oak" } },
  // The lineside tree has no bare winter: it keeps its autumn.
  "lineside-tree-97e02a": { harvest: { colorway: "autumn" }, frost: { colorway: "autumn" }, blossom: { colorway: "spring" } },
  // Evergreens: snow on the pines in the frost, spring tips on the campground stand.
  "tall-pine-tree-ab4108": SNOW_ONLY,
  "campground-pine-stand-0bf4f2": YEAR_KNOB,
  // Bushes and the like.
  "azalea-bush-7bb14d": YEAR_KNOB,
  "leafy-bush-d37bba": { harvest: { colorway: "autumn-turn" }, blossom: { colorway: "spring-flush" } },
  "tamarisk-bush-ba4337": { harvest: { colorway: "autumn-turn" } },
  "fern-plant-1559b8": { harvest: { colorway: "autumn-bracken" }, frost: { colorway: "autumn-bracken" }, blossom: { colorway: "spring-flush" } },
  "bamboo-stalk-e4d362": YEAR_KNOB,
  // The waterside.
  "cattail-reed-6abbb3": { harvest: { colorway: "autumn-sedge" }, frost: { colorway: "dry-marsh" }, blossom: { colorway: "spring-shoot" } },
  "reed-bed-bbbefb": YEAR_KNOB,
  "lily-pads-b0c5d0": YEAR_KNOB,
  // The coppice ships in spring (its default), so that is its summer; the frost is its bare cutting time.
  "managed-withy-coppice-5b7759": { harvest: { season: "autumn" }, frost: { season: "winter" } },
  // Cow parsley is flowering or gone over.
  "lineside-cow-parsley-4a8bfd": { harvest: { season: "gone-over" }, frost: { season: "gone-over" } },
  // Built things answer only in winter, with a cap of snow (each says so in its params); the campground's gear the
  // same, with the season's dressing. As in the garden.
  "a-frame-cabin-6cb550": YEAR_KNOB,
  "andon-floor-lantern-b1b7ea": YEAR_KNOB,
  "bangasa-paper-umbrella-402f7b": YEAR_KNOB,
  "basket-of-produce-7420cf": YEAR_KNOB,
  "beehive-2e70bf": YEAR_KNOB,
  "camp-canoe-c65d2a": YEAR_KNOB,
  "canoe-rack-c8126e": YEAR_KNOB,
  "canvas-wall-tent-de8a04": YEAR_KNOB,
  "clothes-line-ee47e4": YEAR_KNOB,
  "compact-tractor-35b84b": YEAR_KNOB,
  "cordwood-pile-b5229b": YEAR_KNOB,
  "creek-footbridge-d35cf7": YEAR_KNOB,
  "dome-tent-9ee59d": YEAR_KNOB,
  "firewood-stack-810f49": YEAR_KNOB,
  "folding-camp-chair-2fc7d1": YEAR_KNOB,
  "gabled-farmhouse-c7534f": YEAR_KNOB,
  "grain-silo-58ca67": YEAR_KNOB,
  "hay-bale-079e8c": YEAR_KNOB,
  "lake-dock-run-f5380e": YEAR_KNOB,
  "lake-rowing-skiff-4916e7": YEAR_KNOB,
  "machiya-townhouse-8ef64e": YEAR_KNOB,
  "milk-churn-895735": YEAR_KNOB,
  "open-front-teahouse-c7dd18": YEAR_KNOB,
  "porch-log-cabin-d2f3ef": YEAR_KNOB,
  "propped-fishing-rod-072978": YEAR_KNOB,
  "red-barn-d41683": YEAR_KNOB,
  "roadside-farm-stand-e218ca": YEAR_KNOB,
  "scarecrow-334079": YEAR_KNOB,
  "signpost-0bf523": YEAR_KNOB,
  "sleeping-bag-730d7d": YEAR_KNOB,
  "split-log-bench-289780": YEAR_KNOB,
  "stone-ring-campfire-8a0c6f": YEAR_KNOB,
  "stream-water-wheel-ea2d68": YEAR_KNOB,
  "swim-raft-6aefb5": YEAR_KNOB,
  "timber-wash-house-c7e7d5": YEAR_KNOB,
  "tool-shed-f61f49": YEAR_KNOB,
  "trailhead-sign-aa29e1": YEAR_KNOB,
  "windpump-tower-1633a9": YEAR_KNOB,
};

// The models the garden's own table named (PR #406): the cottage takes the season on these and no others, so the
// garden is unchanged by the rest of the table (src/game/home-layout.js).
export const GARDEN_LOOKS = Object.freeze(["apple-tree-ef0ba0", "oak-tree-50ee7c", "birch-tree-181b33", "cherry-blossom-tree-3f7ab7", "maple-tree-65fa12", "young-pine-0d7695", "round-bush-cd2ac0", "columnar-evergreen-shrub-35a00b", "trimmed-foundation-shrub-616ce0", "watering-can-b22758", "heavy-timber-picnic-table-1ac060", "wheelbarrow-0f8406", "potting-bench-3a85ec", "compost-heap-dfec38", "hammock-on-posts-7d5c47", "greenhouse-53ab6d", "lakeside-swing-tree-02c084", "string-light-run-01ba14", "garden-rock-7f5d60", "camp-notice-board-c0be42"]);

// Places that follow the year (owner, 2026-11-28: the temperate list as proposed, the borderline three keeping their
// own look). By province id: Puttington, then each walkable province's id as `DISTRICTS` keys it. Everything not
// listed keeps its own look all year: the themed provinces (Pink-Beak Atoll, Lunar Dairy, Cinder Parish, Tumbleweed
// Territory, the Far Shore, Blossom Prefecture, the Midnight Shire, Mistletoe Flats, Sweater Weather, Marshmallow
// Lakes, Fondant Hills, the Upper Air), the four fairs (each one already is its season), a generated district and
// anything new until the owner adds it here. Ids are stored names: never rename one.
export const SEASONAL_PLACES = Object.freeze([
  "puttington",
  "windmill-canton",
  "soggy-bottom",
  "grand-bleachers",
  "x-airport-terrain-0871f3", // Gate Seven
  "x-chronos-hearth-terrain-764465", // Last Tuesday
  "x-countryside-railway-terrain-421c5b", // The Lost Property
  "tall-timbers",
  "chrome-commons",
]);
const FOLLOWS = new Set(SEASONAL_PLACES);

// Whether a place follows the year.
export const followsYear = (placeId) => FOLLOWS.has(placeId);

// The season a place wears today: the day's season where the place follows the year, otherwise null (its own look,
// which is summer's). An unknown season is null too.
export function placeSeason(placeId, season) {
  if (!followsYear(placeId)) return null;
  return SEASONS.includes(season) ? season : null;
}

// A model's params for the season: `params` as they are in summer (or with no season), otherwise with the season's
// knobs set. `inGarden`: a piece standing in the player's garden (not beyond the fence). Never changes `params` itself.
export function seasonalParams(assetId, params, season, { inGarden = false } = {}) {
  const entry = season && season !== "summer" ? SEASON_LOOKS[assetId] : null;
  const look = entry ? (inGarden && entry.inGarden?.[season]) || entry[season] : null;
  if (!look) return params;
  const out = { ...(params || {}) };
  for (const [knob, value] of Object.entries(look)) {
    if (value === null) delete out[knob];
    else out[knob] = value;
  }
  return out;
}

// A frost season with no snow lying: the grass a shade paler, rimed. Never in high contrast, never under snow (the
// weather whitens the ground then), never in any other season. Uses the caller's three.js so the colour is mixed as
// the garden always mixed it (src/game/home.js). `cache` (a Map) keeps each colour's answer.
export const RIME = "#E6EEF2";
export const RIME_AMOUNT = 0.32;
export function rimeColour(THREE, colour, { season, snowy = false, highContrast = false, cache = null } = {}) {
  if (season !== "frost" || snowy || highContrast || !colour) return colour;
  if (cache?.has(colour)) return cache.get(colour);
  const out = `#${new THREE.Color(colour).lerp(new THREE.Color(RIME), RIME_AMOUNT).getHexString()}`;
  cache?.set(colour, out);
  return out;
}

// Whether a ground colour reads as grass (green leads): only grass is rimed, never sand, paving or a moon's dust.
export function grassy(colour) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(colour || ""));
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return g > r && g >= b;
}

// Autumn leaves drifting down: in the harvest, in a place that follows the year, on a day with nothing else falling or
// floating, and never under Calm motion (the weather's effects keep that rule, src/game/weather-fx.js).
export function fallingLeaves(placeId, season, look) {
  if (placeSeason(placeId, season) !== "harvest") return false;
  if (!look) return true;
  return !look.fall && !look.bubbles && !look.leaves;
}
