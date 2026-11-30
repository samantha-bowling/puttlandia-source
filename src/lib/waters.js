// The nation's waters (milestone 5, Hazard's Waters; the owner, 2026-11-20: "water, rivers, etc. should have their
// own system that lives within the province engine"): lakes and rivers that belong to no province, drawn by the world
// map in the open country between the provinces, and worked out from a few lines of data, so a new one is a line
// added here and nothing is placed by hand. PURE: no three.js, no storage.
//
// A water is placed by blocks, never by metres, so it follows the map wherever the map is drawn:
//   lake    `corner` [sx, sz]: the point where four blocks meet (half-way numbers, e.g. [-0.5, 0.5]). The lake
//           lies across that corner, in the country the four blocks share, clear of every place.
//   river   `from`, `to`: two provinces (or "puttington"). It leaves the country beside `from`, runs along the
//           borders between blocks (corner to corner, the shortest way), and comes down beside `to`.
//           Or `corners` instead (a channel): its course as the points it passes, in blocks; a channel's ends run on
//           into the water they meet (a lake, another river), so the network is joined.
// A river's corners are rounded and its course winds through the country with a seeded meander, clear of every green
// and every place (the owner, 2026-11-23: natural shapes, never through a hole or a town). `fishing: false`: drawn
// with a landing, not bank or bridge stops (keep it: the stops would move); its fish, if it has a table in
// src/rpg/pastimes/fishing.js, are caught from that landing (the owner, 2026-11-27); `ring`: one of the Ring's channels round Puttington, whose crossings are the
// island's ways (covered bridges).
// Each is shaped by its own seed (its id), the same for everyone, for ever. APPEND ONLY: ids are stored in fish
// logs, favours and postcards.
//
// Who may fish or ride there is `waterOpen` below, asked by the pastimes that use the stops (src/rpg/ui/Fishing.jsx,
// src/rpg/ui/Rides.jsx); `reachOf` (src/lib/world.js) knows provinces only. Where the stops are is the map's ground
// (src/game/overworld-ground.js), which reckons the season's fair as one frozen fair and keeps clear of every place
// there will ever be, so a stop keeps its id and its place whatever the season or a player has open
// (tests/waters-steady.test.js).

// A canal lock (the owner's model, public/models/canal-lock.mjs): its width across the water and its length along it
// in life metres, and how far past the banks its copings rest. A water with `lock: true` (a canal or channel meeting a
// river: the owner, 2026-11-24) has one, on the canal itself, its own length back from where the canal meets the river,
// its gates toward the river, drawn for everyone from the day the canal arrives (src/game/overworld-ground.js `locks`).
// Boats row straight through it, the gates open.
export const LOCK_MODEL = Object.freeze({ span: 3.6, length: 2.45, over: 1.3 });

