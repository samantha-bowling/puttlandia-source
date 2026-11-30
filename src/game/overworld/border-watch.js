// Which province the car has just driven into, for the map's roadside sign (docs/cinema.md, moment 12). Pure: fed the
// zone under the car each step (src/game/overworld-ground.js zoneAt) and the time in seconds, it says when to show the
// sign and for which place.
//
//   - A place is named once the car has been inside it for DWELL seconds, so wobbling along a border shows nothing.
//   - Not again for the same place within COOLDOWN seconds.
//   - The place the visit starts in is never announced (the car did not cross into it).
//   - Only open places: Puttington and the open provinces (and the Border Crossing's lawn, which is open). A locked
//     block is never named, whatever the car is doing there.

export const DWELL = 1.5;
export const COOLDOWN = 60;

export function createBorderWatch({ dwell = DWELL, cooldown = COOLDOWN } = {}) {
  let current = null;
  let since = 0;
  let started = false;
  let announced = false;
  const last = new Map();
  return {
    // zone: { id, state } or null (off the land, looking round). Returns the id to name, or null.
    step(zone, now) {
      const id = zone && zone.state === "open" ? zone.id : null;
      if (!started) {
        started = true;
        current = id;
        since = now;
        announced = true;
        return null;
      }
      if (id !== current) {
        current = id;
        since = now;
        announced = false;
        return null;
      }
      if (announced || id === null || now - since < dwell) return null;
      announced = true;
      const before = last.get(id);
      if (before !== undefined && now - before < cooldown) return null;
      last.set(id, now);
      return id;
    },
    // The car was set down rather than driven (fast travel, the delegation's coach, an instant drive under Calm camera,
    // the land redrawn): the place it is now in is not announced. Rowing across a border, or landing a boat at another
    // province's dock, is arriving, so it names the place as driving does.
    reset() {
      started = false;
      current = null;
    },
  };
}
