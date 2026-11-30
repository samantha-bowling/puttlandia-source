// A player's progress through the world: stars earned at each hole, at each tier. Pure arithmetic, shared
// by the browser (which keeps it on the device) and the server (which keeps a copy on the profile), so the
// two can never disagree about what a round was worth.
//
//   progress = { v: 1, pois: { "<poi id>": { "1": { stars, best, aced, plays }, "2": {...} } }, welcomed: [ids], kept?,
//                encore?: { "<poi id>": { t, b, n } } }
//
// `welcomed`: the provinces the player played in their first month, at the Border Crossing
// (docs/monthly-provinces.md). Each stays open for them once it settles, wherever it is on the frontier.
//
// A point of interest (POI) is a place on the map where a hole stands. Each has up to three tiers: making
// par at one tier opens the next, a harder hole on the same spot. Stars earned at every tier count.

export const MAX_TIER = 3;
export const STARS_PER_HOLE = 3;
// How many stars at a tier open the tier above it: par.
export const STARS_TO_PROMOTE = 2;

// One star for finishing, two for par, three for beating par. (A hole in one is not a fourth star: on a
// par 2 it is the same thing as beating par. It earns the ace badge instead.)
export function starsFor(strokes, par) {
  if (!(strokes >= 1)) return 0;
  if (strokes < par) return 3;
  if (strokes === par) return 2;
  return 1;
}

export function emptyProgress() {
  return { v: 1, pois: {}, welcomed: [] };
}

// A province's id as the welcome list keeps it: one approved since launch ("x-<terrain id>"), or a built-in frontier
// province that arrives in a month of its own (the province calendar, owner 2026-11-20). The built-ins are listed here
// as data, since this module imports nothing; tests/province-calendar.test.js holds the list to `arrives` in
// src/lib/world.js. APPEND ONLY.
const WELCOMED = /^x-[a-z0-9-]{3,80}$/;
export const ARRIVING_BUILT_INS = Object.freeze(["tall-timbers", "chrome-commons", "grand-bleachers", "far-shore", "blossom-prefecture", "marshmallow-lakes", "soggy-bottom", "midnight-shire"]);
const welcomable = (id) => typeof id === "string" && (WELCOMED.test(id) || ARRIVING_BUILT_INS.includes(id));
const MAX_WELCOMED = 500;

// The built-in frontier provinces, in the FRONTIER list's order (src/lib/world.js; tests/province-calendar.test.js
// holds the two equal). APPEND ONLY.
export const BUILT_IN_FRONTIER_IDS = Object.freeze(["cinder-parish", "marshmallow-lakes", "soggy-bottom", "tumbleweed-territory", "far-shore", "midnight-shire", "blossom-prefecture", "tall-timbers", "upper-air", "grand-bleachers", "chrome-commons"]);

// `kept`: the built-in frontier provinces a beta player had open at the old prices, when the province calendar
// reached them (owner, 2026-11-20): { on: "YYYY-MM-DD", ids }. They stay open for that player wherever they are in
// the frontier's order. Written once, by `withBetaKept`; absent for everyone else. Merged by the union of the ids and
// the earlier day.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function cleanKept(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.on !== "string" || !DAY.test(raw.on)) return null;
  const ids = [...new Set((Array.isArray(raw.ids) ? raw.ids : []).filter((id) => BUILT_IN_FRONTIER_IDS.includes(id)))].sort();
  return { on: raw.on, ids };
}
function mergeKept(a, b) {
  if (!a || !b) return a || b || null;
  return { on: a.on < b.on ? a.on : b.on, ids: [...new Set([...a.ids, ...b.ids])].sort() };
}

// The frontier the old prices opened (before the province calendar): the k-th built-in at 9 + 7k stars, in the
// list's order, and each set of survey papers opening the next gate the stars had not. FROZEN: this is the record of
// what beta players had, never a rule for anyone new.
export function oldRuleOpen(progress, papers = 0) {
  const stars = totalStars(progress);
  let left = Math.max(0, Math.min(50, Math.floor(Number(papers) || 0)));
  const open = [];
  for (let k = 0; k < BUILT_IN_FRONTIER_IDS.length; k++) {
    if (stars >= 9 + 7 * k) open.push(BUILT_IN_FRONTIER_IDS[k]);
    else if (left > 0) {
      left -= 1;
      open.push(BUILT_IN_FRONTIER_IDS[k]);
    } else break;
  }
  return open;
}

