import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems, usesGolfWord } from "@/dialogue/voice";
import { CHAT_PARTS, GREETINGS, REACTIONS, SHARED_FOR_EVERYONE, TOPIC_LINES, VARIANTS, chatKey, chatKeys, templateKeys, variantOf } from "@/dialogue/conversation-lines";
import { CAST } from "@/people/cast";
import { GOODBYE, MAX_TOPICS, TASTES, answer, mayNeedle, choiceQuest, goodbye, hubTopics, landing, mayOfferCheek, openConversation, parseChoice, raiseTopic, recall } from "@/dialogue/conversation";
import { layerTopics, setTopicSource } from "@/dialogue/topics";
import { TEMPERAMENTS } from "@/people/temperament";
import { TIE_KINDS } from "@/people/web";

const en = (key) => TRANSLATIONS.en[key];
const DAY = "2026-11-20";
const person = { key: "walker:angler" };
const base = { person, temperament: "prickly", day: DAY, tags: new Set() };

// A source's topic with a cheeky reply, for the cheek gate.
function cheekyTopic(kind = "weather", words = "That putt had a lot of length and no direction.") {
  return {
    id: `test:${kind}`,
    kind,
    ask: { key: "convAskWeather" },
    lines: [{ key: "convWeather_mischief" }],
    replies: [
      { id: "warm", manner: "warm", line: { key: "convReply_weather_warm" } },
      { id: "cheek", manner: "cheeky", line: { text: words }, words },
    ],
  };
}

describe("the conversation's lines", () => {
  it("have English words for every template key, within the voice rules", () => {
    const problems = [];
    for (const key of templateKeys()) {
      const text = en(key);
      if (!text) problems.push(`${key}: no English text`);
      else for (const p of lineProblems(text)) problems.push(`${key}: ${p.rule}`);
    }
    expect(problems).toEqual([]);
  });

  it("cover every temperament, every band, every tie kind and every manner of reply", () => {
    for (const t of TEMPERAMENTS) {
      expect(Object.keys(GREETINGS[t]).sort()).toEqual(["again", "back", "cool", "neutral", "warm"]);
      expect(Object.keys(REACTIONS[t]).sort()).toEqual(["dislikes", "likes", "neutral"]);
      expect(TASTES[t]).toBeTruthy();
      for (const kind of ["weather", "place", "intro"]) expect(TOPIC_LINES[kind].answer[t], `${kind} ${t}`).toBeTruthy();
    }
    for (const kind of TIE_KINDS) expect(TOPIC_LINES.someone.answer[kind], kind).toBeTruthy();
    for (const topic of Object.values(TOPIC_LINES)) expect(Object.keys(topic.replies).sort()).toEqual(["curious", "warm", "wry"]);
  });

  it("keep the player's placeholders out of every template (never about the player)", () => {
    for (const key of templateKeys()) expect(en(key), key).not.toMatch(/\{(player|name|you)\}/);
  });
});

// A shared line or one of its variants (VARIANTS).
const either = (key) => [key, ...(VARIANTS[key] || [])];

