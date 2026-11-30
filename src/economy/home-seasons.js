// The Home & Garden engine (owner, 2026-11-23; docs/design/home-garden-counter.md, decisions 12 to 15; canvas row 17).
// Pure, as the dealer is: no React, no storage, nothing from src/rpg/.
//
// The monthly dealer (src/economy/dealer.js) deals New this month. This engine deals what stands at the counter for a
// whole season, every season after the owner's hand-picked first year (HOME_FIXED, December 2026 to November 2027):
//
//   dealSeason({ year, season, reserved, round }) -> { year, season, theme, round, items, rack, surprise }
//
// - items: a centrepiece, two small, three everyday and one large furnishing, from the vetted bases that suit the
//   season (FURNISHING_FIT; once their looks run out, any other of the size, never a festive piece out of season),
//   each a recolour from the season's colours where the piece has a part to tint, else the
//   colourway nearest them; named from the season's words; each combination dealt once.
// - rack: three plain packets of plants that grow in the season (PLANT_SEASONS), beside the four everyday ones.
// - surprise: the season's Ministry Surprise, its pool of seven plants-in-colours from the season and two more that
//   grow only from a Surprise (never dealt anywhere else).
//
// A season is dealt once, shown on the desk, approved, and stored in HOME_SEASONS (src/economy/collections.js); it is
// never dealt again from its seed, as a month is never. The year of a season is the year it starts: Frost 2027 runs
// December 2027 to February 2028.
//
//   seasonProblems(entry, { reserved }) -> [why it cannot go]      seasonOutboxLines(entry) -> [lines for collections.js]
//   surpriseOutcome(piece, key) -> { plant, colorway, only }       seasonYearOf(month) -> { year, season }

import { SEASON_MONTHS } from "@/lib/clock";
// The seasons and each furnishing's fit live with the bases (src/economy/home-garden.js), so the monthly dealer reads them too.
export { FURNISHING_FIT, SEASONS } from "@/economy/home-garden";
import { createSeededRng } from "@/game/rng";
import { FURNISHING_BASES, FURNISHING_FIT, IN_SEASON_ONLY, SEASONS, SEED_BASES, TINTS, colourwaysByTheme, homeKey, homeName, isOdd, tintFits } from "@/economy/home-garden";
import { themeColours } from "@/economy/dealer";
import { THEME_WORDS } from "@/economy/words";
import { colourDistance } from "@/economy/looks";
import { priceOf } from "@/economy/prices";

export const SEASON_THEMES = Object.freeze({ frost: "frost-season", blossom: "blossom", summer: "summer", harvest: "harvest" });
// The first season the engine deals: the hand-picked year runs until then.
export const FIRST_DEALT = Object.freeze({ year: 2027, season: "frost" });


// The seasons each everyday plant grows in, for the rack's seasonal packets and the Surprise's pool.
export const PLANT_SEASONS = Object.freeze({
  tomato: ["summer"],
  strawberry: ["blossom", "summer"],
  sunflower: ["summer"],
  turnip: ["frost", "harvest"],
  pumpkin: ["harvest", "frost"],
  corn: ["summer", "harvest"],
  daisy: ["blossom"],
  dandelion: ["blossom"],
  clover: ["blossom", "summer"],
  carrot: ["frost"],
  broccoli: ["frost"],
  chilli: ["summer"],
  marrow: ["summer"],
  wildflower: ["blossom", "summer"],
  meadowflower: ["blossom", "summer"],
  fescue: ["frost", "harvest"],
  gooseberry: ["summer", "harvest", "frost"],
  pricklypear: ["summer"],
  eggplant: ["summer"],
  pinkpineapple: ["summer"],
  azalea: ["blossom"],
  bougainvillea: ["summer"],
  butterflybush: ["summer"],
  fern: ["blossom", "summer"],
  wheat: ["harvest"],
  cattail: ["summer", "harvest"],
  sagebrush: ["harvest", "frost"],
  taro: ["summer"],
  tulip: ["blossom"],
  radish: ["blossom", "summer"],
  teetree: ["frost", "blossom", "summer", "harvest"],
  snowman: ["frost"],
  present: ["frost"],
  candycane: ["frost"],
  gazingball: ["frost"],
  lollipop: ["blossom"],
  toadstool: ["blossom"],
  cupcakeplant: ["blossom"],
  icecream: ["summer"],
  rubberduck: ["summer"],
  beachball: ["summer"],
  crystal: ["harvest"],
  geode: ["harvest"],
  puffball: ["harvest"],
});

