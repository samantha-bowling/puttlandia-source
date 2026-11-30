// The volumes, in order (docs/design/m7-compendium.md 5.1): append only, ids never reused. Each is one data file in
// the form (src/rpg/compendium/form.js) beside this one, and tests/compendium-volumes.test.js holds every one to the
// form's checks and plays it through in any order.

import volumeOne from "@/rpg/compendium/volumes/volume-one";
// Milestone 8: dark until its read-through is recorded (its own file says so).
import volumeTwo from "@/rpg/compendium/volumes/volume-two";

export const VOLUMES = Object.freeze([volumeOne, volumeTwo]);
