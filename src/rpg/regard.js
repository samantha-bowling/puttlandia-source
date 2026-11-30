import { dayKeyOf, dayNumber, recentDays, subjectsOf } from "@/rpg/ledger";
import { otherEnd, tiesOf } from "@/people/web";
import { trackOf } from "@/rpg/tracks";
import { choiceQuest, landing } from "@/dialogue/conversation";
import { temperamentOf } from "@/people/temperament";

// Regard (docs/rpg-design.md 19.6, docs/design/m3a-ground.md 5.1, milestone 3 step 3.7): how a person feels about the
// player today. One scale per person, never shown: it shows only in how people talk. PURE, worked out from the Ledger
// every time and never stored, so it joins across devices exactly as the Ledger does (a fact on two devices counts
// once).
//
//   regardOf(ledger, personKey, { day }) -> { band, points, warmth, cool, step }
//     band     "warm", "neutral" or "cool": the three registers the conversation engine speaks in
//     points   warmth less what is left of any coolness
//     warmth   the person's friendship points (the Friendship track, src/rpg/tracks.js): never goes down
//     cool     what is left of their coolness today, after fading and after warm facts since
//     step     their friendship step, which never goes down: a friend who is cool is "strained", with the same title
//
// The warm side is the friendship steps. The cool side fades: each cool fact fades to nothing over COOL_FADE_DAYS after
// its day, and a warm fact on a cool person counts double against what is left until they are back to neutral.

export const COOL_FADE_DAYS = 10; // TUNING: about ten days after the last cool fact
export const WARM_STEP = 2; // TUNING: the friendship step from which a person is "warm" (a friend)
export const COOL_AT = 1; // TUNING: coolness left at or above this is "cool"
export const WARM_AGAINST_COOL = 2; // a warm fact on a cool person counts double
// How much a side taken against someone cools them, by their temperament (m3a-ground.md 5.3): a proper person minds
// more, a mischief one less. TUNING.
export const SIDED_AGAINST_BY_TEMPERAMENT = Object.freeze({ proper: 1.5, mischief: 0.5 });

// What moves Regard, APPEND ONLY (milestone 6's conversations add theirs at the end and never change these; reconciliation
// C7). Each input reads the Ledger for one person and gives the days it moved them:
//   { id, side: "warm" | "cool", read(ledger, personKey) -> [{ day: <day number>, amount }] }
// Warm inputs here only ever offset a coolness (the warmth itself is the Friendship track, which already counts talks
// and gifts); cool inputs make one.
const daily = (kind, subjectOf, weight) => (ledger, person) => recentDays(ledger, kind, subjectOf(person)).map(({ day, count }) => ({ day, amount: count * weight }));

// The days a person was answered in a manner that lands with them as `how` ("likes" or "dislikes"), from their temperament.
const MANNERS = Object.freeze(["warm", "curious", "wry", "cheeky"]);
function mannerDays(how, weight) {
  return (ledger, person) => {
    let temperament = "sunny";
    try {
      temperament = temperamentOf(person);
    } catch {
      // An unknown person reads as sunny.
    }
    return MANNERS.filter((manner) => landing(temperament, manner) === how).flatMap((manner) => recentDays(ledger, "dialogue.chose", choiceQuest(manner, person)).map(({ day, count }) => ({ day, amount: count * weight })));
  };
}

// The weight of a side taken against a person, by their temperament (an unknown person: 1).
function againstWeight(person) {
  try {
    return SIDED_AGAINST_BY_TEMPERAMENT[temperamentOf(person)] ?? 1;
  } catch {
    return 1;
  }
}

