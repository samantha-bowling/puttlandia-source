// The owner's Home & Garden seasons waiting on the desk, kept on the owner's device (phase 4; the golf shop's months'
// sibling, src/lib/desk-shop-store.js): one desk-only key, registered in src/lib/device-stores.js. Nothing here is a
// player's, nothing goes to the database, and nothing read back is trusted: the Outbox checks every season again
// (src/lib/desk-home-seasons.js, seasonDeskProblems).
//
//   { [year-season]: { year, season, theme, round, items: [...], rack: [...], surprise, short: [slot], status } }
//   status: "waiting" (dealt and shown), "approved" (in the Outbox until the code holds it) or "held"

import { SEASON_KEY } from "@/lib/desk-home-seasons";

export const DESK_SEASONS_KEY = "puttlandia_desk_seasons_v1";
const STATUSES = ["waiting", "approved", "held"];

// Only the shape; what each piece holds is checked where it is used.
export function cleanSeasonStore(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, entry] of Object.entries(raw)) {
    const found = SEASON_KEY.exec(key);
    if (!found || !entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    if (entry.year !== Number(found[1]) || entry.season !== found[2] || !Array.isArray(entry.items)) continue;
    out[key] = {
      year: entry.year,
      season: entry.season,
      theme: String(entry.theme || ""),
      round: Math.max(0, Math.floor(Number(entry.round)) || 0),
      items: entry.items.filter((p) => p && typeof p === "object" && !Array.isArray(p) && typeof p.id === "string").slice(0, 8),
      rack: Array.isArray(entry.rack) ? entry.rack.filter((plant) => typeof plant === "string").slice(0, 3) : [],
      surprise: entry.surprise && typeof entry.surprise === "object" && !Array.isArray(entry.surprise) ? entry.surprise : null,
      short: Array.isArray(entry.short) ? entry.short.filter(Number.isInteger) : [],
      status: STATUSES.includes(entry.status) ? entry.status : "waiting",
    };
  }
  return out;
}

export function readDeskSeasons() {
  try {
    const text = window.localStorage.getItem(DESK_SEASONS_KEY);
    return cleanSeasonStore(text ? JSON.parse(text) : {});
  } catch {
    return {};
  }
}

export function writeDeskSeasons(store) {
  const next = cleanSeasonStore(store);
  try {
    window.localStorage.setItem(DESK_SEASONS_KEY, JSON.stringify(next));
  } catch {
    // Storage turned off: the deals last until the page closes.
  }
  return next;
}
