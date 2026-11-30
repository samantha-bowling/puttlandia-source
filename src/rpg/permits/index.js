import { hashString } from "@/game/rng";
import { DISPENSATION_ITEMS, PERMIT_ITEMS } from "@/economy/ministry-items";
import { priceOf } from "@/economy/prices";
import { shopIsOpen } from "@/economy/config";
import { ownsPurchase, wallet } from "@/economy/wallet";
import { isPlaying } from "@/rpg/runtime";
import { isOpen } from "@/rpg/unlocks";

// Permits (docs/rpg-design.md 7, milestone 3 step 3.3): comfort tools, never power. PURE.
//
// The record (`state.permits`, cleaned and joined in src/lib/ministry-record.js):
//   given      { id: day }        the one chosen with the appointment, free (owner, 2026-11-14)
//   issued     { id: { day, no } } the ceremony done at the Records Office, and the permit's serial
//   carried    [id]               in the wallet, at most its sleeves (Grades 1, 3 and 6: the Unlocks table)
//   carriedAt  ms                 when the wallet was last changed (the later choice wins a join)
// A bought permit is a purchase in the save (`permit-<id>`), paid through the wallet like any Catalogue item: the
// record never holds coins.

// The survey permits (rpg-design 7.2), in the window's order. `icon` names the drawing (src/rpg/ui/Permits.jsx).
export const SURVEY = Object.freeze(["spirit-level", "pocket-watch", "ordnance-survey", "rangefinder"]);
// The dispensations (rpg-design 7.3, step 3.4): they change the card, never the ball. Their rules are ./dispensations.js.
export const DISPENSATIONS = Object.freeze(["mulligan-voucher", "water-wings", "gimme-ribbon", "preferred-lie"]);
// Every permit, survey first: the window's, the drawer's and the wallet's order.
export const ALL_PERMITS = Object.freeze([...SURVEY, ...DISPENSATIONS]);
const ITEM = Object.freeze(Object.fromEntries([...PERMIT_ITEMS, ...DISPENSATION_ITEMS].map((row) => [row.permit, row])));
const entry = (id, kind) => [id, Object.freeze({ id, kind, item: ITEM[id].id, tier: ITEM[id].tier, grade: ITEM[id].grade })];
export const PERMITS = Object.freeze(Object.fromEntries([...SURVEY.map((id) => entry(id, "survey")), ...DISPENSATIONS.map((id) => entry(id, "dispensation"))]));
export const isDispensation = (id) => DISPENSATIONS.includes(id);
export const isPermit = (id) => typeof id === "string" && Object.hasOwn(PERMITS, id);

// The first permit, chosen with the appointment: one of the survey permits open at Grade 1.
export const FIRST_CHOICES = Object.freeze(SURVEY.filter((id) => isOpen(`permit:${id}`, { grade: 1 })));

const EMPTY = Object.freeze({ given: Object.freeze({}), issued: Object.freeze({}), carried: Object.freeze([]), carriedAt: 0 });
export const permitsOf = (state) => state?.permits || EMPTY;

export const priceOfPermit = (id) => (isPermit(id) ? priceOf("permit", PERMITS[id].tier) : null);

// Whether the player holds it: chosen with the appointment, or bought and not undone.
export function owns(state, save, id) {
  if (!isPermit(id)) return false;
  return Object.hasOwn(permitsOf(state).given, id) || ownsPurchase(save || {}, PERMITS[id].item);
}
export const ownedPermits = (state, save) => ALL_PERMITS.filter((id) => owns(state, save, id));

// How many sleeves the wallet has (the Unlocks table: Grades 1, 3 and 6).
export function walletSize(progress = {}) {
  return [1, 2, 3].filter((n) => isOpen(`wallet:${n}`, progress)).length;
}

// What is carried, as it counts: held, issued at the counter, and within the wallet's sleeves.
export function carriedOf(state, save, progress = {}) {
  const p = permitsOf(state);
  return p.carried.filter((id) => owns(state, save, id) && Object.hasOwn(p.issued, id)).slice(0, walletSize(progress));
}

