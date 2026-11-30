// The shop service: what is for sale where on a day (docs/economy.md, section 5). Pure: the same day gives the same
// shop on every device, with no server.
//
//   stockOn(day, { months, opens, stage, finish, home }) -> { open, month, collection, refresh, returns, penny, stockRoom, until, home }
//
// Golf's shelves (the collection, the refresh, the returns, the penny shelf and the Stock Room) never hold a Home & Garden
// piece; those are `home`, the counter's own: { collection (the month's new pieces), season (the season's furnishings
// and centrepiece), rack (the everyday seed packets), seasonRack (the season's three), surprise (the season's Ministry
// Surprise, or null), returns }. A season the engine dealt and the owner approved (HOME_SEASONS) stands for that
// season; until then the first year's hand-picked stock comes back. Dealt for everyone; the counter shows them only to a
// player who took up the Ministry (phase 2).

import { FIXED, HOME_FIXED, HOME_MONTHS, HOME_SEASONS, MONTHS, VAN_MONTHS } from "@/economy/collections";
import { seasonYearOf } from "@/economy/home-seasons";
import { inSeason, isHomeKind } from "@/economy/home-garden";
import { tonicPieces } from "@/economy/home-tonics";
import { SHOP_OPENS, finishIsOpen, shopIsOpen, stageOn } from "@/economy/config";
import { addMonths, recipeFor } from "@/economy/dealer";
import { FINISH_KINDS } from "@/economy/finish";
import { SEASON_MONTHS } from "@/lib/clock";

// The stage on sale before stage 2 opens (decision 12): pieces of a later stage are dealt and stored but not shown.
// The stage on a day is `stageOn(day)` (src/economy/config.js).
export const STAGE_ON_SALE = 1;

const seasonOf = (month) => SEASON_MONTHS.find((s) => s.months.includes(Number(month.slice(5, 7)))).key;
const lastDay = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

// Every piece there is in the shop, from every collection, by id: golf's months, and the Home & Garden counter's own
// (HOME_MONTHS, kept apart from golf's: src/economy/dealer.js, HOME_FROM).
export function allShopPieces(months = MONTHS, homeMonths = HOME_MONTHS, vanMonths = VAN_MONTHS) {
  const out = [];
  for (const [group, items] of Object.entries(FIXED)) for (const item of items) out.push({ ...item, group });
  for (const entry of months) for (const item of entry.items) out.push({ ...item, group: entry.month, theme: entry.theme });
  for (const entry of homeMonths) for (const item of entry.items) out.push({ ...item, group: `home-${entry.month}`, theme: entry.theme });
  // Fresh off the van (src/economy/dealer.js, VAN_FROM), a month's own.
  for (const entry of vanMonths) for (const item of entry.items) out.push({ ...item, group: entry.month, theme: entry.theme });
  return out;
}

// The Home & Garden counter's standing stock (the seasons and the rack), by id: never golf's, and never a month's.
export function homeFixedPieces(home = HOME_FIXED, seasons = HOME_SEASONS) {
  const out = [];
  for (const [season, items] of Object.entries(home.seasons)) for (const item of items) out.push({ ...item, group: `home-${season}` });
  for (const item of home.rack) out.push({ ...item, group: "home-rack" });
  for (const item of home.packets || []) out.push({ ...item, group: "home-rack" });
  for (const [season, item] of Object.entries(home.surprises || {})) out.push({ ...item, group: `home-${season}` });
  // The engine's approved seasons, after the first year's.
  for (const row of seasons) for (const item of [...row.items, row.surprise]) out.push({ ...item, group: `home-${row.year}-${row.season}` });
  return out;
}

export function shopPiece(id, months = MONTHS) {
  return allShopPieces(months).find((piece) => piece.id === id) || null;
}

const golfOnly = (items) => items.filter((item) => !isHomeKind(item.kind));
const homeOnly = (items) => items.filter((item) => isHomeKind(item.kind));
const NO_HOME = Object.freeze({ collection: [], season: [], rack: [], seasonRack: [], surprise: null, returns: [], tonics: [] });

