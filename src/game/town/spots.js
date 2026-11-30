// Part of Puttington's engine (src/game/town.js). Where Puttington's story places (PUTTINGTON_SPOTS in
// src/lib/story-places.js) are on the ground: where a citizen stands for each, what they look at, and where a
// placed thing goes beside it. PURE: no three.js.
import { PUTTINGTON_SPOTS } from "@/lib/story-places";
import { TOWN, bearingPoint, buildingById, doorPoint, landmarkPosition, landmarkReach } from "../town-layout";
import { resolveTap } from "../town-nav";
import { nudged } from "../placed-scene";

const byId = new Map(PUTTINGTON_SPOTS.map((spot) => [spot.id, spot]));

// On the bank: a step to the side of the citizen's place (odd nudges the other side, each pair a step further) and a little back from the edge, facing them.
function bankPoint(stand, subject, nudge) {
  const dx = subject.x - stand.x;
  const dz = subject.z - stand.z;
  const d = Math.hypot(dx, dz) || 1;
  const side = nudge % 2 ? -1 : 1;
  const out = 1.3 + 0.5 * Math.floor((nudge % 8) / 2);
  const x = stand.x + (-dz / d) * out * side - (dx / d) * 0.4;
  const z = stand.z + (dx / d) * out * side - (dz / d) * 0.4;
  return { x, z, face: Math.atan2(dx, dz) };
}

function toward(from, to, metres) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: from.x + (dx / d) * metres, z: from.z + (dz / d) * metres };
}

// The thing a spot is about, { x, z, r } (r: how far round it the ground is taken), or null for an unknown spot.
export function townSpotSubject(spotId) {
  const spot = byId.get(spotId);
  if (!spot) return null;
  if (spot.building) {
    const building = buildingById(spot.building);
    const at = bearingPoint(building.bearing, TOWN.plazaRadius + TOWN.setback + building.standIn.d / 2);
    return { x: at.x, z: at.z, r: building.standIn.d / 2 };
  }
  if (spot.attraction) {
    const landmark = TOWN.landmarks.find((l) => l.id === spot.attraction);
    const at = landmarkPosition(landmark);
    return { x: at.x, z: at.z, r: landmarkReach(landmark) };
  }
  if (spot.village) {
    const piece = TOWN.village.find((v) => v.id === spot.village);
    const at = bearingPoint(piece.bearing, piece.radius);
    return { x: at.x, z: at.z, r: (piece.depth || 6) / 2 };
  }
  if (spot.fountain) return { x: 0, z: 0, r: TOWN.fountain.radius };
  if (spot.arch) return { x: 0, z: TOWN.arch.z, r: 0.5 };
  return null;
}

// Where a citizen stands for a spot, { x, z, face, look }: on ground they can walk to, facing the spot's subject
// (`look`). `nudge` 1 to 7 steps a little round it, so two errands at one spot are not in each other's way.
export function townSpotPoint(spotId, nudge = 0) {
  const spot = byId.get(spotId);
  const subject = townSpotSubject(spotId);
  if (!spot || !subject) return null;
  let stand;
  if (spot.building) stand = doorPoint(buildingById(spot.building));
  else if (spot.attraction || spot.village) {
    // On the Big Loop, at the subject's bearing: the loop is the street every attraction and home faces.
    const bearing = (Math.atan2(subject.x, -subject.z) * 180) / Math.PI;
    stand = bearingPoint(bearing, TOWN.loop.radius);
  } else if (spot.fountain) stand = { x: 0, z: TOWN.fountain.radius + 1.3 };
  else stand = { x: 0, z: TOWN.arch.z + 1.4 };
  const at = resolveTap(nudged(stand, nudge, 0.8));
  return { x: at.x, z: at.z, face: Math.atan2(subject.x - at.x, subject.z - at.z), look: { x: subject.x, z: subject.z } };
}

// Where a placed thing stands at a spot: between the citizen's place and the subject, just off the path, and
// nudged round so two things there stand apart. Not necessarily walkable (a gnome sits in the verge; a float on
// a pond is out on the water).
//
// `xz` ([x, z], metres from the fountain): stood exactly there instead, facing north (its own `turn` turns it), for a
// layer's things laid out along the Big Loop by its own arithmetic (race day's lamp posts and bunting, milestone 8);
// the spot must still be one Puttington knows, so a thing meant for elsewhere is never stood here.
export function townPlacedPoint(spotId, nudge = 0, { bank = false, hands = false, xz = null } = {}) {
  if (Array.isArray(xz) && xz.length === 2 && xz.every(Number.isFinite)) return byId.has(spotId) ? { x: xz[0], z: xz[1], face: 0 } : null;
  const stand = townSpotPoint(spotId);
  const subject = townSpotSubject(spotId);
  if (!stand || !subject) return null;
  if (hands) return handsPoint(stand);
  if (bank) return bankPoint(stand, subject, nudge);
  const gap = Math.hypot(subject.x - stand.x, subject.z - stand.z);
  // On water (a float), a metre out from the edge; anywhere else, on the ground short of the subject.
  const water = byId.get(spotId).kind === "water";
  const along = water ? Math.max(0.9, gap - subject.r + 1) : Math.max(0.9, Math.min(gap - subject.r - 0.4, 2.2));
  const at = nudged(toward(stand, subject, along), nudge, 0.75);
  return { x: at.x, z: at.z, face: Math.atan2(stand.x - at.x, stand.z - at.z) };
}

// In the citizen's hands as they stand at a spot (a fish held up for its photograph): held in front of them at chest
// height, side on across them, a step out so it clears their front (the owner, 2026-11-30: seen from the catch camera,
// which faces the citizen, a fish held out to the side read as off beside them). `reach` is to their right, `forward`
// out in front, `height` where the fish's underside is. Shared with the districts (src/game/district/spots.js) and
// the map's waters.
export function handsPoint(stand, { reach = 0, forward = 0.45, height = 0.95 } = {}) {
  const fx = Math.sin(stand.face);
  const fz = Math.cos(stand.face);
  return { x: stand.x + fz * reach + fx * forward, z: stand.z - fx * reach + fz * forward, y: height, face: stand.face + Math.PI / 2 };
}
