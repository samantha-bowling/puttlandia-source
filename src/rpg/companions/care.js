// Companions' rules (docs/rpg-design.md 12.2, the owner's decisions of 2026-11-07 and 2026-11-11). PURE: a state
// (the layer's record, src/rpg/store.js) and a day in, the next state out.
//
// - Form C: the player picks a kind on the Register of Kinds; that animal waits in the garden in the coat ticked on the
//   form; then three names on file, and the stamp (owner, 2026-11-19: a tap picks the kind, never a dealt three; no
//   random draws, no boxes). `dealOffer` and `dealAgain` stay for the save's `deal` field and the pinned offers, but no
//   screen deals any more.
// - Care: Feed, Brush and Play, each once a day, each with three choices. Each animal loves one choice of each, seeded
//   and its own, learned from how it reacts and never listed. Care only ever gives: bond, and nothing else (the first
//   care of the day is the day's bond point; no coins, owner 2026-11-11). Nothing is ever lost by being away.
// - Bond is a Track (src/rpg/tracks.js, `bond`), worked out from the Ledger: how many days it was cared for, in how
//   many ways, and how often with what it loves.
import { hasStory } from "@/lib/ledger";
import { createSeededRng, hashString } from "@/game/rng";
import { CARE_WAYS, COMPANION_POOL, NAMES, STORY_NAMES, STORY_TIER, coatOf, kindOf, staysHome, storyMarkOf } from "@/rpg/companions/pool";
import { isPlaying } from "@/rpg/runtime";
import { isOpen } from "@/rpg/unlocks";
import { progressOf } from "@/rpg/progress";
import { routineData } from "@/rpg/companions/routine";
import { markDated } from "@/rpg/compendium/opens";
import { dayKey } from "@/lib/clock";

// At most this many companions in a household (far above Common's five; later tiers add more kinds).
export const MAX_COMPANIONS = 24;
export const OFFER_SIZE = 3;
// A companion's id: "c" and eight base-36 characters, made once at adoption (two devices adopting at once keep both).
export const COMPANION_ID = /^c[0-9a-z]{8}$/;

const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

// The tiers, in the register's order (docs/design/m6-companions-conversations-desk.md 1.1 to 1.4, milestone 6 step
// 6.9). Common and Eccentric kinds are picked on the register and adopted on Form C, as often as the player likes; a
// Provincial, Royal or fantasy kind comes on its own paper, one of each kind per household (owner, 2026-11-14).
export const TIERS = Object.freeze(["common", "eccentric", "provincial", "royal", "fantasy"]);
export const ONE_EACH = Object.freeze(["provincial", "royal", "fantasy"]);

// The Unlocks row that opens a kind: its province's Freeholder for a Provincial one, its tier's row otherwise
// (`companions:common`, `companions:eccentric`, `companions:royal`, `companions:fantasy`).
export function unlockOf(kind) {
  return kind.tier === "provincial" ? `companion:provincial:${kind.province}` : `companions:${kind.tier}`;
}

// The kinds open to this player, by the Unlocks table (src/rpg/unlocks.js): Common from Grade 1, so from the start;
// Eccentric at Grade 5, Royal at 15 (or a champion beaten), a province's Provincial companion at its Freeholder
// standing, fantasy by deep engagement. `progress` is progressOf (src/rpg/progress.js). `tier` keeps one tier.
// A story kind (milestone 8) is never open here: it is never dealt or chosen, and arrives by its story.
export function openKinds(progress = {}, tier = null) {
  return COMPANION_POOL.filter((kind) => kind.tier !== STORY_TIER && (!tier || kind.tier === tier) && isOpen(unlockOf(kind), progress));
}

// The household's own animal of a kind, for a kind it may hold only one of (or null).
export function heldKind(state, kindId) {
  return companionsOf(state).find((c) => c.kind === kindId) || null;
}

// The three waiting in the garden for deal `n` (0, then 1 after "three others", ...): three different kinds where
// there are enough, each with a coat and something the form says about it. `seed` is the player's own (their device),
// so two players see different animals and one player sees the same ones each time they open the form. `tier` is the
// schedule asked for: absent, Common, dealt exactly as it was before there were tiers (a test pins today's offers).
export function dealOffer(seed, n = 0, progress = {}, tier = "common") {
  const which = TIERS.includes(tier) ? tier : "common";
  const rng = createSeededRng(which === "common" ? `form-c|${seed}|${n}` : `form-c|${seed}|${n}|${which}`);
  const open = openKinds(progress, which);
  const kinds = [...open];
  const out = [];
  while (out.length < OFFER_SIZE && kinds.length) {
    const kind = kinds.splice(Math.floor(rng() * kinds.length) % kinds.length, 1)[0];
    out.push({ kind: kind.id, coat: pick(rng, kind.coats).id, line: pick(rng, kind.lines) });
  }
  // Fewer open kinds than places: the rest are other coats of the same kinds.
  while (out.length < OFFER_SIZE && open.length) {
    const kind = pick(rng, open);
    out.push({ kind: kind.id, coat: pick(rng, kind.coats).id, line: pick(rng, kind.lines) });
  }
  return out;
}

