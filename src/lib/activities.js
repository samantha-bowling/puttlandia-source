import { useMemo, useSyncExternalStore } from "react";

// Outstanding activities: one small model that every layer of the game shares (the main game today, the RPG
// layer to come). An activity is something a player has yet to do, at a place:
//
//   { id, source, place, kind? }
//     id      unique within its source, e.g. "post-challenges"
//     source  the layer that owns it, e.g. "main" or "rpg". Each source replaces only its own activities.
//     place   the building it waits at, by the building's id in src/game/town-layout.js ("records", "post"...).
//             A layer-neutral target: anything that draws a building by that id can show the cue.
//     kind    optional free label for the layer's own use
//
// Lifecycle: a layer calls setActivities(source, list) whenever what is outstanding changes (completing
// something is just leaving it out of the next list), or clearActivity(source, id) to dismiss one. The cue
// goes to one of the places with at least one activity (`cuedPlace`), and every such place shows a badge.
// Kept in memory only: each layer derives its activities from its own saved progress.

let activities = [];
const dismissed = new Set(); // "source:id" of activities the player has waved away
const listeners = new Set();

function publish(next) {
  activities = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Replace every activity of one source with `list`.
export function setActivities(source, list) {
  const incoming = (list || []).filter((entry) => entry && entry.id && entry.place);
  // A dismissed activity stays hidden until it is no longer outstanding; if it comes back later, it shows again.
  const ids = new Set(incoming.map((entry) => `${source}:${entry.id}`));
  dismissed.forEach((key) => key.startsWith(`${source}:`) && !ids.has(key) && dismissed.delete(key));
  const mine = incoming.filter((entry) => !dismissed.has(`${source}:${entry.id}`)).map((entry) => ({ ...entry, source }));
  const others = activities.filter((entry) => entry.source !== source);
  const same = mine.length === activities.length - others.length && mine.every((entry, i) => activities.filter((a) => a.source === source)[i]?.id === entry.id && activities.filter((a) => a.source === source)[i]?.place === entry.place);
  if (!same) publish([...others, ...mine]);
}

// The player's "not now": hides every activity at a place until it is done and comes round again.
export function dismissPlace(place) {
  activities.filter((entry) => entry.place === place).forEach((entry) => dismissed.add(`${entry.source}:${entry.id}`));
  publish(activities.filter((entry) => entry.place !== place));
}

// Dismiss one activity.
export function clearActivity(source, id) {
  if (activities.some((entry) => entry.source === source && entry.id === id)) {
    publish(activities.filter((entry) => !(entry.source === source && entry.id === id)));
  }
}

// The places with something outstanding, from any list of activities. PURE.
export function outstandingPlaces(list) {
  return new Set((list || []).map((entry) => entry.place));
}

// The one place the arrow points at: the most useful thing to do next. Waving it away (dismissPlace) moves it on to
// the next place on the list. A place from a later layer, not on this list, comes after these. PURE.
const CUE_ORDER = ["booth", "records", "post", "clubhouse", "gazette"];
export function cuedPlace(places) {
  const list = [...(places || [])];
  return CUE_ORDER.find((place) => list.includes(place)) || list[0] || null;
}

export const getActivities = () => activities;

// The server's answer: one array, so React sees the same snapshot each time.
const NO_ACTIVITIES = Object.freeze([]);

export function useActivities() {
  return useSyncExternalStore(subscribe, getActivities, () => NO_ACTIVITIES);
}

// The set of places to put the cue on.
export function useOutstandingPlaces() {
  const list = useActivities();
  return useMemo(() => outstandingPlaces(list), [list]);
}