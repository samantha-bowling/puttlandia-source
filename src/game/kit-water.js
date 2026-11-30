// A Polyfork kit's own water (its sheet of sea, its lagoon), named by the part or the mesh. Shared by the world
// map, which takes a kit's water out when its place arrives (src/game/overworld/places.js), and the hole engine's
// terrain slice, which takes out a sea that would stand above the course (src/game/hole/terrain-slice.js).
// Plain data, no three.js, so the hole engine can read it without the map's code.
export const WATER_KEY = /(^|[-_ ])(water|sea|ocean|lagoon|lake|pond|surf|wave|waves|shallows)([-_ ]|$)/i;
