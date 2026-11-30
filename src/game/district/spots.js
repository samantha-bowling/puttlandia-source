// Part of a walkable district's engine (src/game/district.js). Where a district's story places (spotsFor in
// src/lib/story-places.js) are on the ground: where a citizen stands for each, what they look at, and where a
// placed thing goes beside it. PURE: no three.js.
import { spotsFor } from "@/lib/story-places";
import { buildingFootprint, doorPoint, lagoonBank, landmarkGround, resolveDistrictTap } from "../district-layout";
import { nudged } from "../placed-scene";
import { handsPoint } from "../town/spots";

function away(from, to, metres) {
  // `metres` out from `from`, on the side `to` is on (south, the way into the view, when they are the same place).
  let dx = to.x - from.x;
  let dz = to.z - from.z;
  let d = Math.hypot(dx, dz);
  if (d < 0.5) {
    dx = 0;
    dz = 1;
    d = 1;
  }
  return { x: from.x + (dx / d) * metres, z: from.z + (dz / d) * metres };
}

// The thing a spot is about, { x, z, r, water }, or null.
export function districtSpotSubject(district, spotId) {
  const spot = spotsFor(district).find((s) => s.id === spotId);
  if (!spot) return null;
  if (spot.building) {
    const building = district.buildings.find((b) => b.id === spot.building);
    if (!building) return null;
    return { x: building.x, z: building.z, r: buildingFootprint(building)[0].r, water: false, building };
  }
  if (spot.feature) {
    const feature = (district.features || []).find((f) => f.id === spot.feature);
    if (!feature) return null;
    return { x: feature.x, z: feature.z, r: feature.r, water: spot.kind === "water" };
  }
  // A district's lagoon with no feature for it (a province's lake): its bank, worked out (lagoonBank).
  if (spot.lagoon) {
    const bank = lagoonBank(district);
    if (!bank) return null;
    return { x: bank.cast.x, z: bank.cast.z, r: 1.5, water: true, bank };
  }
  if (spot.landmark && district.landmark) {
    const ground = landmarkGround(district);
    return { x: ground.x, z: ground.z, r: ground.r, water: false };
  }
  return null;
}

// Where a citizen stands for a spot, { x, z, face, look }. A building: its door. Water: its edge, on the side
// nearest the middle of the district. A green: its middle. A landmark: in front of it.
export function districtSpotPoint(district, spotId, nudge = 0) {
  const subject = districtSpotSubject(district, spotId);
  if (!subject) return null;
  let stand;
  if (subject.building) stand = doorPoint(district, subject.building);
  else if (subject.bank) stand = subject.bank.stand;
  else if (subject.water) stand = away(subject, { x: 0, z: district.half || 20 }, subject.r + 0.9);
  else if (subject.r > 3) stand = { x: subject.x, z: subject.z };
  else stand = away(subject, { x: subject.x, z: subject.z + 1 }, subject.r + 1.2);
  const at = resolveDistrictTap(district, nudged(stand, nudge, 0.8));
  const look = subject.r > 3 && !subject.water && !subject.building ? { x: at.x, z: at.z - 3 } : { x: subject.x, z: subject.z };
  return { x: at.x, z: at.z, face: Math.atan2(look.x - at.x, look.z - at.z), look };
}

// Where a placed thing stands at a spot: a step beside the citizen's place, nudged round so two things there
// stand apart. On water, at the edge (the float sits on the water just out from it).
export function districtPlacedPoint(district, spotId, nudge = 0, { bank = false, hands = false } = {}) {
  const stand = districtSpotPoint(district, spotId);
  if (!stand) return null;
  if (hands) return handsPoint(stand);
  const subject = districtSpotSubject(district, spotId);
  if (bank) {
    // On the bank: a step to the side of the citizen's place (odd nudges the other side, each pair a step further) and a little back from the edge, facing the water.
    const dx = stand.look.x - stand.x;
    const dz = stand.look.z - stand.z;
    const d = Math.hypot(dx, dz) || 1;
    const side = nudge % 2 ? -1 : 1;
    const out = 1.3 + 0.5 * Math.floor((nudge % 8) / 2);
    const at = resolveDistrictTap(district, { x: stand.x + (-dz / d) * out * side - (dx / d) * 0.4, z: stand.z + (dx / d) * out * side - (dz / d) * 0.4 });
    return { x: at.x, z: at.z, face: Math.atan2(dx, dz) };
  }
  // A lagoon's bank worked out (lagoonBank): the float where the line goes in.
  if (subject.bank) return { x: subject.bank.cast.x, z: subject.bank.cast.z, face: Math.atan2(stand.x - subject.bank.cast.x, stand.z - subject.bank.cast.z) };
  const metres = subject.water ? 1.6 : 1.2;
  const dx = stand.look.x - stand.x;
  const dz = stand.look.z - stand.z;
  const d = Math.hypot(dx, dz) || 1;
  const at = nudged({ x: stand.x + (dx / d) * metres, z: stand.z + (dz / d) * metres }, nudge, 0.75);
  return { x: at.x, z: at.z, face: Math.atan2(stand.x - at.x, stand.z - at.z) };
}
