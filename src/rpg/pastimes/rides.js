// Passenger rides (docs/design/m5-pastimes.md 6; milestone 5, step 6): two fares a day at the Ministry rate, the meter
// and the hackney log book. PURE: the town's rank, the map's meter and the log book are src/rpg/ui/Rides.jsx.
//
// The day's fares (`rpg|rides|<day>`), the same for everyone with the same provinces open:
//   fare 1  from Puttington's cab rank to a founding province the player has open (the Welcome Gate when none is)
//   fare 2  the return: a townsperson who went visiting there, back to Puttington (offered once fare 1 is done,
//           or from the start the next day). In the school bus the return fare brings a friend (owner, 2026-11-17).
// The very first fare is the Trainspotter's, under the rank's sign (rides open at the Driving knack's first step,
// question 4, owner 2026-11-17).
//
// The record is milestone 5's `rides` field (src/lib/ministry-record.js): { day, out, log }. Nothing here adds to it:
// `out` is the fare in the car { n, who, to, secs, worst, scenic, wish? }, `log` the last 30 rides
// { id ("<day>.<n>"), who, from, to, remark }. Fare 2's passenger is a townsperson, never a province's local, so every
// passenger is a key the record keeps.

import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex } from "@/lib/clock";
import { pickPeople } from "@/lib/places";
import { PUTTINGTON } from "@/lib/story-places";
import { DISTRICTS } from "@/game/district-layout";
import { townPeople } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { RIDE_PAY } from "@/economy/sources";
import { isOpen } from "@/rpg/unlocks";
import { outOf as storyDrive } from "@/rpg/pastimes/story-drives";

export const RIDE_CLAIMS = Object.freeze(["ride_1", "ride_2"]);
export const WELCOME_GATE = "border-crossing";
export const FIRST_PASSENGER = "walker:trainspotter";
export const REMARKS = Object.freeze(["arrived", "smooth", "scenic"]);
// The founding provinces a fare goes to (each has a district and folk of its own).
export const FARE_PROVINCES = Object.freeze(["windmill-canton", "pink-beak-atoll", "fondant-hills", "lunar-dairy"]);
// Hazard's Mere as a fare's end (one of the nation's waters, src/lib/waters.js): driven to at its jetty. A slug in the
// rides record's `to`, as a province id is; nothing is reshaped.
export const MERE = "hazard-mere";
export const PIRATE = "walker:pirate-captain";
// The hand-written passengers (6.7): where each likes to go. The Pirate Captain goes to Hazard's Mere, once it is open.
export const WRITTEN = Object.freeze({
  "walker:trainspotter": "windmill-canton",
  "walker:angler": "pink-beak-atoll",
  "walker:tour-guide": "fondant-hills",
  "walker:astronaut": "lunar-dairy",
  "walker:holidaymaker": "pink-beak-atoll",
  [PIRATE]: MERE,
});
// On about one day in five once the Mere is open, the day's first fare is the Pirate Captain's (owner, 2026-11-20).
export const PIRATE_ONE_IN = 5;
// The Pirate Captain's scenic wish is the Duckway: driven over any of its bridges, smooth, by hand.
export const WISH_DUCKWAY = "water:duckway";
// How close the car has to pass a scenic wish (world units, about metres), and the friend a school bus brings.
export const SCENIC_REACH = 30;
// Townsfolk never dealt as an ordinary fare: the Pirate Captain rides only to Hazard's Mere, on his own days.
export const WAITING = Object.freeze([PIRATE]);
export const BUS = "school-bus";
export const FRIENDLY = "hatchback";

export const seedOf = (day) => `rpg|rides|${day}`;

// Whether rides are open: the Driving knack's first step (the Unlocks table, `pastime:rides`).
export const ridesOpen = (progress) => isOpen("pastime:rides", progress);

export function ridesOf(state) {
  return state?.rides || null;
}
export const metRides = (state) => Boolean(state?.rides);

