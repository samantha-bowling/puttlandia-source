// Favours and chains: the corkboard (docs/design/m5-pastimes.md section 5). PURE: plain data in, plain data out.
//
// Someone in town, or in a province where the player is a Regular or better, has a small problem. Talking to them
// offers their note; pinned, it waits on the corkboard (three at most, no timers) until the thing it asks for is
// done, through a pastime the player already plays (an ask, src/rpg/asks.js), and then they take it down: a heart,
// a little pay, once. About once a week a chain: red string across the town's friendships, the thing at the end of
// it, and back down the string to a punchline.
//
// What is dealt is the same for everyone (`rpg|favours|<day>`, `rpg|chain|<week>`); what a player is offered is what
// they can do (`canDo`): a view once postcards are met, a vegetable once the garden is theirs, a gnome once the census
// is open and it is out where they can reach. A favour's id is its day and its person, so its note is worked out
// again from the id on any device, any day: nothing but ids and days is kept (save.ministry.favours).

import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex, dayKeyOf } from "@/lib/clock";
import { canHold } from "@/lib/conditions";
import { pickPeople } from "@/lib/places";
import { PUTTINGTON } from "@/lib/story-places";
import { FIRST_PLANTS, PLANTS } from "@/game/home-layout";
import { DISTRICTS } from "@/game/district-layout";
import { districtPeople, personByKey, townPeople } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { tiesOf } from "@/people/web";
import { FAVOUR_PAY } from "@/economy/sources";
import { MAX_PINNED } from "@/lib/ministry-record";
import { askCondition } from "@/rpg/asks";
import { matches } from "@/rpg/quests/engine";
import { placeOf } from "@/rpg/census";
import { viewByKey, viewsIn } from "@/rpg/pastimes/views";
import { castOn } from "@/rpg/pastimes/gnomes";
import { FOUNDING_FISH, bitingToday, fishById } from "@/rpg/pastimes/fishing";
import { feudsOn } from "@/people/web";
import { districtFeudsOn } from "@/people/world-web";
import { feudIdOf } from "@/rpg/conversation/feuds";
import { boardAsks, keptOutQuest, sideSigned } from "@/rpg/sides";
import { memoriesOf } from "@/rpg/ledger";
import { delegateOf, preludeFavourOf } from "@/rpg/compendium/prelude";

export { MAX_PINNED };
export const CLAIMS = Object.freeze(["favour_a", "favour_b", "favour_c"]);
export const CHAIN_CLAIM = "chain";
export const PAY = FAVOUR_PAY;
// Favours open on the third day after the prologue ends (5.4).
export const OPENS_AFTER = 3;
// Three people in Puttington carry a favour each day, and one in each province where the player is a Regular.
export const IN_TOWN = 3;
// The template asks, in the order a person's own seed tries them.
export const TEMPLATE_KINDS = Object.freeze(["view", "crop", "gnome", "carry", "hello", "fish"]);
// Fish favours are dealt from this day on, so a note dealt before it (and perhaps pinned) is worked out again with the
// same words: the template kinds and written favours before it are what they were.
export const FISH_ASKS_FROM = "2026-11-17";
// Choice favours (a side at the parish notice board, 5.3) are dealt from this day on, so a note dealt before it is
// worked out again with the same words.
export const SIDE_ASKS_FROM = "2026-11-22";
// A choice favour is dealt only while its feud has at least this many days left (the day dealt counts).
export const SIDE_DAYS_LEFT = 2;
const kindsOn = (day) => (day >= FISH_ASKS_FROM ? TEMPLATE_KINDS : TEMPLATE_KINDS.filter((kind) => kind !== "fish"));
export const TEMPLATE_WORDINGS = 3;
// How far ahead a dealt favour must be able to happen (5.3: "only what can happen").
export const POSSIBLE_DAYS = 7;

export const seedOf = (day) => `rpg|favours|${day}`;
export const favourId = (day, person) => `${day}.${person}`;
export function partsOf(id) {
  const text = String(id || "");
  const dot = text.indexOf(".");
  return dot === 10 ? { day: text.slice(0, 10), person: text.slice(11) } : null;
}

// --- Who asks ---------------------------------------------------------------------------------------------------

// The people who can carry a favour: Puttington's keepers and walkers, and each founding or generated province's
// locals (the households and the Chronicle's residents do not walk up to the player).
const townFolk = () => townPeople().map((p) => ({ key: p.key, kind: p.kind }));
function folkOf(place) {
  if (place === PUTTINGTON) return townFolk();
  const district = DISTRICTS[place];
  return district ? districtPeople(district).map((p) => ({ key: p.key, kind: p.kind, role: p.role })) : [];
}
const canAsk = (key) => /^(keeper|walker|local):/.test(String(key || ""));

