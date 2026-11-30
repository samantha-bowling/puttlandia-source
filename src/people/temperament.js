// Temperament: what sort of person someone is, for life. PURE. Read docs/social-web.md, 3.3 and 3.3a.
//
// Split out of src/people/web.js so the town's web and the world's (src/people/world-web.js) can both read it
// without importing each other; web.js re-exports all of it. Every choice has its own seed (`web|temperament|...`).
import { createSeededRng } from "@/game/rng";
import { districtFor } from "@/game/district-layout";
import { ROLE_TEMPERAMENTS, TEMPERAMENT_WEIGHTS } from "@/lib/story-roles";
import { CAST } from "@/people/cast";

export const TEMPERAMENTS = Object.keys(TEMPERAMENT_WEIGHTS);

function dealFrom(seed, weights) {
  const dice = createSeededRng(seed)() * 100;
  let reach = 0;
  for (const kind of TEMPERAMENTS) {
    reach += weights[kind];
    if (dice < reach) return kind;
  }
  return TEMPERAMENTS[0];
}

// A person's dealt temperament, weighted by their role if they have one; `attempt` is the re-deal.
export function dealTemperament(personKey, role = null, attempt = 0) {
  const seed = `web|temperament|${personKey}${attempt ? `|${attempt}` : ""}`;
  return dealFrom(seed, ROLE_TEMPERAMENTS[role] || TEMPERAMENT_WEIGHTS);
}

// The temperament written by hand for someone in the fixed cast, or undefined.
function written(personKey) {
  const [kind, id, resident] = personKey.split(":");
  if (kind === "keeper") return CAST.keepers[id]?.temperament;
  if (kind === "walker") return CAST.walkers[id]?.temperament;
  if (kind === "home") return CAST.households[id]?.temperament;
  if (kind === "local") return CAST.locals[id]?.[resident]?.temperament || CAST.temperamentOverrides[id]?.[resident];
  if (kind === "champion") return CHAMPION_TEMPERAMENTS[id];
  return undefined;
}

// The founding champions' temperaments (Ministry Permits milestone 7: four people on the layer's side, keyed
// `champion:<province>`, src/rpg/champion-people.js, which a test holds to this table). Data only: nothing here
// imports the layer. APPEND ONLY.
export const CHAMPION_TEMPERAMENTS = Object.freeze({ "pink-beak-atoll": "proper", "fondant-hills": "prickly", "windmill-canton": "sunny", "lunar-dairy": "shy" });

const carries = (t) => t === "prickly" || t === "mischief"; // can carry a dispute
const holds = (t) => t === "shy" || t === "sunny"; // can hold the lost thing, or need help

// A working mix: someone to carry a dispute, and someone to hold the lost thing or need help.
export function hasWorkingMix(temperaments) {
  return temperaments.some(carries) && temperaments.some(holds);
}

// A stand added after a province was cast (`addedOn` on the stand, later than the resident's `castOn`).
export function joinedLater(resident) {
  return Boolean(resident.addedOn && resident.castOn && resident.addedOn > resident.castOn);
}

// Every temperament in a generated district, by resident id (what the owner's desk shows). The Trouble beat casts
// from the locals, so the mix must be among them (owner, 2026-11-08). If the deal misses it, the last local is dealt
// again from the next seed until it holds; if nobody else could supply even one half, the local before them first.
// Only the cast as first released counts, so a stand added later never changes anyone already dealt.
// `overrides` ({ <resident id>: temperament }) is what the desk is about to ask for: the same deal, as if they were
// already in CAST.temperamentOverrides, so the card shows what will ship. Never remembered.
const dealtDistricts = new Map();
export function districtTemperaments(district, overrides = null) {
  if (!overrides && dealtDistricts.has(district.id)) return dealtDistricts.get(district.id);
  const keyOf = (resident) => `local:${district.id}:${resident.id}`;
  const fixed = (resident) => overrides?.[resident.id] || written(keyOf(resident));
  const dealt = {};
  for (const resident of district.residents) dealt[resident.id] = fixed(resident) || dealTemperament(keyOf(resident), resident.role);
  const locals = district.residents.filter((resident) => resident.role === "local" && !joinedLater(resident));
  const [last, prior] = [...locals].reverse().filter((resident) => !fixed(resident));
  const redeal = (resident, done) => {
    for (let attempt = 1; resident && attempt < 500 && !done(); attempt++) dealt[resident.id] = dealTemperament(keyOf(resident), resident.role, attempt);
  };
  const mixed = () => hasWorkingMix(locals.map((resident) => dealt[resident.id]));
  if (!mixed()) {
    const others = () => locals.filter((resident) => resident !== last).map((resident) => dealt[resident.id]);
    redeal(prior, () => others().some(carries) || others().some(holds));
    redeal(last, mixed);
  }
  if (!overrides) dealtDistricts.set(district.id, dealt);
  return dealt;
}

// A season's fair leaves the world when the season ends and a monthly province joins it on its month, so asking
// for "today's" province would make a person's temperament depend on the date. Ask as of a moment they exist.
const FAIR_ID = /^(harvest|frost|blossom|summer)-fair-(\d{4})$/;
const FAIR_MONTHS = { harvest: "10", frost: "12", blossom: "04", summer: "07" };
function districtAtAnyDate(districtId) {
  const fair = FAIR_ID.exec(districtId);
  return districtFor(districtId, { now: new Date(fair ? `${fair[2]}-${FAIR_MONTHS[fair[1]]}-15T12:00:00Z` : "9999-12-31T12:00:00Z") });
}

function localTemperament(personKey, districtId, residentId) {
  const district = districtAtAnyDate(districtId);
  const resident = district?.residents.find((entry) => entry.id === residentId);
  if (!resident) return dealTemperament(personKey);
  return resident.generated ? districtTemperaments(district)[residentId] : dealTemperament(personKey, resident.role);
}

// One person's temperament, for life. Never shown as a label: players learn it from how people talk.
export function temperamentOf(personKey) {
  const [kind, district, resident] = personKey.split(":");
  const hand = written(personKey);
  if (hand) return hand;
  return kind === "local" ? localTemperament(personKey, district, resident) : dealTemperament(personKey);
}

// `clean` people (the fixed cast's flag: anyone who could read as a child) never have a rival or a feud.
export function isClean(personKey) {
  const [kind, id] = personKey.split(":");
  if (kind === "keeper") return Boolean(CAST.keepers[id]?.clean);
  if (kind === "walker") return Boolean(CAST.walkers[id]?.clean);
  if (kind === "home") return Boolean(CAST.households[id]?.clean);
  if (kind === "local") return Boolean(CAST.locals[id]?.[personKey.split(":")[2]]?.clean);
  return false;
}
