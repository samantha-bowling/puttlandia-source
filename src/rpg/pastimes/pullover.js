// Pulling over (docs/rpg-design.md 8; reconciliation O2, built beside passenger rides; the boards "Rides and pulling
// over, on milestone 3's car", 2026-11-17). PURE: the key and the moment are src/rpg/ui/PullOver.jsx.
//
// Any car can stop anywhere on the map for a quiet moment: once it has stood still for a few seconds on the open road,
// away from a stop, a gate or an errand, "Pull over" is offered. The moment is a line from the hour and the weather,
// and, with a companion along, what it does (a gesture, never words: companions do not speak). Nothing to win.
// The camper's trait: in the camper, a quiet moment counts as the day's care for the companion along (a
// `companion.cared` fact, once a day; Bond counts the day). Nothing is stored: the Ledger keeps the day.

import { hashString } from "@/game/rng";
import { BAND_OF } from "@/weather/weather";

export const STILL_SECONDS = 3;
export const STILL_SPEED = 0.3;
export const CAMPER = "camper";
export const QUIET = "quiet";
// How many lines each kind has in strings.js: pullLine_<time>_<band>_<i>, pullPet_<band>_<i>, pullCamper_<band>.
export const LINES = 2;
export const PET_LINES = 3;

// The weather's band for the words: fine, soft (overcast, fog) or wet (rain, snow).
export const bandOf = (kind) => BAND_OF[kind] || "fine";

// Whether the key is offered: still for long enough, on the open road (nothing near), driven by hand.
export function mayPullOver({ stillFor = 0, near = null, auto = false, busy = false }) {
  return !busy && !auto && !near && stillFor >= STILL_SECONDS;
}

// The moment's words: { line, pet?, camper? } as string keys, chosen from the day, the hour and how many times today.
//   time     "morning" | "afternoon" | "evening" | "night"
//   kind     the weather's kind
//   n        how many moments today (each one a different line where there is one)
//   companion  the companion along, or null; car the car driven
export function momentOf({ day, time, kind, n = 0, companion = null, car = null }) {
  const band = bandOf(kind);
  const pick = (salt, count) => (hashString(`pull|${day}|${salt}`) + n) % count;
  const out = { band, line: `pullLine_${time}_${band}_${pick("line", LINES) + 1}` };
  if (companion) out.pet = `pullPet_${band}_${pick("pet", PET_LINES) + 1}`;
  if (car === CAMPER) out.camper = `pullCamper_${band}`;
  return out;
}

// The camper's care: the fact to report, or null (not the camper, no companion along, or already counted today).
export function camperCare({ car, companion, caredToday = false }) {
  if (car !== CAMPER || !companion || caredToday) return null;
  return { kind: "companion.cared", data: { companion, how: QUIET, choice: QUIET, loved: false } };
}
