// The quest engine (docs/rpg-design.md 9): every kind of narrative is a quest, a quest is data, and the engine is
// pure. The same facts, in the same order, always give the same progress, on every device.
//
// A quest (a hand-written one, or a storylet once its slots are cast: src/rpg/quests/storylets.js):
//
//   {
//     id, kind,                 kind is one of QUEST_KINDS
//     title,                    a string key: what the Docket calls it
//     giver,                    a person key, or "{slot}"
//     start,                    "talk": offered by the giver, begun by talking to them (their `offer` line)
//                               "letter": begun by reading a letter at the Post Office
//                               "given": begun by the layer itself (the prologue, a chapter opening)
//     offer,                    with start "talk": the giver's line that asks
//     full,                     optional, with start "talk": the giver's line while the Docket is full, said instead of the offer (m8 14b)
//     requires,                 { done: [quest ids], season: [...], weekday: [...], time: [...], story: [marks],
//                               open: "<province id>", volume: "<volume id>", live: "<live rule>" }, all optional.
//                               `story`: marks in the Ledger's story (the context's `story(mark)`); `open`: a province
//                               open to the player by stars, papers or presence (the context's `open(id)`). Milestone 7.
//                               `volume`: that volume is open for the player (the context's `volumeOpen(id)`, the
//                               compendium engine's `open`); `live`: today (the context's `day`) is that rule's live day
//                               (src/rpg/compendium/live.js). Milestone 8. With no context, none of these four holds
//     slots, cast,              a storylet's slots and, once cast, what fills them ({ person: "walker:angler" })
//     steps: [
//       { id,
//         when,                 a condition on a fact (below), or { any: [conditions] }
//         goal,                 instead of `when`: an ask (src/rpg/asks.js), { ask: "<kind>", ...params }: a pastime's
//                               outcome, done by a fact reported after the step opened (m5 1.10; reconciliation C10)
//         count,                how many matching facts (1 if left out)
//         custom,               instead of `when`: a founding province's custom, done when the chapter's own run of it
//                               finishes; keeps which way it went as `c.custom` (milestone 3, step 3.8)
//         drive,                instead of `when`: a story drive's id (src/rpg/pastimes/story-drives.js), done on
//                               `pastime.finished` with `pastime: "drive:<id>"` and `chapter` this quest's id; keeps
//                               the drive's outcome as this step's choice, `c[<step id>]` (milestone 8, m8 3.4)
//         choices,              instead of `when`: [{ id, key, next }], next a step id or "done"
//         all, dockets,         instead of `when`: several conditions, each met once, in any order, with a Docket
//                               line for each (`n` then keeps which are met, one bit each)
//         scene, at,            instead of `when`: lines played on a card at a place (`at`: { building, district? },
//                               or { district, spot }: a story place in a district, played by the layer's own
//                               "district.overlay" fill (src/rpg/ui/SpotScenes.jsx); there is no per-spot slot;
//                               milestone 7, docs/design/m7-compendium.md B10),
//                               [{ who, key, by? }], who a person key, "narrator" or a speaker in SPEAKERS (data.js);
//                               done when the player has read to the end (`seeScene`), or with `choices`, chosen.
//                               `by` picks the line's words by something remembered (BY_FORMS, below); `key` is
//                               the plain line, always there, shown when nothing is remembered
//         choices,              instead of `when`: [{ id, key, next, reply, warms?, gives? }], next a later step id
//                               or "done", reply a line the person says back (shown on the card, after it `after`).
//                               `warms`: a person key, spoken up for: choosing it also files `dialogue.chose` under
//                               `<person>:spoke` (the Friendship track's feed). `gives`: { to, item }, a gift made by
//                               choosing it, at no cost: files `item.given` { item, to }. Neither ever files anything
//                               that cools (src/rpg/quests/runtime.js, choiceFacts; milestone 8, m8 8)
//         to, say,              who says something while this step is open, and what: a string key, or
//                               { choice: <step id>, lines: { <choice id>: key } } to answer an earlier choice, or
//                               (milestone 8) a list of keys said in turn, one each time they are talked to, the step
//                               done with the last (`n` counts the talks)
//         says,                 with `all` (milestone 8): [{ to, say }] beside each condition, someone's line or lines
//                               (a key or a list said in turn) for that part; the part is met once its last is said.
//                               Each part's lines said so far are kept in `n` above its bit (partSaid)
//         next,                 the step that follows this one, when it is not the next in the list (always later)
//         docket },             a string key: what the Docket says to do now
//     ],
//     series,                   with start "given": quests that take turns on the Docket. While one of a series is
//                               open, no other of it is begun (owner, 2026-11-20, decision 3: Inspector Fold's
//                               interludes, one at a time); the next begins once it is done or set aside
//     page,                     a chapter's opening page: narrator lines, shown on the Docket ({ key, atLeast:
//                               { holes: n }, otherwise } picks a line by how many holes the player has played)
//     finish: { to, say, letter: { from, key }, mark, page },   all optional (page: the closing page)
//   }
//
// A condition: { fact: "town.talked", person: "{friend}" }. Every other field is matched against the fact's data:
// a value must be equal (a "{slot}" is filled from the cast first), an array is any one of its values, and a field
// ending in AtMost or AtLeast compares a number (the word "par" means the fact's own par):
// { fact: "round.finished", strokesAtMost: "par" }.
//
// A quest's progress, kept in the layer's state by quest id:
//   { s, step, n, at, done, cast, c, thanked, aside }
//     s, step  the step it is on, by place and by id (steps.length and "" once done). The id is what counts: a step
//              added to a quest later moves no one (`align`), so steps are added, never renamed or removed
//     n        matching facts counted towards that step
//     at       the day it began                                  done  the day it was finished, or ""
//     cast     what filled its slots                             c   the choices made, { <step id>: <choice id> }
//     thanked  whether the giver's last word has been heard      aside  set aside by the player (never a chapter)

