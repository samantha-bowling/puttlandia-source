// Whether a passport from outside (a saved file, a transfer link) could have come from the game. PURE.
//
// A passport is something one player can send another, so it is read as a stranger's words. `readPassport`
// (src/lib/passport-file.js) has already cut it to the save's own shapes; this looks at what those shapes hold. It is a
// second line, not the first. The first is in src/lib/player-session.js: a restore is only ever accepted on a device
// with nobody signed in and nothing played, and what was restored is never merged into an account that has progress
// (the device is marked). So passing these checks never makes a passport safe to merge: one inside every limit can
// still push an account's own results out. They are for the guest who plays on, and the account it may start: a
// passport dated in the future pushes out everything played later, and an oversized one chokes the owner's desk.
//
// It does not judge whether the play in it was honest. Nothing on a player's device can: a passport is the bearer's.
import { CLAIM_SOURCES, DAILY_SOURCES } from "@/economy/sources";
import { wallet } from "@/economy/wallet";
import { dayKey } from "@/lib/clock";
import { weekOf } from "@/lib/game-data/calendar";

const DAY_MS = 86400000;
// Half of what the owner's desk will read (`MAX_SAVE_JSON` in src/lib/desk.js; a test holds the two in step), so the
// passport and years of play on top of it still fit. A five-year save is well under it.
export const MAX_RESTORE_JSON = 128 * 1024;
// A passport gains a device block each time a device changes hands. Half of what a save keeps, so the device that
// restores it always has room for its own.
export const MAX_RESTORE_DEVICES = 100;

// The week's own holes, as the calendar names them. The list keeps the thirty that sort last, so a name of any other
// shape that sorts later would hold a place for good.
const WEEKLY = /^WEEKLY-(\d{4})-W(\d{2})(-|$)/;
const stampedAt = (id) => Number(String(id).split("@")[1]) || 0;

// A key every object already answers to (`__proto__`, `constructor`, `toString`), anywhere in the passport, or an
// object that is not a plain one. A map written key by key loses a `__proto__` entry and takes it as its prototype: a
// device block of that name was read as play here and was gone once merged (found by this change's third review).
function oddKeys(node) {
  if (!node || typeof node !== "object") return false;
  const plain = Array.isArray(node) ? Array.prototype : Object.prototype;
  if (Object.getPrototypeOf(node) !== plain) return true;
  return Object.keys(node).some((key) => key in Object.prototype || oddKeys(node[key]));
}
const sourceOf = (key) => key.slice(0, key.lastIndexOf(":"));

// "" when the passport may be restored; otherwise why not: "size", "devices", "shape", "future" or "overspent".
//   A clock a day ahead, or a time zone, is allowed for: nothing may be dated later than tomorrow.
export function passportProblem(passport, now = Date.now()) {
  const save = passport?.save;
  if (!save || typeof save !== "object") return "size";
  if (JSON.stringify(save).length > MAX_RESTORE_JSON || JSON.stringify(passport.world || {}).length > MAX_RESTORE_JSON) return "size";
  const blocks = Object.values(save.devices || {});
  if (blocks.length > MAX_RESTORE_DEVICES) return "devices";

  // Lists a save keeps capped, where an entry of no known kind would push out a real one, now or later: a week's hole
  // named like no week's hole; a once-a-day reward from a source the game does not have; a refund, or a purchase
  // forgiven, of something this passport never bought.
  const bought = new Set((save.purchases || []).map((row) => `${row.key}@${row.at}`));
  const shape =
    oddKeys(save) ||
    oddKeys(passport.world) ||
    (save.weekly_seeds || []).some((seed) => !WEEKLY.test(seed)) ||
    Object.keys(save.claim_days || {}).some((key) => !Object.hasOwn(DAILY_SOURCES, sourceOf(key))) ||
    // One-off rewards: the list keeps the names that sort last, so made-up ones would hold every place for good.
    Object.keys(save.claimed || {}).some((key) => !Object.hasOwn(CLAIM_SOURCES, key.split(":")[0])) ||
    [...(save.refunds || []), ...(save.forgiven || [])].some((id) => !bought.has(id));
  if (shape) return "shape";

  const lastTime = now + DAY_MS;
  const lastDay = dayKey(lastTime);
  const lastMonth = lastDay.slice(0, 7);
  const lastSlot = Number(lastDay.slice(8, 10));
  const { year, week } = weekOf(new Date(lastTime + 7 * DAY_MS));
  const lateDay = (day) => typeof day === "string" && day > lastDay;
  const lateTime = (at) => Number(at) > lastTime;
  const future =
    (save.days || []).some(lateDay) ||
    Object.values(save.results || {}).some((row) => lateDay(row.day)) ||
    (save.aces || []).some((row) => lateDay(row.day)) ||
    Object.values(save.challenges || {}).some((row) => lateDay(row.day)) ||
    (save.purchases || []).some((row) => lateTime(row.at)) ||
    [...(save.refunds || []), ...(save.forgiven || [])].some((id) => lateTime(stampedAt(id))) ||
    lateTime(save.name_at) ||
    lateTime(save.equip_at) ||
    lateTime(save.citizen_at) ||
    lateTime(save.first_ace?.at) ||
    blocks.some((block) => lateDay(block.played?.day)) ||
    Object.entries(save.claim_days || {}).some(([key, row]) => {
      const month = key.slice(-7);
      return month > lastMonth || (month === lastMonth && row.some((paid, slot) => paid > 0 && slot + 1 > lastSlot));
    }) ||
    // The week's own holes are named for their week: none later than next week's.
    (save.weekly_seeds || []).some((seed) => {
      const named = WEEKLY.exec(seed);
      return named && Number(named[1]) * 100 + Number(named[2]) > year * 100 + week;
    });
  if (future) return "future";

  // Spending with nothing to spend: a passport that says so takes its coins from whatever it is later merged with. A
  // passport the game saved has had any double purchase forgiven already (src/lib/player-store.js), so it adds up; one
  // that does not is refused. (Two devices spending the same coins on things used up is the one honest way to fall
  // short: such a passport cannot be moved by file or link until it has earned the difference.)
  if (wallet(save).short > 0) return "overspent";
  return "";
}
