// Deliveries, the first pastime (docs/rpg-design.md 9; milestone 2, step 2.8; the owner's decisions of 2026-11-12).
// PURE: a state (the layer's record, src/rpg/store.js) and a day in, the next state out. The map and the screens are
// src/rpg/ui/Deliveries.jsx; the car is driven by the map's own engine (src/game/overworld.js, `errands`).
//
// - A round is signed for at the Post Office once a day: three parcels and one fragile thing, each to a stop the car
//   can drive to (a hole's stop in a province the player has open, or Puttington), any order.
// - Arriving delivers. The round is judged on two things, never failed: in good time (a target a little under what
//   a gentle "Drive me there" would take, so only driving yourself makes it) and how the fragile thing travelled (the
//   level never leaving the middle). First class both, Second class one, Delivered neither.
// - The day pays its best class once (src/economy/sources.js, DELIVERY_PAY): a later round the same day pays only the
//   difference, as day claims that are each written once (src/lib/save.js, withDayClaim).
// - A round not finished by dawn is settled the next time it is seen: what was delivered is paid, by the parcel.
// - The prologue's first delivery is one parcel to the Welcome Gate (the Border Crossing's yard), and pays nothing of
//   its own: the prologue pays.
import { createSeededRng } from "@/game/rng";
import { DELIVERY_PAY } from "@/economy/sources";
import { tierClaims, tiersFrom } from "@/economy/tiers";
import { isPlaying } from "@/rpg/runtime";
import { QUESTS } from "@/rpg/quests/data";
import { outOf as storyDrive } from "@/rpg/pastimes/story-drives";
import { greenIdOf } from "@/lib/green-ids";

// The parcels in a round (the Boot's first level; more with the Boot, milestone 3), and its one fragile thing.
export const PARCELS = 3;
// A round's stops are numbered "01", "02", ... on the manifest.
export const stopNo = (i) => String(i + 1).padStart(2, "0");

// Who parcels are for (string keys `delivWho_<id>` and `delivWhat_<id>`). APPEND ONLY: an id is kept in a round.
export const RECIPIENTS = Object.freeze([
  "pemberton", "miller", "editor", "beekeeper", "organist", "lockkeeper", "twins", "captain", "botanist", "baker", "cobbler", "librarian",
]);
// Fragile things, each with whoever is waiting for it. APPEND ONLY.
export const FRAGILE = Object.freeze(["zucchini", "cake", "teapot", "shipbottle"]);
// The prologue's parcel: to the Welcome Gate, for whoever is there.
export const PROLOGUE_STOP = Object.freeze({ kind: "yard", id: "border-crossing" });

// The classes, worst to best: what each pays in all, and the day claims a class adds (each written once a day).
export const CLASSES = Object.freeze(["delivered", "second", "first"]);
// Tiered day pay (src/economy/tiers.js): each tier adds what it pays on top of the one below.
export const CLASS_CLAIMS = tiersFrom(["delivery", "delivery_second", "delivery_first"], [DELIVERY_PAY.delivered, DELIVERY_PAY.second, DELIVERY_PAY.first]);
// A round left unfinished at dawn: this much a parcel delivered, never more than a Delivered round.
export const PER_PARCEL = 50;

// The fragile thing's level: 0 level, 1 a little jostled, 2 rattled. Worst-so-far decides how it travelled.
export const LEVELS = Object.freeze(["level", "jostled", "rattled"]);

// The class a round earns: 2 first, 1 second, 0 delivered.
export function classOf({ inTime, care }) {
  return (inTime ? 1 : 0) + (care ? 1 : 0);
}

const emptyDeliveries = () => ({ day: "", n: 0, best: -1, round: null });

export function deliveriesOf(state) {
  return state?.deliveries || emptyDeliveries();
}

// Today's round, if one is out (signed for and not finished), else null.
export function roundOf(state, today) {
  const d = deliveriesOf(state);
  return d.round && d.round.day === today && !d.round.finished ? d.round : null;
}

// What the day has paid so far: -1 nothing, else the best class index paid (0 delivered, 1 second, 2 first).
export function bestToday(state, today) {
  const d = deliveriesOf(state);
  return d.day === today ? d.best : -1;
}

// Whether rounds are open at the Post Office: from the prologue's parcel on (the Courier hands it over first).
const DELIVER_STEP = QUESTS.find((q) => q.id === "prologue")?.steps.findIndex((step) => step.id === "deliver") ?? -1;
export function roundsOpen(state) {
  const prologue = state?.quests?.prologue;
  if (!isPlaying(state) || !prologue) return false;
  return Boolean(prologue.done) || (DELIVER_STEP >= 0 && Number(prologue.s) >= DELIVER_STEP);
}

