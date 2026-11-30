// The people of a generated district: who lives there, where each stands and what they wear
// (docs/province-residents.md). PURE: no three.js, no storage.
//
// A generated district (src/game/district-generate.js) is one frozen plan; its cast is joined to it by
// districtFor (src/game/district-layout.js), so the plan itself never moves. The cast fills the plan's STANDS,
// one person per stand, in this order, and each stand's role is the story-roles contract's (src/lib/story-roles.js):
// the kiosk's keeper, a greeter on the green, a custodian by the landmark, then the locals. Required stands
// always exist; a stand marked `extra` is dropped if it cannot be stood on, always the same ones for the same plan.
//
// Each person is dealt from seeded picks over the Chronicle's DATED, APPEND-ONLY lists (src/chronicle/content.js)
// as of the province's cast date, so content added later never changes anyone already dealt. Seeds are the
// locals' own (`locals|<province>|<stand>`), never the Chronicle's. Bodies come from the Chronicle's everyday,
// adult-capable pool bodies; every resident is built through residentParams, so the pool's params always win.
//
// FROZEN. A released cast never changes: add a stand only at the end of STANDS, as an extra with `addedOn:
// "YYYY-MM-DD"`, and never rename, move or reorder one (tests/district-cast.test.js pins every generated cast
// against a fixture). `addedOn` is what keeps a later arrival out of a released district's temperament mix.
import { BODIES, FIRST_NAMES, RESERVED_FIRST_NAMES, SURNAMES, VOICES, itemsOn } from "@/chronicle/content";
import { paramsFor } from "@/chronicle/looks";
import { citizenParams } from "@/game/citizens";
import { createSeededRng } from "@/game/rng";
import { bearingPoint } from "@/game/town-layout";
import { EXTRAS } from "@/lib/world-register";

// The cast date of every province that is in the code rather than released monthly: the Chronicle's epoch.
export const CAST_EPOCH = "2026-11-01";

// The lists a cast is dealt from. A test passes its own, grown, to check that growth changes nobody.
export const CAST_CONTENT = { BODIES, FIRST_NAMES, RESERVED_FIRST_NAMES, SURNAMES, VOICES };

// Faces, frozen here as the bodies' expression knob had them when casting began (a longer list would shift picks).
const EXPRESSIONS = ["neutral", "warm", "stern", "weary", "alert", "squint"];

// The frozen plan's stands, by id. `x`, `z` metres from the middle; `ry` the way they face, degrees from north.
// The custodian stands by the landmark, just off its ground, whatever its size (`landmark`: bearing from it).
export const STANDS = [
  // The keeper stands out front of the kiosk's door, not against its walls, which is the way round it.
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 7.4, z: 0.6, ry: -90 },
  { id: "greeter", role: "greeter", x: 2.2, z: 4.6, ry: 180 },
  { id: "custodian", role: "custodian", landmark: 270, ry: 90 },
  { id: "local-1", role: "local", x: -9.5, z: 3.5, ry: 120 },
  { id: "local-2", role: "local", x: 9, z: 11.5, ry: -120 },
  { id: "local-3", role: "local", x: -11, z: -6, ry: 135, extra: true },
];

// The day a province's cast is dealt as of: a monthly arrival's release month, otherwise CAST_EPOCH.
export function castDate(province) {
  // `province.arrival`: the line the owner's desk is previewing, not in the code yet.
  const arrival = province.arrival || EXTRAS.find((entry) => `x-${entry.assetId}` === province.id);
  return arrival && /^\d{4}-\d{2}$/.test(arrival.releases || "") ? `${arrival.releases}-01` : CAST_EPOCH;
}

// The plan's stands as points: { id, role, building?, x, z, ry, extra? }.
export function castStands(plan) {
  return STANDS.map(({ landmark, ...stand }) => {
    if (landmark === undefined) return { ...stand };
    const ground = Math.max(plan.landmark.reach, plan.landmark.pedestal?.r || 0);
    // Three metres off its ground: clear of the way round it, so a walk past never has to squeeze by them.
    const at = bearingPoint(landmark, ground + 3);
    const round = (n) => Math.round(n * 100) / 100;
    return { ...stand, x: round(plan.landmark.x + at.x), z: round(plan.landmark.z + at.z) };
  });
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// One person for one stand. `taken` is the first names already dealt in this district, so no two share one.
function dealOne(provinceId, stand, asOf, taken, content) {
  const seed = `locals|${provinceId}|${stand.id}`;
  const rng = createSeededRng(seed);
  const reserved = new Set(content.RESERVED_FIRST_NAMES);
  const [first, tag] = pick(rng, itemsOn(content.FIRST_NAMES, asOf).filter(([name]) => !reserved.has(name) && !taken.has(name)));
  const last = pick(rng, itemsOn(content.SURNAMES, asOf));
  const figure = tag === "f" ? "feminine" : tag === "m" ? "masculine" : rng() < 0.5 ? "feminine" : "masculine";
  const body = pick(rng, itemsOn(content.BODIES, asOf));
  const build = Math.round((0.86 + Math.floor(rng() * 13) * 0.02) * 100) / 100;
  const expression = pick(rng, EXPRESSIONS);
  const voice = pick(rng, itemsOn(content.VOICES, asOf));
  // Dressed by the Chronicle's outfit rules, at a working age; the pool's own knobs are left to residentParams.
  const pool = citizenParams(body);
  const look = paramsFor({ id: seed, body, figure, build, expression }, 40);
  const params = Object.fromEntries(Object.entries(look).filter(([knob]) => !(knob in pool)));
  taken.add(first);
  const { extra: _extra, ...where } = stand;
  return { ...where, asset: body, params, first, last, voice, castOn: asOf, generated: true };
}

// The cast for a province on the given stands, in their order.
export function dealCast(province, stands, content = CAST_CONTENT) {
  const asOf = castDate(province);
  const taken = new Set();
  return stands.map((stand) => dealOne(province.id, stand, asOf, taken, content));
}