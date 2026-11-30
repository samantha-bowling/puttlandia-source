// The heroes of generator version 4 and how they are dealt (owner, 2026-11-22; canvas "Puttlandia v4 Holes").
//
// Every v4 hole is built around one hero: the piece the player will remember. A hero has variants that PLAY
// differently (not just look different), so the hole after next with the same hero is still a new problem.
//
// THE LIST IS DATED AND APPEND ONLY. Each hero and each variant carries `from`, the first day it may be dealt. A hole
// is dealt from the heroes that had arrived by its own date, so adding a hero later (a quarterly update) puts it into
// new provinces, new days and new Encore tiers from that day on, and changes no hole that already exists and no star
// earned on one. Never edit or reorder an entry, and never move a `from` earlier: append, with a `from` in the future.
//
// What decides a hole's date:
//   a day's holes (daily, remix, weekly)   that day
//   a world hole, tiers 1 to 3             its province's arrival (founding and built-in provinces: LAUNCH)
//   an Encore tier n (4 and up)            the province's arrival plus ENCORE_DAYS * (n - 3) days
//
// The rules the deals keep (tests/heroes.test.js):
//   - a province's 18 holes: no hero more than twice, never the same hero at the same place twice, never the same
//     hero at neighbouring places in a tier;
//   - the days: every hero in the pool once before any repeats (a shuffled rota), never the same hero two days running;
//   - the same hero is never dealt the same variant twice running in a province.
//
// Only + - * / and Math.floor here, as everywhere a hole is decided.
import { createSeededRng } from "@/game/rng";

// The day version 4's first heroes arrive: before every hole version 4 makes.
export const LAUNCH = "2026-11-01";
// How far apart an Encore tier's dates are, for choosing its hero.
export const ENCORE_DAYS = 7;

// kind: what the hero is built from. A hazard (src/game/hazards.js), an obstacle the physics already has, or a
// mechanism (src/game/mechanisms.js).
export const HEROES = Object.freeze([
  {
    id: "castle",
    kind: "drawbridge",
    from: LAUNCH,
    variants: [
      { id: "single", from: LAUNCH }, // one castle, the dry edge the safe way round
      { id: "twin", from: LAUNCH }, // two castles in a row, their bridges out of step
      { id: "island", from: LAUNCH }, // the castle on an island: the bridge is the only short way
    ],
  },
  {
    id: "frog",
    kind: "frog",
    from: LAUNCH,
    variants: [
      { id: "straight", from: LAUNCH }, // facing the tee, its pipe drops by the cup
      { id: "sideways", from: LAUNCH }, // facing across a dogleg's corner
      { id: "pair", from: LAUNCH }, // two frogs: one pipe to the green, one back down the lane
      { id: "guard", from: LAUNCH }, // sitting on the green; its pipe is the ace line
    ],
  },
  {
    id: "tunnels",
    kind: "tunnels",
    from: LAUNCH,
    variants: [
      { id: "fair", from: LAUNCH }, // every door goes forward; the middle one furthest
      { id: "trick", from: LAUNCH }, // one door sends you back
      { id: "split", from: LAUNCH }, // the doors open onto different legs of a split fairway
    ],
  },
  {
    id: "pendulum",
    kind: "pendulum",
    from: LAUNCH,
    variants: [
      { id: "single", from: LAUNCH }, // one clock, a side channel the long way round
      { id: "pair", from: LAUNCH }, // two gates in a row, out of step
      { id: "pond", from: LAUNCH }, // a pond behind the gate: too firm and you are wet
    ],
  },
  {
    id: "loop",
    kind: "loop",
    from: LAUNCH,
    variants: [
      { id: "terrace", from: LAUNCH }, // up onto a raised green
      { id: "pipe", from: LAUNCH }, // out into a pipe that carries on
      { id: "ramp", from: LAUNCH }, // a gentle ramp beside it, the long way round
    ],
  },
  {
    id: "turntable",
    kind: "turntable",
    from: LAUNCH,
    variants: [
      { id: "lane", from: LAUNCH }, // across the lane: read the curl
      { id: "green", from: LAUNCH }, // the green itself, cup at the hub
      { id: "twin", from: LAUNCH }, // two turning opposite ways
    ],
  },
  {
    id: "windmill",
    kind: "windmill",
    from: LAUNCH,
    variants: [
      { id: "classic", from: LAUNCH }, // across the lane, its tunnel the short way
      { id: "twin", from: LAUNCH }, // two mills in a row
      { id: "corner", from: LAUNCH }, // at a dogleg's corner
    ],
  },
  {
    id: "turnstile",
    kind: "spinner",
    from: LAUNCH,
    variants: [
      { id: "single", from: LAUNCH },
      { id: "twin", from: LAUNCH }, // two, turning opposite ways
    ],
  },
  {
    id: "popup",
    kind: "timed-walls",
    from: LAUNCH,
    variants: [
      { id: "row", from: LAUNCH }, // boards rising and falling in a row across the lane
      { id: "wave", from: LAUNCH }, // a Mexican wave along it
    ],
  },
  {
    id: "magnet",
    kind: "attractor",
    from: LAUNCH,
    variants: [
      { id: "thief", from: LAUNCH }, // beside the cup, pulling putts off line
      { id: "helper", from: LAUNCH }, // round a corner, bending a bold putt home
    ],
  },
  {
    id: "flume",
    kind: "conveyor",
    from: LAUNCH,
    variants: [
      { id: "downstream", from: LAUNCH }, // carries the ball toward the cup
      { id: "upstream", from: LAUNCH }, // runs against play: cross it, do not ride it
    ],
  },
]);