describe("a conversation", () => {
  it("is the same for the same inputs", () => {
    const a = openConversation({ ...base, ties: [{ other: "keeper:garage", name: "the Garage", kind: "rival" }], place: { id: "pond", name: "the duck pond" } });
    const b = openConversation({ ...base, ties: [{ other: "keeper:garage", name: "the Garage", kind: "rival" }], place: { id: "pond", name: "the duck pond" } });
    expect(a).toEqual(b);
  });

  it("opens with a greeting for the moment: by regard, again the same day, back after a while", () => {
    expect(openConversation({ ...base, regard: "warm" }).greeting[0].key).toBeOneOf(either("convHi_prickly_warm"));
    expect(openConversation({ ...base, regard: "cool" }).greeting[0].key).toBeOneOf(either("convHi_prickly_cool"));
    expect(openConversation({ ...base, regard: "nonsense" }).greeting[0].key).toBeOneOf(either("convHi_prickly_neutral"));
    expect(openConversation({ ...base, chattedToday: true }).greeting[0].key).toBeOneOf(either("convAgain_prickly"));
    expect(openConversation({ ...base, tags: new Set(["back"]) }).greeting[0].key).toBeOneOf(either("convBack_prickly"));
    expect(openConversation({ ...base, temperament: "dragon" }).greeting[0].key).toBeOneOf(either("convHi_sunny_neutral"));
  });

  it("varies a shared line by person and day, never a hand-written one, and keeps it fixed for that person that day", () => {
    for (const [key, more] of Object.entries(VARIANTS)) {
      expect(templateKeys(), key).toContain(key);
      expect(new Set(more).size, key).toBe(more.length);
      for (const variant of more) expect(variant.startsWith(`${key}_`), variant).toBe(true);
    }
    expect(variantOf("convWeather_sunny", "walker:hiker|2026-12-01")).toBe(variantOf("convWeather_sunny", "walker:hiker|2026-12-01"));
    const said = new Set(Array.from({ length: 60 }, (_, i) => variantOf("convWeather_sunny", `local:cinder-parish:local-${i}|2026-12-01`)));
    expect(said.size).toBe(either("convWeather_sunny").length);
    expect(variantOf("chatRecords_weather", "keeper:records|2026-12-01")).toBe("chatRecords_weather");
    const opened = (day) => openConversation({ ...base, day });
    expect(opened("2026-12-01").greeting).toEqual(opened("2026-12-01").greeting);
  });

  it("always offers Goodbye, last, and never more than four topics", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...cheekyTopic(), id: `q:${i}`, kind: "quest" }));
    const conv = openConversation({ ...base, topics: many, ties: [{ other: "keeper:garage", name: "the Garage", kind: "rival" }] });
    const hub = hubTopics(conv);
    expect(hub.at(-1).id).toBe(GOODBYE);
    expect(hub.length).toBe(MAX_TOPICS + 1);
    // With nothing but the weather, still the weather and Goodbye.
    const plain = hubTopics(openConversation(base));
    expect(plain.map((t) => t.id)).toEqual(["weather", GOODBYE]);
  });

  it("puts a source's topics first, quests before the town's small talk", () => {
    const conv = openConversation({ ...base, topics: [{ ...cheekyTopic("quest"), id: "q:1" }], place: { id: "pond", name: "the pond" } });
    expect(conv.topics[0].id).toBe("q:1");
  });

  it("drops a source's malformed topics rather than breaking", () => {
    const junk = [null, { id: "x" }, { id: "y", kind: "nope", ask: { key: "a" }, lines: [{ key: "b" }], replies: [{ id: "r", manner: "warm", line: { key: "c" } }] }, { id: GOODBYE, kind: "quest" }, { ...cheekyTopic(), replies: [] }];
    const conv = openConversation({ ...base, topics: junk });
    expect(conv.topics.map((t) => t.id)).toEqual(["weather"]);
  });

  it("answers a topic, ticks it, and says what to record", () => {
    let conv = openConversation({ ...base, temperament: "prickly" });
    const raised = raiseTopic(conv, "weather");
    expect(raised.lines[0].key).toBeOneOf(either("convWeather_prickly"));
    expect(raised.replies.map((r) => r.manner)).toEqual(["warm", "curious", "wry"]);
    const out = answer(raised.conv, "wry");
    expect(out.landing).toBe("likes");
    expect(out.reaction[0].key).toBeOneOf(either("convReact_prickly_likes"));
    expect(out.fact).toEqual({ kind: "dialogue.chose", data: { quest: choiceQuest("wry", "walker:angler"), choice: "weather:wry", manner: "wry" } });
    expect(parseChoice(out.fact.data.quest)).toEqual({ manner: "wry", person: "walker:angler" });
    expect(out.memory).toEqual({ person: "walker:angler", quest: "conv:weather", choice: "wry" });
    expect(out.talked).toBe(true);
    conv = out.conv;
    expect(conv.done).toEqual(["weather"]);
    expect(hubTopics(conv).map((t) => t.id)).toEqual([GOODBYE]);
    // The topic is gone; a second answer changes nothing.
    expect(raiseTopic(conv, "weather").conv).toBe(conv);
  });

  it("counts the chat once a day: never again after the first reply, nor when already chatted today", () => {
    const conv = openConversation({ ...base, place: { id: "pond", name: "the pond" } });
    const first = answer(raiseTopic(conv, "weather").conv, "warm");
    const second = answer(raiseTopic(first.conv, "place:pond").conv, "warm");
    expect(first.talked).toBe(true);
    expect(second.talked).toBe(false);
    const later = openConversation({ ...base, chattedToday: true });
    expect(answer(raiseTopic(later, "weather").conv, "warm").talked).toBe(false);
  });

  it("ignores replies it does not know, and Goodbye ends it", () => {
    const raised = raiseTopic(openConversation(base), "weather").conv;
    expect(answer(raised, "shout").conv).toBe(raised);
    const ended = goodbye(raised);
    expect(ended.ended).toBe(true);
    expect(hubTopics(ended)).toEqual([]);
    expect(raiseTopic(openConversation(base), GOODBYE).conv.ended).toBe(true);
  });

  it("files manners by temperament's taste, the same for everyone", () => {
    expect(landing("prickly", "warm")).toBe("dislikes");
    expect(landing("proper", "cheeky")).toBe("dislikes");
    expect(landing("sunny", "warm")).toBe("likes");
    expect(landing("shy", "wry")).toBe("neutral");
  });
});