// The day the province calendar reached players, and the last day a beta player's record is taken. A player with a
// day played before CALENDAR_FROM gets `kept` once: the provinces the old prices had opened for them, worked out
// from what they have when this first runs after the change (the first load, or when the account's copy arrives with
// some stars in it). Someone with nothing earned yet is asked again later, so a device that loads before its
// account's copy arrives is not marked empty. After KEEP_UNTIL nobody is.
export const CALENDAR_FROM = "2026-11-22";
export const KEEP_UNTIL = "2026-12-07";
export function withBetaKept(progress, { days = [], papers = 0, today = "" } = {}) {
  if (!progress || progress.kept || !DAY.test(today) || today >= KEEP_UNTIL) return progress;
  if (!(Array.isArray(days) ? days : []).some((day) => typeof day === "string" && day < CALENDAR_FROM)) return progress;
  if (!totalStars(progress) && !(Number(papers) > 0)) return progress;
  return { ...progress, kept: { on: today, ids: oldRuleOpen(progress, papers).sort() } };
}
// The six places a province (2026-11-25) doubled the frontier's prices (src/lib/world.js `unlockStars`). A player
// who played before then keeps the launch provinces the calendar's prices had opened for them (30, 60 and 90 stars, and
// each set of survey papers the next gate the stars had not), added to `kept` so they never lock again. Worked out on
// each load until PRICE_KEEP_UNTIL from the stars then held, as the beta keep is; nothing is ever taken out of `kept`.
// tests/world-progress.test.js holds CALENDAR_LAUNCH to world.js's launch provinces at half their prices.
export const SIX_FROM = "2026-11-25";
export const PRICE_KEEP_UNTIL = "2026-12-09";
export const CALENDAR_LAUNCH = Object.freeze([Object.freeze(["cinder-parish", 30]), Object.freeze(["tumbleweed-territory", 60]), Object.freeze(["upper-air", 90])]);
export function withPriceKept(progress, { days = [], papers = 0, today = "" } = {}) {
  if (!progress || !DAY.test(today) || today >= PRICE_KEEP_UNTIL) return progress;
  if (!(Array.isArray(days) ? days : []).some((day) => typeof day === "string" && day < SIX_FROM)) return progress;
  const stars = totalStars(progress);
  let left = Math.max(0, Math.min(50, Math.floor(Number(papers) || 0)));
  const open = [];
  for (const [id, price] of CALENDAR_LAUNCH) {
    if (stars >= price) open.push(id);
    else if (left > 0) {
      left -= 1;
      open.push(id);
    } else break;
  }
  const have = progress.kept?.ids || [];
  if (open.every((id) => have.includes(id))) return progress;
  return { ...progress, kept: mergeKept(progress.kept || null, { on: today, ids: [...new Set(open)].sort() }) };
}

function cleanWelcomed(list) {
  return [...new Set((Array.isArray(list) ? list : []).filter(welcomable))].sort().slice(0, MAX_WELCOMED);
}

// The progress with a province welcomed.
export function withWelcomed(progress, provinceId) {
  const welcomed = cleanWelcomed([...(progress?.welcomed || []), provinceId]);
  return { ...progress, welcomed };
}

const validTier = (tier) => Number.isInteger(tier) && tier >= 1 && tier <= MAX_TIER;

// Anything read from storage or sent over the network is cleaned before use: unknown shapes become empty,
// numbers are kept inside what a round can actually produce.
export function sanitizeProgress(raw) {
  const out = emptyProgress();
  if (!raw || typeof raw !== "object") return out;
  out.welcomed = cleanWelcomed(raw.welcomed);
  const keptRecord = cleanKept(raw.kept);
  if (keptRecord) out.kept = keptRecord;
  if (!raw.pois || typeof raw.pois !== "object") {
    const encore = cleanEncore(raw.encore);
    if (encore) out.encore = encore;
    return out;
  }
  let kept = 0;
  for (const [poiId, tiers] of Object.entries(raw.pois)) {
    if (kept >= 2000 || typeof poiId !== "string" || poiId.length > 80 || !tiers || typeof tiers !== "object") continue;
    const clean = {};
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const rec = tiers[tier];
      if (!rec || typeof rec !== "object") continue;
      const stars = Math.max(0, Math.min(STARS_PER_HOLE, Math.floor(Number(rec.stars) || 0)));
      if (!stars) continue;
      clean[tier] = {
        stars,
        best: Math.max(1, Math.min(50, Math.floor(Number(rec.best) || 50))),
        aced: Boolean(rec.aced),
        plays: Math.max(1, Math.min(100000, Math.floor(Number(rec.plays) || 1))),
      };
    }
    if (Object.keys(clean).length) {
      out.pois[poiId] = clean;
      kept += 1;
    }
  }
  const encore = cleanEncore(raw.encore);
  if (encore) out.encore = encore;
  return out;
}