// The fares the town deals on a day: [fare 1, fare 2], each { n, who, from, to, friend? }.
//   open   the founding provinces the player has open (FARE_PROVINCES that are open), and MERE once Hazard's Mere is
//   first  true for the player's very first fare: the Trainspotter's
//   done1  today's fare 1 already set down ({ who, to }, from the log): fare 2 starts where it went, whatever is open
//          now, and never carries the same passenger back (review R-01, R-07)
export function faresOn(day, { open = [], first = false, done1 = null } = {}) {
  const provinces = FARE_PROVINCES.filter((id) => open.includes(id) && DISTRICTS[id]);
  const rng = createSeededRng(seedOf(day));
  const folk = townPeople().map((p) => ({ key: p.key, kind: p.kind }));
  let to = provinces.length ? provinces[Math.floor(rng() * provinces.length)] : WELCOME_GATE;
  let who;
  if (first && !done1) {
    who = FIRST_PASSENGER;
    if (provinces.includes(WRITTEN[who])) to = WRITTEN[who];
  } else if (open.includes(MERE) && hashString(`${seedOf(day)}|pirate`) % PIRATE_ONE_IN === 0) {
    // The Pirate Captain's day: from its own hash, so the other days' fares are dealt exactly as before.
    who = PIRATE;
    to = MERE;
  } else {
    // Every other day or so, a hand-written passenger going their own way; otherwise someone dealt from the town.
    const written = Object.entries(WRITTEN).filter(([, place]) => place === to).map(([key]) => key);
    who = written.length && rng() < 0.5 ? written[Math.floor(rng() * written.length)] : pickPeople(`${seedOf(day)}|1`, { from: folk, count: 1, avoid: WAITING })[0];
  }
  if (done1) {
    who = done1.who;
    to = done1.to;
  }
  const back = pickPeople(`${seedOf(day)}|2`, { from: folk, count: 2, avoid: [who, ...WAITING] });
  return [
    { n: 1, who, from: PUTTINGTON, to },
    { n: 2, who: back[0], from: to, to: PUTTINGTON, ...(back[1] ? { friend: back[1] } : {}) },
  ];
}

// The day's fares for this player: the Trainspotter's first fare until a ride has been given on an earlier day, and
// fare 2 from wherever today's fare 1 went.
export function faresFor(state, day, open) {
  const log = logOf(state);
  const done1 = log.find((entry) => entry.id === rideId(day, 1));
  const first = !log.some((entry) => entry.id.slice(0, 10) < day);
  return faresOn(day, { open, first, done1: done1 ? { who: done1.who, to: done1.to } : null });
}

// The rides record as it stands on `today`: an older day's fare in the car is still the car's until settled.
export function logOf(state) {
  return ridesOf(state)?.log || [];
}
export const rideId = (day, n) => `${day}.${n}`;
export const doneOn = (state, day, n) => logOf(state).some((entry) => entry.id === rideId(day, n));

// The fares open now: [fare 1 if not done today, fare 2 if not done and ready]; none while a fare is in the car.
// Fare 2 is offered once fare 1 is done today, or from the start of any later day (6.3: "or from the start the next
// day"): once a player has given a ride before today, the return fare waits from the morning.
export function faresOpen(state, { today, fares }) {
  if (outOf(state)) return [];
  const ready = doneOn(state, today, 1) || logOf(state).some((entry) => entry.id.slice(0, 10) < today);
  return fares.filter((fare) => !doneOn(state, today, fare.n) && (fare.n === 1 || ready));
}

// The fare in the car, or null.
export const outOf = (state) => ridesOf(state)?.out || null;

// Pull the flag: the fare is in the car. Refused (null) while an older day's fare is still in the car: settle it first.
// Refused too while a chapter's story drive is aboard (one thing in the car at a time, src/rpg/pastimes/story-drives.js).
export function take(state, { today, fare }) {
  if (storyDrive(state)) return null;
  const settled = outOf(state) && ridesOf(state).day < today ? null : state;
  if (!settled) return null;
  const rides = ridesOf(settled) || { day: today, out: null, log: [] };
  if (rides.out || doneOn(settled, today, fare.n)) return null;
  return { ...settled, rides: { day: today, out: { n: fare.n, who: fare.who, to: fare.to, secs: 0, worst: 0, scenic: false }, log: rides.log } };
}

// The way so far: seconds driven, the worst jostle (0 level, 1 jostled, 2 rattled), the scenic wish passed (only when
// smooth so far and driven by hand), and the wish itself once dealt on the map.
export function drove(state, { secs = 0, worst = 0, scenic = false, wish = null }) {
  const out = outOf(state);
  if (!out) return state;
  const next = { ...out, secs: out.secs + Math.max(0, Math.round(secs)), worst: Math.max(out.worst, Math.min(2, worst)) };
  if (scenic && next.worst === 0) next.scenic = true;
  if (wish && !out.wish) next.wish = wish;
  return { ...state, rides: { ...state.rides, out: next } };
}

// What the passenger writes: "scenic" if it was smooth and went their way, "smooth" if nothing jolted, else "arrived".
export function remarkOf(out) {
  if (!out || out.worst > 0) return "arrived";
  return out.scenic ? "scenic" : "smooth";
}