export const WORLD_WATERS = Object.freeze([
  // Hazard's Mere: the big lake where the Far Rower set out (docs/compendium.md 2.2). North-west of Puttington, where
  // its block meets Fondant Hills', the fair's and Pink-Beak Atoll's; the Duckway runs through it.
  Object.freeze({ id: "mere", kind: "lake", name: "fishWater_hazard_mere", corner: [-0.5, -0.5], radius: 30, opensWith: "frontier-first" }),
  // The Duckway: the river the Great Duck Race follows, from Windmill Canton's millstream to Pink-Beak Atoll's
  // lagoon, north of Puttington. Open with either end.
  Object.freeze({ id: "duckway", kind: "river", name: "fishWater_hazard_duckway", from: "windmill-canton", to: "pink-beak-atoll", width: 7, opensWith: "either-end", tail: [[-0.55, -0.3], [-0.65, -0.08]] }),
  // The boating network's first waters (the owner, 2026-11-23; planning doc waterways-2027-draft): the Ring, three
  // channels that finish a loop of water round Puttington with the Duckway's town stretch and its reach south from the Mere (Puttington an island,
  // a covered bridge on every way out), and Cinder Springs on it, Cinder County's water. Drawn for everyone from
  // launch. `corners`: a channel's course by the corners it joins, in blocks (the Ring bows in towards the town in
// its middle, clear of the provinces' gates on the borders). `fishing: false`: no bank or bridge stops, only a
  // landing at `landing` (fished from once its water has a table, the owner, 2026-11-27), in blocks: the lane-side spot
  // it is drawn from, pinned (boating, 2026-11-23); `ring`: a way onto the island crosses it.
  Object.freeze({ id: "cinder-springs", kind: "lake", name: "water_cinder-springs", corner: [-0.5, 0.5], radius: 22, fishing: false, landing: [-0.1564, 0.2495], opensWith: "frontier-first" }),
  Object.freeze({ id: "cinder-run", kind: "river", name: "water_cinder-run", corners: [[-0.56, -0.24], [-0.38, -0.02], [-0.38, 0.3], [-0.5, 0.5]], width: 6, fishing: false, landing: [-0.4501, 0.0741], ring: true, opensWith: "frontier-first" }),
  Object.freeze({ id: "tumbleweed-wash", kind: "river", name: "water_tumbleweed-wash", corners: [[-0.5, 0.5], [0, 0.36], [0.5, 0.5]], width: 6, fishing: false, landing: [-0.0576, 0.4606], ring: true, opensWith: "frontier-first" }),
  Object.freeze({ id: "buttermilk-creek", kind: "river", name: "water_buttermilk-creek", corners: [[0.5, 0.5], [0.36, 0], [0.5, -0.5]], width: 6, fishing: false, landing: [0.406, -0.097], ring: true, opensWith: "frontier-first" }),
  // The waters that arrive with their provinces (the owner, 2026-11-23: planning doc waterways-2027-draft, step 4). Each
  // is drawn for everyone from 00:00 UTC on the 1st of `arrives`, the month its province (`province`) arrives, and its
  // landing is open to everyone from that day (`opensWith: "province"`; the owner, 2026-11-24). Its course is worked
  // out once and stored (src/lib/water-courses.js, `npm run waters:courses`), so it never moves whatever arrives
  // after it. `straight`: a canal, never winding.
  Object.freeze({ id: "timber-run", kind: "river", name: "water_timber-run", corners: [[-0.2, -1.8], [-0.5, -1.5], [-0.5, -0.5]], width: 6, fishing: false, arrives: "2026-12", province: "tall-timbers", opensWith: "province" }),
  Object.freeze({ id: "commons-cut", kind: "river", name: "water_commons-cut", corners: [[0.8, -1.8], [0.5, -1.5], [0.5, -0.5]], width: 6, fishing: false, straight: true, lock: true, arrives: "2027-01", province: "chrome-commons", opensWith: "province" }),
  Object.freeze({ id: "bleachers-overflow", kind: "lake", name: "water_bleachers-overflow", corner: [1.5, -1.5], radius: 24, fishing: false, arrives: "2027-02", province: "grand-bleachers", opensWith: "province" }),
  Object.freeze({ id: "overflow-spillway", kind: "river", name: "water_overflow-spillway", corners: [[1.5, -1.5], [1, -1.5], [0.5, -1.5]], width: 6, fishing: false, arrives: "2027-02", province: "grand-bleachers", opensWith: "province" }),
  Object.freeze({ id: "far-sound", kind: "lake", name: "water_far-sound", corner: [1.5, -0.5], radius: 26, fishing: false, arrives: "2027-03", province: "far-shore", opensWith: "province" }),
  Object.freeze({ id: "sound-channel", kind: "river", name: "water_sound-channel", corners: [[1.5, -0.5], [1.1, -0.5], [0.72, -0.56]], width: 6, fishing: false, lock: true, arrives: "2027-03", province: "far-shore", opensWith: "province" }),
  Object.freeze({ id: "millrace", kind: "river", name: "water_millrace", corners: [[1.5, -1.5], [1.5, -1], [1.5, -0.5]], width: 6, fishing: false, arrives: "2027-03", province: "far-shore", opensWith: "province" }),
  Object.freeze({ id: "koi-stream", kind: "river", name: "water_koi-stream", corners: [[1.5, -0.5], [1.5, 0], [1.5, 0.5]], width: 6, fishing: false, arrives: "2027-04", province: "blossom-prefecture", opensWith: "province" }),
  // The May to December 2027 waters (the owner, 2026-11-25: the plan in planning doc waterways-2027-draft, the names, and
  // boat-only jetties where no lane everyone has comes near). A water that starts on a river's free end starts a little
  // way up it instead, where it is full width: a free end tapers, too narrow there for the boat.
  Object.freeze({ id: "holding-pattern", kind: "river", name: "water_holding-pattern", corners: [[1.47, 0.36], [1.5, 1], [1.5, 1.5]], width: 6, fishing: false, arrives: "2027-05", province: "x-airport-terrain-0871f3", opensWith: "province" }),
  Object.freeze({ id: "toasting-pond", kind: "lake", name: "water_toasting-pond", corner: [1.5, 1.5], radius: 24, fishing: false, arrives: "2027-06", province: "marshmallow-lakes", opensWith: "province" }),
  Object.freeze({ id: "soggy-fen", kind: "lake", name: "water_soggy-fen", corner: [0.5, 1.5], radius: 22, fishing: false, arrives: "2027-07", province: "soggy-bottom", opensWith: "province" }),
  Object.freeze({ id: "fen-creek", kind: "river", name: "water_fen-creek", corners: [[0.5, 1.5], [0.5, 1], [0.5, 0.5]], width: 6, fishing: false, arrives: "2027-07", province: "soggy-bottom", opensWith: "province" }),
  Object.freeze({ id: "tuesday-brook", kind: "river", name: "water_tuesday-brook", corners: [[0.5, 1.5], [-0.5, 1.5], [-0.5, 0.5]], width: 6, fishing: false, arrives: "2027-08", province: "x-chronos-hearth-terrain-764465", opensWith: "province" }),
  Object.freeze({ id: "unclaimed-creek", kind: "river", name: "water_unclaimed-creek", corners: [[-0.5, 1.5], [-1, 1.5], [-1.5, 1.5]], width: 6, fishing: false, arrives: "2027-09", province: "x-countryside-railway-terrain-421c5b", opensWith: "province" }),
  Object.freeze({ id: "moonpool", kind: "lake", name: "water_moonpool", corner: [-1.5, 1.5], radius: 24, fishing: false, arrives: "2027-10", province: "midnight-shire", opensWith: "province" }),
  Object.freeze({ id: "the-purl", kind: "river", name: "water_the-purl", corners: [[-1.5, 1.5], [-1.5, 1], [-1.5, 0.5]], width: 6, fishing: false, arrives: "2027-11", province: "x-medieval-village-terrain-60051b", opensWith: "province" }),
  Object.freeze({ id: "sleigh-run", kind: "river", name: "water_sleigh-run", corners: [[-1.5, 0.64], [-1.5, -0.5], [-0.5, -0.5]], width: 6, fishing: false, arrives: "2027-12", province: "x-christmas-village-terrain-662c58", opensWith: "province" }),
]);

