// Conversations: a short scene with someone, built as a hub of topics (docs/rpg-design.md 19.3,
// docs/design/m6-companions-conversations-desk.md 2.5). PURE: plain data in, plain data out; no React, no three.js,
// and never src/rpg/. Behind the conversations flag: with it off, nothing calls this.
//
// Depth comes from state, not from tree size. A conversation opens with a greeting that fits the moment, offers three
// or four topics, and Goodbye always. A topic is the player's way of raising it, the person's answer, and two or three
// replies, each with a manner (warm, curious, wry, and now and then cheeky) that lives in the data only: the sheet
// never labels it. A reply lands well or less well with a particular person (their temperament's taste), and is
// handed back as what to record; nothing here writes anything.
//
// What it is fed comes from two places, as speak's offers do:
//   - the town: the person, their temperament, their ties, the day's tags and weather (contextOn);
//   - the layer, through src/dialogue/topics.js: quests, regard, remembered choices, the Inspector, rivals.
//
// Lines are { key, vars } (a string key in src/lib/strings.js with its {placeholders}) or { text } (words a source
// has already put together). Every key a template can give is held to the voice rules (tests/conversation.test.js).
import { BANDS, CHAT_STEM, GREETINGS, REACTIONS, TOPIC_LINES, chatKey, variantOf } from "@/dialogue/conversation-lines";
import { blockedWords, MAX_LINE_LENGTH, NEEDLE_TEMPERAMENTS, usesGolfWord } from "@/dialogue/voice";
import { createSeededRng } from "@/game/rng";

export const MANNERS = ["warm", "curious", "wry", "cheeky"];
// Topic kinds, in the order the hub prefers them when there are more than it shows.
export const TOPIC_KINDS = ["quest", "inspector", "rival", "feud", "did", "gift", "recall", "news", "someone", "intro", "place", "weather"];
// How many topics the hub shows at once, Goodbye apart (19.3: three or four).
export const MAX_TOPICS = 4;
export const GOODBYE = "goodbye";

// What each temperament likes and does not care for, by manner (docs/rpg-design.md 19.6: a pedant dislikes cheek, a
// gloomy angler finds warmth suspicious). Never shown: players choose what feels right, not what scores.
export const TASTES = {
  sunny: { likes: ["warm"], dislikes: [] },
  prickly: { likes: ["wry"], dislikes: ["warm"] },
  shy: { likes: ["curious"], dislikes: ["cheeky"] },
  proper: { likes: ["curious"], dislikes: ["cheeky", "wry"] },
  mischief: { likes: ["wry", "cheeky"], dislikes: [] },
};

// Topics a cheeky reply may ride on: golf, the course, the Crown or the town's oddities (19.3), never anyone's own
// news, a departure, a remembrance, a letter, a gift or the Ministry.
export const CHEEK_TOPICS = ["weather", "place", "did"];

// Whether this person may needle the player in this conversation (AGENTS.md, Voice, Needling): only a prickly or
// mischief person who is not clean, only to a player who is their rival or has cooled them, never more than one
// needle in a conversation.
export function mayNeedle({ temperament, clean = false, rival = false, regard = "neutral", needled = false } = {}) {
  if (clean || needled) return false;
  if (!NEEDLE_TEMPERAMENTS.includes(temperament)) return false;
  return Boolean(rival) || regard === "cool";
}

// How a manner landed with a temperament: "likes", "neutral" or "dislikes".
export function landing(temperament, manner) {
  const taste = TASTES[temperament] || TASTES.sunny;
  if (taste.likes.includes(manner)) return "likes";
  if (taste.dislikes.includes(manner)) return "dislikes";
  return "neutral";
}

// A cheeky reply carries its English words (`words`, or a ready `line.text`) so this check can read them; without
// them no cheek is offered. Its words are held to the townsfolk's rules: a golf word, nothing from the blocklist, short.
export function cheekLineOk(text) {
  const line = String(text || "");
  return Boolean(line) && usesGolfWord(line) && blockedWords(line).length === 0 && [...line].length <= MAX_LINE_LENGTH;
}

