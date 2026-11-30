// Friends who visit the garden (docs/home.md 6.3). PURE. Who may call: a townsperson the player is a friend of or
// closer (the friendship track, src/rpg/tracks.js), with a body to walk in (a keeper or a walker). When: at most two
// visits a day, one in the late morning and one in the evening, at most one at a time, chosen from the day and the
// player's friends, so the same visit on every device. A visit never waits: missing one costs nothing.
import { hashString } from "@/game/rng";
import { dayKeyOf, dayNumber, recentDays } from "@/rpg/ledger";
import { friendships } from "@/rpg/tracks";

// The hours each visit can fall in ([from, to), the player's own clock), and how long a visitor stays.
export const VISIT_WINDOWS = [
  [10, 14],
  [16, 20],
];
export const VISIT_HOURS = 2;
// The friendship step from which someone calls ("friend").
export const VISIT_STEP = 2;

// Who may visit: keys of friends with a body, in key order.
export function visitorsOf(ledger) {
  return friendships(ledger)
    .filter((entry) => entry.step >= VISIT_STEP && /^(keeper|walker):/.test(entry.key))
    .map((entry) => entry.key);
}

// The day's visits: [{ key, from, to }] (hours), at most one per window, never the same friend twice in a day.
export function visitsOn(day, friends, seed = "") {
  if (!friends.length) return [];
  const out = [];
  const used = new Set();
  VISIT_WINDOWS.forEach(([from, to], n) => {
    const h = hashString(`home|visit|${day}|${seed}|${n}`);
    // Not every window has a visit: about two in three do.
    if (h % 3 === 0) return;
    const left = friends.filter((key) => !used.has(key));
    if (!left.length) return;
    const key = left[h % left.length];
    used.add(key);
    const start = from + (Math.floor(h / 7) % Math.max(1, to - from - VISIT_HOURS + 1));
    out.push({ key, from: start, to: start + VISIT_HOURS });
  });
  return out;
}

// Who is visiting at an hour, or null.
export function visitorAt(day, hour, friends, seed = "") {
  return visitsOn(day, friends, seed).find((visit) => hour >= visit.from && hour < visit.to)?.key || null;
}

// The friends who called while the player was out (docs/home.md 6.3; built 2026-11-28), for the note on the hall
// table ("While you were out"): today's visits already over by `hour`, and yesterday's when the player did not come
// home yesterday or earlier today, less anyone the player has talked to since and anyone visiting at this hour. At most
// two, the latest first. Nothing
// stored and nothing given: missing a visit still costs nothing. `ledger` is read as it was before today's arrival.
export function missedVisits({ ledger, day, hour, seed = "", homeYesterday = false, homeToday = false }) {
  const friends = visitorsOf(ledger);
  if (!friends.length) return [];
  const today = dayNumber(day);
  const yesterday = dayKeyOf(today - 1);
  const talkedSince = (key, from) => recentDays(ledger, "town.talked", key).some((row) => row.day >= from && row.count > 0);
  // Someone in the garden now has not missed the player.
  const here = visitorAt(day, hour, friends, seed);
  const out = visitsOn(day, friends, seed)
    .filter((visit) => visit.to <= hour && !talkedSince(visit.key, today))
    .map((visit) => ({ ...visit, day }));
  if (!homeYesterday && !homeToday) {
    for (const visit of visitsOn(yesterday, friends, seed)) if (!talkedSince(visit.key, today - 1)) out.push({ ...visit, day: yesterday });
  }
  const seen = new Set();
  return out
    .filter((visit) => visit.key !== here)
    .sort((a, b) => (a.day === b.day ? b.from - a.from : a.day < b.day ? 1 : -1))
    .filter((visit) => !seen.has(visit.key) && seen.add(visit.key))
    .slice(0, 2);
}