export const waterById = (id) => WORLD_WATERS.find((water) => water.id === id) || null;

// The waters whose landing is boat-only for a player with nothing open, in any month: stored so with its course
// (src/lib/water-courses.js, `boatOnly`), or with no lane of that player's near (src/game/overworld-ground.js
// `farPark`). A player with more open has more lanes, so a landing is boat-only for them only if it is in this list;
// the list itself is the same for everyone. The Angler never stands at one of these (src/rpg/ui/Fishing.jsx), so his
// morning stop is the same for everyone. Worked out from the map and held to it by tests/new-waters-fish.test.js:
// a water added with its landing is added here if the test says so.
export const BOAT_ONLY_LANDINGS = Object.freeze(["fen-creek", "holding-pattern", "koi-stream", "millrace", "moonpool", "overflow-spillway", "soggy-fen", "the-purl", "toasting-pond", "tuesday-brook", "unclaimed-creek"]);

// Whether a water's stops are open to a player, from the provinces as the world has them ({ id, kind, state }):
//   either-end      once either end of a river (`from`, `to`) is open
//   frontier-first  once any frontier province is open to the player on the frontier itself, not only visiting the
//                   Border Crossing for its month: since the province calendar (2026-11-20) a province visits most
//                   months, and the jetty would open and shut with them
export function waterOpen(water, provinces = []) {
  if (!water) return false;
  const open = (provinces || []).filter((p) => p?.state === "open");
  if (water.opensWith === "either-end") return open.some((p) => p.id === water.from || p.id === water.to);
  if (water.opensWith === "frontier-first") return open.some((p) => p.kind === "frontier" && !p.visiting);
  // A water that arrives with its province: open to everyone from the day it arrives (the owner, 2026-11-24), whether
  // or not that province is open to them (it is only drawn once it has arrived).
  if (water.opensWith === "province") return true;
  return false;
}

