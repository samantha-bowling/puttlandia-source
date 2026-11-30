// How a Chronicle resident looks: the knobs their Polyfork body is built with. PURE.
//
// Polyfork bodies have no garment slots (surveyed 2026-11-06, qa/polyfork-bodies.js): a resident's look is
// their body, figure, build, age, expression and the colour of each zone. Colours come from a WARDROBE, not
// the game's UI palette (decided 2026-11-06), dealt with outfit rules so people look dressed, not random:
// one statement colour, one or two supporting colours, neutrals for the rest. Skin tones and hair colours
// are dealt separately across a realistic range, and hair greys with age.
//
// Each body's zones are sorted by hand into roles (BODY_ROLES): which zones carry the statement colour, which
// a supporting one, which a neutral, which are leather, skin or hair. Zones not listed keep Polyfork's own
// colour (props, metal, eyes, mouths, straw hats). A body joins BODY_ROLES only after its zones are checked
// in a browser that can reach polyfork.dev. Bodies with named colourways get a colourway instead of
// statement colours.
import { createSeededRng, hashString } from "@/game/rng";

// The wardrobe. Deliberately none of the UI's own colours (pink, gold, mint, ink).
export const WARDROBE = {
  statement: ["#B5532F", "#2F55C8", "#1F7A7A", "#7B3F6E", "#D4A017", "#E8735A", "#2E8B57", "#B22234", "#E07B24", "#6A4C93", "#1E6091", "#A23B72", "#2F4F3A", "#C05A3C", "#E3A72F", "#4A90C2", "#9C7EBD", "#D9452B", "#24584A", "#3B5B92"],
  support: ["#9CAF88", "#C99A9E", "#6C7A89", "#C2963C", "#D8C3A5", "#A9C4DB", "#7A8B4F", "#A28CA6", "#E8B494", "#8FC1B5", "#E9D8A6", "#B07D62"],
  neutral: ["#EFE6D2", "#3A3A3A", "#283A55", "#B08D5B", "#8E8E8E", "#F4F4F2", "#1E1E1E", "#A69C7A", "#5B4636", "#CFC8BC", "#4A5D7E"],
  leather: ["#5B3A29", "#7A4E2D", "#3B2A20", "#8C6A4A", "#2E2E2E"],
};
export const SKIN_TONES = ["#F6D5C0", "#F2C9A0", "#EBC2A3", "#E0A97C", "#D6A67A", "#C98E62", "#A8703F", "#8D5A3B", "#6B4127", "#4E2F1D"];
export const HAIR_COLOURS = ["#1C1612", "#3B2A20", "#6A4A33", "#8B5A2B", "#B5651D", "#C9A66B", "#E3CF9A", "#2E2E38"];
const GREY = "#C8C6CC";
const WHITE_HAIR = "#E8E6EA";
// Hair starts to grey at this age and is fully grey twenty-five town years later.
export const GREYING_FROM = 55;

// Each body's zones by role. `colourways` replaces the statement for bodies that come in named colourways.
export const BODY_ROLES = {
  "villager-40255c": { statement: ["tunic"], support: ["shirt", "apron", "apronTie"], neutral: ["cuff", "strap", "denim", "hose", "waistband"], leather: ["belt", "boot"], skin: ["skin"], shade: ["crease"], hair: ["hair", "brow", "stache", "stubble"] },
  "tradesman-1707b9": { statement: ["tunic"], support: ["shirt", "hatBand"], neutral: ["denim", "waistband"], leather: ["apron", "apronTie", "strap", "pouch", "boot"], skin: ["skin"], shade: [], hair: ["hair"] },
  "farmer-304a43": { statement: ["shirt"], support: ["gingham", "check", "hatBand"], neutral: ["cuff", "denim", "waistband"], leather: ["boot", "glove"], skin: ["skin"], shade: ["crease"], hair: ["hair"] },
  "suburban-resident-a9db9c": { statement: ["shirt"], support: ["undershirt", "cuff"], neutral: ["denim", "waistband", "cargo"], leather: ["boot"], skin: ["skin"], shade: ["crease"], hair: ["hair", "brow"] },
  "cafe-customer-ca7e8e": { statement: ["coat"], support: ["shirt", "coatTrim", "pack", "packTrim"], neutral: ["denim", "waistband", "packStrap", "pouch"], leather: ["boot", "strap"], skin: ["skin"], shade: ["crease"], hair: ["hair", "brow", "stubble"] },
  "holidaymaker-in-a-sun-2ba5e5": { statement: ["cardigan"], support: ["shirt", "coat", "towel", "pack"], neutral: ["denim", "hatBand"], leather: [], skin: ["skin"], shade: [], hair: ["hair"] },
  "hiker-3d1a41": { statement: ["coat"], support: ["cap", "capTrim", "packColor", "packLid", "shirt"], neutral: ["coatTrim", "cuff", "denim", "waistband", "packTrim", "packStrap", "strap", "hatBand", "glove", "gloveCuff", "gloveRim"], leather: ["boot"], skin: ["skin"], shade: ["crease"], hair: ["hair", "beard", "stache", "brow"] },
  "backpacker-f56207": { statement: ["coat"], support: ["shirt", "pack"], neutral: ["denim", "hose", "packStrap"], leather: ["boot"], skin: ["skin"], shade: [], hair: ["hair"] },
  "lake-angler-1c4740": { statement: ["vest"], support: ["shirt", "gingham", "check", "jacket", "cap"], neutral: ["vestFlap", "denim", "denimCuff", "quilt", "flatCap", "hatBand"], leather: [], skin: ["skin"], shade: [], hair: ["hair"] },
  "townswoman-5aa87f": { colourways: ["indigo", "plum", "homespun"], skin: ["skin"], shade: [], hair: ["hair"] },
  "passenger-ac425a": { colourways: ["travel", "olive", "cocoa"], toggles: { hat: [true, false], suitcase: [true, false] }, skin: ["skin"], shade: [], hair: ["hair"] },
};

