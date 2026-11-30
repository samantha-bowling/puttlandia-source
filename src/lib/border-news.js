// What the Gazette and the town say about the Border Crossing: a province arriving, and a province admitted
// when it settles a month later. PURE. Each runs on the front page for the first week of its month (UTC); a settling
// province whose month has an arrival takes the second week.
// Built-in provinces arriving by the calendar and approved terrain alike (`arrivalLines` in src/lib/world.js).
import { hasArrived, nextMonth } from "@/lib/province-kit";
import { monthStart } from "@/lib/clock";
import { arrivalLines } from "@/lib/world";

const FRONT_PAGE_DAYS = 7;

// The province at the Border Crossing this month, or null: { name, month, championship }.
export function visitorNow(extras, now = new Date()) {
  for (const line of arrivalLines(extras)) {
    if (hasArrived(line.month, now) && !hasArrived(nextMonth(line.month), now)) {
      return { id: line.id, name: line.name, month: line.month, championship: line.championship };
    }
  }
  return null;
}

// The front page, if the Border Crossing has news this week:
//   { kind: "arrival", name, championship, settles }   a province arrived on the 1st
//   { kind: "admitted", name, welcomed }               a province settled on the 1st
export function borderNews(extras, now = new Date(), welcomed = []) {
  const t = now.getTime();
  // An arrival leads: with a province most months, the week one settles is the week the next arrives, and the
  // newcomer is the bigger news. The settling province then has the second week of the month.
  const lines = arrivalLines(extras);
  const WEEK = FRONT_PAGE_DAYS * 86400000;
  for (const { id, name, month, championship } of lines) {
    const arrived = monthStart(month);
    if (t >= arrived && t < arrived + WEEK) return { kind: "arrival", id, name, championship, settles: nextMonth(month) };
  }
  for (const { id, name, month } of lines) {
    const settledMonth = nextMonth(month);
    const settled = monthStart(settledMonth) + (lines.some((line) => line.month === settledMonth) ? WEEK : 0);
    if (t >= settled && t < settled + WEEK) return { kind: "admitted", id, name, welcomed: welcomed.includes(id) };
  }
  return null;
}
