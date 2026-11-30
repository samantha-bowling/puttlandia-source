import { dayKey } from "@/lib/clock";
import { contextOn } from "@/dialogue/context";
import { hasStory, markStory, recordFact, remember } from "@/rpg/ledger";
import { isPlaying, rowsOf } from "@/rpg/runtime";
import { isVolumeOpen } from "@/rpg/compendium/engine";
import { VOLUMES } from "@/rpg/compendium/volumes/index";
import { advance, canStart, choose, fill, lettersOpenable, offersFor, openLetter, seeScene, setAside, startGiven } from "@/rpg/quests/engine";
import { builtQuests } from "@/rpg/compendium/build";
import { defsFor, offeredOn, questLine } from "@/rpg/quests/index";
import { QUESTS, SPEAKERS } from "@/rpg/quests/data";
import { feudChoice } from "@/rpg/volume-one";
import { welcomeStory } from "@/rpg/companions/care";
import { withGiftGiven } from "@/lib/ministry-record";
import { forcedOpen } from "@/rpg/dev-volumes";

// The quest engine run against the layer's state (src/rpg/store.js): each fact moves the quests on, a finished quest
// posts its letter and marks the story, and a choice is remembered by the person who asked. Pure functions of a
// state; src/rpg/mount.js wires them to the facts and the town.
//
// Only for a player who has said yes: until then nothing is begun, offered or kept.

const tagsAt = (now) => contextOn(dayKey(now), { now: new Date(now) }).tags;

// What a quest's requirements and lines read beyond the day's tags (milestone 7): the player's story marks, and whether
// a province is open to them. The layer says which provinces are open (setProvinceOpen, from the world store in
// src/rpg/mount.js); until it does, none is, so nothing that needs one begins.
let provinceOpen = () => false;
export function setProvinceOpen(fn) {
  provinceOpen = typeof fn === "function" ? fn : () => false;
}
// Whether a province is open to the player, as quests read it (the Legation's line for a latecomer, m7 9.1).
export const isProvinceOpen = (id) => Boolean(provinceOpen(id));
// `story` also answers "grade:<n>": whether the player has opened the letter for Grade n or higher (`grade:<n>` in the
// record's read list, as src/rpg/promotion.js files it), so a quest waits for a grade the way it waits for a mark, and
// only once the letter has told the player (promotion letters themselves wait for the prologue). Grade 30's chair.
const GRADE_MARK = /^grade:(\d{1,3})$/;
const lettersOpenedTo = (read) => (read || []).reduce((last, id) => (typeof id === "string" && GRADE_MARK.test(id) ? Math.max(last, Number(id.slice(6))) : last), 1);
// Milestone 8 adds three readers: today's `day` (for a live day, `requires.live`), `volumeOpen(id)` (the compendium
// engine's `open` for that volume, `requires.volume`) and `grown(id)` (whether the player has ever harvested that
// plant, for a `by: { grown }` line).
export function contextFor(state, now = Date.now()) {
  const ledger = state?.ledger;
  const day = dayKey(now);
  const story = (mark) => {
    const grade = GRADE_MARK.exec(String(mark));
    return grade ? lettersOpenedTo(state?.read) >= Number(grade[1]) : hasStory(ledger, mark);
  };
  const volumeOpen = (id) => volumeOpenFor(state, id, day);
  return { tags: tagsAt(now), story, open: (id) => provinceOpen(id), volumeOpen, grown: (id) => hasGrown(state, id), day };
}

// Whether a volume is open for this player on `day` (the compendium engine's `open`). A volume forced open on a
// development server only (src/rpg/dev-volumes.js); never in a production build.
export function volumeOpenFor(state, id, day = dayKey()) {
  return forcedOpen(id) || isVolumeOpen(id, { volumes: VOLUMES, progress: state?.quests || {}, defs: questsById(), ledger: state?.ledger, day, accepted: isPlaying(state) });
}

