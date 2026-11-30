// Puttlandia's weather: one system for the whole nation, worked out from the (UTC) day. PURE.
//
// Like the holes and the Chronicle, the weather is a seed: every player gets the same sky on the same day,
// offline, with nothing stored. It is Puttlandia's own, not the real world's (a real forecast would need each
// player's location and would give every player a different town).
//
// MOSTLY FAIR, NEVER LONG GREY (owner, 2026-11-17). Each day's band (fine, soft or wet, BANDS below) follows from
// the day before, so bad weather never lasts: rain is one day and then fine, grey two days at most. Which kind
// within a band still comes from slowly varying noise (breezy spells, summer heat, autumn fog), weighted by the
// season the game already keeps (src/lib/world.js seasonFor): snow only in the frost, haze only in summer.
//
// WHIMSICAL DAYS are rare, a few a season, never two within a week: Rainbow Day (after rain), the Lost
// Windmill (never on Windmill Friday), Bubble Breeze (spring and summer) and the Leaf Parade (harvest).
//
// THE BALL OBEYS THE CROWN: weather never changes how anything plays. It is sky, light, fog, things falling,
// who is out, and what people say. Nothing here is read by src/game/physics.js.
import { createSeededRng } from "@/game/rng";
import { dayIndex, dayKeyOf as keyOf, seasonFor } from "@/lib/clock";

export const KINDS = ["fair", "overcast", "showers", "downpour", "fog", "breezy", "snow", "heat"];
export const EVENTS = ["rainbow", "lostWindmill", "bubbleBreeze", "leafParade"];

// How each kind of weather looks and what it does to the town. Colours are the sky's top and horizon, the
// fog's colour; `fog` scales how far the fog starts and ends (1 as on a fair day, less is thicker); `sun` and
// `fill` scale the sun and the sky light; `fall` is what falls ("rain", "snow" or null) and how much
// (`amount`, 0 to 1); `puddles`; `out` is the share of walkers who come out; `roams` scales how far they wander.
export const LOOKS = {
  fair: { top: "#9ED3F5", horizon: "#FFF4D6", fog: "#CFE6C8", fogScale: 1, sun: 1, fill: 1, fall: null, amount: 0, puddles: false, out: 1, roams: 1, wind: 0.3 },
  overcast: { top: "#B9C2CC", horizon: "#DDE1E5", fog: "#CDD3D8", fogScale: 0.85, sun: 0.5, fill: 0.92, fall: null, amount: 0, puddles: false, out: 0.9, roams: 1, wind: 0.4 },
  showers: { top: "#9FB0C2", horizon: "#C8D1DA", fog: "#B9C4CE", fogScale: 0.7, sun: 0.38, fill: 0.86, fall: "rain", amount: 0.45, puddles: true, out: 0.6, roams: 0.8, wind: 0.5 },
  downpour: { top: "#7E8FA3", horizon: "#AEB9C5", fog: "#A3AFBB", fogScale: 0.55, sun: 0.25, fill: 0.8, fall: "rain", amount: 1, puddles: true, out: 0.4, roams: 0.6, wind: 0.6 },
  fog: { top: "#D2D6DA", horizon: "#E3E6E9", fog: "#DADDE0", fogScale: 0.3, sun: 0.35, fill: 0.95, fall: null, amount: 0, puddles: false, out: 0.8, roams: 0.7, wind: 0.1 },
  breezy: { top: "#A9D8F5", horizon: "#F4F7E8", fog: "#CFE6C8", fogScale: 1, sun: 0.95, fill: 1, fall: null, amount: 0, puddles: false, out: 1, roams: 1.1, wind: 1 },
  snow: { top: "#C9D4DE", horizon: "#EEF2F5", fog: "#E4E9EE", fogScale: 0.6, sun: 0.6, fill: 1.05, fall: "snow", amount: 0.6, puddles: false, out: 0.75, roams: 0.8, wind: 0.3 },
  heat: { top: "#A7CDE8", horizon: "#F6E3B4", fog: "#EADBB6", fogScale: 0.8, sun: 1.2, fill: 1.05, fall: null, amount: 0, puddles: false, out: 1, roams: 0.45, wind: 0.1 },
};

// What each whimsical day adds: `rainbow`, `bubbles`, `leaves`, `noWindmill` (the windmill is gone for the day
// and a sign stands in its place). Each sits on a kind of weather (`kind`).
export const EVENT_LOOKS = {
  rainbow: { kind: "fair", rainbow: true },
  lostWindmill: { kind: "fog", noWindmill: true },
  bubbleBreeze: { kind: "breezy", bubbles: true },
  leafParade: { kind: "breezy", leaves: true },
};

