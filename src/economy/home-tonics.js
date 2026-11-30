// The Home & Garden counter's garden tonics (docs/design/produce-show.md, phase 4c). Pure, as the dealer is: no React,
// no storage, nothing from src/rpg/.
//
// Three tonics a month stand on the seed rack, in a fixed turn (TONIC_SHELF), the same for everyone; in Frost, Frost
// Powder stands with them. A tonic is a copy, bought any number of times (format 10's `bought`, by its piece id), and the
// garden counts the copies bought with the tonics held (src/rpg/tonics.js). The earned ones (Grandma's Secret Feed,
// Vanishing Cream) are never sold: they come from the Produce Show.
//
// APPEND ONLY: TONIC_SHELF is dealt in turn from TONIC_SHELF_FROM, so a past month's shelf never changes. Add a new
// tonic to its end only.

import { TONICS } from "@/game/tonic-list";
import { seasonOfMonth } from "@/economy/home-garden";

export const TONIC_SHELF_FROM = "2026-11";
export const TONICS_A_MONTH = 3;
export const TONIC_SHELF = Object.freeze([
  "paint", "hop", "polka", "face", "stretch", "prism", "music", "midnight", "curl", "wobble", "choc", "tiny", "sunset", "egg", "spin", "marble",
  "moustache", "squash", "stripes", "cloud", "shy", "pearl", "float", "inside", "topsy", "sleepy", "glitter", "dragon", "sing", "glazed", "velvet", "glow",
]);
const PIECE = /^shop-tonic-([a-z]+)$/;
const MONTH = /^\d{4}-\d{2}$/;

export const tonicPieceId = (id) => `shop-tonic-${id}`;
// The tonic a bought piece id is, or null.
export function tonicOfPiece(pieceId) {
  const id = PIECE.exec(String(pieceId))?.[1];
  return id && TONICS[id] && !TONICS[id].earned ? id : null;
}

const monthsBetween = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

// The tonics on the shelf in a month: the turn's next three, and Frost Powder in Frost. Empty before the first month.
export function tonicShelf(month) {
  if (!MONTH.test(month) || month < TONIC_SHELF_FROM) return [];
  const n = monthsBetween(TONIC_SHELF_FROM, month);
  const out = [];
  for (let k = 0; k < TONICS_A_MONTH; k += 1) out.push(TONIC_SHELF[(n * TONICS_A_MONTH + k) % TONIC_SHELF.length]);
  for (const [id, spec] of Object.entries(TONICS)) if (spec.season && spec.season === seasonOfMonth(month) && !spec.earned && !out.includes(id)) out.push(id);
  return out;
}

// The shelf as counter pieces: { id, kind: "tonic", base, tier }.
export function tonicPieces(month) {
  return tonicShelf(month).map((id) => ({ id: tonicPieceId(id), kind: "tonic", base: id, tier: "typical" }));
}

// The tonics bought, by tonic: { id: n }, from the save's copies by piece id.
export function tonicsBought(copies = {}) {
  const out = {};
  for (const [pieceId, n] of Object.entries(copies || {})) {
    const id = tonicOfPiece(pieceId);
    if (id && n > 0) out[id] = (out[id] || 0) + n;
  }
  return out;
}
