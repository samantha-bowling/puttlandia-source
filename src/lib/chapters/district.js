// What the dealer needs of a province's district, read from the province system (main's side): its places by kind,
// its people by role, and each person's dealt temperament. The dealer itself (deal.js) is pure and takes these as
// inputs; this file is the one place that reads the districts for it (the desk and the build's packs both use it).

import { districtFor } from "@/game/district-layout";
import { temperamentOf } from "@/people/temperament";
import { GENERATED_SPOTS, spotsFor } from "@/lib/story-places";
import { rolesFor } from "@/lib/story-roles";

// { spots: [{ id, kind }], residents: [{ id, role }] } and { temperaments: { id: temperament } } for a district.
export function dealInputs(district) {
  if (!district) return { district: { spots: [], residents: [] }, temperaments: {} };
  const own = spotsFor(district);
  const spots = (own.length ? own : GENERATED_SPOTS).map((s) => ({ id: s.id, kind: s.kind }));
  const residents = rolesFor(district).map((r) => ({ id: r.id, role: r.role }));
  const temperaments = Object.fromEntries(residents.map((r) => [r.id, temperamentOf(`local:${district.id}:${r.id}`)]));
  // `generated`: a district from the frozen plan, whose water (if any) has no fish written down (deal.js dealFish).
  return { district: { spots, residents, ...(district.generated ? { generated: true } : {}) }, temperaments };
}

// The same, for a province by its id.
export function dealInputsFor(provinceId) {
  return dealInputs(districtFor(provinceId));
}
