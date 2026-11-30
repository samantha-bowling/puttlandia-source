// The Gazette's Town Pages as the screen draws them: one edition, worked out from its day. PURE.
//
// The words come from src/chronicle/chronicle.js (gazetteOn) and src/chronicle/words.js. This only arranges
// them, with the day's Notices (src/lib/town-day.js): which sections show, which name to set in bold, which newcomers can be walked to, and how far back
// the editions go. Back issues cost nothing (any day can be worked out again), so a player can page back
// through the last BACK_ISSUES days, but never to before the Chronicle's first day.
import { CHRONICLE_EPOCH } from "@/chronicle/content";
import { dayIndex, dayKeyOf, gazetteOn } from "@/chronicle/chronicle";
import { NO_LENS, personalPaper } from "@/chronicle/lens";
import { PAGE, fill } from "@/chronicle/words";
import { residentKey } from "@/people/registry";

export const BACK_ISSUES = 7;

// "Friday 6 November", for a "YYYY-MM-DD" day. English, like the rest of the Town Pages.
export function editionDate(day) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

// A line of news split so the person it is about can be set in bold: [{ text, bold }].
export function emphasise(text, name) {
  if (name && text.startsWith(name)) return [{ text: name, bold: true }, { text: text.slice(name.length), bold: false }];
  return [{ text, bold: false }];
}

// The edition `back` days before `today` (0 is today's): { day, date, sections, quiet, weather, issue, volume, earlier,
// later }.
// `out` is the set of resident keys out in town now: a newcomer among them can be walked to (`find`), on
// today's edition only. `lens` is the player's own view (src/chronicle/lens.js): with one, news about a friend
// is told as such and a cared-for resident retires rather than appearing in In memoriam, back issues included.
// A notice leads with its kind ("Lost:", "To let:"), set in bold.
export function noticeParts(text) {
  const cut = text.indexOf(": ");
  return cut > 0 ? emphasise(text, text.slice(0, cut + 1)) : [{ text, bold: false }];
}

export function townPages(today, back = 0, { out = new Set(), lens = NO_LENS } = {}) {
  const first = dayIndex(CHRONICLE_EPOCH);
  const index = Math.max(first, dayIndex(today) - Math.max(0, Math.min(BACK_ISSUES, back)));
  const day = dayKeyOf(index);
  const paper = personalPaper(day, lens);
  const isToday = day === today;
  const comings = paper.comings.map((item) => {
    const key = residentKey(item.id);
    const newcomer = item.kind === "arrival";
    return {
      ...item,
      newcomer,
      parts: newcomer ? [{ text: item.text, bold: false }] : emphasise(item.text, item.name),
      find: newcomer && isToday && out.has(key) ? { key, label: fill(PAGE.find, { first: item.first }) } : null,
    };
  });
  const around = paper.around.map((item) => ({ ...item, parts: emphasise(item.text, item.name) }));
  const notices = paper.notices.map((item) => ({ ...item, id: item.id || item.kind, parts: noticeParts(item.text) }));
  const sections = [
    { id: "comings", title: PAGE.comings, items: comings },
    { id: "around", title: PAGE.around, items: around },
    { id: "notices", title: PAGE.notices, items: notices },
    { id: "memoriam", title: PAGE.memoriam, items: paper.memoriam },
  ].filter((section) => section.items.length);
  const back_ = dayIndex(today) - index;
  return {
    day,
    date: editionDate(day),
    sections,
    // Nothing happened to anyone (the Notices run every day).
    quiet: !comings.length && !around.length && !paper.memoriam.length,
    weather: paper.weather,
    // The masthead's numbers: the first edition is No. 1, and each 365 editions is a volume.
    issue: index - first + 1,
    volume: Math.floor((index - first) / 365) + 1,
    earlier: back_ < BACK_ISSUES && index > first ? back_ + 1 : null,
    later: back_ > 0 ? back_ - 1 : null,
  };
}

// The Gazette's issue number on a day: the first edition (the Chronicle's first day) is No. 1. The Starter's Booth
// numbers its tickets the same way.
export function issueOn(day) {
  return Math.max(1, dayIndex(day) - dayIndex(CHRONICLE_EPOCH) + 1);
}

// Whether today's Town Pages have a newcomer the player has not read about yet (`readDay`: the last day they
// opened the Gazette on this device).
export function newcomerUnread(today, readDay) {
  if (readDay === today) return false;
  return gazetteOn(today).comings.some((item) => item.kind === "arrival");
}
