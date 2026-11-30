// The arithmetic that places a walkable district (a province you walk round, docs/province-continuity.md).
// Pure: no three.js. The data is in src/game/districts/<province>.js; Pink-Beak Atoll is the first.
import { citizenParams } from "@/game/citizens";
import { generateDistrict } from "@/game/district-generate";
import { castStands, dealCast } from "@/game/district-cast";
import { coastPoint, coastRuns, insideCoast, pullInside } from "@/game/coast";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import { FONDANT } from "@/game/districts/fondant-hills";
import { CANTON } from "@/game/districts/windmill-canton";
import { DAIRY } from "@/game/districts/lunar-dairy";
import { CINDER } from "@/game/districts/cinder-parish";
import { FAR_SHORE } from "@/game/districts/far-shore";
import { BLOSSOM_PREFECTURE } from "@/game/districts/blossom-prefecture";
import { MARSHMALLOW_LAKES } from "@/game/districts/marshmallow-lakes";
import { SOGGY_BOTTOM } from "@/game/districts/soggy-bottom";
import { TUMBLEWEED_TERRITORY } from "@/game/districts/tumbleweed-territory";
import { MIDNIGHT_SHIRE } from "@/game/districts/midnight-shire";
import { TALL_TIMBERS } from "@/game/districts/tall-timbers";
import { UPPER_AIR } from "@/game/districts/upper-air";
import { GRAND_BLEACHERS } from "@/game/districts/grand-bleachers";
import { CHROME_COMMONS } from "@/game/districts/chrome-commons";
import { GATE_SEVEN } from "@/game/districts/gate-seven";
import { LAST_TUESDAY } from "@/game/districts/last-tuesday";
import { MISTLETOE_FLATS } from "@/game/districts/mistletoe-flats";
import { LOST_PROPERTY } from "@/game/districts/lost-property";
import { SWEATER_WEATHER } from "@/game/districts/sweater-weather";
import { autumnalFestival } from "@/game/districts/autumnal-festival";
import { winterRevels } from "@/game/districts/winter-revels";
import { springFaire } from "@/game/districts/spring-faire";
import { summerFete } from "@/game/districts/summer-fete";
import { bearingPoint } from "@/game/town-layout";
import { routeAround } from "@/game/town-path";
import { gridRoute } from "@/game/district-grid-route";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { monthStart } from "@/lib/clock";
import { withWaters } from "@/game/district-waters";

// The hand-made districts: the founding four, then each frontier province as its own lands (owner, 2026-11-10).
// Every other province's is generated (src/game/district-generate.js).
export const DISTRICTS = { [ATOLL.id]: ATOLL, [FONDANT.id]: FONDANT, [CANTON.id]: CANTON, [DAIRY.id]: DAIRY, [CINDER.id]: CINDER, [FAR_SHORE.id]: FAR_SHORE, [BLOSSOM_PREFECTURE.id]: BLOSSOM_PREFECTURE, [MARSHMALLOW_LAKES.id]: MARSHMALLOW_LAKES, [SOGGY_BOTTOM.id]: SOGGY_BOTTOM, [TUMBLEWEED_TERRITORY.id]: TUMBLEWEED_TERRITORY, [MIDNIGHT_SHIRE.id]: MIDNIGHT_SHIRE, [TALL_TIMBERS.id]: TALL_TIMBERS, [UPPER_AIR.id]: UPPER_AIR, [GRAND_BLEACHERS.id]: GRAND_BLEACHERS, [CHROME_COMMONS.id]: CHROME_COMMONS, [GATE_SEVEN.id]: GATE_SEVEN, [LAST_TUESDAY.id]: LAST_TUESDAY, [MISTLETOE_FLATS.id]: MISTLETOE_FLATS, [LOST_PROPERTY.id]: LOST_PROPERTY, [SWEATER_WEATHER.id]: SWEATER_WEATHER };

const generated = new Map();