// The water a stop belongs to, from its id ("mere-jetty", "duckway-bridge-82_-116", "cinder-run-bridge-..."): the
// water whose id the stop's begins with (the longest, as ids have hyphens of their own).
export const waterOfStop = (stopId) => {
  const id = String(stopId || "");
  return [...WORLD_WATERS].sort((a, b) => b.id.length - a.id.length).find((water) => id.startsWith(`${water.id}-`)) || null;
};

// A seeded stream of numbers from 0 to 1 (mulberry32 over an FNV hash of the text).
function stream(text) {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) {
    a ^= text.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


// The shortest walk from one corner to another along the borders (each step one block east, west, north or south),
// turning as late as it can, so the river follows long straight-ish borders.
function cornerPath(a, b) {
  const path = [a];
  let [x, z] = a;
  while (x !== b[0]) {
    x += Math.sign(b[0] - x);
    path.push([x, z]);
  }
  while (z !== b[1]) {
    z += Math.sign(b[1] - z);
    path.push([x, z]);
  }
  return path;
}

// The corner of `slot` (a block's [sx, sz]) nearest `toward` (block coordinates).
function nearestCorner(slot, toward) {
  const options = [
    [slot[0] - 0.5, slot[1] - 0.5],
    [slot[0] + 0.5, slot[1] - 0.5],
    [slot[0] - 0.5, slot[1] + 0.5],
    [slot[0] + 0.5, slot[1] + 0.5],
  ];
  return options.sort((p, q) => Math.hypot(p[0] - toward[0], p[1] - toward[1]) - Math.hypot(q[0] - toward[0], q[1] - toward[1]))[0];
}

// The waters in metres, for a map whose blocks are `block` metres apart, drawn `scale` times larger than life.
// `slotOf(id)` gives a province's (or Puttington's) block as [sx, sz], or null when it is not on the map.
//   lake   { id, kind, x, z, lobes: [{ x, z, r }] }
//   river  { id, kind, half, points: [{ x, z }] }: its middle line, a point every few metres
// `avoid`: circles ({ x, z, r }, metres) a water keeps out of: the greens and the places (`avoidArriving`: more, for
// the waters that arrive with their provinces only). A lake's bays shrink back
// from them; a river is pushed round them.
// `month` ("YYYY-MM"): only the waters that have arrived by then are drawn (without it, only those there from launch:
// a caller that does not say when never draws a water still to come). `courses`: the
// stored shapes of the waters that arrive with their provinces (src/lib/water-courses.js), used as they are; a water
// with `arrives` and no stored course is worked out here (as `npm run waters:courses` does to store it).
export function waterShapes({ block, scale = 1, slotOf, reachOf = () => 0, avoid = [], avoidArriving = [], waters: given = WORLD_WATERS, month = null, courses = {}, variants = {} }) {
  const waters = given.filter((water) => !water.arrives || (month && water.arrives <= month));
  // A channel runs on into a water that was there before it or arrived with it, never one that came later, so an
  // arrival never changes the waters already drawn.
  const arrival = (id) => waters.find((w) => w.id === id)?.arrives || "";
  // Where a water with no fishing has its landing (`landing`, as a fraction of a block): the lane-side spot the boat
  // dock is drawn from, pinned so it never moves with what a player has open (boating, 2026-11-23).
  // (A water that arrives with its province has its landing stored with its course.)
  const landingOf = (water) => {
    const spot = water.landing || (water.arrives ? courses[water.id]?.landing : null);
    // A boat-only jetty (the owner, 2026-11-25): no lane beside it that everyone has; the car meets the player at the
    // nearest lane.
    const boatOnly = Boolean(water.arrives && courses[water.id]?.boatOnly);
    return spot ? { landing: { x: spot[0] * block, z: spot[1] * block }, ...(boatOnly ? { landingBoatOnly: true } : {}) } : {};
  };
  // A water that arrives from May 2027 keeps out of `avoidArriving` too (the provinces' landmarks: the 2027 review,
  // 2026-11-25), worked out when its course is stored. The waters before it were reviewed as they are, and a launch
  // water's course never changes.
  const avoidOf = (water) => ((water?.arrives || "") >= "2027-05" ? [...avoid, ...avoidArriving] : avoid);
  const clearOf = (x, z, r, water) => avoidOf(water).every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + r);
  const out = [];
  for (const water of waters) {
    const rng = stream(`water|${water.id}`);
    const stored = water.arrives ? courses[water.id] : null;
    if (stored && water.kind === "lake" && Array.isArray(stored.lobes)) {
      out.push({ id: water.id, kind: "lake", x: water.corner[0] * block, z: water.corner[1] * block, lobes: stored.lobes.map(([x, z, r]) => ({ x, z, r })), stored: true, ...(water.fishing === false ? { fishing: false } : {}), ...landingOf(water) });
      continue;
    }
    if (stored && water.kind === "river" && Array.isArray(stored.points)) {
      out.push({ id: water.id, kind: "river", half: (water.width * scale) / 2, points: stored.points.map(([x, z, w]) => ({ x, z, w })), joined: [Boolean(stored.joined?.[0]), Boolean(stored.joined?.[1])], stored: true, ...(water.lock ? { lock: true } : {}), ...(water.fishing === false ? { fishing: false } : {}), ...landingOf(water) });
      continue;
    }
    if (water.kind === "lake") {
      const x = water.corner[0] * block;
      const z = water.corner[1] * block;
      const r = water.radius * scale;
      // A main body and three bays, so the shore is never a circle.
      const lobes = [{ x, z, r }];
      for (let k = 0; k < 3; k++) {
        const angle = (k / 3) * Math.PI * 2 + rng() * 1.4;
        const d = r * (0.55 + rng() * 0.25);
        lobes.push({ x: x + Math.cos(angle) * d, z: z + Math.sin(angle) * d, r: r * (0.45 + rng() * 0.2) });
      }
      // Each bay drawn back from anything it must avoid (and dropped if nothing is left of it).
      const kept = lobes
        .map((lobe) => {
          let r = lobe.r;
          for (const c of avoidOf(water)) r = Math.min(r, Math.hypot(lobe.x - c.x, lobe.z - c.z) - c.r);
          return { ...lobe, r };
        })
        .filter((lobe) => lobe.r > 4 * scale);
      if (kept.length) out.push({ id: water.id, kind: "lake", x, z, lobes: kept, ...(water.fishing === false ? { fishing: false } : {}), ...landingOf(water) });
      continue;
    }
    if (water.kind === "river") {
      let course;
      if (water.corners) {
        // A channel: corner to corner, as given.
        course = water.corners.map(([sx, sz]) => ({ x: sx * block, z: sz * block }));
      } else {
        const a = slotOf(water.from);
        const b = slotOf(water.to);
        if (!a || !b) continue;
        const start = nearestCorner(a, b);
        const end = nearestCorner(b, a);
        const corners = cornerPath(start.map((v) => v - 0.5), end.map((v) => v - 0.5)).map((c) => [c[0] + 0.5, c[1] + 0.5]);
        // From beside `from`, along the borders, to beside `to`: the ends start part-way out from each place.
        // Each end starts just outside its place's room (`reachOf`, metres), on the way to the first corner.
        const beside = (slot, corner, id) => {
          const toward = Math.hypot(corner[0] - slot[0], corner[1] - slot[1]) * block;
          const k = Math.min(0.8, (reachOf(id) + 6 * scale) / toward);
          return [slot[0] + (corner[0] - slot[0]) * k, slot[1] + (corner[1] - slot[1]) * k];
        };
        // `tail`: where its last reach runs, in blocks, in place of the shortest way down beside `to` (the Duckway's,
        // south from the Mere to the Atoll's side as it always ran, so the Ring's west channel can leave from it).
        course = [beside(a, start, water.from), ...corners, ...(water.tail || [beside(b, end, water.to)])].map(([sx, sz]) => ({ x: sx * block, z: sz * block }));
      }
      // Its corners rounded first (the owner, 2026-11-23: no severe bends), the ends kept where they are.
      const line = rounded(course);
      const total = line.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z) : 0), 0);
      // A point every few metres, pushed to and fro across the line by a slow, seeded meander that winds through the
      // country (the owner, 2026-11-23), easing to nothing at each end so a channel meets the water it joins.
      const step = 4 * scale;
      const points = [];
      // (`variants`: only `npm run waters:courses` passes these, to try a water's meander at other phases and store the
      // one whose lanes cross it best. The game always draws a stored course.)
      const phase = rng() * 100 + (variants[water.id] || 0) * 37.3;
      let walked = 0;
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1];
        const q = line[i];
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        if (len < 1e-6) continue;
        const ux = (q.x - p.x) / len;
        const uz = (q.z - p.z) / len;
        for (let t = i === 1 ? 0 : step; t <= len; t += step) {
          const s = walked + t;
          const ease = Math.max(0, Math.min(1, s / (34 * scale), (total - s) / (34 * scale)));
          const sway = water.straight ? 0 : (Math.sin(s / (58 * scale) + phase) * 0.7 + Math.sin(s / (21 * scale) + phase * 1.7) * 0.3) * 24 * scale * ease;
          points.push({ x: p.x + ux * t - uz * sway, z: p.z + uz * t + ux * sway });
        }
        walked += len;
      }
      // Corners rounded and pushed clear of anything it must avoid (by its half-width and a bank), a few times over.
      const room = (water.width * scale) / 2 + 6 * scale;
      // Only the circles near its course can push it (the same answer, a good deal quicker on a phone).
      const span = points.reduce((b, q) => ({ x0: Math.min(b.x0, q.x), x1: Math.max(b.x1, q.x), z0: Math.min(b.z0, q.z), z1: Math.max(b.z1, q.z) }), { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity });
      const near = avoidOf(water).filter((c) => c.x + c.r + room + 40 * scale > span.x0 && c.x - c.r - room - 40 * scale < span.x1 && c.z + c.r + room + 40 * scale > span.z0 && c.z - c.r - room - 40 * scale < span.z1);
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 1; i < points.length - 1; i++) {
          points[i] = { x: (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4, z: (points[i - 1].z + points[i].z * 2 + points[i + 1].z) / 4 };
        }
        for (const point of points) {
          for (const c of near) {
            const d = Math.hypot(point.x - c.x, point.z - c.z) || 1;
            if (d < c.r + room) {
              point.x = c.x + ((point.x - c.x) / d) * (c.r + room);
              point.z = c.z + ((point.z - c.z) / d) * (c.r + room);
            }
          }
        }
      }
      // Evened out again after the pushing (the owner, 2026-11-23: no severe bends): a point every few metres along
      // the course, smoothed, and kept clear once more.
      const even = resample(points, step);
      points.length = 0;
      points.push(...even);
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i < points.length - 1; i++) {
          points[i] = { x: (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4, z: (points[i - 1].z + points[i].z * 2 + points[i + 1].z) / 4 };
        }
      }
      for (const point of points) {
        for (const c of near) {
          const d = Math.hypot(point.x - c.x, point.z - c.z) || 1;
          if (d < c.r + room) {
            point.x = c.x + ((point.x - c.x) / d) * (c.r + room);
            point.z = c.z + ((point.z - c.z) / d) * (c.r + room);
          }
        }
      }
      const spaced = resample(points, step);
      points.length = 0;
      points.push(...spaced);
      // A river that cannot get by (its spring or mouth inside something it must avoid) is drawn only where it can.
      while (points.length && !clearOf(points[0].x, points[0].z, room * 0.9, water)) points.shift();
      while (points.length && !clearOf(points[points.length - 1].x, points[points.length - 1].z, room * 0.9, water)) points.pop();
      if (points.length < 4) continue;
      out.push({ id: water.id, kind: "river", half: (water.width * scale) / 2, points, ...(water.ring ? { ring: true } : {}), ...(water.fishing === false ? { fishing: false } : {}), ...landingOf(water) });
      continue;
    }
  }
  // Where a river's end comes near another water (a channel of the Ring at the Mere, at Cinder Springs, at the
  // Duckway), it runs on into it, so the network is joined, never a near miss. A lake's middle, or the other river's
  // nearest point.
  const reachJoin = 60 * scale;
  for (const shape of out) if (shape.kind === "river" && !shape.stored) shape.joined = [false, false];
  for (const shape of out) {
    if (shape.kind !== "river" || shape.stored) continue;
    // Only a channel joins (a river with `corners`); a river keeps its own spring and mouth.
    const channel = Boolean(waters.find((w) => w.id === shape.id)?.corners);
    for (const at of channel ? [0, 1] : []) {
      const end = at ? shape.points[shape.points.length - 1] : shape.points[0];
      let best = null;
      for (const other of out) {
        if (other === shape || arrival(other.id) > arrival(shape.id)) continue;
        const targets = other.kind === "lake" ? [{ x: other.x, z: other.z, i: -1 }] : other.points.map((q, i) => ({ x: q.x, z: q.z, i }));
        for (const q of targets) {
          const d = Math.hypot(q.x - end.x, q.z - end.z);
          if (d < reachJoin && (!best || d < best.d)) best = { d, q, other };
        }
      }
      if (!best) continue;
      // Its own last few points given up while they would make it double back to reach the water it joins.
      const pts = shape.points;
      const tip = () => (at ? pts[pts.length - 1] : pts[0]);
      const before = () => (at ? pts[pts.length - 2] : pts[1]);
      for (let k = 0; k < 10 && pts.length > 8; k++) {
        const t = tip();
        const b = before();
        const ox = t.x - b.x;
        const oz = t.z - b.z;
        const gx = best.q.x - t.x;
        const gz = best.q.z - t.z;
        if (ox * gx + oz * gz >= 0.5 * Math.hypot(ox, oz) * Math.hypot(gx, gz)) break;
        if (at) pts.pop();
        else pts.shift();
      }
      const from = tip();
      // In steps, so the water is drawn the whole way; never through a green or a place (then it stays a near miss).
      const n = Math.ceil(Math.hypot(best.q.x - from.x, best.q.z - from.z) / (4 * scale));
      const extra = [];
      for (let k = 1; k <= n; k++) extra.push({ x: from.x + ((best.q.x - from.x) * k) / n, z: from.z + ((best.q.z - from.z) * k) / n });
      if (!extra.every((q) => clearOf(q.x, q.z, shape.half * 0.5, waters.find((w) => w.id === shape.id)))) continue;
      shape.joined[at] = true;
      if (at) shape.points.push(...extra);
      else shape.points.unshift(...extra.reverse());
      // A river joined near its own end (the Duckway's mouth, where Cinder Run leaves it) keeps its width there too
      // (not one that came before this one: an arrival never changes the waters already drawn).
      if (best.other.kind === "river" && best.q.i >= 0 && arrival(best.other.id) === arrival(shape.id)) {
        const m = best.other.points.length;
        if (best.q.i >= m * 0.85) best.other.joined[1] = true;
        if (best.q.i <= m * 0.15) best.other.joined[0] = true;
      }
    }
  }
  for (const shape of out) {
    if (shape.kind !== "river" || shape.stored) continue;
    // Narrower towards a free end, as a stream is near its spring (a point's own `w`, 0.35 to 1 of the width); a
    // joined end keeps its width.
    const n = shape.points.length;
    shape.points.forEach((point, i) => {
      const fromStart = shape.joined[0] ? Infinity : i;
      const fromEnd = shape.joined[1] ? Infinity : n - 1 - i;
      point.w = 0.35 + 0.65 * Math.min(1, Math.min(fromStart, fromEnd) / Math.max(1, n * 0.12));
    });
  }
  return out;
}

