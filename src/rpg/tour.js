import { dayIndex, dayKey, dayKeyOf } from "@/lib/clock";
import { fromLinkCode, toLinkCode } from "@/lib/link-code";
import { isNameParts } from "@/lib/names";
import { sanitizeLayout } from "@/game/home-layout";

// House tours (docs/home.md 8): a link that carries a garden as it is at the moment it is sent, for a friend to
// look round. No server and no free text: the link holds the layout (pieces, ground, cottage paint, fence), the
// sender's dealt name as its two list places, and the day it was sent. Whatever arrives is untrusted, so opening one
// cleans it exactly as the save cleans the player's own garden (sanitizeLayout).
//
// A tour stays open for TOUR_DAYS from the day it was sent (owner, 2026-11-11). It is a soft limit: the link carries
// its own date and the game closes it once that has passed; a link edited by hand could lie about its date, which
// only ever shows someone a garden they were sent anyway.

export const TOUR_VERSION = 1;
export const TOUR_DAYS = 7;
// Link text, at most. An 80-piece garden with painted ground squeezes to well under this.
export const MAX_TOUR_CHARS = 6000;

// What a tour link carries, from the player's garden: { v, sent, name, layout }.
export function tourOf(layout, name, today = dayKey()) {
  const clean = sanitizeLayout(layout);
  if (!clean) return null;
  const { pieces, ground, cottage, fence } = clean;
  return {
    v: TOUR_VERSION,
    sent: today,
    name: isNameParts(name) ? [...name] : null,
    // A bought furnishing's look (phase 3) rides as a sixth item, which an older copy of the game leaves out.
    layout: { pieces: pieces.map(({ id, piece, at, turn, look }) => (look ? [id, piece, at[0], at[1], turn, look] : [id, piece, at[0], at[1], turn])), ground, cottage, fence },
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// A tour as it arrived, cleaned: { sent, name, layout } with the layout in the save's shape, or null for anything
// that is not a tour this game can show.
export function cleanTour(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.v !== TOUR_VERSION) return null;
  if (typeof raw.sent !== "string" || !DAY.test(raw.sent) || dayKeyOf(dayIndex(raw.sent)) !== raw.sent) return null;
  const was = raw.layout;
  if (!was || typeof was !== "object" || Array.isArray(was) || !Array.isArray(was.pieces)) return null;
  const pieces = was.pieces.filter(Array.isArray).map(([id, piece, i, j, turn, look]) => ({ id, piece, at: [i, j], turn, ...(typeof look === "string" ? { look } : {}) }));
  const layout = sanitizeLayout({ pieces, ground: was.ground, cottage: was.cottage, fence: was.fence });
  if (!layout) return null;
  return { sent: raw.sent, name: isNameParts(raw.name) ? [...raw.name] : null, layout: { ...layout, at: 0 } };
}

// The last day a tour sent on `sent` can be opened (the sixth day after it, so seven days in all).
export function lastOpenDay(sent) {
  return dayKeyOf(dayIndex(sent) + TOUR_DAYS - 1);
}

// Whether a tour is still open on `today`. A tour dated in the future (a clock set wrong somewhere) is open.
export function tourOpen(tour, today = dayKey()) {
  return Boolean(tour) && dayIndex(today) <= dayIndex(lastOpenDay(tour.sent));
}

// The link code for a garden, or null (too big for a link, or no compression in this browser).
export function tourCode(layout, name, today = dayKey()) {
  const tour = tourOf(layout, name, today);
  return tour ? toLinkCode(tour, MAX_TOUR_CHARS) : Promise.resolve(null);
}

// A code from a link, opened: { status: "open" | "closed", tour } or { status: "bad" }.
export async function openTour(code, today = dayKey()) {
  const tour = cleanTour(await fromLinkCode(code, MAX_TOUR_CHARS));
  if (!tour) return { status: "bad" };
  return { status: tourOpen(tour, today) ? "open" : "closed", tour };
}

// The address a tour is opened at.
export function tourUrl(code, origin = typeof window !== "undefined" ? window.location.origin : "") {
  return `${origin}/home?tour=${code}`;
}
