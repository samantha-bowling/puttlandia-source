// How relationships move: the step a tie is on, on a day (docs/social-web-2.md, section 3). PURE.
//
// A tie's step is worked out from when it began and its own seed, so it is the same for everyone and never depends
// on the order anyone looked. Time moves a tie along its track; a feud's ending moves it further. Nothing decays by
// itself: a tie ends only when someone leaves.
import { WARM_RULES, latestOn } from "@/chronicle/content";
import { createSeededRng } from "@/game/rng";
import { dayIndex } from "@/lib/clock";
import { RELATION_TRACKS } from "@/lib/relations";

const { warm: WARM, rival: RIVAL } = RELATION_TRACKS;
const STARTS_WARM = { neighbour: "acquaintance", kindred: "acquaintance", "old-friends": "friend" };

const within = ([lo, hi], dice) => lo + Math.floor(dice * (hi - lo + 1));

// A tie older than the first rules (or a device clock set far back) takes the first ones.
const rulesFor = (day) => latestOn(WARM_RULES, day) || WARM_RULES[0].items;

// How a feud ended: { on (day number), ending ("made-up", "forgotten", "settled"), friends }. From its own seed.
export function feudEnding(feud) {
  const rng = createSeededRng(`web|feud-end|${feud.id}`);
  const rules = rulesFor(feud.since);
  const dice = rng();
  const ending = dice < rules.feudMadeUp ? "made-up" : dice < rules.feudForgotten ? "forgotten" : "settled";
  return { on: dayIndex(feud.until), ending, friends: ending === "made-up" && rng() < rules.feudFriends };
}

// Every step a tie has been or will be on: [{ on, track, step }], the first being where it began.
function journey(tie, endings = []) {
  const rules = rulesFor(tie.since);
  const rng = createSeededRng(`web|warm|${tie.id}`);
  const dice = Array.from({ length: 6 }, () => rng());
  const began = dayIndex(tie.since);
  const closeAfter = dice[2] < rules.reachClose ? within(rules.closeDays, dice[3]) : null;
  if (STARTS_WARM[tie.kind]) {
    const start = STARTS_WARM[tie.kind];
    const out = [{ on: began, track: "warm", step: start }];
    let friendOn = start === "friend" ? began : null;
    if (start !== "friend" && dice[0] < rules.reachFriend) {
      friendOn = began + within(rules.friendDays, dice[1]);
      out.push({ on: friendOn, track: "warm", step: "friend" });
    }
    if (friendOn !== null && closeAfter !== null) out.push({ on: friendOn + closeAfter, track: "warm", step: "close-friend" });
    return out;
  }
  // A rival track: time and the ends of feuds, in the order they happen.
  const events = [];
  if (dice[4] < rules.reachOldRival) {
    const oldOn = began + within(rules.oldRivalDays, dice[1]);
    events.push({ on: oldOn, reach: 1 });
    if (dice[5] < rules.reachRespect) events.push({ on: oldOn + within(rules.respectDays, dice[0]), reach: 2 });
  }
  for (const end of endings) events.push({ on: end.on, end });
  events.sort((p, q) => p.on - q.on);
  const out = [{ on: began, track: "rival", step: RIVAL[0] }];
  let index = 0;
  for (const event of events) {
    if (event.end?.friends) {
      out.push({ on: event.on, track: "warm", step: WARM[2], feud: true });
      if (closeAfter !== null) out.push({ on: event.on + closeAfter, track: "warm", step: WARM[3] });
      break;
    }
    const was = index;
    if (event.reach) index = Math.max(index, event.reach);
    else if (event.end.ending === "made-up") index = Math.min(index + 1, RIVAL.length - 1);
    else if (event.end.ending === "settled") index = Math.max(index, 1);
    if (index !== was) out.push({ on: event.on, track: "rival", step: RIVAL[index], feud: Boolean(event.end) });
  }
  return out.sort((p, q) => p.on - q.on);
}

function current(path, day) {
  let at = path[0];
  for (const entry of path) if (entry.on <= day) at = entry;
  return at;
}

// The tie, with the `track` and `step` it is on that day and the journey `withStep` kept for it.
export function withStep(tie, key, endings) {
  const path = journey(tie, endings);
  const { track, step } = current(path, dayIndex(key));
  return Object.defineProperty({ ...tie, track, step }, "journey", { value: path, enumerable: false });
}

// The step a tie reached on exactly this day, or null. A feud's own ending is the feud's news, not this.
export function changeOn(tie, key) {
  const day = dayIndex(key);
  return tie.journey.slice(1).find((entry) => entry.on === day && !entry.feud) || null;
}

// The step a tie reached in the last `days` days, or null.
export function recentChange(tie, key, days) {
  const day = dayIndex(key);
  let found = null;
  for (const entry of tie.journey.slice(1)) if (entry.on <= day && day - entry.on < days) found = entry;
  return found;
}