// The shape of the ids a quest's data uses and the save keeps (step ids, choice ids, slot names) and of a string key:
// one pattern each, shared with the record in the save (src/lib/ministry-record.js), so nothing the checks pass is
// dropped when it is read back.
export { PART_ID, WORD_KEY } from "@/lib/ministry-record";
import { PART_ID } from "@/lib/ministry-record";
import { askCondition } from "@/rpg/asks";
import { isLiveDay } from "@/rpg/compendium/live";
import { pastimeOf, wayOf } from "@/rpg/customs/index";

// The fields each fact carries (docs/rpg-design.md 9.1), so a condition naming a field no fact has is caught.
export const FACT_FIELDS = Object.freeze({
  "round.finished": ["mode", "province", "layout", "tier", "poi", "strokes", "swung", "par", "dispensations", "lastTouch", "banks", "ace", "appeal", "result"],
  "obstacle.hit": ["type"],
  "ball.returned": ["province", "golden"],
  "car.arrived": ["place"],
  "car.drove": ["metres"],
  "town.visited": ["building", "district"],
  "town.talked": ["person", "offer"],
  "town.reached": ["landmark"],
  "dialogue.chose": ["quest", "choice"],
  "item.found": ["item"],
  "item.given": ["item", "to"],
  "photo.taken": ["subject"],
  "companion.cared": ["companion", "how"],
  "companion.along": ["companion", "minutes"],
  "pastime.finished": ["pastime", "outcome", "feud", "chapter"],
  "day.started": ["day", "weekday", "season"],
  "favour.done": ["person", "favour"],
  "town.sided": ["feud", "person"],
});

export const QUEST_KINDS = Object.freeze(["chapter", "errand", "favour", "personal", "letter", "interlude", "champion", "standing"]);
export const STARTS = Object.freeze(["talk", "letter", "given"]);

// The Docket holds at most three things at once (owner's decision, 2026-11-08: nothing timed, at most three open).
export const MAX_OPEN = 3;

// Offer ids: what a line said through speak() is for. The town reports the offer it used with town.talked.
export const offerId = {
  start: (quest) => `rpg|start|${quest}`,
  // A talk-started quest's `full` line, said instead of its offer while the Docket has no room (m8 14b): it begins nothing.
  full: (quest) => `rpg|full|${quest}`,
  step: (quest, step) => `rpg|step|${quest}|${step}`,
  // One part of an `all` step with lines (milestone 8): its own offer, so the talk that says it is told from another.
  part: (quest, step, i) => `rpg|step|${quest}|${step}|${i}`,
  finish: (quest) => `rpg|finish|${quest}`,
};

function offerParts(id) {
  const parts = typeof id === "string" ? id.split("|") : [];
  return parts[0] === "rpg" ? { what: parts[1], quest: parts[2], step: parts[3] } : null;
}

// --- Slots ---

const SLOT = /\{([a-z][a-zA-Z0-9]*)\}/g;

// A value with its slots filled from a cast. A value that is exactly one slot gives that slot's value.
export function fill(value, cast = {}) {
  if (typeof value !== "string") return value;
  const whole = /^\{([a-z][a-zA-Z0-9]*)\}$/.exec(value);
  if (whole) return cast[whole[1]] ?? value;
  return value.replace(SLOT, (all, name) => (cast[name] === undefined ? all : String(cast[name])));
}