// The web's ties that make someone a friend for leaning (src/people/web.js TIE_KINDS): never a rival or a feud.
const FRIENDLY = new Set(["neighbour", "old-friends", "kindred"]);
// The days a side was signed for (or, `against`, against) one of `person`'s friends, at half a direct side's weight.
function friendsSided(ledger, person, against) {
  const out = [];
  // Someone in the quarrel themselves goes by their own side, not their friends': on a day their own side was taken
  // (only then: one old feud never stops them leaning with their friends again).
  const ownDays = new Set([...recentDays(ledger, "town.sided", person), ...recentDays(ledger, "town.sided", `against|${person}`)].map(({ day }) => day));
  const friendsOn = new Map();
  const friendsAt = (day) => {
    if (!friendsOn.has(day)) {
      let ties = [];
      try {
        ties = tiesOf(person, dayKeyOf(day));
      } catch {
        ties = [];
      }
      friendsOn.set(day, new Set(ties.filter((tie) => FRIENDLY.has(tie.kind)).map((tie) => otherEnd(tie, person))));
    }
    return friendsOn.get(day);
  };
  for (const { subject } of subjectsOf(ledger, "town.sided")) {
    const isAgainst = subject.startsWith("against|");
    if (isAgainst !== against) continue;
    const friend = isAgainst ? subject.slice(8) : subject;
    if (!friend || friend === person) continue;
    for (const { day, count } of recentDays(ledger, "town.sided", subject)) {
      if (!ownDays.has(day) && friendsAt(day).has(friend)) out.push({ day, amount: count * (against ? 1.5 * againstWeight(person) : 1) });
    }
  }
  return out;
}

export const REGARD_INPUTS = Object.freeze(
  [
    // A talk: a day talked to them warms (as the Friendship track counts it, once a day).
    { id: "talk", side: "warm", read: (ledger, person) => recentDays(ledger, "town.talked", person).map(({ day }) => ({ day, amount: 1 })) },
    // A gift given: warm, whatever they made of it (gifts' verdicts join with step 3.7's gifts).
    { id: "gift", side: "warm", read: daily("item.given", (person) => person, 1) },
    // A side taken in a feud: theirs warms, the other side's cools (`town.sided`, filed both ways).
    { id: "sided-with", side: "warm", read: daily("town.sided", (person) => person, 2) },
    { id: "sided-against", side: "cool", read: (ledger, person) => daily("town.sided", (p) => `against|${p}`, 3 * againstWeight(person))(ledger, person) },
    // Milestone 6, step 6.7 (reconciliation C7): a reply's manner against the person's taste, read from the
    // conversation's `dialogue.chose` (filed as `conv:<manner>:<person>`). A manner they like mends a coolness; one
    // they dislike (cheek at a pedant) makes one. The warming itself is the Friendship track's own feed for it.
    { id: "manner-liked", side: "warm", read: mannerDays("likes", 1) },
    { id: "manner-disliked", side: "cool", read: mannerDays("dislikes", 3) },
    // A favour done for them (milestone 5): warm, as the Friendship track weighs it.
    { id: "favour", side: "warm", read: daily("favour.done", (person) => person, 4) },
    // Step 3.7: a gift that puzzled them cools a little (the gift itself still warmed them, above).
    { id: "gift-puzzled", side: "cool", read: daily("item.given", (person) => `${person}|puzzled`, 1) },
    // Step 3.7: their friends lean the same way (m3a-ground.md 5.3): a side signed for a friend of theirs warms them a
    // touch, one signed against a friend cools them a touch, half the weight, one step out on the web's ties.
    { id: "friends-sided-with", side: "warm", read: (ledger, person) => friendsSided(ledger, person, false) },
    { id: "friends-sided-against", side: "cool", read: (ledger, person) => friendsSided(ledger, person, true) },
  ].map((input) => Object.freeze(input))
);

const BANDS = Object.freeze(["warm", "neutral", "cool"]);
export const regardBands = () => BANDS;

// What is left of the coolness on `today` (a day number): each cool amount fades linearly to nothing over
// COOL_FADE_DAYS, and warm amounts from the day after the first cool day still counting are taken off it, doubled. A
// warm fact on the same day as the cool one does not mend it (a chat straight after signing against someone's petition
// is not an apology); the order of facts within a day is not kept, so the same day never counts either way.
function coolLeft(events, today) {
  const cools = events.filter((e) => e.side === "cool" && e.day <= today && today - e.day < COOL_FADE_DAYS);
  if (!cools.length) return 0;
  const faded = cools.reduce((sum, e) => sum + e.amount * (1 - (today - e.day) / COOL_FADE_DAYS), 0);
  const since = Math.min(...cools.map((e) => e.day));
  const mended = events.filter((e) => e.side === "warm" && e.day > since && e.day <= today).reduce((sum, e) => sum + e.amount, 0);
  return Math.max(0, faded - mended * WARM_AGAINST_COOL);
}

