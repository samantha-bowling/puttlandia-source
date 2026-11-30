import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { handleFact } from "@/rpg/runtime";
import { remember } from "@/lib/ledger";
import { REGARD_INPUTS, regardOf } from "@/rpg/regard";
import { trackOf } from "@/rpg/tracks";
import { temperamentOf } from "@/people/temperament";
import { answer, choiceQuest, openConversation, raiseTopic, TASTES } from "@/dialogue/conversation";
import { conversationTopics } from "@/rpg/conversation";
import { feudIdOf, feudTopics, sidedIn } from "@/rpg/conversation/feuds";
import { feudsOn } from "@/people/web";
import { chatPerson } from "@/rpg/conversation/session";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { feudMark } from "@/rpg/side-marks";

// Milestone 6, step 6.7: manners land through Regard, and sides are taken in a feud from a topic.

const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
const day = (n) => new Date(Date.parse("2026-12-01T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const at = (d, device = "a") => ({ device, now: Date.parse(`${d}T10:00:00Z`) });
const chat = (state, person, manner, n, device = "a") => {
  let next = handleFact(state, { kind: "town.talked", data: { person, chat: true } }, at(day(n), device));
  next = handleFact(next, { kind: "dialogue.chose", data: { quest: choiceQuest(manner, person), choice: `t:${manner}`, manner } }, at(day(n), device));
  return next;
};

// Two people of the town by temperament: one who likes wry (prickly or mischief), one who dislikes cheek (proper or shy).
function someone(test) {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    for (const district of ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) {
      const key = `local:${district}:r${n}`;
      if (test(temperamentOf(key))) return key;
    }
  }
  throw new Error("nobody found");
}
const WRY = someone((t) => TASTES[t].likes.includes("wry"));
const PEDANT = someone((t) => TASTES[t].dislikes.includes("cheeky") && !TASTES[t].likes.includes("wry"));

describe("manners through Regard", () => {
  it("adds its inputs at the end of REGARD_INPUTS, after milestone 3's", () => {
    // Milestone 5's favour input was appended after them (and 3.7's screens' puzzling gift after that).
    expect(REGARD_INPUTS.map((i) => i.id).slice(4, 6)).toEqual(["manner-liked", "manner-disliked"]);
    expect(REGARD_INPUTS.map((i) => i.id)[6]).toBe("favour");
    expect(REGARD_INPUTS.slice(0, 4).map((i) => i.id)).toEqual(["talk", "gift", "sided-with", "sided-against"]);
  });

  it("warms a wry-liker faster to wry than to warm", () => {
    let wry = playing();
    let plain = playing();
    for (let n = 0; n < 8; n++) {
      wry = chat(wry, WRY, "wry", n);
      plain = chat(plain, WRY, "curious", n);
    }
    expect(trackOf(wry.ledger, "friendship", WRY).points).toBe(16);
    expect(trackOf(plain.ledger, "friendship", WRY).points).toBe(8);
    expect(trackOf(wry.ledger, "friendship", WRY).step).toBeGreaterThan(trackOf(plain.ledger, "friendship", WRY).step);
  });

  it("counts a liked manner once a day, and once on two devices", () => {
    let state = playing();
    state = chat(state, WRY, "wry", 0);
    state = chat(state, WRY, "wry", 0);
    let other = chat(playing(), WRY, "wry", 0, "b");
    const joined = mergeMinistry(sanitizeMinistry(state), sanitizeMinistry(other));
    expect(trackOf(state.ledger, "friendship", WRY).points).toBe(2);
    expect(trackOf(joined.ledger, "friendship", WRY).points).toBe(2);
    other = chat(other, WRY, "wry", 1, "b");
    expect(trackOf(mergeMinistry(sanitizeMinistry(state), sanitizeMinistry(other)).ledger, "friendship", WRY).points).toBe(4);
  });

  it("cools a pedant at cheek, and never lowers a friendship step", () => {
    let state = playing();
    for (let n = 0; n < 16; n++) state = chat(state, PEDANT, "curious", n);
    const step = trackOf(state.ledger, "friendship", PEDANT).step;
    expect(regardOf(state.ledger, PEDANT, { day: day(16) }).band).toBe("warm");
    // Cheek twice in one chat (the second once more than once a day): cool that day, and the friend is still a friend.
    state = handleFact(state, { kind: "dialogue.chose", data: { quest: choiceQuest("cheeky", PEDANT), choice: "a", manner: "cheeky" } }, at(day(20)));
    state = handleFact(state, { kind: "dialogue.chose", data: { quest: choiceQuest("cheeky", PEDANT), choice: "b", manner: "cheeky" } }, at(day(20)));
    const r = regardOf(state.ledger, PEDANT, { day: day(20) });
    expect(r.band).toBe("cool");
    expect(r.step).toBe(step);
    expect(trackOf(state.ledger, "friendship", PEDANT).step).toBe(step);
    // It fades.
    expect(regardOf(state.ledger, PEDANT, { day: day(31) }).band).toBe("warm");
  });

  it("never files a forged liked row", () => {
    const state = handleFact(playing(), { kind: "dialogue.chose", data: { quest: `${WRY}:liked`, choice: "x" } }, at(day(0)));
    expect(trackOf(state.ledger, "friendship", WRY).points).toBe(0);
  });
});

// A live feud, its two people, and a ledger.
function liveFeud() {
  for (let n = 0; n < 400; n++) {
    const d = new Date(Date.parse("2026-11-15T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
    const feud = feudsOn(d)[0];
    if (feud) return { d, feud };
  }
  throw new Error("no feud");
}

describe("taking sides from a topic", () => {
  const { d, feud } = liveFeud();
  const names = (key) => (key === feud.a ? "Ada" : key === feud.b ? "Bea" : "");
  const topicsFor = (ledger, person) => feudTopics({ person, ledger, feuds: [feud], nameOf: names, subjectOf: () => "the marrow show" });

  it("is raised only by either of the feud's two, once, with three replies; keeping out is always there", () => {
    const ledger = playing().ledger;
    expect(topicsFor(ledger, "local:nobody:here")).toEqual([]);
    const [topic] = topicsFor(ledger, feud.a);
    expect(topic.id).toBe(feudMark(feudIdOf(feud)));
    expect(topic.replies.map((r) => [r.manner, r.side?.person || null])).toEqual([["warm", feud.a], ["curious", feud.b], ["wry", null]]);
    expect(topicsFor(ledger, feud.b)[0].replies[0].side.person).toBe(feud.b);
  });

  it("reports the notice board's own fact through the conversation, and is not raised again", () => {
    const [topic] = topicsFor(playing().ledger, feud.a);
    const conv = openConversation({ person: { key: feud.a }, temperament: "prickly", day: d, topics: [topic], seed: "x" });
    const raised = raiseTopic(conv, topic.id);
    expect(raised.replies.length).toBe(3);
    const result = answer(raised.conv, "warm");
    expect(result.sided).toEqual({ feud: feudIdOf(feud), person: feud.a });
    let state = handleFact(playing(), { kind: "town.sided", data: result.sided }, at(d));
    expect(sidedIn(state.ledger, feud)).toBe(true);
    expect(regardOf(state.ledger, feud.b, { day: d }).band).toBe("cool");
    expect(topicsFor(state.ledger, feud.a)).toEqual([]);
    expect(topicsFor(state.ledger, feud.b)).toEqual([]);
    // Keeping out of it with one person: they don't raise it again; the other still may.
    state = playing();
    state = { ...state, ledger: remember(state.ledger, feud.a, { day: d, quest: `conv:${feudMark(feudIdOf(feud))}`, choice: "wry", at: 1 }) };
    expect(topicsFor(state.ledger, feud.a)).toEqual([]);
    expect(topicsFor(state.ledger, feud.b).length).toBe(1);
  });

  it("drops a malformed side and keeps the topic's other replies", () => {
    const [topic] = topicsFor(playing().ledger, feud.a);
    const bad = { ...topic, replies: topic.replies.map((r) => ({ ...r, side: r.side ? { feud: 5, person: { x: 1 } } : undefined })) };
    const conv = openConversation({ person: { key: feud.a }, temperament: "prickly", day: d, topics: [bad], seed: "x" });
    const result = answer(raiseTopic(conv, topic.id).conv, "warm");
    expect(result.sided).toBeUndefined();
    expect(result.fact.kind).toBe("dialogue.chose");
  });

  it("comes from the layer's topic source for a live feud, with names and words; the residents can be chatted with", () => {
    expect(chatPerson(feud.a, d)?.displayName).toBeTruthy();
    expect(chatPerson("resident:nobody-here", d)).toBe(null);
    const topics = conversationTopics(playing(), feud.a, { day: d });
    const ids = topics.map((t) => t.id);
    expect(ids).toContain(feudMark(feudIdOf(feud)));
    expect(conversationTopics(playing(), feud.a, { day: "2026-01-01" }).some((t) => t.kind === "feud")).toBe(false);
  });

  it("has every line in the voice", () => {
    const en = TRANSLATIONS.en;
    for (const key of Object.keys(en).filter((k) => k.startsWith("convFeud") || k === "convAskFeud")) {
      expect(lineProblems(en[key].replace(/\{other\}/g, "Bea").replace(/\{subject\}/g, "the marrow show")), key).toEqual([]);
    }
  });
});
