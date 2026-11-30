// Postcards: the rack and the franking machine (docs/design/m5-pastimes.md 3; milestone 5, step 3). PURE: views, the
// framing's tier, the pouch, franking and its pay, the day's view. The screens are src/rpg/ui/Postcards.jsx; the
// pictures stay on the device (src/lib/view-pictures.js).
//
// - A view is a subject in a place: its landmark, its high place (a lookout, else a gathering), a keeper at work, and
//   moments that exist only at an hour or in a weather. Puttington and the four founding provinces have theirs written
//   (FOUNDING, m5 3.9); any other province's come from its story places (the contract), never special-cased.
// - The camera asks the engine for each candidate subject's box on screen; the biggest one mostly in frame is the
//   view, and the box judges the tier. A moment is only that moment while its condition holds; otherwise the same
//   subject makes its ordinary view, if the place has one.
// - A card goes into the pouch (twelve at most, a better card of a view replacing the worse); Postmaster Gill franks
//   it at the Post Office, and the rack keeps the best of each view. Pay belongs to the day the card was taken.
import { hashString } from "@/game/rng";
import { districtFor } from "@/game/district-layout";
import { dayIndex } from "@/lib/clock";
import { canHold, holdsIn } from "@/lib/conditions";
import { PUTTINGTON, spotsFor } from "@/lib/story-places";
import { VIEW_PAY } from "@/economy/sources";

export const TIERS = Object.freeze(["postcard", "fine", "perfect"]);
export const POUCH = 12;
// The day's view pays 30 (filed under the day it was taken); a view never franked before pays 20, the first three
// taken in a day.
export const DAY_VIEW_CLAIM = "view";
export const NEW_CLAIMS = Object.freeze(["view_new_1", "view_new_2", "view_new_3"]);
// The first view Gill ever asks for: the duck, from the square (Picture-Perfect is easy there; the Post Office is a
// few steps away).
export const FIRST_VIEW = `${PUTTINGTON}:duck`;
// Hazard's Waters, as a place with views (the rack's heading for the Mere's view).
export const WATERS = "hazards-waters";
// Postcards are met after a delivery round on the fifth day after the prologue, or later (m5 1.5).
export const MET_AFTER = 5;

// The founding places' views (m5 3.9). APPEND ONLY within a place: a view's key is kept in players' racks. `subject`
// is what the engine frames: a story-places spot id, or a person's key (a keeper at work). `when`: a moment's
// condition, as contextOn tags (src/lib/conditions.js). Names and the rack's lines are strings: view_<place>_<id> and
// viewWhen_<place>_<id>.
const local = (place, id) => `local:${place}:${id}`;
export const FOUNDING = Object.freeze({
  [PUTTINGTON]: [
    { id: "duck", kind: "landmark", subject: "duck" },
    { id: "square", kind: "lookout", subject: "fountain" },
    { id: "gill", kind: "person", subject: "keeper:post" },
    { id: "rocket-night", kind: "moment", subject: "rocket", when: ["time:night"] },
    { id: "windmill-breeze", kind: "moment", subject: "windmill", when: ["weather:breezy"] },
  ],
  "pink-beak-atoll": [
    { id: "tribunal", kind: "landmark", subject: "tribunal" },
    { id: "lagoon", kind: "lookout", subject: "lagoon" },
    { id: "registrar", kind: "person", subject: local("pink-beak-atoll", "flamingo-registrar") },
    { id: "flamingo-rain", kind: "moment", subject: "landmark", when: ["weather:showers"] },
  ],
  "fondant-hills": [
    { id: "cake", kind: "landmark", subject: "landmark" },
    { id: "bandstand", kind: "gathering", subject: "bandstand" },
    { id: "proprietor", kind: "person", subject: local("fondant-hills", "tearoom-proprietor") },
    { id: "cake-gold", kind: "moment", subject: "landmark", when: ["time:evening"] },
  ],
  "windmill-canton": [
    { id: "windmills", kind: "landmark", subject: "landmark" },
    { id: "millstream", kind: "gathering", subject: "millstream" },
    { id: "miller", kind: "person", subject: local("windmill-canton", "west-miller") },
    { id: "windmills-dusk", kind: "moment", subject: "landmark", when: ["time:evening"] },
  ],
  "lunar-dairy": [
    { id: "rocket", kind: "landmark", subject: "landmark" },
    { id: "pasture", kind: "pasture", subject: "pasture" },
    { id: "milkbar", kind: "person", subject: local("lunar-dairy", "milkbar-keeper") },
    { id: "cows-moon", kind: "moment", subject: "pasture", when: ["time:night"] },
  ],
  // Hazard's Waters (m5 3.9; the owner, 2026-11-23): the Far Rower's rowboat at the Mere's jetty, framed from the
  // jetty's foot on the map (the map's own landmark, so its subject is "landmark:<stop>:rowboat"). A heading of its
  // own in the rack, after the founding provinces, while the Mere is open; never Gill's ask of the day (dayView deals
  // from the places on the map only).
  [WATERS]: [{ id: "rowboat", kind: "landmark", subject: "landmark:mere-jetty:rowboat" }],
});

