// Race day (docs/design/m8-volume-two.md 5): the Great Duck Race's live day, once a year, for everyone Volume Two is
// open for, through the lens, in the player's own copy only. PURE: no three.js, no React, nothing stored here (the
// layer files the "there" mark; src/rpg/ui/RaceDay.jsx).
//
//   raceDayOf(state, day)        { open, live, year }: whether the volume is open for this player and today is race day
//   thereDue(state, day)         the `there:volume-two:<year>` mark to file today, or null (once a year, never progress)
//   withThere(state, day)        the state with it filed (the same state when nothing is due)
//   ribbonYears(state)           the years on the race ribbons rack: every race day the player was there for, and from
//                                2028 every year they marshalled the yearly race (owner, 2026-11-23)
//   thereStamp(state)            I WAS THERE (stamp-v2-there): one stamp from the first race day, each year added under it
//   peregrineRaceLine(state, d)  Peregrine's line from his rocket on race day (vo2Z8), or null
//   raceNotices(state, day)      the Gazette's lines: the race-day note (vo2Z6), the result the day after (vo2Z7), and
//                                the anniversary on 28 June for a player who finished the volume (vo2Z5)
//   foldLine(state, day)         Inspector Fold at the Canton's lock on the first race day after the volume, for a player
//                                who named a buoy at his inspection (vo2Z9), or null
//   loopPlaced(state, day)       Puttington on race day: lamp posts along the Big Loop by the duck pond, bunting strung
//                                between them in the course's colours (white for a player who has not chosen)
//   banksPlaced(state, opts)     the map on race day: townsfolk along the Duckway's banks, and the finish's flag by
//                                the lagoon while no marshal's drive draws its own
//   roadsidePlaced(state, opts)  the marshal's roadside speakers at their bridges while the marshal's drive is aboard

import { dayIndex, dayKeyOf } from "@/lib/clock";
import { hasStory, markStory } from "@/lib/ledger";
import { TOWN, bearingPoint } from "@/game/town-layout";
import { personByKey } from "@/people/registry";
import { isPlaying } from "@/rpg/runtime";
import { isLiveDay, liveDay, thereToday, yearsThere } from "@/rpg/compendium/live";
import { volumeOpenFor } from "@/rpg/quests/runtime";
import { BUNTING_COLOURS, buntingColours, ribbonYears, yearsMarshalled } from "@/rpg/keepsakes";

export { ribbonYears, yearsMarshalled };
import { FLAG_MODEL, LAGOON_LINE, ROADSIDE, outOf } from "@/rpg/pastimes/story-drives";

export const VOLUME = "volume-two";
export const RACE_RULE = "summer:second-saturday";
const RIVER = "duckway";
const RESUMED = "volume-two:resumed";
const yearOf = (day) => Number(String(day || "").slice(0, 4));

// Whether Volume Two is open for this player on `day` (dated, read through, Volume One filed; the compendium engine's
// own rule), and whether `day` is its race day.
export function raceDayOf(state, day) {
  const open = isPlaying(state) && Boolean(state?.ledger) && volumeOpenFor(state, VOLUME, day);
  return { open, live: open && isLiveDay(RACE_RULE, day), year: yearOf(day) };
}

// --- Being there (m8 5.1) ---

export function thereDue(state, day) {
  if (!raceDayOf(state, day).live) return null;
  return thereToday(VOLUME, RACE_RULE, day, (mark) => hasStory(state.ledger, mark));
}
export function withThere(state, day) {
  const mark = thereDue(state, day);
  return mark ? { ...state, ledger: markStory(state.ledger, mark) } : state;
}

// I WAS THERE (design 6.4): from the first race day the player was there, one stamp, each year added under it.
export function thereStamp(state, look) {
  const years = isPlaying(state) && state?.ledger ? yearsThere(VOLUME, state.ledger.story) : [];
  if (!years.length || !look) return null;
  const { words, sub, ink, shape } = look;
  return { id: "stamp-v2-there", words, sub, ink, shape, years, day: liveDay(RACE_RULE, years[0]) || "" };
}

