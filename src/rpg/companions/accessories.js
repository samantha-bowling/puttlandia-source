// Accessories (Ministry Permits milestone 6, step 6.15; docs/design/m6-companions-conversations-desk.md 1.10): small
// things a companion wears, never better or worse (the Companion Contract, rule 6). PURE.
//
// Two slots, opened by Bond through the Unlocks table: `accessory:1:<companion>` at Firm friends, `accessory:2:<id>`
// at Inseparable. What is worn is on the household entry, `worn: { neck, head, at }`, latest wins across devices
// (src/lib/ministry-record.js). Putting one on never uses it up.
//
// Where they come from. Built here: the earned ones, never sold, worked out from progress and never stored: the
// Register tag, once a neck slot opens, and a province's Freedom scarf in its colours, once the player has the Freedom
// of it. Waiting: the everyday ones at the
// Pro Shop's Home & Garden counter (not built yet; the Catalogue kind `accessory` is appended for them) and a rival's
// grudging rosette (step 6.8). Every kind is listed now so the page, the garden and the record already know them.
import { isOpen } from "@/rpg/unlocks";

// Each kind: its slot, the kinds it never fits, and how it is had. Hats go on the birds too (the owner, 2026-11-23: their
// heads are round; the wear placement pass fits each hat to its head). What never fits is a kind with nothing for the
// slot to hold on to: no neck (the crabs, the frogs, the koi) or no head of its own (the crabs).
const NO_NECK = ["hermit-crab", "shore-crab", "reef-crab", "frog", "giant-frog", "koi"];
const NO_HEAD = ["hermit-crab", "shore-crab", "reef-crab"];
export const ACCESSORIES = Object.freeze([
  { id: "bandana", slot: "neck", from: "counter", never: NO_NECK, colours: ["#E04B5A", "#3B6FD8", "#F2B33D"] },
  { id: "bow", slot: "neck", from: "counter", never: NO_NECK, colours: ["#F28DB2", "#7C5CD6", "#2BB673"] },
  { id: "bell", slot: "neck", from: "counter", never: NO_NECK, colours: ["#E5B93A", "#C0392B"] },
  { id: "hat", slot: "head", from: "counter", never: NO_HEAD, colours: ["#E8C97A", "#C98B3E"] }, // the straw boater
  { id: "feathered", slot: "head", from: "counter", never: NO_HEAD, colours: ["#5B8A4A", "#F4ECD8"] }, // a feather at the side
  { id: "scarf", slot: "neck", from: "freedom", never: NO_NECK, colours: null }, // a province's colours
  { id: "rosette", slot: "neck", from: "rival", never: NO_NECK, colours: ["#2BB673", "#3B6FD8"] },
  // Batch 2 (the owner's companion-wear, 2026-11-23): four for the neck, four for the head, all from the counter.
  { id: "daisies", slot: "neck", from: "counter", never: NO_NECK, colours: ["#E8A825", "#F9F5EC"] }, // the daisy chain
  { id: "bowtie", slot: "neck", from: "counter", never: NO_NECK, colours: ["#B63735", "#F9F5EC"] },
  { id: "tag", slot: "neck", from: "counter", never: NO_NECK, colours: ["#E8A825", "#574836"] }, // the luggage tag
  { id: "satchel", slot: "neck", from: "counter", never: NO_NECK, colours: ["#7C6A4E", "#E8E4DE"] },
  { id: "bobble", slot: "head", from: "counter", never: NO_HEAD, colours: ["#2A3F8F", "#F9F5EC"] }, // the bobble hat
  { id: "cap", slot: "head", from: "counter", never: NO_HEAD, colours: ["#B63735", "#F9F5EC"] }, // the sports cap
  { id: "goggles", slot: "head", from: "counter", never: NO_HEAD, colours: ["#574836", "#BFE3E8"] },
  { id: "partyhat", slot: "head", from: "counter", never: NO_HEAD, colours: ["#E98AA6", "#F9F5EC"] },
]);
export const SLOTS = Object.freeze(["neck", "head"]);
// Which slot each Unlocks row opens (the first open slot is the neck; the second, the head).
export const SLOT_UNLOCK = Object.freeze({ neck: 1, head: 2 });
// The bond step whose moment opens the neck slot (Firm friends: the Unlocks table's `per("bond", 2, "accessory:1:*")`,
// src/rpg/unlocks.js; a test keeps the two in step). Its moment says the Register tag comes with it.
export const NECK_BOND_STEP = 2;
const HELD_ID = /^(bandana|bow|bell|hat|feathered|scarf|rosette|daisies|bowtie|tag|satchel|bobble|cap|goggles|partyhat)(:[a-z0-9-]{1,60})?$/;

