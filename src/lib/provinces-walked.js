// The passport's "Provinces walked" (owner, 2026-11-28; docs/district-touches.md, item 8): every province the player
// can walk today, each ticked once they have walked it. A line on the passport, never a stamp, so nothing is added to
// the save: what has been walked is this device's record of the district's establishing shot, which plays the first
// time a district is walked (src/lib/cinema.js, `hasSeen("establish", id)`).
//
// Nothing here is a list of provinces. It is worked out from the world on the day, as the map draws it, so a monthly
// arrival, an approved province and each season's fair join it as they come onto the player's map (never one the map
// keeps off it yet), and a fair leaves with its season.
import { provinceShortName, worldState } from "@/lib/world";
import { hasSeen } from "@/lib/cinema";

// [{ id, name, walked }] in the map's order, and the count. `seen(id)` says whether a district has been walked;
// `progress`, `extras` and `papers` are the map's (worldState's).
export function provincesWalked({ progress = null, now = new Date(), extras = [], papers = 0, seen = (id) => hasSeen("establish", id) } = {}) {
  const list = worldState(progress, { now, extras, papers }).provinces.map((province) => ({ id: province.id, name: provinceShortName(province.id) || province.name, walked: Boolean(seen(province.id)) }));
  return { list, walked: list.filter((row) => row.walked).length, total: list.length };
}
