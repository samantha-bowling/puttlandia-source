// A short buzz under the player's thumb: a putt, a ball picked up, pulling up at a hole. One helper for the
// map, the holes and the town, so the Vibration setting covers them all.
//
// Only phones and tablets (a touch screen) with the Vibration API buzz. iPhone Safari has none, so there the
// setting is not even shown (`canVibrate`). A buzz is decoration: anything that goes wrong is ignored.
import { getSettings } from "@/lib/settings";
import { rumblePad } from "@/game/gamepad";

export function canVibrate() {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

// `pattern`: milliseconds, or [on, off, on, ...]. Keep them short: 4 to 30 ms reads as a tap, not an alarm.
// A controller in use rumbles too (src/game/gamepad.js), under the same setting.
export function buzz(pattern) {
  if (!getSettings().vibration) return;
  rumblePad(pattern);
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Not allowed here (a cross-origin frame, a page without a user gesture yet): no buzz.
  }
}

// The game's buzzes, so they feel the same everywhere.
export const BUZZ = Object.freeze({
  tick: 6, // power passing a quarter
  full: 14, // full power
  putt: 16,
  ball: 8,
  golden: 24,
  arrive: 12,
  cup: [18, 50, 28],
  // Ministry Permits, each defined once for every milestone (docs/design/reconciliation.md 4.8). APPEND ONLY.
  // Step 3.4's paperwork:
  tear: [6, 30, 6],
  stamp: 22,
  ratchet: [8, 40, 8, 40, 8],
  snip: 14,
  bow: [10, 60, 18],
  // Step 3.8's customs:
  fork: 8,
  pin: [14, 40, 20],
  tally: 6,
  gate: [10, 30, 10],
  step: 4,
  cow: [8, 60, 8],
  // Milestone 5's pastimes:
  nibble: 6,
  pull: [10, 40, 30],
  shutter: 8,
  frank: 18,
  click: 6,
  flag: 16,
  rosette: [14, 30, 14],
  // Milestone 6's companions and conversations:
  reply: 6,
  crimp: [10, 30, 6],
  seal: [12, 40, 18],
  bell: 14,
  slide: [8, 30, 8],
  tag: 6,
  // Milestone 7's Compendium: a volume shelved, the gilt line painted on.
  shelve: 18,
  gilt: [6, 60, 6],
  // The garden (docs/home.md 9): a piece set down in Arrange, and one picked up.
  plonk: 12,
  lift: 5,
});