// The season's fairs (owner, 2026-11-10): one hand-made field per season, the same every year, with that year's
// people (`<season>-fair-<year>`). A season not listed here still has its fair generated.
export const FAIRS = { harvest: autumnalFestival, frost: winterRevels, blossom: springFaire, summer: summerFete };
const FAIR_ID = /^([a-z]+)-fair-(\d{4})$/;
const fairs = new Map();
function fairFor(provinceId) {
  const match = FAIR_ID.exec(String(provinceId || ""));
  if (!match || !Object.hasOwn(FAIRS, match[1])) return null;
  if (!fairs.has(provinceId)) fairs.set(provinceId, FAIRS[match[1]](provinceId));
  return fairs.get(provinceId);
}

// A province's hand-made district, if it has one: its own, or its season's fair. Null otherwise.
export function ownDistrict(provinceId) {
  if (Object.hasOwn(DISTRICTS, provinceId)) return DISTRICTS[provinceId]; // own keys only: an address can say "constructor"
  return fairFor(provinceId);
}

// Every season's fair for one year, hand-made ones only: for the checks, which must see every season's field.
export const fairDistricts = (year) => Object.keys(FAIRS).map((season) => fairFor(`${season}-fair-${year}`));

// The district for a province: its hand-made one, or one generated from it. Null for no province at all.
export function districtFor(provinceId, options = {}) {
  const own = ownDistrict(provinceId);
  if (own) return own;
  if (generated.has(provinceId)) return generated.get(provinceId);
  const province = allProvinces({ extras: EXTRAS, ...options }).find((p) => p.id === provinceId);
  if (!province) return null;
  const district = joinCast(province, watered(province, generateDistrict(province)));
  generated.set(provinceId, district);
  return district;
}

// The district an approved-terrain line WILL be, before it is in the code: for the owner's desk, so what is reviewed
// is what ships. `entry` is the line ({ assetId, kit, title, name, deal, releases }); `before` the lines queued ahead
// of it. Worked out fresh each time (Deal again changes it) and never remembered, so it cannot leak into the game.
export function previewDistrict(entry, before = []) {
  const extras = [...EXTRAS, ...before, entry].map((line, slotIndex) => ({ ...line, slotIndex }));
  const province = allProvinces({ extras, now: new Date(monthStart(entry.releases)) }).find((p) => p.id === `x-${entry.assetId}`);
  if (!province) return null;
  const arriving = { ...province, arrival: entry };
  return joinCast(arriving, watered(arriving, generateDistrict(arriving)));
}

// A generated province's water, if it has any (src/game/district-waters.js): a step after the frozen plan, before the
// cast is joined, so the cast stands clear of it. Kept off everything solid in the plan and every stand.
// Only the stands the cast had when lakes began (none with `addedOn`): a stand appended later (district-cast.js) must
// never move a released province's lake, which is worked out afresh on every visit (tests/fixtures/waters-golden.json).
function watered(province, plan) {
  return withWaters(province, plan, { obstacles: districtObstacles(plan), stands: castStands(plan).filter((stand) => !stand.addedOn) });
}

// A generated district's people joined to its frozen plan (src/game/district-cast.js): every stand that can be
// stood on, in order (required ones always), each business's keeper linked by id. The plan itself is untouched.
function joinCast(province, plan) {
  const placed = [];
  for (const stand of castStands(plan)) {
    if (!stand.extra || standable({ ...plan, residents: placed }, stand)) placed.push(stand);
  }
  const residents = dealCast(province, placed);
  const keeperOf = (building) => residents.find((r) => r.role === "keeper" && r.building === building.id)?.id;
  const buildings = plan.buildings.map((building) => (keeperOf(building) ? { ...building, keeper: keeperOf(building) } : building));
  return { ...plan, buildings, residents };
}

// Every province's district, in the world's order.
export function allDistricts(options = {}) {
  return allProvinces({ extras: EXTRAS, ...options }).map((province) => districtFor(province.id, options));
}

// The ground a district's landmark stands on and is walked round: its plinth, or its own reach. A landmark
// that floats is in the water, which is walked round already.
export function landmarkGround(district) {
  const { landmark } = district;
  return { x: landmark.x, z: landmark.z, r: Math.max(landmark.reach, landmark.pedestal?.r || 0) };
}

export function propPosition(item) {
  return { x: item.x, z: item.z };
}

export function buildingPosition(district, building) {
  return { x: building.x, z: building.z };
}