// The slots a value names.
export function slotsIn(value) {
  return typeof value === "string" ? [...value.matchAll(SLOT)].map((m) => m[1]) : [];
}

// --- Conditions ---

function matchOne(cond, fact, cast) {
  if (!cond || cond.fact !== fact?.kind) return false;
  const data = fact.data || {};
  for (const [field, raw] of Object.entries(cond)) {
    if (field === "fact") continue;
    const limit = /^(.*)(AtMost|AtLeast)$/.exec(field);
    if (limit) {
      const have = Number(data[limit[1]]);
      const want = raw === "par" ? Number(data.par) : Number(fill(raw, cast));
      if (!Number.isFinite(have) || !Number.isFinite(want)) return false;
      if (limit[2] === "AtMost" ? have > want : have < want) return false;
      continue;
    }
    const want = Array.isArray(raw) ? raw.map((v) => fill(v, cast)) : fill(raw, cast);
    const have = data[field];
    // "keeper:*": anyone of that kind.
    if (typeof want === "string" && want.endsWith(":*")) {
      if (!String(have ?? "").startsWith(want.slice(0, -1))) return false;
      continue;
    }
    if (Array.isArray(want) ? !want.map(String).includes(String(have)) : typeof want === "boolean" ? have !== want : String(have) !== String(want)) return false;
  }
  return true;
}

// What a step waits for: its `when`, or its goal's condition (src/rpg/asks.js). A goal with problems waits for
// nothing (validation catches it first).
export function stepWhen(step) {
  if (!step) return null;
  // A custom step (milestone 3, step 3.8): done when that province's custom reports its finish.
  if (step.custom) return { fact: "pastime.finished", pastime: pastimeOf(step.custom) };
  // A drive step (milestone 8): done when that story drive reports its finish (the chapter is checked in advance).
  if (step.drive) return { fact: "pastime.finished", pastime: drivePastime(step.drive) };
  return step.goal ? askCondition(step.goal) : step.when || null;
}

// The pastime a story drive reports itself as: "drive:<id>" (m8 3.4).
export const drivePastime = (id) => `drive:${id}`;

export function matches(when, fact, cast = {}) {
  if (!when) return false;
  return Array.isArray(when.any) ? when.any.some((cond) => matchOne(cond, fact, cast)) : matchOne(when, fact, cast);
}

// --- Where a quest stands ---

// `held`: an entry on a step this copy does not know (align, below) is read as not open, so nothing here moves it.
export const isOpen = (entry) => Boolean(entry) && !entry.done && !entry.aside && !entry.held;
export const openCount = (quests) => Object.values(quests || {}).filter(isOpen).length;

function stepIndex(quest, id) {
  return quest.steps.findIndex((step) => step.id === id);
}

// An entry placed on its step by the step's id: a step added to the quest since it was begun moves no one. An entry
// on a step this copy does not know is held as it is (`held`, never stored): it is a step a newer copy of the game
// added, and an older copy (a tab left open, a device not yet updated) must neither close it nor pay for it (review of
// 2026-11-25, R4: closing it skipped the finale's mark, letter and companion, and the join spread the "done"). Only
// an entry with no step id at all and no index in range (a record from before step ids) is closed, as before.
export function align(entry, quest) {
  if (!entry || !quest || entry.done) return entry;
  const byId = entry.step ? stepIndex(quest, entry.step) : -1;
  if (entry.step && byId < 0) return { ...entry, held: true };
  const s = byId >= 0 ? byId : entry.s;
  if (!(Number.isInteger(s) && s >= 0 && s < quest.steps.length)) return { ...entry, s: quest.steps.length, step: "", done: entry.at || "0000-01-01" };
  const step = quest.steps[s].id;
  return s === entry.s && step === entry.step ? entry : { ...entry, s, step };
}

// The line a step has someone say, worked out from the choices made (null when it has none).
function lineOf(step, entry) {
  return stepLine(step, entry);
}

// Whether a quest may begin: not begun, and what it requires is met. The context (`contextFor` in
// src/rpg/quests/runtime.js): `tags` (contextOn in src/dialogue/context.js: "season:winter", "time:evening",
// "weekday:tue"), and the readers `story(mark)`, `open(id)`, `volumeOpen(id)` and today's `day`.
export function canStart(quest, quests, { tags = new Set(), story = null, open = null, volumeOpen = null, day = "" } = {}) {
  if (!quest || quests?.[quest.id]) return false;
  const req = quest.requires || {};
  if ((req.done || []).some((id) => !quests?.[id]?.done)) return false;
  // Milestone 7: story marks and a province open, read through the context; without it, never met.
  const marks = req.story === undefined ? [] : [].concat(req.story);
  if (marks.length && (typeof story !== "function" || marks.some((mark) => !story(mark)))) return false;
  if (req.open !== undefined && (typeof open !== "function" || !open(req.open))) return false;
  // Milestone 8: a volume open for the player, and a live day; without the context, never met.
  if (req.volume !== undefined && (typeof volumeOpen !== "function" || !volumeOpen(req.volume))) return false;
  if (req.live !== undefined && !isLiveDay(req.live, day)) return false;
  for (const kind of ["season", "weekday", "time"]) {
    if (req[kind]?.length && !req[kind].some((value) => tags.has(`${kind}:${value}`))) return false;
  }
  return true;
}