const viewOf = (place) => (v) => ({ ...v, place, key: `${place}:${v.id}`, when: v.when || null });

// A province's views from its story places, for any province without its own (m5 3.3): its landmark, its high place
// (a lookout, else a gathering) and a keeper at work. A generated province's dealt moment comes with its pack
// (milestone 7, R10); until then it has none.
function generatedViews(place) {
  const district = districtFor(place);
  if (!district) return [];
  const spots = spotsFor(district);
  const out = [];
  const landmark = spots.find((s) => s.kind === "landmark");
  if (landmark) out.push({ id: "landmark", kind: "landmark", subject: landmark.id });
  const high = spots.find((s) => s.kind === "lookout") || spots.find((s) => s.kind === "gathering");
  if (high) out.push({ id: high.id, kind: high.kind, subject: high.id });
  const keeper = (district.residents || []).find((r) => r.role === "keeper" && r.building);
  if (keeper) out.push({ id: `keeper-${keeper.id}`, kind: "person", subject: local(place, keeper.id), keeper: keeper.building });
  return out;
}

// A place's views: [{ key, place, id, kind, subject, when }].
export function viewsIn(place) {
  return (FOUNDING[place] || generatedViews(place)).map(viewOf(place));
}

// Every view the player can reach (`from`: placesOpenTo(world), Puttington then the provinces in reach).
export function viewsOpen(from) {
  return (from || []).flatMap((p) => viewsIn(p.place));
}

export const viewByKey = (key) => {
  const place = String(key).split(":")[0];
  return viewsIn(place).find((v) => v.key === key) || null;
};

// --- The framing (TUNING) ---

// What a box `b` ({ x, y, width, height }) in a frame of `width` x `height` comes to: the share of b inside, b's area
// and height as shares of the frame's, and its centre as a share across and down.
export function measure(b, { width, height }) {
  const ix = Math.max(0, Math.min(b.x + b.width, width) - Math.max(b.x, 0));
  const iy = Math.max(0, Math.min(b.y + b.height, height) - Math.max(b.y, 0));
  const area = Math.max(1e-6, b.width * b.height);
  return {
    inside: (ix * iy) / area,
    area: area / (width * height),
    tall: b.height / height,
    cx: (b.x + b.width / 2) / width,
    cy: (b.y + b.height / 2) / height,
  };
}

const ON_LINE = 0.06;
const nearLine = (v) => [1 / 3, 1 / 2, 2 / 3].some((line) => Math.abs(v - line) <= ON_LINE);