// The ground a building takes, as circles a citizen walks round: a wide building is a row of them along its
// front, so its door can be close to it. Each is { x, z, r }.
export function buildingFootprint(building) {
  const { w, d } = building.standIn;
  const count = Math.max(1, Math.ceil(w / d - 1e-6));
  const r = Math.hypot(w / count, d) / 2;
  const side = bearingPoint(building.ry + 90, 1);
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * (w / count);
    return { x: building.x + side.x * along, z: building.z + side.z * along, r };
  });
}

// Where a citizen stops to go in: on the sand in front of the door, just clear of the building's footprint.
export function doorPoint(district, building) {
  const front = bearingPoint(building.ry, 1);
  const out = buildingFootprint(building)[0].r + district.citizenRadius + 0.3;
  return { x: building.x + front.x * out, z: building.z + front.z * out };
}

// A point on a side of the square, `along` metres from that side's middle and `inset` from the district's.
function onSide(side, along, inset) {
  if (side === "north") return { x: along, z: -inset };
  if (side === "south") return { x: along, z: inset };
  if (side === "east") return { x: inset, z: along };
  return { x: -inset, z: along };
}

// The gate's own spot in the fence, and where a player who came in by it arrives. On a coastline
// (src/game/coast.js) both are on the gate's bearing, in from the water's edge.
export function gatePoint(district, gate) {
  if (district.coast) return coastPoint(district.coast, gate.at, district.coast.fenceInset);
  return onSide(gate.side, gate.offset, district.fence.inset);
}
export function gateSpawn(district, gate) {
  if (district.coast) return coastPoint(district.coast, gate.at, gate.spawnInset ?? district.coast.spawnInset);
  return onSide(gate.side, gate.offset, district.spawnInset);
}

export function gateOn(district, side) {
  return district.gates.find((gate) => gate.side === side) || null;
}

// Which side of a block another block is on: the side its road comes in by.
export function sideToward(from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.abs(dx) >= Math.abs(dz)) return dx > 0 ? "east" : "west";
  return dz > 0 ? "south" : "north";
}

// The gate a player drives in by: the one on the side of the district the car is on, measured from the
// province's middle on the map. A side with no gate (or no car) falls back to the district's first gate.
export function entryGate(district, centre, car) {
  const side = car && centre ? sideToward(centre, car) : null;
  return (side && gateOn(district, side) ? side : district.gates[0].side);
}

// The runs of fence round the edge: { x, z, ry } (radians), leaving the gap at every gate.
export function fencePieces(district) {
  if (district.coast) {
    const { length, gap } = district.fence;
    return coastRuns(district.coast, { inset: district.coast.fenceInset, length, gap, gates: district.gates.map((gate) => gatePoint(district, gate)) });
  }
  const { inset, length, gap } = district.fence;
  const count = Math.floor((inset * 2) / length);
  const pieces = [];
  for (const gate of district.gates) {
    const northSouth = gate.side === "north" || gate.side === "south";
    for (let i = 0; i < count; i++) {
      const c = -inset + length / 2 + i * length;
      if (Math.abs(c - gate.offset) < gap / 2 + length / 2) continue;
      const at = onSide(gate.side, c, inset);
      pieces.push({ x: at.x, z: at.z, ry: northSouth ? 0 : Math.PI / 2 });
    }
  }
  return pieces;
}

// The way in from a gate, as drawn on the ground: from the gate to where a visitor arrives, and on to the nearest
// point of the shore path or a street, so it leads somewhere rather than stopping in the open sand. The last
// stretch is left off if it would be long (over `reach` metres) or run through a building.
export function gatePathPoints(district, gate, reach = 16) {
  const from = gatePoint(district, gate);
  const spawn = gateSpawn(district, gate);
  // A gate whose straight way would cross something big (a landmark, a crater) carries its own bend (`way`).
  if (gate.way) return [from, spawn, ...gate.way.map(([x, z]) => ({ x, z }))];
  const lines = [];
  const ring = shorePath(district);
  if (ring.length) lines.push([...ring, ring[0]]);
  for (const street of district.streets || []) lines.push(street.points.map(([x, z]) => ({ x, z })));
  const near = nearestOnLines(lines, spawn);
  if (!near.length || near[0].d < 0.5) return [from, spawn];
  // The nearest point of a path it can reach without running through anything that stands (paths review,
  // 2026-11-25: through a bench, a parasol or a pine before); nearest first.
  const standing = standingIn(district);
  for (const { at, d } of near) {
    if (d > reach) break;
    if (!standing.some((c) => segmentNear(spawn, at, c) < c.r + 0.6)) return [from, spawn, at];
  }
  return [from, spawn];
}