// The day's givers: [{ person, place }]. `provinces`: the provinces where the player is a Regular or better (each
// province's pick has its own seed, so the same province gives the same person to everyone). `avoid`: people already
// giving something today (the day's errands), so nobody holds out two things at once.
export function giversOn(day, { provinces = [], avoid = [] } = {}) {
  const out = pickPeople(`${seedOf(day)}|${PUTTINGTON}`, { from: townFolk(), count: IN_TOWN, avoid }).map((person) => ({ person, place: PUTTINGTON }));
  for (const place of [...provinces].sort()) {
    // A delegate on their province's arrival day is the latecomer's prelude (its id), never an ordinary giver.
    const prelude = preludeFavourOf(day, delegateOf(place));
    const [person] = pickPeople(`${seedOf(day)}|${place}`, { from: folkOf(place), count: 1, avoid: prelude ? [...avoid, prelude.person] : avoid });
    if (person) out.push({ person, place });
  }
  return out;
}

// --- What they ask ----------------------------------------------------------------------------------------------

// The hand-written favours, by person (5.7). Each: { id, ask, note, thanks }, the note and thanks as string keys. A
// person with written favours asks one of them on two days in three, while one can happen; a template otherwise.
// Append only: a pinned favour's note is worked out again from its day and person.
// `from`: the first day the favour can be dealt (left out: always).
const written = (id, ask, note, thanks, from = "") => Object.freeze({ id, ask: Object.freeze(ask), note, thanks, from });
export const WRITTEN = Object.freeze({
  "keeper:post": [written("tribunal", { ask: "view", view: "pink-beak-atoll:tribunal" }, "favW_post_tribunal", "favWT_post_tribunal")],
  "walker:ranger": [written("fennimore", { ask: "gnome", gnome: "fennimore" }, "favW_ranger_fennimore", "favWT_ranger_fennimore")],
  "local:fondant-hills:tearoom-proprietor": [written("pie", { ask: "carry" }, "favW_proprietor_pie", "favWT_proprietor_pie")],
  "local:windmill-canton:west-miller": [written("sails", { ask: "view", view: "windmill-canton:windmills-dusk" }, "favW_miller_sails", "favWT_miller_sails")],
  "keeper:clubhouse": [written("pumpkin", { ask: "crop", plant: "pumpkin" }, "favW_clubhouse_pumpkin", "favWT_clubhouse_pumpkin")],
  "keeper:garage": [written("level", { ask: "carry" }, "favW_garage_level", "favWT_garage_level")],
  "walker:astronaut": [written("rocket", { ask: "view", view: "lunar-dairy:rocket" }, "favW_astronaut_rocket", "favWT_astronaut_rocket")],
  "local:lunar-dairy:stargazer": [written("cows", { ask: "view", view: "lunar-dairy:cows-moon" }, "favW_stargazer_cows", "favWT_stargazer_cows")],
  "local:pink-beak-atoll:lifeguard": [written("lagoon", { ask: "view", view: "pink-beak-atoll:lagoon" }, "favW_lifeguard_lagoon", "favWT_lifeguard_lagoon")],
  "keeper:gazette": [written("square", { ask: "view", view: "puttington:square" }, "favW_gazette_square", "favWT_gazette_square")],
  "local:fondant-hills:head-judge": [written("strawberry", { ask: "crop", plant: "strawberry" }, "favW_judge_strawberry", "favWT_judge_strawberry")],
  "local:windmill-canton:turn-counter": [written("windmills", { ask: "view", view: "windmill-canton:windmills" }, "favW_counter_windmills", "favWT_counter_windmills")],
  "walker:tour-guide": [written("cake", { ask: "view", view: "fondant-hills:cake" }, "favW_guide_cake", "favWT_guide_cake")],
  "walker:hiker": [written("sunflower", { ask: "crop", plant: "sunflower" }, "favW_hiker_sunflower", "favWT_hiker_sunflower")],
  // Fish (from FISH_ASKS_FROM).
  "walker:angler": [written("perch", { ask: "fish", fish: "drizzle-perch" }, "favW_angler_perch", "favWT_angler_perch", FISH_ASKS_FROM)],
  "local:windmill-canton:lock-keeper": [written("pike", { ask: "fish", fish: "lockkeepers-pike" }, "favW_lockkeeper_pike", "favWT_lockkeeper_pike", FISH_ASKS_FROM)],
  "local:pink-beak-atoll:flamingo-registrar": [written("tang", { ask: "fish", fish: "tribunal-tang" }, "favW_registrar_tang", "favWT_registrar_tang", FISH_ASKS_FROM)],
});

// Whether an ask can happen within the week from `day`: a view whose moment can come round, a gnome out that day.
export function possible(ask, day) {
  if (!askCondition(ask)) return false;
  if (ask.ask === "view") {
    const view = viewByKey(ask.view);
    return Boolean(view) && canHold(view.when, { day, days: POSSIBLE_DAYS });
  }
  if (ask.ask === "gnome") return castOn(day).includes(ask.gnome);
  if (ask.ask === "crop") return Boolean(PLANTS[ask.plant]);
  if (ask.ask === "fish") return fishPossible(ask.fish, day);
  if (ask.ask === "side") return Boolean(ask.feud);
  return true;
}