export function tierRecord(progress, poiId, tier) {
  return progress?.pois?.[poiId]?.[tier] || null;
}

// The highest tier open at this hole: tier 1, plus one for every tier below it that has been made in par.
export function unlockedTier(progress, poiId) {
  let tier = 1;
  while (tier < MAX_TIER && (tierRecord(progress, poiId, tier)?.stars || 0) >= STARS_TO_PROMOTE) tier += 1;
  return tier;
}

export function poiStars(progress, poiId) {
  let sum = 0;
  for (let tier = 1; tier <= MAX_TIER; tier++) sum += tierRecord(progress, poiId, tier)?.stars || 0;
  return sum;
}

export function totalStars(progress) {
  let sum = 0;
  for (const poiId of Object.keys(progress?.pois || {})) sum += poiStars(progress, poiId);
  return sum;
}

// A finished round. Stars only ever go up: a worse round later never takes one away.
// `ace`: whether the card is an ace (src/lib/round.js); an Ace on Appeal earns its stars but never `aced`.
export function recordResult(progress, poiId, tier, strokes, par, { ace = strokes === 1 } = {}) {
  const earned = starsFor(strokes, par);
  if (!earned || !validTier(tier) || typeof poiId !== "string" || !poiId) {
    return { progress, stars: earned, gained: 0, aced: ace, firstClear: false };
  }
  const before = tierRecord(progress, poiId, tier);
  const stars = Math.max(before?.stars || 0, earned);
  const next = {
    v: 1,
    welcomed: progress.welcomed || [],
    ...(progress.kept ? { kept: progress.kept } : {}),
    ...(progress.encore ? { encore: progress.encore } : {}),
    pois: {
      ...progress.pois,
      [poiId]: {
        ...(progress.pois[poiId] || {}),
        [tier]: {
          stars,
          best: Math.min(before?.best || 50, Math.max(1, Math.floor(strokes))),
          aced: Boolean(before?.aced) || ace,
          plays: (before?.plays || 0) + 1,
        },
      },
    },
  };
  return { progress: next, stars: earned, gained: stars - (before?.stars || 0), aced: ace, firstClear: !before };
}

// Two copies of one player's progress (this device's and the profile's): keep the better of each.
export function mergeProgress(a, b) {
  const out = emptyProgress();
  const left = sanitizeProgress(a);
  const right = sanitizeProgress(b);
  out.welcomed = cleanWelcomed([...left.welcomed, ...right.welcomed]);
  const keptRecord = mergeKept(left.kept, right.kept);
  if (keptRecord) out.kept = keptRecord;
  for (const poiId of new Set([...Object.keys(left.pois), ...Object.keys(right.pois)])) {
    const merged = {};
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const x = left.pois[poiId]?.[tier];
      const y = right.pois[poiId]?.[tier];
      if (!x && !y) continue;
      merged[tier] = {
        stars: Math.max(x?.stars || 0, y?.stars || 0),
        best: Math.min(x?.best || 50, y?.best || 50),
        aced: Boolean(x?.aced || y?.aced),
        plays: Math.max(x?.plays || 0, y?.plays || 0),
      };
    }
    out.pois[poiId] = merged;
  }
  const encore = mergeEncore(left.encore, right.encore);
  if (encore) out.encore = encore;
  return out;
}

// --- Encore (version 4, owner 2026-11-22) ---------------------------------------------------------------------
// At a hole whose tier 3 is made in par (STARS_TO_PROMOTE), Encore opens: tier 4, a new hole on the same spot, then
// 5, and so on with no end, each opened by making par on the one before. Encore pays coins, never stars, and never
// counts toward a province's stars, its championship or Standing. Kept small: per hole only the Encore tier now open
// (`t`), the best card on it (`b`, 0 for none yet) and how many Encore rounds were played there (`n`).
export const ENCORE_FROM = MAX_TIER + 1;
const MAX_ENCORE = 9999;
const MAX_ENCORE_HOLES = 2000;
const ENCORE_ID = /^[a-z0-9-]{1,80}:[0-9]{1,2}$/;
function cleanEncore(raw) {
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  let count = 0;
  for (const [poiId, rec] of Object.entries(raw)) {
    if (count >= MAX_ENCORE_HOLES) break;
    if (!ENCORE_ID.test(poiId) || !rec || typeof rec !== "object") continue;
    const t = Math.max(ENCORE_FROM, Math.min(MAX_ENCORE, Math.floor(Number(rec.t) || ENCORE_FROM)));
    const b = Math.max(0, Math.min(50, Math.floor(Number(rec.b) || 0)));
    const n = Math.max(0, Math.min(100000, Math.floor(Number(rec.n) || 0)));
    out[poiId] = { t, b, n };
    count += 1;
  }
  return count ? out : null;
}
function mergeEncore(a, b) {
  if (!a || !b) return a || b || null;
  const out = {};
  for (const poiId of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[poiId];
    const y = b[poiId];
    if (!x || !y) {
      out[poiId] = x || y;
      continue;
    }
    // The further Encore wins; on the same one, the better card (0 is none yet).
    const t = Math.max(x.t, y.t);
    const cards = [x, y].filter((rec) => rec.t === t && rec.b > 0).map((rec) => rec.b);
    out[poiId] = { t, b: cards.length ? Math.min(...cards) : 0, n: Math.max(x.n, y.n) };
  }
  return out;
}

