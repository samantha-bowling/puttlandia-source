import { shopIsOpen } from "@/economy/config";

// Going straight in (a second tap on a sign, or a row of the town directory) skips a business's dialog where it would
// only be a door to one screen (mobile sweep #14: the Garage was sign, then "Go in", then "Into the Garage"). Walking up
// still opens the dialog, with its keeper's greeting. The dialog stays whenever something waits there: a layer's scene
// at the building (`scene`) or an activity there (`waiting`, the pink dot). The Pro Shop goes straight in only once it
// trades; before that its dialog carries the note about coins.
export const EXPRESS = Object.freeze({
  garage: () => "/garage",
  proshop: (day) => (shopIsOpen(day) ? "/shop" : null),
});

// Businesses whose dialog is only a door even when walked up to go straight in on arrival too (owner, 2026-11-22): the
// Pro Shop once it trades (its dialog was one "Prize counter" button to the counter, which already greets the player
// and shows what they wear), and the Garage (its dialog was the car driven and "Into the Garage", all of which the
// Garage shows). The same exceptions hold: a scene or a waiting activity keeps the dialog.
export const STRAIGHT_IN_ON_ARRIVAL = Object.freeze(["proshop", "garage"]);
export function walksStraightIn(id) {
  return STRAIGHT_IN_ON_ARRIVAL.includes(id);
}

// The screen to go straight to for building `id`, or null for its dialog. PURE.
export function expressTo(id, { day, scene = false, waiting = false } = {}) {
  if (scene || waiting) return null;
  return EXPRESS[id]?.(day) || null;
}