// A fish can be asked for when it is found, never the legendary, and about at its water on a day within the week.
export function fishPossible(id, day) {
  const fish = fishById(id);
  if (!fish || fish.legendary) return false;
  for (let d = 0; d < POSSIBLE_DAYS; d++) if (bitingToday(fish.water, dayKeyOf(dayIndex(day) + d)).some((f) => f.id === id)) return true;
  return false;
}

// The everyday fish of a place's own waters (never a rare one or the legendary): what a template asks for.
const fishAt = (place) => FOUNDING_FISH.filter((f) => f.water.startsWith(`${place}:`) && !f.rare && !f.legendary);

// The people a person can send the player to say hello to: their ties that day who walk up to people.
const friendsOf = (person, day) => tiesOf(person, day).map((tie) => (tie.a === person ? tie.b : tie.a)).filter((key) => canAsk(key) && key !== person);

// A person's template ask on a day, or null when none can happen.
function templateAsk(person, place, day) {
  const rng = createSeededRng(`${seedOf(day)}|${person}|ask`);
  const order = TEMPLATE_KINDS.map((kind) => ({ kind, at: hashString(`${seedOf(day)}|${person}|${kind}`) })).sort((a, b) => a.at - b.at || (a.kind < b.kind ? -1 : 1));
  const kinds = new Set(kindsOn(day));
  for (const { kind } of order) {
    if (!kinds.has(kind)) continue;
    let ask = null;
    if (kind === "view") {
      const views = viewsIn(place).filter((view) => possible({ ask: "view", view: view.key }, day));
      if (views.length) ask = { ask: "view", view: views[Math.floor(rng() * views.length)].key };
    } else if (kind === "crop") {
      // The plants before the counter's: a favour asks for a crop anyone can grow from the gift and the rounds.
      const plants = [...FIRST_PLANTS].sort();
      ask = { ask: "crop", plant: plants[Math.floor(rng() * plants.length)] };
    } else if (kind === "gnome") {
      const out = castOn(day);
      if (out.length) ask = { ask: "gnome", gnome: out[Math.floor(rng() * out.length)] };
    } else if (kind === "carry") {
      ask = { ask: "carry" };
    } else if (kind === "hello") {
      const friends = friendsOf(person, day);
      if (friends.length) ask = { ask: "hello", person: friends[Math.floor(rng() * friends.length)] };
    } else if (kind === "fish") {
      const fish = fishAt(place).filter((f) => fishPossible(f.id, day));
      if (fish.length) ask = { ask: "fish", fish: fish[Math.floor(rng() * fish.length)].id };
    }
    if (ask && possible(ask, day)) return ask;
  }
  return null;
}

// --- A small choice: a side at the parish notice board (5.3) ---------------------------------------------------------
//
// Asked by someone who is in neither side (owner, 2026-11-18): the two in the quarrel carry the board's key at their
// own bubble already. Signing either side, or keeping out of it, answers it (owner, 2026-11-18: a neutral answer is
// paid too); so does the feud ending while the note is pinned.

// The feuds live in a place on a day: Puttington's web, or a province's own.
function feudsIn(place, day) {
  try {
    return place === PUTTINGTON ? feudsOn(day) : DISTRICTS[place] ? districtFeudsOn(place, day) : [];
  } catch {
    return [];
  }
}
// The feud an id names ("feud:<a>|<b>|<since>"), or null: looked for on the day it began, in Puttington or in the
// province of a local in it.
export function feudById(id) {
  const match = /^feud:(.+)\|(.+)\|(\d{4}-\d{2}-\d{2})$/.exec(String(id || ""));
  if (!match) return null;
  const local = [match[1], match[2]].map((key) => /^local:([^:]+):/.exec(key)?.[1]).find(Boolean);
  return feudsIn(local || PUTTINGTON, match[3]).find((feud) => feudIdOf(feud) === id) || null;
}
// The feud a side ask names, or null.
export const feudOfAsk = (ask) => (ask?.ask === "side" ? feudById(ask.feud) : null);
// The side ask `person` makes on `day`, or null. At most one person a place a day asks it, while a feud there has
// days left: the first of the place's day's givers (as dealt before anyone is set aside) in neither side; in a
// province, on one day in two.
function sideAskOf(person, place, day) {
  if (day < SIDE_ASKS_FROM) return null;
  const feud = feudsIn(place, day).find((f) => dayIndex(f.until) - dayIndex(day) >= SIDE_DAYS_LEFT);
  if (!feud || person === feud.a || person === feud.b) return null;
  if (place !== PUTTINGTON && hashString(`${seedOf(day)}|${place}|side`) % 2 !== 0) return null;
  const dealt = pickPeople(`${seedOf(day)}|${place}`, { from: folkOf(place), count: place === PUTTINGTON ? IN_TOWN : 1, avoid: [] });
  const asker = dealt.find((key) => key !== feud.a && key !== feud.b);
  return asker === person ? { ask: "side", feud: feudIdOf(feud) } : null;
}
// Whether a pinned side favour is answered (`today`): a side signed, the player kept out, or the feud over.
export function sideSettled(state, favour, today) {
  const feud = feudOfAsk(favour?.ask);
  if (!feud) return false;
  if (dayIndex(today) >= dayIndex(feud.until)) return true;
  return !boardAsks(state?.ledger, feud);
}
// How a side favour was answered: "signed", "out" (kept out of it) or "over" (the feud ended first).
export function sideOutcome(state, favour) {
  const feud = feudOfAsk(favour?.ask);
  if (!feud) return "over";
  if (sideSigned(state?.ledger, feud)) return "signed";
  const quest = keptOutQuest(feud);
  return [feud.a, feud.b].some((person) => memoriesOf(state?.ledger, person).some((m) => m.quest === quest)) ? "out" : "over";
}
// The thanks for a side favour by how it was answered (string keys).
export function sideThanks(favour, outcome) {
  if (outcome === "over") return "favThanksOver_side";
  return `${outcome === "out" ? "favThanksOut_side" : "favThanks_side"}_${favour.temperament || "sunny"}`;
}
// Whether a pinned note is met: a fact it waited for came, or (a side) the board closed.
export const isMet = (state, pinned, today) => Boolean(pinned?.met) || (pinned ? sideSettled(state, favourById(pinned.id), today) : false);

