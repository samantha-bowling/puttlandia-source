// The owner's desk, Shop: the Home & Garden counter's seasons (phase 4; docs/design/home-garden-counter.md, decision 15).
// PURE: the engine's deals (src/economy/home-seasons.js) and what the code holds (HOME_SEASONS) in, the Seasons card's
// rows, the checks and the Outbox lines out. The deals waiting are kept on the owner's device
// (src/lib/desk-seasons-store.js), as the golf shop's months are, and nothing read back is trusted: every season is
// checked again (`seasonDeskProblems`) before a line is written.
//
// A season shows from the engine's first (Frost 2027) through the season DEAL_THROUGH falls in, and then the next one
// the code does not hold. One the code holds is settled. One whose first month has come without it in the code missed
// its turn: the owner's fixed year (HOME_FIXED) sells, and it never goes to the Outbox, as a month that missed its slot
// gets its fallback.
//
// The month card's Home & Garden panel is here too (`monthPanels`): the pieces and the checks of one month split into
// golf's and the counter's, approved as one: one Outbox decision writes golf's to MONTHS and the counter's to HOME_MONTHS.

import { HOME_FIXED, HOME_SEASONS } from "@/economy/collections";
import { deskRecipeFor, slotOf } from "@/economy/dealer";
import { DEAL_THROUGH, reservedFor } from "@/economy/desk-shop";
import { FESTIVALS, ODD_SEASONS, SEED_BASES, isHomeKind, oddIn } from "@/economy/home-garden";
import { FIRST_DEALT, PINNED_RACK, SEASONS, SEASON_THEMES, dealSeason, seasonOutboxLines, seasonProblems, seasonYearOf } from "@/economy/home-seasons";

export const seasonKey = ({ year, season }) => `${year}-${season}`;
export const SEASON_KEY = /^(\d{4})-(frost|blossom|summer|harvest)$/;
export function parseSeasonKey(key) {
  const found = SEASON_KEY.exec(String(key));
  return found ? { year: Number(found[1]), season: found[2] } : null;
}

// The season after this one. A season's year is the year it starts, so Frost 2027 (from December 2027) is followed by
// Blossom 2028.
export function nextSeason({ year, season }) {
  const i = SEASONS.indexOf(season);
  if (season === "frost") return { year: year + 1, season: "blossom" };
  if (season === "harvest") return { year, season: "frost" };
  return { year, season: SEASONS[i + 1] };
}

const pad = (n) => String(n).padStart(2, "0");
// The three months a season sells in, in order.
export function seasonMonths({ year, season }) {
  if (season === "frost") return [`${year}-12`, `${year + 1}-01`, `${year + 1}-02`];
  const first = { blossom: 3, summer: 6, harvest: 9 }[season];
  return [0, 1, 2].map((n) => `${year}-${pad(first + n)}`);
}

const before = (a, b) => a.year < b.year || (a.year === b.year && SEASONS.indexOf(a.season) < SEASONS.indexOf(b.season));
const order = (s) => seasonMonths(s)[0];
const later = (a, b) => (order(a) > order(b) ? a : b);

// The seasons the card shows: [{ year, season, key, months, row }], `row` the code's entry when it holds it.
export function deskSeasons({ seasons = HOME_SEASONS, through = DEAL_THROUGH } = {}) {
  const held = (s) => seasons.find((row) => row.year === s.year && row.season === s.season) || null;
  const valid = seasons.filter((row) => SEASONS.includes(row.season) && Number.isInteger(row.year) && !before(row, FIRST_DEALT));
  let last = seasonYearOf(through);
  for (const row of valid) last = later(row, last);
  const out = [];
  const add = (s) => out.push({ year: s.year, season: s.season, key: seasonKey(s), months: seasonMonths(s), row: held(s) });
  let s = { ...FIRST_DEALT };
  for (let n = 0; n < 40 && order(s) <= order(last); n++, s = nextSeason(s)) add(s);
  // Then the next the code does not hold (one it holds after the range is shown as settled on the way there).
  for (let n = 0; n < 8 && held(s); n++, s = nextSeason(s)) add(s);
  add(s);
  return out;
}