// The Encore tier open at a hole: 0 until its tier 3 is made in par, then ENCORE_FROM or the one reached since.
export function encoreTier(progress, poiId) {
  if ((tierRecord(progress, poiId, MAX_TIER)?.stars || 0) < STARS_TO_PROMOTE) return 0;
  return Math.max(ENCORE_FROM, progress?.encore?.[poiId]?.t || 0);
}

// An Encore round: only on the Encore tier now open at the hole. Making par opens the next one (`opened`); any card
// is kept as that tier's best until then. No stars, ever.
export function recordEncore(progress, poiId, tier, strokes, par) {
  const open = encoreTier(progress, poiId);
  const card = Math.floor(Number(strokes));
  if (!open || tier !== open || !(card >= 1) || !ENCORE_ID.test(String(poiId))) return { progress, opened: null, par: false };
  const before = progress.encore?.[poiId] || { t: open, b: 0, n: 0 };
  const madePar = card <= par;
  const rec = madePar ? { t: Math.min(MAX_ENCORE, open + 1), b: 0, n: before.n + 1 } : { t: open, b: before.b ? Math.min(before.b, card) : Math.min(50, card), n: before.n + 1 };
  return { progress: { ...progress, encore: { ...(progress.encore || {}), [poiId]: rec } }, opened: madePar && rec.t > open ? rec.t : null, par: madePar };
}

// The tier a link to `poiId` may play: I to III as asked; an Encore only once it is open here, so a link to another
// can never make a fresh hole to be paid for (it comes back as the Encore open here, or tier III where there is none).
// `practice` (an ace's plaque, which pays nothing) replays any.
export function playableTier(progress, poiId, tier, practice = false) {
  if (!(tier > MAX_TIER) || practice) return tier;
  const open = encoreTier(progress, poiId);
  return open === tier ? tier : open || MAX_TIER;
}

// Encore rounds played, everywhere (a round is a round: the camper counts them).
export function encorePlays(progress) {
  let sum = 0;
  for (const rec of Object.values(progress?.encore || {})) sum += rec?.n || 0;
  return sum;
}

// --- Championships -----------------------------------------------------------------------------------------
// A province's championship (its boss hole) is filed like any hole, as "<province>:boss" at tier 1, so its best
// round says how it was won. src/lib/world.js places and opens championships; this is the arithmetic.
export const BOSS_PAR = 5;

// Par a silver finish, a birdie gold, an eagle or better holographic. Nothing until par is made.
export function bossFinish(best, par = BOSS_PAR) {
  if (!(best >= 1) || best > par) return null;
  if (best <= par - 2) return "holo";
  if (best === par - 1) return "gold";
  return "silver";
}
export const FINISH_RANK = { silver: 1, gold: 2, holo: 3 };

// The ball a championship wins: one per province, and one per season's festival (the festival is a new
// province each year, but its ball is the season's).
export function championBallId(provinceId) {
  const season = /^([a-z]+)-fair-\d{4}$/.exec(String(provinceId || ""));
  return season ? `ball-${season[1]}-festival` : `ball-${provinceId}`;
}

// Every championship won, best finish first kept: { "<ball id>": "silver" | "gold" | "holo" }.
export function championFinishes(progress) {
  const out = {};
  for (const [poiId, tiers] of Object.entries(progress?.pois || {})) {
    const match = /^(.+):boss$/.exec(poiId);
    if (!match) continue;
    const finish = bossFinish(tiers?.[1]?.best);
    if (!finish) continue;
    const id = championBallId(match[1]);
    if (!out[id] || FINISH_RANK[finish] > FINISH_RANK[out[id]]) out[id] = finish;
  }
  return out;
}