// Where a favour sends the player, besides the person who asked: a view's place, a friend's place.
function targetOf(ask) {
  if (ask.ask === "view") return viewByKey(ask.view)?.place || null;
  if (ask.ask === "hello") return placeOf(ask.person);
  if (ask.ask === "fish") return placeOfWater(fishById(ask.fish)?.water);
  return null;
}
const placeOfWater = (water) => (typeof water === "string" && water.includes(":") ? water.slice(0, water.indexOf(":")) : null);

// What a favour pays: Puttington alone 40, one province 50, two places 60 (5.3).
export function payOf(place, ask) {
  const places = [...new Set([place, targetOf(ask)].filter(Boolean))];
  if (places.length >= 2) return PAY.two;
  return places[0] === PUTTINGTON ? PAY.town : PAY.province;
}

// The favour `person` asks on `day`, worked out again from those two alone, or null when they ask none that can
// happen: { id, day, person, place, ask, note, thanks, written, pay, temperament }. `note` and `thanks` are string
// keys; a template's note is `favAsk_<kind>_<temperament>_<n>` and its thanks `favThanks_<kind>_<temperament>`.
export function favourOf(day, person) {
  // A delegate on their province's arrival day: the latecomer's prelude (src/rpg/compendium/prelude.js), done for love.
  const prelude = preludeFavourOf(day, person);
  if (prelude) return prelude;
  if (!canAsk(person)) return null;
  const place = placeOf(person);
  if (!place) return null;
  const temperament = temperamentOf(person) || "sunny";
  const id = favourId(day, person);
  const side = sideAskOf(person, place, day);
  if (side) {
    const n = 1 + (hashString(`${seedOf(day)}|${person}|wording`) % TEMPLATE_WORDINGS);
    return { id, day, person, place, ask: side, note: `favAsk_side_${temperament}_${n}`, thanks: `favThanks_side_${temperament}`, written: null, pay: payOf(place, side), temperament };
  }
  const mine = (WRITTEN[person] || []).filter((entry) => (!entry.from || day >= entry.from) && possible(entry.ask, day));
  const roll = hashString(`${seedOf(day)}|${person}|written`);
  if (mine.length && roll % 3 !== 0) {
    const entry = mine[Math.floor(roll / 3) % mine.length];
    return { id, day, person, place, ask: entry.ask, note: entry.note, thanks: entry.thanks, written: entry.id, pay: payOf(place, entry.ask), temperament };
  }
  const ask = templateAsk(person, place, day);
  if (!ask) return null;
  const n = 1 + (hashString(`${seedOf(day)}|${person}|wording`) % TEMPLATE_WORDINGS);
  return { id, day, person, place, ask, note: `favAsk_${ask.ask}_${temperament}_${n}`, thanks: `favThanks_${ask.ask}_${temperament}`, written: null, pay: payOf(place, ask), temperament };
}

export const favourById = (id) => {
  const parts = partsOf(id);
  return parts ? favourOf(parts.day, parts.person) : null;
};

// The day's favours (the same for everyone with the same provinces): [favour].
export function favoursOn(day, options = {}) {
  return giversOn(day, options).map(({ person }) => favourOf(day, person)).filter(Boolean);
}

// --- The player ---------------------------------------------------------------------------------------------------

export const favoursOf = (state) => state?.favours || { pinned: [], done: {} };

// Whether favours are open: the prologue ended OPENS_AFTER days ago or more.
export function favoursOpen(state, today) {
  const done = state?.quests?.prologue?.done;
  return typeof done === "string" && dayIndex(today) - dayIndex(done) >= OPENS_AFTER;
}