// Whether the prologue is waiting on its parcel (the Courier has handed it over, scene "parcel" is done).
export function prologueWaits(state) {
  return state?.quests?.prologue?.step === "deliver" && !state.quests.prologue.done;
}

// A target's stable key, for comparing stops ("poi:fondant-hills:1", "town", "yard:border-crossing").
export const keyOf = (target) => (target?.kind === "town" ? "town" : `${target?.kind}:${target?.id}`);

// Deal a round from the places the car can reach (`places`: [{ kind: "poi", id } | { kind: "town" }], those open to
// this player), seeded by the player and the day and how many rounds came before, so it is the same round whichever
// screen asks and different tomorrow. Stops are spread over provinces where there are enough.
// `parcels`: how many the car carries (the Boot, and the kei van's one more; src/rpg/car/stats.js parcelsFor), 3 to 6.
// The round's first stops go to the same places whatever the Boot (a bigger Boot adds places); who each parcel is for,
// and which stop carries the fragile thing (always the last), are dealt after, so they differ with the Boot.
export function dealRound({ seed, day, n, places, parcels = PARCELS }) {
  const rng = createSeededRng(`round|${seed}|${day}|${n}`);
  const pool = [...(places || [])].filter((p) => p && (p.kind === "town" || (p.kind === "poi" && typeof p.id === "string")));
  const wanted = Math.max(PARCELS, Math.min(PARCELS + 3, Math.floor(Number(parcels) || PARCELS))) + 1;
  const picked = [];
  const provinces = new Set();
  // First pass: one stop a province (or town); second pass: anything left.
  for (const pass of [0, 1]) {
    const left = pool.filter((p) => !picked.includes(p));
    while (picked.length < wanted && left.length) {
      const p = left.splice(Math.floor(rng() * left.length) % left.length, 1)[0];
      const province = p.kind === "town" ? "town" : p.id.split(":")[0];
      if (pass === 0 && provinces.has(province)) continue;
      provinces.add(province);
      picked.push(p);
    }
  }
  if (!picked.length) return null;
  const who = [...RECIPIENTS];
  const stops = picked.map((target, i) => ({ n: stopNo(i), target: { ...target }, who: who.splice(Math.floor(rng() * who.length) % who.length, 1)[0], fragile: false }));
  // The fragile thing goes last on the manifest (any order is allowed), when there are at least two stops.
  if (stops.length > 1) {
    const last = stops[stops.length - 1];
    last.fragile = true;
    last.who = FRAGILE[Math.floor(rng() * FRAGILE.length) % FRAGILE.length];
  }
  return { no: n + 1, day, stops };
}

// The prologue's round: one parcel to the Welcome Gate.
export function prologueRound(day) {
  return { no: 1, day, prologue: true, stops: [{ n: "01", target: { ...PROLOGUE_STOP }, who: "whoever", fragile: false }] };
}

// Whether a stop is at a back place (`<province>:3` to `:5`), delivered at the green that holds it (owner, 2026-11-26).
export const atBackPlace = (target) => target?.kind === "poi" && typeof target.id === "string" && greenIdOf(target.id) !== target.id;
// Rounds dealt on or before this day, with a back place on them, had a good-time target worked out without that leg
// (the map could not place back places until the fix of 2026-11-26; the day after is kept for rounds signed for before
// the fix reached the player). FROZEN: a round dealt later was worked out with every leg, and a floor there would make
// reloading the map a way to a longer good time.
export const BACK_LEGS_FIXED = "2026-11-27";
// Whether a round's good time is floored when it finishes (`finish`'s `floor`): signed for on or before
// BACK_LEGS_FIXED, with a back place on it. Nothing is stored: the floor is worked out at the finish, so no join of two
// copies (which keeps the smaller target) can undo it.
export const needsFloor = (round) => Boolean(round && !round.prologue && typeof round.day === "string" && round.day <= BACK_LEGS_FIXED && round.stops?.some((stop) => atBackPlace(stop.target)));

// Whether the car pulled up at a stop, by what the map says it is beside (`near`, as the map reports it: a green by
// its front place's id, `{ kind: "poi", id: "<province>:0" }`). A back place is delivered at the green that holds it.
// The Welcome Gate's yard is by distance, not here (src/rpg/ui/Deliveries.jsx).
export function arrivesAt(near, target) {
  if (!near || !target) return false;
  if (keyOf(near) === keyOf(target)) return true;
  return near.kind === "poi" && target.kind === "poi" && typeof near.id === "string" && typeof target.id === "string" && greenIdOf(near.id) === greenIdOf(target.id);
}