// A plant every one of a season's racks carries (2026-11-23): the Atoll's pink pineapple, every Summer, so a player can
// always grow it for Volume Two's cook-off, whenever they read it.
export const PINNED_RACK = Object.freeze({ summer: Object.freeze(["pinkpineapple"]) });

// The rack's four everyday packets, all year: never among a season's three.
export const EVERYDAY_RACK = Object.freeze(["tomato", "strawberry", "sunflower", "carrot"]);
export const SEASON_SHELF = Object.freeze(["centrepiece", "small", "small", "everyday", "everyday", "everyday", "large"]);
export const SURPRISE_POOL = 7;
// A festive piece only in its own season (the monthly rule too).
const inSeasonOf = (baseId, season) => !IN_SEASON_ONLY[baseId] || IN_SEASON_ONLY[baseId] === season;
export const SURPRISE_ONLY = 2;
// How many of a Surprise's pool may be the season's Odd Seeds: one or two (owner, 2026-11-23).
export const SURPRISE_ODD_MOST = 2;

export const seasonOfMonth = (month) => SEASON_MONTHS.find((s) => s.months.includes(Number(String(month).slice(5, 7))))?.key || null;
// The season a month falls in and the year that season started (January and February belong to the Frost before).
export function seasonYearOf(month) {
  const season = seasonOfMonth(month);
  const year = Number(String(month).slice(0, 4));
  return { year: season === "frost" && Number(String(month).slice(5, 7)) <= 2 ? year - 1 : year, season };
}
export const isDealtSeason = ({ year, season }) =>
  year > FIRST_DEALT.year || (year === FIRST_DEALT.year && SEASONS.indexOf(season) >= SEASONS.indexOf(FIRST_DEALT.season));

// A plain packet, one per plant: the rack's (owner's first year and every dealt season) and nothing else.
export const packetId = (plant) => `shop-home-seed-${plant}`;
const plantBase = (plant) => SEED_BASES.find((b) => b.id === plant);
const plantLooks = (plant) => {
  const base = plantBase(plant);
  return base ? [base.own, ...Object.keys(base.colorways)].filter(Boolean) : [];
};
const pairKey = (pair) => `seed:${pair.plant}:${pair.colorway}`;

// What a Surprise grows, from a key the garden fixes at sowing (the spot and the day): each of the pool and the
// Surprise-only plants as likely as the next, and the same on every device for the same key.
// An Odd Seed in a Surprise is rare but not impossible (owner, 2026-11-23): all of a pool's Odd Seeds together come up
// one sowing in twenty, and the plants share the rest evenly.
export const SURPRISE_ODD_CHANCE = 0.05;
export function surpriseOutcome(piece, key) {
  const all = [...(piece?.pool || []).map((p) => ({ ...p, only: false })), ...(piece?.only || []).map((p) => ({ ...p, only: true }))];
  if (!all.length) return null;
  const odd = all.filter((p) => isOdd(p.plant));
  const plain = all.filter((p) => !isOdd(p.plant));
  const roll = createSeededRng(`surprise|${piece.id}|${key}`)();
  if (!odd.length || !plain.length) return all[Math.floor(roll * all.length)];
  if (roll < SURPRISE_ODD_CHANCE) return odd[Math.floor((roll / SURPRISE_ODD_CHANCE) * odd.length)];
  return plain[Math.floor(((roll - SURPRISE_ODD_CHANCE) / (1 - SURPRISE_ODD_CHANCE)) * plain.length)];
}