// `day`: today's key ("YYYY-MM-DD"). `inputs`: the list to read (REGARD_INPUTS unless a test gives its own).
export function regardOf(ledger, personKey, { day, inputs = REGARD_INPUTS } = {}) {
  const person = String(personKey || "");
  const friendship = person ? trackOf(ledger, "friendship", person) : { step: 0, points: 0 };
  let today = NaN;
  try {
    today = dayNumber(day);
  } catch {
    today = NaN; // no day, no coolness: everyone reads as their friendship says
  }
  const events = [];
  if (person && Number.isFinite(today)) {
    for (const input of inputs) {
      for (const e of input.read(ledger, person) || []) {
        if (Number.isFinite(e?.day) && Number(e.amount) > 0) events.push({ side: input.side, day: e.day, amount: Number(e.amount) });
      }
    }
  }
  const cool = Math.round(coolLeft(events, today) * 100) / 100;
  const band = cool >= COOL_AT ? "cool" : friendship.step >= WARM_STEP ? "warm" : "neutral";
  return { band, points: friendship.points - cool, warmth: friendship.points, cool, step: friendship.step };
}

// A friend who is cool: the same title, shorter lines (rpg-design 19.6).
export const isStrained = (regard) => Boolean(regard && regard.band === "cool" && regard.step >= WARM_STEP);

// Everyone who is cool with the player on `day`: [{ person, regard }]. Only someone a cool fact was ever filed about can
// be cool (a side signed against them, a gift that puzzled them, a manner they dislike), so only they are worked out.
export function coolOnes(ledger, { day } = {}) {
  const people = new Set();
  for (const { subject } of subjectsOf(ledger, "town.sided")) {
    if (!subject.startsWith("against|")) continue;
    const other = subject.slice(8);
    people.add(other);
    // Their friends lean the same way (friendsSided): they may be cool too.
    try {
      for (const tie of tiesOf(other, day)) if (FRIENDLY.has(tie.kind)) people.add(otherEnd(tie, other));
    } catch {
      // No web for that day: only the person themselves.
    }
  }
  for (const { subject } of subjectsOf(ledger, "item.given")) if (subject.endsWith("|puzzled")) people.add(subject.slice(0, -8));
  for (const { subject } of subjectsOf(ledger, "dialogue.chose")) {
    const match = /^conv:[a-z]+:(.+)$/.exec(subject);
    if (match) people.add(match[1]);
  }
  const out = [];
  for (const person of [...people].sort()) {
    if (!person || person.includes("|")) continue;
    const regard = regardOf(ledger, person, { day });
    if (regard.band === "cool") out.push({ person, regard });
  }
  return out;
}

// What a cool person says in their bubble (docs/design/m3a-ground.md 5.1): a register, not a label. Curt, formal, never
// cruel: three lines a temperament, and a strained friend (cool, but a friend still) their own two. `n`: how many times
// they have been talked to today, so a second tap gets the next line. Returns a string key.
export const COOL_LINES = Object.freeze({ sunny: 3, proper: 3, prickly: 3, shy: 3, mischief: 3, strained: 2 });
export function coolLineKey(person, regard, { day = "", n = 0 } = {}) {
  let temper = "sunny";
  try {
    temper = temperamentOf(person);
  } catch {
    // An unknown person reads as sunny.
  }
  const set = isStrained(regard) ? "strained" : COOL_LINES[temper] ? temper : "sunny";
  let seed = 0;
  for (const ch of `${person}|${day}`) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const i = (seed + Math.max(0, Math.floor(Number(n) || 0))) % COOL_LINES[set];
  return `regardCool_${set}_${i + 1}`;
}
