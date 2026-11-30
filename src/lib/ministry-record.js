import { LEDGER_FORMAT, emptyLedger, keepNewer, mergeLedgers, sanitizeLedger } from "@/lib/ledger";
import { PLANTS, mergeGarden, sanitizeGarden, sanitizeLayout } from "@/game/home-layout";
import { OPTION_ID, knownOption, questionFor } from "@/lib/ballots";

// Ministry Permits' record in the save (`save.ministry`, src/lib/save.js; docs/rpg-design.md 15). Shared code, so the
// save can clean and join it whether or not the layer is loaded: nothing here imports src/rpg/. PURE.
//
//   {
//     v,                the record's format (MINISTRY_FORMAT)
//     optIn, optInAt,   the player's answer: "unasked" | "accepted" | "declined" | "off", and when it was given (ms)
//     invited,          the day the invitation's letter arrived at the Post Office ("" until it has)
//     ledger,           the Ledger (src/lib/ledger.js); folded: the day it was last folded
//     quests,           each quest begun: { s, step, n, at, done, cast, c, thanked, aside } (src/rpg/quests/engine.js)
//     letters, read,    the letters a finished quest posted, and the ids of letters read
//     home,             the player's arrangement of their garden (src/game/home-layout.js, sanitizeLayout); absent
//                       until they first arrange it (the Ministry's layout stands)
//     garden,           the patch: what grows in each bed's spots, seeds sown, the basket (sanitizeGarden); absent
//                       until the first seed is sown
//     companions,       the household's companions (src/rpg/companions/): { list: [{ id, kind, coat, name, since, worn?:
//                       { neck, head, at } (milestone 6: what it wears) }], deal (how many times Form C was dealt
//                       again), care: { day, done: { id: [ways] } }, tee?: { id, at } (milestone 6: the one that sits by
//                       the tee, `id` "" for none) }; absent until Form C is first dealt again or a companion adopted.
//                       Bond is in the Ledger, not here.
//     deliveries,       the day's delivery rounds (src/rpg/pastimes/deliveries.js): { day, n (rounds signed for), best
//                       (the best class paid that day, -1 none), round: the latest round, its stops, what is done, its
//                       time on the road, its target and how the fragile thing travelled }; absent until a round
//     permits,          the permits (src/rpg/permits/, milestone 3): { given: { id: day } (free with the appointment),
//                       issued: { id: { day, no } } (the ceremony done, its serial), carried: [ids], carriedAt (ms),
//                       shown: [ids] (a permit that has shown itself once) };
//                       absent until the first permit. Bought permits are purchases in the save, never here.
//     fishing, gnomes,  milestone 5's pastimes (docs/design/m5-pastimes.md 2.8, 3.8, 4.8, 5.8, 6.8, 7.9), each absent
//     views, favours,   until its pastime first writes it: the fishing log, the gnome register, the postcards' rack and
//     rides, show       pouch, favours pinned and done and the week's chain, the day's fare and the hackney log, and the
//                       car show's best rosette a month. Pictures are never here (they stay on the device).
//     drives,           a chapter's story drive in the car (milestone 8, src/rpg/pastimes/story-drives.js): { n (a serial
//                       of changes), out: { id, quest, step, at, worst, said, pack? } | null }; absent until the first
//                       drive sets off
//     ballots,          the town's monthly ballot (src/lib/ballots.js, milestone 6): { "<YYYY-MM>": { option, at } }, the
//                       player's mark for each month they voted, changed until the ballot closes; absent until a vote
//   }
//
// How two copies join (two devices, or a device and the account), the same whichever comes first:
//   - the answer: the later one (by `optInAt`);  the invitation: the earlier day it arrived
//   - the Ledger: its own join (each device's bucket kept, copies of one bucket joined row by row)
//   - each quest: the copy further along (finished beats open, the earlier finish day, then the later step, then more
//     counted), with the choices of both and its last word heard if either heard it
//   - letters and letters read: everything from both
//   - the garden's arrangement: the later one (by its `at`), whole: two arrangements are never mixed
//   - the patch: each spot the later of the two, each count the larger (mergeGarden)
//   - companions: every companion from both (one id in both: the earlier adoption, wearing the later of what either
//     copy says it wears); the larger deal; today's care, both copies' ways done on the later day; who sits by the tee,
//     the later setting
//   - deliveries: the later day's; on the same day the more rounds and the better class, and of the round both have
//     the stops done in either, the longer time and the worse level (the coins are claims in the save, never here)
//   - permits: every permit given or issued in either (the earlier day, the lower serial); what is carried, the later
//     choice (by `carriedAt`), whole
//   - drives: only a live drive (against the joined quests), from the copy with the higher serial; on the same serial
//     the one further along (mergeDrives); never with a fare or an unfinished round of the drive's day or later aboard
//     (the drive goes back; an older unfinished round is stale and leaves it be)
//   - milestone 5's six: each section's join (mergeFishing and the rest, at the end of this file). Counts join at the
//     larger, never the sum, so a record can undercount across devices but never count twice
//   - ballots: each month's later mark (by `at`; the same `at`, the option that sorts first). Cleaning drops a mark
//     for an option a month's known question does not offer (src/lib/ballots.js); a month this copy has no question
//     for keeps any well-made mark, so a question a newer copy knows is never lost
// A record from a newer format than this copy of the game is kept exactly as it is, and joins by keeping it: this copy
// cannot know what its fields mean.

export const MINISTRY_FORMAT = 1;
export const OPT_IN = Object.freeze(["unasked", "accepted", "declined", "off"]);

// The ids a quest's data uses and the record keeps: step ids, choice ids and slot names. One pattern for the quest
// checks (src/rpg/quests/validate.js) and this record, so nothing the checks pass is dropped when it is read back.
export const PART_ID = /^[a-z][a-zA-Z0-9]{0,30}$/;
// A string key, as a letter keeps its words.
export const WORD_KEY = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

