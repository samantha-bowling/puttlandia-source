// The balance: worked out from the save, never stored as one number (docs/economy.md, section 6.2). Pure.
//
//   balance = golf coins + one-off claims + claimed day slots - purchases (not refunded) - coins spent per device
//             - the Home & Garden counter's copies (every furnishing and seed packet each device holds, at its price)
//
// - Ceilings, applied here and never by rewriting the save: a device's golf coins count for at most its holes times the
//   most one hole can pay; a claim for at most its source's largest payout; a purchase at no less than its kind's floor.
//   They catch accidents and casual tampering. Nothing on a player's device stops a determined one, which is why coins
//   only ever buy that player's own looks (section 8).
// - One purchase per key: two devices buying the same thing offline make two entries, and the lower price is charged
//   once. A refunded entry (`refunds`, `<key>@<at>`) is not charged; buying it again is a new entry.
// - Overspend (decision 29): if the balance would be below zero, the newest charged purchases are forgiven until it is
//   not. Forgiving is recorded once (`forgiven`, merged by union) by the store, so it is never undone when the player
//   earns more. Debt from coins spent on repeat purchases (none in stage 1) is the RPG's to handle the same way.

import { CLAIM_SOURCES, DAILY_SOURCES, claimDueOn, mostOneHolePays } from "@/economy/sources";
import { floorOf, priceOf, priceOfPiece } from "@/economy/prices";
import { catalogueItem } from "@/economy/catalogue";
import { DETERMINISTIC_EVENTS } from "@/lib/game-data/calendar";
import { shopIsOpen } from "@/economy/config";
import { dayKey } from "@/lib/clock";

export const LARGEST_EVENT_MULTIPLIER = Math.max(1, ...Object.values(DETERMINISTIC_EVENTS).map((event) => Number(event.coinMultiplier) || 1));

// The most any one-off claim can pay, until Ministry Permits brings sources with their own.
export const MOST_ONE_CLAIM = 1000;

const kindOfKey = (key, resolve) => resolve?.(key) || catalogueItem(key)?.kind || null;

// The least a purchase is charged: its kind's floor, and for Ministry Permits' things (permits, the parts bench's
// levels) the price of the item's own tier, so a crafted entry for a grand item pays the grand price (review, 3.5).
function floorOfKey(key, resolve) {
  const kind = kindOfKey(key, resolve);
  const item = catalogueItem(key);
  const own = item?.source === "ministry" && item.tier ? priceOf(item.kind, item.tier) : null;
  return Math.max(floorOf(kind), Number.isFinite(own) ? own : 0);
}

// What each owned key costs: the lowest price among its entries that were not refunded, or nothing if that entry was
// forgiven.
function charges(save, resolve) {
  const refunded = new Set(save.refunds || []);
  const forgiven = new Set(save.forgiven || []);
  const byKey = new Map();
  for (const row of save.purchases || []) {
    const id = `${row.key}@${row.at}`;
    if (refunded.has(id)) continue;
    const price = forgiven.has(id) ? 0 : Math.max(row.price, floorOfKey(row.key, resolve));
    const had = byKey.get(row.key);
    if (!had || price < had.price || (price === had.price && row.at < had.at)) byKey.set(row.key, { key: row.key, id, price, at: row.at });
  }
  return [...byKey.values()];
}

export function golfCoins(save) {
  const most = mostOneHolePays(LARGEST_EVENT_MULTIPLIER);
  let total = 0;
  for (const block of Object.values(save.devices || {})) total += Math.min(block.coins || 0, (block.holes || 0) * most);
  return total;
}

// A day slot counts only for a day the shop was open and that has come, by the reading device's clock: claiming
// tomorrow by moving the clock forward pays nothing until tomorrow. A one-off claim with a day of its own (a yearly
// race's year, from its race day; Volume Two's chapters, from the volume's opening day: claimDueOn) counts the same way
// (m8 14b).
export function claimedCoins(save, today = dayKey()) {
  let total = 0;
  for (const [key, coins] of Object.entries(save.claimed || {})) {
    const [source, ...rest] = key.split(":");
    // Own entries only: a key named for something every object has ("constructor") is not a source or an id.
    const row = Object.hasOwn(CLAIM_SOURCES, source) ? CLAIM_SOURCES[source] : null;
    const id = rest.join(":");
    const due = row ? claimDueOn(source, id) : "";
    if (due && due > today) continue;
    // A source that lists its ids pays only those, each at most its own amount.
    // A source's `unpaid` ids are amounts, never claims (quest:v2-yearly, m8 14b): they pay nothing.
    const most = !row || row.unpaid?.includes(id) ? 0 : row.ids ? (Object.hasOwn(row.ids, id) ? row.ids[id] : 0) : row.most;
    total += Math.min(coins, Number(most) || 0, MOST_ONE_CLAIM);
  }
  const days = save.claim_days || {};
  for (const [row, slots] of Object.entries(days)) {
    const [source, month] = row.split(":");
    const daily = Object.hasOwn(DAILY_SOURCES, source) ? DAILY_SOURCES[source] : null;
    const most = daily?.most ?? 0;
    // A source that shares another's day (delivery_part) counts only what that one left of its most that day.
    const shared = daily?.shares ? days[`${daily.shares}:${month}`] : null;
    const sharedMost = daily?.shares ? DAILY_SOURCES[daily.shares].most : 0;
    slots.forEach((coins, i) => {
      const day = `${month}-${String(i + 1).padStart(2, "0")}`;
      if (!coins || !shopIsOpen(day) || day > today) return;
      // A source paid only on certain days (the car show's Saturday) counts nothing on any other.
      if (daily?.only && !daily.only(day)) return;
      const room = daily?.shares ? Math.max(0, sharedMost - Math.min(sharedMost, shared?.[i] || 0)) : most;
      total += Math.min(coins, most, room);
    });
  }
  return total;
}