// Where the tee's "Change" key goes (mobile sweep #21): "wallet" when an issued permit waits in the drawer to be
// swapped in, "window" when one is held but not yet issued, or could be bought today; null when there is nothing else
// to carry, and the key is hidden rather than opening a window of locked permits.
export function changeView(state, save, { progress = {}, today } = {}) {
  const carried = carriedOf(state, save, progress);
  const issued = permitsOf(state).issued || {};
  const spare = ownedPermits(state, save).filter((id) => !carried.includes(id));
  if (spare.some((id) => Object.hasOwn(issued, id))) return "wallet";
  if (spare.length) return "window";
  return ALL_PERMITS.some((id) => buyProblem(state, save, id, { progress, today }) === null) ? "window" : null;
}

// The first permit can be chosen once, by a player playing, from FIRST_CHOICES.
export function canChooseFirst(state) {
  return isPlaying(state) && Object.keys(permitsOf(state).given).length === 0;
}
export function chooseFirst(state, id, { today }) {
  if (!canChooseFirst(state) || !FIRST_CHOICES.includes(id)) return state;
  const p = permitsOf(state);
  return { ...state, permits: { ...p, given: { ...p.given, [id]: today } } };
}

// Why it cannot be bought now, or null: "unknown", "locked" (not open at this grade), "owned", "closed" (coins are
// spendable from the shop's opening), or "short".
export function buyProblem(state, save, id, { progress = {}, today }) {
  if (!isPermit(id)) return "unknown";
  if (!isOpen(`permit:${id}`, progress)) return "locked";
  if (owns(state, save, id)) return "owned";
  if (!shopIsOpen(today)) return "closed";
  if (wallet(save, undefined, today).balance < priceOfPermit(id)) return "short";
  return null;
}

// A serial for the permit's document: six figures, the same every time for this player and permit.
export function serialOf(seed, id) {
  return (hashString(`permit|${seed}|${id}`) % 900000) + 100000;
}

// The issuing ceremony, done once per permit: its day and serial, and into the wallet if a sleeve is free. A permit not
// held, or one already issued, leaves the record as it is.
export function issue(state, save, id, { today, seed, now, progress = {} }) {
  if (!owns(state, save, id)) return state;
  const p = permitsOf(state);
  if (Object.hasOwn(p.issued, id)) return state;
  const issued = { ...p.issued, [id]: { day: today, no: serialOf(seed, id) } };
  const carriedNow = carriedOf({ ...state, permits: { ...p, issued } }, save, progress);
  const carried = carriedNow.length < walletSize(progress) ? [...carriedNow, id] : carriedNow;
  return { ...state, permits: { ...p, issued, carried, carriedAt: carried === carriedNow ? p.carriedAt : now } };
}

// Carry a permit, swapping `drop` out when the wallet is full; or put one back in the drawer.
export function carry(state, save, id, { drop = null, now, progress = {} }) {
  const p = permitsOf(state);
  if (!owns(state, save, id) || !Object.hasOwn(p.issued, id)) return state;
  const now0 = carriedOf(state, save, progress);
  if (now0.includes(id)) return state;
  let carried;
  if (now0.length < walletSize(progress)) carried = [...now0, id];
  else if (drop && now0.includes(drop)) carried = now0.map((one) => (one === drop ? id : one));
  else return state;
  return { ...state, permits: { ...p, carried, carriedAt: now } };
}
export function putBack(state, save, id, { now, progress = {} }) {
  const p = permitsOf(state);
  const now0 = carriedOf(state, save, progress);
  if (!now0.includes(id)) return state;
  return { ...state, permits: { ...p, carried: now0.filter((one) => one !== id), carriedAt: now } };
}

// A permit that shows itself once, the first time it can (the Ordnance Survey opens by itself on the first hole after
// it is issued, owner 2026-11-14), and is then a key.
export const hasShown = (state, id) => (permitsOf(state).shown || []).includes(id);
export function markShown(state, id) {
  if (!isPermit(id) || hasShown(state, id)) return state;
  const p = permitsOf(state);
  return { ...state, permits: { ...p, shown: [...(p.shown || []), id].sort() } };
}

// The fine print: one dealt clause per permit, by its serial; it does nothing, which is the joke (rpg-design 7.7).
export const FINE_PRINT = 8;
export const finePrintOf = (no) => `permFine_${Math.abs(Number(no) || 0) % FINE_PRINT}`;