// The animal Form C puts in the garden for a kind picked on the register (owner, 2026-11-19: a tap picks the kind):
// that kind in `coatId` (its first coat when absent or not one of its own), and the thing the form says about it,
// seeded by the player's own seed and the kind, so it is the same each time. Null for a kind not open to this player.
export function offerFor(seed, kindId, coatId = null, progress = {}) {
  const kind = kindOf(kindId);
  if (!kind || !openKinds(progress).includes(kind)) return null;
  const coat = coatOf(kind, coatId)?.id || kind.coats[0].id;
  const rng = createSeededRng(`form-c-line|${seed}|${kind.id}`);
  return { kind: kind.id, coat, line: pick(rng, kind.lines) };
}

// The Register of Kinds (1.4): Form C's page in front of the rest. Each schedule a row of plates:
//   [{ id: "A" | "E" | "P" | "R" | "F", tier, plates: [{ kind, open, held: entry | null, household: [entry], opensAt }] }]
// `held` is the one animal of a one-per-household kind (Provincial, Royal, fantasy), which stops a second; `household`
// is every known animal of the kind in the household, for any tier, so a Common or Eccentric plate can say who is home
// while it stays open to adopt again (M6 1.4).
// A schedule with no kinds in the pool is left off. Provincial plates only for provinces in `visited` (no spoilers);
// fantasy plates only once open (never a silhouette, owner). A story kind (milestone 8) has no schedule: it is never
// on the register's tiers to choose from.
export function registerOf(state, progress = {}, { visited = [] } = {}) {
  const seen = new Set(visited);
  const SCHEDULES = [
    ["A", "common"],
    ["E", "eccentric"],
    ["P", "provincial"],
    ["R", "royal"],
    ["F", "fantasy"],
  ];
  return SCHEDULES.map(([id, tier]) => {
    const plates = COMPANION_POOL.filter((kind) => kind.tier === tier)
      .map((kind) => ({ kind: kind.id, open: isOpen(unlockOf(kind), progress), held: ONE_EACH.includes(tier) ? heldKind(state, kind.id) : null, household: companionsOf(state).filter((c) => c.kind === kind.id), opensAt: unlockOf(kind) }))
      .filter((plate) => (tier === "provincial" ? seen.has(kindOf(plate.kind).province) || plate.open : tier === "fantasy" ? plate.open : true));
    return { id, tier, plates };
  }).filter((schedule) => schedule.plates.length);
}

// Three names on file for a chosen animal (the same three whenever the form is opened for it), none already used in
// the household.
export function dealNames(seed, offer, taken = []) {
  const rng = createSeededRng(`names|${seed}|${offer.kind}|${offer.coat}`);
  // The story's names (the duckling's) are never dealt.
  const dealt = NAMES.filter((name) => !STORY_NAMES.includes(name));
  const free = dealt.filter((name) => !taken.includes(name));
  const pool = free.length >= 3 ? [...free] : [...dealt];
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length) % pool.length, 1)[0]);
  return out;
}

// The household's companions, oldest first. A story companion whose volume has not opened yet by the reading device's
// clock (`day`) is kept in the record but not shown (m8 14b): one brought home on a device whose clock ran forward.
export function companionsOf(state, day = dayKey()) {
  const list = Array.isArray(state?.companions?.list) ? state.companions.list : [];
  return list.some((c) => !storyDated(c, day)) ? list.filter((c) => storyDated(c, day)) : list;
}
const storyDated = (companion, day) => {
  const mark = storyMarkOf(kindOf(companion?.kind));
  return !mark || markDated(mark, day);
};

export function companionOf(state, id) {
  return companionsOf(state).find((c) => c.id === id) || null;
}

// A companion this copy of the game can draw and care for. The save keeps companions of kinds it does not know (a newer
// copy's kinds, from another device), so they survive; everything that shows or asks about one skips them (review A4).
export const isKnown = (companion) => Boolean(companion && kindOf(companion.kind));
const knownOf = (state, id) => {
  const companion = id ? companionOf(state, id) : null;
  return isKnown(companion) ? companion : null;
};
// A companion that can go out with the player (by the tee, along, in the parade): known, and not one that stays home
// (the water's kinds, owner 2026-11-30). A save that already has one switched on is simply not followed.
export const goesOut = (companion) => isKnown(companion) && !staysHome(companion.kind);
const outgoing = (state, id) => {
  const companion = knownOf(state, id);
  return goesOut(companion) ? companion : null;
};