// Whether this player can do what a favour asks. `can`: { from (placesOpenTo), views (postcards met), garden (the
// cottage is theirs), gnomesHere (the gnomes dealt to them today, by id), census (open), fishing (Hazard's notes
// handed over), board (feud) -> whether the parish board still asks the player about that feud }.
export function canDo(favour, { from = [], views = false, garden = false, census = false, gnomesHere = [], fishing = false, board = () => false } = {}) {
  const open = new Set(from.map((p) => p.place));
  if (!open.has(favour.place)) return false;
  const ask = favour.ask;
  if (ask.ask === "view") return views && open.has(viewByKey(ask.view)?.place);
  if (ask.ask === "crop") return garden;
  if (ask.ask === "gnome") return census && gnomesHere.includes(ask.gnome);
  if (ask.ask === "hello") return open.has(placeOf(ask.person));
  if (ask.ask === "fish") return fishing && open.has(placeOfWater(fishById(ask.fish)?.water));
  if (ask.ask === "side") {
    const feud = feudOfAsk(ask);
    return Boolean(feud) && Boolean(board(feud));
  }
  return true;
}

export const isPinned = (state, id) => favoursOf(state).pinned.some((pin) => pin.id === id);
export const isDone = (state, id) => Boolean(favoursOf(state).done[id]);
export const chainOpen = (state) => Boolean(favoursOf(state).chain && !favoursOf(state).chain.done);
// Notes on the board: pinned favours, and an open chain (it counts as one).
export const boardCount = (state) => favoursOf(state).pinned.length + (chainOpen(state) ? 1 : 0);

const withFavours = (state, favours) => ({ ...state, favours });

// Pin a note. `now`: ms. `instead`: a pinned favour's id to take down first, when the board is full. Returns
// { state, into: "pinned" | "already" | "full" }.
export function pin(state, id, now, instead = null) {
  const f = favoursOf(state);
  if (f.pinned.some((p) => p.id === id) || f.done[id]) return { state, into: "already" };
  let pinned = f.pinned;
  if (instead) pinned = pinned.filter((p) => p.id !== instead);
  if (pinned.length + (chainOpen(state) ? 1 : 0) >= MAX_PINNED) return { state, into: "full" };
  return { state: withFavours(state, { ...f, pinned: [...pinned, { id, at: now }] }), into: "pinned" };
}

// Take a note down: back to its person, who still has it while it is dealt (nothing is lost).
export function takeDown(state, id) {
  const f = favoursOf(state);
  if (!f.pinned.some((p) => p.id === id)) return state;
  return withFavours(state, { ...f, pinned: f.pinned.filter((p) => p.id !== id) });
}

// A fact reported: any pinned favour waiting for it is now met (it happened after the note was pinned, because only
// facts reported while it is pinned are looked at). Returns { state, met: [ids] }.
export function noteFact(state, fact, day) {
  const f = favoursOf(state);
  const met = [];
  const pinned = f.pinned.map((p) => {
    if (p.met) return p;
    const favour = favourById(p.id);
    if (!favour || !matches(askCondition(favour.ask), fact)) return p;
    met.push(p.id);
    return { ...p, met: day };
  });
  return met.length ? { state: withFavours(state, { ...f, pinned }), met } : { state, met };
}

// The first of the day's favour claims not yet taken (`claimed(source)`), or null once all three are.
export const freeClaim = (claimed) => CLAIMS.find((source) => !claimed(source)) || null;

// Hand a met favour over (or take down the note of someone who has gone, `gone`): it comes down with "Thank you!",
// pays and warms its person. Returns null when it cannot be handed over, or { state, favour, claims:
// [[source, day, coins]], facts }. `claimed(source, day)` says whether a day's slot is taken.
// The pay is filed under the day the favour was dealt, not the day it is handed over, so the same favour handed over
// on two devices on different days takes one slot and pays once after a join (final review M5F-02). Three a dealt day
// at most, as before it was three a day.
// People who have left the casts since favours began: their notes still come down paid (m5 5.1). A note from
// anyone else not in the registry (an id nobody was ever dealt) comes down unpaid.
export const GONE_GIVERS = Object.freeze([]);
const everGave = (person) => Boolean(personByKey(person)) || GONE_GIVERS.includes(person);

const sameFeud = (a, b) => a?.ask?.ask === "side" && b?.ask?.ask === "side" && a.ask.feud === b.ask.feud;

export function handOver(state, id, { today, claimed = () => false, gone = false }) {
  const f = favoursOf(state);
  const pinnedNote = f.pinned.find((p) => p.id === id);
  const favour = favourById(id);
  if (!pinnedNote || !favour || (!isMet(state, pinnedNote, today) && !gone)) return null;
  // One feud, one pay: a choice whose quarrel another note has already been paid for comes down thanked but unpaid
  // (two devices can each pin a note for one feud, and the join keeps both; final review M5F-03).
  const paidFeud = favour.ask.ask === "side" && Object.keys(f.done).some((done) => done !== id && sameFeud(favourById(done), favour));
  // A note dealt after today (only a hand-made save has one) comes down unpaid.
  // A prelude's favour is done for love: it pays nothing and takes none of the day's three slots.
  const source = !favour.love && everGave(favour.person) && !paidFeud && favour.day <= today ? freeClaim((slot) => claimed(slot, favour.day)) : null;
  const claims = source ? [[source, favour.day, favour.pay]] : [];
  const next = withFavours(state, { ...f, pinned: f.pinned.filter((p) => p.id !== id), done: { ...f.done, [id]: today } });
  const facts = gone ? [] : [{ kind: "favour.done", data: { person: favour.person, favour: id } }];
  // A choice's thanks say how it was answered.
  const thanked = favour.ask.ask === "side" ? { ...favour, thanks: sideThanks(favour, sideOutcome(state, favour)) } : favour;
  return { state: next, favour: thanked, claims, facts };
}