// Whether a cheeky reply may be offered on this topic now (19.3's four conditions). `conv` is the conversation so far.
//   1. the topic is about golf, the course, the Crown or the town's oddities;
//   2. the person is not clean, and likes wry answers;
//   3. at most one in a conversation, never the only reply, never twice running with the same person;
//   4. its words pass the voice checks (cheekLineOk).
export function mayOfferCheek(conv, topic, reply) {
  if (!conv || !topic || !reply) return false;
  if (!CHEEK_TOPICS.includes(topic.kind)) return false;
  if (conv.clean || !(TASTES[conv.temperament]?.likes || []).includes("wry")) return false;
  if (conv.cheekUsed || conv.lastWasCheek) return false;
  const others = (topic.replies || []).filter((r) => r.manner !== "cheeky");
  if (others.length === 0) return false;
  return cheekLineOk(reply.line?.text ?? reply.words);
}

// The person's band of regard: "warm", "neutral" or "cool". Anything else is neutral.
function bandOf(regard) {
  return BANDS.includes(regard) ? regard : "neutral";
}

function line(key, vars) {
  return vars ? { key, vars } : { key };
}

function templateTopic(kind, temperament, { id, vars = {}, answerBy, own, salt = "" } = {}) {
  const set = TOPIC_LINES[kind];
  if (!set) return null;
  // A hand-written person's own answer, where they have one (6.4); otherwise one of the shared answer's variants.
  const shared = set.answer[answerBy ?? temperament];
  const answer = own || (shared && variantOf(shared, salt));
  if (!answer) return null;
  return {
    id: id || kind,
    kind,
    ask: line(set.ask, vars),
    lines: [line(answer, vars)],
    replies: ["warm", "curious", "wry"].map((manner) => ({ id: manner, manner, line: line(set.replies[manner], vars) })),
  };
}

// A hand-written person's own topic: their question, their answer, three replies and what they say back to each.
function ownTopic(stem) {
  return {
    id: `own:${stem}`,
    kind: "news",
    ask: line(chatKey(stem, "ownAsk")),
    lines: [line(chatKey(stem, "own"))],
    replies: ["warm", "curious", "wry"].map((manner) => ({ id: manner, manner, line: line(chatKey(stem, `own_${manner}`)), then: [line(chatKey(stem, `ownThen_${manner}`))] })),
  };
}

// A side a reply takes in a feud (a layer's, step 6.7): { feud, person }, two short strings, or null.
function sideOf(raw) {
  if (!raw || typeof raw !== "object") return null;
  const ok = (v) => typeof v === "string" && v.length > 0 && v.length <= 120;
  return ok(raw.feud) && ok(raw.person) ? { feud: raw.feud, person: raw.person } : null;
}

// A topic handed in by a source, cleaned: an id, a known kind, an ask, at least one line, at least one reply.
function cleanTopic(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id || raw.id === GOODBYE) return null;
  if (!TOPIC_KINDS.includes(raw.kind)) return null;
  const isLine = (l) => l && typeof l === "object" && (typeof l.key === "string" || typeof l.text === "string");
  const needles = (Array.isArray(raw.lines) ? raw.lines : []).some((l) => isLine(l) && l.needle);
  if (!isLine(raw.ask)) return null;
  const lines = (Array.isArray(raw.lines) ? raw.lines : []).filter(isLine).slice(0, 6);
  if (!lines.length) return null;
  const replies = (Array.isArray(raw.replies) ? raw.replies : [])
    .filter((r) => r && typeof r.id === "string" && r.id && MANNERS.includes(r.manner) && isLine(r.line))
    .slice(0, 3)
    .map((r) => ({ id: r.id, manner: r.manner, line: r.line, ...(typeof r.words === "string" ? { words: r.words } : {}), ...(typeof r.next === "string" && r.next ? { next: r.next } : {}), then: (Array.isArray(r.then) ? r.then : []).filter(isLine).slice(0, 3), ...(r.mark ? { mark: String(r.mark) } : {}), ...(sideOf(r.side) ? { side: sideOf(r.side) } : {}), ...(r.rival === "yes" || r.rival === "no" ? { rival: r.rival } : {}) }));
  if (!replies.length) return null;
  // Every needle has a kind answer from the player available.
  if (needles && !replies.some((r) => r.manner === "warm")) return null;
  // A topic that follows another (`after`) is never on the hub: it is reached only by a reply's `next`, so a short
  // run of questions (the Inspector's form) plays in order.
  return { id: raw.id, kind: raw.kind, ask: raw.ask, lines, replies, ...(needles ? { needle: true } : {}), ...(typeof raw.after === "string" && raw.after ? { after: raw.after } : {}) };
}

