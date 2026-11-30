// The game's clock. Pure: no storage, no React.
//
// Every rule shared by everyone runs on UTC: the day (a daily hole, the Chronicle, the weather, the lost balls),
// the month (a province's arrival) and the season (the fair). Only the time of day is the device's own (what the
// townsfolk say in the morning). Ask here rather than slicing dates elsewhere.

const DAY_MS = 86400000;

// "YYYY-MM-DD" for a moment (a Date or milliseconds), in UTC.
export function dayKey(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

// "YYYY-MM-DD" to a whole day number (days since 1970-01-01), and back.
export function dayIndex(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}
export function dayKeyOf(index) {
  return new Date(index * DAY_MS).toISOString().slice(0, 10);
}

// Days between two day keys: 1 for consecutive days.
export function daysBetween(a, b) {
  return dayIndex(b) - dayIndex(a);
}

// "YYYY-MM" for a moment, in UTC.
export function monthKey(now = new Date()) {
  return dayKey(now).slice(0, 7);
}

// A month as "YYYY-MM", or null.
export function cleanMonth(value) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(value || ""));
  return match ? `${match[1]}-${match[2]}` : null;
}

// The month after "YYYY-MM".
export function nextMonth(month) {
  const [year, m] = month.split("-").map(Number);
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

// A date (a Date or milliseconds) as the game writes it: British English, in UTC, e.g. "1 February 2027" with
// { day: "numeric", month: "long", year: "numeric" }. Every date on screen goes through here.
export function formatDate(date, options) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(date);
}

// When "YYYY-MM" starts (00:00 UTC on its 1st, in milliseconds), and its last day (a Date, 00:00 UTC).
export function monthStart(month) {
  const [year, m] = month.split("-").map(Number);
  return Date.UTC(year, m - 1, 1);
}
export function monthEnd(month) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0));
}

// Whether a month has arrived: from 00:00 UTC on its 1st. No month at all has always arrived.
export function hasArrived(month, now = new Date()) {
  const clean = cleanMonth(month);
  if (!clean) return true;
  return now.getTime() >= monthStart(clean);
}

// The four seasons, by their months. Winter belongs to the year its December is in.
export const SEASON_MONTHS = [
  { key: "harvest", months: [9, 10, 11] },
  { key: "frost", months: [12, 1, 2] },
  { key: "blossom", months: [3, 4, 5] },
  { key: "summer", months: [6, 7, 8] },
];

// The second Saturday of a month (1 to 12), as "YYYY-MM-DD" (UTC). It always falls on the 8th to the 14th. A volume's
// opening day (src/rpg/compendium/form.js) and a tentpole's live day (src/rpg/compendium/live.js) both count from it.
export function secondSaturday(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((6 - first + 7) % 7) + 7;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Which season a moment is in: { key, year, ends } (ends: the last day of its last month, 00:00 UTC). The fair
// that goes with it is the world's (seasonFor in src/lib/world.js).
export function seasonFor(now = new Date()) {
  const month = now.getUTCMonth() + 1;
  const season = SEASON_MONTHS.find((entry) => entry.months.includes(month)) || SEASON_MONTHS[0];
  const year = season.key === "frost" && month <= 2 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const lastMonth = season.months[season.months.length - 1];
  const endYear = season.key === "frost" ? year + 1 : year;
  return { key: season.key, year, ends: monthEnd(`${endYear}-${String(lastMonth).padStart(2, "0")}`) };
}

// The hour on the device's own clock, 0 to 23 (time of day is the one thing that is not UTC).
export function localHour(now = new Date()) {
  return now.getHours();
}
// The car show's weekend in a month ("YYYY-MM"): the last Saturday whose Sunday is in the month too, { month, sat, sun },
// or null (docs/design/m5-pastimes.md 7.3). Here, not in the layer, so the wallet can check the show's pay days.
export function showWeekend(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month))) return null;
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (let d = last - 1; d >= 1; d -= 1) {
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 6) {
      const sat = `${month}-${String(d).padStart(2, "0")}`;
      return { month, sat, sun: dayKeyOf(dayIndex(sat) + 1) };
    }
  }
  return null;
}

// Whether `day` is its month's show Saturday (the day the show's pay is filed under).
export const isShowSaturday = (day) => showWeekend(String(day).slice(0, 7))?.sat === day;

// The Produce Show's weekend in a month (docs/design/produce-show.md, phase 3; owner, 2026-11-24): the middle weekend,
// the first Saturday from the 11th (so the 11th to the 17th), its Sunday always in the month and a week or more before
// the car show's. { month, sat, sun }, or null.
export function produceWeekend(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month))) return null;
  const [y, m] = month.split("-").map(Number);
  for (let d = 11; d <= 17; d += 1) {
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 6) {
      const sat = `${month}-${String(d).padStart(2, "0")}`;
      return { month, sat, sun: dayKeyOf(dayIndex(sat) + 1) };
    }
  }
  return null;
}
export const isProduceSaturday = (day) => produceWeekend(String(day).slice(0, 7))?.sat === day;
