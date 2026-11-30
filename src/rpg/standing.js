import { hasStory } from "@/rpg/ledger";
import { friendships } from "@/rpg/tracks";
import { COUNTED_BY_MARK, placeOf } from "@/rpg/census";
import { COMPANION_POOL } from "@/rpg/companions/pool";

// Standing (docs/rpg-design.md 5.2 and 11.2, milestone 3 step 3.1): how well a province knows the player. Worked out
// every time from the Ledger and the province's stars, never stored, and never goes down (stars, a chapter finished
// and friendship steps are all kept for good).
//
// Fed by: stars there (2 each), its chapter (40), and each friendship step of a person who belongs there (4). Errands
// and favours there join when favours are built (milestone 5). Steps: Visitor, Regular, Local, Freeholder, Freedom
// of the Province; what each opens is the Unlocks table (src/rpg/unlocks.js).

export const STANDING_STEPS = Object.freeze(["visitor", "regular", "local", "freeholder", "freedom"]);
export const STANDING_THRESHOLDS = Object.freeze([0, 12, 35, 70, 120]); // TUNING
// `star` halved with the six places (owner, 2026-11-23: a province holds 54 stars, so golf alone still tops out at 54
// points, as it did at 2 a star of 27).
export const STANDING_MERIT = Object.freeze({ star: 1, chapter: 40, friendshipStep: 4 }); // TUNING

// The chapter mark that counts the player in each province, the other way round.
const MARK_OF = Object.freeze(Object.fromEntries(Object.entries(COUNTED_BY_MARK).map(([mark, place]) => [place, mark])));

// { province, step, name, points, toNext } for one province. `stars` is the province's own stars (worldState's
// provinceStars); `people` is friendships(ledger), passed in when working out several provinces at once.
export function standingOf(ledger, province, { stars = 0, people = friendships(ledger) } = {}) {
  const starPoints = Math.max(0, Math.floor(Number(stars) || 0)) * STANDING_MERIT.star;
  const mark = MARK_OF[province];
  const chapterPoints = mark && hasStory(ledger, mark) ? STANDING_MERIT.chapter : 0;
  const friendPoints = people.filter((entry) => placeOf(entry.key) === province).reduce((sum, entry) => sum + entry.step * STANDING_MERIT.friendshipStep, 0);
  const points = starPoints + chapterPoints + friendPoints;
  let step = 0;
  for (let i = 0; i < STANDING_THRESHOLDS.length; i++) if (points >= STANDING_THRESHOLDS[i]) step = i;
  const next = STANDING_THRESHOLDS[step + 1];
  return { province, step, name: STANDING_STEPS[step], points, toNext: next === undefined ? null : next - points };
}

// Every province's standing at once, from worldState's provinces ({ id, provinceStars }).
export function standings(ledger, provinces = []) {
  const people = friendships(ledger);
  return Object.fromEntries(provinces.map((p) => [p.id, standingOf(ledger, p.id, { stars: p.provinceStars, people })]));
}

// What Freeholder's moment says it brings (gap review, 2026-11-23): the permit and a companion where the province has a
// Provincial kind in the pool; the permit alone where it has none yet (a dealt province waiting for its model).
export const freeholderBrings = (provinceId) =>
  COMPANION_POOL.some((kind) => kind.tier === "provincial" && kind.province === provinceId) ? "provBrings_freeholder" : "provBrings_freeholderPermit";
