// A walkable district for any province that has no hand-made one: every frontier province, the season's fair,
// and each monthly arrival (docs/province-continuity.md, phase 3). PURE: no three.js, no storage.
//
// One frozen plan, dressed for the province: its colours, and its landmark (src/game/districts/landmarks.js),
// the map's landmark when the province has one listed there, otherwise its kit theme's. Every generated
// district meets the baseline: a landmark ("landmark"), a business ("kiosk") and a gathering place ("green"),
// always under those ids.
//
//              north gate
//            (landmark)
//   west gate              Kiosk   east gate
//              ( green )
//              south gate
//
// FROZEN. A generated district is released with its province, so nothing here may move once it is out: add
// to it only in ways that leave every existing district as it was (tests/district-landmarks.test.js pins it).
import { LANDMARK_MODELS, THEME_LANDMARKS, landmarkFrom } from "@/game/districts/landmarks";
import { THEME_IDS, cleanKit, suggestTheme } from "@/lib/province-kit";
import { EXTRAS } from "@/lib/world-register";
import { TOWN_TINTS } from "@/game/town-layout";

const { PAPER, POP } = TOWN_TINTS;

// Two "#rrggbb" colours mixed, `t` of the way from a to b.
function mix(a, b, t) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t));
  return `#${out.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}
const hex = (value, fallback) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);

// The kit theme a province is generated from: a monthly arrival's own, dealt at approval; otherwise the one its
// name suggests, or failing that its terrain's (src/lib/province-kit.js).
export function districtTheme(province) {
  // `province.arrival`: the line the owner's desk is previewing, not in the code yet.
  const arrival = province.arrival || EXTRAS.find((entry) => `x-${entry.assetId}` === province.id);
  const dealt = arrival && cleanKit(arrival.deal)?.theme;
  if (dealt) return dealt;
  const byName = suggestTheme(province.name);
  if (byName !== "general") return byName;
  const byTerrain = suggestTheme(String(province.terrain || "").replace(/-/g, " "));
  return THEME_IDS.includes(byTerrain) ? byTerrain : "general";
}

// The landmark's model: the map's, echoed, when it is one the table has; else the theme's.
function landmarkAsset(province, theme) {
  const mapAsset = province.landmark?.asset;
  if (mapAsset && LANDMARK_MODELS[mapAsset]) return { asset: mapAsset, params: province.landmark.params || {} };
  return { asset: THEME_LANDMARKS[theme] || THEME_LANDMARKS.general, params: {} };
}

export function generateDistrict(province) {
  const theme = districtTheme(province);
  const country = hex(province.ground, "#A3CC78");
  const accent = hex(province.theme?.accentColor, "#FFC533");
  const turf = hex(province.theme?.turfColor, "#22c55e");
  const { asset, params } = landmarkAsset(province, theme);
  return {
    id: province.id,
    generated: true,
    theme,
    setting: "inland",
    half: 26,
    walkHalf: 23.5,
    ground: mix(country, "#FFF8E7", 0.35),
    lagoon: { colour: "#6FC3E8", lobes: [] },
    shoreMargin: 0.9,
    citizenRadius: 0.42,
    shorePath: [],
    gates: [
      { side: "north", offset: 0 },
      { side: "east", offset: 0 },
      { side: "south", offset: 0 },
      { side: "west", offset: 0 },
    ],
    spawnInset: 20.5,
    fence: { asset: "picket-fence-run-9310c1", inset: 24.5, length: 4, gap: 6, params: { colorway: "natural-cedar", piece: "straight", tip: "flat" } },
    landmark: landmarkFrom(asset, { x: 0, z: -9, ry: 180, params, colour: accent }),
    buildings: [
      {
        id: "kiosk",
        asset: "coffee-kiosk-406d3e",
        x: 13,
        z: 2,
        ry: -90,
        label: "districtKiosk",
        keeper: null,
        params: { colorway: "sage", hatch: "open" },
        standIn: { w: 4, h: 3.2, d: 4, wall: PAPER, roof: POP, shape: "kiosk" },
      },
    ],
    features: [{ id: "green", x: 0, z: 7, r: 6, colour: mix(turf, "#FFF8E7", 0.55) }],
    props: [
      ...[
        [-6.5, 7, 90],
        [6.5, 8, -90],
        [0, 14, 0],
      ].map(([x, z, ry]) => ({ kind: "bench", asset: "campus-bench-0d6036", x, z, ry, width: 2, solid: 1, params: { colorway: "oak-and-iron" } })),
      ...[
        [-7, 0.5],
        [7.5, 13.5],
      ].map(([x, z]) => ({ kind: "post", asset: "campus-lamp-post-579291", x, z, height: 4.5, solid: 0.35, params: { colorway: "anthracite" } })),
      ...[
        [19, 19],
        [-19, 19],
        [19, -19],
        [-19, -19],
      ].map(([x, z]) => ({ kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", x, z, height: 5, solid: 1.1, params: { colorway: "street-green", season: "summer" } })),
    ],
    look: { surround: country, path: "#EFE3C2", wet: mix(country, "#000000", 0.15) },
    residents: [],
    creatures: [],
  };
}