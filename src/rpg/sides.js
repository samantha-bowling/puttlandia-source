import { t } from "@/lib/i18n";
import { hashString } from "@/game/rng";
import { feudsOn } from "@/people/web";
import { feudEnding } from "@/people/warmth";
import { districtFeudEventsOn, districtFeudsOn } from "@/people/world-web";
import { dayKeyOf, dayNumber, memoriesOf, recentDays } from "@/rpg/ledger";
import { feudIdOf, sidedIn } from "@/rpg/conversation/feuds";
import { isPlaying } from "@/rpg/runtime";
import { endedQuestOf, endingOfferId, feudMark, sideQuestOf } from "@/rpg/side-marks";

// Taking sides at the parish notice board (docs/design/m3a-ground.md 5.3, milestone 3 step 3.7). PURE.
//
// A person in one of the web's live feuds (Puttington's, or their district's) has a petition pinned up. The player may
// sign theirs, sign the other's, or keep out of it, once a feud: a side is the same `town.sided { feud, person }` fact
// a conversation files (src/rpg/conversation/feuds.js), so Regard reads it the one way; keeping out is remembered as
// the conversation remembers it (`conv:<feud id>`), so neither asks again.

// The live feud `person` is in on `day`, or null: Puttington's, or `district`'s.
export function liveFeudFor(person, day, { district = null } = {}) {
  if (typeof person !== "string" || !person) return null;
  let feuds = [];
  try {
    feuds = [...feudsOn(day), ...(district ? districtFeudsOn(district, day) : [])];
  } catch {
    return null;
  }
  return feuds.find((feud) => feud && (feud.a === person || feud.b === person) && typeof feud.since === "string") || null;
}

// The memory a conversation files when the player keeps out of a feud with this person (feudTopics reads it).
export const keptOutQuest = (feud) => `conv:${feudMark(feudIdOf(feud))}`;

// Whether the board still asks: no side taken in this feud, and the player has not kept out of it with either of them.
export function boardAsks(ledger, feud) {
  if (!feud || sidedIn(ledger, feud) || sideSigned(ledger, feud)) return false;
  const quest = keptOutQuest(feud);
  return ![feud.a, feud.b].some((person) => memoriesOf(ledger, person).some((m) => m.quest === quest));
}

// The two petitions, in the feud's order: [{ person, slogan }], `slogan` a string key by the feud's subject (the first
// person's side, then the second's). A subject with no slogans of its own reads as the plain pair.
const SUBJECTS = new Set(["marrowShow", "hedge", "bench", "bunting", "gnome", "pie", "noticeboard", "goodBench", "sweeping", "sunnySpot", "waving"]);
export function petitionsOf(feud) {
  const subject = SUBJECTS.has(feud?.subject) ? feud.subject : "plain";
  return [
    { person: feud.a, slogan: `sidePetition_${subject}_1` },
    { person: feud.b, slogan: `sidePetition_${subject}_2` },
  ];
}

// The person whose petition the player signed in `feud`, or null: remembered with them (src/rpg/runtime.js), or, for
// a side signed before that, a side filed while the feud ran and still in the Ledger's recent days.
export function sideSigned(ledger, feud) {
  if (!feud) return null;
  const quest = sideQuestOf(feudIdOf(feud));
  for (const person of [feud.a, feud.b]) if (quest && memoriesOf(ledger, person).some((m) => m.quest === quest)) return person;
  let since;
  let until;
  try {
    since = dayNumber(feud.since);
    until = dayNumber(feud.until);
  } catch {
    return null;
  }
  for (const person of [feud.a, feud.b]) if (recentDays(ledger, "town.sided", person).some(({ day }) => day >= since && day < until)) return person;
  return null;
}

// --- When a feud ends (m3a-ground.md 5.3) ---

// How long after a feud ends its lines are still said.
export const ENDING_DAYS = 7;

const endedOn = new Map(); // day key -> feuds ending that day (Puttington's and every district's)
function feudsEndingOn(key, prevKey) {
  if (!endedOn.has(key)) {
    let list = [];
    try {
      list = [...feudsOn(prevKey).filter((feud) => feud.until === key), ...districtFeudEventsOn(key).ending];
    } catch {
      list = [];
    }
    if (endedOn.size > 32) endedOn.clear();
    endedOn.set(key, list);
  }
  return endedOn.get(key);
}

// The feuds that ended in the last ENDING_DAYS days, up to `day`, newest first.
export function recentlyEnded(day) {
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return [];
  }
  const out = [];
  for (let back = 0; back < ENDING_DAYS; back++) out.push(...feudsEndingOn(dayKeyOf(today - back), dayKeyOf(today - back - 1)));
  return out;
}

export const ENDING_LINES = Object.freeze({ thanks: 3, letGo: 3 });

// What the two say when a feud the player took a side in has ended: the side signed thanks them; the other, if they
// made up, lets it go. Each once (the line is remembered when said). Nothing for a player not in the layer.
export function endingOffers(state, day, lang = "en") {
  if (!isPlaying(state) || !state?.ledger) return [];
  const out = [];
  for (const feud of recentlyEnded(day)) {
    const signed = sideSigned(state.ledger, feud);
    if (!signed) continue;
    const id = feudIdOf(feud);
    let madeUp = false;
    try {
      madeUp = feudEnding(feud).ending === "made-up";
    } catch {
      madeUp = false;
    }
    const other = signed === feud.a ? feud.b : feud.a;
    const lines = [
      { person: signed, set: "thanks" },
      ...(madeUp ? [{ person: other, set: "letGo" }] : []),
    ];
    for (const { person, set } of lines) {
      const offer = endingOfferId(id, person);
      const said = endedQuestOf(offer);
      if (!said || memoriesOf(state.ledger, person).some((m) => m.quest === said)) continue;
      const n = (hashString(`${id}|${set}`) % ENDING_LINES[set]) + 1;
      out.push({ id: offer, to: person, text: t(`sideEnd_${set}_${n}`, lang) });
    }
  }
  return out;
}

// --- The Docket's quarrel (m3a-ground.md 5.3: "A quarrel on the green", at most once a week) ---

// The week's quarrel for the Docket, or null: one of Puttington's feuds that was live on the first day of this week
// (weeks counted from day 0, seven days each), still live today, and that the board still asks about. One a week:
// chosen on the week's first day, so the Docket's line stays the same all week (and goes once a side is taken).
export function weeksQuarrel(ledger, day) {
  let today;
  try {
    today = dayNumber(day);
  } catch {
    return null;
  }
  const first = today - (today % 7);
  let live = [];
  try {
    const ofWeek = feudsOn(dayKeyOf(first));
    const now = new Set(feudsOn(day).map((feud) => feud.id));
    live = ofWeek.filter((feud) => now.has(feud.id));
  } catch {
    return null;
  }
  if (!live.length) return null;
  const feud = live[Math.floor(first / 7) % live.length];
  return boardAsks(ledger, feud) ? feud : null;
}