// The nearest point of each stretch of each line (arrays of { x, z }) to `p`, nearest first: { at, d }.
function nearestOnLines(lines, p) {
  const near = [];
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i];
      const b = line[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const at = { x: a.x + dx * t, z: a.z + dz * t };
      near.push({ at, d: dist(p, at) });
    }
  }
  return near.sort((m, n) => m.d - n.d);
}

// What stands on a district's ground and a drawn path keeps clear of: buildings, solid props and follies, the
// landmark, solid places (`except` one of them). Not the residents or creatures, who move, nor the shore's margin.
export function standingIn(district, except = null) {
  const standing = district.buildings.flatMap((building) => buildingFootprint(building));
  for (const prop of [...district.props, ...(district.follies || [])]) if (prop.solid) standing.push({ ...propPosition(prop), r: prop.solid });
  if (!district.landmark.floats) standing.push(landmarkGround(district));
  for (const feature of district.features) if (feature.solid && feature !== except) standing.push({ x: feature.x, z: feature.z, r: feature.r });
  return standing;
}

// A short footpath out to a green that no path reaches (owner, 2026-11-25): from the nearest point of the shore
// path, a street or a gate's way in, straight to the green's edge (a little onto the lawn, so they meet; a fenced
// green is met at its fence). None when a path already comes within half a metre of the edge, when the walk would
// be long (over `reach` metres), or when it would run through anything that stands (standingIn) or the water.
// Drawn only: nobody is routed by it.
export function greenPathPoints(district, feature, reach = 16) {
  const lines = [];
  const ring = shorePath(district);
  if (ring.length) lines.push([...ring, ring[0]]);
  for (const street of district.streets || []) lines.push(street.points.map(([x, z]) => ({ x, z })));
  for (const gate of district.gates || []) lines.push(gatePathPoints(district, gate));
  const centre = { x: feature.x, z: feature.z };
  const near = nearestOnLines(lines, centre).map(({ at, d }) => ({ at, d: d - feature.r }));
  if (!near.length || near[0].d < 0.5) return null;
  const standing = standingIn(district, feature);
  // A green with a fence round it (Lunar Dairy's pasture) is met at its fence, not walked through it.
  const fenced = district.props.some((prop) => prop.kind === "rail" && Math.abs(dist(propPosition(prop), centre) - feature.r) < 0.8);
  const stop = fenced ? feature.r + 0.5 : feature.r - 0.4;
  for (const { at, d } of near) {
    if (d > reach) return null;
    const toward = dist(centre, at) || 1;
    const edge = { x: feature.x + ((at.x - feature.x) / toward) * stop, z: feature.z + ((at.z - feature.z) / toward) * stop };
    const blocked = standing.some((c) => segmentNear(at, edge, c) < c.r + 0.6);
    const wet = Array.from({ length: 9 }, (_, k) => ({ x: at.x + ((edge.x - at.x) * (k + 1)) / 10, z: at.z + ((edge.z - at.z) * (k + 1)) / 10 })).some((p) => inWater(district, p));
    // Not a stub of a metre or less (a path that already runs up to the fence).
    if (dist(at, edge) < 1.2) return null;
    if (!blocked && !wet) return [at, edge];
  }
  return null;
}

// The short footpaths out to greens no path reaches (greenPathPoints), as ways.
export function greenWays(district) {
  return district.features
    .filter((f) => f.colour && !f.ice)
    .map((f) => ({ id: `green-path-${f.id}`, points: greenPathPoints(district, f), width: 1.6 }))
    .filter((way) => way.points)
    .map((way) => ({ ...way, points: way.points.map((p) => [p.x, p.z]) }));
}