// Sign for a round: today's dealt round (or the prologue's), with its good-time target in seconds of driving (0 until
// the map sets it from where the car is, the first time the round is on the map). Refused
// (null) while one is out, while a chapter's story drive is aboard (one thing in the car at a time,
// src/rpg/pastimes/story-drives.js), or for a player who does not play the layer.
export function signFor(state, { today, round, target }) {
  if (!isPlaying(state) || !round?.stops?.length || roundOf(state, today) || storyDrive(state)) return null;
  const d = deliveriesOf(state);
  const fresh = d.day === today ? d : { ...emptyDeliveries(), day: today };
  const next = {
    ...fresh,
    n: fresh.n + 1,
    round: { ...round, day: today, done: [], secs: 0, target: Math.max(0, Math.round(Number(target) || 0)), worst: 0, finished: false },
  };
  return { ...state, deliveries: next };
}

// A stop delivered: its number, if it is on today's round and not already done.
export function deliver(state, { today, n }) {
  const round = roundOf(state, today);
  if (!round || !round.stops.some((s) => s.n === n) || round.done.includes(n)) return null;
  return { ...state, deliveries: { ...deliveriesOf(state), round: { ...round, done: [...round.done, n] } } };
}

// Time on the road, and the fragile thing's worst level so far (only while it is still aboard).
export function drove(state, { today, secs = 0, level = 0, helped = false }) {
  const round = roundOf(state, today);
  if (!round) return state;
  const fragile = round.stops.find((s) => s.fragile);
  const aboard = fragile && !round.done.includes(fragile.n);
  const worst = aboard ? Math.max(round.worst, Math.min(2, Math.max(0, Math.floor(level)))) : round.worst;
  const add = Math.max(0, Math.min(600, Number(secs) || 0));
  const help = helped === true && !round.helped;
  if (!add && worst === round.worst && !help) return state;
  const next = { ...round, secs: Math.min(1e6, round.secs + add), worst, ...(help || round.helped ? { helped: true } : {}) };
  return { ...state, deliveries: { ...deliveriesOf(state), round: next } };
}

// Finish today's round once every stop is done. Returns { state, cls, pay, claims, fact, judged } or null:
//   cls     the class earned (0 delivered, 1 second, 2 first); null for the prologue's round
//   claims  the day claims to write ([source, coins] for classes better than the day's best so far)
//   fact    pastime.finished, to report: "deliveries" for the day's first round or one that improved its class,
//           "deliveries-again" otherwise (Driving counts only the first; the owner, 2026-11-12)
//   judged  { inTime, care, fragile }: what the slip shows
//   parts   spare parts the round earns (step 3.5): one for the day's first round, one more for the day's first First
//           class; none for the prologue's
//   `floor`: for a round that needsFloor, the good time worked out again from Puttington's gate with every leg
//   (src/rpg/ui/Deliveries.jsx): the round is judged against the longer of it and its own target, never a shorter one.
//   `goodTime` is the good time it was judged against.
export function finish(state, { today, floor = 0 }) {
  const round = roundOf(state, today);
  if (!round || round.done.length < round.stops.length) return null;
  const d = deliveriesOf(state);
  const fragile = round.stops.some((s) => s.fragile);
  const floored = Math.round(Number(floor));
  const target = round.target > 0 && needsFloor(round) && Number.isFinite(floored) ? Math.max(round.target, Math.min(1e6, floored)) : round.target;
  // A round any part of which was driven for the player ("Drive me there") is never in good time, whatever the clock.
  const inTime = !round.helped && target > 0 && round.secs <= target;
  const care = !fragile || round.worst === 0;
  const best = d.day === today ? d.best : -1;
  const cls = round.prologue ? null : classOf({ inTime, care });
  const claims = cls == null ? [] : tierClaims(CLASS_CLAIMS, best, cls);
  const counts = round.prologue || best < 0 || (cls != null && cls > best);
  const next = { ...d, best: cls == null ? best : Math.max(best, cls), round: { ...round, finished: true } };
  // The first First class there ever was: the day the visa page's Post Office stamp is dated (src/rpg/moments.js).
  if (cls === 2 && !d.firstClass) next.firstClass = today;
  return {
    state: { ...state, deliveries: next },
    cls,
    claims,
    pay: claims.reduce((sum, [, coins]) => sum + coins, 0),
    parts: cls == null ? 0 : (best < 0 ? 1 : 0) + (cls === 2 && best < 2 ? 1 : 0),
    // `outcome` "level": a round whose fragile thing arrived level (a favour may ask for it, src/rpg/asks.js).
    fact: { kind: "pastime.finished", data: { pastime: counts ? "deliveries" : "deliveries-again", ...(fragile && round.worst === 0 && !round.prologue ? { outcome: "level" } : {}) } },
    judged: { inTime, care, fragile, worst: round.worst },
    goodTime: target,
  };
}