// The hand-written quests by id, for the compendium engine (a volume's chapters and finale are among them).
let byId = null;
const questsById = () => (byId ||= Object.fromEntries(QUESTS.map((quest) => [quest.id, quest])));

// Whether the player has ever harvested a plant: the garden's basket counts every plant picked and is never spent
// (src/game/home-layout.js), and a spot still in the beds keeps the day it was picked.
export function hasGrown(state, plant) {
  const garden = state?.garden;
  if (typeof plant !== "string" || !plant || !garden) return false;
  if (Object.hasOwn(garden.basket || {}, plant) && Number(garden.basket[plant]) > 0) return true;
  return Object.values(garden.spots || {}).some((entry) => entry?.plant === plant && Boolean(entry.picked));
}

// The quests the layer begins itself: the hand-written ones, and the welcomes of dealt provinces' delegates.
const givenQuests = () => [...QUESTS, ...builtQuests().filter((quest) => quest.start === "given")];

// A finished quest's letter, as kept at the Post Office.
function letterFor(quest, entry, day) {
  const letter = quest?.finish?.letter;
  if (!letter) return null;
  return { id: `${quest.id}|letter`, key: letter.key, day, from: fill(letter.from, entry.cast) || "", quest: quest.id, cast: { ...entry.cast } };
}

// What the engine's events do to the rest of the state: letters posted, the story marked, and the finish filed in
// the Ledger by `device` for Grade's merit (src/rpg/tracks.js), when the caller says which device this is.
function settle(state, quests, events, defs, day, { device, now } = {}) {
  let letters = state.letters;
  let ledger = state.ledger;
  const arriving = [];
  for (const event of events) {
    if (event.type !== "done") continue;
    const quest = defs(event.quest);
    const letter = letterFor(quest, quests[event.quest], day);
    if (letter && !letters.some((other) => other.id === letter.id)) letters = [...letters, letter];
    if (quest?.finish?.mark) ledger = markStory(ledger, quest.finish.mark);
    if (device && quest?.kind) ledger = recordFact(ledger, { fact: { kind: "quest.finished", data: { kind: quest.kind } }, device, day, at: now });
    // A story companion comes home with the finish (milestone 8: Volume Two's duckling), named by a choice made.
    const companion = quest?.finish?.companion;
    if (companion) arriving.push({ kind: companion.kind, name: quests[event.quest]?.c?.[companion.name] });
  }
  let out = { ...state, quests, letters, ledger };
  for (const { kind, name } of arriving) out = welcomeStory(out, { kind, name, today: day, day });
  return out;
}

// A story companion a finished quest brought, if this copy has not got her yet (a finale finished on another device,
// or before this copy knew the kind): the same welcome, from the progress. Returns the state, unchanged if nothing is
// owed.
export function storyCompanionsOwed(state, { now = Date.now() } = {}) {
  if (!isPlaying(state)) return state;
  let out = state;
  for (const quest of QUESTS) {
    const companion = quest.finish?.companion;
    const entry = state.quests?.[quest.id];
    if (!companion || !entry?.done) continue;
    out = welcomeStory(out, { kind: companion.kind, name: entry.c?.[companion.name], today: entry.done || dayKey(now), day: dayKey(now) });
  }
  return out;
}

// Begin whatever the layer begins itself whose time has come: the prologue once the player says yes, each chapter
// once the one before it is done. Returns { state, events }.
export function questTick(state, { now = Date.now() } = {}) {
  if (!isPlaying(state)) return { state, events: [] };
  const { quests, events } = startGiven(state.quests, givenQuests(), { day: dayKey(now), ...contextFor(state, now) });
  return quests === state.quests ? { state, events } : { state: { ...state, quests }, events };
}

// One fact. Returns { state, events }.
export function questFact(state, fact, { now = fact?.at ?? Date.now(), device } = {}) {
  if (!isPlaying(state)) return { state, events: [] };
  const day = dayKey(now);
  const defs = defsFor(state.quests, day);
  const { quests, events } = advance(state.quests, defs, fact, { day, ...contextFor(state, now) });
  const moved = quests === state.quests ? state : settle(state, quests, events, defs, day, { device, now });
  const ticked = questTick(moved, { now });
  return { state: ticked.state, events: [...events, ...ticked.events] };
}

