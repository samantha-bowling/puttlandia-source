// The day's weather on the day's holes (owner, 2026-11-22; docs/generator-v4.md, "The weather twist").
//
// The nation has one weather a day (src/weather/weather.js), worked out from the date. On the DAILY hole and its
// remixes (seeds "DAILY-YYYY-MM-DD...") it adds a twist, placed here and played by the robot before par is set:
//
//   breezy, Bubble Breeze   a gust across the line, on a clock (`wind`)
//   showers                 a puddle on the line: sticky ground (`surface`)
//   downpour                two puddles
//   snow                    an icy patch: slick ground
//   heat                    the green runs fast: slick ground round the cup
//   Leaf Parade             a leaf pile on the line: sticky ground
//   the Lost Windmill       the day's windmills are gone
//   fair, overcast, fog, Rainbow Day: nothing to play
//
// No other hole feels the weather: world, weekly, Encore and quick-play holes are the same in any weather.
// Only + - * / and Math.sqrt on anything placed.
import { routeLine } from "@/game/caddie";
import { weatherOn } from "@/weather/weather";
import { twistOf } from "@/weather/twists";

export { TWISTS } from "@/weather/twists";

const round2 = (value) => Number(value.toFixed(2)) + 0;
const round5 = (value) => Number(value.toFixed(5)) + 0;

// The day's weather and its twist for a seed, or null when the seed is not a day's hole.
export function twistFor(seed) {
  // The day's hole exactly (its remixes are made from the same seed); "DAILY-...-RIVAL" is another seed, not the day's.
  const day = /^DAILY-(\d{4}-\d{2}-\d{2})$/.exec(String(seed || ""));
  if (!day) return null;
  const weather = weatherOn(day[1]);
  const kind = weather?.kind || "fair";
  const event = weather?.event || null;
  const twist = twistOf(kind, event);
  return { date: day[1], kind, event, twist };
}

// A hole with the twist in it (a new object). `rng` places it. Returns null if it cannot be placed (the caller makes
// the hole again from its next try).
// `weather.support`: not the weather but the supporting cast (src/game/generator.js): the same ground, placed the same
// way, with no weather noted on the hole.
export function withTwist(hole, weather, rng) {
  if (!weather || !weather.twist) return weather ? { ...hole, weather: { kind: weather.kind, event: weather.event, twist: null } } : hole;
  const twist = weather.twist;
  const note = weather.support ? hole.weather : { kind: weather.kind, event: weather.event, twist };
  if (twist === "noWindmill") return { ...hole, obstacles: (hole.obstacles || []).filter((obs) => obs.type !== "windmill"), weather: note };
  const mechanisms = [...(hole.mechanisms || [])];
  if (twist === "fastGreen") {
    mechanisms.push({ kind: "surface", x: round2(hole.cup.x), z: round2(hole.cup.z), w: 3.6, d: 3.6, friction: 0.987 });
    return note ? { ...hole, mechanisms, weather: note } : { ...hole, mechanisms };
  }
  const line = routeLine(hole);
  if (line.length < 4) return null;
  // Spots along the route, from a third of the way to four fifths: clear of the tee, the cup, a pipe's ends, the
  // hero's band, the water and the planters.
  const ends = (hole.pipes || []).flatMap((p) => [p.in, p.out]);
  const near = (a, b, d) => (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z) < d * d;
  const inRect = (p, r, pad) => Math.abs(p.x - r.x) < r.w / 2 + pad && Math.abs(p.z - r.z) < r.d / 2 + pad;
  const free = (p, size) =>
    !near(p, hole.tee, 2.2) &&
    !near(p, hole.cup, 1.6 + size / 2) &&
    !ends.some((e) => near(p, e, 1.2 + size / 2)) &&
    !(hole.clear || []).some((r) => inRect(p, r, size / 2)) &&
    !(hole.water || []).some((r) => inRect(p, r, size / 2 + 0.2)) &&
    !(hole.blocks || []).some((r) => inRect(p, r, size / 2 + 0.2)) &&
    !mechanisms.some((m) => near(p, m, (m.r || Math.max(m.w || 0, m.d || 0) / 2 || 1) + size / 2 + 0.3));
  const spots = [];
  const start = 0.2 + rng() * 0.15;
  for (let k = 0; k < 16; k++) {
    const share = start + (0.88 - start) * (k / 15);
    const i = Math.min(line.length - 2, Math.floor(share * (line.length - 1)));
    spots.push({ p: line[i], q: line[i + 1] });
  }
  const order = spots.map((s, i) => ({ ...s, key: rng(), i })).sort((a, b) => a.key - b.key);
  const want = twist === "puddles" ? 2 : 1;
  let placed = 0;
  // Each spot is tried at the twist's own size, then a little smaller.
  const sizes = twist === "gust" ? [1.6] : twist === "ice" ? [2.4, 1.8] : [1.8, 1.4];
  for (const { p, q } of [...order, ...order]) {
    if (placed >= want) break;
    const size = sizes.find((s) => free(p, s));
    if (size === undefined) continue;
    if (twist === "gust") {
      // Across the line: the strip's long side square to the way the ball is going.
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const alongZ = dz * dz >= dx * dx;
      const s = rng() < 0.5 ? -1 : 1;
      mechanisms.push({ kind: "wind", x: round2(p.x), z: round2(p.z), w: alongZ ? 5.4 : 1.6, d: alongZ ? 1.6 : 5.4, drift: alongZ ? { x: round5(s * 0.02), z: 0 } : { x: 0, z: round5(s * 0.02) }, period: round2(3 + rng() * 0.6), share: 0.4, phase: round2(rng()) });
    } else if (twist === "ice") {
      mechanisms.push({ kind: "surface", x: round2(p.x), z: round2(p.z), w: size, d: size, friction: 0.99 });
    } else {
      // A puddle or a leaf pile: sticky ground.
      mechanisms.push({ kind: "surface", x: round2(p.x), z: round2(p.z), w: size, d: size, friction: 0.9 });
    }
    placed += 1;
  }
  if (!placed) return null;
  return note ? { ...hole, mechanisms, weather: note } : { ...hole, mechanisms };
}
