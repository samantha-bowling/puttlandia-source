// What the Pro Shop's Home & Garden counter has sold the player, as the layer holds it (docs/design/home-garden-counter.md,
// phase 3). PURE: the save's own records in (format 10's `bought` copies, the purchases), nothing stored twice.
//   boughtFurnishings(copies) -> { "<piece>@<look>": n }       the tray's bought looks (trayKey, src/game/home-layout.js)
//   boughtAccessories(save)   -> [{ id, accessory, colours, name, look }]  for the companion's page
//   packetsHeld(copies, garden) -> [{ id, item, left }]        seed packets bought and not yet sown
//   packetSowing(item, garden) -> { plant, colorway?, surface?, surprise? }  what a packet comes up as

import { HOME_PIECES, PLANTS, packetSown } from "@/game/home-layout";
import { catalogueItem } from "@/economy/catalogue";
import { surpriseOutcome } from "@/economy/home-seasons";
import { ownsPurchase } from "@/economy/wallet";
import { accessoryOf } from "@/rpg/companions/accessories";

const COPY = /^shop-home-[a-z0-9-]{1,60}$/;

export function boughtFurnishings(copies = {}) {
  const out = {};
  for (const [id, n] of Object.entries(copies || {})) {
    const item = COPY.test(id) ? catalogueItem(id) : null;
    if (item?.kind !== "furnishing" || !HOME_PIECES[item.base] || !(n > 0)) continue;
    out[`${item.base}@${id}`] = n;
  }
  return out;
}

// One each, held once bought and not undone. Its held id is "<kind>:<shop id>" (accessories.js's HELD_ID).
export function boughtAccessories(save) {
  const out = [];
  const seen = new Set();
  for (const row of save?.purchases || []) {
    if (seen.has(row.key)) continue;
    seen.add(row.key);
    const item = COPY.test(row.key) ? catalogueItem(row.key) : null;
    if (item?.kind !== "accessory" || !accessoryOf(item.base) || accessoryOf(item.base).from !== "counter" || !ownsPurchase(save, row.key)) continue;
    if (row.key.length > 60) continue;
    const id = `${item.base}:${row.key}`;
    out.push({ id, accessory: item.base, colours: Array.isArray(item.colors) ? [...item.colors] : accessoryOf(item.base).colours, name: item.name, look: row.key });
  }
  return out;
}

export function packetsHeld(copies = {}, garden = null) {
  const out = [];
  for (const [id, n] of Object.entries(copies || {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const item = COPY.test(id) ? catalogueItem(id) : null;
    if (item?.kind !== "seed") continue;
    if (!item.surprise && !PLANTS[item.base]) continue;
    const left = Math.max(0, (n || 0) - packetSown(garden, id));
    if (left > 0) out.push({ id, item, left });
  }
  return out;
}

// A Surprise comes up as its seeded draw for the packet's number (the next one sown of that id), the same on every device.
export function packetSowing(item, garden = null) {
  if (item?.kind !== "seed") return null;
  if (item.surprise) {
    const outcome = surpriseOutcome(item, String(packetSown(garden, item.id) + 1));
    return outcome && PLANTS[outcome.plant] ? { plant: outcome.plant, ...(outcome.colorway ? { colorway: outcome.colorway } : {}), surprise: true } : null;
  }
  if (!PLANTS[item.base]) return null;
  return { plant: item.base, ...(item.colorway ? { colorway: item.colorway } : {}), ...(item.surface ? { surface: item.surface } : {}) };
}

// Arrange's Shop tab (docs/home.md 10, decision 1): the counter's furnishings put down in the garden before they are
// bought. What Done would buy: every placed copy of a shop look past what is held. `onSale` [{ id, base, price }].
//   -> { rows: [{ id, key, copies, price }], copies, coins }
export function shopBill(pieces = [], held = {}, onSale = []) {
  const placed = {};
  for (const p of pieces) if (p.look) placed[`${p.piece}@${p.look}`] = (placed[`${p.piece}@${p.look}`] || 0) + 1;
  const rows = [];
  for (const piece of onSale) {
    const key = `${piece.base}@${piece.id}`;
    const copies = Math.max(0, (placed[key] || 0) - (held[key] || 0));
    if (copies > 0 && Number.isFinite(piece.price)) rows.push({ id: piece.id, key, copies, price: piece.price });
  }
  return { rows, copies: rows.reduce((n, row) => n + row.copies, 0), coins: rows.reduce((n, row) => n + row.copies * row.price, 0) };
}

// What `held` allows Arrange to put down while the Shop tab is open: as many of each look on sale as the garden can take.
export function heldWithShop(held = {}, onSale = [], room = 80) {
  const out = { ...held };
  for (const piece of onSale) {
    const key = `${piece.base}@${piece.id}`;
    out[key] = (held[key] || 0) + room;
  }
  return out;
}