// The player has read a scene to its end. Returns { state, events }.
export function questSeen(state, questId, { now = Date.now(), device } = {}) {
  if (!isPlaying(state)) return { state, events: [] };
  const day = dayKey(now);
  const defs = defsFor(state.quests, day);
  const { quests, events } = seeScene(state.quests, defs(questId), { day });
  if (quests === state.quests) return { state, events };
  const ticked = questTick(settle(state, quests, events, defs, day, { device, now }), { now });
  return { state: ticked.state, events: [...events, ...ticked.events] };
}

// What a choice files besides itself (milestone 8, m8 8), as Ledger rows: a choice that `warms` someone, filed as
// `dialogue.chose` under `<person>:spoke` (the Friendship track's "spoke up for them"); a choice that `gives`, filed
// as `item.given` { item, to } with no verdict, so it can only warm. Nothing here ever cools anyone: no verdict, no
// side, no manner. A person key that would pass for another row (a bar in it, or ending in `:spoke` or `:liked`)
// files nothing.
const PLAIN_PERSON = /^[a-z][a-zA-Z0-9-]{0,39}(:[a-zA-Z0-9-]{1,47}){0,2}$/;
const GIFT_ITEM = /^[a-z][a-z0-9-]{0,31}(:[a-z0-9-]{1,31})?$/;
export function choiceFacts(choice, { cast = {} } = {}) {
  const out = [];
  const warms = fill(choice?.warms, cast);
  if (typeof warms === "string" && PLAIN_PERSON.test(warms) && !/:(spoke|liked)$/.test(warms)) out.push({ kind: "dialogue.chose", data: { quest: `${warms}:spoke`, choice: String(choice.id) } });
  const gives = choice?.gives;
  const to = fill(gives?.to, cast);
  if (typeof to === "string" && PLAIN_PERSON.test(to) && typeof gives?.item === "string" && GIFT_ITEM.test(gives.item)) out.push({ kind: "item.given", data: { item: gives.item, to } });
  return out;
}

// The player's answer to a step's choice: moved on, and remembered by whoever asked (the step's `to`, or the giver).
// A choice that warms or gives files that too (choiceFacts), on this device, when the caller says which device it is.
export function questChoice(state, questId, choiceId, { now = Date.now(), device } = {}) {
  if (!isPlaying(state)) return { state, events: [] };
  const day = dayKey(now);
  const defs = defsFor(state.quests, day);
  const quest = defs(questId);
  const { quests, events } = choose(state.quests, quest, choiceId, { day });
  if (quests === state.quests) return { state, events };
  const entry = state.quests[questId];
  const step = quest.steps.find((s) => s.id === events[0]?.step) || quest.steps[entry.s];
  const asked = fill(step?.choices?.find((option) => option.id === choiceId)?.by || step?.replyBy || step?.to || quest.giver, entry.cast);
  const next = settle(state, quests, events, defs, day, { device, now });
  // A speaker of the Ministry's own (the finale's Peregrine, Fold) is nobody in the registry, so nobody remembers it.
  let ledger = asked && !SPEAKERS[asked] ? remember(next.ledger, asked, { day, quest: questId, choice: choiceId, at: now }) : next.ledger;
  // Keeping out of a feud by a chapter's choice (Fondant's halves, m4 3.4), remembered as the notice board remembers it.
  const feud = feudChoice(questId, step?.id, choiceId);
  if (feud?.keptOut) for (const person of feud.keptOut.people) ledger = remember(ledger, person, { day, quest: feud.keptOut.quest, choice: "out", at: now });
  // Spoken up for, or given something (milestone 8): straight into the Ledger, as a finish is filed (settle). The
  // `:spoke` row is filed as itself; a gift goes through the Ledger's own rows (rowsOf), which give it no verdict.
  const chosen = step?.choices?.find((option) => option.id === choiceId);
  // A gift made by choosing (`gives`) goes in the gift log too, as itself, so the log tells the truth: a gift-log id of
  // its own ("dish:garden" is logged as "dish-garden", src/rpg/gifts.js), which takes nothing from the basket.
  let record = next;
  for (const fact of choiceFacts(chosen, { cast: entry.cast })) {
    if (fact.kind === "item.given") record = withGiftGiven(record, { day, person: fact.data.to, gift: giftLogId(fact.data.item) });
  }
  if (device) {
    for (const fact of choiceFacts(chosen, { cast: entry.cast })) {
      for (const row of fact.kind === "dialogue.chose" ? [fact] : rowsOf(fact)) ledger = recordFact(ledger, { fact: row, device, day, at: now });
    }
  }
  const ticked = questTick({ ...record, ledger }, { now });
  return { state: ticked.state, events: [...events, ...ticked.events] };
}