// --- What people say, and the Gazette ---

export function peregrineRaceLine(state, day) {
  return raceDayOf(state, day).live ? "vo2Z8" : null;
}

// The day before `day`, "YYYY-MM-DD".
const dayBefore = (day) => dayKeyOf(dayIndex(day) - 1);

export function raceNotices(state, day) {
  const { open, live } = raceDayOf(state, day);
  if (!open) return [];
  const out = [];
  if (live) out.push({ id: `v2-race:${day}`, key: "vo2Z6" });
  else if (isLiveDay(RACE_RULE, dayBefore(day))) out.push({ id: `v2-result:${day}`, key: "vo2Z7" });
  // The anniversary of the quarrel (28 June 1990: `since` on the rivalry), for a player who finished the volume.
  if (String(day).slice(5) === "06-28" && hasStory(state.ledger, RESUMED)) out.push({ id: `v2-anniversary:${day}`, key: "vo2Z5" });
  return out;
}

// Inspector Fold at the lock (design 8, 9): on the first race day after the volume was finished, only for a player whose
// choice at his inspection (v2-course's `inspect`) was the buoy.
export function foldLine(state, day) {
  const { live, year } = raceDayOf(state, day);
  if (!live || !hasStory(state.ledger, RESUMED) || state.quests?.["v2-course"]?.c?.inspect !== "buoy") return null;
  const finished = state.quests?.["v2-table"]?.done;
  if (!finished) return null;
  // The first live day after the day it was finished.
  const from = yearOf(finished);
  const next = [from, from + 1].map((y) => liveDay(RACE_RULE, y)).find((d) => d && d > finished);
  return next && next === day && yearOf(next) === year ? "vo2Z9" : null;
}

// --- Puttington on race day: bunting on the Big Loop (design 5.1) ---

// The Big Loop has no lamp posts of its own, so race day stands a short row of the square's own lamp (Polyfork's globe
// lamp, at its four metres) on the loop's inner verge either side of the duck pond, and strings the bunting between
// them as the square's is strung: tied on under the globes, stretched to meet the posts, never across open air.
export const LOOP_SOURCE = "rpg-v2-raceday";
export const LOOP_LAMPS = Object.freeze({ asset: "globe-lamp-346cb6", height: 4, centre: 62, step: 15, count: 5, verge: 0.75, at: 3.05, reach: 0.25, sag: 0.8 });
const DEG = Math.PI / 180;
export function loopPlaced(state, day) {
  if (!raceDayOf(state, day).live) return [];
  const L = LOOP_LAMPS;
  const r = TOWN.loop.radius - TOWN.loop.width / 2 - L.verge;
  const bearings = Array.from({ length: L.count }, (_, i) => L.centre + (i - (L.count - 1) / 2) * L.step);
  const colours = buntingColours(state, { fallback: BUNTING_COLOURS.white });
  const [a, b = a, c = a, d = b] = colours;
  const out = bearings.map((bearing, i) => {
    const at = bearingPoint(bearing, r);
    return { id: `v2-lamp-${i}`, place: "puttington", spot: "duck", asset: L.asset, height: L.height, params: { xz: [at.x, at.z], shape: "post", color: "#2a3f8f", cap: "#FFF8E7", model: { colorway: "harbor-blue" } } };
  });
  for (let i = 0; i + 1 < bearings.length; i++) {
    const mid = (bearings[i] + bearings[i + 1]) / 2;
    // The chord between the two posts: its middle a little inside the arc, its length post to post.
    const chord = 2 * r * Math.sin((L.step / 2) * DEG);
    const at = bearingPoint(mid, r * Math.cos((L.step / 2) * DEG));
    const span = chord - L.reach * 2;
    const run = Math.min(6, Math.max(2, Math.round(span * 2) / 2));
    out.push({
      id: `v2-loop-bunting-${i}`,
      place: "puttington",
      spot: "duck",
      asset: "bunting-run-2ac207",
      height: 0.6,
      params: { xz: [at.x, at.z], turn: -mid * DEG, hung: { span, at: L.at, sag: L.sag }, flags: [a, b, c, d], color: a, model: { piece: "straight", length: run, flagA: a, flagB: b, flagC: c, flagD: d } },
    });
  }
  return out;
}

