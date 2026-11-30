// A latecomer's prelude (docs/monthly-provinces.md, third round, 3; docs/design/m7-compendium.md 4.9, B23): once a
// province with a month of its own has arrived (a monthly built-in or an approved terrain, main's `provinceArrival`),
// its delegate at the Legation has a word with anyone with the layer on whose province is not open yet: a few lines
// about home, and one favour in Puttington, done for love (no coins: a paid prelude would reward being late; owner,
// 2026-11-22). The chapter waits until the province is open; the prelude never issues papers. Nothing is stored but
// the favour itself, in the favours record under its ordinary id ("<arrival day>.<delegate>"), so it is worked out
// again from those two alone (`preludeFavourOf`, which src/rpg/pastimes/favours.js asks first). PURE.

import { hashString } from "@/game/rng";
import { PACKS } from "@/lib/chapters/packs";
import { POSTCARDS } from "@/lib/chapters/words";
import { PUTTINGTON } from "@/lib/story-places";
import { provinceArrival } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { townKeepers } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";

// How many wordings each of the prelude's lines has (strings `prl*_<n>`, `favPrelude_<n>`, `favPreludeThanks_<n>`).
export const PRELUDE_WORDINGS = 3;

const seed = (province, what) => hashString(`rpg|prelude|${province}|${what}`);
const wording = (province, what) => seed(province, what) % PRELUDE_WORDINGS;

// A dealt province's pack, as the dealer left it.
const packFor = (province, packs) => packs.find((p) => p.province === province) || null;

// The province's delegate (its greeter: "local:<province>:<greeter>"), or null without a pack.
export function delegateOf(province, { packs = PACKS } = {}) {
  const greeter = packFor(province, packs)?.chapter?.cast?.greeter;
  return typeof greeter === "string" && greeter ? `local:${province}:${greeter}` : null;
}

// The day the province arrived ("YYYY-MM-01"), or null for one that never arrives by the calendar.
export function arrivalDayOf(province, { terrain = EXTRAS } = {}) {
  const month = provinceArrival(province, terrain);
  return month ? `${month}-01` : null;
}

// The Puttington keepers a delegate may send word to. APPEND ONLY and written out (a pinned note is worked out again
// from its day and person, so the friend must never move when the town gains a keeper); one who has left is skipped.
export const PRELUDE_KEEPERS = Object.freeze(["keeper:records", "keeper:proshop", "keeper:post", "keeper:clubhouse", "keeper:workshop", "keeper:gazette", "keeper:garage", "keeper:booth"]);

// The Puttington keeper the delegate sends word to, the same for everyone.
export function preludeFriend(province) {
  const here = new Set(townKeepers().map((k) => k.key));
  const start = seed(province, "friend") % PRELUDE_KEEPERS.length;
  for (let i = 0; i < PRELUDE_KEEPERS.length; i += 1) {
    const key = PRELUDE_KEEPERS[(start + i) % PRELUDE_KEEPERS.length];
    if (here.has(key)) return key;
  }
  return null;
}

// The prelude's favour for a province: a favour as favours.js deals them ({ id, day, person, place, ask, note,
// thanks, written, pay, temperament }) with `love: true` (it pays no coins and takes none of the day's three paid
// slots) and `prelude` (the province). Null when the province has no delegate or no arrival day.
export function preludeFavour(province, opts = {}) {
  const person = delegateOf(province, opts);
  const day = arrivalDayOf(province, opts);
  const friend = preludeFriend(province);
  if (!person || !day || !friend) return null;
  const n = wording(province, "note");
  return {
    id: `${day}.${person}`,
    day,
    person,
    place: PUTTINGTON,
    ask: { ask: "hello", person: friend },
    note: `favPrelude_${n}`,
    thanks: `favPreludeThanks_${n}`,
    written: null,
    pay: 0,
    love: true,
    prelude: province,
    temperament: temperamentOf(person) || "sunny",
  };
}

// The prelude's favour for an id's day and person, or null when they are not a delegate on their province's arrival
// day (favours.js asks this before anything else, so the id always means the prelude).
export function preludeFavourOf(day, person, opts = {}) {
  const local = /^local:([a-z0-9-]+):/.exec(String(person || ""));
  if (!local) return null;
  const favour = preludeFavour(local[1], opts);
  return favour && favour.day === day && favour.person === person ? favour : null;
}

// Whether the delegate offers a prelude on `today`: the province has arrived, it has a delegate, and it is not open
// to this player (`open`, the layer's isProvinceOpen).
export function preludeOn(province, today, { open = false, ...opts } = {}) {
  if (open) return false;
  const day = arrivalDayOf(province, opts);
  return Boolean(day && today >= day && delegateOf(province, opts));
}

// What the delegate says, as string keys: their hello, home (the pack's postcard's own line about home), why the
// player cannot go yet, and the narrator's line.
export function preludeLines(province, { packs = PACKS } = {}) {
  const pack = packFor(province, packs);
  const home = pack ? POSTCARDS[pack.theme]?.[pack.postcard]?.[1] : null;
  return {
    hello: `prlHello_${wording(province, "hello")}`,
    home: home || null,
    far: `prlFar_${wording(province, "far")}`,
    narrator: `prlNarrator_${wording(province, "narrator")}`,
  };
}
