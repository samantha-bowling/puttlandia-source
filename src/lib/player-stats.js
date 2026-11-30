// What a player has done, counted once. Pure: no storage, no React.
//
// Everything that unlocks (a stamp, a car, a gate, a championship) is judged on one of these numbers, so they
// are worked out here and nowhere else. They come from three places: the save (src/lib/save.js: rounds, aces,
// the streak), the world progress (src/lib/world-progress.js: stars and rounds on the map) and the lost balls
// returned (src/lib/lost-balls.js).
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { ECONOMY_CONFIG } from "@/lib/game-data/economy";
import { dayKey, daysBetween } from "@/lib/clock";
import { MAX_TIER, encorePlays } from "@/lib/world-progress";

// The counters every device's block in the save keeps, and the most any of them can reach.
export const COUNTERS = ["holes", "aces", "under_par", "obstacles", "builder", "weekly", "coins"];
export const MAX_COUNT = 1e7;

// The save's counters summed over every device, and the most strokes ever taken on one hole.
export function totals(save) {
  const out = { max_strokes: 0 };
  for (const key of COUNTERS) out[key] = 0;
  for (const block of Object.values(save.devices)) {
    for (const key of COUNTERS) out[key] = Math.min(MAX_COUNT, out[key] + block[key]);
    out.max_strokes = Math.max(out.max_strokes, block.max_strokes);
  }
  return out;
}

export function freezesEarned(stamps) {
  let sum = 0;
  for (const rule of ACHIEVEMENT_RULES) if (stamps.includes(rule.id)) sum += rule.rewardFreeze || 0;
  return sum;
}

// The streak, worked out from the days played. A day missed can be covered by a streak freeze, if one is
// held; freezes come from stamps, and at most `maxStreakFreezes` are held at once. The days are the same on
// every device, so every device works out the same streak.
//   current: the streak still alive today (0 once it has lapsed)
//   best:    the longest run in the days kept
//   freezes: freezes held now
export function streakFor(days, stamps, today = dayKey()) {
  const earned = freezesEarned(stamps);
  const cap = ECONOMY_CONFIG.maxStreakFreezes;
  let run = 0;
  let best = 0;
  let used = 0;
  let prev = null;
  for (const day of days) {
    if (day > today) break;
    if (prev === null) run = 1;
    else {
      const gap = daysBetween(prev, day);
      if (gap === 1) run += 1;
      else if (gap === 2 && Math.min(cap, earned - used) > 0) {
        used += 1;
        run += 1;
      } else run = 1;
    }
    best = Math.max(best, run);
    prev = day;
  }
  const held = Math.max(0, Math.min(cap, earned - used));
  let current = 0;
  if (prev !== null) {
    const since = daysBetween(prev, today);
    if (since <= 1 || (since === 2 && held > 0)) current = run;
  }
  return { current, best, freezes: held };
}

// Stars and rounds on the map, the holes aced and given three stars, and how many of each province's holes are
// finished ({ "<province id>": n }), and the provinces welcomed at the Border Crossing.
function worldStats(progress) {
  const stats = { stars: 0, plays: 0, acedHoles: 0, perfect: 0, finished: {}, provinceStars: {}, welcomed: progress?.welcomed || [] };
  for (const [poiId, tiers] of Object.entries(progress?.pois || {})) {
    // A championship's round counts toward stars and plays, but it is not one of a province's holes.
    const boss = /:boss$/.test(poiId);
    let aced = false;
    let perfect = false;
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const record = tiers?.[tier];
      if (!record) continue;
      stats.stars += record.stars || 0;
      stats.plays += record.plays || 0;
      aced = aced || Boolean(record.aced);
      perfect = perfect || record.stars >= 3;
    }
    if (aced) stats.acedHoles += 1;
    if (perfect) stats.perfect += 1;
    if (!boss) {
      const provinceId = poiId.split(":")[0];
      // A province's stars: every tier of its holes, not its championship (as the map's province card counts them).
      for (let tier = 1; tier <= MAX_TIER; tier++) stats.provinceStars[provinceId] = (stats.provinceStars[provinceId] || 0) + (tiers?.[tier]?.stars || 0);
      // A hole counts as finished once its first tier has been played out.
      if (tiers?.[1]) stats.finished[provinceId] = (stats.finished[provinceId] || 0) + 1;
    }
  }
  // Encore rounds are rounds (the camper counts them), but never stars (owner, 2026-11-22).
  stats.plays += encorePlays(progress);
  return stats;
}

// How many of each province's holes have been played out at par or better, on any tier ({ "<province id>": n }):
// the golf cart's rule (owner, 2026-11-23). Championships aside, as `finished` counts.
export function parredHoles(progress) {
  const out = {};
  for (const [poiId, tiers] of Object.entries(progress?.pois || {})) {
    if (/:boss$/.test(poiId)) continue;
    let parred = false;
    for (let tier = 1; tier <= MAX_TIER; tier++) parred = parred || (tiers?.[tier]?.stars || 0) >= 2;
    if (parred) out[poiId.split(":")[0]] = (out[poiId.split(":")[0]] || 0) + 1;
  }
  return out;
}

// Every number a player is judged on. Any of `save`, `world` and `balls` may be left out (it counts as nothing).
//   from the save:      holes, aces (holes in one, every round), underPar, obstacles, builder, weekly, coins,
//                       maxStrokes (on one hole), streak, bestStreak, freezes, stamps (how many are held)
//   from the world:     stars, plays (rounds on the map, replays count), acedHoles (different holes aced),
//                       perfect (holes with three stars), finished ({ "<province id>": holes finished }),
//                       provinceStars ({ "<province id>": stars on its holes, every tier, championship aside }),
//                       parred ({ "<province id>": holes played out at par or better, on any tier; parredHoles }),
//                       welcomed (province ids welcomed in their first month)
//   from the lost balls: balls (returned; a golden one counts five)
export function playerStats({ save = null, world = null, balls = 0, now = Date.now(), today = dayKey(now) } = {}) {
  const sum = save ? totals(save) : { max_strokes: 0 };
  const streak = save ? streakFor(save.days, save.stamps, today) : { current: 0, best: 0, freezes: 0 };
  return {
    holes: sum.holes || 0,
    aces: sum.aces || 0,
    underPar: sum.under_par || 0,
    obstacles: sum.obstacles || 0,
    builder: sum.builder || 0,
    weekly: sum.weekly || 0,
    coins: sum.coins || 0,
    maxStrokes: sum.max_strokes,
    streak: streak.current,
    stamps: save ? save.stamps.length : 0,
    bestStreak: streak.best,
    freezes: streak.freezes,
    ...worldStats(world),
    parred: parredHoles(world),
    balls: Math.max(0, Number(balls) || 0),
  };
}