// Arriving (or letting them out early, `early`): the log book's line, the pay, the facts. Returns
//   { state, remark, entries, claims: [[source, day, coins]], parts, facts: [{ kind, data }] } or null.
//   car    the car driven (the hatchback warms one more; the school bus brings fare 2's friend)
//   fares  the day's fares (for fare 2's friend)
export function arrive(state, { today, car = null, early = false, fares = [] }) {
  const rides = ridesOf(state);
  const out = rides?.out;
  if (!out) return null;
  const day = rides.day || today;
  const remark = early ? "arrived" : remarkOf(out);
  const from = out.n === 1 ? PUTTINGTON : fares.find((f) => f.n === out.n)?.from || WELCOME_GATE;
  const entries = [{ id: rideId(day, out.n), who: out.who, from, to: out.to, remark }];
  const friend = car === BUS && out.n === 2 ? fares.find((f) => f.n === 2 && f.who === out.who)?.friend : null;
  if (friend && !logOf(state).some((e) => e.id === rideId(day, 3))) entries.push({ id: rideId(day, 3), who: friend, from, to: out.to, remark });
  const log = [...logOf(state).filter((e) => !entries.some((x) => x.id === e.id)), ...entries];
  const firstToday = !logOf(state).some((e) => e.id.startsWith(`${day}.`));
  const facts = entries.map((entry) => ({ kind: "ride.given", data: { person: entry.who, remark, ...(car === FRIENDLY ? { friendly: true } : {}) } }));
  facts.push({ kind: "pastime.finished", data: { pastime: "passengers", outcome: remark } });
  return {
    state: { ...state, rides: { day, out: null, log } },
    remark,
    entries,
    claims: [[RIDE_CLAIMS[out.n - 1], day, RIDE_PAY]],
    // The day's first fare gives a Spare Part for the bench (1.10).
    parts: firstToday ? 1 : 0,
    facts,
  };
}

// A fare left in the car from an earlier day (the app closed mid-ride): settled as "Arrived", for its own day.
//   fares  that day's fares (where fare 2 came from)
export function settleOld(state, today, fares = []) {
  const rides = ridesOf(state);
  if (!rides?.out || !rides.day || rides.day >= today) return { state, settled: null };
  const out = arrive(state, { today: rides.day, early: true, fares });
  return out ? { state: out.state, settled: out } : { state, settled: null };
}

// The scenic wish: of the stops the map can reach (`stops`, [{ id, x, z }]) not at the fare's own end, the one
// nearest the straight way between the two ends, chosen from the three nearest by the day's seed. Null when none.
export function wishFor({ day, n, from, to, stops }) {
  if (!from || !to || !stops?.length) return null;
  const len = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const off = (p) => {
    const t = Math.max(0, Math.min(1, ((p.x - from.x) * (to.x - from.x) + (p.z - from.z) * (to.z - from.z)) / (len * len)));
    return Math.hypot(p.x - (from.x + (to.x - from.x) * t), p.z - (from.z + (to.z - from.z) * t));
  };
  const near = stops
    .filter((p) => Math.hypot(p.x - to.x, p.z - to.z) > SCENIC_REACH * 2 && Math.hypot(p.x - from.x, p.z - from.z) > SCENIC_REACH * 2)
    .sort((a, b) => off(a) - off(b) || (a.id < b.id ? -1 : 1))
    .slice(0, 3);
  if (!near.length) return null;
  return near[hashString(`${seedOf(day)}|wish|${n}`) % near.length].id;
}

// The passenger's words: a hand-written passenger's own, else their temperament's. `key` the string key's stem:
// "rideSay_<who>_<i>" for a written passenger ("trainspotter"), "rideSay_<temperament>_<i>" otherwise.
export function voiceOf(who) {
  if (WRITTEN[who]) return who.slice("walker:".length);
  return temperamentOf(who) || "sunny";
}

// How far along a fare is, 0 to 1, from where it started and where it is going.
export function along({ start, at, end }) {
  if (!start || !at || !end) return 0;
  const total = Math.hypot(end.x - start.x, end.z - start.z);
  if (!total) return 1;
  return Math.max(0, Math.min(1, 1 - Math.hypot(end.x - at.x, end.z - at.z) / total));
}

// The days since a log entry, for the log book's fortnight.
export const fortnight = (state, today) => logOf(state).filter((entry) => dayIndex(today) - dayIndex(entry.id.slice(0, 10)) < 14);
