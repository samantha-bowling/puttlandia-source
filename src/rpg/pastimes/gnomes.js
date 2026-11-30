// The gnome census (docs/design/m5-pastimes.md 4; milestone 5, step 3). PURE: a state (the layer's record,
// src/rpg/store.js) and a day in, the next state out. The screens are src/rpg/ui/Gnomes.jsx; the gnomes themselves are
// placed things (src/lib/placed.js) the town and district engines draw.
//
// - Each day five gnomes stand somewhere (six on Gnome Monday, the calendar's Monday event): two in Puttington (three
//   on Monday) and one in each of the first three provinces the player can reach, in the deal's order. Everyone with
//   the same provinces open has the same day. They are the same for everyone; nobody points at them.
// - Which gnome where is dealt from the cast by the day's seed: no gnome twice in a day, and no gnome in the same place
//   two days running. Each week (the calendar's, Monday first) splits the cast in two halves of twelve that take the
//   days in turn, so within a week a gnome is never out two days running; on Monday, the first day of a week, the
//   deal also keeps each gnome out of the place it stood in on Sunday. No day's deal depends on more than the day
//   before it.
// - A tap counts a gnome once a day: 10 coins each (gnome_1 to gnome_6, day claims), and 25 the first time it is
//   registered (gnomereg:<id>, a one-off claim). All the day's gnomes counted: the return is complete.
// - The census opens the day after the prologue ends; that first day, the first gnome in Puttington stands on the
//   Records Office steps, where the player will pass.
import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex, dayKeyOf } from "@/lib/clock";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { TOWN } from "@/game/town-layout";
import { districtFor, landmarkGround } from "@/game/district-layout";
import { townPlacedPoint, townSpotSubject } from "@/game/town/spots";
import { districtPlacedPoint } from "@/game/district/spots";
import { pickPlaces } from "@/lib/places";
import { GNOME_PAY as PAY } from "@/economy/sources";
import { isPlaying } from "@/rpg/runtime";
import { CAST, GNOME_ASSET, gnomeParams } from "./gnome-cast";

// The cast, its coats and its models' knobs live in gnome-cast.js (no imports, for scripts).
export { CAST, GNOME_ASSET, coatOf, gnomeParams } from "./gnome-cast";

// What each day pays: 10 a gnome counted, 25 the first time one is registered (m5 1.4; src/economy/sources.js).
export const GNOME_PAY = PAY.counted;
export const REGISTER_PAY = PAY.registered;
// Day claims, one a gnome counted today, in order.
export const COUNT_CLAIMS = Object.freeze(["gnome_1", "gnome_2", "gnome_3", "gnome_4", "gnome_5", "gnome_6"]);
export const registerClaim = (id) => `gnomereg:${id}`;

// Where gnomes stand: never water, never a hall (the show's judging green).
export const KINDS = Object.freeze(["landmark", "gathering", "quiet", "shop", "pasture"]);
export const IN_TOWN = 2;
export const PROVINCES = 3;
// The Records Office's steps, the first day's first gnome.
export const FIRST_SPOT = "records";

// Keen Eye: the distance a gnome glints at, by the knack's step (none, knack, real knack, true knack).
export const GLINT = Object.freeze([6, 10, 14, 18]);

export const seedOf = (day) => `rpg|gnomes|${day}`;

// Gnome Monday: the calendar's Monday event, a sixth gnome, in town.
export function gnomeMonday(day) {
  return getDeterministicCalendar(new Date(`${day}T12:00:00Z`)).specialEvent?.modifier === "extra_gnomes";
}

const weekOfDay = (day) => getDeterministicCalendar(new Date(`${day}T12:00:00Z`)).weekKey;
const yesterdayOf = (day) => dayKeyOf(dayIndex(day) - 1);