// Bodies whose `expression` knob exists (surveyed): the others are built with their own face.
const HAS_EXPRESSION = new Set(["villager-40255c", "tradesman-1707b9", "farmer-304a43", "suburban-resident-a9db9c", "cafe-customer-ca7e8e", "hiker-3d1a41"]);

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}
export function mix(a, b, t) {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
}

// A resident's hair on a day: their own colour, greying from GREYING_FROM, white from eighty.
export function hairColour(base, age) {
  if (age >= 80) return WHITE_HAIR;
  if (age <= GREYING_FROM) return base;
  return mix(base, GREY, Math.min(1, (age - GREYING_FROM) / 25));
}

// The outfit a resident was dealt when they arrived: it never changes. Hair greys; clothes do not.
export function outfitFor(resident) {
  const rng = createSeededRng(`chronicle|look|${resident.id}`);
  const statement = pick(rng, WARDROBE.statement);
  const supportA = pick(rng, WARDROBE.support);
  const supportB = rng() < 0.5 ? supportA : pick(rng, WARDROBE.support);
  const neutral = pick(rng, WARDROBE.neutral);
  const trim = pick(rng, WARDROBE.neutral.filter((c) => c !== neutral));
  const leather = pick(rng, WARDROBE.leather);
  const skin = pick(rng, SKIN_TONES);
  const hair = pick(rng, HAIR_COLOURS);
  const roles = BODY_ROLES[resident.body] || {};
  const colourway = roles.colourways ? pick(rng, roles.colourways) : null;
  const toggles = {};
  for (const [knob, options] of Object.entries(roles.toggles || {})) toggles[knob] = pick(rng, options);
  return { statement, supportA, supportB, neutral, trim, leather, skin, hair, colourway, toggles, headwear: pick(rng, ["cap", "bob", "beanie", "none", "brim"]) };
}

// The knobs a resident's body is built with on a day (`age` in town years): pass them to createAsset.
export function paramsFor(resident, age) {
  const roles = BODY_ROLES[resident.body] || {};
  const outfit = outfitFor(resident);
  const params = { figure: resident.figure, build: resident.build, age: age >= 65 ? "old" : "adult" };
  if (HAS_EXPRESSION.has(resident.body)) params.expression = resident.expression;
  if (outfit.colourway) params.colorway = outfit.colourway;
  Object.assign(params, outfit.toggles);
  const set = (zones, colour) => {
    for (const zone of zones || []) params[zone] = colour;
  };
  set(roles.statement, outfit.statement);
  (roles.support || []).forEach((zone, i) => {
    params[zone] = i % 2 === 0 ? outfit.supportA : outfit.supportB;
  });
  (roles.neutral || []).forEach((zone, i) => {
    params[zone] = i === 0 || /denim|waist|cargo|hose|quilt/i.test(zone) ? outfit.neutral : outfit.trim;
  });
  set(roles.leather, outfit.leather);
  set(roles.skin, outfit.skin);
  set(roles.shade, mix(outfit.skin, "#000000", 0.15));
  set(roles.hair, hairColour(outfit.hair, age));
  return params;
}

// What the resident looks like until their model arrives (the shape standInLook in citizens.js returns).
export function standInFor(resident, age) {
  const outfit = outfitFor(resident);
  const h = hashString(`${resident.id}|stand-in`);
  return {
    skin: outfit.skin,
    shirt: outfit.colourway ? outfit.supportA : outfit.statement,
    trousers: outfit.neutral,
    hat: outfit.supportA,
    headwear: age >= 70 && outfit.headwear === "beanie" ? "brim" : outfit.headwear,
    height: (age >= 65 ? 1.6 : 1.66) + (h % 4) * 0.04,
  };
}
