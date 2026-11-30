// The Puttington Chronicle: who lives in town on any day, what happened to them, and what the Gazette prints
// about it. PURE: no three.js, no React, no network, no storage. Read docs/npc-engine.md first.
//
// The town is a seed, like the holes. There is no server and no database on the Free plan, so the town is
// worked out from the date alone: every player gets the same Puttington, and the same Gazette, on the same
// (UTC) day, offline. Any past day can be worked out again, so back issues cost nothing.
//
// SLOT TIMELINES. Each slot (a room, a flat, a cottage: content.js SLOTS) has its own timeline of tenants,
// drawn from `hash(slot, n)`: tenant n arrives, stays a seeded while, leaves (moves away, retires or, rarely,
// dies), and after a seeded vacancy tenant n+1 arrives. Slots never affect each other, so a day is found by
// walking each slot's timeline to it, and nothing that happens later can change anything earlier.
//
// Everything is chosen from content as it stood on the day the choice was made (content.js, eras), so new
// names, hobbies or lines never change a resident who already arrived or a Gazette already printed.
import { createSeededRng, hashString } from "@/game/rng";
import * as CONTENT from "@/chronicle/content";
import * as WORDS from "@/chronicle/words";
import { dayIndex, dayKeyOf } from "@/lib/clock";


// "YYYY-MM-DD" to a whole day number, and back.
// The key a resident goes by everywhere outside the Chronicle (the dialogue engine, the Ledger, a lens):
// "resident:<id>" with the slot's "#" made safe for storage keys.
export function residentKey(id) {
  return `resident:${String(id).replace("#", "-")}`;
}

export { dayIndex, dayKeyOf };

function between(rng, [lo, hi]) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
function pick(rng, list) {
  return list.length ? list[Math.floor(rng() * list.length)] : undefined;
}

// A resident, made once, from their slot, their number in it and the day they arrive. Every choice uses the
// content that existed on that day (or on the day the slot opened, for the town's first tenants).
export function makeResident(slot, n, arrived, content = CONTENT) {
  const asOf = dayKeyOf(Math.max(arrived, dayIndex(slot.since)));
  const rng = createSeededRng(`chronicle|${slot.id}|${n}|who`);
  const kind = content.SLOT_KINDS[slot.kind];
  const reserved = new Set(content.RESERVED_FIRST_NAMES);
  const firsts = content.itemsOn(content.FIRST_NAMES, asOf).filter(([name]) => !reserved.has(name));
  const [first, tag] = pick(rng, firsts);
  const last = pick(rng, content.itemsOn(content.SURNAMES, asOf));
  const figure = tag === "f" ? "feminine" : tag === "m" ? "masculine" : rng() < 0.5 ? "feminine" : "masculine";
  const tastes = content.itemsOn(content.TASTES, asOf);
  const likeA = pick(rng, tastes);
  const likeB = pick(rng, tastes.filter((t) => t !== likeA));
  const puzzle = pick(rng, tastes.filter((t) => t !== likeA && t !== likeB));
  return {
    id: `${slot.id}#${n}`,
    slot: slot.id,
    kind: slot.kind,
    place: slot.place,
    first,
    last,
    name: `${first} ${last}`,
    figure,
    body: pick(rng, content.itemsOn(content.BODIES, asOf)),
    build: Math.round((0.86 + rng() * 0.32) * 100) / 100,
    expression: pick(rng, content.EXPRESSIONS),
    origin: pick(rng, content.itemsOn(content.ORIGINS, asOf)),
    hobby: pick(rng, content.itemsOn(content.HOBBIES, asOf)),
    likes: [likeA, likeB],
    puzzle,
    voice: pick(rng, content.itemsOn(content.VOICES, asOf)),
    arriveAge: between(rng, kind.arriveAge),
    // Which day of their town year their birthday falls on, so the whole town does not age at once.
    birthday: Math.floor(rng() * content.TOWN_YEAR_DAYS),
    arrived,
  };
}

// A resident's age in town years on day number `day`.
export function ageOn(resident, day, content = CONTENT) {
  return resident.arriveAge + Math.floor((day - resident.arrived + resident.birthday) / content.TOWN_YEAR_DAYS);
}

// Whether a resident's body is built old (Polyfork's age knob) on a day.
export function isOld(resident, day, content = CONTENT) {
  return ageOn(resident, day, content) >= content.OLD_AGE;
}

