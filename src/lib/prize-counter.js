// Redeeming and undoing at the prize counter (docs/economy.md, section 12), through the player's store. Each is checked
// against the save as it is at that moment, with any other tab's changes taken in first (src/lib/player-store.js), so a
// prize is never paid for twice or with coins already spent.

import { homeOnSale, homeRedeemProblem, isCopyKind, priceFor, redeemProblem } from "@/economy/counter";
import { shopPiece, stockOn } from "@/economy/shop";
import { dayKey } from "@/lib/clock";
import { deviceAhead, shopDayKey, shopNow } from "@/lib/true-time";
import { getSave, updateSave } from "@/lib/player-store";
import { boughtCopies, withBought, withPurchase, withRefund, withoutBought } from "@/lib/save";
import { packetSown } from "@/game/home-layout";
import { tonicOfPiece } from "@/economy/home-tonics";
import { tonicUsed } from "@/game/tonics";

const refunded = (save, row) => (save.refunds || []).includes(`${row.key}@${row.at}`);

// Trade coins in for a piece on sale today. Returns the purchase entry ({ key, at }), kept for undo, or null.
export function redeem(id, asked = dayKey(), deviceNow = Date.now()) {
  // Never a day, or a moment, past the real one (src/lib/true-time.js; review of 2026-11-25, E1).
  const now = shopNow(deviceNow);
  const day = deviceAhead(deviceNow) && asked > shopDayKey(deviceNow) ? shopDayKey(deviceNow) : asked;
  let tried = null;
  updateSave((current) => {
    tried = null;
    if (redeemProblem(current, id, day)) return current;
    // Later than any entry for this key, so buying again after an undo is always a new entry.
    const at = Math.max(now, ...current.purchases.filter((row) => row.key === id).map((row) => row.at + 1));
    tried = { key: id, at };
    return withPurchase(current, { key: id, price: priceFor(shopPiece(id)) }, at);
  });
  if (!tried) return null;
  const save = getSave();
  return save.purchases.some((row) => row.key === tried.key && row.at === tried.at) && !refunded(save, tried) ? tried : null;
}

// Undo a trade-in made at this visit to the counter (decision 33): every coin back, and the piece is no longer held.
export function undoRedeem(entry) {
  if (!entry) return false;
  const save = updateSave((current) => withRefund(current, entry));
  return refunded(save, entry);
}

// The Home & Garden counter (phase 2). A furnishing or a seed packet is a copy, bought any number of times (one more in
// the device's `bought`); an accessory is a purchase, one each, as golf's pieces are. `progress` is the player's world
// progress, for an Odd Seed (issued to the festival's champions). Returns the entry kept for undo, or null:
// { key, copy: true } or { key, at }.
export function buyHome(id, asked = dayKey(), { progress = null, now: deviceNow = Date.now() } = {}) {
  // As redeem: never a day or a moment past the real one.
  const now = shopNow(deviceNow);
  const day = deviceAhead(deviceNow) && asked > shopDayKey(deviceNow) ? shopDayKey(deviceNow) : asked;
  let tried = null;
  updateSave((current) => {
    tried = null;
    if (homeRedeemProblem(current, id, day, { progress })) return current;
    const piece = homeOnSale(stockOn(day)).find((row) => row.id === id);
    if (isCopyKind(piece.kind)) {
      tried = { key: id, copy: true, had: boughtCopies(current)[id] || 0 };
      return withBought(current, id);
    }
    const at = Math.max(now, ...current.purchases.filter((row) => row.key === id).map((row) => row.at + 1));
    tried = { key: id, at };
    return withPurchase(current, { key: id, price: priceFor(piece) }, at);
  });
  if (!tried) return null;
  const save = getSave();
  if (tried.copy) return (boughtCopies(save)[id] || 0) > tried.had ? { key: id, copy: true } : null;
  return save.purchases.some((row) => row.key === tried.key && row.at === tried.at) && !refunded(save, tried) ? tried : null;
}

// Copies of a bought piece already used in the garden (src/lib/ministry-record.js keeps the garden in the save): a packet
// sown, or a furnishing standing in the arrangement in its look. Undo never takes back a copy that is in use (review of
// #316: buy in one tab, sow in another, undo in the first).
function copiesInUse(save, id) {
  const ministry = save?.ministry;
  const sown = packetSown(ministry?.garden, id);
  const placed = (ministry?.home?.pieces || []).filter((p) => p?.look === id).length;
  // A garden tonic used on a plant (phase 4c): counted whole, so an undo never takes back one that may be on a plant.
  const tonic = tonicOfPiece(id);
  const tended = tonic ? tonicUsed(ministry?.garden, tonic) : 0;
  return sown + placed + tended;
}

// Undo a Home & Garden buy made at this visit: one copy back off this device's tray, or the purchase refunded.
export function undoHome(entry) {
  if (!entry) return false;
  if (!entry.copy) return undoRedeem(entry);
  if ((boughtCopies(getSave())[entry.key] || 0) <= copiesInUse(getSave(), entry.key)) return false;
  const before = boughtCopies(getSave())[entry.key] || 0;
  const save = updateSave((current) => withoutBought(current, entry.key));
  return (boughtCopies(save)[entry.key] || 0) < before;
}
