// The conversation under way (Ministry Permits milestone 6, step 6.3; docs/design/m6-companions-conversations-desk.md
// 2.2): which person, the pure conversation (src/dialogue/conversation.js) and what the notebook shows now. One at a
// time, held in memory only: nothing about a conversation is stored except what a reply records in the Ledger.
//
// What a reply records (2.8): `dialogue.chose` with its manner (a fact), `town.talked` with `chat: true` on the first
// reply of the day to that person (a fact; the Ledger keeps one key a day per person, so two devices count once),
// what they will remember (the Ledger's `remember`), and a story mark when the reply earns one (the Inspector's).
// The camera is decoration: a conversation works the same if the scene cannot walk (`errands` missing).
import { useSyncExternalStore } from "react";
import { GOODBYE, answer, choiceQuest, hubTopics, openConversation, raiseTopic } from "@/dialogue/conversation";
import { contextOn } from "@/dialogue/context";
import { layerTopics } from "@/dialogue/topics";
import { speakerName } from "@/dialogue/engine";
import { personByKey, townResidents } from "@/people/registry";
import { rivalOf } from "@/rpg/rivals";
import { regardOf } from "@/rpg/regard";
import { answerChallenge } from "@/rpg/ui/Rivals";
import { isClean, temperamentOf } from "@/people/temperament";
import { tiesOf, otherEnd } from "@/people/web";
import { reportFact } from "@/lib/facts";
import { dayKey, localHour } from "@/lib/clock";
import { hasStory, markStory, memoriesOf, recentDays, remember } from "@/lib/ledger";
import { getSave } from "@/lib/player-store";
import { t } from "@/lib/i18n";
import { soundFX } from "@/lib/sound";
import { BUZZ, buzz } from "@/lib/haptics";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState } from "@/rpg/store";

// Story marks: the Chat key has been seen (its one pulse is spent), and a first chat was had (the Docket's line ticks).
export const SEEN_MARK = "conv:seen";
export const FIRST_MARK = "conv:first";
// How long the reverse shot holds after a reply, in milliseconds (2.1, shot 3).
const REVERSE_MS = 1200;