const valid = (date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date || ""));

// The heroes that had arrived by `date` ("YYYY-MM-DD"), each with only its variants that had arrived, in list order.
// `list` is for tests only: the game always deals from HEROES.
export function heroesOn(date, list = HEROES) {
  const day = valid(date) ? date : LAUNCH;
  return list.filter((hero) => hero.from <= day).map((hero) => ({ ...hero, variants: hero.variants.filter((v) => v.from <= day) }));
}

function shuffled(list, seed) {
  const rng = createSeededRng(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A run of hero ids, `count` long, dealt in shuffled bags of the pool: every hero once before any repeats, and never
// the same hero twice running (where one bag ends and the next begins, the next bag's first is swapped away).
function bagRun(ids, count, seed) {
  const out = [];
  for (let bag = 0; out.length < count; bag++) {
    const next = shuffled(ids, `${seed}|bag${bag}`);
    if (out.length && next.length > 1 && next[0] === out[out.length - 1]) [next[0], next[1]] = [next[1], next[0]];
    out.push(...next);
  }
  return out.slice(0, count);
}

// The variant for a hero's k-th appearance in a run: shuffled per hero, so it never repeats until all have been used.
function variantFor(hero, k, seed) {
  const ids = hero.variants.map((v) => v.id);
  if (!ids.length) return null;
  const round = Math.floor(k / ids.length);
  return shuffled(ids, `${seed}|${hero.id}|v${round}`)[k % ids.length];
}

// A province's holes: places 0..places-1, tiers 1..3, as { "<place>:<tier>": { hero, variant } }. `arrival` is the
// province's date ("YYYY-MM-DD"; LAUNCH for the founding and built-in provinces).
export function dealProvince(provinceId, arrival = LAUNCH, places = 6, list = HEROES) {
  const pool = heroesOn(arrival, list);
  const byId = new Map(pool.map((hero) => [hero.id, hero]));
  const ids = pool.map((hero) => hero.id);
  const seed = `HEROES|${provinceId}`;
  // Tier by tier: each tier's row of places is dealt from the bags, so a row never repeats a hero while the pool is
  // at least as big as the row; then each place is checked against its own earlier tiers.
  const run = bagRun(ids, places * 3, seed);
  const rows = [run.slice(0, places), run.slice(places, places * 2), run.slice(places * 2, places * 3)];
  for (let tier = 1; tier < 3; tier++) {
    const row = rows[tier];
    for (let place = 0; place < places; place++) {
      const before = rows.slice(0, tier).map((r) => r[place]);
      if (!before.includes(row[place])) continue;
      // Swap with another place in this row whose hero is new to both places, keeping neighbours apart.
      for (let other = 0; other < places; other++) {
        if (other === place) continue;
        const otherBefore = rows.slice(0, tier).map((r) => r[other]);
        if (before.includes(row[other]) || otherBefore.includes(row[place])) continue;
        [row[place], row[other]] = [row[other], row[place]];
        break;
      }
    }
  }
  const seen = new Map();
  const out = {};
  for (let tier = 1; tier <= 3; tier++) {
    for (let place = 0; place < places; place++) {
      const id = rows[tier - 1][place];
      const k = seen.get(id) || 0;
      seen.set(id, k + 1);
      out[`${place}:${tier}`] = { hero: id, variant: variantFor(byId.get(id), k, seed) };
    }
  }
  return out;
}

const DAY_MS = 86400000;
const dayNumber = (date) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
const dateOf = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);

// A rota: position i falls on day `first + i * step`. It is dealt in shuffled bags of the pool as it stood on each
// bag's first day, so a hero added later joins at the next bag after its `from`, never before. Every hero once per bag,
// and never the same hero twice running.
function rotaDeal(index, first, step, stream, list) {
  let at = 0;
  let bag = 0;
  let last = null;
  const counts = new Map();
  for (;;) {
    const pool = heroesOn(dateOf(first + at * step), list);
    const ids = shuffled(
      pool.map((hero) => hero.id),
      `${stream}|bag${bag}`,
    );
    if (last && ids.length > 1 && ids[0] === last) [ids[0], ids[1]] = [ids[1], ids[0]];
    if (index < at + ids.length) {
      for (let i = 0; i < index - at; i++) counts.set(ids[i], (counts.get(ids[i]) || 0) + 1);
      const id = ids[index - at];
      const hero = pool.find((h) => h.id === id);
      return { hero: id, variant: variantFor(hero, counts.get(id) || 0, `${stream}|${id}`) };
    }
    for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
    last = ids[ids.length - 1];
    at += ids.length;
    bag += 1;
  }
}

// A day's hero, from the rota that starts at `origin` (days before it take the origin's). `stream` keeps the
// daily, the remix and the weekly holes on rotas of their own.
export function dealDay(date, origin = LAUNCH, stream = "DAILY", list = HEROES) {
  const first = dayNumber(origin);
  const target = valid(date) ? dayNumber(date) : first;
  return rotaDeal(Math.max(0, target - first), first, 1, stream, list);
}

// An Encore tier's hero (tier 4 and up) at a place: a rota of the place's own, tier n falling on the province's
// arrival plus ENCORE_DAYS * (n - 3) days.
export function dealEncore(poiId, arrival = LAUNCH, tier = 4, list = HEROES) {
  const n = Math.max(4, Math.floor(Number(tier)) || 4);
  const first = dayNumber(valid(arrival) ? arrival : LAUNCH) + ENCORE_DAYS;
  return { ...rotaDeal(n - 4, first, ENCORE_DAYS, `ENCORE|${poiId}`, list), date: dateOf(first + ENCORE_DAYS * (n - 4)) };
}

// The week's three holes (the weekly tour, seeds "WEEKLY-YYYY-Www-TOUR-A/B/C"): one rota, three places a week, so the
// three are three different heroes (they are consecutive in a bag; where a bag ends mid-week the rota already keeps
// the same hero from coming twice running). `monday` is the week's Monday ("YYYY-MM-DD"); a place in the rota is dated
// no later than its week, so a hero never arrives early.
export function dealWeek(monday, slot, list = HEROES) {
  const first = dayNumber(LAUNCH);
  const week = valid(monday) ? Math.max(0, Math.floor((dayNumber(monday) - first) / 7)) : 0;
  const want = Math.max(0, Math.min(2, Math.floor(Number(slot)) || 0));
  // The week's three are its three places in the rota; where a bag ends inside a week and a hero would come twice,
  // the next place along stands in, so the three are always three different heroes.
  const picks = [];
  for (let index = week * 3; picks.length <= want && index < week * 3 + 12; index++) {
    const deal = rotaDeal(index, first, 1, "WEEKLY", list);
    if (!picks.some((p) => p.hero === deal.hero)) picks.push(deal);
  }
  return picks[Math.min(want, picks.length - 1)];
}