// --- The map on race day: the Duckway's banks (design 5.1) ---

// Townsfolk come out along the banks: Puttington's walkers, by their own bodies, a pair either side of each bridge, at
// the lock and at the lagoon. Never the roadside speakers (who stand at their bridges only while the marshal drives).
export const BANKS_SOURCE = "rpg-v2-banks";
const BANK_FOLK = ["holidaymaker", "backpacker", "townswoman", "cafe-regular", "hiker", "student", "ranger", "trainspotter", "tour-guide", "mascot"];
const walkerBody = (who) => personByKey(`walker:${who}`);
function figureOf(person) {
  return person?.id ? { id: person.id, params: { ...(person.params || {}) } } : null;
}
export function banksPlaced(state, { day, bridges = [], marshalling = false } = {}) {
  if (!raceDayOf(state, day).live) return [];
  const out = [];
  const spots = [
    { s: 10, side: 1 },
    { s: 14, side: -1 },
    ...bridges.flatMap((bridge) => [
      { s: bridge.s - 12, side: 1 },
      { s: bridge.s + 12, side: -1 },
    ]),
    { s: -12, side: -1 },
    { s: -16, side: 1 },
  ];
  spots.forEach((at, i) => {
    const figure = figureOf(walkerBody(BANK_FOLK[i % BANK_FOLK.length]));
    if (figure) out.push({ id: `v2-bank-${i}`, spot: RIVER, height: 1.75, figure, params: { at: "river", s: at.s, side: at.side, bank: 0.9, face: at.side > 0 ? -Math.PI / 2 : Math.PI / 2 } });
  });
  // The finish's checkered flag by the lagoon, for everyone that day; while a marshal's drive is aboard the map's pack
  // draws its own (and its pennants at the bridges). One finish flag only (the owner, 2026-11-25: a checkered flag at
  // each bridge read as two finishes).
  if (!marshalling) out.push({ id: "v2-flag:finish", spot: RIVER, asset: FLAG_MODEL, height: 1.3, params: { at: "river", s: -6, side: 1, bank: 2.2, color: "#1F1B4D", cap: "#FFFDF6" } });
  return out;
}

// --- The roadside speakers (design 4.3, 9): at their bridges while the marshal's drive is aboard ---

// The bridges' speakers in order (the East Miller, the Village Crier, the Herd Singer); a bridge beyond them has a
// townsperson waving; the Kiosk Keeper stands at the lagoon. As roadsideDue gives the lines (src/rpg/pastimes/story-drives.js).
export const ROADSIDE_SOURCE = "rpg-v2-roadside";
export function marshalAboard(state) {
  return outOf(state)?.id === "v2-marshal";
}
export function roadsidePlaced(state, { bridges = [] } = {}) {
  if (!isPlaying(state) || !marshalAboard(state)) return [];
  const out = [];
  bridges.forEach((bridge, i) => {
    const speaker = ROADSIDE[i];
    const figure = figureOf(speaker ? personByKey(speaker.who) : walkerBody(BANK_FOLK[(i + 3) % BANK_FOLK.length]));
    if (figure) out.push({ id: `v2-roadside:${bridge.id}`, spot: bridge.id, nudge: 2, height: 1.75, figure, params: {} });
  });
  const kiosk = figureOf(personByKey(LAGOON_LINE.who));
  if (kiosk) out.push({ id: "v2-roadside:lagoon", spot: RIVER, height: 1.75, figure: kiosk, params: { at: "river", s: -8, side: 1, bank: 0.6, face: -Math.PI / 2 } });
  return out;
}
