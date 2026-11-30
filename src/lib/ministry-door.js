import { isMinistryOn } from "@/lib/flags";

// The one door to Ministry Permits, the optional RPG layer (docs/rpg-milestones.md, milestone 2). It is the only
// file outside src/rpg/ allowed to load the layer, and it only ever does so dynamically, in the browser, with the
// build flag on (src/lib/flags.js). With the flag off it does nothing, and the layer's code is never fetched.
// tests/rpg-boundary.test.js holds it to that.
//
// Opening the door loads src/rpg/mount.js, which fills the screens' slots (src/lib/slots.jsx) and starts the layer.
// It opens once per page; calling it again returns the same promise. It never throws: a layer that fails to load is
// logged and the game carries on without it.

let opening = null;

export function openMinistryDoor() {
  if (opening) return opening;
  if (!isMinistryOn()) return Promise.resolve(false);
  opening = import("@/rpg/mount.js")
    .then((layer) => layer.mount())
    .then(() => true)
    .catch((error) => {
      if (typeof console !== "undefined") console.error("Ministry Permits could not start", error);
      return false;
    });
  return opening;
}
