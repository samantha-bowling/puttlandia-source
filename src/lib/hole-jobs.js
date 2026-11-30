// A request for a hole, as plain data, so the same request can be carried out in the page or in the hole
// worker (src/game/hole-worker.js) and come out the same. Everything a hole depends on is in the job: the
// date for the daily, weekly and remix holes, the moment for the world (which fair is on), the seed for a
// challenge. Nothing here reads the clock.
//
//   { kind: "daily", date: "2026-11-06" }            today's hole
//   { kind: "remix", date }                          today's remix
//   { kind: "weekly", date }                         the week's three holes (an array)
//   { kind: "duel", seed, date }                     a challenge; `date` picks the spare hole when there is no seed
//   { kind: "world", poi, tier, now }                a world hole, or false if there is no such place
//   { kind: "testpack", hole }                       a tester pack hole
//   { kind: "quick", seed }                          a quick-play hole
import { getDailyHole, getDuelHole, getQuickHole, getRemixHole, getTestPackHole, getWeeklyHoles } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { getWorldHole } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { COURSES } from "@/lib/province-courses";

// Each province's course block, as plain data, for the world's holes (src/lib/province-courses.js). Filed under
// the same key as `courseKey` in src/lib/provinces.js (not imported: the hole worker would pull in the districts).
export const courseOf = (province) => COURSES[province.kind === "season" ? province.theme.id : province.id] || null;

const calendarFor = (date) => getDeterministicCalendar(/^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? new Date(`${date}T00:00:00Z`) : new Date());

export function runHoleJob(job) {
  switch (job?.kind) {
    case "daily":
      return getDailyHole(calendarFor(job.date));
    case "remix":
      return getRemixHole(calendarFor(job.date));
    case "weekly":
      return getWeeklyHoles(calendarFor(job.date));
    case "duel":
      return getDuelHole(job.seed, calendarFor(job.date));
    case "world":
      return getWorldHole(job.poi, job.tier, { now: new Date(Number(job.now) || 0), extras: EXTRAS, courseOf }) || false;
    case "testpack":
      return getTestPackHole(job.hole);
    case "quick":
      return getQuickHole(job.seed);
    default:
      return null;
  }
}