// The tier a framing earns, 0 (Postcard) to 2 (Picture-Perfect), or -1 (not a postcard of it). `person`: a keeper at
// work, who must face the camera for Picture-Perfect.
export function tierOf(m, { person = false, facing = true } = {}) {
  if (m.inside < 0.6 || m.area < 0.08) return -1;
  const fine = m.inside >= 0.999 && m.tall >= 0.18 && m.tall <= 0.7 && m.cx >= 1 / 3 && m.cx <= 2 / 3 && m.cy >= 1 / 3 && m.cy <= 2 / 3;
  if (!fine) return 0;
  // A moment's condition is part of it being the moment at all: `identify` only offers one while it holds (and a
  // borrowed hour never meets it).
  const placed = nearLine(m.cx) || nearLine(m.cy);
  return placed && (!person || facing) ? 2 : 1;
}

// Which view a picture is: the candidates in `place` (`boundsOf(subject)` gives each subject's box, or null), the
// biggest mostly in frame. A moment counts as itself only while `tags` (contextOn's, the real hour's: never a borrowed
// one) meet its condition; otherwise its subject makes the place's ordinary view of it. Returns { view, tier, m } or
// null (not one of the place's views: a garden-style postcard instead).
export function identify(place, { boundsOf, frame, tags }) {
  let best = null;
  const tagSet = tags instanceof Set ? tags : new Set(tags || []);
  for (const view of viewsIn(place)) {
    if (view.when && !holdsIn(tagSet, view.when)) continue;
    const b = boundsOf(view.subject);
    if (!b || b.inView === false) continue;
    const m = measure(b, frame);
    if (m.inside < 0.6 || m.area < 0.08) continue;
    // A moment beats its subject's ordinary view; otherwise the bigger subject wins.
    const score = m.area * m.inside + (view.when ? 10 : 0);
    if (!best || score > best.score) best = { view, m, score, facing: b.facing !== false };
  }
  if (!best) return null;
  return { view: best.view, m: best.m, tier: tierOf(best.m, { person: best.view.kind === "person", facing: best.facing }) };
}

// --- The record (save.ministry.views; src/lib/ministry-record.js) ---

export const viewsOf = (state) => state?.views || { rack: {}, pouch: {} };
export const postcardsMet = (state) => Boolean(state?.views);

// Postcards are met: the record exists (Gill has asked for the duck).
export function meet(state) {
  return state.views ? state : { ...state, views: { rack: {}, pouch: {} } };
}

// Whether Gill asks for the first view today: the prologue ended `MET_AFTER` days ago or more, and a delivery round
// was finished today.
export function gillAsksFirst(state, today) {
  if (postcardsMet(state)) return false;
  const done = state?.quests?.prologue?.done;
  if (typeof done !== "string" || dayIndex(today) - dayIndex(done) < MET_AFTER) return false;
  const d = state?.deliveries;
  return Boolean(d && d.day === today && d.best >= 0);
}

// Put a card into the pouch: `key` (a view), its `tier`, the `day` taken, this device's id. Returns { state, into }:
//   into "added" | "better" (replaced a worse card, or the latest on a tie) | "kept" (a better card was there) |
//   "full" (twelve other views: ask which to let go, then call again with `instead`).
// `ask`: whether this was Gill's ask the day it was taken (true or false), kept on the card so franking pays the
// day's view from what was asked then, not from the places open when it is franked.
export function pouchAdd(state, { key, tier, day, dev = "", ask = null }, instead = null) {
  const v = viewsOf(state);
  const card = { tier, day, ...(dev ? { dev } : {}), ...(typeof ask === "boolean" ? { ask: ask ? 1 : 0 } : {}) };
  const had = v.pouch[key];
  if (had) {
    if (had.tier > tier) return { state, into: "kept" };
    return { state: { ...state, views: { ...v, pouch: { ...v.pouch, [key]: card } } }, into: "better" };
  }
  let pouch = { ...v.pouch };
  if (Object.keys(pouch).length >= POUCH) {
    if (!instead || !pouch[instead]) return { state, into: "full" };
    delete pouch[instead];
  }
  pouch = { ...pouch, [key]: card };
  return { state: { ...state, views: { ...v, pouch } }, into: "added" };
}

