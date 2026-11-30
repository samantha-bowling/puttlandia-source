import { nextPoi } from "@/lib/world";

// The front door: what the main menu and Puttington put in front of a player, worked out from their save and
// their map. PURE: screens pass in what they already read, and the tests check the answers.

// Which menu a player gets:
//   "first"  a new citizen who has not putted yet: one hole, the entry hole, and nothing else open
//   "today"  today's hole is still to play: it is the gold button
//   "done"   today's hole is done: the gold button drives on to the next hole on the map
// A player who arrived by a challenge link has putted, so they never see "first"; Puttington still asks
// them to choose a citizen if they have none.
export function menuState({ holesPlayed, playedToday }) {
  if (!holesPlayed) return "first";
  return playedToday ? "done" : "today";
}

// A new citizen's first day (docs/onboarding-review.md, finding 3): papers stamped, no star yet on the map, and a hole
// there to earn one. The menu's gold button then drives to that hole and says what stars are for, and today's hole is
// a row under it. It ends with the first star. Read alongside menuState, which it does not change.
// Only for a handful of holes: a player who has played more than FIRST_DAY_HOLES without going to the provinces (today's
// holes, quick play) has found their way, and a returning player whose stars are still on their way from the account is
// not told they are new.
export const FIRST_DAY_HOLES = 3;
export function isFirstDay({ holesPlayed, stars, next }) {
  return holesPlayed > 0 && holesPlayed <= FIRST_DAY_HOLES && !stars && Boolean(next);
}

// Challenges received and not yet played: the Post Office's badge, on the menu and in Puttington.
export function waitingChallenges(challenges, results) {
  return (challenges || []).filter((challenge) => !results?.[challenge.seed]?.best).length;
}

// The hole the menu points at on the map, with the province it is in, or null. The same hole the map's own
// card suggests (`nextPoi` in src/lib/world.js), so "Drive there" and the map always agree.
export function nextOnMap(state) {
  const poi = nextPoi(state);
  if (!poi) return null;
  const province = state.provinces.find((entry) => entry.id === poi.provinceId) || null;
  return province ? { poi, province } : null;
}

// This week's three holes: how many are done, and which to play next (1, 2 or 3).
export function weeklyStanding(weeklySeeds, doneSeeds) {
  const done = new Set(doneSeeds || []);
  const seeds = weeklySeeds || [];
  const finished = seeds.filter((seed) => done.has(seed)).length;
  const open = seeds.findIndex((seed) => !done.has(seed));
  return { finished, total: seeds.length || 3, next: open === -1 ? 1 : open + 1 };
}

// This week's holes as a scorecard: [{ n, done, strokes }], strokes being the player's best on that hole if it is kept.
export function weeklyCard(weeklySeeds, doneSeeds, results = {}) {
  const done = new Set(doneSeeds || []);
  return (weeklySeeds || []).map((seed, i) => ({ n: i + 1, done: done.has(seed), strokes: results?.[seed]?.best || null }));
}

// Puttington's doors with something waiting behind them, shown as a badge on each one's sign.
//   post       challenges received and not yet played (`count`)
//   clubhouse  this week's holes, while any are left (`done` of `total`)
//   booth      today's hole, while it is still to play
//   gazette    the player's newest hole in one, on the front page and not yet read
export function townDoors({ waiting, weeklyDone, weeklyTotal = 3, playedToday, aceNews = false, newcomer = false }) {
  const doors = [];
  // The Gazette has a hole in one of the player's on its front page that they have not read yet; failing
  // that, a newcomer in today's Town Pages they have not read about (the sign only: not a count on the menu).
  if (aceNews) doors.push({ id: "gazette" });
  else if (newcomer) doors.push({ id: "gazette", newcomer: true });
  if (waiting > 0) doors.push({ id: "post", count: waiting });
  if (weeklyDone < weeklyTotal) doors.push({ id: "clubhouse", done: weeklyDone, total: weeklyTotal });
  if (!playedToday) doors.push({ id: "booth" });
  return doors;
}

// After a hole on the map (docs/map-next.md): the next open hole in the same province, { kind: "hole", poi, province },
// or, after its last, { kind: "done", province, next } with the province the map points at next (or null). Null for a
// hole that is not on the map. Championships are left to their own sheet by the caller.
export function worldNextAfter(state, poiId) {
  const provinceId = String(poiId || "").split(":")[0];
  const province = state.provinces.find((entry) => entry.id === provinceId);
  if (!province) return null;
  const at = province.pois.findIndex((poi) => poi.id === poiId);
  if (at < 0) return null;
  const next = province.pois.slice(at + 1).find((poi) => poi.state === "open");
  if (next) return { kind: "hole", poi: next, province };
  const after = nextPoi(state);
  const elsewhere = after ? state.provinces.find((entry) => entry.id === after.provinceId && entry.id !== province.id) : null;
  return { kind: "done", province, next: elsewhere || null };
}
