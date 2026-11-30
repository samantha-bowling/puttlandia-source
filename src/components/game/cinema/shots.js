// The camera moves of the town's and the districts' cinematic moments (docs/cinema.md), as data for the engines'
// playShot (src/game/camera-shot.js). PURE: worked out from where things stand, so tests/cinema-town.test.js can hold
// them to the storyboard's framing.
import { poseAround } from "@/game/camera-shot";

// Moment 6: from high over the district (about 70 m up and back, looking down on the landmark), curving down through a
// mid crane to the usual view behind the citizen ("current"). About 3.6 s, then a short hold.
export function establishShot(landmark) {
  const at = { x: landmark.x, y: 0, z: landmark.z };
  return {
    from: poseAround(at, { distance: 46, height: 70, bearing: 0.35 }),
    via: poseAround(at, { distance: 30, height: 26, bearing: 0.1, lookUp: 2 }),
    seconds: 3.6,
    hold: 0.4,
    ease: "inOut",
  };
}

// Moment 8: from wherever the camera is (a conversation, or the walk view), drawn back and up to a high three-quarter
// view over the district, eased out over about 3 s, held while the card shows.
export function chapterCloseShot(landmark, here) {
  const at = { x: (landmark.x + here.x) / 2, y: 0, z: (landmark.z + here.z) / 2 };
  return { to: poseAround(at, { distance: 38, height: 34, bearing: 0.2 }), seconds: 3, hold: 1, ease: "out" };
}

// Moment 11: a slow push towards the statue from the side the town is entered from (about 2 s), then a hold on the
// reveal while the sheet goes and the card shows. When it ends the town's camera eases back to the usual view by
// itself (about a second and a half).
export const UNVEIL_TIMES = Object.freeze({ push: 2, lift: 2.4, hold: 2.8 });
export function unveilShot(statue, spawn) {
  const bearing = Math.atan2(spawn.x - statue.x, spawn.z - statue.z);
  return {
    from: poseAround(statue, { distance: 13, height: 6.5, bearing, lookUp: 1.6 }),
    to: poseAround(statue, { distance: 7.6, height: 3.3, bearing, lookUp: 2.1 }),
    seconds: UNVEIL_TIMES.push,
    hold: UNVEIL_TIMES.hold,
    ease: "inOut",
  };
}