// What canStart reads of a context, picked out of a caller's options.
const startCtx = ({ tags, story, open, volumeOpen, day } = {}) => ({ tags, story, open, volumeOpen, day });

// Begin a quest. PURE: returns new progress.
export function startQuest(quests, quest, day) {
  if (!quest || quests?.[quest.id]) return quests;
  return { ...quests, [quest.id]: { s: 0, step: quest.steps[0]?.id || "", n: 0, at: day, done: "", cast: { ...(quest.cast || {}) }, c: {}, thanked: false, aside: false } };
}

function moveOn(entry, quest, next, day, events) {
  const after = next === undefined ? quest.steps[entry.s]?.next : next;
  const s = after === "done" ? quest.steps.length : after === undefined ? entry.s + 1 : Math.max(entry.s + 1, stepIndex(quest, after));
  if (s >= quest.steps.length) {
    events.push({ type: "done", quest: quest.id });
    return { ...entry, s: quest.steps.length, step: "", n: 0, done: day };
  }
  events.push({ type: "step", quest: quest.id, step: quest.steps[s].id });
  return { ...entry, s, step: quest.steps[s].id, n: 0 };
}

// What one fact does to every quest. PURE. `defs` gives a quest by id (questsFor in src/rpg/quests/index.js).
// Returns { quests, events }: events are { type: "started" | "step" | "done" | "thanked", quest, step? }.
export function advance(quests, defs, fact, ctx = {}) {
  const { day } = ctx;
  let next = quests || {};
  const events = [];
  const said = fact?.kind === "town.talked" ? offerParts(fact.data?.offer) : null;
  const begun = new Set();

  // Talking to someone with a quest to offer begins it, while the Docket has room.
  if (said?.what === "start") {
    const quest = defs(said.quest);
    if (quest && quest.start === "talk" && openCount(next) < MAX_OPEN && canStart(quest, next, startCtx(ctx))) {
      next = startQuest(next, quest, day);
      begun.add(quest.id);
      events.push({ type: "started", quest: quest.id });
    }
  }
  // Their last word, once heard.
  if (said?.what === "finish" && next[said.quest]?.done && !next[said.quest].thanked) {
    next = { ...next, [said.quest]: { ...next[said.quest], thanked: true } };
    events.push({ type: "thanked", quest: said.quest });
  }

  for (const [id, stored] of Object.entries(next)) {
    if (!isOpen(stored) || begun.has(id)) continue;
    const quest = defs(id);
    const entry = align(stored, quest);
    if (entry !== stored && !entry.held) next = { ...next, [id]: entry };
    const step = isOpen(entry) ? quest?.steps[entry.s] : null;
    if (!step || step.choices || step.scene) continue;
    // Several conditions, in any order: each met once, kept as a bit.
    if (Array.isArray(step.all)) {
      // A part with lines (`says`, milestone 8) is met only by the talk that says its line, and only once its last
      // line is said; the lines said so far are counted above the parts' bits.
      const bit = step.all.findIndex((cond, i) => !(entry.n & (1 << i)) && matches(cond, fact, entry.cast) && (!step.says?.[i] || fact.data?.offer === offerId.part(id, step.id, i)));
      if (bit < 0) continue;
      const lines = partLines(step, bit);
      if (lines.length) {
        const said = partSaid(entry, bit) + 1;
        if (said < lines.length) {
          next = { ...next, [id]: { ...entry, n: withPartSaid(entry.n, bit, said) } };
          continue;
        }
      }
      const met = { ...entry, n: withPartSaid(entry.n, bit, 0) | (1 << bit) };
      next = { ...next, [id]: met.n === (1 << step.all.length) - 1 ? moveOn(met, quest, undefined, day, events) : met };
      continue;
    }
    if (!matches(stepWhen(step), fact, entry.cast)) continue;
    // A custom step keeps which way it went as its choice (`c.custom`), so the chapter's lines answer it.
    if (step.custom) {
      const way = wayOf(step.custom, fact.data?.outcome);
      // Only the chapter's own run moves it on: a plain day's custom (or one finished elsewhere) does not (review, 3.8).
      if (!way || fact.data?.chapter !== true) continue;
      // Fondant Hills' chapter also keeps which of the feud's two bakes the player ranked higher (`c.feud`, flavour
      // only: the side is taken at the chapter's verdict; m3b 1.4).
      const feud = fact.data?.feud === "sponge" || fact.data?.feud === "gingerbread" ? { feud: fact.data.feud } : {};
      next = { ...next, [id]: moveOn({ ...entry, c: { ...entry.c, custom: way, ...feud } }, quest, undefined, day, events) };
      continue;
    }
    // A drive step (milestone 8) keeps how the drive went as its choice (`c[<step id>]`), so a later line can answer
    // it. Only this chapter's own drive moves it on, and only with an outcome the store keeps (a short id).
    if (step.drive) {
      const outcome = fact.data?.outcome;
      if (fact.data?.chapter !== id || typeof outcome !== "string" || !PART_ID.test(outcome)) continue;
      next = { ...next, [id]: moveOn({ ...entry, c: { ...entry.c, [step.id]: outcome } }, quest, undefined, day, events) };
      continue;
    }
    // A step with a line for someone to say moves on only when they said it: talking to them while they had
    // something else to say first (another quest's line, the town's own remark) leaves it waiting for the next talk.
    if (step.to && lineOf(step, entry) && fact.kind === "town.talked" && fact.data?.offer !== offerId.step(id, step.id)) continue;
    const counted = { ...entry, n: entry.n + 1 };
    next = { ...next, [id]: counted.n >= (step.count || (Array.isArray(step.say) ? step.say.length : 1)) ? moveOn(counted, quest, undefined, day, events) : counted };
  }
  return { quests: next, events };
}

