// The people registry: one list of everyone in Puttington who is not the player. PURE.
//
// Today that is the fixed cast: a keeper at each business, the walkers, and the founding households in the
// homes round the Big Loop. The Chronicle's residents (docs/npc-engine.md) join the same list later, so the
// whole town is held to one set of rules: the approved pool (src/game/citizens.js), the voice
// (src/dialogue/voice.js) and one dialogue engine (src/dialogue/engine.js).
//
// It joins two sources: where people stand and how they walk (src/game/town-layout.js) and what they say
// (src/people/cast.js). Every entry has a stable `key` that the engine, the screen and the device's memory of
// what was said all use:
//   keeper:<building id>   home:<home id>   walker:<who>   resident:<chronicle id>   local:<district id>:<resident id>
// A walker's `who` is the person and never changes; their `id` is the body they wear, which can.
// The locals of a walkable district (src/game/districts/) are held to the same rules and speak through the
// same engine; they are not in `everyone()`, which is Puttington, but `personByKey` finds them.
//
// An entry: { key, kind ("keeper" | "walker" | "household"), id (the Polyfork body, or the home), register,
// clean, quips, topical, cheeky } plus, by kind: `building` (keeper); `order`, `roams`, `speed` (walker, `order`
// being its place in TOWN.walkers, and `who`); `name`, `x`, `z`, `half`, `height` (household).
import { TOWN, homeSpots } from "@/game/town-layout";
import { DISTRICTS, allDistricts, residentParams } from "@/game/district-layout";
import { localWords } from "@/people/local-lines";
import { provinceLinesOn } from "@/people/province-lines";
import { createSeededRng, hashString } from "@/game/rng";
import { rememberedOn, residentKey, residentsOn } from "@/chronicle/chronicle";
import { paramsFor, standInFor } from "@/chronicle/looks";
import { linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { contextOn } from "@/dialogue/context";
import { CAST } from "@/people/cast";
import { feudsOn, webOf } from "@/people/web";
import { localLinesOn } from "@/people/web-lines";

function words(entry) {
  return {
    register: "townsfolk",
    clean: Boolean(entry?.clean),
    quips: entry?.quips || [],
    topical: entry?.topical || [],
    cheeky: entry?.cheeky || null,
    // A rival's or a prickly person's needles (src/dialogue/voice.js): only when written.
    ...(entry?.needles?.length ? { needles: entry.needles } : {}),
    // A hand-written conversation set (milestone 6, step 6.4): only when written.
    ...(entry?.chat ? { chat: entry.chat } : {}),
  };
}

// The keepers, in the order of TOWN.buildings.
export function townKeepers() {
  return TOWN.buildings
    .filter((building) => building.keeper)
    .map((building) => ({ key: `keeper:${building.id}`, kind: "keeper", id: building.keeper.id, building: building.id, ...(CAST.keepers[building.id]?.name ? { name: CAST.keepers[building.id].name } : {}), ...words(CAST.keepers[building.id]) }));
}

// The walkers, in the order of TOWN.walkers.
export function townWalkers() {
  return TOWN.walkers.map((walker, order) => ({ key: `walker:${walker.who}`, kind: "walker", who: walker.who, id: walker.id, order, roams: walker.roams, speed: walker.speed, ...words(CAST.walkers[walker.who]) }));
}

// Everyone in the square who is not the player: keepers, then walkers.
export function townPeople() {
  return [...townKeepers(), ...townWalkers()];
}

// Every home that answers a tap: its geometry from the layout, its household from the cast.
export function townHouseholds() {
  return homeSpots()
    .filter((home) => CAST.households[home.id])
    .map((home) => ({ ...home, key: `home:${home.id}`, kind: "household", name: CAST.households[home.id].name, ...words(CAST.households[home.id]) }));
}

// Every home that answers a tap, as the engine tests a tap against it: the founding households and the
// Chronicle's homes alike ({ key, id, x, z, half, height }). What a Chronicle home says depends on the day
// (src/lib/town-day.js, `voices`).
export function tappableHomes() {
  return homeSpots().map((home) => ({ ...home, key: `home:${home.id}` }));
}

// The whole register: everyone who can be tapped.
export function everyone() {
  return [...townPeople(), ...townHouseholds()];
}

// A district local's key. Stable: the district and resident ids never change, so the device remembers what
// they said across visits.
export function localKey(districtId, residentId) {
  return `local:${districtId}:${residentId}`;
}

// The locals of a walkable district, in its `residents` order: where they stand and what they wear from the
// district, their body built with the pool's params (residentParams), their words from the cast.
// A generated district's locals (src/game/district-cast.js) speak template lines (src/people/local-lines.js);
// everyone else's words are hand-written in the cast. `role` and `building` are the story-roles contract's. Given
// `day`, each also has what the social web gives them to say that day (src/people/web-lines.js), and a generated
// local their own province's lines (src/people/province-lines.js).
export function districtPeople(district, { day = null } = {}) {
  const cast = CAST.locals[district.id] || {};
  const onTheDay = (person, resident) => {
    if (!day) return person;
    const said = localLinesOn(person.key, day);
    // A generated local's own province lines (src/people/province-lines.js), the province's one cheeky line among them.
    const own = resident.generated ? provinceLinesOn(district.id, resident, day) : { quips: [], lines: {}, cheeky: null };
    const cheeky = own.cheeky ? { cheeky: own.cheeky, clean: false } : {};
    return { ...person, ...cheeky, quips: [...person.quips, ...said.quips, ...own.quips], lines: { ...(person.lines || {}), ...said.lines, ...own.lines } };
  };
  return district.residents.map((resident) => onTheDay({
    key: localKey(district.id, resident.id),
    kind: "local",
    district: district.id,
    resident: resident.id,
    role: resident.role || null,
    building: resident.building || null,
    id: resident.asset,
    x: resident.x,
    z: resident.z,
    ry: resident.ry,
    params: residentParams(resident),
    ...(resident.generated ? localWords(district.id, resident, { day }) : words(cast[resident.id])),
    // A founding anchor's title over their bubble (a string key); without one, the body's pool title.
    ...(cast[resident.id]?.name ? { name: cast[resident.id].name } : {}),
  }, resident));
}

// Every district's locals, hand-made and generated, in the world's order. `options` are allDistricts' (`now`).
export function allLocals(options = {}) {
  return [...new Set([...Object.values(DISTRICTS), ...allDistricts(options)])].flatMap(districtPeople);
}

// One entry by key, or null.
export function personByKey(key) {
  return [...everyone(), ...allLocals()].find((person) => person.key === key) || null;
}

// How many Chronicle residents are out walking the town at once: a few, on top of the fixed walkers. The
// engine shows fewer on a phone (RESIDENTS_OUT_PHONE) and a low-end one (RESIDENTS_OUT_LOW).
export const RESIDENTS_OUT = 6;
export const RESIDENTS_OUT_PHONE = 3;
export const RESIDENTS_OUT_LOW = 2;

// A Chronicle resident's key: their chronicle id ("lodging-1#13") without the "#", which the device store
// does not keep.
export { residentKey };

// The Chronicle's residents out in town on a day ("YYYY-MM-DD"), most wanted first: every newcomer (their
// first week, the week they walk the Big Loop), then a seeded few of everyone else. Each is an entry like a
// walker's, plus `params` (the knobs their body is built with), `look` (their understudy), `displayName`
// (shown over their bubble) and `lines` (each line key's words; residents speak English for now).
export function townResidents(day, { max = RESIDENTS_OUT } = {}) {
  const town = residentsOn(day);
  const remembered = rememberedOn(day);
  const { weather } = contextOn(day);
  // A live feud's two are out while it runs, right after the newcomers: the Docket's "A quarrel on the green" walks
  // the player to one of them, and the petitions are read at their bubble (docs/design/m3a-ground.md 5.3).
  const quarrelling = new Set(feudsOn(day).flatMap((feud) => [feud.a, feud.b]));
  const inQuarrel = (resident) => quarrelling.has(residentKey(resident.id));
  const order = [...town].sort(
    (a, b) => Number(b.newcomer) - Number(a.newcomer) || Number(inQuarrel(b)) - Number(inQuarrel(a)) || hashString(`${day}|${a.id}`) - hashString(`${day}|${b.id}`),
  );
  return order.slice(0, max).map((resident) => {
    const rng = createSeededRng(`chronicle|walk|${resident.id}`);
    const { temperament } = contextOn(day, { person: residentKey(resident.id) });
    const said = linesFor(resident, { town, remembered, day, words: WORDS, hash: hashString, weather, web: webOf(resident, day), temperament });
    return {
      key: residentKey(resident.id),
      kind: "resident",
      id: resident.body,
      resident: resident.id,
      displayName: resident.name,
      // Newcomers are out seeing the sights on the Big Loop; old hands keep nearer the square.
      roams: resident.newcomer ? 0.85 : 0.25 + rng() * 0.5,
      speed: resident.old ? 0.85 + rng() * 0.15 : 1.0 + rng() * 0.25,
      params: paramsFor(resident, resident.age),
      look: standInFor(resident, resident.age),
      register: "townsfolk",
      // In a feud today: out whatever the weather (src/game/town.js), so the quarrel can be found.
      quarrel: inQuarrel(resident),
      clean: true,
      cheeky: null,
      quips: said.quips,
      topical: said.topical,
      lines: said.lines,
    };
  });
}