// How often each whimsical day is picked when more than one could happen (Rainbow Day has its own chance, below;
// the Lost Windmill is weighted up within the few stretches it may come in).
export const EVENT_WEIGHTS = { rainbow: 3, lostWindmill: 4, bubbleBreeze: 2, leafParade: 3 };

// About three whimsical days in a season of ninety, before the rules below rule some out.
export const WHIMSY_CHANCE = 0.045;
// No two whimsical days within this many days of each other.
export const WHIMSY_GAP = 7;

const DAY_MS = 86400000;
function unit(salt, i) {
  return createSeededRng(`weather|${salt}|${i}`)();
}
// Value noise over days: a fresh value every `period` days, eased between, so weather comes in spells.
function smooth(day, salt, period) {
  const t = day / period;
  const i = Math.floor(t);
  const f = t - i;
  const e = f * f * (3 - 2 * f);
  return unit(salt, i) * (1 - e) + unit(salt, i + 1) * e;
}

// BANDS (owner, 2026-11-17: "people don't really putt putt in bad weather"). Every kind sits in a band: fine
// (fair, breezy, heat), soft (overcast, fog) or wet (showers, downpour, snow). About three days in five are fine,
// one in four soft, fewer than one in six wet, and the bands keep to rules over runs of days:
// - a wet day is never followed by another wet day: the day after rain is always fine;
// - never more than two soft days in a row;
// - a downpour at most twice in a four-week stretch.
// So there is something in the sky most days, and bad weather never lasts.
export const BAND_OF = { fair: "fine", breezy: "fine", heat: "fine", overcast: "soft", fog: "soft", showers: "wet", downpour: "wet", snow: "wet" };
export const MAX_SOFT_RUN = 2;
export const MAX_DOWNPOURS = 2; // in a stretch of STRETCH days
// The days are worked out in stretches of four weeks, each from its first day, which is always fine; so any day
// is found from at most this many days before it, and nothing is stored.
export const STRETCH = 28;

// How likely each band is tomorrow, from today's band, by season: [fine, soft, wet]. A wet day always goes to fine.
const NEXT = {
  frost: { fine: [0.5, 0.34, 0.16], soft: [0.4, 0.34, 0.26] },
  blossom: { fine: [0.55, 0.29, 0.16], soft: [0.45, 0.3, 0.25] },
  summer: { fine: [0.64, 0.24, 0.12], soft: [0.5, 0.26, 0.24] },
  harvest: { fine: [0.52, 0.32, 0.16], soft: [0.42, 0.33, 0.25] },
};

const seasonOf = (d) => seasonFor(new Date(d * DAY_MS + DAY_MS / 2)).key;

// The kind within a band on day `d`: slow noise still decides breezy spells, summer's heat and the fog's season.
function kindIn(band, d, season, pours) {
  if (band === "fine") {
    if (season === "summer" && smooth(d, "heat", 4) > 0.62) return "heat";
    if (smooth(d, "wind", 3) > (season === "harvest" ? 0.58 : 0.66)) return "breezy";
    return "fair";
  }
  if (band === "soft") {
    const fog = smooth(d, "fog", 4);
    return fog > (season === "harvest" || season === "frost" ? 0.55 : 0.75) ? "fog" : "overcast";
  }
  if (season === "frost") return "snow";
  return pours < MAX_DOWNPOURS && unit("pour", d) < (season === "summer" ? 0.4 : 0.3) ? "downpour" : "showers";
}

function candidate(d) {
  return unit("whimsy", d) < WHIMSY_CHANCE;
}

// Rainbow Day has its own chance on the day after rain (about one rainy day in eight), since rain is now rare
// enough that a random whimsical day almost never lands on one (owner, 2026-11-17).
export const RAINBOW_CHANCE = 0.125;
// The Lost Windmill is a rare surprise, about twice a year: only in one four-week stretch in three, once in it at
// most, and never on Windmill Friday (owner, 2026-11-17).
export const WINDMILL_EVERY = 3;