// The player chooses a reply. PURE. Returns { quests, events } (unchanged if the quest is not waiting on that choice).
export function choose(quests, quest, choiceId, { day } = {}) {
  const entry = align(quests?.[quest?.id], quest);
  const step = isOpen(entry) ? quest.steps[entry.s] : null;
  const choice = step?.choices?.find((option) => option.id === choiceId);
  if (!choice) return { quests, events: [] };
  const events = [{ type: "chose", quest: quest.id, step: step.id, choice: choice.id }];
  const chosen = { ...entry, c: { ...entry.c, [step.id]: choice.id } };
  return { quests: { ...quests, [quest.id]: moveOn(chosen, quest, choice.next, day, events) }, events };
}

// The player has read a scene to its end. PURE. Returns { quests, events } (unchanged unless the quest's step is a
// scene without choices).
export function seeScene(quests, quest, { day } = {}) {
  const entry = align(quests?.[quest?.id], quest);
  const step = isOpen(entry) ? quest.steps[entry.s] : null;
  if (!step?.scene || step.choices) return { quests, events: [] };
  const events = [];
  return { quests: { ...quests, [quest.id]: moveOn(entry, quest, undefined, day, events) }, events };
}

// The quests the layer begins itself (`start: "given"`) once what they require is met: the prologue on a yes, a
// chapter when the one before it is done. PURE. Returns { quests, events }.
export function startGiven(quests, given, ctx = {}) {
  const { day } = ctx;
  let next = quests || {};
  const events = [];
  // A series takes turns (`series`): one of it open at a time.
  const seriesOf = new Map(given.filter((quest) => quest?.series).map((quest) => [quest.id, quest.series]));
  const seriesBusy = (series) => Object.entries(next).some(([id, entry]) => seriesOf.get(id) === series && isOpen(entry));
  // A record from before the rule (several of a series open at once) keeps the oldest open and sets the rest aside,
  // to be taken up in turn.
  const bySeries = new Map();
  for (const [id, entry] of Object.entries(next)) {
    const series = seriesOf.get(id);
    if (!series || !isOpen(entry)) continue;
    bySeries.set(series, [...(bySeries.get(series) || []), [id, entry]]);
  }
  for (const open of bySeries.values()) {
    if (open.length < 2) continue;
    open.sort(([a, x], [b, y]) => (x.at < y.at ? -1 : x.at > y.at ? 1 : a < b ? -1 : 1));
    for (const [id, entry] of open.slice(1)) next = { ...next, [id]: { ...entry, aside: true } };
  }
  for (const quest of given) {
    if (quest.start !== "given" || quest.retired || !canStart(quest, next, startCtx(ctx))) continue;
    if (quest.series && seriesBusy(quest.series)) continue;
    next = startQuest(next, quest, day);
    events.push({ type: "started", quest: quest.id });
  }
  return { quests: next, events };
}

