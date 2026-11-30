// The dialogue engine: what anyone in Puttington who is not the player says when tapped. PURE apart from the
// small device store at the bottom. Who those people are is src/people/registry.js; the rules every line is
// held to are src/dialogue/voice.js.
//
// Two kinds of line (words per person in src/people/cast.js):
//   - quips     their everyday lines. Said in a shuffled order, none twice until all have been heard, and
//               never the same line twice in a row across a reshuffle. The order is seeded per device, so
//               it is stable for one player and different for the next.
//   - topical   [tag, key] pairs: lines that only make sense today (today's event, the season, the time of
//               day, how the player is doing). A matching topical line is said before any everyday line,
//               once per day, in the order listed.
//
// Tags are worked out from what the device already knows (chatterTags, and contextOn in src/dialogue/context.js
// for the day's weather); nothing is fetched. A topical line
// must stay true whenever its tag holds, like any other copy (AGENTS.md: never promise a rule the game does
// not implement).
//
// Everyone speaks through `speak` (below): keepers, walkers, households, the Chronicle's residents and homes,
// a remark offered by another system (the walker who mentions the player's ace) and, later, Ministry Permits'
// storylets. `nextLine` is the rotation underneath it.
import { STORY_TAGS, layerTags } from "@/dialogue/layer-tags";
import { visitorNow } from "@/lib/border-news";
import { EXTRAS } from "@/lib/world-register";
import { createSeededRng } from "@/game/rng";
import { citizenById } from "@/game/citizens";
import { daysBetween, dayKey } from "@/lib/save";
import { localHour, seasonFor } from "@/lib/clock";
import { EVENTS, KINDS } from "@/weather/weather";

// Every tag a topical line may name. tests/chatter.test.js fails on any other.
export const EVENT_TAGS = ["forgiving_par", "extra_gnomes", "turbo_pads", "bouncy_flamingos", "extra_molasses", "windmill_friday", "carnival_bumpers"].map((m) => `event:${m}`);
export const SEASON_TAGS = ["harvest", "frost", "blossom", "summer"].map((s) => `season:${s}`);
export const TIME_TAGS = ["morning", "afternoon", "evening", "night"].map((p) => `time:${p}`);
// played / notPlayed: today's daily hole. ace: a hole in one today. streak: three days or more running.
// back: the first visit after a week or more away. newcomer: fewer than three holes played.
export const PLAYER_TAGS = ["played", "notPlayed", "ace", "streak", "back", "newcomer", "arrival"];
// today: holds every day. A line tagged with it is said once a day before anything else (a newcomer's
// arrival talk, a remembrance).
export const DAY_TAGS = ["today"];
// The day's weather and its whimsical day (src/weather/weather.js), added by contextOn (src/dialogue/context.js).
export const WEATHER_TAGS = [...KINDS.map((kind) => `weather:${kind}`), ...EVENTS.map((event) => `whimsy:${event}`)];
export const CHATTER_TAGS = [...EVENT_TAGS, ...SEASON_TAGS, ...TIME_TAGS, ...PLAYER_TAGS, ...DAY_TAGS, ...WEATHER_TAGS, ...STORY_TAGS];