// Which whimsical day falls on day `d`, given yesterday's kind, the soft days up to yesterday, the last
// whimsical day before it (`lastEvent`, a day number) and whether this stretch has had its Lost Windmill.
function eventOn(d, yesterday, softRun, lastEvent, windmillDone) {
  if (d - lastEvent < WHIMSY_GAP) return null;
  if (BAND_OF[yesterday] === "wet" && unit("rainbow", d) < RAINBOW_CHANCE) return "rainbow";
  if (!candidate(d)) return null;
  const season = seasonOf(d);
  const friday = new Date(d * DAY_MS).getUTCDay() === 5;
  const windmillStretch = Math.floor(d / STRETCH) % WINDMILL_EVERY === 1;
  const eligible = EVENTS.filter((event) => {
    if (event === "rainbow") return false;
    // The Lost Windmill's fog counts as a soft day, so it keeps the soft days' rules: never the day after rain,
    // never a third grey day.
    if (event === "lostWindmill") return windmillStretch && !windmillDone && !friday && softRun < MAX_SOFT_RUN && BAND_OF[yesterday] !== "wet";
    if (event === "bubbleBreeze") return season === "blossom" || season === "summer";
    if (event === "leafParade") return season === "harvest";
    return false;
  });
  if (!eligible.length) return null;
  const weights = eligible.map((event) => EVENT_WEIGHTS[event]);
  let roll = unit("whimsy-pick", d) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < eligible.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
}

// The days of the stretch that holds day `first`, from its first day up to day `d`: { kind, event, lastEvent }.
// `lastEvent` going in is the last whimsical day of the stretch before (or far in the past).
function run(first, d, lastEventBefore) {
  let kind = "fair";
  let event = null;
  let softRun = 0;
  let pours = 0;
  let lastEvent = lastEventBefore;
  let windmillDone = false;
  for (let day = first; day <= d; day += 1) {
    const season = seasonOf(day);
    if (day === first) {
      // Each stretch opens on a fine day, so the band rules never have to look across two stretches.
      kind = kindIn("fine", day, season, 0);
      event = null;
    } else {
      event = eventOn(day, kind, softRun, lastEvent, windmillDone);
      if (event) {
        kind = EVENT_LOOKS[event].kind;
        lastEvent = day;
        if (event === "lostWindmill") windmillDone = true;
      } else {
        const band = BAND_OF[kind];
        let next = "fine";
        if (band !== "wet") {
          const [f, s] = NEXT[season][band];
          const roll = unit("band", day);
          next = roll < f ? "fine" : roll < f + s ? "soft" : "wet";
          if (next === "soft" && softRun >= MAX_SOFT_RUN) next = "fine";
        }
        kind = kindIn(next, day, season, pours);
      }
    }
    softRun = BAND_OF[kind] === "soft" ? softRun + 1 : 0;
    if (kind === "downpour") pours += 1;
  }
  return { kind, event, lastEvent };
}

// Day `d`'s { kind, event }. The whimsical days' gap is kept across stretches: the stretch before is run once
// (from far in the past), which is exact for its last week, the only part the gap can reach.
function dayOn(d) {
  const first = Math.floor(d / STRETCH) * STRETCH;
  const before = run(first - STRETCH, first - 1, -Infinity).lastEvent;
  const { kind, event } = run(first, d, before);
  return { kind, event };
}

// The weather on a day ("YYYY-MM-DD"): { day, kind, event, season, look }. `look` is LOOKS[kind] with the
// whimsical day's extras (EVENT_LOOKS) on top.
export function weatherOn(key) {
  const d = dayIndex(key);
  const { kind, event } = dayOn(d);
  const season = seasonOf(d);
  return { day: key, kind, event, season, look: { ...LOOKS[kind], ...(event ? EVENT_LOOKS[event] : {}), kind } };
}

// The weather `n` days after a day (for "tomorrow").
export function weatherAfter(key, n = 1) {
  return weatherOn(keyOf(dayIndex(key) + n));
}

// Where the day's weather system is over the world map, as a fraction of the way through the (UTC) day:
// the system drifts west to east across the hub, so Puttington sits under it all day and the provinces see it
// come and go. Returns { x, z } in map units relative to the hub, and `radius`, for a map of `size`.
export function frontAt(key, fraction, size) {
  const heading = unit("front", dayIndex(key)) * 0.6 - 0.3;
  const sweep = (Math.max(0, Math.min(1, fraction)) - 0.5) * size * 0.9;
  return { x: Math.cos(heading) * sweep, z: Math.sin(heading) * sweep, radius: size * 0.55 };
}

// The string key (src/lib/strings.js) that names a day's weather in the town's top bar.
export function weatherLabel(weather) {
  const name = weather.event || weather.kind;
  return `weather${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