// A scene line chosen by something remembered (docs/design/m4-volume-one.md 1.1): { who, key, by: { <form>, lines } }.
// Each form is one reader: read(by, entry, context) gives the line's key, `undefined` for the plain `key`, or `null`
// to leave the line out (only a form with `omits`). Forms:
//   choice   by: { choice: "<earlier step id>", lines: { <choice id>: key } }: by the choice made at that step, or the
//            way a custom step went (`beautifully`, `charmingly`). Milestone 4. Milestone 8: an optional `quest`
//            (by: { choice, quest, lines }) reads the choice made at that step of **another** quest, from the
//            context's `progress` (every quest's progress; sceneAt hands it on); without `quest`, as before.
//   story    by: { story: "<mark>", lines: { has, not } }: by a story mark (m7 4.6, R3).
//   grown    by: { grown: "<plant id>", lines: { has, not } }: by whether the player has ever harvested that plant, the
//            context's `grown(id)` (milestone 8, m8 10). Only on a line marked `optional` (validate.js).
// Each form is read with the `context` the caller passes, and has a matching check in validate.js (BY_CHECKS).
const chosenIn = (by, entry, context) => (by.quest === undefined ? entry?.c?.[by.choice] : context?.progress?.[by.quest]?.c?.[by.choice]);
export const BY_FORMS = Object.freeze({
  choice: Object.freeze({ omits: false, read: (by, entry, context) => by.lines?.[chosenIn(by, entry, context)] }),
  // Milestone 7 (m7 4.6, R3): by a story mark, `context.story(mark)`. `has` or `not` may be null, which leaves the line
  // out (only on a line marked `optional`: validate.js); with no context the player has no marks.
  story: Object.freeze({ omits: true, read: (by, entry, context) => (typeof context?.story === "function" && context.story(by.story) ? by.lines?.has : by.lines?.not) }),
  // Milestone 8 (m8 10): by a plant the player has grown, `context.grown(id)`; with no context they have grown nothing.
  grown: Object.freeze({ omits: true, read: (by, entry, context) => (typeof context?.grown === "function" && context.grown(by.grown) ? by.lines?.has : by.lines?.not) }),
});

// Which form a `by` is written in: the one form field it carries, or null (none, or more than one).
export function byForm(by) {
  if (!by || typeof by !== "object") return null;
  const forms = Object.keys(BY_FORMS).filter((form) => Object.hasOwn(by, form));
  return forms.length === 1 ? forms[0] : null;
}

// A list of scene lines as the player sees them: each `by` read, lines a form leaves out dropped. PURE.
export function resolveLines(lines, entry, context = {}) {
  const out = [];
  for (const line of lines || []) {
    if (!line?.by) {
      out.push(line);
      continue;
    }
    const form = BY_FORMS[byForm(line.by)];
    const picked = form ? form.read(line.by, entry, context) : undefined;
    if (picked === null && form?.omits) continue;
    const { by, ...plainLine } = line;
    out.push({ ...plainLine, key: typeof picked === "string" ? picked : line.key });
  }
  return out;
}

// The scene a quest is playing at a place, if any: { quest, step, lines, choices, after }, its lines as the player
// sees them (resolveLines). `context` is handed to every line's reader, with `progress` (these quests) added unless
// the caller gives its own, so a line can answer a choice made in another quest.
// Two quests can wait at one place (a chapter's last scene and Fold's interlude, both at the Records Office): a
// chapter's scene comes first, then the quest begun first, as the Docket orders them.
export function sceneAt(quests, defs, { building = null, district = null, spot = null }, context = {}) {
  const found = [];
  const read = { progress: quests || {}, ...context };
  for (const [id, stored] of Object.entries(quests || {})) {
    const quest = defs(id);
    const entry = align(stored, quest);
    const step = isOpen(entry) ? quest?.steps[entry.s] : null;
    if (!step?.scene) continue;
    const at = step.at || {};
    if (at.spot) {
      // A story place in a district (milestone 7): matched by the district and the spot, with any slot filled.
      if (!spot || fill(at.spot, entry.cast) !== spot || fill(at.district, entry.cast) !== (district || null)) continue;
    } else if (at.building !== fill(building, entry.cast) || (at.district || null) !== (district || null)) continue;
    const lines = resolveLines(step.scene, entry, read);
    if (!lines.length) continue;
    found.push({ rank: quest.kind === "chapter" ? 0 : 1, began: entry.at || "", scene: { quest: id, step: step.id, lines, choices: step.choices || null, after: step.after ? resolveLines(step.after, entry, read) : null, cast: entry.cast } });
  }
  found.sort((a, b) => a.rank - b.rank || (a.began < b.began ? -1 : a.began > b.began ? 1 : a.scene.quest < b.scene.quest ? -1 : 1));
  return found[0]?.scene || null;
}

