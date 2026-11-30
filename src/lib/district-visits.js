// Visiting a walkable district straight from the map (docs/province-continuity.md): by driving up to its miniature
// round the landmark's pond, or by fast travel (docs/fast-travel.md). PURE. Pink-Beak Atoll first; a province joins this list
// once its district has had the Atoll's treatment.
export const VISIT_FROM_MAP = Object.freeze(["pink-beak-atoll"]);

// How close to the pond's kerb, in map metres, counts as pulling up at the miniature.
export const NEAR_MINIATURE = 9;

// Whether a province (an entry of the world's state) can be visited from the map now: on the list, and not
// behind a locked gate.
export function canVisit(province) {
  return Boolean(province && VISIT_FROM_MAP.includes(province.id) && province.state !== "locked");
}

// What the car has pulled up at, if it is a miniature: { kind: "district", id } or null. `landmarks` are the
// map ground's (src/game/overworld-ground.js).
export function nearMiniature(landmarks, at) {
  for (const mark of landmarks || []) {
    if (!VISIT_FROM_MAP.includes(mark.zoneId)) continue;
    if (Math.hypot(mark.x - at.x, mark.z - at.z) < (mark.pond || mark.radius) + NEAR_MINIATURE) return { kind: "district", id: mark.zoneId };
  }
  return null;
}

// The province whose visit prompt the map's card shows: the one the car is at, unless the player said not now
// to it while still there, or its gate is locked.
export function visitPrompt(near, dismissed, provinces) {
  if (near?.kind !== "district" || dismissed === near.id) return null;
  const province = provinces.find((entry) => entry.id === near.id);
  return canVisit(province) ? province : null;
}