// Open a conversation. Everything is passed in as plain data:
//   person       { key, chat? }: the registry's entry. `chat` is a hand-written person's stem (6.4), optional: their
//                words are `chat<Stem>_<part>` (src/dialogue/conversation-lines.js, CHAT_PARTS).
//   temperament  sunny, prickly, shy, proper or mischief (temperamentOf)
//   clean        isClean(person.key): never cheek, never a rival
//   day          "YYYY-MM-DD" (UTC)
//   tags         the day's tags (contextOn): `back` marks a first visit after a week or more away
//   regard       "warm", "neutral" or "cool" (the layer's; neutral without it)
//   rival        the player is their rival (the layer's rival track): needles may be said
//   chattedToday whether the player has already had a chat with them today
//   ties         [{ other, name, kind }]: people they know (tiesOf), `name` the other's display words
//   place        { id, name }: a place to talk about, or null
//   topics       topics from sources (src/dialogue/topics.js), already for this person
//   lastWasCheek the player's last reply to this person was cheeky (never twice running)
//   seed         for the order the town's own topics are offered in
export function openConversation({ person, temperament = "sunny", clean = false, day, tags = new Set(), regard = "neutral", rival = false, chattedToday = false, ties = [], place = null, topics = [], lastWasCheek = false, seed = "conversation" } = {}) {
  if (!person?.key) return null;
  const temper = GREETINGS[temperament] ? temperament : "sunny";
  const greet = GREETINGS[temper];
  // A hand-written person (6.4): their own greeting when warm or neutral, their own answers, and a topic of their own.
  const stem = typeof person.chat === "string" && CHAT_STEM.test(person.chat) ? person.chat : null;
  const band = bandOf(regard);
  // One of the shared lines' variants, fixed for this person on this day (VARIANTS); a hand-written line is never varied.
  const salt = `${person.key}|${day}`;
  const shared = (key) => variantOf(key, salt);
  const greeting = chattedToday ? shared(greet.again) : tags.has?.("back") ? shared(greet.back) : stem && band !== "cool" ? chatKey(stem, "hi") : shared(greet[band]);

  // The sources' topics first, in kind order; then the town's own, shuffled by the day so no two days open alike.
  // A needle only where one may be said, and at most one in the conversation.
  const needleOk = mayNeedle({ temperament, clean, rival, regard });
  let needled = false;
  const fromSources = topics
    .map(cleanTopic)
    .filter(Boolean)
    .filter((t) => {
      if (!t.needle) return true;
      if (!needleOk || needled) return false;
      needled = true;
      return true;
    });
  const order = (t) => TOPIC_KINDS.indexOf(t.kind);
  fromSources.sort((a, b) => order(a) - order(b));
  const town = [];
  const rng = createSeededRng(`${seed}|${person.key}|${day}`);
  const tie = ties.filter((t) => t && t.other && t.name && TOPIC_LINES.someone.answer[t.kind]);
  if (tie.length) {
    const pick = tie[Math.floor(rng() * tie.length)];
    town.push(templateTopic("someone", temper, { id: `someone:${pick.other}`, vars: { other: pick.name }, answerBy: pick.kind, salt }));
  }
  if (place && place.name) town.push(templateTopic("place", temper, { id: `place:${place.id || "here"}`, vars: { place: place.name }, own: stem && chatKey(stem, "place"), salt }));
  town.push(templateTopic("weather", temper, { id: "weather", own: stem && chatKey(stem, "weather"), salt }));
  if (stem) town.push(ownTopic(stem));
  const seen = new Set();
  const all = [...fromSources, ...town.filter(Boolean)].filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));

  return {
    person: person.key,
    temperament: temper,
    clean: Boolean(clean),
    day,
    greeting: [line(greeting)],
    topics: all,
    done: [],
    at: "hub",
    cheekUsed: false,
    lastWasCheek: Boolean(lastWasCheek),
    counted: Boolean(chattedToday),
    ended: false,
  };
}

// What the hub offers now: up to MAX_TOPICS topics not yet talked about, then Goodbye, always last. A person with
// nothing left still has Goodbye.
export function hubTopics(conv) {
  if (!conv || conv.ended) return [];
  const left = conv.topics.filter((t) => !t.after && !conv.done.includes(t.id)).slice(0, MAX_TOPICS);
  return [...left.map((t) => ({ id: t.id, kind: t.kind, ask: t.ask })), { id: GOODBYE, kind: GOODBYE }];
}

