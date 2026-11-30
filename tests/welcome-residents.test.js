import { describe, expect, it } from "vitest";
import { emptyLedger, markStory, memoriesOf, mergeLedgers, remember } from "@/lib/ledger";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { openConversation, raiseTopic, answer } from "@/dialogue/conversation";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { placeOf, PUTTINGTON } from "@/rpg/census";
import { conversationTopics } from "@/rpg/conversation/index";
import { WELCOME_MEMORY, WELCOME_TOPIC, arrivalsOn, welcomeDue, welcomeTopics } from "@/rpg/welcome-residents";

// Milestone 7, welcoming a new resident (R5; as built B12).

const en = TRANSLATIONS.en;
// A day with someone new in town.
function dayWithNewcomer() {
  for (let d = 0; d < 120; d += 1) {
    const day = new Date(Date.UTC(2026, 10, 1 + d)).toISOString().slice(0, 10);
    if (residentsOn(day).some((r) => r.newcomer)) return day;
  }
  throw new Error("no newcomer in four months");
}
const DAY = dayWithNewcomer();
const NEW = arrivalsOn(DAY)[0];
const filed = () => ({ optIn: "accepted", quests: {}, ledger: markStory(emptyLedger(), "volume-one:filed") });

describe("welcoming a new resident", () => {
  it("finds this week's arrivals, and only those still in town", () => {
    const keys = residentsOn(DAY).filter((r) => r.newcomer).map((r) => residentKey(r.id));
    expect(arrivalsOn(DAY)).toEqual(keys);
    expect(keys.length).toBeGreaterThan(0);
    expect(placeOf(NEW)).toBe(PUTTINGTON);
  });

  it("is due only once Volume One is filed, and only until they have been welcomed", () => {
    expect(welcomeDue({ optIn: "accepted", quests: {}, ledger: emptyLedger() }, NEW, DAY)).toBe(false);
    expect(welcomeDue({ ...filed(), optIn: "declined" }, NEW, DAY)).toBe(false);
    expect(welcomeDue(filed(), NEW, DAY)).toBe(true);
    expect(welcomeDue(filed(), "keeper:post", DAY)).toBe(false);
    const after = { ...filed(), ledger: remember(filed().ledger, NEW, { day: DAY, quest: WELCOME_MEMORY, choice: "warm", at: 0 }) };
    expect(welcomeDue(after, NEW, DAY)).toBe(false);
  });

  it("is never offered twice, however many chats push the welcome's own memory out (second review)", () => {
    let ledger = remember(filed().ledger, NEW, { day: DAY, quest: WELCOME_MEMORY, choice: "warm", at: 1 });
    for (let i = 0; i < 12; i += 1) ledger = remember(ledger, NEW, { day: DAY, quest: `conv:weather-${i}`, choice: "warm", at: 2 + i });
    expect(memoriesOf(ledger, NEW).some((m) => m.quest === WELCOME_MEMORY)).toBe(false);
    expect(welcomeDue({ ...filed(), ledger }, NEW, DAY)).toBe(false);
    // Joined with a device that never chatted with them, still not offered.
    expect(welcomeDue({ ...filed(), ledger: mergeLedgers(filed().ledger, ledger) }, NEW, DAY)).toBe(false);
  });

  it("is the first word: not offered to someone the player has already chatted with", () => {
    const chatted = remember(filed().ledger, NEW, { day: DAY, quest: "conv:weather", choice: "warm", at: 1 });
    expect(welcomeDue({ ...filed(), ledger: chatted }, NEW, DAY)).toBe(false);
  });

  it("is a conversation topic the sheet keeps, and answering it is remembered as the welcome", () => {
    const topics = conversationTopics(filed(), NEW, { day: DAY });
    expect(topics[0].id).toBe(WELCOME_TOPIC);
    const conv = openConversation({ person: { key: NEW }, temperament: "shy", clean: true, day: DAY, topics });
    const raised = raiseTopic(conv, WELCOME_TOPIC);
    // Three welcomes, all kind, so none cools a newcomer who dislikes a manner (review).
    expect(raised.replies.map((r) => r.id)).toEqual(["warm", "curious", "wry"]);
    expect(raised.replies.every((r) => r.manner === "warm")).toBe(true);
    const out = answer(raised.conv, "curious");
    expect(out.memory).toEqual({ person: NEW, quest: WELCOME_MEMORY, choice: "curious" });
    expect(out.reaction.length).toBe(1);
  });

  it("says every line in the house voice, within a bubble, with no emoji", () => {
    const keys = Object.keys(en).filter((k) => k.startsWith("cmpWelcome"));
    expect(keys.length).toBe(25);
    expect(en.cmpWelcomeHello_proper_0).not.toMatch(/known/);
    for (const key of keys) expect(lineProblems(en[key]), key).toEqual([]);
    for (const topic of welcomeTopics(filed(), NEW, { day: DAY })) for (const l of [topic.ask, ...topic.lines, ...topic.replies.flatMap((r) => [r.line, ...r.then])]) expect(Object.hasOwn(en, l.key), l.key).toBe(true);
  });
});
