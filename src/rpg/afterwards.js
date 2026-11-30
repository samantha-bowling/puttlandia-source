// After Volume One (docs/design/m4-volume-one.md 8): what changes for a player who has filed the Census. Worked out
// from the finale's mark (`volume-one:filed`) and the day the finale was done, never stored. PURE.
//   - The Crown's Letters of Appointment wait at the Post Office until filed (id APPOINTMENT_ID, in the read list).
//   - The passport's data page gains its appointment line.
//   - Peregrine writes once, seven days after the finale, and never again (PEREGRINE_LETTER).
//   - Peregrine at home by the rocket, for this player only: his bicycle, his lamp and his letterbox stand at the rocket's
//     pedestal, and the rocket's card gives one of his lines, picked by the day.
import { hashString } from "@/game/rng";
import { hasStory } from "@/lib/ledger";
import { dayNumber } from "@/rpg/ledger";
import { isPlaying } from "@/rpg/runtime";
import { QUESTS, VOLUME_ONE } from "@/rpg/quests/data";
import { align, isOpen } from "@/rpg/quests/engine";

export const APPOINTMENT_ID = "appointment:volume-one";
export const PEREGRINE_LETTER = "peregrine:home";
export const PEREGRINE_WRITES_AFTER = 7;
// How long his letter stays on the pile once read (a letter waits a fortnight, as every letter does).
export const PEREGRINE_KEPT_DAYS = 14;
export const HOME_LINES = Object.freeze(["pereHome1", "pereHome2", "pereHome3", "pereHome4", "pereHome5"]);

// Whether this player has filed the Census (and is the Enumerator of the Realm).
export function isEnumerator(state) {
  return isPlaying(state) && Boolean(state?.ledger) && hasStory(state.ledger, VOLUME_ONE.filed);
}

// The Letters of Appointment, waiting until filed.
export function appointmentWaiting(state) {
  return isEnumerator(state) && !(state.read || []).includes(APPOINTMENT_ID);
}

// The day the finale was done ("YYYY-MM-DD"), or null.
export function finaleDay(state) {
  const day = state?.quests?.[VOLUME_ONE.finale]?.done;
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

// Peregrine's one letter, for the Post Office's pile (setLetterSource's shape): from seven days after the finale, and
// gone a fortnight after it arrived once it has been read. Never a second.
export function peregrineLetters(state, today) {
  if (!isEnumerator(state)) return [];
  const done = finaleDay(state);
  if (!done) return [];
  let arrives;
  let now;
  try {
    arrives = dayNumber(done) + PEREGRINE_WRITES_AFTER;
    now = dayNumber(today);
  } catch {
    return [];
  }
  if (now < arrives) return [];
  const read = (state.read || []).includes(PEREGRINE_LETTER);
  if (read && now > arrives + PEREGRINE_KEPT_DAYS) return [];
  const day = arrivalDay(done);
  return [{ id: PEREGRINE_LETTER, day, from: "peregrine", nameKey: "speakerPeregrine", key: "pereLetter" }];
}

function arrivalDay(done) {
  const d = new Date(`${done}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + PEREGRINE_WRITES_AFTER);
  return d.toISOString().slice(0, 10);
}

// Peregrine's line at the rocket today: one of five, by the day, the same all day.
export function homeLine(day) {
  return HOME_LINES[hashString(`peregrine|home|${day}`) % HOME_LINES.length];
}

// What stands at the rocket for this player (src/lib/placed.js's shape): nothing until the Census is filed. Polyfork's
// city bicycle (the spare from the Gate, leaned by the pedestal), a camping lantern lit by his door, and his letterbox.
export const ROCKET_SOURCE = "rpg-peregrine";
export const ROCKET_TAP = "pere-rocket";
export function rocketPlaced(state) {
  if (!isEnumerator(state)) return [];
  return [
    { id: ROCKET_TAP, place: "puttington", spot: "rocket", nudge: 1, asset: "city-bicycle-5b67d1", height: 1.05, tap: true, params: { color: "#2A3F8F" } },
    { id: "pere-lamp", place: "puttington", spot: "rocket", nudge: 2, asset: "camping-lantern-21d14b", height: 0.36, tap: true, params: { color: "#FFC533" } },
    { id: "pere-letterbox", place: "puttington", spot: "rocket", nudge: 3, asset: "mailbox-8e36e8", height: 1.1, tap: true, params: { color: "#5B8DEF" } },
  ];
}

// The Welcome Gate as this player sees it (src/lib/border-view.js): Peregrine and his mended bicycle stand at the gate
// while the finale's `gate` and `home` steps are open; once the Census is filed, the spare has gone to the rocket too.
const FINALE = QUESTS.find((quest) => quest.id === VOLUME_ONE.finale);
const AT_GATE = new Set(["gate", "home"]);
export function gateViewOf(state) {
  if (!isPlaying(state)) return {};
  if (isEnumerator(state)) return { spare: false, peregrine: false };
  const entry = align(state?.quests?.[VOLUME_ONE.finale], FINALE);
  const step = isOpen(entry) ? FINALE?.steps?.[entry.s]?.id : null;
  return AT_GATE.has(step) ? { peregrine: true } : {};
}
