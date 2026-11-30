// A player's own view of the shared Chronicle: the hooks Ministry Permits plugs into. PURE.
//
// ONE POPULATION, TWO LAYERS (docs/npc-engine.md, 8). The Chronicle is shared: every player's Puttington has
// the same residents, arriving, ageing and leaving on the same days. Ministry Permits is per player: whom a
// player has befriended, and whom their quests and chapters care about, are facts in that player's Ledger.
// A LENS is what the RPG hands the Chronicle from that Ledger, and the Chronicle tells the same town
// through it:
//   friends   person keys ("resident:...") the player has befriended
//   cares     person keys the player's Ledger cares about in any way (friends, quest givers, chapter roles).
//             Always includes every friend.
//
// What a lens changes, and nothing else:
//   - The paper: news about a friend is told as news about a friend (words.js FRIEND_ lines).
//   - Letters: a friend who leaves writes on the day (a farewell) and a week later (a postcard).
// What it never changes: what happens. Everyone's town is the same town, and that includes the end of a
// life: a friend who dies has the same obituary, plaque and remembrance as anyone (decided 2026-11-06).
// Mortality is part of the town's story for every player alike.
// Without a lens (NO_LENS, the RPG off or not yet built) every function here gives exactly the shared town.
import { dayIndex, dayKeyOf, eventsOn, gazetteOn, residentKey } from "@/chronicle/chronicle";
import { hashString } from "@/game/rng";
import { townDay } from "@/lib/town-day";
import * as WORDS from "@/chronicle/words";

export const NO_LENS = Object.freeze({ friends: new Set(), cares: new Set() });

// A lens from lists of person keys (whatever the Ledger holds). Anyone befriended is cared about too.
export function makeLens({ friends = [], cares = [] } = {}) {
  const f = new Set([...friends].filter((key) => typeof key === "string"));
  return Object.freeze({ friends: f, cares: new Set([...f, ...[...cares].filter((key) => typeof key === "string")]) });
}

const empty = (lens) => !lens || !lens.cares || lens.cares.size === 0;

// The day's events as this player's copy tells them: the same events, each with its person `key`, and
// `friend: true` on one about a friend.
export function personalEvents(day, lens = NO_LENS) {
  return eventsOn(day).map((event) => {
    const key = residentKey(event.resident.id);
    const out = { ...event, key };
    if (empty(lens)) return out;
    if (lens.friends.has(key)) out.friend = true;
    return out;
  });
}

// The Gazette's Town Pages for this player: townDay(day).paper, retold through the lens. With no lens it IS
// the shared paper, the same object.
export function personalPaper(day, lens = NO_LENS) {
  const shared = townDay(day).paper;
  if (empty(lens)) return shared;
  const told = gazetteOn(day, { events: personalEvents(day, lens) });
  // The web's news is the town's: the lens has no say in it.
  return { ...shared, ...told, around: [...told.around, ...shared.around.filter((item) => WORDS.WEB_NOTICE_KINDS.includes(item.kind))] };
}

function pick(list, id, salt, day) {
  const lines = WORDS.linesOn(list, day);
  return lines[hashString(`${id}|${salt}`) % lines.length];
}

// The letters that arrive for this player on a day: [{ id, day, kind, from, name, text }]. `kind` is
// "farewell" (from a friend on the day they move away or retire) or "postcard" (LETTER_DAYS later).
// `id` is stable, so the Ledger can file a letter as read once on every device. A letter is the friend's own
// words (townsfolk voice). Nothing here stores anything: a day's letters can be worked out again.
export function lettersOn(day, lens = NO_LENS) {
  if (empty(lens) || !lens.friends.size) return [];
  const out = [];
  const leaving = (d) => personalEvents(d, lens).filter((event) => event.friend && (event.kind === "move" || event.kind === "retire"));
  const vars = (resident) => ({ first: resident.first, place: WORDS.PLACES[resident.place] || resident.place });
  for (const event of leaving(day)) {
    const { resident } = event;
    out.push({ id: `${day}|letter|farewell|${event.key}`, day, kind: "farewell", from: event.key, name: resident.name, text: WORDS.fill(pick(WORDS.FAREWELL_LETTERS, resident.id, "farewell", day), vars(resident)) });
  }
  const left = dayKeyOf(dayIndex(day) - WORDS.LETTER_DAYS);
  for (const event of leaving(left)) {
    const { resident } = event;
    out.push({ id: `${day}|letter|postcard|${event.key}`, day, kind: "postcard", from: event.key, name: resident.name, text: WORDS.fill(pick(WORDS.POSTCARDS, resident.id, "postcard", day), vars(resident)) });
  }
  return out;
}

// What happened in town on a day as Ledger facts (Ministry Permits' one vocabulary, rpg-design.md 9.1):
// [{ key, fact, person, day, ...detail }]. `key` is the short string the Ledger files once
// ("2026-11-20|chronicle.left|resident:lodging-3-2"), so a fact is counted once on every device.
//   chronicle.arrived   { place }           someone moved into town
//   chronicle.left      { how, place }      someone left: how is "move" or "retire"
//   chronicle.died      { place }           an obituary
//   chronicle.birthday  { age }             a milestone birthday (every tenth town year)
//   chronicle.news      {}                  a piece of life news
// These are facts about the world, read through the player's lens; what counts for a quest is the RPG's call.
const FACT = { arrival: "chronicle.arrived", move: "chronicle.left", retire: "chronicle.left", obituary: "chronicle.died", birthday: "chronicle.birthday", life: "chronicle.news" };
export const CHRONICLE_FACTS = [...new Set(Object.values(FACT))];

export function ledgerFacts(day, lens = NO_LENS) {
  return personalEvents(day, lens)
    .filter((event) => FACT[event.kind])
    .map((event) => {
      const fact = FACT[event.kind];
      const detail = event.kind === "birthday" ? { age: event.age } : event.kind === "life" ? {} : { place: event.resident.place };
      if (fact === "chronicle.left") detail.how = event.kind;
      return { key: `${day}|${fact}|${event.key}`, fact, person: event.key, day, ...detail };
    });
}