// Every slot that exists, with the day it opened.
function slotsOf(content) {
  return content.SLOTS.flatMap((entry) => entry.items.map((slot) => ({ ...slot, since: entry.since })));
}

// The timeline of one slot, as far as day number `until`: [{ resident, arrived, left, leaving }], `left` being
// the day they are gone (the departure is printed that day) and `leaving` one of "move", "retire", "obituary".
const timelines = new WeakMap();
function timelineOf(slot, until, content) {
  let bySlot = timelines.get(content);
  if (!bySlot) timelines.set(content, (bySlot = new Map()));
  let line = bySlot.get(slot.id);
  if (!line) {
    const kind = content.SLOT_KINDS[slot.kind];
    const opened = dayIndex(slot.since);
    // The first tenant moved in some while before the slot's day, so the town starts lived in.
    const first = createSeededRng(`chronicle|${slot.id}|start`);
    line = { slot, kind, tenancies: [], next: opened - Math.floor(first() * kind.stay[1]) };
    bySlot.set(slot.id, line);
  }
  while (line.next <= until) {
    const n = line.tenancies.length;
    const arrived = line.next;
    const resident = makeResident(slot, n, arrived, content);
    const rng = createSeededRng(`chronicle|${slot.id}|${n}|stay`);
    const stay = between(rng, line.kind.stay);
    const left = arrived + stay;
    const age = ageOn(resident, left, content);
    let leaving = "move";
    if (age >= content.OBITUARY_AGE && stay >= content.OBITUARY_MIN_DAYS && rng() < content.OBITUARY_CHANCE) leaving = "obituary";
    else if (age >= 70) leaving = "retire";
    line.tenancies.push({ resident, arrived, left, leaving });
    line.next = left + between(rng, line.kind.vacant);
  }
  return line.tenancies;
}

// Who lives in town on a day ("YYYY-MM-DD"): [{ ...resident, age, old, newcomer }], in slot order.
// `newcomer` is true for their first week, the week they walk the Big Loop.
export function residentsOn(key, content = CONTENT) {
  const day = dayIndex(key);
  const out = [];
  for (const slot of slotsOf(content)) {
    if (slot.since > key) continue;
    for (const tenancy of timelineOf(slot, day, content)) {
      if (tenancy.arrived <= day && day < tenancy.left) {
        const age = ageOn(tenancy.resident, day, content);
        out.push({ ...tenancy.resident, age, old: age >= content.OLD_AGE, newcomer: day - tenancy.arrived < 7, leaves: tenancy.left });
      }
    }
  }
  return out;
}

// Everyone whose obituary was printed in the REMEMBER_DAYS before a day (not counting it): the town still
// speaks of them, and only through "remembering" lines (docs/npc-engine.md, section 5).
export function rememberedOn(key, content = CONTENT) {
  const day = dayIndex(key);
  const out = [];
  for (const slot of slotsOf(content)) {
    if (slot.since > key) continue;
    for (const tenancy of timelineOf(slot, day, content)) {
      if (tenancy.leaving === "obituary" && tenancy.left < day && day - tenancy.left <= content.REMEMBER_DAYS) out.push({ ...tenancy.resident, died: dayKeyOf(tenancy.left) });
    }
  }
  return out;
}

// What happened on a day: [{ kind, resident, ... }], kind one of "arrival", "move", "retire", "obituary",
// "birthday" (every tenth town year) and "life" (with `news`: a hobby and a roll for which of its lines, or a
// general news key).
export function eventsOn(key, content = CONTENT) {
  const day = dayIndex(key);
  const events = [];
  for (const slot of slotsOf(content)) {
    if (slot.since > key) continue;
    for (const tenancy of timelineOf(slot, day, content)) {
      const { resident } = tenancy;
      if (tenancy.arrived === day) events.push({ kind: "arrival", resident, age: ageOn(resident, day, content) });
      if (tenancy.left === day) events.push({ kind: tenancy.leaving, resident, age: ageOn(resident, day, content), years: Math.max(1, Math.floor((day - tenancy.arrived) / content.TOWN_YEAR_DAYS)) });
      if (tenancy.arrived < day && day < tenancy.left) {
        const since = day - tenancy.arrived + resident.birthday;
        const age = ageOn(resident, day, content);
        if (since % content.TOWN_YEAR_DAYS === 0 && age % 10 === 0) events.push({ kind: "birthday", resident, age });
        const rng = createSeededRng(`chronicle|life|${resident.id}|${key}`);
        if (rng() < content.LIFE_CHANCE) {
          const hobby = rng() < 0.5;
          const general = content.itemsOn(content.GENERAL_NEWS, key);
          events.push(hobby ? { kind: "life", resident, age, news: { hobby: resident.hobby, roll: rng() } } : { kind: "life", resident, age, news: { general: pick(rng, general) } });
        }
      }
    }
  }
  return events;
}

