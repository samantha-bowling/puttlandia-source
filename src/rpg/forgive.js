// Things spent twice across devices, forgiven (carried from milestone 3's sign-off, owner, 2026-11-17). Two devices
// offline can each spend the same spare parts at the Garage's bench, or each give away the same gift. Nothing is taken
// back: the first permit works the same way (two devices choosing two different first permits keep both). But what is
// held is worked out as gained less spent, so the overspend would otherwise eat the next parts or gifts the player
// earns. So, as coins are (decision 29, `forgiven`), the overspend is forgiven once, by whichever device first sees it,
// as a credit written where the counts already live, worked out the same on every device so two devices that both see
// it write the same credit and it counts once:
//   - spare parts: a block of their own in the save's device counters (FORGIVEN_DEVICE), whose `gained` holds the
//     credit. Blocks join by keeping the newer copy whole, never by adding, so the credit is never doubled.
//   - garden produce: the basket's count raised to what has been given. The basket joins at the larger count.
//   - souvenirs: one kept entry per souvenir given past what was kept, on placeholder days at the start of 2000 (taken
//     in order, the same on every device). Souvenirs join by day, so the same day is one entry.
// No new field in the save or the record (the four-week rule, R4). PURE.
import { CARSTAT_ITEMS } from "@/economy/ministry-items";
import { BASKET_MOST } from "@/game/home-layout";
import { SOUVENIRS_MOST } from "@/lib/ministry-record";
import { ownsPurchase } from "@/economy/wallet";
import { heldCount, withGained } from "@/lib/save";
import { GIFTS } from "@/rpg/gifts";
import { PART } from "@/rpg/car/stats";

export const FORGIVEN_DEVICE = "forgiven";

// --- Spare parts ---

function partsFitted(save) {
  return CARSTAT_ITEMS.reduce((sum, item) => sum + (ownsPurchase(save || {}, item.id) ? item.parts : 0), 0);
}

// How many parts have been spent past what was ever gained (0 when none).
export function partsOverspent(save) {
  return Math.max(0, partsFitted(save) - heldCount(save, PART));
}

// The save with the overspend forgiven, or the same save when there is none.
export function forgiveParts(save) {
  const over = partsOverspent(save);
  if (!over || !save?.device) return save;
  const credited = withGained({ ...save, device: FORGIVEN_DEVICE }, PART, over);
  return { ...credited, device: save.device };
}

// --- Gifts ---

function givenCounts(record) {
  const given = {};
  for (const gift of Object.values(record?.gifts || {})) given[gift] = (given[gift] || 0) + 1;
  return given;
}

// Each gift given past what was held: { [id]: n }.
export function giftsOverspent(record) {
  const given = givenCounts(record);
  const kept = {};
  for (const gift of Object.values(record?.souvenirs || {})) kept[gift] = (kept[gift] || 0) + 1;
  const basket = record?.garden?.basket || {};
  const out = {};
  for (const [id, gift] of Object.entries(GIFTS)) {
    const have = gift.from === "basket" ? Number(basket[id]) || 0 : kept[id] || 0;
    const over = (given[id] || 0) - have;
    if (over > 0) out[id] = over;
  }
  return out;
}

// The first placeholder days, in order, that the souvenirs do not already use.
function placeholderDays(taken, n) {
  const out = [];
  const day = new Date("2000-01-01T00:00:00Z");
  while (out.length < n) {
    const key = day.toISOString().slice(0, 10);
    if (!Object.hasOwn(taken, key)) out.push(key);
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return out;
}

// The record with every gift given twice forgiven, or the same record when there is none.
export function forgiveGifts(record) {
  const over = giftsOverspent(record);
  const ids = Object.keys(over);
  if (!ids.length) return record;
  let next = record;
  const given = givenCounts(record);
  for (const id of ids) {
    if (GIFTS[id].from !== "basket" || !next.garden) continue;
    const basket = next.garden.basket || {};
    next = { ...next, garden: { ...next.garden, basket: { ...basket, [id]: Math.min(BASKET_MOST, given[id]) } } };
  }
  const souvenirs = ids.filter((id) => GIFTS[id].from !== "basket");
  const units = souvenirs.reduce((sum, id) => sum + over[id], 0);
  // Only while the souvenirs have room under their hard bound. A placeholder is the oldest souvenir, so the record's
  // settling (src/lib/ministry-record.js) takes it away only together with a gift of the same kind: the balance holds.
  if (units && Object.keys(next.souvenirs || {}).length + units <= SOUVENIRS_MOST) {
    const taken = { ...(next.souvenirs || {}) };
    const each = souvenirs.flatMap((id) => Array.from({ length: over[id] }, () => id));
    placeholderDays(taken, each.length).forEach((day, i) => {
      taken[day] = each[i];
    });
    next = { ...next, souvenirs: taken };
  }
  return next;
}