// Whether Form C can be filled in: the player plays the layer, and the prologue's question about a companion has been
// asked (whatever they answered: "the form will keep"), and the household has room. From the second animal on, Form C
// opens only from its two keys (the home screen's and "Adopt another" on a page; milestone 6, step 6.14).
export function mayAdopt(state) {
  if (!isPlaying(state)) return false;
  const prologue = state.quests?.prologue;
  // The Clerk's question (the prologue's step 4, "companion") has been answered: a choice is kept, or the story is
  // past it.
  const asked = Boolean(prologue?.done) || Number(prologue?.s) >= 5 || Boolean(prologue?.c?.companion);
  return asked && companionsOf(state).length < MAX_COMPANIONS;
}

// Ask for three others (no screen asks any more, owner 2026-11-19; kept for the save's `deal` field).
export function dealAgain(state) {
  const companions = state.companions || emptyCompanions();
  return { ...state, companions: { ...companions, deal: Math.min(1e6, (companions.deal || 0) + 1) } };
}

export function emptyCompanions() {
  return { list: [], deal: 0, care: { day: "", done: {} } };
}

// Adopt one: the offer chosen and a name from its three. `id` is made by the caller (newCompanionId). Returns the
// state unchanged for anything the form did not offer: a kind whose tier is shut, a kind not of the schedule asked for
// (`tier`, when given), a second animal of a Provincial, Royal or fantasy kind, a coat it does not come in.
// `progress` is progressOf with the provinces in (Standing, for a Provincial kind); without it, the record's own.
export function adopt(state, { offer, name, id, today, seed, tier = null, progress = null }) {
  if (!mayAdopt(state) || !COMPANION_ID.test(String(id))) return state;
  const kind = kindOf(offer?.kind);
  if (!kind || !openKinds(progress || progressOf(state)).includes(kind) || coatOf(kind, offer.coat)?.id !== offer.coat) return state;
  if (tier && kind.tier !== tier) return state;
  if (ONE_EACH.includes(kind.tier) && heldKind(state, kind.id)) return state;
  if (!dealNames(seed, offer, companionsOf(state).map((c) => c.name)).includes(name)) return state;
  const companions = state.companions || emptyCompanions();
  if (companions.list.some((c) => c.id === id)) return state;
  const entry = { id, kind: kind.id, coat: offer.coat, name, since: today };
  return { ...state, companions: { ...companions, list: [...companions.list, entry], deal: 0 } };
}

// A story companion arriving (milestone 8: Volume Two's duckling, m8 7): a `story` kind comes home once its story's mark
// is in the Ledger, named as the player chose, with no form and no room asked for (it counts towards nothing a grade gate
// checks). Its id is the kind's own, the same on every device ("c" and the kind's id padded to eight), so two devices
// that both finish the finale join one duckling. PURE: the state unchanged for anything else, or once she is home.
export const storyCompanionId = (kindId) => `c${String(kindId).replace(/[^0-9a-z]/g, "").slice(0, 7).padEnd(7, "0")}1`;
// `day`: the reading device's day; nothing comes home before its volume's opening day (m8 14b).
export function welcomeStory(state, { kind: kindId, name, today, day = dayKey() }) {
  const kind = kindOf(kindId);
  const mark = storyMarkOf(kind);
  if (!isPlaying(state) || !mark || !state?.ledger || !hasStory(state.ledger, mark) || !markDated(mark, day)) return state;
  if (!STORY_NAMES.includes(name) || !/^\d{4}-\d{2}-\d{2}$/.test(String(today))) return state;
  const companions = state.companions || emptyCompanions();
  if (companions.list.some((c) => c.kind === kind.id)) return state;
  const entry = { id: storyCompanionId(kind.id), kind: kind.id, coat: kind.coats[0].id, name, since: today };
  return { ...state, companions: { ...companions, list: [...companions.list, entry] } };
}

// A new companion id, from a random source (crypto in the browser).
export function newCompanionId(random = defaultRandom) {
  let out = "c";
  for (let i = 0; i < 8; i++) out += "0123456789abcdefghijklmnopqrstuvwxyz"[Math.floor(random() * 36) % 36];
  return out;
}

function defaultRandom() {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : null;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  return Math.random();
}

// --- Care ---

