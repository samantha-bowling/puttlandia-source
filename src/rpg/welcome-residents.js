// Welcoming a new resident (docs/design/m7-compendium.md 4.11, R5; as built B12). Once Volume One is filed, the
// Enumerator welcomes newcomers: someone the Chronicle moved into Puttington this week carries a "New in town" mark
// over their speech bubble, and their conversation opens with a welcome to give. One exchange: their hello in their
// own temperament, three welcomes to choose from, their answer. It is a conversation topic (milestone 6's sheet), so
// it is remembered as conversations are (the Ledger's memories, `conv:welcome-resident`), the talk begins a
// friendship the ordinary way, and the Census Book's Puttington folio gains them. No story mark, no coins, nothing
// that expires: a resident who moves on is simply never offered. PURE.

import { hashString } from "@/game/rng";
import { hasStory, memoriesOf } from "@/lib/ledger";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { temperamentOf } from "@/people/temperament";
import { isPlaying } from "@/rpg/runtime";
import { VOLUME_ONE } from "@/rpg/quests/data";

export const WELCOME_TOPIC = "welcome-resident";
export const WELCOME_MEMORY = `conv:${WELCOME_TOPIC}`;
const TEMPERAMENTS = ["sunny", "prickly", "shy", "proper", "mischief"];
const WELCOMES = ["warm", "curious", "wry"];

// The residents who arrived in the last seven days and still live in town, by key (the slot source "arrivals").
// Worked out once a day: every speech bubble asks.
let arrivals = { day: "", keys: [] };
export function arrivalsOn(day) {
  if (arrivals.day === day) return arrivals.keys;
  let keys = [];
  try {
    keys = residentsOn(day)
      .filter((resident) => resident.newcomer)
      .map((resident) => residentKey(resident.id));
  } catch {
    keys = [];
  }
  arrivals = { day, keys };
  return keys;
}

// Whether this player has a welcome to give `personKey` today.
export function welcomeDue(state, personKey, day, arrivals = arrivalsOn(day)) {
  if (!isPlaying(state) || !state?.ledger || !hasStory(state.ledger, VOLUME_ONE.filed)) return false;
  if (!arrivals.includes(personKey)) return false;
  // The welcome is the first word: offered only while the player has never answered them in a conversation. A
  // person's memories are kept to the newest few (the Ledger's MEMORIES_PER_PERSON), so the welcome's own memory can
  // be pushed out by later chats; but some memory of them always stays once there is one, so this never offers it twice.
  return memoriesOf(state.ledger, personKey).length === 0;
}

const temperament = (personKey) => {
  try {
    const value = temperamentOf(personKey);
    return TEMPERAMENTS.includes(value) ? value : "sunny";
  } catch {
    return "sunny";
  }
};

// The welcome, as a conversation topic (src/dialogue/topics.js), or none.
export function welcomeTopics(state, personKey, { day } = {}) {
  if (!welcomeDue(state, personKey, day)) return [];
  const mood = temperament(personKey);
  // Which of their three hellos is the resident's own, fixed by who they are.
  const hello = `cmpWelcomeHello_${mood}_${hashString(`welcome|${personKey}`) % 3}`;
  return [
    {
      id: WELCOME_TOPIC,
      kind: "intro",
      ask: { key: "cmpWelcomeAsk" },
      lines: [{ key: hello }],
      // Three welcomes, all kind: each is filed as warm, so no welcome cools a newcomer who dislikes a manner.
      replies: WELCOMES.map((id) => ({ id, manner: "warm", line: { key: `cmpWelcomeChoice_${id}` }, then: [{ key: `cmpWelcomeThen_${mood}` }] })),
    },
  ];
}