// A seeded shuffle of a list (Fisher-Yates), the same for one seed everywhere.
function shuffled(list, seed) {
  const out = [...list];
  const rng = createSeededRng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// The half of the cast out on a day: the week's split, the day's turn.
export function castOn(day) {
  const order = shuffled(CAST, `rpg|gnomes|week|${weekOfDay(day)}`);
  const half = Math.floor(order.length / 2);
  return dayIndex(day) % 2 === 0 ? order.slice(0, half) : order.slice(half);
}

// Where the day's gnomes stand for a player: [{ place, spot, nudge }], Puttington's first. `from` is placesOpenTo(world)
// (Puttington, then the provinces they can reach). Each place is picked on its own, so a province opening never moves
// another's gnome.
export function spotsOn(day, from) {
  const seed = seedOf(day);
  const town = (from || []).find((p) => p.place === PUTTINGTON);
  const out = [];
  if (town) out.push(...pickPlaces(seed, { from: [town], kinds: KINDS, count: IN_TOWN + (gnomeMonday(day) ? 1 : 0) }));
  // The provinces in the deal's order (the same order for everyone), the first three that have a spot for one.
  const provinces = (from || []).filter((p) => p.place !== PUTTINGTON).sort((a, b) => hashString(`${seed}|${a.place}`) - hashString(`${seed}|${b.place}`) || (a.place < b.place ? -1 : 1));
  let away = 0;
  for (const province of provinces) {
    if (away >= PROVINCES) break;
    const [spot] = pickPlaces(seed, { from: [province], kinds: KINDS, count: 1 });
    if (!spot) continue;
    out.push(spot);
    away += 1;
  }
  return out.map(({ place, spot, nudge }) => ({ place, spot, nudge }));
}

// Who stands where, with no thought for the day before (the deal a Monday checks against).
function dealPlain(day, spots, avoid = null) {
  const pool = shuffled(castOn(day), `${seedOf(day)}|cast`);
  const used = new Set();
  return spots.map((at) => {
    // The first not already out today and, on a Monday, not in this same place yesterday.
    const gnome = pool.find((id) => !used.has(id) && avoid?.get(id) !== at.place) || pool.find((id) => !used.has(id));
    used.add(gnome);
    return { ...at, gnome };
  });
}

// The day's gnomes for a player: [{ gnome, place, spot, nudge }]. `first`: this is the census's first day (the
// prologue ended yesterday), when the first gnome in town stands on the Records Office steps.
export function dealDay(day, from, { first = false } = {}) {
  const spots = spotsOn(day, from);
  if (first) {
    const i = spots.findIndex((s) => s.place === PUTTINGTON);
    if (i >= 0 && !spots.some((s) => s.place === PUTTINGTON && s.spot === FIRST_SPOT)) spots[i] = { place: PUTTINGTON, spot: FIRST_SPOT, nudge: 0 };
  }
  let avoid = null;
  // A Monday starts a new split of the cast: keep each gnome out of where it stood on Sunday.
  if (weekOfDay(day) !== weekOfDay(yesterdayOf(day))) {
    const yesterday = yesterdayOf(day);
    avoid = new Map(dealPlain(yesterday, spotsOn(yesterday, from)).map((g) => [g.gnome, g.place]));
  }
  return dealPlain(day, spots, avoid);
}

// --- The record (save.ministry.gnomes; src/lib/ministry-record.js) ---

const emptyGnomes = () => ({ reg: {}, today: { day: "", found: [] } });
export const gnomesOf = (state) => state?.gnomes || emptyGnomes();

// The gnomes counted today.
export function foundToday(state, today) {
  const g = gnomesOf(state);
  return g.today.day === today ? g.today.found : [];
}

// The day the census opens: the day after the prologue ended (null until it has).
export function openedOn(state) {
  const done = state?.quests?.prologue?.done;
  return typeof done === "string" && /^\d{4}-\d{2}-\d{2}$/.test(done) ? dayKeyOf(dayIndex(done) + 1) : null;
}

export function censusOpen(state, today) {
  const from = openedOn(state);
  return isPlaying(state) && Boolean(from) && today >= from;
}

// The player's day: the deal (empty before the census opens), with each gnome's count today.
export function dayOf(state, { today, from }) {
  if (!censusOpen(state, today)) return [];
  const found = new Set(foundToday(state, today));
  return dealDay(today, from, { first: today === openedOn(state) }).map((g) => ({ ...g, counted: found.has(g.gnome) }));
}

// Count a gnome: `gnome` and the `place` the player tapped it in, if it stands there today. Returns null for a gnome
// not out (or not here) today, or { state, again, fresh, card, claims, register, facts, complete }:
//   again     already counted today: nothing changes, its card opens
//   fresh     new to the register
//   claims    [[day source, coins]] to write today: the first of today's count claims not yet taken (`claimed(source)`),
//             so a claim lost to another tab or a merge is not paid twice and never blocks the rest
//   register  [claim key, coins] the first registration, or null
//   facts     to report: item.found per gnome counted, pastime.finished (gnomes) when the return is complete
//   complete  every gnome of the day counted, by this one
// The first of today's count claims not yet taken, or null.
export const freeCount = (claimed) => COUNT_CLAIMS.find((source) => !claimed(source)) || null;

export function count(state, { today, gnome, place, from, claimed = () => false }) {
  const day = dayOf(state, { today, from });
  const here = day.find((g) => g.gnome === gnome && g.place === place);
  if (!here) return null;
  const g = gnomesOf(state);
  const card = g.reg[gnome] || null;
  if (here.counted) return { state, again: true, fresh: false, card, claims: [], register: null, facts: [], complete: false };
  const found = [...foundToday(state, today), gnome];
  const fresh = !card;
  const nextCard = fresh ? { first: today, seen: 1, last: place } : { ...card, seen: card.seen + 1, last: place };
  const next = { reg: { ...g.reg, [gnome]: nextCard }, today: { day: today, found: [...new Set(found)].sort() } };
  const complete = day.every((d) => d.counted || d.gnome === gnome);
  const n = found.length;
  const facts = [{ kind: "item.found", data: { item: `gnome:${gnome}` } }];
  if (complete) facts.push({ kind: "pastime.finished", data: { pastime: "gnomes" } });
  return {
    state: { ...state, gnomes: next },
    again: false,
    fresh,
    card: nextCard,
    claims: freeCount(claimed) ? [[freeCount(claimed), GNOME_PAY]] : [],
    register: fresh ? [registerClaim(gnome), REGISTER_PAY] : null,
    facts,
    complete,
    n,
    total: day.length,
  };
}

// The register, in the drawer's order (by name, A to Z, by the strings' names): [{ id, ...card }].
export function registerOf(state, nameOf = (id) => id) {
  return Object.entries(gnomesOf(state).reg)
    .filter(([id]) => CAST.includes(id))
    .map(([id, card]) => ({ id, ...card }))
    .sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id)));
}