// The cards waiting, oldest first: [{ key, tier, day, dev }]. `dev`: this device's id, to tell the cards here from the
// cards on another device (which hold their pictures there, and are franked there).
export function pouchCards(state, dev = null) {
  const cards = Object.entries(viewsOf(state).pouch)
    .map(([key, c]) => ({ key, ...c }))
    .sort((a, b) => (a.day !== b.day ? (a.day < b.day ? -1 : 1) : a.key < b.key ? -1 : 1));
  if (dev == null) return cards;
  return { here: cards.filter((c) => !c.dev || c.dev === dev), elsewhere: cards.filter((c) => c.dev && c.dev !== dev) };
}

// Frank one card from the pouch: into the rack (the best tier kept, the latest day), out of the pouch, and the pay
// for the day it was taken. `claimed(source, day)` says whether a day claim is already in the save. Returns null for
// a card not in the pouch, or { state, card, better, fresh, claims: [[source, day, coins]], facts }.
export function frank(state, key, { claimed = () => false, dayView = () => null } = {}) {
  const v = viewsOf(state);
  const card = v.pouch[key];
  if (!card) return null;
  const was = v.rack[key];
  const fresh = !was;
  const better = Boolean(was) && card.tier > was.tier;
  const rack = { ...v.rack, [key]: was ? { tier: Math.max(was.tier, card.tier), first: was.first, day: card.day > was.day ? card.day : was.day } : { tier: card.tier, first: card.day, day: card.day } };
  const pouch = { ...v.pouch };
  delete pouch[key];
  const claims = [];
  const facts = [];
  // The day's view, taken that day: 30, filed under that day. A card says whether it was the ask when taken; a card
  // from before it did is asked again (`dayView`).
  const asked = card.ask === 0 || card.ask === 1 ? card.ask === 1 : dayView(card.day) === key;
  if (asked && !claimed(DAY_VIEW_CLAIM, card.day)) {
    claims.push([DAY_VIEW_CLAIM, card.day, VIEW_PAY.day]);
    facts.push({ kind: "pastime.finished", data: { pastime: "postcards" } });
  }
  // A view never franked before: 20, the first three taken that day.
  if (fresh) {
    const free = NEW_CLAIMS.find((source) => !claimed(source, card.day));
    if (free) claims.push([free, card.day, VIEW_PAY.new]);
  }
  return { state: { ...state, views: { rack, pouch } }, card: { key, ...card }, better, fresh, claims, facts };
}

// --- The day's view ---

// The view Gill asks for on `day`: dealt from `rpg|view|<day>` among the views the player can reach whose condition
// can hold that day (an hour always can; a weather only if the day has it), the same for everyone with the same
// places. The first ever is the duck. Returns a view key, or null.
export function dayView(day, from, { first = false } = {}) {
  if (first) return FIRST_VIEW;
  const open = viewsOpen(from).filter((v) => canHold(v.when, { day }));
  if (!open.length) return null;
  return open.reduce((best, v) => (hashString(`rpg|view|${day}|${v.key}`) < hashString(`rpg|view|${day}|${best.key}`) ? v : best)).key;
}

// The rack, a place's tier: each view with its filed card (or null), and whether a card of it waits in the pouch.
export function rackOf(state, place) {
  const v = viewsOf(state);
  return viewsIn(place).map((view) => ({ ...view, card: v.rack[view.key] || null, pouched: Boolean(v.pouch[view.key]) }));
}

export function rackCount(state, from) {
  const v = viewsOf(state);
  const all = viewsOpen(from);
  return { n: all.filter((view) => v.rack[view.key]).length, total: all.length };
}
