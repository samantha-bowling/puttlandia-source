import { createSeededRng } from "@/game/rng";
import { weatherOn } from "@/weather/weather";

// Windmill Canton: Counting the Turns (docs/design/m3b-customs.md 3; milestone 3, step 3.8b). PURE.
//
// The great mill turns at the day's wind. Each sail past the peg is a quarter of a Canton minute, and the player marks
// it with a tally; Rub out takes the last one back. The wind is dealt by the day (`CUSTOM-windmill-canton-<day>`) and
// leaned by the weather: steady stretches, gusts (the sails race), a lull (they crawl, and once a sail stops just short
// of the peg and may or may not go over), and a pigeon who rides round once (it is not a sail). After 75 seconds,
// "Time": the tallies become the time of day, Canton fashion.
//
// Not a reflex test: only the number of marks is compared with the passes, never when they were made, so a slow tap
// is never wrong; only extra marks are.

export const PROVINCE = "windmill-canton";
export const LENGTH = 75; // seconds of counting
export const PIGEON_WINDOW = 0.6; // seconds either side of the pigeon's pass that a mark is "on the pigeon"
const PIGEON_CLEAR = 0.95; // no sail passes this close to the pigeon
// The last sail passes at least this long before "Time", so its mark is never too late.
const LAST_GRACE = 1.2;

// The day's wind, by name (string keys `turnWind_<id>`). The seconds between passes in a steady stretch.
export const WINDS = Object.freeze({ gentle: 2.0, steady: 1.6, brisk: 1.3 });
const GUST_GAP = 0.55; // a gust: passes this close together
const GUST_PASSES = 4;
const LULL_LENGTH = 9; // seconds
const LULL_SLOW = 1.9; // a lull's gap, times the day's

// The day's wind: { day, wind, weather, passes: [seconds], gusts: [start], lull: { from, to }, tease: { at, over },
// pigeon: seconds }. `passes` are the moments a sail goes past the peg, in order, all within LENGTH.
export function deal(day, { weather = null } = {}) {
  const rng = createSeededRng(`CUSTOM-${PROVINCE}-${day}`);
  const kind = weather || safeWeather(day);
  const names = Object.keys(WINDS);
  // The weather leans the wind: breezy days are brisk and gusty, snow slows the sails.
  let wind = names[Math.floor(rng() * names.length) % names.length];
  if (kind === "breezy") wind = "brisk";
  let gap = WINDS[wind] * (kind === "snow" ? 1.25 : 1);
  const gustCount = kind === "breezy" ? 2 : 1;
  // Where things happen: the lull in the middle third or so, gusts away from it, the pigeon in a steady stretch.
  const lullFrom = 22 + Math.floor(rng() * 24);
  const lull = { from: lullFrom, to: lullFrom + LULL_LENGTH };
  const gusts = [];
  for (let i = 0; i < gustCount; i++) {
    let at = 6 + Math.floor(rng() * 60);
    if (at + 3 > lull.from && at < lull.to + 1) at = at < lull.from ? Math.max(4, lull.from - 6) : Math.min(LENGTH - 6, lull.to + 3);
    if (!gusts.some((g) => Math.abs(g - at) < 6)) gusts.push(at);
  }
  gusts.sort((a, b) => a - b);
  const teaseOver = rng() < 0.5;
  // The pigeon's moment: in a steady stretch, away from the gusts and the lull.
  const calm = [];
  for (let x = 10; x < LENGTH - 8; x++) if (!(x > lull.from - 3 && x < lull.to + 2) && !gusts.some((g) => x > g - 3 && x < g + 5)) calm.push(x);
  const pigeonTarget = calm.length ? calm[Math.floor(rng() * calm.length) % calm.length] + 0.5 : 12;
  let pigeon = null;
  // Walk the clock, laying passes.
  const passes = [];
  let t = 1.2 + rng() * 0.6;
  let tease = null;
  const inGust = (x) => gusts.find((g) => x >= g && x < g + GUST_PASSES * GUST_GAP + 0.01);
  while (t < LENGTH) {
    const gust = inGust(t);
    if (gust !== undefined) {
      for (let k = 0; k < GUST_PASSES && t < LENGTH; k++) {
        passes.push(round(t));
        t += GUST_GAP;
      }
      t += gap * 0.6;
      continue;
    }
    if (t >= lull.from && t < lull.to) {
      // The tease: the lull's second pass stops short of the peg, creaking, then goes over (or doesn't).
      const slow = gap * LULL_SLOW;
      const inLull = passes.filter((x) => x >= lull.from).length;
      if (!tease && inLull === 1) {
        tease = { at: round(t), over: teaseOver };
        if (teaseOver) passes.push(round(t + 1.4));
        t += slow + 1.4;
        continue;
      }
      passes.push(round(t));
      t += slow;
      continue;
    }
    // The pigeon rides past the peg between two sails, with a clear second either side of it.
    if (pigeon == null && t >= pigeonTarget - PIGEON_CLEAR) {
      pigeon = round(Math.max(pigeonTarget, (passes[passes.length - 1] || 0) + PIGEON_CLEAR));
      t = Math.max(t, pigeon + PIGEON_CLEAR);
      continue;
    }
    passes.push(round(t));
    t += gap * (0.92 + rng() * 0.16);
  }
  return { day, wind, weather: kind, passes: passes.filter((x) => x < LENGTH - LAST_GRACE), gusts, lull, tease, pigeon: pigeon ?? round(pigeonTarget) };
}