// What each gnome standing today asks of the town and district engines (src/lib/placed.js): tappable, glinting at
// Keen Eye's distance, in its colourway.
export function placedFor(day, keenStep = 0) {
  const glint = GLINT[Math.max(0, Math.min(GLINT.length - 1, keenStep | 0))];
  return day.map((g) => ({ id: g.gnome, place: g.place, spot: g.spot, nudge: g.nudge, asset: GNOME_ASSET, height: 0.62, tap: true, glint, params: gnomeParams(g.gnome) }));
}

// --- The Ranger's hint (m5 4.4) ---

// The things in a place that have names a player knows, with where they stand: [{ spot, key, x, z }], the key a
// string (a building's label, a Puttington attraction's "townSpot<id>", a province's landmark).
function namedIn(place) {
  if (place === PUTTINGTON) {
    return PUTTINGTON_SPOTS.filter((s) => s.building || s.attraction)
      .map((s) => {
        const at = townSpotSubject(s.id);
        const key = s.building ? TOWN.buildings.find((b) => b.id === s.building)?.label : `townSpot${s.attraction}`;
        return key && at ? { spot: s.id, key, x: at.x, z: at.z } : null;
      })
      .filter(Boolean);
  }
  const district = districtFor(place);
  if (!district) return [];
  const spots = spotsFor(district);
  const spotOf = new Map(spots.filter((s) => s.building).map((s) => [s.building, s.id]));
  const named = district.buildings.filter((b) => b.label).map((b) => ({ spot: spotOf.get(b.id) || `building:${b.id}`, key: b.label, x: b.x, z: b.z }));
  // The province's landmark, which every player has seen from the road.
  const landmark = spots.find((s) => s.landmark);
  if (landmark && district.landmark) {
    const at = landmarkGround(district);
    named.push({ spot: landmark.id, key: "gnomeNearLandmark", x: at.x, z: at.z });
  }
  return named;
}