// What the day's people have to say about favours (offers, src/dialogue/offers.js): [{ id, to, key, favour }]. A
// dealt favour this player can do, neither pinned nor done, is offered by its person ("fav-offer|<id>"); a pinned
// favour that is met is handed over to its person ("fav-give|<id>", their thanks).
export function offersFor(state, { today, dealt = [], can = {} }) {
  if (!favoursOpen(state, today)) return [];
  const f = favoursOf(state);
  const out = [];
  for (const p of f.pinned) {
    if (!isMet(state, p, today)) continue;
    const favour = favourById(p.id);
    if (favour) out.push({ id: `fav-give|${p.id}`, to: favour.person, key: favour.ask.ask === "side" ? sideThanks(favour, sideOutcome(state, favour)) : favour.thanks, favour });
  }
  // One note a feud at a time: a choice already pinned answers for the same quarrel.
  const pinnedFeuds = new Set(f.pinned.map((p) => favourById(p.id)?.ask).filter((ask) => ask?.ask === "side").map((ask) => ask.feud));
  for (const favour of dealt) {
    if (f.done[favour.id] || f.pinned.some((p) => p.id === favour.id) || !canDo(favour, can)) continue;
    if (favour.ask.ask === "side" && pinnedFeuds.has(favour.ask.feud)) continue;
    if (out.some((o) => o.to === favour.person)) continue;
    out.push({ id: `fav-offer|${favour.id}`, to: favour.person, key: favour.note, favour });
  }
  return out;
}

// --- Chains ---------------------------------------------------------------------------------------------------------