// A line of points again with one every `step` along it, its ends kept. PURE.
function resample(points, step) {
  if (points.length < 2) return points.slice();
  const out = [{ x: points[0].x, z: points[0].z }];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let t = step - carry;
    while (t <= len) {
      out.push({ x: a.x + ((b.x - a.x) * t) / len, z: a.z + ((b.z - a.z) * t) / len });
      t += step;
    }
    carry = len - (t - step);
  }
  const last = points[points.length - 1];
  if (Math.hypot(out[out.length - 1].x - last.x, out[out.length - 1].z - last.z) > step * 0.3) out.push({ x: last.x, z: last.z });
  return out;
}

// A course with its corners rounded (Chaikin's cutting, twice), its two ends kept. PURE.
function rounded(line) {
  let pts = line;
  for (let pass = 0; pass < 2 && pts.length > 2; pass++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (i > 0) next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
      if (i < pts.length - 2) next.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

// How far a point is outside a water's edge, in metres (negative inside), for a shape from `waterShapes`.
export function outsideWater(shape, x, z) {
  if (shape.kind === "lake") {
    let best = Infinity;
    for (const lobe of shape.lobes) best = Math.min(best, Math.hypot(x - lobe.x, z - lobe.z) - lobe.r);
    return best;
  }
  let best = Infinity;
  const pts = shape.points;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const ex = q.x - p.x;
    const ez = q.z - p.z;
    const t = Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez || 1)));
    const half = shape.half * ((p.w ?? 1) + ((q.w ?? 1) - (p.w ?? 1)) * t);
    best = Math.min(best, Math.hypot(p.x + ex * t - x, p.z + ez * t - z) - half);
  }
  return best;
}
