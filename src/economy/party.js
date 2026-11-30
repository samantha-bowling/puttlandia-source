// The party engine's building blocks (docs/economy.md, section 15.2): what a Cheer or an Ace Party is made of, with
// each block's safe ranges and each tier's budget. Pure data and arithmetic: the drawing is src/game/party.js.
//
// APPEND-ONLY: a block is added at the end of its list, never renamed or removed. A piece stores its blocks by name
// (`party: { shapes, motion, extra }`), so a party a player owns never changes when a list grows.

// What flies: each shape's size in metres (width, height), and whether it flutters as it falls.
export const SHAPES = Object.freeze({
  paper: Object.freeze({ size: [0.18, 0.12], flutter: true }),
  feather: Object.freeze({ size: [0.1, 0.34], flutter: true }),
  ribbon: Object.freeze({ size: [0.06, 0.5], flutter: true }),
  star: Object.freeze({ size: [0.16, 0.16], flutter: false }),
  bubble: Object.freeze({ size: [0.16, 0.16], flutter: false }),
});

// How it flies: launch speed out and up (per tick at 60 a second), gravity, and how far it may drift sideways.
export const MOTIONS = Object.freeze({
  pop: Object.freeze({ out: [0.035, 0.085], up: [0.14, 0.24], gravity: 0.006, sway: 0, floor: true }),
  drift: Object.freeze({ out: [0.02, 0.07], up: [0.1, 0.2], gravity: 0.0028, sway: 0.006, floor: true, slowest: -0.03 }),
  rise: Object.freeze({ out: [0.006, 0.02], up: [0.03, 0.06], gravity: -0.0004, sway: 0.004, floor: false }),
  shoot: Object.freeze({ out: [0.01, 0.03], up: [0.26, 0.36], gravity: 0.008, sway: 0, floor: true }),
  twinkle: Object.freeze({ out: [0.05, 0.11], up: [0.04, 0.12], gravity: 0, sway: 0, floor: false, twinkle: true }),
});

// Ace Parties only: one big thing on top of the shapes.
export const EXTRAS = Object.freeze({
  beam: Object.freeze({}),
  ring: Object.freeze({}),
  fountain: Object.freeze({}),
});

// Each tier's budget (section 15.1): pieces in the air (a Cheer's raised to 90, as before the engine, by the owner on
// 2026-11-10), how long it lasts in seconds, how high it may go in metres, how many shapes and extras a party may
// have, and how many the dealer gives it. A Cheer is dealt no extra; only The
// Emerald Jubilee, a Cheer from before the engine, keeps its beam.
export const TIERS = Object.freeze({
  celebration: Object.freeze({ count: 90, life: 1.6, height: 2.2, shapes: 1, extras: 1, dealtExtras: 0 }),
  ace_party: Object.freeze({ count: 160, life: 4, height: 9, shapes: 2, extras: 1, dealtExtras: 1 }),
});

// Nothing flashes: a twinkle changes at most this many times a second (WCAG 2.3.1 allows three).
export const MOST_FLASHES_A_SECOND = 2;

const isList = (value) => Array.isArray(value);

// Whether a stored party fits its tier: known blocks, the right number of each. Null for anything else.
export function partyProblem(party, tier) {
  const budget = TIERS[tier];
  if (!budget) return "tier";
  if (!party || typeof party !== "object" || Array.isArray(party)) return "shape";
  const keys = Object.keys(party);
  if (!keys.every((key) => ["shapes", "motion", "extra"].includes(key))) return "fields";
  if (!isList(party.shapes) || party.shapes.length < 1 || party.shapes.length > budget.shapes) return "shapes";
  if (!party.shapes.every((shape) => typeof shape === "string" && Object.hasOwn(SHAPES, shape))) return "shapes";
  if (new Set(party.shapes).size !== party.shapes.length) return "shapes";
  if (typeof party.motion !== "string" || !Object.hasOwn(MOTIONS, party.motion)) return "motion";
  if (party.extra !== undefined && (budget.extras === 0 || typeof party.extra !== "string" || !Object.hasOwn(EXTRAS, party.extra))) return "extra";
  if (budget.dealtExtras && party.extra === undefined) return "extra";
  // A Cheer's one extra is the beam (The Emerald Jubilee's): a ring or a fountain needs an Ace Party's time and room.
  if (tier === "celebration" && party.extra !== undefined && party.extra !== "beam") return "extra";
  return null;
}

// A party dealt from `pick(n)` (the dealer's seeded draw), inside the tier's budget.
export function dealParty(tier, pick) {
  const budget = TIERS[tier];
  const shapes = Object.keys(SHAPES);
  const first = shapes[pick(shapes.length)];
  const out = { shapes: [first] };
  if (budget.shapes > 1) {
    const rest = shapes.filter((shape) => shape !== first);
    out.shapes.push(rest[pick(rest.length)]);
  }
  const motions = Object.keys(MOTIONS);
  out.motion = motions[pick(motions.length)];
  if (budget.dealtExtras) {
    const extras = Object.keys(EXTRAS);
    out.extra = extras[pick(extras.length)];
  }
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i;

// What the engine draws for a piece: its tier's budget, its blocks and its colours. Null for a piece with no
// valid party (the hole then shows nothing rather than guessing). The colours are the piece's two; a piece from
// before the engine (the three free Cheers) may keep the list it had (`colors`, three to six of them).
export function partyOf(piece) {
  const tier = piece?.kind === "ace_party" || piece?.category === "ace_party" ? "ace_party" : "celebration";
  if (partyProblem(piece?.party, tier)) return null;
  if (!HEX.test(piece.color) || (piece.emissive !== undefined && !HEX.test(piece.emissive))) return null;
  const own = isList(piece.colors) && piece.colors.length >= 3 && piece.colors.length <= 6 && piece.colors.every((c) => HEX.test(c)) ? piece.colors.slice() : null;
  return { tier, budget: TIERS[tier], shapes: piece.party.shapes.map((name) => ({ name, ...SHAPES[name] })), motion: { name: piece.party.motion, ...MOTIONS[piece.party.motion] }, extra: piece.party.extra || null, colors: own || [piece.color, piece.emissive || piece.color] };
}