function safeWeather(day) {
  try {
    return weatherOn(day).kind;
  } catch {
    return "fair";
  }
}

const round = (x) => Math.round(x * 100) / 100;

// The truth: how many sails went past the peg.
export const truthOf = (dealt) => dealt.passes.length;

// Passes that have happened by `t` seconds (for drawing the sails and ringing the bell).
export const passesBy = (dealt, t) => dealt.passes.filter((x) => x <= t).length;

// A count in progress: the marks kept (their times) and whether the rubber was used.
export const emptyCount = () => ({ marks: [], rubbed: false });
export const withMark = (count, t) => ({ ...count, marks: [...count.marks, round(t)] });
export const withRubOut = (count) => (count.marks.length ? { marks: count.marks.slice(0, -1), rubbed: true } : count);

// A mark counts for the pass it follows until the next pass (a little early is fine too); a mark whose pass already
// has one, or that comes before any pass, is extra. Returns the extra marks' times.
const EARLY = 0.3;
export function extraMarks(dealt, count) {
  const claimed = new Set();
  const extra = [];
  for (const t of [...count.marks].sort((a, b) => a - b)) {
    const i = dealt.passes.filter((x) => x <= t + EARLY).length - 1;
    if (i >= 0 && !claimed.has(i)) claimed.add(i);
    else extra.push(t);
  }
  return extra;
}

// How it went (m3b 3.5), first that fits: an outcome id.
export function outcomeOf(dealt, count) {
  const truth = truthOf(dealt);
  const marks = count.marks.length;
  // The pigeon counted: a mark in its window that is left over once every sail has its mark (review, 3.8), so a slow
  // tap for the sail before it never counts as the pigeon.
  const onPigeon = extraMarks(dealt, count).some((t) => Math.abs(t - dealt.pigeon) <= PIGEON_WINDOW);
  if (onPigeon && marks > truth) return "pigeon";
  if (marks === truth && count.rubbed) return "honest";
  if (marks === truth) return "toTheTurn";
  if (Math.abs(marks - truth) <= 2) return "nearEnough";
  return marks > truth ? "generous" : "leisurely";
}

// The bell the time is told from, by the local hour: string keys `turnBell_<id>`.
export function bellOf(hour) {
  if (hour >= 5 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "noon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

// The called time: tallies as Canton minutes and quarters. { minutes, quarter (0 to 3), bell }.
export const calledTime = (marks, hour) => ({ minutes: Math.floor(marks / 4), quarter: marks % 4, bell: bellOf(hour) });

// The Turn Counter's turns, "four million and twelve", plus the player's own (m3b 3.6).
export const COUNTER_TURNS = 4000012;