// The Home & Garden counter's furnishings and seed packets, bought any number of times (format 10's `bought`): every copy
// on every device at its piece's own price, never less than its kind's floor, so a copy the Catalogue does not know (a
// newer build's) still costs the higher of the two kinds' floors. An overspend between two devices offline shows as a balance of 0 that later
// earnings pay back, as `spent` does.
const COUNTED_KINDS = ["furnishing", "seed"];
export function spentOnCopies(save) {
  let total = 0;
  for (const block of Object.values(save.devices || {})) {
    for (const [id, n] of Object.entries(block.bought || {})) {
      const item = catalogueItem(id);
      const counted = item?.kind === "furnishing" || item?.kind === "seed";
      const price = counted ? priceOfPiece(item) : null;
      const floor = counted ? floorOf(item.kind) : Math.max(...COUNTED_KINDS.map(floorOf));
      total += Math.max(0, Math.floor(Number(n) || 0)) * Math.max(floor, Number.isFinite(price) ? price : 0);
    }
  }
  return total;
}

export function spentPerDevice(save) {
  let total = 0;
  for (const block of Object.values(save.devices || {})) total += block.spent || 0;
  return total;
}

// The wallet: what the player can spend.
//   resolve(key) -> a kind id, for shop pieces the Catalogue does not know yet (src/economy/collections.js)
//   `short`: how far spending runs past every coin ever earned, with every claimed slot counted: 0 for a passport that
//     adds up. More than 0 means purchases waiting to be forgiven, or per-device spending nothing can account for.
//   `toForgive`: entries that cover an overspend, newest first. The store records them once (`withForgiven`), so the
//   balance never drops when the player earns more, and nothing already given is charged again.
// The last day any slot can be for: forgiveness counts every claimed slot, whatever the device's clock says.
const ANY_DAY = "9999-12-31";

export function wallet(save, resolve, today = dayKey()) {
  const golf = golfCoins(save);
  const earned = golf + claimedCoins(save, today);
  const owned = charges(save, resolve);
  const spentOnce = owned.reduce((sum, row) => sum + row.price, 0);
  const copies = spentOnCopies(save);
  const spent = spentOnce + spentPerDevice(save) + copies;
  const raw = earned - spent;
  // Only a true double spend is forgiven: worked out with every claimed slot counted, so a slot that is not yet due by
  // this device's clock (another device's later UTC day, or a clock moved forward and back) is never a reason to forgive.
  // Until its day comes, the balance shows 0 and later earnings pay it back.
  const rawAll = golf + claimedCoins(save, ANY_DAY) - spent;
  // Only one-each purchases are ever forgiven, and only for the shortfall they make themselves: copies of furnishings and
  // packets bought past what was earned (two devices offline) show as a balance of 0 that later earnings pay back, and
  // never free an unrelated purchase (review of #316, 2026-11-23).
  const onceAll = rawAll + copies;
  const toForgive = [];
  if (onceAll < 0) {
    let short = -onceAll;
    const newestFirst = owned.filter((row) => row.price > 0).sort((a, b) => b.at - a.at || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
    for (const row of newestFirst) {
      if (short <= 0) break;
      toForgive.push(row.id);
      short -= row.price;
    }
  }
  return { balance: Math.max(0, raw), earned, owned: owned.map((row) => row.key), toForgive, short: Math.max(0, -rawAll) };
}

// Whether a key is held: bought and not refunded.
export function ownsPurchase(save, key) {
  const refunded = new Set(save.refunds || []);
  return (save.purchases || []).some((row) => row.key === key && !refunded.has(`${row.key}@${row.at}`));
}