// The named thing nearest a gnome, never its own spot: the string key to say it by, or null.
export function nearOf(place, spot) {
  const at = place === PUTTINGTON ? townPlacedPoint(spot) : districtFor(place) && districtPlacedPoint(districtFor(place), spot);
  if (!at) return null;
  let best = null;
  for (const named of namedIn(place)) {
    if (named.spot === spot) continue;
    const d = Math.hypot(named.x - at.x, named.z - at.z);
    if (!best || d < best.d) best = { key: named.key, d };
  }
  return best?.key || null;
}

export const RANGER = "walker:ranger";

// What the Ranger offers today, once a day: on the census's first day, his line that the gnomes have moved again;
// any other day, a hint about the first gnome not yet counted (its prop, and the named thing nearest it). `said`: the
// offer ids said already today, on this device. Returns { id, to, key, args, gnome? } or null.
export function rangerOffer(state, { today, from, said = [] }) {
  const day = dayOf(state, { today, from });
  if (!day.length) return null;
  if (today === openedOn(state)) {
    const id = `gnome-first:${today}`;
    return said.includes(id) ? null : { id, to: RANGER, key: "gnomeRangerFirst", args: {} };
  }
  const id = `gnome-hint:${today}`;
  if (said.includes(id)) return null;
  for (const g of day) {
    if (g.counted) continue;
    const near = nearOf(g.place, g.spot);
    if (near) return { id, to: RANGER, key: "gnomeRangerHint", args: { prop: `gnomeProp_${g.gnome}`, near }, gnome: g.gnome };
  }
  return null;
}

// --- The slip (m5 4.5) ---

// A returning player's slip line, after two weeks or more away: a registered gnome standing somewhere today (a
// province's first, the town's otherwise). `day`: the day's gnomes (dayOf). Returns { place } or null.
export function slipGnome(state, day, away) {
  if (away < 14 || !day?.length) return null;
  const reg = gnomesOf(state).reg;
  const known = day.filter((g) => reg[g.gnome]);
  const g = known.find((d) => d.place !== PUTTINGTON) || known[0];
  return g ? { place: g.place } : null;
}

// --- The Gazette's line (m5 4.4; gazette.notices, src/lib/gazette-notices.js) ---

// The running mystery, now and then: one day in four, for a player with a gnome in the register, a line dealt from
// the day's seed in its own namespace. Who moves them is never answered. The words are `gnomeGazette<n>`.
export const GAZETTE_LINES = 4;
export function gazetteLine(state, day) {
  if (!censusOpen(state, day) || !Object.keys(gnomesOf(state).reg).length) return null;
  const seed = hashString(`rpg|gazette|gnomes|${day}`);
  if (seed % 4 !== 0) return null;
  return { id: `gnome-mystery:${day}`, key: `gnomeGazette${1 + (Math.floor(seed / 4) % GAZETTE_LINES)}` };
}

