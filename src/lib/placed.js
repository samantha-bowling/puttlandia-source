import { useMemo, useSyncExternalStore } from "react";

// Placed things: props a layer stands out in the world for days, like the town's activities cues
// (src/lib/activities.js). Gnomes in a hedge, the fishing float, a sign. Built with Ministry Permits milestone 5's
// step 0 (docs/design/m5-pastimes.md H1); the town and district engines draw them, the map's turn comes with
// Hazard's Waters.
//
//   { id, place, spot, nudge?, asset?, params?, height?, tap?, glint?, dip? }
//     id      unique within its source
//     place   "puttington" or a province id ("map" is kept for Hazard's Waters)
//     spot    a story-places spot id in that place (src/lib/story-places.js)
//     nudge   0 to 7, a small step round the spot so two things at one spot do not stand inside each other
//     asset   a Polyfork model id; without one, or until it loads, a stand-in from primitives
//     params  { color, scale, turn, offset: [side, back] in metres, for things bigger than a nudge } for the stand-in and the model;
//             `hung: { span, at, sag }` hangs bunting between two posts as the town's own is hung (src/game/fit-model.js),
//             with `flags` its stand-in's colours; `shape: "post"` a pole and a globe for the stand-in; in Puttington,
//             `xz: [x, z]` stands it exactly there (metres from the fountain), for things laid out along the Big Loop
//             (milestone 8's race day, src/rpg/lens/race-day.js)
//     height  the thing's height in world units, for the stand-in and the tap target (default 0.5)
//     tap     true: the player can tap it, and the route hears `onPlacedTap(id, source)`
//     glint   a distance: closer than this, the thing sparkles now and then
//     dip     a counter: each time it changes, the thing dips once (a float going under)
//     finish  { decal, trim, band }: a car's Finish drawn on its model (src/lib/garage.js finishedCar's looks)
//     figure  { id, params }: a person rather than a prop, a citizen body from the pool (src/game/citizens.js), posed
//             and breathing like the town's own people; `asset` is then not used (milestone 7's champions)
//     stands  a person's key ("keeper:garage", "walker:hiker"): this thing is that person standing here for a while
//             (a `figure` of them). Where the scene has them in person, it brings them here instead and hides the
//             figure; where it does not (left out on a phone, kept in by the weather), the figure stands in
//     crop    a plant's vegetables, as src/game/crop-dress.js cropOf gives them (with `plate`, laid on a show plate):
//             dressed on the model before it is fitted (the Produce Show's tables)
//     clears  ids of Puttington's village pieces marked `aside` (src/game/town-layout.js) that stand down while this
//             thing stands: the car show's weekend clears the Green's playground for the row (owner, 2026-11-23)
//
// Lifecycle: a layer calls setPlaced(source, list) whenever its things change (removing one is leaving it out).
// Each source replaces only its own. Kept in memory only: each layer derives its list from its saved progress.

let placed = [];
const listeners = new Set();
const tapListeners = new Set();

function publish(next) {
  placed = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const KEYS = ["id", "place", "spot", "nudge", "asset", "height", "tap", "glint", "dip", "stands"];

function clean(entry, source) {
  const out = { source, id: String(entry.id), place: String(entry.place), spot: String(entry.spot) };
  out.nudge = Number.isInteger(entry.nudge) ? ((entry.nudge % 8) + 8) % 8 : 0;
  if (entry.asset) out.asset = String(entry.asset);
  if (entry.params && typeof entry.params === "object") out.params = { ...entry.params };
  out.height = Number.isFinite(entry.height) && entry.height > 0 ? entry.height : 0.5;
  out.tap = Boolean(entry.tap);
  if (Number.isFinite(entry.glint) && entry.glint > 0) out.glint = entry.glint;
  out.dip = Number.isFinite(entry.dip) ? entry.dip : 0;
  if (entry.figure && typeof entry.figure === "object" && typeof entry.figure.id === "string" && /^[a-z0-9-]{3,80}$/.test(entry.figure.id)) {
    out.figure = { id: entry.figure.id, ...(entry.figure.params && typeof entry.figure.params === "object" ? { params: { ...entry.figure.params } } : {}) };
  }
  if (entry.finish && typeof entry.finish === "object") out.finish = { decal: entry.finish.decal || null, trim: entry.finish.trim || null, band: Array.isArray(entry.finish.band) ? [...entry.finish.band] : null };
  if (entry.crop && typeof entry.crop === "object") out.crop = JSON.parse(JSON.stringify(entry.crop));
  if (typeof entry.stands === "string" && /^[a-z0-9:_-]{1,80}$/.test(entry.stands)) out.stands = entry.stands;
  if (Array.isArray(entry.clears)) out.clears = [...new Set(entry.clears.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id)))].slice(0, 16);
  return out;
}

function sameEntry(a, b) {
  if (!a || !b) return false;
  if (KEYS.some((key) => a[key] !== b[key])) return false;
  return JSON.stringify(a.params || null) === JSON.stringify(b.params || null) && JSON.stringify(a.figure || null) === JSON.stringify(b.figure || null) && JSON.stringify(a.finish || null) === JSON.stringify(b.finish || null) && JSON.stringify(a.clears || null) === JSON.stringify(b.clears || null) && JSON.stringify(a.crop || null) === JSON.stringify(b.crop || null);
}

// Replace every placed thing of one source with `list`.
export function setPlaced(source, list) {
  if (!source) return;
  const seen = new Set();
  const mine = [];
  for (const entry of list || []) {
    if (!entry || entry.id == null || !entry.place || !entry.spot) continue;
    const id = String(entry.id);
    if (seen.has(id)) continue;
    seen.add(id);
    mine.push(clean(entry, source));
  }
  const others = placed.filter((entry) => entry.source !== source);
  const before = placed.filter((entry) => entry.source === source);
  const same = mine.length === before.length && mine.every((entry, i) => sameEntry(entry, before[i]));
  if (!same) publish([...others, ...mine]);
}

export const getPlaced = () => placed;

// The things standing in one place, from any list. PURE.
export function placedIn(list, place) {
  return (list || []).filter((entry) => entry.place === place);
}

const NOTHING = Object.freeze([]);

export function usePlaced(place) {
  const all = useSyncExternalStore(subscribe, getPlaced, () => NOTHING);
  return useMemo(() => (place ? placedIn(all, place) : all), [all, place]);
}

// The engines report a tap on a placed thing here; the layer that placed it listens.
export function onPlacedTap(listener) {
  tapListeners.add(listener);
  return () => tapListeners.delete(listener);
}

export function tapPlaced(source, id) {
  tapListeners.forEach((listener) => {
    try {
      listener(id, source);
    } catch {
      // One layer's mistake does not stop the others hearing the tap.
    }
  });
}

// For tests: forget everything.
export function resetPlaced() {
  tapListeners.clear();
  publish([]);
}
