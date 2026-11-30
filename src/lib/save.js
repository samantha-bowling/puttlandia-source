import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { coinsForResult } from "@/economy/sources";
import { ECONOMY_CONFIG, shopIsOpen } from "@/economy/config";
import { allShopPieces } from "@/economy/shop";
import { FIRST_ACE_PARTIES } from "@/economy/collections";
import { SHOW_PRIZES, ballPrizesAt, storyPrizesIn } from "@/economy/prizes";
import { isNameParts } from "@/lib/names";
import { stripEmoji } from "@/dialogue/voice";
import { dayKey, daysBetween, showWeekend } from "@/lib/clock";
import { cleanGhosts, mergeGhosts } from "@/lib/ghosts";
import { COUNTERS, MAX_COUNT, freezesEarned, playerStats, streakFor, totals } from "@/lib/player-stats";
import { ruleStatus } from "@/lib/unlocks";
import { mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { hashString } from "@/game/rng";
import { GENERATOR_VERSION, LAUNCH_VERSION } from "@/game/version";

// The player's save: everything about a citizen that is not the world map (src/lib/world-store.js) or the
// lost balls (src/lib/lost-balls.js). PURE: no storage, no network, no clock except the `now` passed in.
//
// The device copy is the game. Every screen reads it, a guest has nothing else, and a signed-in player's
// account holds a second copy of the same thing (src/lib/player-data.js). Two copies are only ever combined
// by `mergeSaves`, which gives the same answer whichever copy comes first and changes nothing if run twice.
// That is what lets a guest sign in, a player use two devices, and a passport file be restored, without
// anything being counted twice or lost.
//
// How it stays mergeable:
// - Counters (holes played, coins, aces...) are kept per device, in `devices[<device id>]`. Only that device
//   ever changes its own block, and each change bumps the block's `seq`; merging keeps the block with the
//   higher `seq`. A total is the sum over every device. A guest signing in simply brings their device's
//   block along.
// - Days played, stamps and this week's holes are sets: merging takes the union.
// - Bests (a remix, a hole's fewest strokes) keep the better value.
// - The name and what the player is wearing are "last change wins", by the time it was changed.
// - The streak is not stored: it is worked out from the days played (see `streakFor`).
// - Challenges received (someone's link: their name, a hole, strokes to beat) merge by union.
// - Holes in one (the Hall of Aces) merge by union of holes; the provinces with an ace by union; the ace the
//   Gazette was last read about is whichever of the two is the newer ace.
//
// - Letters to the Ministry (`letters`, the player's feedback at the Post Office) merge by id, newest kept.
//
// - Ministry Permits' record (`ministry`, the optional RPG layer: its answer, Ledger, quests and letters) is absent
//   until the player is asked; its own rules clean and join it (src/lib/ministry-record.js), shared code, so they hold
//   whether or not the layer is loaded. Added at format 4, published dark before the layer can be switched on.
//
// Anything read from storage, an account or a file goes through `sanitizeSave` first.
//
// - The save's format (`format`) is the newest format of the game that wrote it. A build that finds a save written by a
//   newer format than its own (`isNewerSave`) must not write it anywhere: it would drop the fields it does not know
//   (docs/economy.md, section 6.1). The store and the account mirror stop writing instead (src/lib/player-store.js,
//   src/lib/player-session.js). Raise SAVE_FORMAT whenever a new build adds a field an older build would drop, and
//   say here what the number brought (tests/save.test.js pins the save's fields to it, so a field cannot slip in
//   under a number another change already took):
//     3  the first ace's choice and the stage 2 fields (docs/economy.md, section 15.5)
//     4  the holes finished today, in each device's block (`played`; docs/economy.md, decision 42)
//     5  Ministry Permits' record (`ministry`; src/lib/ministry-record.js, docs/rpg-design.md 15)
//     6  holes left unfinished, marked on the card (`marks`; `markCard` below; owner, 2026-11-14)
//     7  a challenge's dispensations, from a link's `&d=` (`challenges[key].d`; docs/design/m3a-ground.md 2.5)
//     8  the chosen citizen (`citizen`, `citizen_at`; `withCitizen` below), so the character follows the passport to
//        every device instead of staying in one browser's settings (owner, 2026-11-20)
//     9  Ministry Permits' release: the record as it ships on 2026-11-23 (its fields, fact kinds, garden pieces and
//        plants, and the record's and Ledger's own formats); R4 waived by the owner, 2026-11-22. tests/save.test.js pins
//        all of these to it. From now on a new record field, fact kind, piece or plant needs a new number, and a build
//        from before format 9 must never be deployed again: its players would be held at the newer-save notice
//        (the way back is a VITE_MINISTRY=hold deploy of a build of format 9 or later).
//    10  Ministry Permits' story drives (`ministry.drives`, docs/design/m8-volume-two.md 3.3): a chapter's drive in the
//        car, kept when the player leaves the map (milestone 8, PR 4)
//    11  furnishings and seeds bought at the Pro Shop's Home & Garden counter, a count per piece in each device's
//        block (`bought`; `withBought` below; owner, 2026-11-22: both can be bought any number of times), and the
//        counter's 21 garden pieces (HOME_PIECES, src/game/home-layout.js), which an older build's record would drop.
//        Every save is stamped 11 on its first load by a format 11 build, so once it is live the way back is a format 11
//        hold build, never main from before it (review of #316, 2026-11-23)
//    12  the version of the holes a challenge's target was set on (`challenges[key].v`; generator version 4, owner
//        2026-11-22: an older version's challenge opens as a rebuilt course)
//    13  the Produce Show's garden tonics and Almanac (docs/design/produce-show.md, phase 2): a garden spot's `treat` and
//        `logged`, and the garden's `treated` and `almanac` (src/game/home-layout.js), which an older build's record
//        would drop
//    14  the Produce Show's record (`ministry.produce`, docs/design/produce-show.md phase 3): each month's class
//        rosettes and Best in Show, which an older build's record would drop
//    15  a garden spot's lent accessory (`dress`, the Produce Show phase 4b), which an older build would drop
//    16  the Produce Show record's class rosettes keep the garden spot they were won with (`spot`, `sown`, phase 5),
//        for the garden tag
//    17  the ghost ball's rounds (`ghosts`, src/lib/ghosts.js; docs/cinema.md moment 3, owner 2026-11-27): each hole's
//        score to beat as its strokes, so the ghost can play it again on any device

export const SAVE_VERSION = 1;
export const SAVE_FORMAT = 17;
const MAX_FORMAT = 1000;

// The economy's fields (docs/economy.md, section 6.2). Limits are far above anything a player can reach: a limit that
// cut a list would delete owned things, so a test holds each one against ten years of play.
const MAX_PURCHASES = 5000;
const MAX_REFUNDS = 5000;
const MAX_CLAIMED = 5000;
// Rows of once-a-day rewards (source x month). Every coin earned by the day lives in them (the balance is worked out
// from the save), so a row cut is coins gone: the ceiling is well past ten years of a player claiming every source every
// month (45 sources a month on 2026-11-25), and past it the oldest months go first, never a source by its name (review of
// 2026-11-25, E2: cut in key order, `chain` and the Canton's rows went first, the current month's with them).
const MAX_CLAIM_ROWS = 7200;
const MAX_HELD_IDS = 1000;
// Copies of one piece a device can have bought: far past what the garden's 384 tiles can hold, or a gardener can sow.
const MAX_BOUGHT = 999;
const BOUGHT_ID = /^shop-[a-z0-9-]{1,60}$/;
const MAX_PRICE = 1e6;
const MAX_CLAIM = 1e5;
const PURCHASE_KEY = /^[a-z0-9-]{1,80}$/;
const REFUND_KEY = /^([a-z0-9-]{1,80})@(\d{1,16})$/;
const CLAIM_KEY = /^[a-z0-9_:-]{1,100}$/;
const CLAIM_ROW = /^([a-z][a-z0-9_]{0,30}):(\d{4})-(\d{2})$/;
// The holes a device has finished today (docs/economy.md, decision 42): each as a short key made from its seed, so the
// list stays small whatever a seed looks like. Far more than a day of play: past it, a hole pays as a replay.
export const MAX_PLAYED = 400;
const PLAYED_KEY = /^[0-9a-z]{1,7}$/;
const EQUIP_FINISH = ["car_paint", "car_decal", "car_trim"];
export const DEFAULT_COSMETICS = ["skin-classic", "trail-mint", "cel-fanfare"];
// `ace_party` is empty ("none") until the player has one: the first ace earns one (docs/economy.md, section 15.3).
export const DEFAULT_EQUIP = Object.freeze({ ball_skin: "skin-classic", trail: "trail-mint", celebration: "cel-fanfare", ace_party: "" });

const MAX_DEVICES = 200;
const MAX_DAYS = 400;
const MAX_RESULTS = 150;
// Holes left unfinished and marked on the card (`markCard`): the newest this many are kept, like results.
const MAX_MARKS = 60;
// A marked score can run past a result's 50: a player who kept going deserves the true number.
const MAX_MARK = 99;
const MARK_MODES = new Set(["daily", "weekly", "remix", "duel", "custom", "quick", "world"]);
const MAX_CHALLENGES = 60;
const MAX_WEEKLY = 30;
const MAX_LAYOUTS = 200;
const MAX_ACES = 60;
const MAX_ACE_PROVINCES = 64;
export const MAX_LETTERS = 20;
export const MAX_LETTERS_A_DAY = 3;
export const MAX_LETTER_CHARS = 500;
export const LETTER_KINDS = ["bug", "idea", "hole", "thanks"];
const ID = /^[A-Za-z0-9_-]{1,64}$/;
// A citizen's Polyfork id ("villager-40255c"), in the shape of any Polyfork asset id (`ASSET_ID` in src/game/polyfork.js),
// so a citizen the owner approves on the desk is always kept. Only the shape is checked here (the save is pure and never
// imports the 3D side); a screen shows its stand-in for an id it does not know.
const CITIZEN = /^[a-z0-9][a-z0-9-]{2,99}$/;
const cleanCitizen = (value) => (typeof value === "string" && CITIZEN.test(value) ? value : "");
const SEED = /^[A-Za-z0-9:_@.-]{1,100}$/;
// What the Gazette last reported: a plaque's key, then `#` and when it was aced (aceNewsId).
const READ = /^[A-Za-z0-9:_@.-]{1,100}(#\d{1,16})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STAMP_IDS = new Set(ACHIEVEMENT_RULES.map((rule) => rule.id));
const RESULT_MODES = new Set(["daily", "weekly", "remix", "duel", "custom"]);
const ACE_MODES = new Set(["daily", "weekly", "remix", "duel", "custom", "world", "entry", "testpack", "quick"]);
// A hole's title as the generator, the builder or the entry hole spells it: letters, digits, spaces and a
// little punctuation. Anything else is not kept (the plaque then says only where and when).
const TITLE = /^[A-Za-z0-9\u00C0-\u00FF ,.'&!?:()-]{1,48}$/;
const POI = /^[a-z0-9-]{1,80}:\d{1,2}$/;
// Exact shapes, not just safe characters: a player can write anything into their own save, and these end up in text
// the owner pastes into a coding agent, so no free words may get through.
export const LETTER_SCREEN = /^(town|play:[a-z]{1,12})$/;
export const LETTER_BROWSER = /^(Unknown|Chrome|Edge|Opera|Samsung|Firefox|Safari)( \d{1,4})?( on (Android|iOS|Windows|Mac|Linux))?$/;
const LETTER_GRAPHICS = ["auto", "smooth", "detailed"];

const TELEMETRY = ["plays", "finished", "strokes", "over_par", "robot", "robot_n", "seconds", "water", "resets"];
const FEEDBACK = ["too_easy", "about_right", "too_hard", "replay_yes", "replay_no"];

const count = (value) => Math.max(0, Math.min(MAX_COUNT, Math.floor(Number(value) || 0)));
const decimal = (value) => Math.max(-MAX_COUNT, Math.min(MAX_COUNT, Math.round((Number(value) || 0) * 100) / 100));
const time = (value) => Math.max(0, Math.min(8.64e15, Math.floor(Number(value) || 0)));
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function isValidDay(day) {
  if (typeof day !== "string" || !DAY.test(day)) return false;
  const ms = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === day;
}

export { dayKey, daysBetween };

export function newDeviceId() {
  try {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "");
  } catch {
    // Fall through.
  }
  return `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
}

// The format a save says it was written in: never below this build's own, so a save from before formats existed reads as
// this one.
const formatOf = (raw) => Math.max(SAVE_FORMAT, Math.min(MAX_FORMAT, count(raw?.format)));

// Whether a save was written by a newer format of the game than this one. Such a save is only ever read, never written.
export function isNewerSave(raw) {
  return isObject(raw) && formatOf(raw) > SAVE_FORMAT;
}

export function emptySave(device = newDeviceId()) {
  return {
    v: SAVE_VERSION,
    format: SAVE_FORMAT,
    device,
    owner: "",
    name: null,
    name_at: 0,
    equip: { ...DEFAULT_EQUIP },
    equip_at: 0,
    citizen: "",
    citizen_at: 0,
    devices: {},
    days: [],
    best_streak: 0,
    stamps: [],
    weekly_seeds: [],
    remix: {},
    results: {},
    marks: {},
    ghosts: {},
    challenges: {},
    aces: [],
    ace_provinces: [],
    gazette_read: "",
    letters: [],
    purchases: [],
    refunds: [],
    forgiven: [],
    first_ace: null,
    claimed: {},
    claim_days: {},
  };
}

function emptyBlock() {
  const block = { seq: 0, max_strokes: 0, telemetry: {}, feedback: {}, spent: 0, gained: {}, used: {}, charges: {}, bought: {}, played: { day: "", keys: [] } };
  for (const key of COUNTERS) block[key] = 0;
  return block;
}

function cleanBlock(raw) {
  const block = emptyBlock();
  if (!isObject(raw)) return block;
  block.seq = count(raw.seq);
  for (const key of COUNTERS) block[key] = count(raw[key]);
  block.max_strokes = Math.min(50, count(raw.max_strokes));
  // The economy's counters (docs/economy.md, section 6.2): coins spent on things bought more than once, and Catalogue
  // things gained and used. `charges` is reserved for Ministry Permits' per-day charges.
  block.spent = count(raw.spent);
  block.gained = cleanCounts(raw.gained);
  block.used = cleanCounts(raw.used);
  block.charges = cleanCounts(raw.charges);
  block.bought = cleanBought(raw.bought);
  block.played = cleanPlayed(raw.played);
  const telemetry = isObject(raw.telemetry) ? raw.telemetry : {};
  for (const key of Object.keys(telemetry).filter((k) => SEED.test(k) && isObject(telemetry[k])).sort().slice(0, MAX_LAYOUTS)) {
    const row = telemetry[key];
    const clean = {};
    for (const field of TELEMETRY) clean[field] = field === "over_par" || field === "robot" || field === "seconds" ? decimal(row[field]) : count(row[field]);
    block.telemetry[key] = clean;
  }
  const feedback = isObject(raw.feedback) ? raw.feedback : {};
  for (const key of Object.keys(feedback).filter((k) => SEED.test(k) && isObject(feedback[k])).sort().slice(0, MAX_LAYOUTS)) {
    const row = feedback[key];
    const clean = {};
    for (const field of FEEDBACK) clean[field] = count(row[field]);
    block.feedback[key] = clean;
  }
  return block;
}

// The day and the holes finished on it, on one device. One day only: the device starts the list again the next day it
// plays (`recordRound`). Cleaning cannot know today, so a device that never plays again keeps its last list; a list
// from another day is never read.
function cleanPlayed(raw) {
  if (!isObject(raw) || typeof raw.day !== "string" || !DAY.test(raw.day) || !Array.isArray(raw.keys)) return { day: "", keys: [] };
  const keys = [...new Set(raw.keys.filter((key) => typeof key === "string" && PLAYED_KEY.test(key)))].sort().slice(0, MAX_PLAYED);
  return { day: raw.day, keys };
}

// A hole's key in that list. The seed names the hole in every mode (a challenge link to today's hole is today's hole).
export const playedKey = (seed) => hashString(String(seed)).toString(36);

// Why finishing this hole now would be a replay, or null when it pays in full:
//   "played"  some device of this player's has finished it today. Every block in the save is read, not only this
//             device's: signing out and in, or deleting and restoring, gives a device a new block, and the old one
//             still says what was played. A second device counts too, once the two have met.
//   "full"    this device's list for today is full (MAX_PLAYED), so nothing more can be told apart.
export function replayReason(save, seed, now = Date.now()) {
  const today = dayKey(now);
  const key = playedKey(seed);
  const blocks = isObject(save?.devices) ? save.devices : {};
  for (const block of Object.values(blocks)) {
    const played = cleanPlayed(block?.played);
    if (played.day === today && played.keys.includes(key)) return "played";
  }
  const own = cleanPlayed(blocks[save?.device]?.played);
  // A round dated before the newest day this device has played on (a tab left open from yesterday, a clock moved back)
  // is a replay: its own day's list is gone, and must not read as an empty one that pays in full (fix review of
  // 2026-11-25).
  if (own.day && own.day > today) return "behind";
  return own.day === today && own.keys.length >= MAX_PLAYED ? "full" : null;
}
export const isReplay = (save, seed, now = Date.now()) => replayReason(save, seed, now) !== null;

function cleanCounts(raw) {
  const out = {};
  if (!isObject(raw)) return out;
  for (const key of Object.keys(raw).filter((k) => CLAIM_KEY.test(k)).sort().slice(0, MAX_HELD_IDS)) {
    const n = count(raw[key]);
    if (n > 0) out[key] = n;
  }
  return out;
}

// Furnishings and seed packets bought on this device and kept, by shop piece id: `{ "<id>": copies }` (format 10). Whole counts from 1 to
// MAX_BOUGHT, ids of the shop's shape only, in id order. Checked by shape, never against the Catalogue, so a build with
// an older list keeps what a newer one sold. Merged with the rest of the block (the higher `seq` is the newer copy), so
// an Undo on the device that bought it is never brought back by an older copy.
function cleanBought(raw) {
  const out = {};
  if (!isObject(raw)) return out;
  for (const key of Object.keys(raw)
    .filter((k) => BOUGHT_ID.test(k))
    .sort()
    .slice(0, MAX_HELD_IDS)) {
    const n = Math.min(MAX_BOUGHT, count(raw[key]));
    if (n > 0) out[key] = n;
  }
  return out;
}

// One-time purchases, `{ key, price, at }`, one entry per key and time (docs/economy.md, section 6.2). Checked by shape,
// never against the Catalogue, so a build with an older list keeps what a newer one sold.
function cleanPurchases(list) {
  const byEntry = new Map();
  for (const row of Array.isArray(list) ? list : []) {
    if (!isObject(row) || typeof row.key !== "string" || !PURCHASE_KEY.test(row.key)) continue;
    const at = time(row.at);
    const price = Math.min(MAX_PRICE, count(row.price));
    const id = `${row.key}@${at}`;
    const had = byEntry.get(id);
    if (!had || price < had.price) byEntry.set(id, { key: row.key, price, at });
  }
  return [...byEntry.values()].sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).slice(-MAX_PURCHASES);
}

// Entries marked `<key>@<at>`: refunds, and purchases forgiven after an overspend. Kept newest by time when capped.
function cleanRefunds(list) {
  const out = new Set();
  for (const id of Array.isArray(list) ? list : []) if (typeof id === "string" && REFUND_KEY.test(id)) out.add(id);
  const at = (id) => Number(REFUND_KEY.exec(id)[2]);
  return [...out].sort((a, b) => at(a) - at(b) || (a < b ? -1 : a > b ? 1 : 0)).slice(-MAX_REFUNDS);
}

// One-off rewards with what they paid; on a clash the lower amount.
function cleanClaimed(raw, into = {}) {
  for (const key of Object.keys(isObject(raw) ? raw : {}).filter((k) => CLAIM_KEY.test(k))) {
    const coins = Math.min(MAX_CLAIM, count(raw[key]));
    into[key] = key in into ? Math.min(into[key], coins) : coins;
  }
  // Always in key order, so two copies merged either way round are the same save.
  const keys = Object.keys(into).sort();
  return Object.fromEntries(keys.slice(-MAX_CLAIMED).map((k) => [k, into[k]]));
}

// The Ace Party chosen after the first ace (docs/economy.md, section 15.3): { id, at }, or null.
function cleanFirstAce(raw) {
  // Only one of the three on offer: anything else is dropped, so a junk choice can never block the real one.
  if (!isObject(raw) || typeof raw.id !== "string" || !FIRST_ACE_PARTIES.includes(raw.id)) return null;
  return { id: raw.id, at: time(raw.at) };
}

// Once-a-day rewards: one row per source and month, 31 slots, 0 where nothing was claimed. Merged slot by slot, so any
// order of devices gives the same answer with no clock (docs/economy.md, section 6.2).
function cleanClaimDays(raw) {
  const out = {};
  const monthOf = (k) => k.slice(k.lastIndexOf(":") + 1);
  const keys = Object.keys(isObject(raw) ? raw : {})
    .filter((k) => CLAIM_ROW.test(k) && Array.isArray(raw[k]))
    .sort((a, b) => (monthOf(a) < monthOf(b) ? -1 : monthOf(a) > monthOf(b) ? 1 : a < b ? -1 : a > b ? 1 : 0))
    .slice(-MAX_CLAIM_ROWS)
    .sort();
  for (const key of keys) {
    const row = Array.from({ length: 31 }, (_, i) => Math.min(MAX_CLAIM, count(raw[key][i])));
    if (row.some((n) => n > 0)) out[key] = row;
  }
  return out;
}

function mergeClaimDays(a, b) {
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key];
    const y = b[key];
    out[key] = !x || !y ? [...(x || y)] : x.map((n, i) => (n && y[i] ? Math.min(n, y[i]) : n || y[i]));
  }
  return cleanClaimDays(out);
}

function cleanDevices(raw) {
  const entries = [];
  for (const [id, block] of Object.entries(isObject(raw) ? raw : {})) {
    if (!ID.test(id)) continue;
    entries.push([id, cleanBlock(block)]);
  }
  // A block that has spent or holds things is kept as surely as one that has played: dropping it would give coins back.
  const weight = (block) => block.holes + block.spent + Object.keys(block.gained).length + Object.keys(block.bought).length;
  entries.sort((a, b) => weight(b[1]) - weight(a[1]) || b[1].seq - a[1].seq || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return Object.fromEntries(entries.slice(0, MAX_DEVICES));
}

function cleanEquip(raw) {
  const out = { ...DEFAULT_EQUIP };
  if (!isObject(raw)) return out;
  for (const slot of Object.keys(DEFAULT_EQUIP)) {
    if (typeof raw[slot] === "string" && (ID.test(raw[slot]) || (slot === "ace_party" && raw[slot] === ""))) out[slot] = raw[slot];
  }
  // The car's Finish (stage 2): kept from the start so an older build never drops it.
  for (const slot of EQUIP_FINISH) {
    if (typeof raw[slot] === "string" && ID.test(raw[slot])) out[slot] = raw[slot];
  }
  return out;
}

function sortedDays(list) {
  return [...new Set(list.filter(isValidDay))].sort().slice(-MAX_DAYS);
}

// Marks on the card (`markCard`), cleaned: a hole's seed to `{ left, par, day, mode }`, newest kept. A hole with a
// finished result has no mark: the round that went in replaced it.
function cleanMarks(raw, results = {}) {
  const marks = {};
  for (const [seed, row] of Object.entries(isObject(raw) ? raw : {})) {
    if (!SEED.test(seed) || !isObject(row) || results[seed]?.best) continue;
    const left = count(row.left);
    if (left < 1 || left > MAX_MARK || !isValidDay(row.day) || !MARK_MODES.has(row.mode)) continue;
    marks[seed] = { left, par: Math.max(1, Math.min(10, count(row.par) || 3)), day: row.day, mode: row.mode };
  }
  const entries = Object.entries(marks);
  if (entries.length <= MAX_MARKS) return marks;
  entries.sort((a, b) => (a[1].day < b[1].day ? 1 : a[1].day > b[1].day ? -1 : a[0] < b[0] ? -1 : 1));
  return Object.fromEntries(entries.slice(0, MAX_MARKS));
}

function newestResults(results) {
  const entries = Object.entries(results);
  if (entries.length <= MAX_RESULTS) return results;
  entries.sort((a, b) => (a[1].day < b[1].day ? 1 : a[1].day > b[1].day ? -1 : a[0] < b[0] ? -1 : 1));
  return Object.fromEntries(entries.slice(0, MAX_RESULTS));
}

// The Hall of Aces: one plaque per hole aced, newest first. `key` is the hole's seed; `day` the day of the
// first ace on it. Where it came from (`mode`, and a world hole's `poi` and `tier`) is what lets a plaque
// replay it.
const aceOrder = (x, y) => (x.day < y.day ? 1 : x.day > y.day ? -1 : x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
const aceKeep = (x, y) => Number(x.mode === "quick") - Number(y.mode === "quick") || aceOrder(x, y);

function cleanAce(row) {
  if (!isObject(row) || typeof row.key !== "string" || !SEED.test(row.key) || !isValidDay(row.day) || !ACE_MODES.has(row.mode)) return null;
  const out = { key: row.key, mode: row.mode, day: row.day, par: Math.max(1, Math.min(10, count(row.par) || 3)) };
  // When this hole was last aced (ms): the Gazette's news is the newest ace, which `day` (the first) cannot tell.
  if (Number.isFinite(row.at) && row.at > 0 && row.at < 8.64e15) out.at = Math.floor(row.at);
  if (typeof row.title === "string" && TITLE.test(row.title)) out.title = row.title;
  if (typeof row.province === "string" && ID.test(row.province)) out.province = row.province;
  if (row.mode === "world" && typeof row.poi === "string" && POI.test(row.poi)) {
    out.poi = row.poi;
    out.tier = Math.max(1, Math.min(3, count(row.tier) || 1));
  }
  return out;
}

function cleanAces(list) {
  const byKey = new Map();
  for (const raw of Array.isArray(list) ? list : []) {
    const row = cleanAce(raw);
    if (!row) continue;
    const had = byKey.get(row.key);
    // The same hole aced twice keeps one plaque, dated by the first time; the fuller record wins a tie. Its `at` is
    // always the latest ace's, whichever record wins.
    const at = Math.max(had?.at || 0, row.at || 0);
    const kept = !had || row.day < had.day || (row.day === had.day && JSON.stringify({ ...row, at: 0 }) > JSON.stringify({ ...had, at: 0 })) ? row : had;
    byKey.set(row.key, at ? { ...kept, at } : kept);
  }
  // Shown newest first, kept by rank: when there are more plaques than the Hall holds, quick-play ones go first (the
  // oldest of them first), then the oldest of the rest. Quick play is endless and a pastime; however many holes in one
  // it gives, it never takes down a daily's plaque or a province's first ace.
  return [...byKey.values()].sort(aceKeep).slice(0, MAX_ACES).sort(aceOrder);
}

function cleanAceProvinces(list) {
  return [...new Set((Array.isArray(list) ? list : []).filter((id) => typeof id === "string" && ID.test(id)))].sort().slice(0, MAX_ACE_PROVINCES);
}

// A letter's words, as they are kept: plain text on one line, no emoji, no control characters, bounded. One
// line, so a letter pasted anywhere (the desk's Builder month brief) cannot pass itself off as a heading or a new item.
export function cleanLetterText(value) {
  if (typeof value !== "string") return "";
  const text = stripEmoji(value).replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim();
  return [...text].slice(0, MAX_LETTER_CHARS).join("").trimEnd();
}

// A request to close this sign-in: only ever the day it was asked. Who is asking comes from the platform's own
// record of who owns the row (src/lib/desk.js), never from anything in here.
function cleanClosing(raw) {
  return isObject(raw) && isValidDay(raw.day) ? { day: raw.day } : null;
}

export const withClosing = (save, now = Date.now()) => ({ ...save, closing: { day: dayKey(now) } });

// What a bug letter says about where it was written. Nothing personal: never a name, an id or a full user agent.
function cleanLetterContext(raw) {
  if (!isObject(raw)) return null;
  const out = {};
  if (typeof raw.screen === "string" && LETTER_SCREEN.test(raw.screen)) out.screen = raw.screen;
  if (Number.isInteger(raw.version) && raw.version >= 0 && raw.version < 10000) out.version = raw.version;
  if (LETTER_GRAPHICS.includes(raw.graphics)) out.graphics = raw.graphics;
  if (typeof raw.browser === "string" && LETTER_BROWSER.test(raw.browser)) out.browser = raw.browser;
  return Object.keys(out).length ? out : null;
}

// One letter: { id, kind, text, day, at, context? (a bug), layout? (a hole) }, or null.
export function cleanLetter(row) {
  if (!isObject(row) || typeof row.id !== "string" || !ID.test(row.id) || !LETTER_KINDS.includes(row.kind) || !isValidDay(row.day)) return null;
  const text = cleanLetterText(row.text);
  if (!text) return null;
  const out = { id: row.id, kind: row.kind, text, day: row.day, at: time(row.at) };
  const context = row.kind === "bug" ? cleanLetterContext(row.context) : null;
  if (context) out.context = context;
  if (row.kind === "hole" && typeof row.layout === "string" && SEED.test(row.layout)) out.layout = row.layout;
  return out;
}

const letterOrder = (x, y) => y.at - x.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

// By id, newest first, bounded. The same id twice keeps one, whichever sorts last, so merging is order-free.
function cleanLetters(list) {
  const byId = new Map();
  for (const raw of Array.isArray(list) ? list : []) {
    const row = cleanLetter(raw);
    if (!row) continue;
    const had = byId.get(row.id);
    if (!had || JSON.stringify(row) > JSON.stringify(had)) byId.set(row.id, row);
  }
  return [...byId.values()].sort(letterOrder).slice(0, MAX_LETTERS);
}

// Whatever arrives (storage, an account, a file someone sent), as a save: unknown fields dropped, every
// number clamped, every list bounded. Never throws.
const challengeKey = (seed, from) => `${seed}|${from.join("-")}`;

// A challenge's dispensations (Ministry Permits, docs/design/m3a-ground.md 2.5): how many changed the sender's card,
// 1 to 9; 0 or anything else is left off. The lower target wins and brings its own `d`; at the same target the
// lower `d` (the cleaner card) wins, so a join is the same whichever copy comes first.
const DISP = (value) => (Number.isInteger(value) && value >= 1 && value <= 9 ? value : 0);
const withDisp = (row, d) => (d ? { ...row, d } : row);
// Which version of the holes a challenge's target was set on (`v`): kept only when it is not the launch version, so a
// row from before versions were kept reads as the launch version (owner, 2026-11-22: an older version's challenge
// opens as a rebuilt course, its target never held to).
// No higher than this build's own version: a made-up `v=999` would otherwise outrank every real challenge (adversarial
// review, finding 8).
const CHALLENGE_V = (v) => (Number.isInteger(v) && v > LAUNCH_VERSION && v <= GENERATOR_VERSION ? v : 0);
const withV = (row, v) => (v ? { ...row, v } : row);
const versionOf = (row) => row.v || LAUNCH_VERSION;
function betterChallenge(x, y) {
  // Targets on different versions were set on different holes: the newer version's row wins outright.
  if (versionOf(x) !== versionOf(y)) {
    const newer = versionOf(y) > versionOf(x) ? y : x;
    return withV(withDisp({ seed: newer.seed, from: [...newer.from], target: newer.target, day: newer.day }, newer.d || 0), newer.v || 0);
  }
  const day = x.day <= y.day ? x.day : y.day;
  const pick = y.target < x.target || (y.target === x.target && (y.d || 0) < (x.d || 0)) ? y : x;
  return withV(withDisp({ seed: pick.seed, from: [...pick.from], target: pick.target, day }, pick.d || 0), pick.v || 0);
}

function cleanChallenges(raw) {
  const out = {};
  for (const row of Object.values(isObject(raw) ? raw : {})) {
    if (!isObject(row) || typeof row.seed !== "string" || !SEED.test(row.seed) || !isNameParts(row.from) || !isValidDay(row.day)) continue;
    const target = count(row.target);
    if (target < 1 || target > 50) continue;
    const key = challengeKey(row.seed, row.from);
    const prev = out[key];
    const clean = withV(withDisp({ seed: row.seed, from: [...row.from], target, day: row.day }, DISP(row.d)), CHALLENGE_V(row.v));
    out[key] = prev ? betterChallenge(prev, clean) : clean;
  }
  const entries = Object.entries(out);
  if (entries.length <= MAX_CHALLENGES) return out;
  entries.sort((a, b) => (a[1].day < b[1].day ? 1 : a[1].day > b[1].day ? -1 : a[0] < b[0] ? -1 : 1));
  return Object.fromEntries(entries.slice(0, MAX_CHALLENGES));
}

export function sanitizeSave(raw, fallbackDevice) {
  const out = emptySave(fallbackDevice || newDeviceId());
  if (!isObject(raw)) return out;
  out.format = formatOf(raw);
  if (typeof raw.device === "string" && ID.test(raw.device)) out.device = raw.device;
  if (typeof raw.owner === "string" && ID.test(raw.owner)) out.owner = raw.owner;
  if (isNameParts(raw.name)) out.name = [...raw.name];
  out.name_at = time(raw.name_at);
  out.equip = cleanEquip(raw.equip);
  out.equip_at = time(raw.equip_at);
  out.citizen = cleanCitizen(raw.citizen);
  out.citizen_at = out.citizen ? time(raw.citizen_at) : 0;
  out.devices = cleanDevices(raw.devices);
  out.days = sortedDays(Array.isArray(raw.days) ? raw.days : []);
  out.best_streak = Math.min(100000, count(raw.best_streak));
  out.stamps = [...new Set((Array.isArray(raw.stamps) ? raw.stamps : []).filter((id) => STAMP_IDS.has(id)))].sort();
  out.weekly_seeds = [...new Set((Array.isArray(raw.weekly_seeds) ? raw.weekly_seeds : []).filter((s) => typeof s === "string" && SEED.test(s)))]
    .sort()
    .slice(-MAX_WEEKLY);
  for (const [mode, strokes] of Object.entries(isObject(raw.remix) ? raw.remix : {})) {
    const best = count(strokes);
    if (ID.test(mode) && best >= 1 && best <= 50 && Object.keys(out.remix).length < 50) out.remix[mode] = best;
  }
  const results = {};
  for (const [seed, row] of Object.entries(isObject(raw.results) ? raw.results : {})) {
    if (!SEED.test(seed) || !isObject(row)) continue;
    const best = count(row.best);
    if (best < 1 || best > 50 || !isValidDay(row.day)) continue;
    // `d`: the dispensations that changed the card that set this best (1 to 9; docs/design/m3a-ground.md 2.5).
    results[seed] = withDisp(
      {
        best,
        par: Math.max(1, Math.min(10, count(row.par) || 3)),
        day: row.day,
        mode: RESULT_MODES.has(row.mode) ? row.mode : "daily",
      },
      DISP(row.d)
    );
  }
  out.results = newestResults(results);
  out.marks = cleanMarks(raw.marks, out.results);
  out.ghosts = cleanGhosts(raw.ghosts);
  out.challenges = cleanChallenges(raw.challenges);
  out.aces = cleanAces(raw.aces);
  out.ace_provinces = cleanAceProvinces(raw.ace_provinces);
  // Every plaque's province counts, even one whose own record has since been capped away.
  out.ace_provinces = cleanAceProvinces([...out.ace_provinces, ...out.aces.map((row) => row.province).filter(Boolean)]);
  out.gazette_read = typeof raw.gazette_read === "string" && READ.test(raw.gazette_read) ? raw.gazette_read : "";
  out.letters = cleanLetters(raw.letters);
  out.purchases = cleanPurchases(raw.purchases);
  out.refunds = cleanRefunds(raw.refunds);
  out.forgiven = cleanRefunds(raw.forgiven);
  out.claimed = cleanClaimed(raw.claimed);
  out.first_ace = cleanFirstAce(raw.first_ace);
  out.claim_days = cleanClaimDays(raw.claim_days);
  const closing = cleanClosing(raw.closing);
  if (closing) out.closing = closing;
  if (isObject(raw.ministry)) {
    const ministry = sanitizeMinistry(raw.ministry);
    if (ministry) out.ministry = ministry;
  }
  return out;
}

// The more recently changed of two copies; on a tie, a played passport beats an unplayed default, then
// whichever sorts last, so merging is order-free.
const later = (a, b, at, field) => {
  if (time(a[at]) !== time(b[at])) return time(b[at]) > time(a[at]) ? b : a;
  if (time(a[at]) === 0 && hasProgress(a) !== hasProgress(b)) return hasProgress(b) ? b : a;
  return JSON.stringify(b[field]) > JSON.stringify(a[field]) ? b : a;
};

// Two copies of one player's save, as one. Same answer in either order; merging a save with itself, or
// merging twice, changes nothing. `a` decides which device and account the result belongs to.
export function mergeSaves(aRaw, bRaw) {
  const a = sanitizeSave(aRaw);
  const b = sanitizeSave(bRaw, a.device);
  const out = emptySave(a.device);
  out.format = Math.max(a.format, b.format);
  out.owner = a.owner || b.owner;

  const named = a.name && b.name ? later(a, b, "name_at", "name") : a.name ? a : b;
  out.name = named.name ? [...named.name] : null;
  out.name_at = Math.max(a.name_at, b.name_at);
  const dressed = later(a, b, "equip_at", "equip");
  out.equip = { ...dressed.equip };
  out.equip_at = Math.max(a.equip_at, b.equip_at);
  // The chosen citizen: the later choice, as the name. A copy that has never chosen never wins over one that has.
  const chose = a.citizen && b.citizen ? later(a, b, "citizen_at", "citizen") : a.citizen ? a : b;
  out.citizen = chose.citizen;
  out.citizen_at = chose.citizen ? chose.citizen_at : 0;

  const devices = {};
  for (const id of new Set([...Object.keys(a.devices), ...Object.keys(b.devices)])) {
    const x = a.devices[id];
    const y = b.devices[id];
    // Only one device writes a block, so the higher seq is simply the newer copy of it. A tie is the same
    // copy; if it somehow is not, the larger one is kept, so the order of merging still does not matter.
    if (!x || !y) devices[id] = cleanBlock(x || y);
    else if (x.seq !== y.seq) devices[id] = cleanBlock(x.seq > y.seq ? x : y);
    else devices[id] = cleanBlock(JSON.stringify(x) >= JSON.stringify(y) ? x : y);
  }
  out.devices = cleanDevices(devices);

  out.days = sortedDays([...a.days, ...b.days]);
  out.best_streak = Math.max(a.best_streak, b.best_streak);
  out.stamps = [...new Set([...a.stamps, ...b.stamps])].sort();
  out.weekly_seeds = [...new Set([...a.weekly_seeds, ...b.weekly_seeds])].sort().slice(-MAX_WEEKLY);
  for (const mode of new Set([...Object.keys(a.remix), ...Object.keys(b.remix)])) {
    out.remix[mode] = Math.min(a.remix[mode] || 50, b.remix[mode] || 50);
  }
  const results = {};
  for (const seed of new Set([...Object.keys(a.results), ...Object.keys(b.results)])) {
    const x = a.results[seed];
    const y = b.results[seed];
    if (!x || !y) {
      results[seed] = { ...(x || y) };
      continue;
    }
    // The lower best wins with its own `d`; at the same best the cleaner card (the lower `d`) wins, then the same
    // tie-break as before.
    const dx = x.d || 0;
    const dy = y.d || 0;
    const better = x.best !== y.best ? (x.best < y.best ? x : y) : dx !== dy ? (dx < dy ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y;
    results[seed] = withDisp({ best: better.best, par: better.par, day: x.day <= y.day ? x.day : y.day, mode: better.mode }, better.d || 0);
  }
  out.results = newestResults(results);
  // A mark is the score to beat: the lower of two marks, and none once either copy has finished the hole.
  const marks = { ...a.marks };
  for (const [seed, y] of Object.entries(b.marks || {})) {
    const x = marks[seed];
    marks[seed] = x ? { ...(x.left <= y.left ? x : y), day: x.day <= y.day ? x.day : y.day } : y;
  }
  out.marks = cleanMarks(marks, out.results);
  out.ghosts = mergeGhosts(a.ghosts, b.ghosts);
  const challenges = { ...a.challenges };
  for (const [key, y] of Object.entries(b.challenges)) {
    const x = challenges[key];
    challenges[key] = x ? betterChallenge(x, y) : y;
  }
  out.challenges = cleanChallenges(challenges);
  out.aces = cleanAces([...a.aces, ...b.aces]);
  out.ace_provinces = cleanAceProvinces([...a.ace_provinces, ...b.ace_provinces, ...out.aces.map((row) => row.province).filter(Boolean)]);
  // The Gazette has been read up to whichever copy read the newer ace (by its time; a read of an older ace on the same
  // hole counts for less). An even tie keeps the one aceOrder puts first.
  const when = (id) => {
    const row = out.aces.find((plaque) => aceNewsId(plaque) === id) || out.aces.find((plaque) => plaque.key === id);
    return !row ? -1 : aceNewsId(row) === id ? aceTime(row) : aceTime({ day: row.day });
  };
  const reads = [a.gazette_read, b.gazette_read].filter(Boolean);
  out.gazette_read = reads.sort((x, y) => when(x) - when(y) || (x < y ? 1 : x > y ? -1 : 0)).pop() || "";
  out.letters = cleanLetters([...a.letters, ...b.letters]);
  out.purchases = cleanPurchases([...a.purchases, ...b.purchases]);
  out.refunds = cleanRefunds([...a.refunds, ...b.refunds]);
  out.forgiven = cleanRefunds([...a.forgiven, ...b.forgiven]);
  out.claimed = cleanClaimed(b.claimed, cleanClaimed(a.claimed));
  // One choice per player: the first made, by time, then by id, so any order of devices agrees.
  const firsts = [cleanFirstAce(a.first_ace), cleanFirstAce(b.first_ace)].filter(Boolean).sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  out.first_ace = firsts[0] || null;
  out.claim_days = mergeClaimDays(a.claim_days, b.claim_days);
  const closing = a.closing && b.closing ? (a.closing.day <= b.closing.day ? a.closing : b.closing) : a.closing || b.closing;
  if (closing) out.closing = closing;
  else delete out.closing;
  const ministry = mergeMinistry(a.ministry ?? null, b.ministry ?? null);
  if (ministry) out.ministry = ministry;
  else delete out.ministry;
  return out;
}

// --- Reading a save -------------------------------------------------------------------------------------

// The save's totals and streak are counted with everything else a player has done (src/lib/player-stats.js).
export { freezesEarned, streakFor, totals };

// Stamps the save has earned and not yet been given. Stamps are never taken away.
export function withStamps(save, today = dayKey()) {
  const have = new Set(save.stamps);
  let stamps = save.stamps;
  const earned = [];
  // Twice: a stamp's freeze can keep a streak alive that earns the next stamp.
  for (let pass = 0; pass < 2; pass++) {
    const stats = playerStats({ save: { ...save, stamps }, today });
    for (const rule of ACHIEVEMENT_RULES) {
      if (have.has(rule.id)) continue;
      if (ruleStatus(rule.unlock, stats).open) {
        have.add(rule.id);
        earned.push(rule.id);
      }
    }
    stamps = [...have].sort();
  }
  return { save: earned.length ? { ...save, stamps } : save, earned };
}

// The cosmetics the stamps held have earned: those issued on arrival, each stamp's reward, and any with its own
// rule (src/lib/game-data/cosmetics.js), judged on how many stamps are held.
export function unlockedCosmetics(stamps) {
  const out = new Set(DEFAULT_COSMETICS);
  for (const rule of ACHIEVEMENT_RULES) if (stamps.includes(rule.id) && rule.rewardCosmeticId) out.add(rule.rewardCosmeticId);
  for (const item of COSMETICS_CATALOG) if (item.unlock && ruleStatus(item.unlock, { stamps: stamps.length }).open) out.add(item.id);
  return [...out];
}

// Pieces redeemed at the Pro Shop and kept: bought and not undone. Only shop pieces count, so a purchase entry can never
// stand in for a ball that is earned or won. Newest first.
const SHOP_IDS = new Set(allShopPieces().map((piece) => piece.id));
export function redeemedPieces(save) {
  const refunded = new Set(save.refunds || []);
  const out = new Map();
  for (const row of save.purchases || []) {
    if (!SHOP_IDS.has(row.key) || refunded.has(`${row.key}@${row.at}`)) continue;
    if (!out.has(row.key) || row.at < out.get(row.key)) out.set(row.key, row.at);
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([key, at]) => ({ key, at }));
}

// The save as the screens read it, with the names they have always used. `champions` is the balls won at
// championships, with their best finish ({ "<ball id>": "silver" | "gold" | "holo" }): those live in the world
// progress (src/lib/world-progress.js, championFinishes), not in the save, and are owned all the same.
// `balls`: the lost balls returned (src/lib/lost-balls.js), for the lost-and-found pieces held (BALL_PRIZES).
export function playerView(save, today = dayKey(), champions = {}, balls = 0) {
  const stats = playerStats({ save, today });
  const redeemed = redeemedPieces(save);
  // Honoured only with an ace in the save, as withFirstAce asks: a hand-made choice without one gives nothing.
  const firstAce = stats.aces > 0 && save.first_ace && FIRST_ACE_PARTIES.includes(save.first_ace.id) ? save.first_ace.id : null;
  // Prizes won (the car show's decals, src/economy/prizes.js), never bought: a month's decal is held once its show's
  // First Prize claim is filed (`show_2` on the show's Saturday, a day that has come), which every device's join keeps
  // once (review S-07).
  const won = SHOW_PRIZES.filter((piece) => {
    const sat = showWeekend(piece.month)?.sat;
    return Boolean(sat && sat <= dayKey() && dayClaimed(save, "show_2", sat));
  })
    .map((piece) => piece.id)
    .concat(ballPrizesAt(balls).map((piece) => piece.id))
    // The story's pieces (Volume Two's Marshal), held from their chapter's claim.
    .concat(storyPrizesIn(save.claimed).map((piece) => piece.id));
  const owned = [...unlockedCosmetics(save.stamps), ...Object.keys(champions || {}), ...redeemed.map((row) => row.key), ...(firstAce ? [firstAce] : []), ...won];
  const wearing = (slot) => (owned.includes(save.equip[slot]) ? save.equip[slot] : DEFAULT_EQUIP[slot]);
  return {
    name_parts: save.name,
    holes_played: stats.holes,
    aces: stats.aces,
    under_par_count: stats.underPar,
    obstacles_hit: stats.obstacles,
    max_strokes_single_hole: stats.maxStrokes,
    builder_actions: stats.builder,
    weekly_holes: stats.weekly,
    coins: stats.coins,
    current_streak: stats.streak,
    best_streak: Math.max(stats.bestStreak, save.best_streak),
    streak_freezes: stats.freezes,
    unlocked_achievements: save.stamps,
    unlocked_cosmetics: owned,
    // Shop pieces kept, newest first, with when each was first redeemed: the wardrobe's Redeemed shelf.
    redeemed,
    // Prize pieces won (the car show's decals), oldest first: the Garage hangs them on the decals' rail.
    won,
    equipped_ball_skin: wearing("ball_skin"),
    // The band a championship ball wears: how it was won.
    equipped_ball_finish: (champions || {})[wearing("ball_skin")] || null,
    equipped_trail: wearing("trail"),
    equipped_celebration: wearing("celebration"),
    // An Ace Party, or "" for none.
    // Taken off on purpose (""), it stays off; one not owned (another device's choice that lost the merge) falls back to
    // the first ace's.
    equipped_ace_party: save.equip.ace_party === "" ? "" : owned.includes(save.equip.ace_party) ? save.equip.ace_party : firstAce || "",
    first_ace: firstAce,
    // The car's paint (stage 2): a paint piece the player holds, or "" for the car's own colours.
    equipped_car_paint: typeof save.equip.car_paint === "string" && owned.includes(save.equip.car_paint) ? save.equip.car_paint : "",
    // Its decal and trim (from FINISH_OPENS): pieces the player holds, or "" for none.
    equipped_car_decal: typeof save.equip.car_decal === "string" && owned.includes(save.equip.car_decal) ? save.equip.car_decal : "",
    equipped_car_trim: typeof save.equip.car_trim === "string" && owned.includes(save.equip.car_trim) ? save.equip.car_trim : "",
    // The first ace has happened and its Ace Party is still to be chosen (and one of the three is still not held).
    first_ace_due: !firstAce && stats.aces > 0 && FIRST_ACE_PARTIES.some((id) => !redeemed.some((row) => row.key === id)),
    weekly_completed_seeds: save.weekly_seeds,
    remix_bests: save.remix,
    results: save.results,
    // The days played (sorted): the first of them says whether a player is new (the first round, src/lib/first-round.js).
    days: save.days,
    marks: save.marks || {},
    challenges: Object.values(save.challenges).sort((x, y) => (x.day < y.day ? 1 : x.day > y.day ? -1 : x.target - y.target)),
    aces_log: save.aces,
    ace_provinces: save.ace_provinces,
  };
}

// When a plaque's hole was last aced, in ms: its `at`, or for a plaque from before `at` was kept, the start of its day.
function aceTime(row) {
  return row.at || Date.parse(`${row.day}T00:00:00Z`) || 0;
}

// What the Gazette remembers having reported: the hole and when it was last aced, so the same hole aced again is news.
export function aceNewsId(row) {
  return row ? (row.at ? `${row.key}#${row.at}` : row.key) : "";
}

// The newest ace of all: the hole aced most recently, not the Hall's first plaque (which is ordered by the first ace,
// then by name). The ace photo (src/lib/ace-photo.js) is kept for this one, so the front page must be this one too.
export function latestAce(save) {
  let latest = null;
  for (const row of save.aces || []) if (!latest || aceTime(row) > aceTime(latest)) latest = row;
  return latest;
}

// The newest ace, if the Gazette has not yet been read about it and it is recent enough to be news.
export function aceNews(save, today = dayKey(), days = 7) {
  const latest = aceFrontPage(save, today, days);
  return latest && aceNewsId(latest) !== save.gazette_read ? latest : null;
}

// The newest ace still on the Gazette's front page (read or not).
export function aceFrontPage(save, today = dayKey(), days = 7) {
  const latest = latestAce(save);
  return latest && daysBetween(dayKey(aceTime(latest)), today) < days ? latest : null;
}

// The Gazette has been read about the newest ace.
export function withGazetteRead(save) {
  const id = aceNewsId(latestAce(save));
  return id && save.gazette_read !== id ? { ...save, gazette_read: id } : save;
}

// Whether there is anything in a save worth keeping (a fresh guest has nothing). A chosen citizen counts as a chosen
// name does (owner, 2026-11-20: the citizen behaves as the name), so a guest who has only picked one is asked about at
// sign-in rather than folded straight into an account that has progress.
export function hasProgress(save) {
  return totals(save).holes > 0 || save.name_at > 0 || save.equip_at > 0 || save.citizen_at > 0;
}

// --- Changing a save ------------------------------------------------------------------------------------

function bump(save, change) {
  const block = cleanBlock(save.devices[save.device]);
  change(block);
  block.seq += 1;
  return { ...save, devices: { ...save.devices, [save.device]: block } };
}

// A finished hole. Returns the new save, the coins it paid, whether it was a replay, and any stamps it earned.
//   round = { mode, seed, strokes, par, obstaclesHit, remixId, coinMultiplier, ace? }
//   ace   = { title, province, poi, tier } for a hole in one: its plaque in the Hall of Aces
// A hole pays in full the first time the player finishes it on a UTC day, as far as this save knows; after that it is a
// replay and pays a token (docs/economy.md, decision 42). Everything else about a replay is counted as ever: the hole,
// the ace, the best. `repeat` is true for a replay, and `dayFull` when it is one only because today's list is full.
// A hole left unfinished (owner, 2026-11-14): nothing caps a hole, but a player who has had enough can mark the
// card with the strokes taken so far and come back to beat it. A mark earns nothing (no star, coin, stamp or day:
// those are for the ball going in), and it is not a result: the hole still reads as unplayed. The lower mark
// stands; a finished round on the hole (`recordRound`) clears it. Returns the save unchanged when there is nothing
// to mark (a finished hole, a mode without a card, fewer strokes than a mark needs).
export const MARK_AFTER_OVER_PAR = 2;
export function canMarkCard({ mode, practice, strokes, par }) {
  return !practice && MARK_MODES.has(mode === "friend" ? "duel" : mode) && count(strokes) >= Math.max(1, count(par)) + MARK_AFTER_OVER_PAR;
}
export function markCard(save, { mode, seed, strokes, par, practice = false }, now = Date.now()) {
  const left = Math.min(MAX_MARK, count(strokes));
  const cardMode = mode === "friend" ? "duel" : mode;
  if (!canMarkCard({ mode: cardMode, practice, strokes: left, par }) || !SEED.test(String(seed)) || save.results?.[seed]?.best) return save;
  const before = save.marks?.[seed];
  if (before && before.left <= left) return save;
  const mark = { left, par: Math.max(1, Math.min(10, count(par) || 3)), day: before?.day || dayKey(now), mode: cardMode };
  return { ...save, marks: cleanMarks({ ...(save.marks || {}), [seed]: mark }, save.results) };
}

export function recordRound(save, round, now = Date.now()) {
  const strokes = Math.max(1, Math.min(50, Math.floor(Number(round.strokes) || 1)));
  const par = Math.max(1, Math.min(10, Math.floor(Number(round.par) || 3)));
  if (round.mode === "draft") return { save, coins: 0, earned: [] };
  const today = dayKey(now);
  const reason = replayReason(save, round.seed, now);
  const repeat = reason !== null;
  // An ace is the card's (src/lib/round.js): told outright when the caller knows, else one stroke as ever.
  const aced = typeof round.aced === "boolean" ? round.aced : strokes === 1;
  const coins = coinsForResult(strokes, par, round.coinMultiplier, round.mode, repeat, aced);
  let next = bump(save, (block) => {
    // This device's own list gains the hole too when another device's list is what made it a replay, so the answer
    // does not depend on that block staying in the save.
    // A round dated before the list's day never takes the list back to its own day: today's list stays today's, so a
    // stale tab cannot wipe it and make every hole played today pay in full again (fix review of 2026-11-25).
    if (!(block.played.day > today)) {
      const played = block.played.day === today ? block.played.keys : [];
      const key = playedKey(round.seed);
      block.played = { day: today, keys: played.includes(key) || played.length >= MAX_PLAYED ? played : [...played, key].sort() };
    }
    block.holes += 1;
    if (aced) block.aces += 1;
    if (strokes <= par) block.under_par += 1;
    block.obstacles = Math.min(MAX_COUNT, block.obstacles + count(round.obstaclesHit));
    block.max_strokes = Math.max(block.max_strokes, strokes);
    if (round.mode === "weekly") block.weekly += 1;
    block.coins = Math.min(MAX_COUNT, block.coins + coins);
  });
  next.days = sortedDays([...next.days, today]);
  // The hole went in: whatever was marked on the card for it is replaced by the finished score.
  if (next.marks?.[round.seed]) {
    const { [round.seed]: _gone, ...rest } = next.marks;
    next.marks = rest;
  }
  if (round.mode === "weekly" && SEED.test(String(round.seed))) {
    next.weekly_seeds = [...new Set([...next.weekly_seeds, round.seed])].sort().slice(-MAX_WEEKLY);
  }
  if (round.mode === "remix" && round.remixId && ID.test(round.remixId)) {
    next.remix = { ...next.remix, [round.remixId]: Math.min(next.remix[round.remixId] || 50, strokes) };
  }
  const resultMode = round.mode === "friend" ? "duel" : round.mode;
  if (RESULT_MODES.has(resultMode) && SEED.test(String(round.seed))) {
    const before = next.results[round.seed];
    // The dispensations on this card go with the best only when this card sets it (or ties it more cleanly).
    const disp = DISP(Number(round.dispensed) || 0);
    const kept = !before || strokes < before.best ? disp : strokes === before.best ? Math.min(before.d || 0, disp) : before.d || 0;
    next.results = newestResults({
      ...next.results,
      [round.seed]: withDisp({ best: Math.min(before?.best || 50, strokes), par, day: before?.day || today, mode: resultMode }, kept),
    });
  }
  if (aced && SEED.test(String(round.seed))) {
    const plaque = cleanAce({ key: round.seed, mode: round.mode, day: today, par, ...(isObject(round.ace) ? round.ace : {}), at: now });
    if (plaque) {
      next.aces = cleanAces([plaque, ...next.aces]);
      if (plaque.province) next.ace_provinces = cleanAceProvinces([...next.ace_provinces, plaque.province]);
    }
  }
  const streak = streakFor(next.days, next.stamps, today);
  next.best_streak = Math.max(next.best_streak, streak.best);
  // The first hole of a UTC day pays the daily bonus once the shop is open (decision 9), in its day slot, so it pays
  // once however many devices play that day.
  let bonus = 0;
  if (shopIsOpen(today)) {
    const row = `daily:${today.slice(0, 7)}`;
    const slot = Number(today.slice(8, 10)) - 1;
    const slots = next.claim_days[row] || Array(31).fill(0);
    if (!slots[slot]) {
      bonus = ECONOMY_CONFIG.coinsDailyFirstPlay;
      next.claim_days = { ...next.claim_days, [row]: slots.map((n, i) => (i === slot ? bonus : n)) };
    }
  }
  const stamped = withStamps(next, today);
  return { save: stamped.save, coins, bonus, repeat, dayFull: reason === "full", earned: stamped.earned };
}

// A once-a-day source's coins for `day` ("YYYY-MM-DD"), in its day slot: written once, never raised or lowered after.
// Unchanged for a malformed source or day, a day slot already paid, or nothing to pay. Whether a source pays at all,
// and how much at most, is the wallet's (src/economy/wallet.js, DAILY_SOURCES).
export function withDayClaim(save, source, day, coins) {
  const amount = Math.min(MAX_CLAIM, count(coins));
  if (!/^[a-z][a-z0-9_]{0,30}$/.test(String(source)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(day)) || !amount) return save;
  const row = `${source}:${day.slice(0, 7)}`;
  const slot = Number(day.slice(8, 10)) - 1;
  if (slot < 0 || slot > 30) return save;
  const slots = save.claim_days?.[row] || Array(31).fill(0);
  if (slots[slot]) return save;
  return { ...save, claim_days: { ...(save.claim_days || {}), [row]: slots.map((n, i) => (i === slot ? amount : n)) } };
}

// Write day claims chosen from an earlier look at the save ([[source, day, coins]]), against the save as it is now:
// a slot taken meanwhile (another tab, a join) moves to the next free slot of its family (`families`: lists of
// sources, such as the three fish slots), or is dropped when none is free. Returns { save, paid }: what was written,
// for the screen to say. Call it inside updateSave.
export function withDayClaims(save, claims, families = []) {
  let next = save;
  const paid = [];
  for (const [source, day, coins] of claims) {
    const family = families.find((list) => list.includes(source));
    const slot = !dayClaimed(next, source, day) ? source : family?.find((other) => !dayClaimed(next, other, day)) || null;
    if (!slot) continue;
    const written = withDayClaim(next, slot, day, coins);
    if (written === next) continue;
    next = written;
    paid.push([slot, day, coins]);
  }
  return { save: next, paid };
}

// Whether a day claim has been taken (withDayClaim's slot is written).
export function dayClaimed(save, source, day) {
  return Boolean(save?.claim_days?.[`${source}:${String(day).slice(0, 7)}`]?.[Number(String(day).slice(8, 10)) - 1]);
}

// --- The economy (docs/economy.md, section 6.2) -----------------------------------------------------------------
// The save only records; whether a player can afford something is the wallet's (src/economy/wallet.js), asked first.

// A one-time purchase, kept with what it cost and when.
export function withPurchase(save, { key, price }, now = Date.now()) {
  if (typeof key !== "string" || !PURCHASE_KEY.test(key)) return save;
  return { ...save, purchases: cleanPurchases([...save.purchases, { key, price, at: time(now) }]) };
}

// Undo at the counter (decision 33): the entry is marked refunded, never removed, so a merge cannot bring it back.
export function withRefund(save, { key, at }) {
  if (!save.purchases.some((row) => row.key === key && row.at === at)) return save;
  return { ...save, refunds: cleanRefunds([...save.refunds, `${key}@${at}`]) };
}

// Purchases made free after devices overspent (decision 29), as `<key>@<at>`: decided once, by whichever device first
// sees the overspend, and kept by union, so later earnings never charge them again.
export function withForgiven(save, entries) {
  if (!entries?.length) return save;
  return { ...save, forgiven: cleanRefunds([...save.forgiven, ...entries]) };
}

// A one-off reward claimed, with what it paid (docs/economy.md, section 6.2). Once only: a key already claimed is left
// as it is, so a reward is never paid twice, on this device or after a merge.
export function withClaim(save, key, coins) {
  if (typeof key !== "string" || !CLAIM_KEY.test(key) || key in (save.claimed || {})) return save;
  return { ...save, claimed: cleanClaimed({ ...(save.claimed || {}), [key]: coins }) };
}

// Coins spent on something bought more than once, on this device.
export function withSpent(save, coins) {
  return bump(save, (block) => {
    block.spent = Math.min(MAX_COUNT, block.spent + count(coins));
  });
}

// Sharing a hole the player built.
export function recordBuilderAction(save, now = Date.now()) {
  return withStamps(
    bump(save, (block) => {
      block.builder += 1;
    }),
    dayKey(now)
  );
}

// What the hole generator learns from a round, folded into this device's block (one row per layout and
// generator version, never one per round). `play` = { key, finished, strokes, par, seconds, resets, water, robot }
export function recordPlay(save, play) {
  if (typeof play?.key !== "string" || !SEED.test(play.key)) return save;
  return bump(save, (block) => {
    if (!block.telemetry[play.key] && Object.keys(block.telemetry).length >= MAX_LAYOUTS) return;
    const row = block.telemetry[play.key] || Object.fromEntries(TELEMETRY.map((field) => [field, 0]));
    row.plays += 1;
    if (play.finished) {
      const strokes = Math.max(1, Math.min(50, count(play.strokes)));
      row.finished += 1;
      row.strokes += strokes;
      row.over_par = decimal(row.over_par + strokes - Math.max(1, Math.min(10, count(play.par) || 3)));
      row.seconds = decimal(row.seconds + Math.min(3600, Math.max(0, Number(play.seconds) || 0)));
      row.water += Math.min(100, count(play.water));
      row.resets += Math.min(100, count(play.resets));
      if (Number(play.robot) > 0) {
        row.robot = decimal(row.robot + Math.min(20, Number(play.robot)));
        row.robot_n += 1;
      }
    }
    block.telemetry[play.key] = row;
  });
}

// Whether any of this player's devices has finished a round filed under `key` (the tester pack counts first
// rounds only).
export function hasFinished(save, key) {
  return Object.values(save?.devices || {}).some((block) => (block?.telemetry?.[key]?.finished || 0) > 0);
}

// Whether a round says something surprising enough about a hole to ask the player how it felt: an ace on a
// hole of par 3 or more, two or more over par, or a score two or more from what the robot expected. Most
// rounds are not, and the player is not asked (the pause menu always offers "Rate this hole").
export function worthAsking({ strokes, par, robot }) {
  const taken = Number(strokes);
  const expected = Number(par);
  if (!Number.isFinite(taken) || !Number.isFinite(expected)) return false;
  if (taken === 1 && expected >= 3) return true;
  if (taken >= expected + 2) return true;
  const average = Number(robot);
  return Number.isFinite(average) && average > 0 && Math.abs(taken - average) >= 2;
}

const ANSWER_FIELD = { too_easy: "too_easy", about_right: "about_right", too_hard: "too_hard", yes: "replay_yes", no: "replay_no" };

// A one-tap answer on the result sheet. Changing an answer moves the count from the old answer to the new.
export function recordAnswer(save, key, before, after) {
  if (typeof key !== "string" || !SEED.test(key) || before === after) return save;
  return bump(save, (block) => {
    if (!block.feedback[key] && Object.keys(block.feedback).length >= MAX_LAYOUTS) return;
    const row = block.feedback[key] || Object.fromEntries(FEEDBACK.map((field) => [field, 0]));
    if (ANSWER_FIELD[before]) row[ANSWER_FIELD[before]] = Math.max(0, row[ANSWER_FIELD[before]] - 1);
    if (ANSWER_FIELD[after]) row[ANSWER_FIELD[after]] += 1;
    block.feedback[key] = row;
  });
}

// A challenge someone sent: their name, the hole, and the strokes to beat. Opening the same link twice
// changes nothing; a lower target for the same hole from the same person replaces a higher one. `d`: the dispensations
// that changed the sender's card (a link's `&d=`, 1 to 9), kept with its target.
export function withChallenge(save, { seed, from, target, d = 0, v = 0 }, now = Date.now()) {
  if (!SEED.test(String(seed)) || !isNameParts(from)) return save;
  const strokes = count(target);
  if (strokes < 1 || strokes > 50) return save;
  const disp = DISP(Number(d));
  const version = CHALLENGE_V(Number(v));
  const key = challengeKey(seed, from);
  const before = save.challenges[key];
  const sameVersion = before && versionOf(before) === (version || LAUNCH_VERSION);
  // A challenge on an older version than the one kept is stale; on the same version, only a better target replaces it.
  if (before && versionOf(before) > (version || LAUNCH_VERSION)) return save;
  if (sameVersion && (before.target < strokes || (before.target === strokes && (before.d || 0) <= disp))) return save;
  const row = withV(withDisp({ seed, from: [...from], target: strokes, day: (sameVersion && before.day) || dayKey(now) }, disp), version);
  return { ...save, challenges: cleanChallenges({ ...save.challenges, [key]: row }) };
}

// Why a letter cannot be posted, or null: "kind", "empty", or "today" (the day's allowance is used).
export function letterProblem(save, { kind, text }, now = Date.now()) {
  if (!LETTER_KINDS.includes(kind)) return "kind";
  if (!cleanLetterText(text)) return "empty";
  const today = dayKey(now);
  return save.letters.filter((letter) => letter.day === today).length >= MAX_LETTERS_A_DAY ? "today" : null;
}

// A letter to the Ministry, kept in the player's own save; it reaches the owner's desk with the account copy.
//   letter = { kind, text, context?, layout? }
export function withLetter(save, letter, now = Date.now(), id = newDeviceId().slice(0, 32)) {
  if (letterProblem(save, letter, now)) return save;
  return { ...save, letters: cleanLetters([{ ...letter, id, day: dayKey(now), at: now }, ...save.letters]) };
}

export function withName(save, parts, now = Date.now()) {
  if (!isNameParts(parts)) return save;
  return { ...save, name: [...parts], name_at: Math.max(time(now), save.name_at + 1) };
}

// The citizen the player chose (a Polyfork id from src/game/citizens.js), kept in the save so it follows the passport to
// every device and through the account (owner, 2026-11-20). The later choice wins a merge, as the name does.
export function withCitizen(save, id, now = Date.now()) {
  const citizen = cleanCitizen(id);
  if (!citizen) return save;
  return { ...save, citizen, citizen_at: Math.max(time(now), save.citizen_at + 1) };
}

export function withEquip(save, slot, id, now = Date.now()) {
  // The car's Finish (paint, a decal, a trim) is worn the same way; "" takes an Ace Party or a piece of Finish off.
  const known = slot in DEFAULT_EQUIP || EQUIP_FINISH.includes(slot);
  if (!known || typeof id !== "string" || !(ID.test(id) || ((slot === "ace_party" || EQUIP_FINISH.includes(slot)) && id === ""))) return save;
  return { ...save, equip: { ...save.equip, [slot]: id }, equip_at: Math.max(time(now), save.equip_at + 1) };
}

// The first ace's Ace Party, chosen once (docs/economy.md, section 15.3): only one of the three on offer, only after a
// hole in one, and only if none was chosen before. It is put on as it is chosen.
export function withFirstAce(save, id, now = Date.now()) {
  if (save.first_ace || !FIRST_ACE_PARTIES.includes(id) || totals(save).aces < 1) return save;
  // Never one the player already holds: the choice would give them nothing.
  if (redeemedPieces(save).some((row) => row.key === id)) return save;
  return withEquip({ ...save, first_ace: { id, at: time(now) } }, "ace_party", id, now);
}

// Every device's telemetry and answers in a save, summed by layout: what the surveyor's office reads.
export function telemetryRows(save) {
  const plays = {};
  const answers = {};
  for (const block of Object.values(save.devices)) {
    for (const [key, row] of Object.entries(block.telemetry)) {
      const into = plays[key] || (plays[key] = Object.fromEntries(TELEMETRY.map((field) => [field, 0])));
      for (const field of TELEMETRY) into[field] += row[field];
    }
    for (const [key, row] of Object.entries(block.feedback)) {
      const into = answers[key] || (answers[key] = Object.fromEntries(FEEDBACK.map((field) => [field, 0])));
      for (const field of FEEDBACK) into[field] += row[field];
    }
  }
  return { plays, answers };
}
// Ministry Permits' dispensations (docs/design/m3a-ground.md 2.8): a day's charge used, counted in this device's block
// as `charges["<permit>:<YYYY-MM-DD>"]`. The device's other days are dropped as it writes, so the block keeps only
// today's. A day's uses are the sum over every device's block; two devices offline on one day may each use the last
// charge (a comfort tool: accepted, never repaired by taking anything back).
const CHARGE_PERMIT = /^[a-z][a-z-]{1,39}$/;
export function withCharge(save, permit, day) {
  if (!CHARGE_PERMIT.test(String(permit)) || !DAY.test(String(day))) return save;
  const key = `${permit}:${day}`;
  return bump(save, (block) => {
    const kept = {};
    for (const [other, n] of Object.entries(block.charges)) if (other.endsWith(`:${day}`)) kept[other] = n;
    kept[key] = Math.min(MAX_COUNT, (kept[key] || 0) + 1);
    block.charges = kept;
  });
}
export function chargesUsed(save, permit, day) {
  const key = `${permit}:${day}`;
  let used = 0;
  for (const block of Object.values(save?.devices || {})) used += count(block?.charges?.[key]);
  return used;
}

// Things gained and used, counted in this device's block (`gained` and `used`, docs/economy.md 6.2): Ministry Permits'
// spare parts (step 3.5), earned by Deliveries and fitted at the Garage's bench. What is held is every device's
// gained less every device's used, so a part earned on one device and fitted on another adds up once. Two devices
// offline on one day may each earn the day's part (accepted, as charges are).
const HELD_ID = /^[a-z][a-z0-9-]{1,39}$/;
function withCounted(save, field, id, n) {
  const add = count(n);
  if (!HELD_ID.test(String(id)) || add <= 0) return save;
  return bump(save, (block) => {
    block[field] = { ...block[field], [id]: Math.min(MAX_COUNT, (block[field][id] || 0) + add) };
  });
}
export const withGained = (save, id, n = 1) => withCounted(save, "gained", id, n);
export const withUsed = (save, id, n = 1) => withCounted(save, "used", id, n);
// Furnishings and seed packets from the Home & Garden counter (owner, 2026-11-22, decisions 5 and 6): each redeem adds
// one copy on this device, at the same price every time (a furnishing's only cap is the garden's tiles; a packet is one
// seed, used up when sown); Undo at the counter takes back one copy bought on this device. Accessories are one each, and
// are ordinary purchases. What a player holds is the sum over every device's block. The wallet charges every copy
// (src/economy/wallet.js); the counter asks it first.
export function withBought(save, id, n = 1) {
  const add = count(n);
  if (!BOUGHT_ID.test(String(id)) || add <= 0) return save;
  return bump(save, (block) => {
    block.bought = { ...block.bought, [id]: Math.min(MAX_BOUGHT, (block.bought[id] || 0) + add) };
  });
}
export function withoutBought(save, id) {
  if (!BOUGHT_ID.test(String(id)) || !(cleanBlock(save.devices[save.device]).bought[id] > 0)) return save;
  return bump(save, (block) => {
    const { [id]: had, ...rest } = block.bought;
    block.bought = had > 1 ? { ...rest, [id]: had - 1 } : rest;
  });
}
export function boughtCopies(save) {
  const out = {};
  for (const block of Object.values(save?.devices || {})) for (const [id, n] of Object.entries(cleanBought(block?.bought))) out[id] = (out[id] || 0) + n;
  return out;
}

export function heldCount(save, id) {
  let gained = 0;
  let used = 0;
  for (const block of Object.values(save?.devices || {})) {
    gained += count(block?.gained?.[id]);
    used += count(block?.used?.[id]);
  }
  return Math.max(0, gained - used);
}
