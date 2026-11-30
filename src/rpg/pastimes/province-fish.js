// The six fish of each hand-made province's own lake (milestone 5 section 2.10; the owner, 2026-11-20: frontier
// waters now). Dealt ONCE on 2026-11-20 by dealSix (src/rpg/pastimes/fishing.js) from each province's palette (accent,
// turf, floor) and a weather chosen for its water, and written down here, so a growing word list or a change to the
// dealing never changes a released province's fish. NEVER RE-DEAL, NEVER EDIT: ids key the fish log. APPEND ONLY.
// The one edit (the owner, 2026-11-27: no fish waits for a time of day): the eleven dealt an hour (`time:*`) became
// any-time fish (`when: []`); their ids, names, notes, looks and rhythms are as dealt.
//
// Each water is "<province>:<spot>" (the district's `water` spot, src/lib/story-places.js). Names and notes are the
// generated fish's own string keys (`fishGenName` with { adj, noun }, `fishGenNote_<n>`); a first entry pays through
// the daily `fishlog_new` slot, as every generated fish does.

const fish = (water, f) =>
  Object.freeze({
    ...f,
    water,
    when: Object.freeze([...f.when]),
    size: Object.freeze([...f.size]),
    generated: Object.freeze({ ...f.generated }),
  });

// How each was dealt (for the record; never read): palette and weather.
export const PROVINCE_FISH_DEALT = Object.freeze({
  "marshmallow-lakes": {
    palette: ["#38bdf8", "#22c55e", "#fef3c7"],
    weather: ["fog"],
  },
  "soggy-bottom": {
    palette: ["#f59e0b", "#2dd4bf", "#cffafe"],
    weather: ["showers"],
  },
  "far-shore": {
    palette: ["#0ea5e9", "#4ade80", "#f1f5d8"],
    weather: ["breezy"],
  },
});

export const PROVINCE_FISH = Object.freeze({
  "marshmallow-lakes:lake": Object.freeze([
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:1",
      body: "koi-base",
      tint: "#38bdf8",
      size: [8, 32],
      when: [],
      rhythm: "N · — N P",
      generated: { adj: "Meadow", noun: "Dace", note: 2 },
    }),
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:2",
      body: "koi-base",
      tint: "#22c55e",
      size: [25, 53],
      when: [],
      rhythm: "— N P",
      generated: { adj: "Puddle", noun: "Bream", note: 27 },
    }),
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:3",
      body: "koi-base",
      tint: "#fef3c7",
      size: [14, 38],
      when: [],
      rhythm: "N — — P",
      generated: { adj: "Lantern", noun: "Carp", note: 18 },
    }),
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:4",
      body: "koi-base",
      tint: "#38bdf8",
      size: [21, 46],
      when: [],
      rhythm: "N · N · N · P",
      generated: { adj: "Tuppenny", noun: "Gudgeon", note: 14 },
    }),
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:5",
      body: "koi-base",
      tint: "#22c55e",
      size: [13, 27],
      when: [],
      rhythm: "N · N — P",
      generated: { adj: "Tuppenny", noun: "Roach", note: 9 },
    }),
    fish("marshmallow-lakes:lake", {
      id: "marshmallow-lakes:6",
      body: "koi-base",
      tint: "#fef3c7",
      size: [24, 49],
      when: ["weather:fog"],
      rhythm: "N · N · N · P",
      generated: { adj: "Sideways", noun: "Dace", note: 16 },
      rare: true,
    }),
  ]),
  "soggy-bottom:lake": Object.freeze([
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:1",
      body: "koi-base",
      tint: "#f59e0b",
      size: [13, 22],
      when: [],
      rhythm: "N · N · P",
      generated: { adj: "Copper", noun: "Minnow", note: 22 },
    }),
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:2",
      body: "koi-base",
      tint: "#2dd4bf",
      size: [21, 30],
      when: [],
      rhythm: "N · N · N — P",
      generated: { adj: "Puddle", noun: "Carp", note: 11 },
    }),
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:3",
      body: "koi-base",
      tint: "#cffafe",
      size: [8, 20],
      when: [],
      rhythm: "N · N · P",
      generated: { adj: "Tuppenny", noun: "Char", note: 28 },
    }),
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:4",
      body: "koi-base",
      tint: "#f59e0b",
      size: [23, 44],
      when: [],
      rhythm: "N · N — P",
      generated: { adj: "Whistling", noun: "Minnow", note: 8 },
    }),
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:5",
      body: "koi-base",
      tint: "#2dd4bf",
      size: [24, 52],
      when: [],
      rhythm: "N · N · N · P",
      generated: { adj: "Meadow", noun: "Dace", note: 7 },
    }),
    fish("soggy-bottom:lake", {
      id: "soggy-bottom:6",
      body: "koi-base",
      tint: "#cffafe",
      size: [7, 30],
      when: ["weather:showers"],
      rhythm: "N · N · N — P",
      generated: { adj: "Gingham", noun: "Gudgeon", note: 19 },
      rare: true,
    }),
  ]),
  "far-shore:lake": Object.freeze([
    fish("far-shore:lake", {
      id: "far-shore:1",
      body: "koi-base",
      tint: "#0ea5e9",
      size: [11, 36],
      when: [],
      rhythm: "N · N · P",
      generated: { adj: "Puddle", noun: "Carp", note: 22 },
    }),
    fish("far-shore:lake", {
      id: "far-shore:2",
      body: "koi-base",
      tint: "#4ade80",
      size: [25, 41],
      when: [],
      rhythm: "N · N — P",
      generated: { adj: "Sleepy", noun: "Bream", note: 5 },
    }),
    fish("far-shore:lake", {
      id: "far-shore:3",
      body: "koi-base",
      tint: "#f1f5d8",
      size: [11, 39],
      when: [],
      rhythm: "N · N · N · P",
      generated: { adj: "Sideways", noun: "Perch", note: 18 },
    }),
    fish("far-shore:lake", {
      id: "far-shore:4",
      body: "koi-base",
      tint: "#0ea5e9",
      size: [23, 46],
      when: [],
      rhythm: "— N P",
      generated: { adj: "Thistle", noun: "Roach", note: 27 },
    }),
    fish("far-shore:lake", {
      id: "far-shore:5",
      body: "koi-base",
      tint: "#4ade80",
      size: [24, 50],
      when: [],
      rhythm: "— N · N P",
      generated: { adj: "Sideways", noun: "Minnow", note: 1 },
    }),
    fish("far-shore:lake", {
      id: "far-shore:6",
      body: "koi-base",
      tint: "#f1f5d8",
      size: [9, 27],
      when: ["weather:breezy"],
      rhythm: "N · N — P",
      generated: { adj: "Sleepy", noun: "Minnow", note: 8 },
      rare: true,
    }),
  ]),
});