// Whether a season's turn has come (its first month by `today`, YYYY-MM-DD).
export const seasonStarted = (s, today) => Boolean(today) && seasonMonths(s)[0] <= String(today).slice(0, 7);

// The seasons the desk deals for on `today`: those shown that the code does not hold and whose turn has not come.
export const seasonsToDeal = (rows, today) => rows.filter((s) => !s.row && !seasonStarted(s, today));

// Everything taken, for a month's deal or a season's: what reservedFor gives (the code, the months waiting on the desk)
// and the seasons waiting on the desk too, their Surprise-only plants included, less `except` (a month, or
// `season:<key>`). So no combination is dealt twice, whichever card deals it.
export function deskReserved({ shop = {}, seasons = {}, except = null } = {}) {
  const waiting = { ...shop };
  for (const [key, entry] of Object.entries(seasons || {})) waiting[`season:${key}`] = { items: Array.isArray(entry?.items) ? entry.items : [] };
  const base = reservedFor({ waiting, except });
  const only = Object.entries(seasons || {})
    .filter(([key]) => `season:${key}` !== except)
    .flatMap(([, entry]) => (Array.isArray(entry?.surprise?.only) ? entry.surprise.only : []))
    .filter((pair) => typeof pair?.plant === "string" && typeof pair?.colorway === "string")
    .map((pair) => ({ kind: "seed", home: `seed:${pair.plant}:${pair.colorway}`, surprise: true }));
  return { ...base, looks: [...only, ...base.looks] };
}

// A fresh deal for a season, kept as first dealt: { year, season, theme, round, items, rack, surprise, short, status }.
export function freshSeason({ year, season, round = 0, reserved }) {
  return { ...dealSeason({ year, season, round, reserved }), status: "waiting" };
}

// Why a season kept on the desk cannot go to the Outbox, as a list (empty when it can): the engine's checks, its theme
// and round, and whether the code already holds it.
export function seasonDeskProblems(entry, { reserved, seasons = HOME_SEASONS } = {}) {
  const problems = seasonProblems(entry, { reserved });
  if (problems.includes("season")) return problems;
  if (entry.theme !== SEASON_THEMES[entry.season]) problems.push("theme");
  if (!Number.isInteger(entry.round) || entry.round < 0) problems.push("round");
  if (Array.isArray(entry.short) && entry.short.length) problems.push(`short ${entry.short.join(", ")}`);
  if (seasons.some((row) => row.year === entry.year && row.season === entry.season)) problems.push("already in the code");
  return problems;
}

const SEASON_WORD = { frost: "Frost", blossom: "Blossom", summer: "Summer", harvest: "Harvest" };
export const seasonTitle = (s) => `${SEASON_WORD[s.season] || s.season} ${s.year}`;

// The Outbox lines for an approved season (heading SHOP), or null when it cannot go. Only the fields HOME_SEASONS holds
// are written, every value quoted (seasonOutboxLines), the theme the season's own.
export function seasonDeskLines(entry, options) {
  if (seasonDeskProblems(entry, options).length) return null;
  const clean = { year: entry.year, season: entry.season, theme: SEASON_THEMES[entry.season], round: entry.round, items: entry.items, rack: entry.rack, surprise: entry.surprise };
  return [
    `- Home & Garden season ${seasonTitle(entry)}: add this entry at the end of HOME_SEASONS in src/economy/collections.js. That list is append only: if an entry for year ${entry.year}, season ${JSON.stringify(entry.season)} is already there, leave it exactly as it is.`,
    ...seasonOutboxLines(clean),
  ];
}