export function stockOn(day, { months = MONTHS, homeMonths = HOME_MONTHS, vanMonths = VAN_MONTHS, opens = SHOP_OPENS, stage = stageOn(day), finish = finishIsOpen(day) && stage >= 2, home = HOME_FIXED, seasons = HOME_SEASONS } = {}) {
  const open = shopIsOpen(day, opens);
  const month = day.slice(0, 7);
  // Decals and trims are stage 3's, but on sale from their own day (FINISH_OPENS), ahead of the rest of stage 3, and
  // never before stage 2.
  const onSale = (items) => items.filter((item) => item.stage <= stage || (finish && FINISH_KINDS.includes(item.kind)));
  // The House Favourites, always in stock: the penny shelf, and the three pieces that were the 16th's refresh every
  // month before each month had its own (owner, 2026-11-25; review E5).
  const penny = onSale([...FIXED.penny, ...FIXED.refresh]);
  if (!open) return { open, month, collection: null, refresh: [], returns: [], penny, stockRoom: [], until: null, home: NO_HOME };
  // The opening month is the Grand Opening's (decision 32); a month with an entry that was ready by its 1st is its own;
  // any other month is its season's fallback, which then stays up to the month's end.
  const entry = months.find((row) => row.month === month && typeof row.ready === "string" && row.ready <= `${month}-01`);
  const name = opens.slice(0, 7) === month ? "opening" : entry ? month : seasonOf(month);
  // A month dealt with a recipe that had no Ace Party slot (before 2027-01) takes its Ace Party from its season's
  // fallback (docs/economy.md, section 15.5), so stage 2 never has a month without one.
  const season = FIXED[seasonOf(month)] || [];
  const borrowed = entry && !recipeFor(month).some((slot) => slot.kind === "ace_party") && !entry.items.some((item) => item.kind === "ace_party") ? season.filter((item) => item.kind === "ace_party") : [];
  const items = name === "opening" ? FIXED.opening : entry ? [...entry.items, ...borrowed] : FIXED[name];
  const collection = { name, theme: entry?.theme || name, items: onSale(golfOnly(items)) };
  // The refresh comes from the 16th, but not in the opening month: the Grand Opening set has the shelf to itself (owner,
  // 2026-11-10), and the first refresh is the next month's.
  // Each month's own (VAN_MONTHS), up from the 16th to the month's end: an entry ready by the 16th, or nothing.
  const van = (row) => row.month === month && typeof row.ready === "string" && row.ready <= `${month}-16`;
  const vanEntry = vanMonths.find(van);
  const refresh = name !== "opening" && Number(day.slice(8, 10)) >= 16 && vanEntry ? onSale(vanEntry.items) : [];
  // A month's van went up with it only if it was ready by that month's 16th: only then does it come back.
  const vanWentUp = vanMonths.filter((row) => typeof row.ready === "string" && row.ready <= `${row.month}-16`);
  const vanOf = (m) => vanWentUp.find((row) => row.month === m)?.items || [];
  // Only months whose collection actually went up (ready by its 1st, and not the opening month) come back or reach the
  // Stock Room: a month pasted late was never on sale, so nothing of it "returns".
  const wentUp = months.filter((row) => typeof row.ready === "string" && row.ready <= `${row.month}-01` && row.month !== opens.slice(0, 7));
  // Pieces of an earlier dealt month whose return has come, while they are under a year old.
  const back = wentUp.filter((row) => row.month < month && row.month > addMonths(month, -12)).flatMap((row) => [...row.items, ...vanOf(row.month)].filter((item) => (item.returns || []).includes(month)));
  const returns = onSale(golfOnly(back));
  // The Grand Opening set reaches the Stock Room after its year like any month's (docs/economy.md 13.6: "nobody who
  // missed the opening misses the set"; review of 2026-11-25, E4: it is not in MONTHS, so it never did), first in line.
  const opening = opens.slice(0, 7) <= addMonths(month, -12) ? [{ month: opens.slice(0, 7), theme: "opening", items: onSale(golfOnly(FIXED.opening)) }] : [];
  const stockRoom = [...opening, ...wentUp.filter((row) => row.month <= addMonths(month, -12)).map((row) => ({ month: row.month, theme: row.theme, items: onSale(golfOnly([...row.items, ...vanOf(row.month)])) }))];
  // The counter's: the month's own new pieces only when its entry went up (a fallback month has none), the season's
  // stock, the rack, and its pieces coming back, by the same schedule as golf's.
  // The counter's months go up as golf's do: ready by their 1st.
  const homeWentUp = homeMonths.filter((row) => typeof row.ready === "string" && row.ready <= `${row.month}-01`);
  const homeEntry = homeWentUp.find((row) => row.month === month);
  const homeBack = homeWentUp.filter((row) => row.month < month && row.month > addMonths(month, -12)).flatMap((row) => row.items.filter((item) => (item.returns || []).includes(month)));
  const now = seasonYearOf(month);
  const dealt = seasons.find((row) => row.year === now.year && row.season === now.season);
  const packets = home.packets || [];
  const homeStock = {
    collection: homeEntry && name !== "opening" ? homeOnly(homeEntry.items) : entry && name !== "opening" ? homeOnly(entry.items) : [],
    season: dealt ? dealt.items : home.seasons[now.season] || [],
    rack: home.rack,
    seasonRack: (dealt ? dealt.rack : home.racks?.[now.season] || []).map((plant) => packets.find((p) => p.base === plant)).filter(Boolean),
    surprise: (dealt ? dealt.surprise : home.surprises?.[now.season]) || null,
    // A festive piece or an Odd Seed comes back only while its own season is on (review of #316, 2026-11-23).
    returns: homeOnly([...back, ...homeBack]).filter((item) => inSeason(item.base, month)),
    // The month's garden tonics (the Produce Show, phase 4c), on the seed rack.
    tonics: tonicPieces(month),
  };
  return { open, month, collection, refresh, returns, penny, stockRoom, until: `${month}-${String(lastDay(month)).padStart(2, "0")}`, home: homeStock };
}
