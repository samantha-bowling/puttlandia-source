import { CalendarDays, CarFront, Flag, Hammer, IdCard, Mail, Newspaper, Sparkles } from "lucide-react";

// Puttington's businesses as the player meets them outside the 3D scene: one icon, one tint and one plain
// line saying what each is for (and `sub`, the line in the town's voice under its name). The same icon is on the building's sign in the square and at the top of its
// dialog, so a player who taps the Clubhouse's sign (with this week's progress on it) knows what they will
// find there. Where the buildings stand, and what they look like, is src/game/town-layout.js.
export const TOWN_PLACES = {
  booth: { icon: Flag, tint: "bg-gold", purpose: "placeBooth", sub: "townBoothSub" },
  clubhouse: { icon: CalendarDays, tint: "bg-tint-mint", purpose: "placeClubhouse", sub: "townClubhouseSub" },
  post: { icon: Mail, tint: "bg-tint-sky", purpose: "placePost", sub: "townPostSub" },
  gazette: { icon: Newspaper, tint: "bg-tint-sand", purpose: "placeGazette", sub: "townGazetteSub" },
  records: { icon: IdCard, tint: "bg-tint-blush", purpose: "placeRecords", sub: "townRecordsSub" },
  proshop: { icon: Sparkles, tint: "bg-tint-lilac", purpose: "placeProShop", sub: "townProShopSub" },
  workshop: { icon: Hammer, tint: "bg-tint-dune", purpose: "placeWorkshop", sub: "townWorkshopSub" },
  garage: { icon: CarFront, tint: "bg-tint-sky", purpose: "placeGarage", sub: "townGarageSub" },
};

// What each keeper says as the player comes in (owner, 2026-11-18: the voices sweep), in their own voice: one line a
// day, the first time that day the business is opened on this visit, then the counter as always. Keys in
// src/lib/strings.js; the day picks which (greetingOn). Each keeper speaks in character
// (src/people/cast.js): the Clerk is the Ministry's and never cheeky, the Garage's is prickly, the Booth's shy.
export const KEEPER_GREETINGS = Object.freeze({
  records: ["greetRecords1", "greetRecords2", "greetRecords3"],
  proshop: ["greetProShop1", "greetProShop2", "greetProShop3"],
  post: ["greetPost1", "greetPost2", "greetPost3"],
  clubhouse: ["greetClubhouse1", "greetClubhouse2", "greetClubhouse3"],
  workshop: ["greetWorkshop1", "greetWorkshop2", "greetWorkshop3"],
  gazette: ["greetGazette1", "greetGazette2", "greetGazette3"],
  garage: ["greetGarage1", "greetGarage2", "greetGarage3"],
  booth: ["greetBooth1", "greetBooth2", "greetBooth3"],
});

// Today's greeting at a business: the day picks one of the keeper's lines. `day` a "YYYY-MM-DD" key. PURE.
export function greetingOn(id, day) {
  const lines = KEEPER_GREETINGS[id];
  if (!lines || !/^\d{4}-\d{2}-\d{2}$/.test(String(day || ""))) return null;
  const [y, m, d] = day.split("-").map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return lines[((n % lines.length) + lines.length) % lines.length];
}

// Whether the keeper has greeted the player today, on this visit (kept in memory only, on purpose: a reload is a new
// arrival, and nothing new is stored on the device). A greeting counts once its business closes, so the same
// greeting is never dropped half-said.
const greeted = new Set();
export const hasGreeted = (id, day) => greeted.has(`${id}|${day}`);
export const markGreeted = (id, day) => greeted.add(`${id}|${day}`);