// The desk's season decisions for the Outbox: every approved season that checks out, landed once the code holds it. A
// season whose turn has come without it is dropped (the fixed year sold). `reservedOf(key)`: what else is taken.
export function seasonDecisions(store, { seasons = HOME_SEASONS, today = null, reservedOf = () => reservedFor() } = {}) {
  const out = [];
  for (const [key, entry] of Object.entries(store || {})) {
    if (entry?.status !== "approved" || !parseSeasonKey(key)) continue;
    const landed = seasons.some((row) => row.year === entry.year && row.season === entry.season);
    if (!landed && seasonStarted(entry, today)) continue;
    const lines = landed ? [] : seasonDeskLines(entry, { reserved: reservedOf(key), seasons });
    if (!landed && !lines) continue;
    out.push({ id: `homeseason:${key}`, heading: "SHOP", label: `Home & Garden ${seasonTitle(entry)}`, month: seasonMonths(entry)[0], landed, lines });
  }
  return out.sort((a, b) => (a.month < b.month ? -1 : 1));
}

const plantNoun = (plant) => SEED_BASES.find((b) => b.id === plant)?.noun || plant;

// The seed rack a season sells: the four everyday packets all year, then its three, each marked when PINNED_RACK keeps
// it on every rack of the season. [{ plant, noun, everyday, pinned }]
export function rackRows(entry) {
  const pinned = PINNED_RACK[entry?.season] || [];
  return [
    ...HOME_FIXED.rack.map((p) => ({ plant: p.base, noun: plantNoun(p.base), everyday: true, pinned: false })),
    ...(Array.isArray(entry?.rack) ? entry.rack : []).map((plant) => ({ plant: String(plant), noun: plantNoun(plant), everyday: false, pinned: pinned.includes(plant) })),
  ];
}

// The festival's Odd Seeds for a season: each that may sell while it is in town (one a month at most, in a "New this
// month" slot), with the months of the season that deal it, from the code or the desk. [{ plant, noun, festival, every, months }]
export function festivalOdds(entry, { months = [], shop = {} } = {}) {
  const sold = seasonMonths(entry);
  const dealt = [...months, ...Object.values(shop || {})].filter((row) => sold.includes(row?.month));
  return Object.keys(ODD_SEASONS)
    .filter((plant) => oddIn(plant, entry.season))
    .map((plant) => ({
      plant,
      noun: plantNoun(plant),
      festival: FESTIVALS[entry.season],
      every: ODD_SEASONS[plant] === "all",
      months: [...new Set(dealt.filter((row) => (row.items || []).some((p) => p?.kind === "seed" && p.base === plant)).map((row) => row.month))].sort(),
    }));
}

// --- The month card's Home & Garden panel ----------------------------------------------------------------------------

// The slots of a month's recipe that are the counter's (furnishing, accessory, seeds), by number from 1.
export function homeSlots(month) {
  return deskRecipeFor(month)
    .map((row, i) => (isHomeKind(row.kind) ? i + 1 : null))
    .filter(Boolean);
}

const slotOfProblem = (problem) => {
  const found = /^piece (\d+)/.exec(String(problem));
  return found ? Number(found[1]) : null;
};
const slotOfPiece = (piece, month) => slotOf(month, piece?.id);

// One month's pieces and checks (entryProblems), split for the card's two panels: { golf, home, month }, each panel
// { pieces, problems, short }, `month` the problems of the whole entry (its theme, a repeated name...). Approving is
// still one step for the month, and one Outbox entry.
export function monthPanels(entry, problems = []) {
  const home = new Set(homeSlots(entry?.month));
  const items = Array.isArray(entry?.items) ? entry.items : [];
  const short = Array.isArray(entry?.short) ? entry.short : [];
  const panel = (mine) => ({
    pieces: items.filter((p) => mine(slotOfPiece(p, entry?.month))),
    problems: problems.filter((x) => slotOfProblem(x) !== null && mine(slotOfProblem(x))),
    short: short.filter(mine),
  });
  return {
    golf: panel((slot) => !home.has(slot)),
    home: panel((slot) => home.has(slot)),
    month: problems.filter((x) => slotOfProblem(x) === null),
  };
}
