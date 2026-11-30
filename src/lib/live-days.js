// The days a Ministry Permits volume keeps (docs/design/m8-volume-two.md 5.1 and 14b), shared so the economy can read
// them without importing the RPG layer (tests/rpg-boundary.test.js). PURE: no storage, no React.
//
//   VOLUME_OPENS   each dated volume's opening day, by volume id. The volume record's `opens.on`
//                  (src/rpg/compendium/volumes/) is read from here, so the record and the wallet share one value.
//   LIVE_RULES     a tentpole's live day, by rule name (a volume's `tentpole.live.rule`, a quest's `requires.live`).
//                  Rules are stored by name: append only, never renamed. src/rpg/compendium/live.js hands these on to the
//                  layer, with the "I was there" marks.
//
//   summer:second-saturday   the second Saturday of the first summer month (SEASON_MONTHS in src/lib/clock.js):
//                            12 June 2027, 10 June 2028, 9 June 2029, 8 June 2030

import { SEASON_MONTHS, secondSaturday } from "@/lib/clock";

// Volume Two opens on the second Saturday of March 2027 (m8 13). Never moved once a volume is open: claims count from it.
export const VOLUME_OPENS = Object.freeze({ "volume-two": "2027-03-13" });

const firstMonthOf = (season) => SEASON_MONTHS.find((entry) => entry.key === season).months[0];

export const LIVE_RULES = Object.freeze({
  "summer:second-saturday": (year) => secondSaturday(year, firstMonthOf("summer")),
});

// Whether a rule is one liveDay knows.
export const isLiveRule = (rule) => typeof rule === "string" && Object.hasOwn(LIVE_RULES, rule);

// The rule's live day in a year, "YYYY-MM-DD" (UTC), or null for a rule it does not know or a year that is not one.
export function liveDay(rule, year) {
  if (!isLiveRule(rule) || !Number.isInteger(year) || year < 1970 || year > 9999) return null;
  return LIVE_RULES[rule](year);
}

// Whether `day` ("YYYY-MM-DD") is the rule's live day in its own year.
export function isLiveDay(rule, day) {
  const year = Number(String(day || "").slice(0, 4));
  return Boolean(day) && liveDay(rule, year) === day;
}