function used(reserved, { shelfOnly = false } = {}) {
  return new Set(
    (reserved?.looks || [])
      .filter((p) => !(shelfOnly && p.surprise))
      .map((p) => p.home || homeKey(p))
      .filter(Boolean),
  );
}

// Deals one season. `reserved`: every name and look already taken (desk-shop's reservedFor), so nothing repeats.
export function dealSeason({ year, season, reserved = { names: new Set(), looks: [] }, round = 0 }) {
  const theme = SEASON_THEMES[season];
  const words = THEME_WORDS[theme];
  const colours = themeColours(theme);
  const rng = createSeededRng(`home-season|${year}|${season}|${round}`);
  const pick = (n) => Math.floor(rng() * n);
  const names = new Set(reserved.names);
  const taken = used(reserved);
  const items = [];
  const short = [];
  SEASON_SHELF.forEach((size, i) => {
    const slot = i + 1;
    // The pieces of this size that suit the season first; once their looks are used up, any other of the size (a
    // festive piece never out of its season).
    const sized = FURNISHING_BASES.filter((b) => FURNISHING_FIT[b.id]?.size === size && inSeasonOf(b.id, season) && !items.some((p) => p.base === b.id));
    const suited = sized.filter((b) => FURNISHING_FIT[b.id].seasons.includes(season));
    for (let tries = 0; tries < 120 && sized.length; tries++) {
      const from = tries < 60 && suited.length ? suited : sized;
      const base = from[pick(from.length)];
      const tint = TINTS[base.id];
      const tints = tint
        ? colours.filter(
            (c) =>
              tintFits(base.id, c, colourDistance) &&
              !taken.has(homeKey({ kind: "furnishing", base: base.id, colorway: tint.rest, tint: tint.zone, color: c })),
          )
        : [];
      let look = null;
      if (tints.length) look = { colorway: tint.rest, tint: tint.zone, color: tints[pick(tints.length)] };
      else {
        const way = colourwaysByTheme(base, colours, colourDistance).find(
          (l) => !taken.has(homeKey({ kind: "furnishing", base: base.id, colorway: l.colorway })),
        );
        if (way) look = { colorway: way.colorway, color: way.color };
      }
      if (!look) continue;
      let name = null;
      for (let n = 0; n < 24 && !name; n++) {
        const tried = homeName(words[pick(words.length)], base.noun);
        if (tried && !names.has(tried)) name = tried;
      }
      if (!name) continue;
      const piece = { id: `shop-home-${year}-${season}-${slot}`, kind: "furnishing", tier: size, name, base: base.id, ...look, stage: 3 };
      items.push(piece);
      names.add(name);
      taken.add(homeKey(piece));
      return;
    }
    short.push(slot);
  });
  // The rack: three plants of the season beside the everyday four, in their usual look (a pinned one first).
  const growers = Object.keys(PLANT_SEASONS).filter((p) => PLANT_SEASONS[p].includes(season) && !EVERYDAY_RACK.includes(p) && !isOdd(p) && plantBase(p));
  const rack = [...(PINNED_RACK[season] || [])];
  while (rack.length < 3 && rack.length < growers.length) {
    const plant = growers[pick(growers.length)];
    if (!rack.includes(plant)) rack.push(plant);
  }
  // The Surprise: seven plants-in-colours of the season, then two never dealt anywhere else.
  // One or two of the season's Odd Seeds first (owner, 2026-11-23), then its plants; the Surprise-only two are plants.
  const seasonal = Object.keys(PLANT_SEASONS).filter((p) => PLANT_SEASONS[p].includes(season) && plantBase(p) && !isOdd(p));
  const oddPairs = Object.keys(PLANT_SEASONS)
    .filter((p) => PLANT_SEASONS[p].includes(season) && plantBase(p) && isOdd(p))
    .flatMap((plant) => plantLooks(plant).map((colorway) => ({ plant, colorway })));
  const pairs = seasonal.flatMap((plant) => plantLooks(plant).map((colorway) => ({ plant, colorway })));
  const pool = [];
  const only = [];
  const odds = oddPairs.length ? 1 + pick(SURPRISE_ODD_MOST) : 0;
  for (let tries = 0; tries < 400 && pool.length < odds; tries++) {
    const pair = oddPairs[pick(oddPairs.length)];
    if (!pool.some((p) => p.plant === pair.plant)) pool.push(pair);
  }
  for (let tries = 0; tries < 400 && pool.length < SURPRISE_POOL; tries++) {
    const pair = pairs[pick(pairs.length)];
    if (!pool.some((p) => pairKey(p) === pairKey(pair))) pool.push(pair);
  }
  // Surprise-only: a colourway the shelf could otherwise sell, so none the plant grows in now and none a shelf has
  // sold. Another Surprise's own may come again: it is still only ever grown from a Surprise.
  const shelfTaken = used(reserved, { shelfOnly: true });
  const rare = pairs.filter((p) => p.colorway !== plantBase(p.plant).own && !shelfTaken.has(pairKey(p)) && !pool.some((q) => pairKey(q) === pairKey(p)));
  for (let tries = 0; tries < 400 && only.length < SURPRISE_ONLY && rare.length; tries++) {
    const pair = rare[pick(rare.length)];
    if (!only.some((p) => pairKey(p) === pairKey(pair))) only.push(pair);
  }
  const surprise = {
    id: `shop-home-${year}-${season}-surprise`,
    kind: "seed",
    tier: "surprise",
    name: "Ministry Surprise",
    surprise: true,
    pool,
    only,
    stage: 3,
  };
  return { year, season, theme, round, items, rack, surprise, short };
}