// Every path drawn on a district's ground, on foot and on the map: the shore path round the lagoon (a ring), a way
// in from each gate past where a visitor arrives to the nearest path, the streets, and the short paths out to greens
// (owner, 2026-11-24 and 2026-11-25). Each is { id, points: [[x, z]...], width, loop? }.
export function districtWays(district) {
  const ring = shorePath(district);
  return [
    ...(ring.length ? [{ id: "shore", points: [...ring, ring[0]].map((p) => [p.x, p.z]), width: 1.5, loop: true }] : []),
    ...district.gates.map((gate) => ({ id: `gate-${gate.side}`, points: gatePathPoints(district, gate).map((p) => [p.x, p.z]), width: 2.4 })),
    ...(district.streets || []).map((street) => ({ id: street.id, points: street.points, width: street.width })),
    ...greenWays(district),
  ].filter((way) => way.points.length > 1);
}

// The lagoon's wet edge: each pool of water, widened by the shore margin.
export function shoreCircles(district) {
  return district.lagoon.lobes.map((lobe) => ({ x: lobe.x, z: lobe.z, r: lobe.r + district.shoreMargin }));
}

export function inWater(district, point) {
  return district.lagoon.lobes.some((lobe) => Math.hypot(point.x - lobe.x, point.z - lobe.z) < lobe.r);
}

// Where a citizen sits to fish a district's lagoon when no feature names its bank (milestone 5 section 9.2, the
// owner 2026-11-20: worked out, not placed by hand): on the bank of one of its pools, where a citizen can stand, close
// to the shore path (so the walk there is short and dry), facing open water. `stand` is the seat, `cast` a point on
// the water in front of it, at least a metre and a half from any edge. The same every visit; null with no water.
const pools = (district, x, z) => Math.min(...district.lagoon.lobes.map((lobe) => Math.hypot(x - lobe.x, z - lobe.z) - lobe.r));
const banks = new Map();
export function lagoonBank(district) {
  const lobes = district?.lagoon?.lobes || [];
  if (!lobes.length) return null;
  if (banks.has(district)) return banks.get(district);
  const obstacles = districtObstacles(district);
  const ring = district.shorePath?.length ? shorePath(district) : [];
  const toPath = (p) => (ring.length ? Math.min(...ring.map((q) => Math.hypot(p.x - q.x, p.z - q.z))) : 0);
  let best = null;
  lobes.forEach((lobe, i) => {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const ux = Math.sin(a);
      const uz = Math.cos(a);
      const stand = { x: lobe.x + ux * (lobe.r + district.shoreMargin + district.citizenRadius + 0.15), z: lobe.z + uz * (lobe.r + district.shoreMargin + district.citizenRadius + 0.15) };
      if (!standable(district, stand, obstacles)) continue;
      const cast = { x: lobe.x + ux * Math.max(0.5, lobe.r - 1.8), z: lobe.z + uz * Math.max(0.5, lobe.r - 1.8) };
      if (pools(district, cast.x, cast.z) > -1.5) continue;
      // Nearest the shore path first; then the bigger pool; then the first found (so ties never wobble).
      const score = toPath(stand) - lobe.r * 0.25 + i * 1e-3 + k * 1e-5;
      if (!best || score < best.score) best = { stand, cast, score };
    }
  });
  const out = best ? { stand: best.stand, cast: best.cast } : null;
  banks.set(district, out);
  return out;
}

// Everything a citizen walks round: the lagoon, the buildings, the solid furniture and the residents.
export function districtObstacles(district) {
  const list = shoreCircles(district);
  for (const building of district.buildings) list.push(...buildingFootprint(building));
  for (const prop of district.props) if (prop.solid) list.push({ ...propPosition(prop), r: prop.solid });
  for (const folly of district.follies || []) if (folly.solid) list.push({ ...propPosition(folly), r: folly.solid });
  for (const resident of district.residents) list.push({ ...propPosition(resident), r: 0.38 });
  if (!district.landmark.floats) list.push(landmarkGround(district));
  for (const feature of district.features) if (feature.solid) list.push({ x: feature.x, z: feature.z, r: feature.r });
  for (const creature of district.creatures) list.push({ ...propPosition(creature), r: 0.9 });
  return list;
}

// How much ground a piece of a district's map preview takes, in metres (its radius on the map).
function previewRadius(district, piece) {
  if (piece.of) {
    const building = district.buildings.find((b) => b.id === piece.of);
    return (Math.max(building.standIn.w, building.standIn.d) * district.preview.scale) / 2;
  }
  if (piece.kind === "parasol") return (piece.height || 3.4) * 0.5;
  if (piece.kind === "cottage") return piece.radius;
  return piece.radius || 1;
}

