import { ALMANAC, CRESTS, FLAVOURS, PACKS, cleanPack } from "@/lib/chapters/index";
import { STANDING_STEPS } from "@/rpg/standing";

// Province packs (docs/rpg-design.md 11.1, docs/design/m3a-ground.md 4.1, milestone 3 step 3.6): what the RPG adds to a
// province, and nothing the province system already owns (the place, the people, the holes: `provinceProfile` in
// src/lib/provinces.js). PURE data and readers.
//
// The founding four are written by hand here. Later provinces are dealt at approval into `PACKS` on main's side
// (src/lib/chapters/packs.js, milestone 7), and one shared `cleanPack` will read both shapes; until then `packOf`
// knows only these four and gives null for the rest.
//
// A pack:
//   province   the province id
//   almanac    the almanac page's four entries, each a string key: custom, oddity, pride, saying
//   delegate   the province's greeter, as a person key (`local:<province>:<id>`): stands in the Legation
//   flavour    the flavour permit's id (Freeholder; drawing only, never the ball, the card or what can be seen)
//   companion  the Provincial companion's kind id (Freeholder; milestone 6), or null while it is being chosen
//   crest      the crest's tincture and charge (step 3.6's screens): { tincture: "#RRGGBB", charge }
//   champion   the champion's epilogue (milestone 7), photos (milestone 5) and fish (milestone 5): reserved, null

// APPEND ONLY. The founding four's, the star (a province with no pack yet), then milestone 7's for dealt provinces
// (CRESTS in src/lib/chapters/words.js).
export const CHARGES = Object.freeze(["cake", "sail", "flamingo", "crescent", "star", "key", "bell", "shell", "acorn", "leaf", "wheat", "flake", "sun", "lantern", "cloud", "flame", "flower", "tower"]);

const pack = (province, delegate, flavour, companion = null, crest = null) => {
  const key = province.replace(/-/g, "_");
  return Object.freeze({
    province,
    almanac: Object.freeze({ custom: `provAlm_${key}_custom`, oddity: `provAlm_${key}_oddity`, pride: `provAlm_${key}_pride`, saying: `provAlm_${key}_saying` }),
    delegate: `local:${province}:${delegate}`,
    flavour,
    companion,
    crest: Object.freeze(crest),
    champion: null,
    photos: null,
    fish: null,
  });
};

export const FOUNDING_PACKS = Object.freeze({
  "fondant-hills": pack("fondant-hills", "village-crier", "iced-cup", "lamb", { tincture: "#CC2A5C", charge: "cake" }),
  "windmill-canton": pack("windmill-canton", "lock-keeper", "courtesy-bow", "canton-pigeon", { tincture: "#2A3F8F", charge: "sail" }),
  "pink-beak-atoll": pack("pink-beak-atoll", "beach-warden", "standing-ovation", "atoll-gull", { tincture: "#CC2A5C", charge: "flamingo" }),
  "lunar-dairy": pack("lunar-dairy", "moonwalk-guide", "moon-dust", "moon-cow", { tincture: "#1F1B4D", charge: "crescent" }),
});

// A dealt province's pack (milestone 7, src/lib/chapters/packs.js), read into the founding packs' shape: the almanac's
// words (the owner's custom when the hero touch wrote one), the delegate (the greeter), the flavour permit's effect,
// and the crest. Null for a province with no dealt pack, or one that does not read cleanly.
const dealtCache = new Map();
function dealtPackOf(provinceId) {
  if (!dealtCache.has(provinceId)) dealtCache.set(provinceId, readDealtPack(PACKS, provinceId));
  return dealtCache.get(provinceId);
}

export function readDealtPack(packs, provinceId) {
  const at = packs.findIndex((p) => p.province === provinceId);
  const raw = at >= 0 ? cleanPack(packs[at]) : null;
  let out = null;
  if (raw && raw.almanac.every((i) => i !== null) && raw.chapter.cast.greeter) {
    const alm = ALMANAC[raw.theme];
    const flavour = FLAVOURS[raw.theme][raw.flavour ?? 0];
    out = Object.freeze({
      province: provinceId,
      almanac: Object.freeze({
        custom: raw.hero.custom ? `ch${at + 1}Custom` : alm.customs[raw.almanac[0]].key,
        oddity: alm.oddities[raw.almanac[1]].key,
        pride: alm.prides[raw.almanac[2]].key,
        saying: alm.sayings[raw.almanac[3]].key,
      }),
      delegate: `local:${provinceId}:${raw.chapter.cast.greeter}`,
      flavour: flavour?.effect || null,
      companion: raw.companion,
      crest: null,
      charge: CRESTS[raw.theme][raw.crest ?? 0] || "star",
      champion: raw.champion,
      photos: raw.photos,
      fish: raw.fish,
      dealt: raw,
      part: at + 1,
    });
  }
  return out;
}

// A province's pack by its id: the founding four's, written by hand, or a dealt one; null for the rest.
export function packOf(provinceId) {
  if (Object.hasOwn(FOUNDING_PACKS, String(provinceId))) return FOUNDING_PACKS[provinceId];
  return dealtPackOf(String(provinceId));
}

// worldState's provinces (src/lib/world.js), as the layer reads them: every province, shown or not, with its name, its
// colours and its own stars (Standing's input). `world` is worldState(...)'s result.
export function provincesOf(world) {
  const list = Array.isArray(world?.all) ? world.all : Array.isArray(world?.provinces) ? world.provinces : [];
  return list
    .filter((province) => province && typeof province.id === "string")
    .map((province) => ({
      id: province.id,
      name: String(province.name || ""),
      colors: { accent: province.theme?.accentColor || null, wall: province.theme?.wallColor || null },
      provinceStars: Math.max(0, Math.floor(Number(province.provinceStars) || 0)),
    }));
}

// Freedom of the Province: Standing's top step.
export const FREEDOM = STANDING_STEPS.indexOf("freedom");

// A province's crest: its pack's, or, for a province with no pack yet, its own accent colour and a star.
export function crestOf(provinceId, colors = {}) {
  const pack = packOf(provinceId);
  if (pack?.crest) return pack.crest;
  const accent = /^#[0-9A-Fa-f]{6}$/.test(String(colors?.accent || "")) ? colors.accent : "#6B4A2B";
  // A dealt province's charge (milestone 7), in its own accent colour, which the build contrast-checks.
  return { tincture: accent, charge: pack?.charge || "star" };
}