// The week a day is in, as an ISO week ("2026-W47"): chains are the week's.
export function weekOf(day) {
  const index = dayIndex(day);
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday 0
  const thursday = dayKeyOf(index - weekday + 3);
  const year = Number(thursday.slice(0, 4));
  const jan4 = dayIndex(`${year}-01-04`);
  const jan4Weekday = (new Date(`${year}-01-04T00:00:00Z`).getUTCDay() + 6) % 7;
  const week = 1 + Math.floor((dayIndex(thursday) - (jan4 - jan4Weekday)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}
// The week's Monday, as a day key: the day the chain's ties are read on.
export function mondayOf(week) {
  const [year, w] = [Number(week.slice(0, 4)), Number(week.slice(6))];
  const jan4 = dayIndex(`${year}-01-04`);
  const jan4Weekday = (new Date(`${year}-01-04T00:00:00Z`).getUTCDay() + 6) % 7;
  return dayKeyOf(jan4 - jan4Weekday + (w - 1) * 7);
}

// The things passed along a generated chain (string keys `favThing_<id>`). Append only.
export const THINGS = Object.freeze(["chair", "ladder", "tin", "umbrella", "key", "table", "barrow", "urn"]);
export const PAYOFFS = 3;

// The two written chains (5.7). `people` in order from the one who asks first; `lines` the string keys each says;
// `ask` what the last one wants; `keepsake` the story mark it leaves (a keepsake for the shelf, once keepsakes are
// built: Catalogue kind `keepsake`). The recipe's third person is whoever the Proprietor knows in the Canton.
const WRITTEN_CHAINS = Object.freeze([
  Object.freeze({
    id: "hammer",
    people: ["local:windmill-canton:stallholder", "local:windmill-canton:west-miller", "local:windmill-canton:lock-keeper"],
    ask: { ask: "view", view: "windmill-canton:windmills-dusk" },
    keepsake: "keepsake:chain:hammer",
  }),
  Object.freeze({
    id: "recipe",
    people: ["keeper:clubhouse", "local:fondant-hills:tearoom-proprietor", "{canton}"],
    ask: { ask: "view", view: "windmill-canton:millstream" },
    keepsake: "keepsake:chain:recipe",
  }),
]);
export const writtenChains = () => WRITTEN_CHAINS;

function castWritten(chain, monday) {
  const people = chain.people.map((key) => {
    if (key !== "{canton}") return key;
    const friend = friendsOf("local:fondant-hills:tearoom-proprietor", monday).find((k) => placeOf(k) === "windmill-canton");
    return friend || "local:windmill-canton:west-miller";
  });
  return { id: chain.id, written: true, people, ask: chain.ask, keepsake: chain.keepsake, things: null };
}

// A generated chain, along Puttington's own ties (so it never changes when a province opens), or null: three or four
// people, each a tie of the last, the last asking for a template ask (never a hello: the string is the hello).
function castGenerated(week) {
  const monday = mondayOf(week);
  const rng = createSeededRng(`rpg|chain|${week}`);
  const folk = townFolk().map((p) => p.key);
  const length = rng() < 0.5 ? 3 : 4;
  for (let tries = 0; tries < 8; tries++) {
    const people = [folk[Math.floor(rng() * folk.length)]];
    while (people.length < length) {
      const last = people[people.length - 1];
      const next = friendsOf(last, monday).filter((k) => placeOf(k) === PUTTINGTON && !people.includes(k)).sort();
      if (!next.length) break;
      people.push(next[Math.floor(rng() * next.length)]);
    }
    if (people.length < 3) continue;
    const last = people[people.length - 1];
    const ask = templateAsk(last, PUTTINGTON, monday);
    if (!ask || ask.ask === "hello") continue;
    const things = people.slice(1).map((_, i) => THINGS[(hashString(`rpg|chain|${week}|thing`) + i) % THINGS.length]);
    const payoff = 1 + (hashString(`rpg|chain|${week}|payoff`) % PAYOFFS);
    return { id: "generated", written: false, people, ask, keepsake: null, things, payoff };
  }
  return null;
}

// The week's chain for this player, or null: a written chain while it is unfinished and its places are open
// (`from`), in the week's seeded order, then the generated one. `told(mark)`: whether a story mark is in the Ledger
// (a written chain is done once). The same for everyone with the same places open and the same chains done.
export function chainOf(week, { from = [], told = () => false } = {}) {
  const open = new Set(from.map((p) => p.place));
  const monday = mondayOf(week);
  const order = WRITTEN_CHAINS.map((chain) => ({ chain, at: hashString(`rpg|chain|${week}|${chain.id}`) })).sort((a, b) => a.at - b.at);
  // About one week in two a written chain comes first, while there is one to come.
  if (hashString(`rpg|chain|${week}|written`) % 2 === 0) {
    for (const { chain } of order) {
      if (told(chain.keepsake)) continue;
      const cast = castWritten(chain, monday);
      if (cast.people.every((key) => open.has(placeOf(key))) && open.has(viewByKey(chain.ask.view)?.place)) return { ...cast, week };
    }
  }
  const generated = castGenerated(week);
  return generated ? { ...generated, week } : null;
}

// Where a chain stands, from its `link` (5.8's record): with k people,
//   0 .. k-2   "go": talk to people[link + 1]
//   k-1        "ask": do what the last one asked
//   k          "give": hand it to the last one
//   k+1 .. 2k-1 "back": back down the string, to people[2k - 1 - link]
//   2k         "done"
export function stageOf(chain, link) {
  const k = chain.people.length;
  if (link <= k - 2) return { stage: "go", person: chain.people[link + 1], at: link + 1 };
  if (link === k - 1) return { stage: "ask", person: chain.people[k - 1], at: k - 1 };
  if (link === k) return { stage: "give", person: chain.people[k - 1], at: k - 1 };
  if (link < 2 * k) return { stage: "back", person: chain.people[2 * k - 1 - link], at: 2 * k - 1 - link };
  return { stage: "done", person: null, at: -1 };
}

const chainRecord = (state) => favoursOf(state).chain || null;
// Whether a week's chain is finished: the record's own, or one of the weeks kept (a join can keep an older chain).
export const chainFinished = (state, week) => {
  const f = favoursOf(state);
  return Boolean((f.chain && f.chain.id === week && f.chain.done) || (f.weeks || []).includes(week));
};

// The chain the player is on, with its cast, or null. `from` and `told` as chainOf.
export function currentChain(state, options = {}) {
  const record = chainRecord(state);
  if (!record || record.done) return null;
  const chain = chainOf(record.id, options);
  return chain ? { ...chain, link: record.link } : null;
}

// Begin the week's chain (the first person's note pinned). Returns { state, into: "pinned" | "full" | "already" }.
export function pinChain(state, week, instead = null) {
  const f = favoursOf(state);
  if (chainOpen(state)) return { state, into: "already" };
  if (chainFinished(state, week)) return { state, into: "already" };
  let pinned = f.pinned;
  if (instead) pinned = pinned.filter((p) => p.id !== instead);
  if (pinned.length >= MAX_PINNED) return { state, into: "full" };
  return { state: withFavours(state, { ...f, pinned, chain: { id: week, link: 0, done: "" } }), into: "pinned" };
}

// Take the chain down (it waits with its first person; begun again from the start).
export function takeChainDown(state) {
  const f = favoursOf(state);
  if (!chainOpen(state)) return state;
  const { chain, ...rest } = f;
  void chain;
  return withFavours(state, rest);
}

// A fact while the chain waits on its ask: the ask is met (link k-1 to k).
export function chainFact(state, chain, fact) {
  const record = chainRecord(state);
  if (!record || record.done || !chain || stageOf(chain, record.link).stage !== "ask") return { state, met: false };
  if (!matches(askCondition(chain.ask), fact)) return { state, met: false };
  return { state: withFavours(state, { ...favoursOf(state), chain: { ...record, link: record.link + 1 } }), met: true };
}

// Talking to the chain's next person moves it on. Returns null when they are not the next, or { state, stage,
// person, claims, facts, keepsake, done }: a hand-over warms its person; the last one pays `chain` (under the week's
// Monday) and leaves the keepsake's story mark.
export function chainTalk(state, chain, person, { today }) {
  const record = chainRecord(state);
  if (!record || record.done || !chain) return null;
  const at = stageOf(chain, record.link);
  if (at.person !== person || at.stage === "ask" || at.stage === "done") return null;
  const link = record.link + 1;
  const done = stageOf(chain, link).stage === "done";
  const facts = at.stage === "give" || at.stage === "back" ? [{ kind: "favour.done", data: { person, favour: `${record.id}#${record.link}` } }] : [];
  if (done) facts.push({ kind: "pastime.finished", data: { pastime: "favour" } });
  const next = { ...record, link, done: done ? today : "" };
  const f = favoursOf(state);
  const weeks = done ? [...new Set([record.id, ...(f.weeks || [])])] : f.weeks;
  return {
    state: withFavours(state, { ...f, chain: next, ...(weeks ? { weeks } : {}) }),
    stage: at.stage,
    person,
    // Filed under the chain's week (its Monday), so a chain finished on two devices pays once after a join (M5F-02).
    claims: done ? [[CHAIN_CLAIM, mondayOf(record.id), PAY.chain]] : [],
    facts,
    keepsake: done ? chain.keepsake : null,
    done,
  };
}

// What is said in a chain, as a string key and its args (`who` turns a person's key into words). The first person's
// offer is `startLine`; every talk after it says `talkLine(chain, link)`, the line for the link it moves on from:
//   0 .. k-3   a middle person: "{prev} can have it back, once {next} returns my {thing}"
//   k-2        the last person, with their ask (`ask` set: the note shows what they want)
//   k          handed to the last person: "here, take the {thing} back to {prev}"
//   k+1 .. 2k-2 back down the string: "here's {prev}'s {thing}"
//   2k-1       the first person: the payoff
// Written chains have their own lines: `favC_<id>_start` and `favC_<id>_<link>`.
const thingKey = (chain, i) => `favThing_${chain.things[Math.max(0, Math.min(chain.things.length - 1, i))]}`;
export function startLine(chain, who = (key) => key) {
  if (chain.written) return { key: `favC_${chain.id}_start`, args: { canton: who(chain.people[2]) } };
  return { key: "favChainStart", args: { next: who(chain.people[1]), thing: thingKey(chain, 0) } };
}
export function talkLine(chain, link, who = (key) => key) {
  const k = chain.people.length;
  const name = (i) => who(chain.people[i]);
  const ask = link === k - 2 ? chain.ask : null;
  if (chain.written) return { key: `favC_${chain.id}_${link}`, args: { canton: name(2) }, ask };
  if (link <= k - 3) return { key: "favChainMiddle", args: { prev: name(link), next: name(link + 2), thing: thingKey(chain, link + 1) }, ask };
  if (link === k - 2) return { key: "favChainLast", args: { prev: name(k - 2) }, ask };
  if (link === k) return { key: "favChainHanded", args: { prev: name(k - 2), thing: thingKey(chain, k - 2) }, ask };
  const j = 2 * k - 1 - link; // the person being handed back to
  if (j >= 1) return { key: "favChainBack", args: { prev: name(j - 1), thing: thingKey(chain, j - 1) }, ask };
  return { key: `favChainPayoff_${chain.payoff}`, args: {}, ask };
}
// The talk links of a chain of k people, in order (the written chains' line keys are these).
export const talkLinks = (k) => [...Array(k - 1).keys(), ...Array.from({ length: k }, (_, i) => k + i)];

// What the chain's people have to say (offers): the person the chain is waiting on says the line for the link it
// is on ("fav-chain|<week>|<link>"); with no chain open, the week's first person offers it ("fav-chain|<week>|start").
// `can`: what the player can do (as offersFor takes it); a new chain is only offered when its last ask is one they can do.
export function chainOffers(state, { today, from = [], told = () => false, can = null }) {
  if (!favoursOpen(state, today)) return [];
  const record = chainRecord(state);
  const week = weekOf(today);
  if (record && !record.done) {
    const chain = chainOf(record.id, { from, told });
    if (!chain) return [];
    const at = stageOf(chain, record.link);
    if (at.stage === "ask" || at.stage === "done") return [];
    return [{ id: `fav-chain|${record.id}|${record.link}`, to: at.person, chain, line: talkLine(chain, record.link) }];
  }
  if (record && record.id === week) return []; // this week's is done
  if (chainFinished(state, week)) return []; // done on another device, before a join kept an older chain
  const chain = chainOf(week, { from, told });
  if (!chain) return [];
  const open = new Set(from.map((p) => p.place));
  if (!chain.people.every((key) => open.has(placeOf(key)))) return [];
  const last = chain.people[chain.people.length - 1];
  if (can && !canDo({ place: placeOf(last), ask: chain.ask }, { ...can, from })) return [];
  return [{ id: `fav-chain|${week}|start`, to: chain.people[0], chain, line: startLine(chain) }];
}