// Where each piece of a district's miniature stands round its landmark's pond on the map, in the landmark's
// own frame (before its yaw): just outside the kerb (`pond` + 0.7), `at` degrees round from its front.
// Each is { piece, building, x, z, r }, `building` the district building it copies (or null). Pure.
export function previewPlacements(district, pond) {
  if (!district?.preview) return [];
  return district.preview.pieces.map((piece) => {
    const r = previewRadius(district, piece);
    const at = bearingPoint(piece.at, pond + 0.7 + 0.4 + r);
    const building = piece.of ? district.buildings.find((b) => b.id === piece.of) : null;
    return { piece, building, x: at.x, z: at.z, r };
  });
}

export function insideDistrict(district, point) {
  if (district.coast) return insideCoast(district.coast, point, district.coast.walkInset);
  return Math.abs(point.x) <= district.walkHalf && Math.abs(point.z) <= district.walkHalf;
}

// Whether a citizen can stand here: inside the fence, out of the water, clear of everything solid.
export function standable(district, point, obstacles = districtObstacles(district)) {
  if (!insideDistrict(district, point)) return false;
  return obstacles.every((o) => Math.hypot(point.x - o.x, point.z - o.z) >= o.r + district.citizenRadius);
}

// Where a tap puts the citizen: the nearest place near it they can stand. Kept inside the fence, and pushed out
// of the water or anything solid it lands in, the way out from its middle; failing that, the nearest dry spot
// on the shore path.
export function resolveDistrictTap(district, point, obstacles = districtObstacles(district)) {
  const limit = district.walkHalf - 0.05;
  const fenced = district.coast
    ? (p) => pullInside(district.coast, p, district.coast.walkInset + 0.05)
    : (p) => ({ x: Math.max(-limit, Math.min(limit, p.x)), z: Math.max(-limit, Math.min(limit, p.z)) });
  let at = fenced(point);
  for (let tries = 0; tries < 12; tries++) {
    if (standable(district, at, obstacles)) return at;
    const o = obstacles.find((c) => Math.hypot(at.x - c.x, at.z - c.z) < c.r + district.citizenRadius);
    if (!o) return at;
    let dx = at.x - o.x;
    let dz = at.z - o.z;
    let d = Math.hypot(dx, dz);
    if (d < 1e-6) {
      dx = 1;
      dz = 0;
      d = 1;
    }
    const out = o.r + district.citizenRadius + 0.05;
    at = fenced({ x: o.x + (dx / d) * out, z: o.z + (dz / d) * out });
  }
  const dry = shorePath(district).filter((p) => standable(district, p, obstacles));
  if (!dry.length) {
    // No shore path: the nearest standing place on rings round the tap.
    for (let r = 0.5; r < district.half; r += 0.5) {
      for (let i = 0; i < 24; i++) {
        const p = fenced({ x: point.x + Math.cos((i * Math.PI) / 12) * r, z: point.z + Math.sin((i * Math.PI) / 12) * r });
        if (standable(district, p, obstacles)) return p;
      }
    }
    return at;
  }
  return dry.reduce((best, p) => (Math.hypot(p.x - point.x, p.z - point.z) < Math.hypot(best.x - point.x, best.z - point.z) ? p : best), dry[0]);
}

export function shorePath(district) {
  return district.shorePath.map(([x, z]) => ({ x, z }));
}

// Whether the straight walk a-b would get wet feet.
export function crossesLagoon(district, a, b) {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len2 = ex * ex + ez * ez;
  return shoreCircles(district).some((c) => {
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * ex + (c.z - a.z) * ez) / len2)) : 0;
    return Math.hypot(a.x + ex * t - c.x, a.z + ez * t - c.z) < c.r + district.citizenRadius;
  });
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// How close the straight walk a-b comes to a point.
function segmentNear(a, b, c) {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len2 = ex * ex + ez * ez;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * ex + (c.z - a.z) * ez) / len2)) : 0;
  return Math.hypot(a.x + ex * t - c.x, a.z + ez * t - c.z);
}

