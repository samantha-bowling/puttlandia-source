// The province registry: the one place a province's identity is read from (docs/province-registry-handoff.md).
// PURE: no three.js, no React. Like src/people/registry.js, it joins existing sources and moves none of them:
//   the province, its place, landmark and colours   src/lib/world.js (themes from src/lib/game-data/calendar.js)
//   its hole scenery                                THEME_SCENERY in src/game/asset-manifest.js
//   its district                                    src/game/district-layout.js (hand-made or generated)
//   its kit theme, championship and ball            src/game/district-generate.js, src/lib/province-kit.js
//   its identity words and signatures               src/lib/province-looks.js
//   its course block                                src/lib/province-courses.js
//
// Only `course` may change holes. The generator never imports this module: it is handed `profile.course` as data.
import { districtFor } from "@/game/district-layout";
import { districtTheme } from "@/game/district-generate";
import { THEME_SCENERY } from "@/game/asset-manifest";
import { cleanKit, kitBallName } from "@/lib/province-kit";
import { COURSES, emptyCourse } from "@/lib/province-courses";
import { LOOKS } from "@/lib/province-looks";
import { relationsOf } from "@/lib/relations";
import { spotsFor } from "@/lib/story-places";
import { rolesFor } from "@/lib/story-roles";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";

// A monthly arrival is a frontier province to the world; to the registry it is its own kind.
function kindOf(province) {
  return province.id.startsWith("x-") ? "monthly" : province.kind;
}

// The key a province's course is filed under: its id, or for a fair its theme, the same every year.
export function courseKey(province) {
  return province.kind === "season" ? province.theme.id : province.id;
}

function arrivalOf(province) {
  return EXTRAS.find((entry) => `x-${entry.assetId}` === province.id) || null;
}

// The places a story can name in the district, by their stable ids (docs/province-continuity.md, "Story places").
function storyPlaces(district) {
  if (!district) return [];
  // "lagoon": its water, when it has pools and no feature already names them.
  const lagoon = district.lagoon?.lobes?.length && !district.features.some((f) => f.id === "lagoon") ? ["lagoon"] : [];
  return ["landmark", ...district.features.map((f) => f.id), ...district.buildings.map((b) => b.id), ...lagoon];
}

function profileOf(province, options) {
  const look = LOOKS[province.id] || null;
  const district = districtFor(province.id, options);
  const { theme } = province;
  const course = COURSES[courseKey(province)] || emptyCourse();
  return {
    identity: {
      id: province.id,
      kind: kindOf(province),
      name: province.name,
      shortName: province.shortName,
      icon: province.icon,
      kitTheme: districtTheme(province),
      words: look ? [...look.words] : null,
    },
    palette: {
      turf: theme.turfColor,
      wall: theme.wallColor,
      floor: theme.floorColor,
      accent: theme.accentColor,
      flag: theme.flagColor || null,
      ground: province.ground,
    },
    place: { terrain: province.terrain, kit: province.kit, setting: province.setting, reach: province.reach, landmark: province.landmark },
    district,
    signatures: look ? look.signatures.map((row) => ({ ...row })) : [],
    scenery: THEME_SCENERY[theme.id] || [],
    course: structuredClone(course),
    words: { championship: province.boss.name, ball: kitBallName(cleanKit(arrivalOf(province)?.deal)) || null },
    // `places`: every id a story may name; `spots`: those places by kind (src/lib/story-places.js, docs/story-places.md);
    // `roles`: who fills which role (src/lib/story-roles.js).
    story: { places: storyPlaces(district), spots: spotsFor(district).map((spot) => ({ ...spot })), roles: rolesFor(district) },
    // Long-running relationships with other provinces (src/lib/relations.js, docs/social-web-2.md).
    relations: relationsOf(province.id).map((rel) => ({ ...rel })),
  };
}

// Every province's profile, in the world's own order: founding, the season's fair, the frontier, then each
// monthly arrival in release order. `options` are allProvinces' (`now`), so the fair is that date's.
export function allProvinceProfiles(options = {}) {
  return allProvinces({ extras: EXTRAS, ...options }).map((province) => profileOf(province, options));
}

// One province's profile, or null for no province at all.
export function provinceProfile(id, options = {}) {
  const province = allProvinces({ extras: EXTRAS, ...options }).find((p) => p.id === id);
  return province ? profileOf(province, options) : null;
}