// The player raises a topic. Returns { conv, lines, replies } (the person's answer and the player's replies), or
// { conv } unchanged for a topic that is not on offer.
export function raiseTopic(conv, topicId) {
  if (!conv || conv.ended) return { conv };
  if (topicId === GOODBYE) return { conv: goodbye(conv) };
  const topic = conv.topics.find((t) => t.id === topicId && !t.after && !conv.done.includes(t.id));
  if (!topic) return { conv };
  const replies = topic.replies.filter((r) => r.manner !== "cheeky" || mayOfferCheek(conv, topic, r));
  return { conv: { ...conv, at: topic.id }, lines: topic.lines, replies };
}

// The quest id a conversation's choice is filed under: the manner and the person, so the Ledger counts, person by
// person, how often each manner was chosen (src/rpg/regard.js reads it). parseChoice reverses it.
export function choiceQuest(manner, personKey) {
  return `conv:${manner}:${personKey}`;
}

export function parseChoice(quest) {
  const match = /^conv:(warm|curious|wry|cheeky):(.+)$/.exec(String(quest || ""));
  return match ? { manner: match[1], person: match[2] } : null;
}

// The player picks a reply to the topic in hand. Returns:
//   conv      back at the hub, the topic ticked
//   reaction  their answer: the reply's own `then` lines, or their temperament's reaction to its manner
//   landing   "likes", "neutral" or "dislikes" (never shown; the layer's Regard reads the manner, not this)
//   fact      the fact to report: { kind: "dialogue.chose", data: { quest, choice, manner } }
//   memory    what they will remember: { person, quest: "conv:<topic>", choice } (the Ledger's remember())
//   talked    true on the first reply of the day: the caller reports town.talked for them
//   mark      a story mark the reply earns (a commendation), or undefined
//   sided     a side taken in a feud ({ feud, person }), for the caller to report as town.sided, or undefined
//   rival     a rival's challenge answered ("yes" or "no", a layer's, step 6.8), for the caller to record, or undefined
//   next      when the reply leads on to a following topic: { lines, replies } of that topic, and conv is at it
// An unknown reply changes nothing and returns { conv }.
export function answer(conv, replyId) {
  if (!conv || conv.ended || conv.at === "hub") return { conv };
  const topic = conv.topics.find((t) => t.id === conv.at);
  const reply = topic?.replies.find((r) => r.id === replyId);
  if (!reply) return { conv };
  if (reply.manner === "cheeky" && !mayOfferCheek(conv, topic, reply)) return { conv };
  const lands = landing(conv.temperament, reply.manner);
  const reaction = reply.then?.length ? reply.then : reply.next ? [] : [line(variantOf(REACTIONS[conv.temperament][lands], `${conv.person}|${conv.day}`))];
  const cheek = reply.manner === "cheeky";
  const next = {
    ...conv,
    at: "hub",
    done: [...conv.done, topic.id],
    cheekUsed: conv.cheekUsed || cheek,
    lastWasCheek: cheek,
    counted: true,
  };
  const follow = reply.next ? next.topics.find((t) => t.id === reply.next && t.after === topic.id && !next.done.includes(t.id)) : null;
  const ahead = follow ? { ...next, at: follow.id } : next;
  return {
    conv: ahead,
    reaction,
    landing: lands,
    fact: { kind: "dialogue.chose", data: { quest: choiceQuest(reply.manner, conv.person), choice: `${topic.id}:${reply.id}`.slice(0, 80), manner: reply.manner } },
    memory: { person: conv.person, quest: `conv:${topic.id}`.slice(0, 80), choice: reply.id },
    talked: !conv.counted,
    ...(reply.mark ? { mark: reply.mark } : {}),
    ...(reply.side ? { sided: reply.side } : {}),
    ...(reply.rival ? { rival: reply.rival } : {}),
    ...(follow ? { next: { lines: follow.lines, replies: follow.replies.filter((r) => r.manner !== "cheeky") } } : {}),
  };
}

// Back to the hub without answering (the sheet's Back).
export function backToHub(conv) {
  if (!conv || conv.ended) return conv;
  return { ...conv, at: "hub" };
}

// Goodbye: always there, never a bad ending.
export function goodbye(conv) {
  if (!conv) return conv;
  return { ...conv, at: "hub", ended: true };
}

// A person's last remembered choice that has a callback line, newest first: `memories` as memoriesOf gives them
// (oldest first), `lineFor({ quest, choice })` the callback's key, or null when there is none for that choice.
export function recall(memories, lineFor) {
  const list = Array.isArray(memories) ? memories : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const key = typeof lineFor === "function" ? lineFor(list[i]) : null;
    if (key) return { ...list[i], key };
  }
  return null;
}