describe("a cheeky reply", () => {
  const mischief = { ...base, temperament: "mischief" };
  const offered = (options, topic = cheekyTopic()) => raiseTopic(openConversation({ ...options, topics: [topic] }), topic.id).replies.some((r) => r.manner === "cheeky");

  it("is offered on golf talk, to a person who likes wry answers, with a golf word", () => {
    expect(offered(mischief)).toBe(true);
    expect(usesGolfWord(cheekyTopic().replies[1].words)).toBe(true);
  });

  it("is never offered to a clean person, or to anyone who does not like wry answers", () => {
    expect(offered({ ...mischief, clean: true })).toBe(false);
    expect(offered({ ...mischief, temperament: "proper" })).toBe(false);
    expect(offered({ ...mischief, temperament: "sunny" })).toBe(false);
  });

  it("is never offered on someone's news, a quest, the Ministry or a gift", () => {
    for (const kind of ["news", "quest", "inspector", "gift", "someone"]) expect(offered(mischief, cheekyTopic(kind)), kind).toBe(false);
  });

  it("needs a golf word and nothing from the blocklist", () => {
    expect(offered(mischief, cheekyTopic("weather", "Lovely day, lovely day."))).toBe(false);
    expect(offered(mischief, cheekyTopic("weather", "One more putt and then a pint."))).toBe(false);
  });

  it("is never the only reply, never twice in a conversation, never twice running", () => {
    const lone = { ...cheekyTopic(), replies: [cheekyTopic().replies[1]] };
    expect(offered(mischief, lone)).toBe(false);
    expect(offered({ ...mischief, lastWasCheek: true })).toBe(false);
    const two = [cheekyTopic(), { ...cheekyTopic("place"), id: "test:place2" }];
    let conv = openConversation({ ...mischief, topics: two });
    const out = answer(raiseTopic(conv, "test:weather").conv, "cheek");
    expect(out.fact.data.manner).toBe("cheeky");
    conv = out.conv;
    expect(raiseTopic(conv, "test:place2").replies.some((r) => r.manner === "cheeky")).toBe(false);
    expect(mayOfferCheek(conv, conv.topics[1], conv.topics[1].replies[1])).toBe(false);
  });

  it("cannot be answered when it would not be offered", () => {
    const raised = raiseTopic(openConversation({ ...mischief, clean: true, topics: [cheekyTopic()] }), "test:weather").conv;
    expect(answer(raised, "cheek").conv).toBe(raised);
  });
});

describe("memory", () => {
  it("brings up the newest remembered choice that has a line", () => {
    const memories = [
      { day: "2026-11-01", quest: "conv:moon", choice: "never" },
      { day: "2026-11-02", quest: "conv:weather", choice: "warm" },
    ];
    const lineFor = ({ quest, choice }) => (quest === "conv:moon" && choice === "never" ? "convRecallMoon" : null);
    expect(recall(memories, lineFor)).toEqual({ ...memories[0], key: "convRecallMoon" });
    expect(recall([], lineFor)).toBe(null);
    expect(recall(null, lineFor)).toBe(null);
  });
});

describe("topics from a layer", () => {
  it("are asked for the person, and a source that throws is skipped", () => {
    const stopA = setTopicSource("a", (key) => [{ id: `a:${key}`, kind: "quest" }]);
    const stopB = setTopicSource("b", () => {
      throw new Error("no");
    });
    const errors = console.error;
    console.error = () => {};
    try {
      expect(layerTopics("walker:angler")).toEqual([{ id: "a:walker:angler", kind: "quest", source: "a" }]);
    } finally {
      console.error = errors;
      stopA();
      stopB();
    }
    expect(layerTopics("walker:angler")).toEqual([]);
  });
});

