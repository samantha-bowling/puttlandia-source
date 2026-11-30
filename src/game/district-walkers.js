// The locals of a walkable district going about their day (owner, 2026-11-10: the districts felt dead). PURE: no
// three.js. The district's engine (src/game/district.js) moves the figures; this says where each goes next, how
// long they stay, and who stops to chat with whom.
//
// Each resident walks one of two ways (`walk` in the district's data, or by role):
//   "roam"    goes from stop to stop round the district: the gathering places, the benches, the businesses'
//             doors, the street, the lagoon's shore. Locals, greeters and custodians roam.
//   "potter"  keeps within a few metres of their own spot, a short hop at a time. Keepers potter by their
//             business, and anyone the data says should stay near their work (the sandcastle architect).
//   "stay"    keeps their spot and only turns about: someone the data puts where nobody walks (the swimmer,
//             waist-deep in the lagoon).
// The social web (src/people/world-web.js) says who gets on: two people on the warm track who meet at a stop
// stop and chat a while, facing each other (a roamer now and then goes looking for a friend); a pair on the rival
// track never linger together, and one walks off.
// Choices come from a seeded stream per person and day, so the same device sees the same day.
import { doorPoint, standable } from "@/game/district-layout";
import { createSeededRng } from "@/game/rng";

export const WALKER_SPEED = 1.25; // metres a second: a stroll, slower than the player
export const CHAT = Object.freeze({ reach: 3.2, seconds: 7, turn: 1.8, again: 45 });
const LINGER = { roam: [5, 12], potter: [3, 8], stay: [6, 12] };
const POTTER_REACH = 2.6;
// How often a roamer's next stop is wherever a friend is: often enough that a small town feels sociable.
const SEEK_FRIEND = 0.4;

export function walkOf(resident) {
  if (resident.walk) return resident.walk;
  return resident.role === "keeper" ? "potter" : "roam";
}

// Where a roamer may go: each gathering place, each bench's front, each business's door, the middle of each
// street's stretches, and the shore path's corners. Each is { id, x, z }, all somewhere a citizen can stand.
export function districtStops(district, obstacles) {
  const stops = [];
  for (const feature of district.features || []) if (!feature.solid && feature.id !== "lagoon") stops.push({ id: `feature:${feature.id}`, x: feature.x, z: feature.z });
  for (const building of district.buildings) if (building.label) stops.push({ id: `door:${building.id}`, ...doorPoint(district, building) });
  district.props.forEach((prop, i) => {
    if (prop.kind !== "bench") return;
    const r = (prop.solid || 1) + 0.7;
    const a = ((prop.ry || 0) * Math.PI) / 180;
    stops.push({ id: `bench:${i}`, x: prop.x + Math.sin(a) * r, z: prop.z - Math.cos(a) * r });
  });
  for (const street of district.streets || []) {
    for (let i = 0; i + 1 < street.points.length; i++) {
      const [ax, az] = street.points[i];
      const [bx, bz] = street.points[i + 1];
      stops.push({ id: `street:${street.id}:${i}`, x: (ax + bx) / 2, z: (az + bz) / 2 });
    }
  }
  (district.shorePath || []).forEach(([x, z], i) => {
    if (i % 3 === 0) stops.push({ id: `shore:${i}`, x, z });
  });
  return stops.filter((stop) => standable(district, stop, obstacles));
}

// Who gets on with whom, from a day's ties: { warm: Set of "a|b", cold: Set of "a|b" } (both orders).
export function relationsFrom(ties = []) {
  const warm = new Set();
  const cold = new Set();
  for (const tie of ties) {
    const set = tie.kind === "feud" || tie.track === "rival" ? cold : tie.track === "warm" ? warm : null;
    if (!set) continue;
    set.add(`${tie.a}|${tie.b}`);
    set.add(`${tie.b}|${tie.a}`);
  }
  return { warm, cold };
}

// One person's plan: their way of walking, their seeded stream, and how to choose the next place and the time
// to stay there. `at(key)` gives anyone's position now, so a roamer can avoid a stop a rival is standing at.
// `roams` is the day's weather's (LOOKS[kind].roams): under 1, roamers stay longer wherever they are (a heat haze,
// a downpour), as Puttington's walkers keep nearer the fountain.
export function createWalkerPlan({ district, resident, personKey, day, stops, obstacles, relations, roams = 1 }) {
  const mode = walkOf(resident);
  const rng = createSeededRng(`${personKey}|${day}|walk`);
  const home = { x: resident.x, z: resident.z };
  const between = ([a, b]) => a + (b - a) * rng();
  let last = null;
  return {
    mode,
    home,
    linger: () => between(LINGER[mode]) / (mode === "roam" ? Math.max(0.35, Math.min(1, roams)) : 1),
    next(at = () => null, people = []) {
      if (mode === "stay") return null;
      if (mode === "potter") {
        for (let tries = 0; tries < 8; tries++) {
          const a = rng() * Math.PI * 2;
          const d = 0.6 + rng() * (POTTER_REACH - 0.6);
          const spot = { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d };
          if (standable(district, spot, obstacles)) return spot;
        }
        return { ...home };
      }
      const rivals = people.filter((key) => relations.cold.has(`${personKey}|${key}`)).map(at).filter(Boolean);
      // Now and then, off to find a friend: wherever one of them is standing.
      const friends = people.filter((key) => relations.warm.has(`${personKey}|${key}`)).map(at).filter(Boolean);
      if (friends.length && rng() < SEEK_FRIEND) {
        const friend = friends[Math.floor(rng() * friends.length) % friends.length];
        for (let tries = 0; tries < 6; tries++) {
          const a = rng() * Math.PI * 2;
          const spot = { x: friend.x + Math.cos(a) * 1.6, z: friend.z + Math.sin(a) * 1.6 };
          if (standable(district, spot, obstacles) && rivals.every((p) => Math.hypot(p.x - spot.x, p.z - spot.z) > 5)) {
            last = null;
            return spot;
          }
        }
      }
      const options = stops.filter((stop) => stop.id !== last && rivals.every((p) => Math.hypot(p.x - stop.x, p.z - stop.z) > 5));
      const pool = options.length ? options : stops.filter((stop) => stop.id !== last);
      if (!pool.length) return { ...home };
      const stop = pool[Math.floor(rng() * pool.length) % pool.length];
      last = stop.id;
      // Not on the very spot: a little to one side, so two people at one stop do not stand inside each other.
      const a = rng() * Math.PI * 2;
      const nudged = { x: stop.x + Math.cos(a) * 0.7, z: stop.z + Math.sin(a) * 0.7 };
      return standable(district, nudged, obstacles) ? nudged : { x: stop.x, z: stop.z };
    },
  };
}

// Whether two people should stop and chat now: on the warm track, close enough, neither busy, and not chatted
// together in the last CHAT.again seconds (`recent` maps "a|b" to the time they last did).
export function shouldChat(a, b, { relations, recent, now }) {
  if (!relations.warm.has(`${a.key}|${b.key}`)) return false;
  if (a.busy || b.busy) return false;
  if (Math.hypot(a.x - b.x, a.z - b.z) > CHAT.reach) return false;
  const pair = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
  return !(recent.has(pair) && now - recent.get(pair) < CHAT.again);
}