// A round left out past its day: what it pays now (by the parcel, for its own day) and the record without it.
// Returns { state, day, coins } or null when there is nothing to settle.
export function settleOld(state, today) {
  const d = deliveriesOf(state);
  const round = d.round;
  if (!round || round.finished || round.day >= today) return null;
  const parcels = round.done.length;
  const coins = round.prologue ? 0 : Math.min(DELIVERY_PAY.delivered, parcels * PER_PARCEL);
  return { state: { ...state, deliveries: { ...d, round: null } }, day: round.day, coins, parcels };
}

// The fragile thing's level from the car's motion, eased over time. `jostle` is the running amount (0 is still);
// returns the next amount. A gentle "Drive me there" never jostles; driving yourself does, with hard braking, sharp
// turns at speed and grass.
//   lateral   metres per second squared, sideways (speed times turn rate)
//   braking   metres per second squared, slowing down
export const JOSTLE = Object.freeze({ lateral: 22, braking: 26, grass: 0.9, settle: 0.55, jostled: 1, rattled: 2.4 });
// `grass`: how much grass jostles (the Tyres, src/rpg/car/stats.js grassJostle; JOSTLE.grass at level 1).
// `knack`: the Driving knack's step (0 to 3): each step settles a jostle a quarter faster (m5-pastimes 6.3, for a
// passenger and the fragile parcel alike; owner, 2026-11-20).
export const KNACK_SETTLE = 0.25;
export function jostleNext(jostle, { dt, lateral = 0, braking = 0, offRoad = false, speed = 0, auto = false, grass = JOSTLE.grass, knack = 0 }) {
  const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
  let add = 0;
  if (!auto) {
    add += Math.max(0, Math.abs(lateral) - JOSTLE.lateral) / JOSTLE.lateral;
    add += Math.max(0, braking - JOSTLE.braking) / JOSTLE.braking;
    if (offRoad && speed > 4) add += Math.max(0, Math.min(JOSTLE.grass, Number(grass) || 0)) * Math.min(1, speed / 20);
  }
  const settle = JOSTLE.settle * (1 + KNACK_SETTLE * Math.max(0, Math.min(3, Math.floor(Number(knack) || 0))));
  const next = Math.max(0, (Number(jostle) || 0) + add * step * 3 - settle * step);
  return Math.min(4, next);
}
export function levelOf(jostle) {
  return jostle >= JOSTLE.rattled ? 2 : jostle >= JOSTLE.jostled ? 1 : 0;
}

// The road lengths of a round's legs, in metres, visiting its stops nearest first from `from` (where the car is): the
// good-time target's (`goodTimeFor`). `errands` is the map's (src/routes/world.jsx): `whereIs` and `wayLength`. A back
// place is reached at the green that holds it (the map's `whereIs`), so its leg is the way to that green; a stop the
// map cannot place has an Infinity leg, left out of the target.
export function legsFor(round, errands, from) {
  const left = round.stops.map((s) => s.target);
  const legs = [];
  while (left.length && from) {
    let pick = 0;
    let bestD = Infinity;
    left.forEach((target, i) => {
      const at = errands.whereIs(target);
      const d = at ? Math.hypot(at.x - from.x, at.z - from.z) : Infinity;
      if (d < bestD) (bestD = d), (pick = i);
    });
    const target = left.splice(pick, 1)[0];
    legs.push(errands.wayLength(from, target) ?? bestD * 1.4);
    from = errands.whereIs(target) || from;
  }
  return legs;
}

// The good-time target for a round, in seconds: a little under what a gentle drive along the roads would take,
// visiting the stops nearest-first from where the car is. `legs` are the road lengths in metres, in that order.
export const GOOD_TIME = Object.freeze({ share: 0.85, gentleSpeed: 24, perStop: 4 });
export function goodTimeFor(legs) {
  const metres = (legs || []).reduce((sum, l) => sum + (Number.isFinite(l) ? l : 0), 0);
  return Math.round(GOOD_TIME.share * (metres / GOOD_TIME.gentleSpeed + GOOD_TIME.perStop * (legs || []).length));
}
