// What the hole generator is handed for each province: its `course` block (docs/province-registry-handoff.md).
// PURE DATA. Everything in a course can change holes, and nothing else in a province's profile may.
//
// Every province starts empty. A province's course is filled during its look pass, with Sam's review. Any change
// to a filled course must bump its `version`, and pin it in tests/fixtures/province-courses.json: that rebuilds
// the pre-made hole files and is always a deliberate change.
//
// Keyed by the province's course key (`courseKey` in src/lib/provinces.js): its id, or for a fair its theme id
// (`harvest-fair`), so one entry covers every year's fair. A province not listed gets `emptyCourse()`.
//   { version, signature: { beat, mechanism } | null, leanings: { "beat:<id>": weight }, ground, rail,
//     dressing: [{ asset, band, every?, standIn }], setPieces: [{ asset, size, height, standIn }] }
// Signatures agreed by Sam on 2026-11-08 (docs/themed-challenges.md, "One signature per province"). The world puts
// a province's signature in its championship and its tier 3 holes (src/lib/world.js, getWorldHole).
export const COURSES = Object.freeze({
  "lunar-dairy": {"version": 1, "signature": {"beat": "milk-geyser", "mechanism": "launcher"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "fondant-hills": {"version": 1, "signature": {"beat": "taffy-pull", "mechanism": "springy cushion"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "windmill-canton": {"version": 1, "signature": {"beat": "gear-turnstile", "mechanism": "spinner"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "pink-beak-atoll": {"version": 1, "signature": {"beat": "wave-machine", "mechanism": "current"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "cinder-parish": {"version": 1, "signature": {"beat": "forge-bellows", "mechanism": "wind"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "marshmallow-lakes": {"version": 1, "signature": {"beat": "marshmallow-banks", "mechanism": "soft cushion"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "soggy-bottom": {"version": 1, "signature": {"beat": "squelch", "mechanism": "sticky surface"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "tumbleweed-territory": {"version": 1, "signature": {"beat": "tumbleweed", "mechanism": "rover"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "far-shore": {"version": 1, "signature": {"beat": "tide-flats", "mechanism": "timed water"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "midnight-shire": {"version": 1, "signature": {"beat": "phantom-walls", "mechanism": "timed wall"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "blossom-prefecture": {"version": 1, "signature": {"beat": "raked-garden", "mechanism": "grain surface"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "tall-timbers": {"version": 1, "signature": {"beat": "log-flume", "mechanism": "conveyor"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "upper-air": {"version": 1, "signature": {"beat": "updraft", "mechanism": "wind"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "grand-bleachers": {"version": 1, "signature": {"beat": "mexican-wave", "mechanism": "timed walls"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "chrome-commons": {"version": 1, "signature": {"beat": "maglev-magnet", "mechanism": "attractor"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "harvest-fair": {"version": 1, "signature": {"beat": "leaf-pile", "mechanism": "sticky surface"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "frost-fair": {"version": 1, "signature": {"beat": "ice-rink", "mechanism": "slick surface"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "blossom-fair": {"version": 1, "signature": {"beat": "maypole", "mechanism": "spinner"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
  "summer-fair": {"version": 1, "signature": {"beat": "sprinkler-run", "mechanism": "wind"}, "leanings": {}, "ground": null, "rail": null, "dressing": [], "setPieces": []},
});

export function emptyCourse() {
  return { version: 1, signature: null, leanings: {}, ground: null, rail: null, dressing: [], setPieces: [] };
}