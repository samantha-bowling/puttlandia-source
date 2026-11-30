// Coming home to the cottage (docs/home.md 6.2 and 6.4; built 2026-11-28). PURE, and nothing is stored for it: how
// long the player has been away is read from the Ledger's own count of their arrivals at the gate (`town.visited`,
// subject "cottage", reported each time they come in), read before today's arrival is counted.
//
//   daysAway        whole days since they last came home before today (null the first time)
//   warmthFor       how glad the companions are at the gate: 0, 1 or 2, more the longer away, never less
//   keptItself      after a week or more away, the Ministry's line: "The garden kept itself."
import { RECENT_DAYS, dayNumber, recentDays, totals } from "@/rpg/ledger";

export const AWAY_WARM_DAYS = 2;
export const KEPT_ITSELF_DAYS = 7;

const arrivals = (ledger) => recentDays(ledger, "town.visited", "cottage");

// Whole days between the last arrival before `todayKey` and `todayKey`; null when the player has never come home
// before today. An arrival older than the Ledger's day-by-day memory (RECENT_DAYS) counts as RECENT_DAYS away.
export function daysAway(ledger, todayKey) {
  const today = dayNumber(todayKey);
  const rows = arrivals(ledger);
  const before = rows.filter((row) => row.day < today);
  if (before.length) return today - Math.max(...before.map((row) => row.day));
  const todays = rows.filter((row) => row.day === today).reduce((sum, row) => sum + row.count, 0);
  return totals(ledger, "town.visited", "cottage").count > todays ? RECENT_DAYS : null;
}

// Whether the player came home on a day (a "YYYY-MM-DD" key).
export function cameHomeOn(ledger, dayKey) {
  const day = dayNumber(dayKey);
  return arrivals(ledger).some((row) => row.day === day && row.count > 0);
}

export function warmthFor(days) {
  if (!Number.isFinite(days)) return 0;
  if (days >= KEPT_ITSELF_DAYS) return 2;
  return days >= AWAY_WARM_DAYS ? 1 : 0;
}

export const keptItself = (days) => Number.isFinite(days) && days >= KEPT_ITSELF_DAYS;