// The player sets a quest aside. A chapter is never set aside: it waits, as everything does.
export function setAside(quests, quest) {
  const entry = quests?.[quest?.id];
  if (!isOpen(entry) || quest.kind === "chapter") return quests;
  return { ...quests, [quest.id]: { ...entry, aside: true } };
}

// Take a quest set aside up again, where it was left, while the Docket has room, and while no other of its series is
// open (`defs` gives a quest by id; without it the series is not checked).
export function canResume(quests, quest, defs = null) {
  const entry = quests?.[quest?.id];
  if (!entry?.aside || entry.done || openCount(quests) >= MAX_OPEN) return false;
  if (quest.series && typeof defs === "function") {
    return !Object.entries(quests).some(([id, other]) => id !== quest.id && isOpen(other) && defs(id)?.series === quest.series);
  }
  return true;
}
export function resume(quests, quest, defs = null) {
  if (!canResume(quests, quest, defs)) return quests;
  return { ...quests, [quest.id]: { ...quests[quest.id], aside: false } };
}

// What was set aside, oldest first: { id, title, cast, kind }.
export function setAsideOf(quests, defs) {
  return Object.entries(quests || {})
    .filter(([, entry]) => entry?.aside && !entry.done)
    .map(([id, entry]) => ({ id, entry, quest: defs(id) }))
    .filter(({ quest }) => quest)
    .sort((a, b) => (a.entry.at < b.entry.at ? -1 : a.entry.at > b.entry.at ? 1 : a.id < b.id ? -1 : 1))
    .map(({ id, entry, quest }) => ({ id, title: quest.title, cast: entry.cast, kind: quest.kind }));
}

// The line a step says, worked out from the choices made.
export function stepLine(step, entry) {
  if (!step?.say) return null;
  if (typeof step.say === "string") return step.say;
  // Lines said in turn (milestone 8): the next while the step is open, the last once it is past.
  if (Array.isArray(step.say)) return step.say[entry?.step === step.id && !entry?.done ? Math.min(Number(entry.n) || 0, step.say.length - 1) : step.say.length - 1] || null;
  const chose = entry?.c?.[step.say.choice];
  return (chose && step.say.lines?.[chose]) || null;
}

// The lines of an `all` step's part (milestone 8, `says`): its keys in order, [] for a part with none.
export function partLines(step, i) {
  const say = step?.says?.[i]?.say;
  return typeof say === "string" ? [say] : Array.isArray(say) ? say : [];
}
// How many of a part's lines have been said: two bits each, above the eight parts' own (an `all` has at most eight).
export const partSaid = (entry, i) => ((Number(entry?.n) || 0) >> (8 + 2 * i)) & 3;
const withPartSaid = (n, i, said) => (n & ~(3 << (8 + 2 * i))) | ((said & 3) << (8 + 2 * i));

// What people have to say for the layer, as speak() offers: { id, to, key, quest }. The town turns `key` into words
// with the quest's cast (src/rpg/quests/words.js). Begun quests first, then their last words, then new asks.
//   offered  quests that may be offered today by their givers (today's errands, a chapter's next quest)
export function offersFor(quests, defs, { offered = [], ...ctx } = {}) {
  const out = [];
  for (const [id, stored] of Object.entries(quests || {})) {
    const quest = defs(id);
    if (!quest) continue;
    const entry = align(stored, quest);
    if (isOpen(entry)) {
      const step = quest.steps[entry.s];
      const key = stepLine(step, entry);
      if (step?.to && key) out.push({ id: offerId.step(id, step.id), to: fill(step.to, entry.cast), key, quest: id });
      // An `all` step's parts with lines (milestone 8): each part not yet met, its next line.
      if (Array.isArray(step?.all) && Array.isArray(step.says)) {
        step.says.forEach((part, i) => {
          const lines = partLines(step, i);
          if (!part?.to || !lines.length || entry.n & (1 << i)) return;
          out.push({ id: offerId.part(id, step.id, i), to: fill(part.to, entry.cast), key: lines[Math.min(partSaid(entry, i), lines.length - 1)], quest: id });
        });
      }
    } else if (entry.done && !entry.thanked && quest.finish?.say && quest.finish.to) {
      out.push({ id: offerId.finish(id), to: fill(quest.finish.to, entry.cast), key: quest.finish.say, quest: id });
    }
  }
  const room = openCount(quests) < MAX_OPEN;
  for (const quest of offered) {
    if (quest.start !== "talk" || !quest.offer || (!room && !quest.full) || !canStart(quest, quests, startCtx(ctx))) continue;
    // No room: a quest with a `full` line has its giver say it (the yearly race's Lock Keeper); any other says nothing.
    if (room) out.push({ id: offerId.start(quest.id), to: fill(quest.giver, quest.cast), key: quest.offer, quest: quest.id });
    else out.push({ id: offerId.full(quest.id), to: fill(quest.giver, quest.cast), key: quest.full, quest: quest.id });
  }
  return out;
}