export function timeOfDay(hour) {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

// The tags that hold right now. `hour` is the player's local hour (the time of day is theirs); everything
// else runs on UTC days, like the daily hole.
export function chatterTags({ calendar, save, profile, now = new Date(), hour = localHour(now) }) {
  const tags = new Set(DAY_TAGS);
  const today = dayKey(now.getTime());
  const event = calendar?.specialEvent?.modifier;
  if (event) tags.add(`event:${event}`);
  tags.add(`season:${seasonFor(now).key}`);
  tags.add(`time:${timeOfDay(hour)}`);
  if (calendar?.dailySeed) tags.add(save?.results?.[calendar.dailySeed] ? "played" : "notPlayed");
  const results = Object.values(save?.results || {});
  // A hole in one today: a best of 1 set with no dispensation (an Ace on Appeal keeps `d`; Ministry Permits, step 3.4).
  if (results.some((result) => result && result.day === today && result.best === 1 && !result.d)) tags.add("ace");
  if ((profile?.current_streak || 0) >= 3) tags.add("streak");
  const before = (save?.days || []).filter((day) => day < today);
  if (before.length && daysBetween(before[before.length - 1], today) >= 7) tags.add("back");
  if ((profile?.holes_played || 0) < 3) tags.add("newcomer");
  // A province at the Border Crossing this month.
  if (visitorNow(EXTRAS, now)) tags.add("arrival");
  // A story an optional layer has opened (src/dialogue/layer-tags.js).
  for (const tag of layerTags()) tags.add(tag);
  return tags;
}

function shuffled(list, seed) {
  const rng = createSeededRng(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const blank = () => ({ cycle: 0, heard: [], last: null, topical: {} });

// The next line for `person` ({ key, quips, topical }), and the memory after saying it. `memory` is the
// whole store ({ [person key]: { cycle, heard, last, topical } }); it is not changed in place.
export function nextLine({ person, tags, memory = {}, seed = "citizen", today = dayKey() }) {
  const was = memory[person.key] || blank();
  const mine = { cycle: was.cycle, heard: [...was.heard], last: was.last, topical: {} };
  // Only today's topical lines need remembering.
  for (const [key, day] of Object.entries(was.topical)) if (day === today) mine.topical[key] = day;

  const topical = (person.topical || []).find(([tag, key]) => tags.has(tag) && !mine.topical[key]);
  if (topical) {
    mine.topical[topical[1]] = today;
    mine.last = topical[1];
    return { quip: topical[1], memory: { ...memory, [person.key]: mine } };
  }

  const quips = person.quips || [];
  if (!quips.length) return { quip: null, memory };
  const order = (cycle) => shuffled(quips, `${seed}|${person.key}|${cycle}`);
  let left = order(mine.cycle).filter((key) => !mine.heard.includes(key));
  if (!left.length) {
    mine.cycle += 1;
    mine.heard = [];
    left = order(mine.cycle);
    // A fresh shuffle never opens with the line just said.
    if (left.length > 1 && left[0] === mine.last) left.push(left.shift());
  }
  const quip = left[0];
  mine.heard.push(quip);
  mine.last = quip;
  return { quip, memory: { ...memory, [person.key]: mine } };
}

// Who a person is, over their bubble: a Chronicle resident's own name, a keeper's or household's name (a
// string key), or a walker's citizen title.
export function speakerName(person, translate = (key) => key) {
  if (person.displayName) return person.displayName;
  if (person.name) return translate(person.name);
  return citizenById(person.id)?.title || "";
}

// THE ONE CALL FOR EVERY LINE. What `person` says when tapped, in priority order:
//   1. an offer: a line another system has asked this person to say, once (`offers`, below);
//   2. topical: today's event, season, time, the player's day, and the Chronicle's news (a newcomer's arrival
//      talk, a remembrance, the weather), each once a day;
//   3. everyday: their own rotation, no repeats until all have been heard.
// Returns null when they have nothing to say, or { key, text, name, source, offer, memory }: `source` is
// "offer", "topical" or "everyday"; `offer` the id of the offer used (the caller drops a used offer);
// `memory` the store after saying it (unchanged by an offer).
//
// `offers`: [{ id, to, key?, text?, source? }]. `to` is the person's key; `key` a string key (translated) or
//   `text` ready words. The ace remark is one; Ministry Permits' storylets, quest lines and letters' "did you
//   get my letter?" will be others. An offer's words are held to the same voice rules as any line
//   (src/dialogue/voice.js): the system offering them tests that.
// `translate(key)` turns a string key into words (src/lib/i18n.js t, in the player's language).
export function speak({ person, tags, memory = {}, seed = "citizen", today = dayKey(), offers = [], translate = (key) => key }) {
  if (!person) return null;
  const name = speakerName(person, translate);
  const offer = offers.find((entry) => entry && entry.to === person.key && (entry.text || entry.key));
  if (offer) return { key: offer.key || null, text: offer.text || translate(offer.key), name, source: "offer", offer: offer.id ?? null, memory };
  const { quip, memory: next } = nextLine({ person, tags, memory, seed, today });
  if (!quip) return null;
  const topical = (person.topical || []).some(([, key]) => key === quip);
  return { key: quip, text: person.lines?.[quip] ?? translate(quip), name, source: topical ? "topical" : "everyday", offer: null, memory: next };
}

// Anything read back from storage is checked: unknown fields dropped, sizes bounded.
const KEY = /^[A-Za-z0-9:_-]{1,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const LEGACY_KEY = /^walker:\d+$/;
export function sanitizeChatter(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  // Room for everyone a player can meet: Puttington, the day's residents and every district's locals.
  for (const [person, value] of Object.entries(raw).slice(0, 192)) {
    if (!KEY.test(person) || !value || typeof value !== "object") continue;
    // Walkers were once keyed by their place in the list ("walker:0"); they are keyed by who they are now.
    if (LEGACY_KEY.test(person)) continue;
    const entry = blank();
    entry.cycle = Number.isInteger(value.cycle) && value.cycle >= 0 && value.cycle < 1e6 ? value.cycle : 0;
    entry.heard = Array.isArray(value.heard) ? value.heard.filter((key) => typeof key === "string" && KEY.test(key)).slice(0, 32) : [];
    entry.last = typeof value.last === "string" && KEY.test(value.last) ? value.last : null;
    if (value.topical && typeof value.topical === "object") {
      for (const [key, day] of Object.entries(value.topical).slice(0, 32)) if (KEY.test(key) && typeof day === "string" && DAY.test(day)) entry.topical[key] = day;
    }
    out[person] = entry;
  }
  return out;
}

// Forgets Chronicle residents who are not in town today (`present`: the keys of everyone who is), so the store
// does not fill up with people who have moved away. Everyone else is kept.
export function pruneChatter(memory, present) {
  const out = {};
  for (const [key, value] of Object.entries(memory || {})) if (!key.startsWith("resident:") || present.has(key)) out[key] = value;
  return out;
}

// The device store: a convenience, not progress. It never joins the save or the account, and if storage
// is unavailable the town still talks (it just may repeat itself after a reload).
const STORAGE_KEY = "puttlandia_chatter_v1";

export function loadChatter() {
  try {
    return sanitizeChatter(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return {};
  }
}

export function storeChatter(memory) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // Storage is full or blocked; the town forgets, which is fine.
  }
}

// Signing out and "Delete my data" forget what the town has said, along with everything else on the device.
export function resetChatter() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
}