// Why a stored or dealt season cannot go, or []: its shelf's pieces each a vetted base of the right size and season in a
// look that checks out (as the monthly checks do), names from the season's words and unique, its rack three plain
// plants of the season, its Surprise's pool and its two Surprise-only plants real plants in real colours.
export function seasonProblems(entry, { reserved = { names: new Set(), looks: [] } } = {}) {
  const problems = [];
  if (!entry || !SEASONS.includes(entry.season) || !Number.isInteger(entry.year)) return ["season"];
  if (!isDealtSeason(entry)) problems.push("year");
  const theme = SEASON_THEMES[entry.season];
  const colours = themeColours(theme);
  const names = new Set(reserved.names);
  const taken = used(reserved);
  const items = Array.isArray(entry.items) ? entry.items : [];
  if (items.length !== SEASON_SHELF.length) problems.push("shelf");
  items.forEach((p, i) => {
    const size = SEASON_SHELF[i];
    const base = FURNISHING_BASES.find((b) => b.id === p?.base);
    const fit = base && FURNISHING_FIT[base.id];
    const where = `piece ${i + 1}`;
    if (!p || p.id !== `shop-home-${entry.year}-${entry.season}-${i + 1}` || p.kind !== "furnishing" || p.tier !== size || p.stage !== 3)
      return problems.push(where);
    if (!fit || fit.size !== size || !inSeasonOf(base.id, entry.season)) return problems.push(`${where} base`);
    const keys = ["id", "kind", "tier", "name", "base", "colorway", ...(Object.hasOwn(p, "tint") ? ["tint"] : []), "color", "stage"];
    if (Object.keys(p).length !== keys.length || !keys.every((k) => Object.hasOwn(p, k))) return problems.push(`${where} fields`);
    if (p.tint !== undefined) {
      const tint = TINTS[base.id];
      if (!tint || p.tint !== tint.zone || p.colorway !== tint.rest || !colours.includes(p.color) || !tintFits(base.id, p.color, colourDistance))
        return problems.push(`${where} look`);
    } else {
      const way = colourwaysByTheme(base, colours, colourDistance).find((l) => l.colorway === p.colorway);
      if (!way || way.color !== p.color) return problems.push(`${where} look`);
    }
    if (!words(theme).some((w) => homeName(w, base.noun) === p.name)) return problems.push(`${where} name`);
    if (names.has(p.name)) return problems.push(`${where} taken`);
    if (taken.has(homeKey(p))) return problems.push(`${where} look taken`);
    if (!Number.isFinite(priceOf(p.kind, p.tier))) return problems.push(`${where} price`);
    names.add(p.name);
    taken.add(homeKey(p));
    return undefined;
  });
  const rack = Array.isArray(entry.rack) ? entry.rack : [];
  if (
    rack.length !== 3 ||
    new Set(rack).size !== 3 ||
    !rack.every((plant) => PLANT_SEASONS[plant]?.includes(entry.season) && !EVERYDAY_RACK.includes(plant) && !isOdd(plant) && plantBase(plant))
  )
    problems.push("rack");
  if ((PINNED_RACK[entry.season] || []).some((plant) => !rack.includes(plant))) problems.push("rack pinned");
  const s = entry.surprise;
  const real = (pair) => pair && plantLooks(pair.plant).includes(pair.colorway) && PLANT_SEASONS[pair.plant]?.includes(entry.season);
  const surpriseKeys = ["id", "kind", "tier", "name", "surprise", "pool", "only", "stage"];
  if (!s || Object.keys(s).length !== surpriseKeys.length || !surpriseKeys.every((k) => Object.hasOwn(s, k))) problems.push("surprise");
  else {
    if (
      s.id !== `shop-home-${entry.year}-${entry.season}-surprise` ||
      s.kind !== "seed" ||
      s.tier !== "surprise" ||
      s.name !== "Ministry Surprise" ||
      s.surprise !== true ||
      s.stage !== 3
    )
      problems.push("surprise");
    const all = [...(s.pool || []), ...(s.only || [])];
    if ((s.pool || []).length !== SURPRISE_POOL || (s.only || []).length !== SURPRISE_ONLY || !all.every(real) || new Set(all.map(pairKey)).size !== all.length)
      problems.push("surprise pool");
    const shelfTaken = used(reserved, { shelfOnly: true });
    if ((s.only || []).some((p) => p.colorway === plantBase(p.plant)?.own || shelfTaken.has(pairKey(p)))) problems.push("surprise only");
    const odd = (s.pool || []).filter((p) => isOdd(p.plant)).length;
    if (odd < 1 || odd > SURPRISE_ODD_MOST || (s.only || []).some((p) => isOdd(p.plant))) problems.push("surprise odd");
  }
  return problems;
}
const words = (theme) => THEME_WORDS[theme] || [];