export const accessoryOf = (id) => ACCESSORIES.find((a) => a.id === String(id || "").split(":")[0]) || null;

// Whether a slot is open for a companion: by its Bond, through the Unlocks table.
export const slotOpen = (slot, companionId, progress) => Boolean(SLOT_UNLOCK[slot]) && isOpen(`accessory:${SLOT_UNLOCK[slot]}:${companionId}`, progress);

// The Register tag (owner, 2026-11-30): the Clerk issues one, in the Register's kraft and ink, the day any companion in
// the household first reaches the bond that opens the neck slot, so that slot never opens on nothing. Earned, never
// sold, worked out from progress like the Freedom scarf, and never stored. One fits every companion with a neck.
export const REGISTER_TAG = Object.freeze({ id: "tag:register", accessory: "tag", colours: ["#D9B36C", "#1F1B4D"], register: true });
export const registerTagHeld = (progress) => Object.keys(progress?.bond || {}).some((id) => slotOpen("neck", id, progress));

// What the player holds: today, the earned ones only. `provinces`: [{ id, name, colors: { accent, wall } }].
//   [{ id: "tag:register", accessory: "tag", colours, register: true }] once a neck slot has opened, then
//   [{ id: "scarf:<province>", accessory: "scarf", colours: [accent, wall], province, name }]
export function heldAccessories(progress, provinces = []) {
  const out = registerTagHeld(progress) ? [{ ...REGISTER_TAG, colours: [...REGISTER_TAG.colours] }] : [];
  for (const province of provinces) {
    if (!province?.id || !isOpen(`keepsake:freedom:${province.id}`, progress)) continue;
    out.push({ id: `scarf:${province.id}`, accessory: "scarf", colours: [province.colors?.accent || "#F2B33D", province.colors?.wall || "#1F1B4D"], province: province.id, name: province.name || province.id });
  }
  return out;
}

// Whether one fits a companion of a kind (its slot and its `never` list).
export const fits = (held, kind) => {
  const accessory = accessoryOf(held?.accessory || held?.id);
  return Boolean(accessory) && !(accessory.never || []).includes(kind);
};

// The household with one companion wearing something (or nothing: `heldId` null) in a slot. Returns the same state
// when it cannot be worn: the slot shut, not held, or it does not fit.
export function wear(state, { companionId, slot, heldId, held = [], progress = {}, now = Date.now() }) {
  const list = state?.companions?.list;
  const entry = Array.isArray(list) ? list.find((c) => c.id === companionId) : null;
  if (!entry || !SLOTS.includes(slot) || !slotOpen(slot, companionId, progress)) return state;
  if (heldId !== null) {
    const thing = held.find((h) => h.id === heldId);
    if (!thing || !HELD_ID.test(heldId) || accessoryOf(heldId)?.slot !== slot || !fits(thing, entry.kind)) return state;
  }
  const worn = { neck: entry.worn?.neck || "", head: entry.worn?.head || "", at: now, [slot]: heldId || "" };
  if ((entry.worn?.[slot] || "") === worn[slot]) return state;
  return { ...state, companions: { ...state.companions, list: list.map((c) => (c.id === companionId ? { ...c, worn } : c)) } };
}

// What a companion wears that can be drawn now: [{ slot, accessory, colours }]. A worn thing no longer held (the
// Freedom of a province can only grow, but a copy of the game may not know a newer kind) is simply not drawn.
export function wornOf(entry, held = []) {
  const out = [];
  for (const slot of SLOTS) {
    const id = entry?.worn?.[slot];
    if (!id) continue;
    const thing = held.find((h) => h.id === id);
    const accessory = accessoryOf(id);
    if (!thing || !accessory || accessory.slot !== slot) continue;
    out.push({ slot, accessory: accessory.id, colours: thing.colours || accessory.colours });
  }
  return out;
}