// How much is kept: every quest begun and not finished, every hand-written quest (a finished chapter is what later ones
// require), and the newest finished storylets up to MAX_QUESTS (a storylet's id carries its day, so one from a day gone
// by can never be offered again whether it is kept or not); letters; the ids of letters read (a Chronicle letter is
// worked out again each day, so its id is how it stays read).
export const MAX_QUESTS = 400;
export const MAX_LETTERS = 40;
export const MAX_READ = 200;
export const MAX_COMPANIONS = 24;
// Seats kept for the companions a story brings home (Volume Two's duckling, and those of volumes to come), above the 24
// a player can adopt: a story companion arrives with no form and no room asked for, so a full household must still have
// room (review of 2026-11-25, R3: with 24 adopted, the duckling was cut again on every save). The household the save
// keeps is MAX_COMPANIONS + STORY_SEATS; the Records Office adopts only up to MAX_COMPANIONS (src/rpg/companions/care.js).
export const STORY_SEATS = 4;
export const MAX_HOUSEHOLD = MAX_COMPANIONS + STORY_SEATS;
// The ids story companions come home with (`storyCompanionId` in src/rpg/companions/care.js, the same on every device):
// counted against STORY_SEATS, never against the 24, so two devices that each adopted 24 offline still join with the
// duckling kept (fix review of 2026-11-25). APPEND-ONLY: a story kind's id is added here when the kind joins the pool,
// and tests/review-2026-11-25-rpg.test.js checks every story kind has one.
export const STORY_COMPANION_IDS = Object.freeze(["cmallard1"]);
const COMPANION_ID = /^c[0-9a-z]{8}$/;
// A companion's kind or coat id. One hyphen between letters is allowed ("moon-cow", "teacup-dragon"), never leading,
// trailing or doubled; widened before any such kind joins the pool, so every copy keeps one when it arrives.
const KIND_ID = /^[a-z](?:[a-zA-Z]|-(?=[a-zA-Z])){1,23}$/;
const CARE_WAYS = ["feed", "brush", "play"];
const STOP_NO = /^\d{2}$/;
const TARGET_KINDS = new Set(["poi", "town", "yard"]);
const MAX_STOPS = 8;
const ID = /^[A-Za-z0-9:@#|_.-]{1,120}$/;
const VALUE = /^[A-Za-z0-9:_.-]{1,80}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isDay = (value) => typeof value === "string" && DAY.test(value);

export function emptyMinistry() {
  return { v: MINISTRY_FORMAT, optIn: "unasked", optInAt: 0, invited: "", ledger: emptyLedger(), folded: "", quests: {}, letters: [], read: [] };
}

// Whether a record is from a newer format than this copy of the game.
export const isNewerMinistry = (raw) => isObject(raw) && Number.isInteger(raw.v) && raw.v > MINISTRY_FORMAT;

// Whether this copy of the game may change a record: its format, with a Ledger it understands.
export const isCurrentMinistry = (record) => record?.v === MINISTRY_FORMAT && record.ledger?.v === LEDGER_FORMAT;

function sanitizeCast(raw) {
  const out = {};
  if (!isObject(raw)) return out;
  for (const [name, value] of Object.entries(raw).slice(0, 12)) if (PART_ID.test(name) && typeof value === "string" && VALUE.test(value)) out[name] = value;
  return out;
}

function sanitizeEntry(entry) {
  const choices = {};
  for (const [step, choice] of Object.entries(isObject(entry.c) ? entry.c : {}).slice(0, 20)) {
    if (PART_ID.test(step) && typeof choice === "string" && PART_ID.test(choice)) choices[step] = choice;
  }
  return {
    s: Number.isInteger(entry.s) && entry.s >= 0 && entry.s < 100 ? entry.s : 0,
    step: typeof entry.step === "string" && PART_ID.test(entry.step) ? entry.step : "",
    n: Number.isInteger(entry.n) && entry.n >= 0 && entry.n < 1e6 ? entry.n : 0,
    at: isDay(entry.at) ? entry.at : "",
    done: isDay(entry.done) ? entry.done : "",
    cast: sanitizeCast(entry.cast),
    c: choices,
    thanked: entry.thanked === true,
    aside: entry.aside === true,
  };
}

// Only finished storylets are ever let go, the oldest first.
function keepQuests(entries) {
  const spare = ([id, entry]) => id.includes("@") && Boolean(entry.done);
  const finished = entries.filter(spare).sort((a, b) => b[1].done.localeCompare(a[1].done) || (a[0] < b[0] ? -1 : 1));
  const kept = [...entries.filter((entry) => !spare(entry)), ...finished.slice(0, MAX_QUESTS)];
  return Object.fromEntries(kept.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
}

function sanitizeQuests(raw) {
  if (!isObject(raw)) return {};
  return keepQuests(Object.entries(raw).filter(([id, entry]) => ID.test(id) && isObject(entry)).map(([id, entry]) => [id, sanitizeEntry(entry)]));
}

function sanitizeLetters(raw) {
  const out = [];
  const seen = new Set();
  for (const letter of Array.isArray(raw) ? raw : []) {
    if (!isObject(letter) || !ID.test(String(letter.id)) || seen.has(letter.id)) continue;
    if (typeof letter.key !== "string" || !WORD_KEY.test(letter.key) || !isDay(letter.day)) continue;
    seen.add(letter.id);
    out.push({
      id: letter.id,
      key: letter.key,
      day: letter.day,
      from: typeof letter.from === "string" && VALUE.test(letter.from) ? letter.from : "",
      quest: typeof letter.quest === "string" && ID.test(letter.quest) ? letter.quest : "",
      cast: sanitizeCast(letter.cast),
    });
  }
  return sortLetters(out);
}

// Letters in the order they came (by day, then id), the newest MAX_LETTERS.
function sortLetters(letters) {
  return [...letters].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(-MAX_LETTERS);
}

// The ids of letters read, in id order (their order says nothing). An id with a day in it (a Chronicle letter, an
// errand's) is a letter that leaves the pile after a fortnight, so only the MAX_READ newest of those are kept, by their
// day. An id without one stands for good: a promotion (`grade:N`), the Letters of Appointment, a province's or a kind's
// letter, a rival's postcard. Those are as many as the game's own content, and are never cut for the dated ones (review
// of 2026-11-25, R2: cut in id order, two hundred errands pushed out `grade:12` and the promotion letter came again).
// MAX_READ_KEPT is only a ceiling against a stored copy that claims more.
export const MAX_READ_KEPT = 2000;
const READ_DAY = /\d{4}-\d{2}-\d{2}/;
export function trimRead(ids) {
  const all = [...new Set(ids.filter((id) => typeof id === "string" && ID.test(id)))];
  const dayOf = (id) => id.match(READ_DAY)?.[0] || null;
  const dated = all.filter((id) => dayOf(id)).sort((a, b) => (dayOf(a) < dayOf(b) ? -1 : dayOf(a) > dayOf(b) ? 1 : a < b ? -1 : a > b ? 1 : 0));
  const standing = all.filter((id) => !dayOf(id)).sort().slice(0, MAX_READ_KEPT);
  return [...standing, ...dated.slice(-MAX_READ)].sort();
}
function sanitizeRead(raw) {
  return trimRead(Array.isArray(raw) ? raw : []);
}

// A stored record made safe. A record from a newer format is kept exactly as it is if it is plain JSON within the size
// limit (keepNewer, src/lib/ledger.js), and null otherwise: the save then has no record.
export function sanitizeMinistry(raw) {
  if (!isObject(raw)) return emptyMinistry();
  // A newer format's record is kept only as plain JSON within a size limit (finding E2); otherwise it is dropped (null).
  if (isNewerMinistry(raw)) return keepNewer(raw);
  const out = emptyMinistry();
  if (OPT_IN.includes(raw.optIn)) out.optIn = raw.optIn;
  if (Number.isFinite(raw.optInAt) && raw.optInAt > 0) out.optInAt = Math.min(raw.optInAt, 8.64e15);
  if (isDay(raw.invited)) out.invited = raw.invited;
  out.ledger = sanitizeLedger(raw.ledger);
  if (isDay(raw.folded)) out.folded = raw.folded;
  out.quests = sanitizeQuests(raw.quests);
  out.letters = sanitizeLetters(raw.letters);
  out.read = sanitizeRead(raw.read);
  const home = sanitizeLayout(raw.home);
  if (home) out.home = home;
  const garden = sanitizeGarden(raw.garden);
  if (garden) out.garden = garden;
  const companions = sanitizeCompanions(raw.companions);
  if (companions) out.companions = companions;
  const deliveries = sanitizeDeliveries(raw.deliveries);
  if (deliveries) out.deliveries = deliveries;
  const permits = sanitizePermits(raw.permits);
  if (permits) out.permits = permits;
  for (const [key, clean] of PASTIME_FIELDS) {
    const kept = clean(raw[key]);
    if (kept) out[key] = kept;
  }
  const ballots = sanitizeBallots(raw.ballots);
  if (ballots) out.ballots = ballots;
  const standingAt = sanitizeStandingAt(raw.standingAt);
  if (standingAt) out.standingAt = standingAt;
  const ribbons = sanitizeRibbons(raw.ribbons);
  if (ribbons) out.ribbons = ribbons;
  const flavour = sanitizeFlavour(raw.flavour);
  if (flavour) out.flavour = flavour;
  const gifts = sanitizeGiftLog(raw.gifts);
  if (gifts) out.gifts = gifts;
  const souvenirs = sanitizeSouvenirs(raw.souvenirs);
  if (souvenirs) out.souvenirs = souvenirs;
  settleGifts(out);
  const keys = sanitizeCarKeys(raw.keys);
  if (keys) out.keys = keys;
  const customs = sanitizeCustoms(raw.customs);
  if (customs) out.customs = customs;
  return out;
}

// The permits: well-formed ids only (one this copy does not know is kept, for a newer copy; the layer shows only what
// it knows), at most MAX_PERMITS of each, and at most three carried.
export const MAX_PERMITS = 40;
const PERMIT_ID = /^[a-z][a-z-]{1,39}$/;
function sanitizePermits(raw) {
  if (!isObject(raw)) return null;
  const given = {};
  for (const [id, day] of Object.entries(isObject(raw.given) ? raw.given : {}).slice(0, MAX_PERMITS)) if (PERMIT_ID.test(id) && isDay(day)) given[id] = day;
  const issued = {};
  for (const [id, row] of Object.entries(isObject(raw.issued) ? raw.issued : {}).slice(0, MAX_PERMITS)) {
    if (PERMIT_ID.test(id) && isObject(row) && isDay(row.day)) issued[id] = { day: row.day, no: clampInt(row.no, 0, 999999) };
  }
  const carried = [...new Set((Array.isArray(raw.carried) ? raw.carried : []).filter((id) => PERMIT_ID.test(String(id))))].slice(0, 3);
  const carriedAt = Number.isFinite(raw.carriedAt) && raw.carriedAt > 0 ? Math.min(raw.carriedAt, 8.64e15) : 0;
  // The permits that have shown what they do once by themselves (the Ordnance Survey opens alone the first time).
  const shown = [...new Set((Array.isArray(raw.shown) ? raw.shown : []).filter((id) => PERMIT_ID.test(String(id))))].sort().slice(0, MAX_PERMITS);
  return { given, issued, carried, carriedAt, ...(shown.length ? { shown } : {}) };
}

function mergePermits(a, b) {
  if (!a || !b) return a || b;
  const given = { ...a.given };
  for (const [id, day] of Object.entries(b.given)) if (!Object.hasOwn(given, id) || day < given[id]) given[id] = day;
  const issued = { ...a.issued };
  for (const [id, row] of Object.entries(b.issued)) {
    const had = Object.hasOwn(issued, id) ? issued[id] : null;
    if (!had || row.day < had.day || (row.day === had.day && row.no < had.no)) issued[id] = row;
  }
  const later = a.carriedAt !== b.carriedAt ? (a.carriedAt > b.carriedAt ? a : b) : JSON.stringify(a.carried) >= JSON.stringify(b.carried) ? a : b;
  const shown = [...new Set([...(a.shown || []), ...(b.shown || [])])].sort().slice(0, MAX_PERMITS);
  return { given, issued, carried: [...later.carried], carriedAt: later.carriedAt, ...(shown.length ? { shown } : {}) };
}

// The household's companions: well-formed entries only (a kind, coat or name this copy of the game does not know is
// kept, for a newer copy; the layer shows only what it knows), the earliest adoptions first, at most MAX_HOUSEHOLD.
function sanitizeCompanions(raw) {
  if (!isObject(raw)) return null;
  const seen = new Set();
  const list = [];
  for (const entry of Array.isArray(raw.list) ? raw.list.slice(0, MAX_HOUSEHOLD * 4) : []) {
    if (!isObject(entry) || !COMPANION_ID.test(String(entry.id)) || seen.has(entry.id)) continue;
    if (!KIND_ID.test(String(entry.kind)) || !KIND_ID.test(String(entry.coat)) || !PART_ID.test(String(entry.name)) || !isDay(entry.since)) continue;
    seen.add(entry.id);
    const worn = cleanWorn(entry.worn);
    list.push({ id: entry.id, kind: entry.kind, coat: entry.coat, name: entry.name, since: entry.since, ...(worn ? { worn } : {}) });
  }
  const care = { day: "", done: {} };
  if (isObject(raw.care) && isDay(raw.care.day) && isObject(raw.care.done)) {
    care.day = raw.care.day;
    for (const [id, ways] of Object.entries(raw.care.done)) {
      if (!seen.has(id) || !Array.isArray(ways)) continue;
      const kept = CARE_WAYS.filter((way) => ways.includes(way));
      if (kept.length) care.done[id] = kept;
    }
  }
  const out = { list: sortCompanions(list), deal: Number.isInteger(raw.deal) && raw.deal >= 0 ? Math.min(raw.deal, 1e6) : 0, care };
  // Who sits by the tee (milestone 6): one of the household, or "" for none, with when it was last set.
  const tee = cleanTee(raw.tee, new Set(out.list.map((entry) => entry.id)));
  if (tee) out.tee = tee;
  // Who comes along (milestone 3, step 3.5): in the car's seat on the map and at the citizen's heels; the tee's rules.
  const along = cleanTee(raw.along, new Set(out.list.map((entry) => entry.id)));
  if (along) out.along = along;
  return out;
}

function cleanTee(raw, ids) {
  // A time past a day from now is a clock gone wrong (or a forged copy): it would win every join after, so it is not kept.
  if (!isObject(raw) || !Number.isFinite(raw.at) || raw.at <= 0 || raw.at > Date.now() + 864e5) return null;
  const id = raw.id === "" || ids.has(raw.id) ? raw.id : null;
  return id === null ? null : { id, at: Math.min(raw.at, 8.64e15) };
}

// What a companion wears (milestone 6, step 6.15): { neck, head, at }, each an accessory id ("" for nothing), shape
// only, so an accessory a newer copy knows is kept; latest wins when copies join.
const WORN_ID = /^$|^[a-z]{2,20}(:[a-z0-9-]{1,60})?$/;
function cleanWorn(raw) {
  // As the tee's: a time past a day from now is a clock gone wrong, and would win every join after (review A8).
  if (!isObject(raw) || !Number.isFinite(raw.at) || raw.at <= 0 || raw.at > Date.now() + 864e5) return null;
  const neck = typeof raw.neck === "string" && WORN_ID.test(raw.neck) ? raw.neck : "";
  const head = typeof raw.head === "string" && WORN_ID.test(raw.head) ? raw.head : "";
  return { neck, head, at: Math.min(raw.at, 8.64e15) };
}

const bySince = (a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// The earliest MAX_COMPANIONS adopted and the earliest STORY_SEATS story companions, in adoption order.
const sortCompanions = (list) => {
  const story = list.filter((entry) => STORY_COMPANION_IDS.includes(entry.id)).sort(bySince).slice(0, STORY_SEATS);
  const adopted = list.filter((entry) => !STORY_COMPANION_IDS.includes(entry.id)).sort(bySince).slice(0, MAX_COMPANIONS);
  return [...adopted, ...story].sort(bySince);
};

function mergeCompanions(a, b) {
  if (!a || !b) return a || b;
  const byId = new Map();
  for (const entry of [...a.list, ...b.list]) {
    const was = byId.get(entry.id);
    // One id twice (it cannot be two adoptions; a copy changed by hand, perhaps): the earlier, then any fixed order.
    if (!was || entry.since < was.since || (entry.since === was.since && JSON.stringify(entry) < JSON.stringify(was))) byId.set(entry.id, entry);
  }
  // What each wears: the later setting from either copy (milestone 6, accessories).
  for (const entry of [...a.list, ...b.list]) {
    const kept = byId.get(entry.id);
    const worn = cleanWorn(entry.worn);
    if (worn && (!kept.worn || worn.at > kept.worn.at || (worn.at === kept.worn.at && JSON.stringify(worn) < JSON.stringify(kept.worn)))) byId.set(entry.id, { ...kept, worn });
  }
  const list = sortCompanions([...byId.values()]);
  const ids = new Set(list.map((entry) => entry.id));
  let care = { day: "", done: {} };
  if (a.care.day !== b.care.day) care = a.care.day > b.care.day ? a.care : b.care;
  else {
    care = { day: a.care.day, done: {} };
    for (const id of new Set([...Object.keys(a.care.done), ...Object.keys(b.care.done)])) {
      care.done[id] = CARE_WAYS.filter((way) => a.care.done[id]?.includes(way) || b.care.done[id]?.includes(way));
    }
  }
  care = { day: care.day, done: Object.fromEntries(Object.entries(care.done).filter(([id]) => ids.has(id))) };
  const out = { list, deal: Math.max(a.deal, b.deal), care };
  // Who sits by the tee: the later setting (the same moment, "" before an id; then the id that sorts first).
  const teeA = cleanTee(a.tee, ids);
  const teeB = cleanTee(b.tee, ids);
  const later = (x, y) => (!x || !y ? x || y : x.at !== y.at ? (x.at > y.at ? x : y) : x.id <= y.id ? x : y);
  const tee = later(teeA, teeB);
  if (tee) out.tee = tee;
  // Who comes along: the same rule as the tee.
  const along = later(cleanTee(a.along, ids), cleanTee(b.along, ids));
  if (along) out.along = along;
  return out;
}

// The day's delivery rounds: well-formed only. Coins are never here (they are claims in the save).
function sanitizeDeliveries(raw) {
  if (!isObject(raw) || !isDay(raw.day)) return null;
  const out = { day: raw.day, n: clampInt(raw.n, 0, 99), best: clampInt(raw.best, -1, 2, -1), round: null, ...(isDay(raw.firstClass) ? { firstClass: raw.firstClass } : {}) };
  const r = raw.round;
  if (isObject(r) && isDay(r.day) && Array.isArray(r.stops)) {
    const stops = [];
    const seen = new Set();
    for (const stop of r.stops.slice(0, MAX_STOPS)) {
      if (!isObject(stop) || !STOP_NO.test(String(stop.n)) || seen.has(stop.n) || !isObject(stop.target) || !TARGET_KINDS.has(stop.target.kind)) continue;
      if (stop.target.kind !== "town" && !/^[a-z0-9][a-z0-9:-]{0,63}$/.test(String(stop.target.id))) continue;
      if (!PART_ID.test(String(stop.who))) continue;
      seen.add(stop.n);
      stops.push({ n: stop.n, target: stop.target.kind === "town" ? { kind: "town" } : { kind: stop.target.kind, id: stop.target.id }, who: stop.who, fragile: stop.fragile === true });
    }
    if (stops.length) {
      out.round = {
        day: r.day,
        no: clampInt(r.no, 0, 99),
        ...(r.prologue === true ? { prologue: true } : {}),
        stops,
        done: [...new Set((Array.isArray(r.done) ? r.done : []).filter((n) => seen.has(n)))],
        secs: clampInt(r.secs, 0, 1e6),
        target: clampInt(r.target, 0, 1e6),
        worst: clampInt(r.worst, 0, 2),
        ...(r.helped === true ? { helped: true } : {}),
        finished: r.finished === true,
      };
    }
  }
  return out;
}

function clampInt(value, lo, hi, fallback = lo) {
  const n = Number(value);
  return Number.isInteger(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
}

// Of two different rounds with one number: the finished one, then the one with more delivered, then either the same
// whichever comes first.
function furtherRound(a, b) {
  if (a.finished !== b.finished) return a.finished ? a : b;
  if (a.done.length !== b.done.length) return a.done.length > b.done.length ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

function mergeDeliveries(a, b) {
  if (!a || !b) return a || b;
  // The first First class is the earlier of the two, whichever day's record is kept.
  const firsts = [a.firstClass, b.firstClass].filter(Boolean).sort();
  const first = firsts.length ? { firstClass: firsts[0] } : {};
  if (a.day !== b.day) return { ...(a.day > b.day ? a : b), ...first };
  let round = a.round || b.round;
  if (a.round && b.round) {
    if (a.round.day !== b.round.day || a.round.no !== b.round.no) round = a.round.day > b.round.day || (a.round.day === b.round.day && a.round.no > b.round.no) ? a.round : b.round;
    // Two devices deal their own rounds (dealt by the device), so the same number can be two different rounds: then
    // the one further along is kept whole, never a mix of the two (review, 2026-11-13).
    else if (JSON.stringify(a.round.stops) !== JSON.stringify(b.round.stops)) round = furtherRound(a.round, b.round);
    else {
      const ids = new Set(a.round.stops.map((s) => s.n));
      round = {
        ...a.round,
        done: a.round.stops.map((s) => s.n).filter((n) => a.round.done.includes(n) || (ids.has(n) && b.round.done.includes(n))),
        secs: Math.max(a.round.secs, b.round.secs),
        target: Math.min(a.round.target, b.round.target) || Math.max(a.round.target, b.round.target),
        worst: Math.max(a.round.worst, b.round.worst),
        ...(a.round.helped || b.round.helped ? { helped: true } : {}),
        finished: a.round.finished || b.round.finished,
      };
    }
  }
  return { day: a.day, n: Math.max(a.n, b.n), best: Math.max(a.best, b.best), round, ...first };
}

// --- Joining ---

const ANSWER_RANK = { unasked: 0, declined: 1, off: 2, accepted: 3 };

// Which of two copies of one quest's progress is further along. Returns the one to keep.
function further(a, b) {
  if (Boolean(a.done) !== Boolean(b.done)) return a.done ? a : b;
  if (a.done && b.done && a.done !== b.done) return a.done < b.done ? a : b;
  if (a.s !== b.s) return a.s > b.s ? a : b;
  if (a.n !== b.n) return a.n > b.n ? a : b;
  // The same place: a set-aside copy is the later one (taking it up again clears it, and is rare), then any order.
  if (a.aside !== b.aside) return a.aside ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

function joinEntry(a, b) {
  const kept = further(a, b);
  const other = kept === a ? b : a;
  return { ...kept, c: { ...other.c, ...kept.c }, thanked: a.thanked || b.thanked };
}

// The later of two arrangements of the garden (the same either way round).
function laterLayout(a, b) {
  if (!a || !b) return a || b;
  if (a.at !== b.at) return a.at > b.at ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

export function mergeMinistry(aRaw, bRaw) {
  if (aRaw == null && bRaw == null) return null;
  // A newer format on either side is kept as it is.
  if (isNewerMinistry(aRaw) || isNewerMinistry(bRaw)) {
    const a = isNewerMinistry(aRaw) ? keepNewer(aRaw) : null;
    const b = isNewerMinistry(bRaw) ? keepNewer(bRaw) : null;
    if (a && b) return a.v !== b.v ? (a.v > b.v ? a : b) : JSON.stringify(a) >= JSON.stringify(b) ? a : b;
    if (a || b) return a || b;
    // Both newer ones were dropped: what is left of this format, if anything.
    const rest = [aRaw, bRaw].filter((raw) => raw != null && !isNewerMinistry(raw));
    return rest.length ? mergeMinistry(rest[0], rest[1] ?? null) : null;
  }
  if (aRaw == null) return sanitizeMinistry(bRaw);
  if (bRaw == null) return sanitizeMinistry(aRaw);
  const a = sanitizeMinistry(aRaw);
  const b = sanitizeMinistry(bRaw);
  const out = emptyMinistry();
  // The later answer, except that "Not now" never undoes a yes or a switch-off: a second device that had not heard of
  // the yes yet can only decline an invitation the player already answered (review, 2026-11-13).
  const settled = (x, y) => x.optIn === "declined" && (y.optIn === "accepted" || y.optIn === "off");
  const answered = settled(a, b) ? b : settled(b, a) ? a : a.optInAt !== b.optInAt ? (a.optInAt > b.optInAt ? a : b) : ANSWER_RANK[a.optIn] >= ANSWER_RANK[b.optIn] ? a : b;
  out.optIn = answered.optIn;
  out.optInAt = answered.optInAt;
  out.invited = a.invited && b.invited ? (a.invited < b.invited ? a.invited : b.invited) : a.invited || b.invited;
  out.ledger = mergeLedgers(a.ledger, b.ledger);
  out.folded = a.folded > b.folded ? a.folded : b.folded;
  const ids = [...new Set([...Object.keys(a.quests), ...Object.keys(b.quests)])];
  out.quests = keepQuests(ids.map((id) => [id, a.quests[id] && b.quests[id] ? joinEntry(a.quests[id], b.quests[id]) : a.quests[id] || b.quests[id]]));
  // One letter id with two different contents keeps the same one whichever copy comes first.
  const letters = new Map();
  for (const letter of [...a.letters, ...b.letters]) {
    const had = letters.get(letter.id);
    if (!had || JSON.stringify(letter) > JSON.stringify(had)) letters.set(letter.id, letter);
  }
  out.letters = sortLetters([...letters.values()]);
  out.read = trimRead([...a.read, ...b.read]);
  if (a.home || b.home) out.home = laterLayout(a.home, b.home);
  if (a.garden || b.garden) out.garden = mergeGarden(a.garden, b.garden);
  if (a.companions || b.companions) out.companions = mergeCompanions(a.companions, b.companions);
  if (a.deliveries || b.deliveries) out.deliveries = mergeDeliveries(a.deliveries, b.deliveries);
  if (a.permits || b.permits) out.permits = mergePermits(a.permits, b.permits);
  for (const [key, , join] of PASTIME_FIELDS) {
    if (a[key] || b[key]) out[key] = join(a[key], b[key], out);
  }
  // One thing in the car (m8 3.2, 5): a join that leaves a fare or an unfinished round and a story drive aboard together
  // puts the drive back at its start (nothing lost: it is set off again for nothing; the fare and the round carry pay).
  // A round counts only from the drive's own day on, as carFull (src/rpg/pastimes/story-drives.js) counts only today's:
  // an unfinished round from an earlier day is stale, never in the car with a drive set off since (m8 14b).
  const round = out.deliveries?.round;
  if (out.drives?.out && (out.rides?.out || (round && !round.finished && round.day >= out.drives.out.at))) {
    out.drives = { n: Math.min(MAX_DRIVE_SERIAL, out.drives.n + 1), out: null };
  }
  if (a.ballots || b.ballots) out.ballots = mergeBallots(a.ballots, b.ballots);
  if (a.standingAt || b.standingAt) out.standingAt = mergeStandingAt(a.standingAt, b.standingAt);
  if (a.ribbons || b.ribbons) out.ribbons = mergeRibbons(a.ribbons, b.ribbons);
  if (a.flavour || b.flavour) out.flavour = mergeFlavour(a.flavour, b.flavour);
  if (a.gifts || b.gifts) out.gifts = mergeGiftLog(a.gifts, b.gifts);
  if (a.souvenirs || b.souvenirs) out.souvenirs = mergeSouvenirs(a.souvenirs, b.souvenirs);
  settleGifts(out);
  if (a.keys || b.keys) out.keys = sanitizeCarKeys([...(a.keys || []), ...(b.keys || [])]) || [];
  if (a.customs || b.customs) out.customs = mergeCustoms(a.customs, b.customs) || {};
  return out;
}

// --- Milestone 5's pastimes (docs/design/m5-pastimes.md; reconciliation 4.3) ---
//
// Six fields, published before anything writes them (rpg-milestones R4). Each is absent until its pastime first writes
// it. Ids from lists the layer owns (fish, gnomes, views, remarks) are checked for their shape only, as companions'
// kinds are: a newer copy of the game may know one this copy does not, and must get it back when the copies join.
// Caps keep a year of play to about 20 KB (m5 1.10).

// The fish log: every named fish there will be (the founding and Hazard's, the new waters' 96 and the provinces' own),
// with room for a generated province's six each month to 2029. Raised from 120 (2026-11-27) before anyone neared it.
export const MAX_FISH = 400;
export const MAX_JUNK = 16;
export const MAX_GNOMES = 64;
export const MAX_RACK = 400;
export const MAX_POUCH = 12;
export const MAX_PINNED = 3;
export const MAX_FAVOURS_DONE = 60;
export const MAX_RIDES = 30;
export const MAX_SHOW_MONTHS = 24;

const SLUG = /^[a-z][a-z0-9-]{0,39}$/;
// A fish: a founding or Hazard's id, or a generated province's own, "<province>:<n>" (fishing.js dealSix).
const FISH_ID = /^(?:[a-z][a-z0-9-]{0,39}|[a-z0-9][a-z0-9-]{0,47}:\d{1,2})$/;
const PLACE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const PLACE_SPOT = /^[a-z0-9][a-z0-9-]{0,47}:[a-z0-9][a-z0-9-]{0,47}$/;
const PERSON = /^[a-z][a-zA-Z0-9-]{0,39}(:[a-zA-Z0-9-]{1,47})?$/;
const DEVICE = /^[A-Za-z0-9_-]{1,64}$/;
const FAVOUR_ID = /^\d{4}-\d{2}-\d{2}\.[a-z][a-zA-Z0-9:-]{0,87}$/;
const WEEK = /^\d{4}-W\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const RIDE_ID = /^\d{4}-\d{2}-\d{2}\.\d{1,2}$/;
// The remarks a passenger writes, worst first; a remark this copy does not know ranks with the best.
const REMARKS = ["arrived", "smooth", "scenic"];

// A whole number from 1 to `hi`, or 0 for anything else (0, negative, not a whole number).
const posInt = (value, hi) => (Number.isInteger(value) && value >= 1 ? Math.min(value, hi) : 0);
const earlierDay = (a, b) => (a && b ? (a < b ? a : b) : a || b || "");
const laterDay = (a, b) => (a > b ? a : b);
// Of two plain values for one key, a fixed one whichever copy comes first.
const fixed = (a, b) => (JSON.stringify(a) >= JSON.stringify(b) ? a : b);

// Keep at most `cap` entries of an object, by `order` (the entries to keep first).
function capEntries(entries, cap, order) {
  return Object.fromEntries([...entries].sort(order).slice(0, cap));
}
const byKey = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

// fishing: { log: { <fish>: { first, best (mm, 1 to 2000), at ("<place>:<spot>"), n } }, junk: { <what>: n },
// pity: { day, <fish>: misses }, proved? (the coelacanth's first day) }
function sanitizeFishing(raw) {
  if (!isObject(raw)) return null;
  const log = [];
  for (const [id, entry] of Object.entries(isObject(raw.log) ? raw.log : {}).slice(0, MAX_FISH * 4)) {
    if (!FISH_ID.test(id) || !isObject(entry) || !isDay(entry.first)) continue;
    const best = posInt(entry.best, 2000);
    if (!best) continue;
    log.push([id, { first: entry.first, best, ...(PLACE_SPOT.test(String(entry.at)) ? { at: entry.at } : {}), n: Math.max(1, posInt(entry.n, 1e6)) }]);
  }
  const junk = [];
  for (const [what, n] of Object.entries(isObject(raw.junk) ? raw.junk : {}).slice(0, MAX_JUNK * 4)) {
    if (SLUG.test(what) && Number.isInteger(n) && n > 0) junk.push([what, Math.min(n, 1e6)]);
  }
  const out = {
    // The earliest catches are kept if there are ever too many.
    log: capEntries(log, MAX_FISH, ([ai, a], [bi, b]) => (a.first !== b.first ? (a.first < b.first ? -1 : 1) : ai < bi ? -1 : 1)),
    junk: capEntries(junk, MAX_JUNK, byKey),
    pity: { day: "" },
  };
  if (isObject(raw.pity) && isDay(raw.pity.day)) {
    const misses = Object.entries(raw.pity).filter(([id, n]) => id !== "day" && FISH_ID.test(id) && Number.isInteger(n) && n > 0);
    out.pity = { day: raw.pity.day, ...capEntries(misses.map(([id, n]) => [id, Math.min(n, 99)]), MAX_FISH, byKey) };
  }
  if (isDay(raw.proved)) out.proved = raw.proved;
  return out;
}

function mergeFishing(a, b) {
  if (!a || !b) return a || b;
  const log = {};
  for (const id of new Set([...Object.keys(a.log), ...Object.keys(b.log)])) {
    const x = a.log[id];
    const y = b.log[id];
    if (!x || !y) {
      log[id] = x || y;
      continue;
    }
    // `at` goes with the larger `best`; on a tie, a fixed one of the two.
    const bigger = x.best !== y.best ? (x.best > y.best ? x : y) : fixed(x, y);
    log[id] = { first: earlierDay(x.first, y.first), best: bigger.best, ...(bigger.at ? { at: bigger.at } : {}), n: Math.max(x.n, y.n) };
  }
  const junk = {};
  for (const what of new Set([...Object.keys(a.junk), ...Object.keys(b.junk)])) junk[what] = Math.max(a.junk[what] || 0, b.junk[what] || 0);
  let pity;
  if (a.pity.day !== b.pity.day) pity = a.pity.day > b.pity.day ? a.pity : b.pity;
  else {
    pity = { day: a.pity.day };
    for (const id of new Set([...Object.keys(a.pity), ...Object.keys(b.pity)])) if (id !== "day") pity[id] = Math.max(a.pity[id] || 0, b.pity[id] || 0);
  }
  const proved = earlierDay(a.proved, b.proved);
  return sanitizeFishing({ log, junk, pity, ...(proved ? { proved } : {}) });
}

// gnomes: { reg: { <gnome>: { first, seen, last (the place last seen) } }, today: { day, found: [gnome ids] } }
function sanitizeGnomes(raw) {
  if (!isObject(raw)) return null;
  const reg = [];
  for (const [id, entry] of Object.entries(isObject(raw.reg) ? raw.reg : {}).slice(0, MAX_GNOMES * 4)) {
    if (!SLUG.test(id) || !isObject(entry) || !isDay(entry.first)) continue;
    reg.push([id, { first: entry.first, seen: Math.max(1, posInt(entry.seen, 1e6)), ...(PLACE.test(String(entry.last)) ? { last: entry.last } : {}) }]);
  }
  const today = { day: "", found: [] };
  if (isObject(raw.today) && isDay(raw.today.day)) {
    today.day = raw.today.day;
    // A set: kept in order of id, so two copies joined either way round agree.
    today.found = [...new Set((Array.isArray(raw.today.found) ? raw.today.found : []).filter((id) => SLUG.test(String(id))))].slice(0, MAX_GNOMES).sort();
  }
  return { reg: capEntries(reg, MAX_GNOMES, ([ai, a], [bi, b]) => (a.first !== b.first ? (a.first < b.first ? -1 : 1) : ai < bi ? -1 : 1)), today };
}

function mergeGnomes(a, b) {
  if (!a || !b) return a || b;
  // Where a gnome was last seen: the copy whose day of counting is the later (it saw it later), else a fixed one.
  const later = a.today.day !== b.today.day ? (a.today.day > b.today.day ? a : b) : null;
  const reg = {};
  for (const id of new Set([...Object.keys(a.reg), ...Object.keys(b.reg)])) {
    const x = a.reg[id];
    const y = b.reg[id];
    if (!x || !y) {
      reg[id] = x || y;
      continue;
    }
    const lastFrom = later ? later.reg[id] : fixed(x, y);
    reg[id] = { first: earlierDay(x.first, y.first), seen: Math.max(x.seen, y.seen), ...(lastFrom.last ? { last: lastFrom.last } : {}) };
  }
  let today;
  if (later) today = later.today;
  else today = { day: a.today.day, found: [...new Set([...a.today.found, ...b.today.found])] };
  return sanitizeGnomes({ reg, today });
}

// views: { rack: { "<place>:<view>": { tier (0 Postcard, 1 Fine, 2 Perfect), first, day } },
// pouch: { "<place>:<view>": { tier, day, dev } } } (taken, not yet franked)
function sanitizeViews(raw) {
  if (!isObject(raw)) return null;
  const rack = [];
  for (const [key, entry] of Object.entries(isObject(raw.rack) ? raw.rack : {}).slice(0, MAX_RACK * 2)) {
    if (!PLACE_SPOT.test(key) || !isObject(entry) || !isDay(entry.first)) continue;
    rack.push([key, { tier: clampInt(entry.tier, 0, 2), first: entry.first, day: isDay(entry.day) ? laterDay(entry.day, entry.first) : entry.first }]);
  }
  const kept = capEntries(rack, MAX_RACK, ([ai, a], [bi, b]) => (a.first !== b.first ? (a.first < b.first ? -1 : 1) : ai < bi ? -1 : 1));
  const pouch = [];
  for (const [key, entry] of Object.entries(isObject(raw.pouch) ? raw.pouch : {}).slice(0, MAX_POUCH * 4)) {
    if (!PLACE_SPOT.test(key) || !isObject(entry) || !isDay(entry.day)) continue;
    // Franked already (the rack holds it as good or better, from that day or later): it has left the pouch.
    const franked = kept[key];
    const tier = clampInt(entry.tier, 0, 2);
    if (franked && franked.tier >= tier && franked.day >= entry.day) continue;
    pouch.push([key, { tier, day: entry.day, ...(DEVICE.test(String(entry.dev)) ? { dev: entry.dev } : {}), ...(entry.ask === 0 || entry.ask === 1 ? { ask: entry.ask } : {}) }]);
  }
  // The pouch keeps the latest twelve.
  return { rack: kept, pouch: capEntries(pouch, MAX_POUCH, ([ai, a], [bi, b]) => (a.day !== b.day ? (a.day > b.day ? -1 : 1) : ai < bi ? -1 : 1)) };
}

function mergeViews(a, b) {
  if (!a || !b) return a || b;
  const rack = {};
  for (const key of new Set([...Object.keys(a.rack), ...Object.keys(b.rack)])) {
    const x = a.rack[key];
    const y = b.rack[key];
    rack[key] = x && y ? { tier: Math.max(x.tier, y.tier), first: earlierDay(x.first, y.first), day: laterDay(x.day, y.day) } : x || y;
  }
  const pouch = {};
  for (const key of new Set([...Object.keys(a.pouch), ...Object.keys(b.pouch)])) {
    const x = a.pouch[key];
    const y = b.pouch[key];
    pouch[key] = x && y ? (x.tier !== y.tier ? (x.tier > y.tier ? x : y) : x.day !== y.day ? (x.day > y.day ? x : y) : fixed(x, y)) : x || y;
  }
  return sanitizeViews({ rack, pouch });
}

const MAX_CHAIN_WEEKS = 8;
// favours: { pinned: [{ id ("<day>.<person>"), at (ms), met? (the day what it asked for was done) }] (at most three,
// in pin order), done: { <id>: day } (the last 60), chain: { id ("<year>-W<week>"), link, done (day, or "") },
// weeks?: [week ids whose chain is finished] (the latest eight) }
function sanitizeFavours(raw) {
  if (!isObject(raw)) return null;
  const done = [];
  for (const [id, day] of Object.entries(isObject(raw.done) ? raw.done : {}).slice(0, MAX_FAVOURS_DONE * 4)) {
    if (FAVOUR_ID.test(id) && isDay(day)) done.push([id, day]);
  }
  // The latest sixty: the oldest are dropped.
  const kept = capEntries(done, MAX_FAVOURS_DONE, ([ai, a], [bi, b]) => (a !== b ? (a > b ? -1 : 1) : ai < bi ? -1 : 1));
  const pins = new Map();
  const met = new Map();
  for (const pin of Array.isArray(raw.pinned) ? raw.pinned.slice(0, MAX_PINNED * 8) : []) {
    if (!isObject(pin) || !FAVOUR_ID.test(String(pin.id)) || kept[pin.id] || !Number.isFinite(pin.at) || pin.at <= 0) continue;
    const at = Math.min(pin.at, 8.64e15);
    if (!pins.has(pin.id) || at < pins.get(pin.id)) pins.set(pin.id, at);
    // Done on either copy: the earlier day.
    if (isDay(pin.met)) met.set(pin.id, earlierDay(met.get(pin.id), pin.met));
  }
  const chain = isObject(raw.chain) && WEEK.test(String(raw.chain.id)) ? { id: raw.chain.id, link: clampInt(raw.chain.link, 0, 20), done: isDay(raw.chain.done) ? raw.chain.done : "" } : null;
  // An open chain takes one of the board's three places, as pinning counts it; the notes pinned last go back.
  const room = chain && !chain.done ? MAX_PINNED - 1 : MAX_PINNED;
  const pinned = [...pins]
    .map(([id, at]) => (met.has(id) ? { id, at, met: met.get(id) } : { id, at }))
    .sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))
    .slice(0, room);
  const out = { pinned, done: kept };
  if (chain) out.chain = chain;
  // The weeks whose chain is finished (the latest eight), so a join that keeps an older open chain never offers a
  // finished week again (and pays it twice).
  const weeks = new Set((Array.isArray(raw.weeks) ? raw.weeks.slice(0, MAX_CHAIN_WEEKS * 4) : []).filter((w) => WEEK.test(String(w))));
  if (chain && chain.done) weeks.add(chain.id);
  if (weeks.size) out.weeks = [...weeks].sort().reverse().slice(0, MAX_CHAIN_WEEKS);
  return out;
}

function mergeFavours(a, b) {
  if (!a || !b) return a || b;
  const done = { ...a.done };
  for (const [id, day] of Object.entries(b.done)) done[id] = earlierDay(done[id], day);
  let chain = a.chain || b.chain;
  if (a.chain && b.chain) {
    const [x, y] = [a.chain, b.chain];
    if (x.id === y.id) {
      // The one further along: the later link, then a finished one (its earlier day), then a fixed one.
      chain = x.link !== y.link ? (x.link > y.link ? x : y) : x.done && y.done ? (x.done <= y.done ? x : y) : x.done || y.done ? (x.done ? x : y) : fixed(x, y);
    } else {
      // A newer week's chain only once the older is finished: an open chain waits for the player (m5 5.3).
      const [older, newer] = x.id < y.id ? [x, y] : [y, x];
      chain = older.done ? newer : older;
    }
  }
  // Both copies' finished weeks, and each copy's finished chain (sanitizeFavours adds it).
  const weeks = [...(a.weeks || []), ...(b.weeks || []), ...[a.chain, b.chain].filter((c) => c && c.done).map((c) => c.id)];
  return sanitizeFavours({ pinned: [...a.pinned, ...b.pinned], done, ...(chain ? { chain } : {}), ...(weeks.length ? { weeks } : {}) });
}

// rides: { day, out: the fare in the car { n, who, to, secs, worst, scenic, wish? } or null, log: [{ id ("<day>.<n>"),
// who, from, to, remark }] (the last 30) }
function sanitizeRides(raw) {
  if (!isObject(raw) || !isDay(raw.day)) return null;
  const log = new Map();
  for (const entry of Array.isArray(raw.log) ? raw.log.slice(-MAX_RIDES * 4) : []) {
    if (!isObject(entry) || !RIDE_ID.test(String(entry.id)) || !PERSON.test(String(entry.who)) || !PLACE.test(String(entry.from)) || !PLACE.test(String(entry.to))) continue;
    const remark = SLUG.test(String(entry.remark)) ? entry.remark : "arrived";
    const ride = { id: entry.id, who: entry.who, from: entry.from, to: entry.to, remark };
    const had = log.get(ride.id);
    log.set(ride.id, had ? betterRide(had, ride) : ride);
  }
  const rides = [...log.values()].sort((x, y) => rideOrder(x.id, y.id)).slice(-MAX_RIDES);
  let out = null;
  const o = raw.out;
  if (isObject(o) && PERSON.test(String(o.who)) && PLACE.test(String(o.to))) {
    const n = posInt(o.n, 99);
    if (n && !log.has(`${raw.day}.${n}`)) {
      out = { n, who: o.who, to: o.to, secs: clampInt(o.secs, 0, 1e6), worst: clampInt(o.worst, 0, 2), scenic: o.scenic === true, ...(PLACE_SPOT.test(String(o.wish)) ? { wish: o.wish } : {}) };
    }
  }
  return { day: raw.day, out, log: rides };
}

// Ride ids sort by day, then the day's number as a number ("2026-11-30.10" after ".9").
function rideOrder(a, b) {
  const [ad, an] = a.split(".");
  const [bd, bn] = b.split(".");
  return ad !== bd ? (ad < bd ? -1 : 1) : Number(an) - Number(bn);
}

const remarkRank = (remark) => (REMARKS.includes(remark) ? REMARKS.indexOf(remark) : REMARKS.length);

// One ride finished on two devices: the better remark, then a fixed one.
function betterRide(x, y) {
  const rx = remarkRank(x.remark);
  const ry = remarkRank(y.remark);
  return rx !== ry ? (rx > ry ? x : y) : fixed(x, y);
}

function mergeRides(a, b) {
  if (!a || !b) return a || b;
  const day = laterDay(a.day, b.day);
  // The fare in the car is the newer day's; on the same day, the later fare, then a fixed one. Dropped once logged.
  let out;
  if (a.day !== b.day) out = (a.day > b.day ? a : b).out;
  else if (a.out && b.out) out = a.out.n !== b.out.n ? (a.out.n > b.out.n ? a.out : b.out) : fixed(a.out, b.out);
  else out = a.out || b.out;
  return sanitizeRides({ day, out, log: [...a.log, ...b.log] });
}

// show: { "<year>-<month>": { best (0 Highly Commended to 3 Best in Show), at (the day) } }, the last 24 months
function sanitizeShow(raw) {
  if (!isObject(raw)) return null;
  const months = [];
  for (const [month, entry] of Object.entries(raw).slice(0, MAX_SHOW_MONTHS * 4)) {
    if (MONTH.test(month) && isObject(entry) && isDay(entry.at) && entry.at.startsWith(month)) months.push([month, { best: clampInt(entry.best, 0, 3), at: entry.at }]);
  }
  return capEntries(months, MAX_SHOW_MONTHS, ([a], [b]) => (a > b ? -1 : 1));
}

function mergeShow(a, b) {
  if (!a || !b) return a || b;
  const out = { ...a };
  for (const [month, y] of Object.entries(b)) {
    const x = out[month];
    // The better rosette, and the day it was won; on a tie, the earlier day.
    out[month] = !x ? y : x.best !== y.best ? (x.best > y.best ? x : y) : x.at <= y.at ? x : y;
  }
  return sanitizeShow(out);
}

// produce (the Produce Show, docs/design/produce-show.md, phase 3; save format 14): { "<year>-<month>": { heaviest,
// peculiar, dressed: { best (0 Highly Commended to 2 First Prize), at (the day) }, best?: { spot, sown, band, at } } },
// the last five years (its First Prizes are tonics won, src/rpg/tonics.js). `best`: the month's Best in Show, the
// garden spot and the day its plant was sown, and the band it was painted.
export const MAX_PRODUCE_MONTHS = 60;
const PRODUCE_CLASS_IDS = ["heaviest", "peculiar", "dressed"];
const PRODUCE_SPOT = /^[a-z]{1,16}-\d{1,3}:[0-2]$/;
const PRODUCE_BANDS = ["silver", "gold", "holo"];
function sanitizeProduce(raw) {
  if (!isObject(raw)) return null;
  const months = [];
  for (const [month, entry] of Object.entries(raw).slice(0, MAX_PRODUCE_MONTHS * 4)) {
    if (!MONTH.test(month) || !isObject(entry)) continue;
    const out = {};
    for (const cls of PRODUCE_CLASS_IDS) {
      const c = entry[cls];
      // Format 16 (phase 5): the garden spot and sowing the rosette was won with, for its tag (a basket entry has none).
      if (isObject(c) && isDay(c.at) && c.at.startsWith(month)) out[cls] = { best: clampInt(c.best, 0, 2), at: c.at, ...(PRODUCE_SPOT.test(c.spot) && isDay(c.sown) ? { spot: c.spot, sown: c.sown } : {}) };
    }
    const b = entry.best;
    if (isObject(b) && PRODUCE_SPOT.test(b.spot) && isDay(b.sown) && PRODUCE_BANDS.includes(b.band) && isDay(b.at) && b.at.startsWith(month)) out.best = { spot: b.spot, sown: b.sown, band: b.band, at: b.at };
    if (Object.keys(out).length) months.push([month, out]);
  }
  return capEntries(months, MAX_PRODUCE_MONTHS, ([a], [b]) => (a > b ? -1 : 1));
}
function mergeProduce(a, b) {
  if (!a || !b) return a || b;
  const out = { ...a };
  const rank = { silver: 1, gold: 2, holo: 3 };
  for (const [month, y] of Object.entries(b)) {
    const x = out[month];
    if (!x) {
      out[month] = y;
      continue;
    }
    const joined = { ...x };
    // Each class: the better rosette, and on a tie the earlier day. Best in Show: the better band, then the earlier.
    for (const cls of PRODUCE_CLASS_IDS) {
      const p = x[cls];
      const q = y[cls];
      if (q && (!p || q.best > p.best || (q.best === p.best && q.at < p.at))) joined[cls] = q;
    }
    if (y.best && (!x.best || rank[y.best.band] > rank[x.best.band] || (y.best.band === x.best.band && y.best.at < x.best.at))) joined.best = y.best;
    out[month] = joined;
  }
  return sanitizeProduce(out);
}

// drives (milestone 8, docs/design/m8-volume-two.md 3.3; save format 10): a chapter's story drive in the car,
// { n, out: { id, quest, step, at, worst, said, pack? } | null } (src/rpg/pastimes/story-drives.js). `n` counts every
// change of what is in the car (set off, set down, arrived), so two copies join to the one that saw the latest change
// and a drive set down or finished never comes back from an older copy. `at` the day it set off (a real calendar
// day), `worst` the level meter's worst (0 to 2), `said` the lines already spoken (a bitmask), `pack` the marshal's
// ducks { s (metres floated), k (checkpoints passed), t: [alongside, ahead, behind] }. Absent until the first drive
// sets off; read with defaults (`n: 0, out: null`). An id this copy does not know is kept (a newer copy's drive); the
// layer draws only the drives it knows.
const DRIVE_ID = /^[a-z][a-z0-9]{0,7}-[a-z][a-z0-9-]{0,30}$/;
const MAX_PACK = 1e6;
export const MAX_DRIVE_SERIAL = 1e9;
// A day that is on the calendar ("2026-02-30" and "9999-99-99" are not).
function realDay(value) {
  if (!isDay(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function sanitizeDrives(raw) {
  if (!isObject(raw)) return null;
  const n = clampInt(raw.n, 0, MAX_DRIVE_SERIAL);
  const o = raw.out;
  if (!isObject(o) || !DRIVE_ID.test(String(o.id)) || typeof o.quest !== "string" || !ID.test(o.quest) || typeof o.step !== "string" || !PART_ID.test(o.step) || !realDay(o.at)) return { n, out: null };
  const out = { id: o.id, quest: o.quest, step: o.step, at: o.at, worst: clampInt(o.worst, 0, 2), said: clampInt(o.said, 0, 0xffff) };
  if (isObject(o.pack)) {
    const t = Array.isArray(o.pack.t) ? o.pack.t : [];
    const s = Number.isFinite(o.pack.s) ? Math.max(0, Math.min(MAX_PACK, o.pack.s)) : 0;
    out.pack = { s: Math.round(s * 100) / 100, k: clampInt(o.pack.k, 0, 64), t: [0, 1, 2].map((i) => clampInt(t[i], 0, 64)) };
  }
  return { n, out };
}

// Two copies: first each side's drive is dropped unless it is live against the joined quests (its chapter begun, not
// finished, still at the step it was set off for); then the side with the higher serial; on the same serial the one
// further along (more said, then the worse level, then the ducks further down), then a fixed one. The serial is the
// higher of the two. (mergeMinistry joins this after the quests, and hands them over as `joined`.)
function mergeDrives(a, b, joined) {
  const quests = joined?.quests || {};
  const live = (side) => (side?.out && liveDrive({ quests, drives: side }) ? side.out : null);
  if (!a || !b) {
    const one = a || b;
    return { n: one.n, out: live(one) };
  }
  const x = live(a);
  const y = live(b);
  const n = Math.max(a.n, b.n);
  if (a.n !== b.n) return { n, out: a.n > b.n ? x : y };
  if (!x || !y) return { n, out: x || y };
  const rank = (d) => [bits(d.said), d.worst, d.pack?.s || 0];
  const [rx, ry] = [rank(x), rank(y)];
  for (let i = 0; i < rx.length; i++) if (rx[i] !== ry[i]) return { n, out: rx[i] > ry[i] ? x : y };
  return { n, out: fixed(x, y) };
}
const bits = (n) => {
  let count = 0;
  for (let v = n; v; v >>= 1) count += v & 1;
  return count;
};

// Whether the record's story drive can still be the car's: its chapter begun in this record, not finished, and still
// at the step the drive was set off for. (Which steps are drive steps is the layer's to know: src/rpg/pastimes/
// story-drives.js `outOf` also asks that the step names this drive.)
export function liveDrive(record) {
  const out = record?.drives?.out;
  if (!out || !isObject(record.quests) || !Object.hasOwn(record.quests, out.quest)) return false;
  const quest = record.quests[out.quest];
  return isObject(quest) && !quest.done && quest.step === out.step;
}

// The eight, in the order they join the record: [field, sanitize, join].
const PASTIME_FIELDS = [
  ["fishing", sanitizeFishing, mergeFishing],
  ["gnomes", sanitizeGnomes, mergeGnomes],
  ["views", sanitizeViews, mergeViews],
  ["favours", sanitizeFavours, mergeFavours],
  ["rides", sanitizeRides, mergeRides],
  ["show", sanitizeShow, mergeShow],
  ["drives", sanitizeDrives, mergeDrives],
  ["produce", sanitizeProduce, mergeProduce],
];

// --- The monthly ballot (milestone 6; appended) ---

// A ballot's month, and how many months of marks a record keeps (the newest four years; option ids are the ballot's).
const BALLOT_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MAX_BALLOTS = 48;

// Exported for its test, which hands it questions of its own.
export function sanitizeBallots(raw, questions) {
  if (!isObject(raw)) return null;
  const out = {};
  const months = Object.keys(raw).filter((month) => BALLOT_MONTH.test(month)).sort().slice(-MAX_BALLOTS);
  for (const month of months) {
    const mark = raw[month];
    if (!isObject(mark) || typeof mark.option !== "string" || !OPTION_ID.test(mark.option)) continue;
    if (questionFor(month, questions) && !knownOption(month, mark.option, questions)) continue;
    if (!Number.isFinite(mark.at) || mark.at <= 0) continue;
    out[month] = { option: mark.option, at: Math.min(mark.at, 8.64e15) };
  }
  return Object.keys(out).length ? out : null;
}

export function mergeBallots(a, b) {
  const out = {};
  for (const month of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort().slice(-MAX_BALLOTS)) {
    const x = a?.[month];
    const y = b?.[month];
    if (!x || !y) out[month] = { ...(x || y) };
    else if (x.at !== y.at) out[month] = { ...(x.at > y.at ? x : y) };
    else out[month] = { ...(x.option <= y.option ? x : y) };
  }
  return Object.keys(out).length ? out : null;
}

// --- Standing's days (milestone 3, step 3.6; docs/design/m3a-ground.md 4.3) ---
//
// The day each step of Standing (0 Visitor to 4 Freedom) was first marked in each province: Standing's moment writes
// it, and the almanac's civic roll signs it ("entered 13 Nov"). Standing itself is worked out from the Ledger and
// never stored; this keeps only when each step was first seen. `{ [province]: { [step]: "YYYY-MM-DD" } }`. Two copies
// keep the earlier day for each step. A province id is checked for its shape only (a newer copy may know more).
export const MAX_STANDING_PROVINCES = 64;
const STANDING_PROVINCE = /^[a-z0-9][a-z0-9-]{0,47}$/;

function sanitizeStandingAt(raw) {
  if (!isObject(raw)) return null;
  const out = {};
  for (const [province, steps] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_STANDING_PROVINCES) break;
    if (!STANDING_PROVINCE.test(province) || !isObject(steps)) continue;
    const kept = {};
    for (const [step, day] of Object.entries(steps)) if (/^[0-4]$/.test(step) && isDay(day)) kept[step] = day;
    if (Object.keys(kept).length) out[province] = kept;
  }
  return Object.keys(out).length ? out : null;
}

// A record's own value under a key, never one inherited from Object (a key like "constructor" passes the shape check).
const own = (obj, key) => (obj && typeof obj === "object" && Object.hasOwn(obj, key) ? obj[key] : undefined);

function mergeStandingAt(a, b) {
  const out = {};
  for (const province of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort()) {
    const steps = {};
    for (const step of ["0", "1", "2", "3", "4"]) {
      const x = own(own(a, province), step);
      const y = own(own(b, province), step);
      if (x || y) steps[step] = x && y ? (x < y ? x : y) : x || y;
    }
    if (Object.keys(steps).length) out[province] = steps;
  }
  return sanitizeStandingAt(out) || {};
}

// Marks the steps up to `step` in a province as seen on `day`, keeping any day already there.
export function withStandingSeen(record, province, step, day) {
  if (!STANDING_PROVINCE.test(String(province)) || !isDay(day) || !Number.isInteger(step) || step < 0 || step > 4) return record;
  const before = record.standingAt?.[province] || {};
  const steps = { ...before };
  for (let i = 0; i <= step; i++) if (!steps[i]) steps[i] = day;
  return { ...record, standingAt: sanitizeStandingAt({ ...(record.standingAt || {}), [province]: steps }) || {} };
}

// --- Ribbons cut (milestone 3, step 3.6; docs/design/m3a-ground.md 4.4) ---
//
// The day the ribbon was cut at each gate survey papers opened: the ribbon's moment writes it once, and the passport's
// endorsement page dates the set by it ("opened Marshmallow Lakes, 15 Nov"). `{ [province]: "YYYY-MM-DD" }`. Two
// copies keep the earlier day.
function sanitizeRibbons(raw) {
  if (!isObject(raw)) return null;
  const out = {};
  for (const [province, day] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_STANDING_PROVINCES) break;
    if (STANDING_PROVINCE.test(province) && isDay(day)) out[province] = day;
  }
  return Object.keys(out).length ? out : null;
}

function mergeRibbons(a, b) {
  const out = {};
  for (const province of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort()) {
    const x = own(a, province);
    const y = own(b, province);
    out[province] = x && y ? (x < y ? x : y) : x || y;
  }
  return sanitizeRibbons(out) || {};
}

// --- Flavour permits' switches (milestone 3, step 3.6; docs/design/m3a-ground.md 4.3 and 4.8) ---
//
// A Freeholder's flavour permit is on unless switched off. `{ [province]: { on, at } }`, `at` the switch's time in ms;
// two copies keep the later switch.
function sanitizeFlavour(raw) {
  if (!isObject(raw)) return null;
  const out = {};
  for (const [province, entry] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_STANDING_PROVINCES) break;
    if (!STANDING_PROVINCE.test(province) || !isObject(entry) || typeof entry.on !== "boolean") continue;
    const at = Number(entry.at);
    // A time past a day from now is a clock gone wrong (or a forged copy): it would win every join after (review, 3.9).
    if (Number.isFinite(at) && at > 0 && at <= Date.now() + 864e5) out[province] = { on: entry.on, at: Math.floor(at) };
  }
  return Object.keys(out).length ? out : null;
}

function mergeFlavour(a, b) {
  const out = {};
  for (const province of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort()) {
    const x = own(a, province);
    const y = own(b, province);
    // The later switch wins; at the same moment, off (the quieter choice).
    out[province] = !x ? y : !y ? x : x.at !== y.at ? (x.at > y.at ? x : y) : x.on ? y : x;
  }
  return sanitizeFlavour(out) || {};
}

// Whether a province's flavour permit is switched on (absent means on).
export function flavourOn(record, province) {
  return record?.flavour?.[province]?.on !== false;
}

// Switches a province's flavour permit on or off at `now` (ms).
export function withFlavour(record, province, on, now) {
  if (!STANDING_PROVINCE.test(String(province)) || typeof on !== "boolean" || !(now > 0)) return record;
  return { ...record, flavour: sanitizeFlavour({ ...(record.flavour || {}), [province]: { on, at: now } }) || {} };
}

// Marks the ribbon at a province's gate as cut on `day`, keeping a day already there.
export function withRibbonCut(record, province, day) {
  if (!STANDING_PROVINCE.test(String(province)) || !isDay(day) || record.ribbons?.[province]) return record;
  return { ...record, ribbons: sanitizeRibbons({ ...(record.ribbons || {}), [province]: day }) || {} };
}

// --- Gifts given and souvenirs kept (milestone 3, step 3.7; docs/design/m3a-ground.md 5.2) ---
//
// What the player has given, as a log: `gifts["<YYYY-MM-DD>|<person key>"] = "<gift id>"`, one gift a person a day,
// so two devices' logs join by union and a gift is never lost or counted twice (the garden's basket is never spent
// from: what can be given is what was picked less what this log has given, src/rpg/gifts.js). Deliveries' souvenirs,
// one a day from the round's last founding province, as `souvenirs["<YYYY-MM-DD>"] = "<gift id>"`. Both keep the
// newest entries by count (MAX_GIFTS gifts, GIFT_DAYS_KEPT souvenirs), never a window of days: a future-dated key
// must not let the real ones go. At a clash on one key the smaller id
// wins, so a join gives the same either way round.
//
// Settling (milestone 4's adversarial review, M4-01): what the player holds is the souvenirs kept less those given (and
// the basket less the produce given), so the two logs may only shrink together. Neither log trims on its own any
// more, short of a hard safety bound; `settleGifts` trims them as a pair, on every cleaning and every join: a souvenir
// that was given goes with the gift that gave it, so the balance never moves, and a souvenir still held is never let go
// before 16 years of them. A basket gift let go from a full log takes one off the basket's count with it.
export const GIFT_DAYS_KEPT = 400; // souvenirs kept before given ones are settled away
export const SOUVENIRS_MOST = 6000; // the hard bound: a souvenir held past this many is let go
const GIFT_ID = /^[a-z][a-z-]{1,31}$/;
const GIFT_PERSON = /^[a-z][a-z0-9:_-]{0,95}$/;
const MAX_GIFTS = 6000;
const GIFTS_SAFETY = MAX_GIFTS * 2; // a single field's own bound, before settling brings it to MAX_GIFTS

function keepRecent(entries, max) {
  // The newest `max` by key (keys start with the day). Kept by count, never by a window of days back from the newest
  // key: one key dated in the future (a crafted save, a clock a year fast) would otherwise let every real one go, and
  // with them the record of what was given (adversarial review, step 3.7).
  const sorted = entries.sort(([x], [y]) => (x < y ? 1 : x > y ? -1 : 0));
  const kept = sorted.slice(0, max);
  return kept.length ? Object.fromEntries(kept.sort(([x], [y]) => (x < y ? -1 : 1))) : null;
}

function sanitizeGiftLog(raw) {
  if (!isObject(raw)) return null;
  const entries = [];
  for (const [key, gift] of Object.entries(raw)) {
    if (entries.length >= MAX_GIFTS * 2) break;
    const bar = key.indexOf("|");
    if (bar !== 10 || !isDay(key.slice(0, 10)) || !GIFT_PERSON.test(key.slice(11)) || !GIFT_ID.test(String(gift))) continue;
    entries.push([key, gift]);
  }
  return keepRecent(entries, GIFTS_SAFETY);
}

function sanitizeSouvenirs(raw) {
  if (!isObject(raw)) return null;
  const entries = [];
  for (const [day, gift] of Object.entries(raw)) {
    if (entries.length >= SOUVENIRS_MOST * 2) break;
    if (isDay(day) && GIFT_ID.test(String(gift))) entries.push([day, gift]);
  }
  return keepRecent(entries, SOUVENIRS_MOST);
}

// Trims the gift log and the souvenirs together (above), in place on a cleaned or joined record. Oldest first, so two
// copies settle to the same record.
function settleGifts(out) {
  const gifts = out.gifts ? Object.entries(out.gifts).sort(([x], [y]) => (x < y ? -1 : 1)) : [];
  const souvenirs = out.souvenirs ? Object.entries(out.souvenirs).sort(([x], [y]) => (x < y ? -1 : 1)) : [];
  if (souvenirs.length <= GIFT_DAYS_KEPT && gifts.length <= MAX_GIFTS) return;
  const dropGift = new Set();
  const dropSouvenir = new Set();
  // Each souvenir id's gifts, oldest first, and its souvenirs, oldest first: the first `given` of them were given.
  const giftsOf = new Map();
  for (const [key, id] of gifts) if (!Object.hasOwn(PLANTS, id)) giftsOf.set(id, [...(giftsOf.get(id) || []), key]);
  const used = new Map();
  const pairFor = (id) => {
    const keys = giftsOf.get(id) || [];
    const n = used.get(id) || 0;
    if (n >= keys.length) return null;
    used.set(id, n + 1);
    return keys[n];
  };
  // 1. Over GIFT_DAYS_KEPT souvenirs: settle away given ones, oldest first, each with its gift.
  let kept = souvenirs.length;
  for (const [day, id] of souvenirs) {
    if (kept <= GIFT_DAYS_KEPT) break;
    const key = pairFor(id);
    if (!key) continue;
    dropSouvenir.add(day);
    dropGift.add(key);
    kept -= 1;
  }
  // 2. A full gift log: the oldest gifts go; a souvenir gift takes its souvenir with it, a basket gift one from the basket.
  let left = gifts.length - dropGift.size;
  const basket = out.garden?.basket ? { ...out.garden.basket } : null;
  let basketMoved = false;
  for (const [key, id] of gifts) {
    if (left <= MAX_GIFTS) break;
    if (dropGift.has(key)) continue;
    dropGift.add(key);
    left -= 1;
    if (Object.hasOwn(PLANTS, id)) {
      if (basket && basket[id] > 0) {
        basket[id] -= 1;
        if (!basket[id]) delete basket[id];
        basketMoved = true;
      }
    } else {
      const day = souvenirs.find(([d, s]) => s === id && !dropSouvenir.has(d))?.[0];
      if (day) dropSouvenir.add(day);
    }
  }
  if (dropGift.size) out.gifts = Object.fromEntries(gifts.filter(([key]) => !dropGift.has(key)));
  if (dropSouvenir.size) out.souvenirs = Object.fromEntries(souvenirs.filter(([day]) => !dropSouvenir.has(day)));
  if (basketMoved) out.garden = { ...out.garden, basket };
}

function joinLogs(a, b) {
  const out = {};
  for (const key of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = own(a, key);
    const y = own(b, key);
    out[key] = x && y ? (x < y ? x : y) : x || y;
  }
  return out;
}

function mergeGiftLog(a, b) {
  return sanitizeGiftLog(joinLogs(a, b)) || {};
}

function mergeSouvenirs(a, b) {
  return sanitizeSouvenirs(joinLogs(a, b)) || {};
}

// A gift given to `person` on `day`; nothing if they were already given something that day.
export function withGiftGiven(record, { day, person, gift }) {
  const key = `${day}|${person}`;
  if (!isDay(day) || !GIFT_PERSON.test(String(person)) || !GIFT_ID.test(String(gift)) || own(record.gifts, key)) return record;
  return { ...record, gifts: sanitizeGiftLog({ ...(record.gifts || {}), [key]: gift }) || {} };
}

// The day's souvenir; nothing if there is one for that day already.
export function withSouvenir(record, { day, gift }) {
  if (!isDay(day) || !GIFT_ID.test(String(gift)) || own(record.souvenirs, day)) return record;
  return { ...record, souvenirs: sanitizeSouvenirs({ ...(record.souvenirs || {}), [day]: gift }) || {} };
}

// --- Cars issued by the Ministry (milestone 3, step 3.5; docs/design/m3a-ground.md 3.3) ---
//
// Every car has a second key with the layer on (the Unlocks table's `car:<id>` rows, src/rpg/unlocks.js): whichever
// comes first, golf's or the Ministry's, issues it. The cars a second key has issued are written here, as a sorted
// set of car ids joined by union, so a car once issued stays issued with the layer off, as a gate does. Main reads it
// (`ministryCarKeys`, for src/lib/garage.js carStatus) without knowing the layer's rules.
const CAR_ID = /^[a-z][a-z-]{1,31}$/;
const MAX_CAR_KEYS = 32;
function sanitizeCarKeys(raw) {
  if (!Array.isArray(raw)) return null;
  const ids = [...new Set(raw.slice(0, MAX_CAR_KEYS * 4).map(String).filter((id) => CAR_ID.test(id)))].sort().slice(0, MAX_CAR_KEYS);
  return ids.length ? ids : null;
}
export function withCarKeys(record, ids) {
  const next = sanitizeCarKeys([...(record.keys || []), ...(ids || [])]);
  if (!next || (record.keys && next.length === record.keys.length)) return record;
  return { ...record, keys: next };
}
// The car ids the Ministry has issued, from a save (its `ministry` record), for the motor pool.
export function ministryCarKeys(save) {
  return sanitizeCarKeys(save?.ministry?.keys) || [];
}

// --- The founding customs (milestone 3, step 3.8; docs/design/m3b-customs.md 1.4) ---
//
// One entry a founding province: `{ seen, day, n, extra }`: the outcomes seen (ids, a set joined by union), the last
// day played (the later wins), how many times finished (the larger of two copies, never summed, so two devices never
// count twice) and one small number of the custom's own (`extra`: the Canton's turns counted, the larger; the Dairy's
// verses heard, a bit set joined by OR). Which joins `extra` how is the custom's (CUSTOM_EXTRA).
export const CUSTOM_PROVINCES = Object.freeze(["fondant-hills", "windmill-canton", "lunar-dairy"]);
const CUSTOM_EXTRA = Object.freeze({ "fondant-hills": "max", "windmill-canton": "max", "lunar-dairy": "bits" });
const OUTCOME_ID = /^[a-z][a-zA-Z0-9-]{1,31}$/;
const MAX_SEEN = 32;
function cleanCustom(raw, province) {
  if (!isObject(raw)) return null;
  const seen = Array.isArray(raw.seen) ? [...new Set(raw.seen.slice(0, MAX_SEEN * 4).map(String).filter((id) => OUTCOME_ID.test(id)))].sort().slice(0, MAX_SEEN) : [];
  const n = Number.isInteger(raw.n) && raw.n >= 0 ? Math.min(raw.n, 1e6) : 0;
  const extraMax = CUSTOM_EXTRA[province] === "bits" ? 0xffffffff : 1e6;
  const extra = Number.isInteger(raw.extra) && raw.extra >= 0 ? Math.min(raw.extra, extraMax) : 0;
  const day = isDay(raw.day) ? raw.day : "";
  if (!seen.length && !n && !day) return null;
  // The Canton's called time on `day` (Canton Time, chalked for the rest of that day): tallies, kept only when set.
  const call = Number.isInteger(raw.call) && raw.call > 0 && day ? Math.min(raw.call, 1e4) : 0;
  return call ? { seen, day, n, extra, call } : { seen, day, n, extra };
}
function sanitizeCustoms(raw) {
  if (!isObject(raw)) return null;
  const out = {};
  for (const province of CUSTOM_PROVINCES) {
    const entry = own(raw, province) ? cleanCustom(raw[province], province) : null;
    if (entry) out[province] = entry;
  }
  return Object.keys(out).length ? out : null;
}
function mergeCustoms(a, b) {
  const x = sanitizeCustoms(a) || {};
  const y = sanitizeCustoms(b) || {};
  const out = {};
  for (const province of CUSTOM_PROVINCES) {
    const p = x[province];
    const q = y[province];
    if (!p || !q) {
      if (p || q) out[province] = p || q;
      continue;
    }
    const extra = CUSTOM_EXTRA[province] === "bits" ? (p.extra | q.extra) >>> 0 : Math.max(p.extra, q.extra);
    const call = p.day === q.day ? Math.max(p.call || 0, q.call || 0) : (p.day > q.day ? p : q).call || 0;
    out[province] = cleanCustom({ seen: [...p.seen, ...q.seen], day: p.day > q.day ? p.day : q.day, n: Math.max(p.n, q.n), extra, call }, province);
  }
  return Object.keys(out).length ? out : null;
}
// A custom finished: its outcome seen, the day, one more time, and its `extra` joined in (the custom's own rule).
export function withCustomFinish(record, { province, outcome, day, extra = 0, call = 0 }) {
  if (!CUSTOM_PROVINCES.includes(province) || !OUTCOME_ID.test(String(outcome)) || !isDay(day)) return record;
  const had = record.customs?.[province] || { seen: [], day: "", n: 0, extra: 0 };
  const add = Number.isInteger(extra) && extra >= 0 ? extra : 0;
  const joined = CUSTOM_EXTRA[province] === "bits" ? (had.extra | add) >>> 0 : Math.max(had.extra, add);
  const called = Number.isInteger(call) && call > 0 ? call : 0;
  const keep = had.day > day ? had.call || 0 : had.day === day ? Math.max(had.call || 0, called) : called;
  const entry = cleanCustom({ seen: [...had.seen, outcome], day: had.day > day ? had.day : day, n: had.n + 1, extra: joined, call: keep }, province);
  return { ...record, customs: { ...(record.customs || {}), [province]: entry } };
}