let current = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());
const set = (next) => {
  current = next;
  notify();
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useConversation = () => useSyncExternalStore(subscribe, () => current, () => null);
export const conversationNow = () => current;

// Whether the player has chatted with `personKey` today (a remembered conversation choice from today).
export function chattedToday(ledger, personKey, day) {
  return memoriesOf(ledger, personKey).some((memory) => memory.day === day && memory.quest.startsWith("conv:"));
}

// The people `personKey` knows, with a name to say: for "How is {other}?".
function tiesFor(personKey, day, lang) {
  try {
    return tiesOf(personKey, day)
      .slice(0, 6)
      .map((tie) => {
        const other = otherEnd(tie, personKey);
        const person = personByKey(other);
        return person ? { other, kind: tie.kind, name: speakerName(person, (key) => t(key, lang)) } : null;
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// Who a chat is with: the registry's people, and the Chronicle's residents out in town today (whose feuds the web
// deals, step 6.7). Null for anyone else.
let residentsDay = "";
let residentsList = [];
export function chatPerson(personKey, day) {
  const key = String(personKey || "");
  const known = personByKey(key);
  if (known || !key.startsWith("resident:") || !day) return known;
  if (residentsDay !== day) {
    try {
      residentsList = townResidents(day, { max: 999 });
    } catch {
      residentsList = [];
    }
    residentsDay = day;
  }
  return residentsList.find((person) => person.key === key) || null;
}

// Whether the player's last reply to `personKey` was cheeky: the day of their last cheeky reply is the day of their last
// reply of any manner (rpg-design 19.3, "never twice running with the same person", across conversations; the Ledger
// keeps the manner by day, so a cheeky reply earlier the same day counts as the last).
export function lastWasCheekWith(ledger, personKey) {
  const last = (manner) => recentDays(ledger, "dialogue.chose", choiceQuest(manner, personKey)).reduce((most, row) => Math.max(most, row.day), -1);
  const cheek = last("cheeky");
  return cheek >= 0 && cheek >= Math.max(last("warm"), last("curious"), last("wry"));
}

// What a conversation needs to know of the day and the person (review A3, 2026-11-17): how the person feels about the
// player (Regard's band), the day's tags (the player back after a week away, the weather...), where it happens, and
// whether the player's last reply to them was cheeky. Anything that cannot be read leaves its plain default.
export function chatContext(state, personKey, { day, place = null, now = Date.now() } = {}) {
  let regard = "neutral";
  let tags = new Set();
  try {
    regard = regardOf(state?.ledger, personKey, { day }).band;
  } catch {
    regard = "neutral";
  }
  try {
    tags = contextOn(day, { save: getSave(), now: new Date(now), hour: localHour() }).tags;
  } catch {
    tags = new Set();
  }
  return { regard, tags, place: place && place.name ? place : null, lastWasCheek: lastWasCheekWith(state?.ledger, personKey) };
}

// Open a conversation with someone. `errands` walks the citizen up and frames the shot; `place` is where it happens
// ("puttington" or a district id), `placeName` what it is called, for the place topic. Returns false when it cannot open (not playing, nobody by that key).
export function startChat({ personKey, name, errands = null, place = "puttington", placeName = "", lang = "en", now = Date.now() }) {
  const state = getState();
  if (!isPlaying(state)) return false;
  const day = dayKey(now);
  const person = chatPerson(personKey, day);
  if (!person) return false;
  const context = chatContext(state, personKey, { day, place: { id: place, name: placeName }, now });
  const conv = openConversation({
    person,
    ...context,
    temperament: temperamentOf(personKey),
    clean: isClean(personKey),
    // A rival may needle (milestone 6, step 6.8).
    rival: Boolean(rivalOf(state.ledger, personKey)),
    day,
    chattedToday: chattedToday(state.ledger, personKey, day),
    ties: tiesFor(personKey, day, lang),
    topics: layerTopics(personKey, { day, lang }),
    seed: place,
  });
  set({ personKey, name: name || speakerName(person, (key) => t(key, lang)), place, errands, conv, lines: conv.greeting, replies: null, flip: 1, arrived: !errands });
  if (!hasStory(state.ledger, SEEN_MARK)) updateState((was) => ({ ...was, ledger: markStory(was.ledger, SEEN_MARK) }));
  soundFX.playPaper("page");
  errands
    ?.talk(personKey)
    .then((arrived) => {
      if (current?.personKey === personKey) set({ ...current, arrived: true, walked: arrived });
    })
    .catch(() => {});
  return true;
}

// What the hub offers now (topics, Goodbye last), or [] while a topic's replies are up.
export function hubNow(session) {
  return session && !session.replies ? hubTopics(session.conv) : [];
}

// The player raises a topic (or Goodbye).
export function raise(topicId) {
  if (!current) return;
  if (topicId === GOODBYE) {
    endChat();
    return;
  }
  const result = raiseTopic(current.conv, topicId);
  if (!result.lines) return;
  soundFX.playPaper("page");
  set({ ...current, conv: result.conv, lines: result.lines, replies: result.replies, flip: current.flip + 1 });
}

// The player picks a reply: recorded, their answer shown, and back at the hub (or on to the topic it leads to).
export function reply(replyId, { now = Date.now() } = {}) {
  if (!current) return;
  const result = answer(current.conv, replyId);
  if (!result.fact) return;
  const { personKey, errands } = current;
  const day = dayKey(now);
  reportFact(result.fact.kind, result.fact.data, now);
  if (result.talked) reportFact("town.talked", { person: personKey, chat: true }, now);
  // A side taken in a feud (step 6.7): the notice board's own fact, so Regard reads it the one way.
  if (result.sided) reportFact("town.sided", result.sided, now);
  // A rival's challenge (step 6.8): "You're on" is the fact; "Not today" a memory of the person, so they ask again later.
  if (result.rival) answerChallenge(personKey, result.rival === "yes", now);
  updateState((was) => {
    if (!isPlaying(was)) return was;
    let ledger = remember(was.ledger, result.memory.person, { day, quest: result.memory.quest, choice: result.memory.choice, at: now });
    ledger = markStory(ledger, FIRST_MARK);
    if (result.mark) ledger = markStory(ledger, result.mark);
    return ledger === was.ledger ? was : { ...was, ledger };
  });
  soundFX.playPaper("pencil");
  buzz(BUZZ.reply);
  // Shot 3: their own citizen a moment, then back to the person for the answer (calm mode keeps the two-shot).
  if (errands && current.arrived) {
    errands.talk(personKey, { shot: "reverse" }).catch(() => {});
    setTimeout(() => {
      if (current?.personKey === personKey) errands.talk(personKey, { shot: "two" }).catch(() => {});
    }, REVERSE_MS);
  }
  const lines = [...(result.reaction || []), ...(result.next?.lines || [])];
  set({ ...current, conv: result.conv, lines: lines.length ? lines : current.lines, replies: result.next ? result.next.replies : null, flip: current.flip + (result.next ? 1 : 0) });
}

// Goodbye, Back or a tap outside: the camera back as it was.
export function endChat() {
  if (!current) return;
  const { errands } = current;
  set(null);
  errands?.endTalk();
}