// The gift log's id for an item given by a choice: its kind and its what, joined by a hyphen ("dish:garden" is
// "dish-garden"), as the log's ids are plain words.
export const giftLogId = (item) => String(item || "").replace(":", "-");

export function questSetAside(state, questId, { now = Date.now() } = {}) {
  if (!isPlaying(state)) return state;
  const quest = defsFor(state.quests, dayKey(now))(questId);
  const quests = setAside(state.quests, quest);
  return quests === state.quests ? state : { ...state, quests };
}

// What townsfolk have to say for the layer now, in words, as speak() offers.
export function questOffers(state, { now = Date.now(), lang = "en" } = {}) {
  if (!isPlaying(state)) return [];
  const day = dayKey(now);
  const defs = defsFor(state.quests, day);
  return offersFor(state.quests, defs, { offered: offeredOn(day), ...contextFor(state, now) }).map((offer) => {
    const quest = defs(offer.quest);
    return { id: offer.id, to: offer.to, text: questLine(quest, offer.key, state.quests[offer.quest]?.cast || quest.cast, lang), source: "rpg" };
  });
}

// --- Letters that begin a quest (milestone 7): a dealt chapter's monthly part, a champion's letter ---

// One monthly part open at a time (m7 4.9): a second waits until the first is counted. A part never expires, and a
// chapter can never be set aside, so this keeps the Docket's places for a chapter and the day's errands.
export function onePartAtATime(quest, quests) {
  if (!String(quest?.id).startsWith("chapter-")) return true;
  return !Object.entries(quests || {}).some(([id, entry]) => id.startsWith("chapter-") && id !== quest.id && entry && !entry.done);
}

// The letters waiting at the Post Office that begin a quest, in words: [{ quest, id, kind, open }], `open` whether it
// can be opened now (the Docket has room and, for a part, none other is open). Parts come in their number's order.
export function questLetters(state, { now = Date.now() } = {}) {
  if (!isPlaying(state)) return [];
  const ctx = contextFor(state, now);
  const waiting = builtQuests().filter((quest) => quest.start === "letter" && !quest.retired && canStart(quest, state.quests, ctx));
  const openable = new Set(lettersOpenable(state.quests, waiting, { ...ctx, allow: onePartAtATime }).map((q) => q.id));
  return waiting
    .sort((a, b) => (a.part || 1e6) - (b.part || 1e6) || (a.id < b.id ? -1 : 1))
    .map((quest) => ({ quest, id: quest.id, kind: quest.kind, open: openable.has(quest.id) }));
}

// Open one. Returns { state, events }.
export function questOpenLetter(state, questId, { now = Date.now() } = {}) {
  if (!isPlaying(state)) return { state, events: [] };
  const day = dayKey(now);
  const quest = defsFor(state.quests, day)(questId);
  if (!quest) return { state, events: [] };
  const { quests, events } = openLetter(state.quests, quest, { day, ...contextFor(state, now), allow: onePartAtATime });
  return quests === state.quests ? { state, events } : { state: { ...state, quests }, events };
}
