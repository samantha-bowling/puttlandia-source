// A generated province's six fish (docs/design/m5-pastimes.md 2.10; milestone 7 R10). Main's side and pure: the
// chapter dealer (src/lib/chapters/deal.js) deals them at approval and stores them in the pack as POSITIONS into these
// append-only lists, so a growing list never changes a released province's fish; fishing (src/rpg/pastimes/fishing.js)
// reads them back with `fishFromPositions`. Moved here from fishing.js, which still exports them.

import { createSeededRng } from "@/game/rng";

export const GEN_ADJECTIVES = Object.freeze(["Brass", "Pebble", "Lantern", "Meadow", "Copper", "Thistle", "Puddle", "Velvet", "Gingham", "Bashful", "Whistling", "Speckled", "Tuppenny", "Sleepy", "Sideways", "Polite"]);
export const GEN_NOUNS = Object.freeze(["Perch", "Bream", "Roach", "Dace", "Minnow", "Gudgeon", "Carp", "Char"]);
export const GEN_RHYTHMS = Object.freeze(["N · P", "N · N · P", "N — N · P", "N · N · N · P", "N — — P", "— N P", "N · — N P", "N — N — P", "N · N — P", "— N · N P", "N · N · N — P", "N — — N · P"]);
export const GEN_NOTES = 30;
export const GEN_TIMES = Object.freeze([[], [], ["time:morning"], ["time:afternoon"], ["time:evening"], ["time:night"]]);

// A generated province's six, from its id and look (`profile`: { palette: [hex], weather: [kinds] }). Ids
// `<province>:<n>`. Names and notes are string keys and args: `fishGenName` with { adj, noun }, `fishGenNote_<n>`.
export function dealSix(province, profile = {}) {
  const rng = createSeededRng(`rpg|fish-gen|${province}`);
  const palette = profile.palette?.length ? profile.palette : ["#7A8C6E", "#C9A04A", "#5B6E9C"];
  const weathers = (profile.weather || []).map((kind) => `weather:${kind}`);
  // Six different notes, in a seeded Fisher-Yates order (the same in every browser).
  const notes = Array.from({ length: GEN_NOTES }, (_, i) => i + 1);
  for (let i = notes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [notes[i], notes[j]] = [notes[j], notes[i]];
  }
  const used = new Set();
  return Array.from({ length: 6 }, (_, i) => {
    let adj;
    let noun;
    do {
      adj = GEN_ADJECTIVES[Math.floor(rng() * GEN_ADJECTIVES.length)];
      noun = GEN_NOUNS[Math.floor(rng() * GEN_NOUNS.length)];
    } while (used.has(`${adj} ${noun}`));
    used.add(`${adj} ${noun}`);
    const time = GEN_TIMES[Math.floor(rng() * GEN_TIMES.length)];
    const when = i === 5 && weathers.length ? [weathers[Math.floor(rng() * weathers.length)]] : time;
    const small = 6 + Math.floor(rng() * 20);
    return Object.freeze({
      id: `${province}:${i + 1}`,
      water: null,
      body: "koi-base",
      tint: palette[i % palette.length],
      size: [small, small + 8 + Math.floor(rng() * 24)],
      when: Object.freeze(when),
      rhythm: GEN_RHYTHMS[Math.floor(rng() * GEN_RHYTHMS.length)],
      generated: { adj, noun, note: notes[i] },
      ...(i === 5 ? { rare: true } : {}),
    });
  });
}


// --- Stored as positions (milestone 7 R10) -------------------------------------------------------------------------
//
// Each fish is seven whole numbers, six fish in a row (42 in all):
//   adjective (GEN_ADJECTIVES), noun (GEN_NOUNS), rhythm (GEN_RHYTHMS), when (FISH_WHENS), note (1..GEN_NOTES),
//   smallest size (cm), and how much bigger the biggest is (cm).
// Its colour is not stored: it is the province's own palette, read from its district when the fish is read.

export const FISH_FIELDS = 7;
export const FISH_POSITIONS = FISH_FIELDS * 6;
// When a fish bites: GEN_TIMES first, then each weather kind. APPEND ONLY (positions point here).
// Written out, not built from GEN_TIMES and the weather kinds, so neither list growing ever shifts a position.
export const FISH_WHENS = Object.freeze(
  [[], [], ["time:morning"], ["time:afternoon"], ["time:evening"], ["time:night"], ["weather:fair"], ["weather:overcast"], ["weather:showers"], ["weather:downpour"], ["weather:fog"], ["weather:breezy"], ["weather:snow"], ["weather:heat"]].map((when) => Object.freeze(when)),
);
const SIZE_MAX = 200;

const sameWhen = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// The six as positions, or null if one of them is not in the lists (it never is, for what dealSix deals).
export function fishPositions(six) {
  if (!Array.isArray(six) || six.length !== 6) return null;
  const out = [];
  for (const fish of six) {
    const row = [
      GEN_ADJECTIVES.indexOf(fish.generated?.adj),
      GEN_NOUNS.indexOf(fish.generated?.noun),
      GEN_RHYTHMS.indexOf(fish.rhythm),
      FISH_WHENS.findIndex((when) => sameWhen(when, fish.when || [])),
      fish.generated?.note,
      fish.size?.[0],
      fish.size?.[1] - fish.size?.[0],
    ];
    if (row.some((n) => !Number.isInteger(n) || n < 0)) return null;
    out.push(...row);
  }
  return out;
}

// Whether stored positions are six fish in range of the lists.
export function fishPositionsOk(positions) {
  if (!Array.isArray(positions) || positions.length !== FISH_POSITIONS) return false;
  const limits = [GEN_ADJECTIVES.length, GEN_NOUNS.length, GEN_RHYTHMS.length, FISH_WHENS.length, GEN_NOTES + 1, SIZE_MAX, SIZE_MAX];
  return positions.every((n, i) => Number.isInteger(n) && n >= 0 && n < limits[i % FISH_FIELDS]) && positions.every((n, i) => i % FISH_FIELDS !== 4 || n >= 1);
}

// The six back from their positions, as dealSix made them (`palette`: the province's colours; `water`: its water key).
export function fishFromPositions(province, positions, { palette = [], water = null } = {}) {
  if (!fishPositionsOk(positions)) return [];
  const colours = palette.length ? palette : ["#7A8C6E", "#C9A04A", "#5B6E9C"];
  return Array.from({ length: 6 }, (_, i) => {
    const [adj, noun, rhythm, when, note, small, span] = positions.slice(i * FISH_FIELDS, (i + 1) * FISH_FIELDS);
    return Object.freeze({
      id: `${province}:${i + 1}`,
      water,
      body: "koi-base",
      tint: colours[i % colours.length],
      size: [small, small + span],
      when: FISH_WHENS[when],
      rhythm: GEN_RHYTHMS[rhythm],
      generated: { adj: GEN_ADJECTIVES[adj], noun: GEN_NOUNS[noun], note },
      ...(i === 5 ? { rare: true } : {}),
    });
  });
}
