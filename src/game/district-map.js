// How much of its province's block a district takes on the world map: the room kept clear for it, out to
// where the ring road and the greens go. PURE. Each province's own (owner, 2026-11-10: the space round the
// district and on the map is unique to each province): a district that says `map: { reach }` keeps that
// many of its own metres; otherwise its coast's furthest point and MAP_MARGIN of sand past it, so the road
// comes round just outside the village rather than at the distance the Polyfork kit it replaced needed.
// The province list (src/lib/world.js, FOUNDING `mapReach`) writes the number down, so the world does not load
// every district's data; tests/district-map.test.js holds the two together.
import { coastRange } from "@/game/coast";

export const MAP_MARGIN = 2;

export function districtMapReach(district) {
  if (Number.isFinite(district?.map?.reach)) return district.map.reach;
  const edge = district.coast ? coastRange(district.coast).max : district.half;
  return Math.ceil(edge + MAP_MARGIN);
}