// Sixteen points round a fenced place, far enough out that every stretch between neighbours clears it.
function ringAround(district, place) {
  const out = (place.r + district.citizenRadius) / Math.cos(Math.PI / 16) + 0.15;
  return Array.from({ length: 16 }, (_, i) => ({ x: place.x + Math.sin((i * Math.PI) / 8) * out, z: place.z - Math.cos((i * Math.PI) / 8) * out }));
}

// From `from` on to the ring where it can be reached straight, round it the shorter way to where `to` can be,
// and off to `to`. `clear(a, b)` says whether a straight stretch keeps clear of what the ring goes round.
function walkRing(ring, from, to, clear, step) {
  const n = ring.length;
  const nearest = (p) => {
    let best = -1;
    for (let i = 0; i < n; i++) if (clear(p, ring[i]) && (best < 0 || dist(p, ring[i]) < dist(p, ring[best]))) best = i;
    return best;
  };
  const start = nearest(from);
  const end = nearest(to);
  if (start < 0 || end < 0) return step(from, to);
  const walk = (dir) => {
    const path = [ring[start]];
    let length = 0;
    for (let i = start; i !== end; ) {
      const next = (i + dir + n) % n;
      length += dist(ring[i], ring[next]);
      path.push(ring[next]);
      i = next;
    }
    return { path, length };
  };
  const a = walk(1);
  const b = walk(-1);
  const { path } = a.length <= b.length ? a : b;
  const route = step(from, path[0]);
  for (let i = 1; i < path.length; i++) route.push(...step(path[i - 1], path[i]));
  route.push(...step(path.at(-1), to));
  return route;
}

// The nearest point on the shore path a citizen can walk to from here in a straight line, dry.
function joinShore(district, ring, point) {
  let best = -1;
  for (let i = 0; i < ring.length; i++) {
    if (crossesLagoon(district, point, ring[i])) continue;
    if (best < 0 || dist(point, ring[i]) < dist(point, ring[best])) best = i;
  }
  return best;
}

// The points to walk through from one standing place to another. A walk that would cross the lagoon goes
// round it on the shore path, the shorter way; every leg steps round the furniture.
export function districtRoute(district, from, to, obstacles = districtObstacles(district)) {
  // On a natural coastline the walks are long and pass rows of buildings: search the ground instead.
  if (district.coast) {
    const route = gridRoute(district, from, to, obstacles, (p) => insideDistrict(district, p));
    if (route) return route;
  }
  const step = (a, b) => routeAround(a, b, obstacles, district.citizenRadius);
  if (!crossesLagoon(district, from, to)) {
    // A walk across a fenced place (a pasture) goes round its fence, the shorter way.
    const fenced = district.features.find((f) => f.solid && segmentNear(from, to, f) < f.r + district.citizenRadius);
    if (!fenced) return step(from, to);
    const ring = ringAround(district, fenced);
    const clear = (a, b) => segmentNear(a, b, fenced) >= fenced.r + district.citizenRadius;
    return walkRing(ring, from, to, clear, step);
  }
  const ring = shorePath(district);
  const n = ring.length;
  const start = joinShore(district, ring, from);
  const end = joinShore(district, ring, to);
  const walk = (dir) => {
    const path = [ring[start]];
    let length = 0;
    for (let i = start; i !== end; ) {
      const next = (i + dir + n) % n;
      length += dist(ring[i], ring[next]);
      path.push(ring[next]);
      i = next;
    }
    return { path, length };
  };
  const clockwise = walk(1);
  const anti = walk(-1);
  const { path } = clockwise.length <= anti.length ? clockwise : anti;
  const route = step(from, path[0]);
  for (let i = 1; i < path.length; i++) route.push(...step(path[i - 1], path[i]));
  route.push(...step(path.at(-1), to));
  return route;
}

// The knobs a resident is built with: their body's pool params (always adult), then the district's colours.
// The district only says where people stand and what they wear; who they are belongs to src/people/.
export function residentParams(resident) {
  return { ...citizenParams(resident.asset), ...resident.params };
}

// Every Polyfork asset the district uses, so they can be requested up front.
export function districtAssetIds(district) {
  const ids = new Set([district.fence.asset, district.landmark.asset]);
  for (const list of [district.buildings, district.props, district.residents, district.creatures]) for (const item of list) ids.add(item.asset);
  return [...ids];
}