// The steps a quest has been through on its way to where it is: a choice or a step's `next` can jump past steps
// (the prologue's "Not just now" skips the companion's), and those were never done. Followed as moveOn moves; if the
// path does not land on the entry's step (data changed under it), every step before it counts as taken. PURE.
export function stepsTaken(quest, entry) {
  const steps = quest?.steps || [];
  const taken = new Set();
  let i = 0;
  while (i < entry.s && i < steps.length) {
    taken.add(i);
    const step = steps[i];
    const choice = step.choices?.find((option) => option.id === entry.c?.[step.id]);
    const after = choice?.next ?? step.next;
    i = after === "done" ? steps.length : after === undefined ? i + 1 : Math.max(i + 1, stepIndex(quest, after));
  }
  if (i !== entry.s) return new Set(steps.slice(0, entry.s).map((_, n) => n));
  return taken;
}

// The Docket: what is open, at most MAX_OPEN, a chapter first, then the oldest. PURE.
// Each: { id, kind, title, cast, giver, step, of, doing, scene, choices, steps: [{ id, to, docket, done, skipped, said }] }
// `scene`: the step is a scene at its place (`at`); its choices, if any, are answered there, never on the Docket.
export function docketOf(quests, defs) {
  const rank = (quest) => (quest.kind === "chapter" ? 0 : 1);
  return Object.entries(quests || {})
    .filter(([, entry]) => isOpen(entry))
    .map(([id, entry]) => ({ id, quest: defs(id), entry }))
    .map(({ id, quest, entry }) => ({ id, quest, entry: align(entry, quest) }))
    .filter(({ quest, entry }) => quest && isOpen(entry))
    .sort((a, b) => rank(a.quest) - rank(b.quest) || (a.entry.at < b.entry.at ? -1 : a.entry.at > b.entry.at ? 1 : a.id < b.id ? -1 : 1))
    .slice(0, MAX_OPEN)
    .map(({ id, entry, quest }) => {
      const step = quest.steps[entry.s];
      const taken = stepsTaken(quest, entry);
      return {
        id,
        kind: quest.kind,
        title: quest.title,
        cast: entry.cast,
        giver: fill(quest.giver, entry.cast),
        step: entry.s,
        // Where the player stands, counting only steps they can take: a step a choice jumped past is not counted.
        n: taken.size + 1,
        of: quest.steps.length - (entry.s - taken.size),
        doing: step?.docket || null,
        parts: Array.isArray(step?.all) ? step.all.map((_, i) => ({ docket: step.dockets?.[i] || null, done: Boolean(entry.n & (1 << i)) })) : null,
        at: step?.scene ? step.at || null : null,
        to: step?.to ? fill(step.to, entry.cast) : null,
        scene: Boolean(step?.scene),
        choices: step?.choices || null,
        steps: quest.steps.map((s, i) => ({ id: s.id, to: s.to ? fill(s.to, entry.cast) : null, docket: s.docket || null, done: i < entry.s && taken.has(i), skipped: i < entry.s && !taken.has(i), said: i < entry.s && taken.has(i) ? stepLine(s, entry) : null })),
        canSetAside: quest.kind !== "chapter",
      };
    });
}

// --- Quests begun by a letter (`start: "letter"`; milestone 7: a dealt chapter's monthly part, a champion's letter) ---

// The letter-begun quests that may be opened now, of `letters` (quests): what they require met, the Docket with room,
// and `allow(quest, quests)` (the layer's own rule, e.g. one monthly part at a time). PURE.
export function lettersOpenable(quests, letters, { allow = () => true, ...ctx } = {}) {
  if (openCount(quests) >= MAX_OPEN) return [];
  return (letters || []).filter((quest) => quest?.start === "letter" && !quest.retired && canStart(quest, quests, startCtx(ctx)) && allow(quest, quests));
}

// Open a letter-begun quest. PURE: returns { quests, events }; unchanged when it may not be opened now.
export function openLetter(quests, quest, ctx = {}) {
  const { day } = ctx;
  if (!lettersOpenable(quests, [quest], ctx).length) return { quests, events: [] };
  return { quests: startQuest(quests, quest, day), events: [{ type: "started", quest: quest.id }] };
}
