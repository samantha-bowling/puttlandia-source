// Conditions: whether something that only happens at an hour, in a weather or a season can happen now, or within a
// few days (docs/design/reconciliation.md 4.2; m5 1.10). PURE. One vocabulary with the townsfolk's topical lines:
// `contextOn` tags (`weather:showers`, `time:night`, `season:harvest`, `event:...`, `whimsy:...`).
//
// A condition is a list. Every entry must hold; an entry that is itself a list holds when any one of its tags does:
//   ["time:night"]                                      after dark
//   [["weather:showers", "weather:downpour"]]           in the rain, light or heavy
//   ["season:harvest", "time:evening"]                  a harvest evening
// An empty list (or none) always holds.
//
// Used by fish that bite in the rain, postcard moments at dusk, favours that can only be done this week, and later
// by milestone 7's weather beats and the Dairy's night-time cows.
import { contextOn } from "@/dialogue/context";
import { dayIndex, dayKeyOf } from "@/lib/clock";

const anyOf = (entry) => (Array.isArray(entry) ? entry : [entry]);
const isTime = (tag) => typeof tag === "string" && tag.startsWith("time:");

export function holdsIn(tagSet, condition, { timeFree = false } = {}) {
  return (condition || []).every((entry) => anyOf(entry).some((tag) => (timeFree && isTime(tag)) || tagSet.has(tag)));
}

// Whether `condition` holds now: on `day` ("YYYY-MM-DD", UTC), at the device's `hour` (0 to 23). `player` is what
// contextOn reads for the player's own tags (calendar, save, profile), when a condition names one.
export function holdsNow(condition, { day, hour = 12, player = {} } = {}) {
  if (!condition || !condition.length) return true;
  const { tags } = contextOn(day, { ...player, hour });
  return holdsIn(tags, condition);
}

// Whether `condition` can hold at some hour of some day in the `days` days from `day` (1 is that day alone). The time
// of day is always to be had (any hour comes round); the weather, the season and the whimsy are each day's. A
// condition naming a daily event (`event:...`) can only be met on a day whose calendar is given (`calendarOn(day)`).
export function canHold(condition, { day, days = 1, calendarOn = null } = {}) {
  if (!condition || !condition.length) return true;
  const first = dayIndex(day);
  for (let i = 0; i < Math.max(1, days); i += 1) {
    const on = dayKeyOf(first + i);
    const calendar = calendarOn ? calendarOn(on) : undefined;
    const { tags } = contextOn(on, calendar ? { calendar } : {});
    if (holdsIn(tags, condition, { timeFree: true })) return true;
  }
  return false;
}

// The first day from `day`, within `days`, on which `condition` can hold, or null.
export function firstDayFor(condition, { day, days = 1, calendarOn = null } = {}) {
  const first = dayIndex(day);
  for (let i = 0; i < Math.max(1, days); i += 1) {
    const on = dayKeyOf(first + i);
    if (canHold(condition, { day: on, days: 1, calendarOn })) return on;
  }
  return null;
}