describe("the boundary", () => {
  it("keeps the conversation engine pure: no layer, no React, no three.js", () => {
    for (const file of ["src/dialogue/conversation.js", "src/dialogue/conversation-lines.js", "src/dialogue/topics.js"]) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/from ["']@\/rpg\//);
      expect(text, file).not.toMatch(/from ["']react["']/);
      expect(text, file).not.toMatch(/from ["'][^"']*three/);
    }
  });
});

describe("a needle in a conversation", () => {
  const needleTopic = (id = "rival:duel", replies = ["warm", "wry"]) => ({
    id,
    kind: "rival",
    ask: { key: "convAskWeather" },
    lines: [{ text: "Three putts on the windmill. The windmill sends its regards.", needle: true }],
    replies: replies.map((m) => ({ id: m, manner: m, line: { key: `convReply_weather_${m}` } })),
  });
  const ids = (options, topics = [needleTopic()]) => openConversation({ ...base, ...options, topics }).topics.map((t) => t.id);

  it("may be said by a prickly or mischief person to their rival, or to a player who has cooled them", () => {
    expect(mayNeedle({ temperament: "prickly", rival: true })).toBe(true);
    expect(mayNeedle({ temperament: "mischief", regard: "cool" })).toBe(true);
    expect(ids({ temperament: "prickly", rival: true })).toContain("rival:duel");
  });

  it("is never said by anyone else, nor by anyone clean, nor to a player on good terms", () => {
    expect(mayNeedle({ temperament: "sunny", rival: true })).toBe(false);
    expect(mayNeedle({ temperament: "prickly", rival: true, clean: true })).toBe(false);
    expect(mayNeedle({ temperament: "prickly", regard: "warm" })).toBe(false);
    expect(ids({ temperament: "sunny", rival: true })).not.toContain("rival:duel");
    expect(ids({ temperament: "prickly" })).not.toContain("rival:duel");
  });

  it("comes at most once a conversation, and always with a kind answer to give", () => {
    const two = [needleTopic("rival:a"), needleTopic("rival:b")];
    expect(ids({ temperament: "prickly", rival: true }, two).filter((id) => id.startsWith("rival:"))).toEqual(["rival:a"]);
    expect(ids({ temperament: "prickly", rival: true }, [needleTopic("rival:c", ["wry", "curious"])])).not.toContain("rival:c");
  });
});

// --- The hand-written sets (step 6.4) ---

describe("the hand-written sets", () => {
  const written = Object.entries({ ...CAST.keepers, ...CAST.walkers, ...CAST.households }).filter(([, entry]) => entry.chat);
  const en = TRANSLATIONS.en;

  it("belong to the eight keepers and the six rival candidates, and nobody else", () => {
    expect(written.map(([key]) => key).sort()).toEqual(["angler", "booth", "clubhouse", "gazette", "garage", "magician", "pirate-captain", "post", "proshop", "records", "workshop"].sort());
    expect(Object.keys(CAST.keepers).every((key) => CAST.keepers[key].chat)).toBe(true);
  });

  it("have every part written, in the townsfolk's voice", () => {
    for (const [key, entry] of written) {
      for (const stringKey of chatKeys(entry.chat)) {
        const text = en[stringKey];
        expect(text, stringKey).toBeTruthy();
        expect(lineProblems(text.replace("{place}", "Pink Beak Atoll")), stringKey).toEqual([]);
        expect(text, stringKey).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
      }
      expect(en[chatKey(entry.chat, "place")], key).toContain("{place}");
      // Three different replies, each with its own answer.
      expect(new Set(["own_warm", "own_curious", "own_wry"].map((part) => en[chatKey(entry.chat, part)])).size).toBe(3);
    }
    expect(CHAT_PARTS).toHaveLength(11);
  });

  it("cover every topic kind the town gives, or say why not", () => {
    const handWritten = ["weather", "place", "news"];
    for (const kind of ["weather", "place", "someone", "intro"]) expect(handWritten.includes(kind) || Boolean(SHARED_FOR_EVERYONE[kind]), kind).toBe(true);
  });

  it("are used in the conversation: their greeting, their answers and a topic of their own", () => {
    const person = { key: "keeper:garage", chat: "Garage" };
    const conv = openConversation({ person, temperament: "prickly", day: "2026-11-14", place: { id: "pink-beak-atoll", name: "Pink Beak Atoll" } });
    expect(conv.greeting[0].key).toBe("chatGarage_hi");
    const weather = conv.topics.find((topic) => topic.id === "weather");
    expect(weather.lines[0].key).toBe("chatGarage_weather");
    expect(conv.topics.find((topic) => topic.kind === "place").lines[0]).toEqual({ key: "chatGarage_place", vars: { place: "Pink Beak Atoll" } });
    const own = conv.topics.find((topic) => topic.id === "own:Garage");
    expect(own.ask.key).toBe("chatGarage_ownAsk");
    const raised = raiseTopic(conv, "own:Garage");
    const reply = answer(raised.conv, "curious");
    expect(reply.reaction[0].key).toBe("chatGarage_ownThen_curious");
    // Cool, again and back keep the shared greetings; a stem that is not a stem is ignored.
    expect(openConversation({ person, temperament: "prickly", day: "2026-11-14", regard: "cool" }).greeting[0].key).not.toMatch(/^chat/);
    expect(openConversation({ person, temperament: "prickly", day: "2026-11-14", chattedToday: true }).greeting[0].key).not.toMatch(/^chat/);
    expect(openConversation({ person: { key: "x", chat: "../evil" }, day: "2026-11-14" }).topics.some((topic) => topic.id.startsWith("own:"))).toBe(false);
  });
});