function varsFor(event, words) {
  const { resident } = event;
  return {
    name: resident.name,
    first: resident.first,
    age: event.age,
    townYears: event.years === 1 ? "one town year" : `${event.years} town years`,
    place: words.PLACES[resident.place] || resident.place,
    origin: words.ORIGINS[resident.origin] || resident.origin,
  };
}

function choose(list, key, salt, day, words) {
  const lines = words.linesOn(list, day);
  return lines[hashString(`${key}|${salt}`) % lines.length];
}

// The Gazette's Town Pages for a day: { day, comings, around, memoriam }. Each item is { kind, id, name, first, text }
// (memoriam items add `heading`). Comings and goings come first: arrivals, then departures. Around town:
// milestone birthdays, then up to LIFE_PER_PAPER pieces of news, chosen by seed. In memoriam is rare.
//
// A player's own copy (src/chronicle/lens.js) passes its `events`: the same day's, with an event about a
// friend marked `friend` (told with the FRIEND_ lines) and a cared-for resident's last day told as a
// retirement. Without them it is the shared paper, everyone's alike.
export function gazetteOn(key, { content = CONTENT, words = WORDS, events = eventsOn(key, content) } = {}) {
  const item = (event, text) => ({ kind: event.kind, id: event.resident.id, name: event.resident.name, first: event.resident.first, text: words.fill(text, varsFor(event, words)), ...(event.friend ? { friend: true } : {}) });
  // A friend's news is told with the friend's lines (a player's own copy only).
  const told = (event, list, friendList, salt, id = event.resident.id) => choose(event.friend && friendList ? friendList : list, id, salt, key, words);
  const comings = [];
  const around = [];
  const memoriam = [];
  for (const event of events.filter((e) => e.kind === "arrival")) comings.push(item(event, choose(words.ARRIVALS, event.resident.id, "arrive", key, words)));
  for (const event of events.filter((e) => e.kind === "move")) comings.push(item(event, told(event, words.MOVES, words.FRIEND_MOVES, "move")));
  for (const event of events.filter((e) => e.kind === "retire")) comings.push(item(event, told(event, words.RETIREMENTS, words.FRIEND_RETIREMENTS, "retire")));
  for (const event of events.filter((e) => e.kind === "birthday")) around.push(item(event, told(event, words.BIRTHDAYS, words.FRIEND_BIRTHDAYS, "birthday", `${event.resident.id}|${event.age}`)));
  const life = events
    .filter((e) => e.kind === "life")
    .sort((a, b) => hashString(`${key}|${a.resident.id}`) - hashString(`${key}|${b.resident.id}`))
    .slice(0, content.LIFE_PER_PAPER);
  for (const event of life) {
    const { news } = event;
    const lines = news.hobby ? words.linesOn(words.HOBBIES[news.hobby].news, key) : [];
    const template = news.hobby ? lines[Math.floor(news.roll * lines.length)] : words.GENERAL_NEWS[news.general].text;
    around.push(item(event, template));
  }
  for (const event of events.filter((e) => e.kind === "obituary")) {
    const vars = varsFor(event, words);
    const opening = words.fill(choose(words.OBITUARY_OPENINGS, event.resident.id, "open", key, words), vars);
    const closing = words.fill(choose(words.OBITUARY_CLOSINGS, event.resident.id, "close", key, words), vars);
    const habit = words.HOBBIES[event.resident.hobby]?.habit || "";
    memoriam.push({ kind: "obituary", id: event.resident.id, name: event.resident.name, first: event.resident.first, heading: `${event.resident.name}, ${event.age}`, text: [opening, habit, closing].filter(Boolean).join(" ") });
  }
  return { day: key, comings, around, memoriam };
}