// The way of caring it loves for each way, seeded from its own id: one choice of three.
export function lovedChoice(companion, way) {
  const kind = kindOf(companion?.kind);
  const list = kind?.care[way];
  if (!list?.length) return null;
  return list[hashString(`loves|${companion.id}|${way}`) % list.length].id;
}

// What has been done for each companion today: { feed: true, ... }.
export function caredToday(state, id, today) {
  const care = state?.companions?.care;
  if (!care || care.day !== today) return {};
  return Object.fromEntries((care.done[id] || []).map((way) => [way, true]));
}

// Care for one companion: a way (feed, brush, play) and one of its three choices. Each way once a day. Returns
// { state, fact, loved, first } or null when it cannot be done (unknown, or done already today).
//   fact   companion.cared { companion, how, choice, loved, when, rhythm? }, for the caller to report (`when`, the
//          time of day; `rhythm`, days in a row in its favourite time, src/rpg/companions/routine.js)
//   loved  whether it loves that choice (its reaction says so; nothing else does)
//   first  the first care of the day for this companion (the day's bond point)
export function care(state, { id, way, choice, today, now = new Date() }) {
  if (!isPlaying(state)) return null;
  const companion = companionOf(state, id);
  const kind = kindOf(companion?.kind);
  if (!kind || !CARE_WAYS.includes(way) || !kind.care[way].some((c) => c.id === choice)) return null;
  const done = caredToday(state, id, today);
  if (done[way]) return null;
  const companions = state.companions;
  const care = companions.care?.day === today ? companions.care : { day: today, done: {} };
  const next = { ...care, done: { ...care.done, [id]: [...(care.done[id] || []), way] } };
  const loved = lovedChoice(companion, way) === choice;
  return {
    state: { ...state, companions: { ...companions, care: next } },
    fact: { kind: "companion.cared", data: { companion: id, how: way, choice, loved, ...routineData(state.ledger, id, today, now) } },
    loved,
    first: Object.keys(done).length === 0,
  };
}

// --- By the tee (milestone 6, step 6.17; docs/design/m6-companions-conversations-desk.md 1.10) ---

// Which companion sits by the tee, or null: off by default (holes belong to the ball). One at a time.
export function teeCompanion(state) {
  return outgoing(state, state?.companions?.tee?.id);
}

// Set whether a companion sits by the tee: on for this one is off for any other; off is off for all.
export function setTee(state, id, on, now = Date.now()) {
  if (!isPlaying(state) || !companionOf(state, id) || (on && !goesOut(companionOf(state, id)))) return state;
  const tee = { id: on ? id : "", at: now };
  if ((state.companions.tee?.id || "") === tee.id) return state;
  return { ...state, companions: { ...state.companions, tee } };
}

// --- Comes along (milestone 3, step 3.5; docs/design/reconciliation.md O1) ---

// Which companion comes along, or null: in the car's passenger seat on the map, at the citizen's heels in town and the
// districts. Off by default, one at a time, and its own switch beside the tee's (owner, 2026-11-16).
export function alongCompanion(state) {
  return outgoing(state, state?.companions?.along?.id);
}

// Set whether a companion comes along: on for this one is off for any other; off is off for all.
export function setAlong(state, id, on, now = Date.now()) {
  if (!isPlaying(state) || !companionOf(state, id) || (on && !goesOut(companionOf(state, id)))) return state;
  const along = { id: on ? id : "", at: now };
  if ((state.companions.along?.id || "") === along.id) return state;
  return { ...state, companions: { ...state.companions, along } };
}

// The companion in the ace parade: the one by the tee, else the household's first (decision 16: always there).
export function paradeCompanion(state) {
  return teeCompanion(state) || companionsOf(state).find(goesOut) || null;
}

// Its Bond 5 flourish in the ace parade, from its id: a twirl or a bow.
export const flourishOf = (id) => (hashString(`flourish|${id}`) % 2 ? "twirl" : "bow");

// A tier newly open and not yet seen on the register (milestone 6, step 6.10): the garden's gate gets its pink dot
// until the register has been opened with that tier's kinds on it. Common is open from the start, and a Provincial
// kind arrives by its own letter, so neither counts here. Seen is a story mark, `register:<tier>`.
export const SEEN_TIERS = Object.freeze(["eccentric", "royal", "fantasy"]);
export const seenMark = (tier) => `register:${tier}`;
export function newTiers(state, progress = progressOf(state)) {
  if (!mayAdopt(state)) return [];
  return SEEN_TIERS.filter((tier) => openKinds(progress, tier).length && !hasStory(state.ledger, seenMark(tier)));
}
