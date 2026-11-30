// When dealt provinces' monthly parts come to the Post Office (docs/design/m7-compendium.md 4.9, 9.1; the province
// calendar, docs/monthly-provinces.md "The calendar"): a province that arrives in a month of its own (the eight
// monthly built-ins and every approved terrain, main's `arrivalLines`) arrives at 00:00 UTC on the 1st of that month,
// and its part comes to the pigeonholes that day; the three built-in provinces open at launch have no arrival day
// (theirs come when the province opens for the player). Nothing is stored. PURE.

import { EXTRAS } from "@/lib/world-register";
import { PACKS } from "@/lib/chapters/packs";
import { arrivalLines, provinceArrival } from "@/lib/world";

// [{ province, on: "YYYY-MM-01" }] for every pack whose province arrives in a month, in arrival order (main's order).
export function partArrivals({ packs = PACKS, terrain = EXTRAS } = {}) {
  return arrivalLines(terrain)
    .filter((line) => packs.some((p) => p.province === line.id))
    .map((line) => ({ province: line.id, on: `${line.month}-01` }));
}

// The provinces whose part arrived after `since` and on or before `today` ("YYYY-MM-DD").
export function partsArrivedBetween(since, today, opts) {
  if (!since || !today || since >= today) return [];
  return partArrivals(opts)
    .filter((a) => a.on > since && a.on <= today)
    .map((a) => a.province);
}

// The day the next part arrives after `today`, or null when none is due.
export function nextPartOn(today, opts) {
  return partArrivals(opts).find((a) => a.on > today)?.on || null;
}

// Whether a dealt province has arrived by `today`: one with a month (main's `provinceArrival`) from its arrival day;
// one open at launch always has.
export function provinceArrived(province, today, { packs = PACKS, terrain = EXTRAS } = {}) {
  if (!packs.some((p) => p.province === province)) return false;
  const month = provinceArrival(province, terrain);
  return !month || `${month}-01` <= today;
}