// A Surprise as HOME_SEASONS holds it, rebuilt key by key so nothing else a device kept reaches the Outbox (review of #316).
const SURPRISE_KEYS = ["id", "kind", "tier", "name", "surprise", "color", "stage", "returns"];
function cleanSurprise(sp) {
  if (!sp || typeof sp !== "object") return sp;
  const pairs = (list) => (Array.isArray(list) ? list.map((pair) => ({ plant: pair?.plant, colorway: pair?.colorway })) : []);
  const out = {};
  for (const key of SURPRISE_KEYS) if (sp[key] !== undefined) out[key] = sp[key];
  return { ...out, pool: pairs(sp.pool), only: pairs(sp.only) };
}

// The season written out as the line HOME_SEASONS holds, every value quoted (desk-shop's Outbox lines do the same).
export function seasonOutboxLines(entry) {
  const q = (v) => JSON.stringify(v);
  const piece = (p) =>
    `      { ${Object.entries(p)
      .map(([k, v]) => `${k}: ${q(v)}`)
      .join(", ")} },`;
  return [
    `  { year: ${entry.year}, season: ${q(entry.season)}, theme: ${q(entry.theme)}, round: ${entry.round || 0},`,
    "    items: [",
    ...entry.items.map(piece),
    "    ],",
    `    rack: ${q(entry.rack)},`,
    `    surprise: ${q(cleanSurprise(entry.surprise))},`,
    "  },",
  ];
}
