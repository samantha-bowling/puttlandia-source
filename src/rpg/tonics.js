// Where the garden's tonics come from in phase 2 (docs/design/produce-show.md; owner, 2026-11-24). PURE, and nothing is
// stored: worked out from the date, as the seed rounds are (src/rpg/seeds.js).
//   - Hollis Marrow's starter tin: one of each vegetable's own tonic, two Tickle Tonics, a Moustache Wax, a Moon Water;
//   - the tonic round: on the first of every month, one tonic, the same for everyone, in a fixed turn (TONIC_ROUND).
//     Every round since the first is held, so a newcomer finds the past rounds waiting.
//   - the Produce Show's prizes (phase 3): a class's First Prize, once a month (src/rpg/pastimes/produce.js
//     PRIZE_TONICS), counted from the record's `produce`.
//   - the counter (phase 4c): copies bought at the Home & Garden counter's tonic shelf (src/economy/home-tonics.js).
// Giant and Ghost are earned only at the show; the counter never sells them.
//
// APPEND ONLY: TONIC_ROUND is dealt in turn from TONIC_ROUNDS_FROM, so a past month's tonic never changes. Add to its
// end only.

import { roundMonths } from "@/rpg/seeds";
import { prizeTonics } from "@/rpg/pastimes/produce";
import { tonicsBought } from "@/economy/home-tonics";

export const TONIC_GIFT = Object.freeze({ curl: 1, egg: 1, cloud: 1, topsy: 1, dragon: 1, face: 2, moustache: 1, float: 1 });
export const TONIC_ROUNDS_FROM = "2026-12";
export const TONIC_ROUND = Object.freeze(["frosted", "face", "float", "glitter", "moustache", "glazed", "dragon", "velvet", "curl", "glow", "egg", "cloud", "topsy"]);
const MONTH = /^\d{4}-\d{2}$/;

// The tonic a month's round brings, or null before the first.
export function tonicRoundOf(month) {
  if (!MONTH.test(month) || month < TONIC_ROUNDS_FROM) return null;
  const n = roundMonths(month).length - roundMonths(TONIC_ROUNDS_FROM).length;
  return TONIC_ROUND[n % TONIC_ROUND.length];
}

// The tonics a player holds before any are used: { id: n }. `today` "YYYY-MM-DD"; `produce` the record's Produce Show
// results, whose First Prizes are tonics won.
export function tonicsHeld(today, produce = null, copies = null) {
  const out = { ...TONIC_GIFT };
  for (const [id, n] of Object.entries(tonicsBought(copies))) out[id] = (out[id] || 0) + n;
  for (const [id, n] of Object.entries(prizeTonics(produce))) out[id] = (out[id] || 0) + n;
  const month = typeof today === "string" ? today.slice(0, 7) : "";
  if (!MONTH.test(month) || month < TONIC_ROUNDS_FROM) return out;
  for (const key of roundMonths(month)) {
    if (key < TONIC_ROUNDS_FROM) continue;
    const id = tonicRoundOf(key);
    if (id) out[id] = (out[id] || 0) + 1;
  }
  return out;
}
