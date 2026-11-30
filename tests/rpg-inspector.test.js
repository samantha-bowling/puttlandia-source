import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems, usesGolfWord } from "@/dialogue/voice";
import { answer, hubTopics, openConversation, raiseTopic } from "@/dialogue/conversation";
import { emptyLedger, markStory } from "@/lib/ledger";
import { auditMark, inspectorTopics, ministryMomentThisWeek, permitsHeld, weekKey } from "@/rpg/conversation/inspector";
import { conversationTopics } from "@/rpg/conversation";

const en = (key) => TRANSLATIONS.en[key];
const DAY = "2026-11-18"; // a Wednesday
const permits = { issued: { "permit-spirit-level": { day: "2026-11-10" } } };
const person = { key: "keeper:records" };
const topics = (extra = {}) => inspectorTopics({ person: person.key, ledger: emptyLedger(), quests: {}, permits, day: DAY, ...extra });

describe("the Inspector's audit", () => {
  it("is offered to a player holding a permit, once a week", () => {
    expect(topics().map((t) => t.id)).toEqual(["inspector:form", "inspector:q2", "inspector:q3"]);
    expect(weekKey("2026-11-16")).toBe(weekKey("2026-11-22"));
    expect(weekKey("2026-11-22")).not.toBe(weekKey("2026-11-23"));
  });

  it("is never offered without a permit", () => {
    expect(topics({ permits: undefined })).toEqual([]);
    expect(topics({ permits: { issued: {} } })).toEqual([]);
    expect(permitsHeld({ issued: { "Bad Id!": {}, "permit-gimme": {} } })).toEqual(["permit-gimme"]);
  });

  it("is not offered again in a week that has had it", () => {
    const ledger = markStory(emptyLedger(), auditMark(DAY));
    expect(topics({ ledger })).toEqual([]);
    expect(topics({ ledger, day: "2026-11-24" }).length).toBe(3);
  });

  it("gives way to a Fold interlude open now, or finished this week (C13)", () => {
    const open = { "fold-gazette": { at: "2026-11-17", done: "", aside: false } };
    const thisWeek = { "fold-gazette": { at: "2026-11-10", done: "2026-11-17", aside: false } };
    const lastWeek = { "fold-gazette": { at: "2026-11-09", done: "2026-11-10", aside: false } };
    expect(ministryMomentThisWeek({ ledger: emptyLedger(), quests: open, day: DAY })).toBe(true);
    expect(topics({ quests: open })).toEqual([]);
    expect(topics({ quests: thisWeek })).toEqual([]);
    expect(topics({ quests: lastWeek }).length).toBe(3);
    expect(topics({ quests: { "pere-plaid": { at: "2026-11-17", done: "" } } }).length).toBe(3);
  });

  it("plays its three questions in order, cannot be failed, and always ends in the commendation", () => {
    for (const manner of ["warm", "curious", "wry"]) {
      let conv = openConversation({ person, temperament: "proper", day: DAY, topics: topics() });
      // Only the form is on the hub; the questions follow from it.
      expect(hubTopics(conv).map((t) => t.id)).toEqual(["inspector:form", "weather", "goodbye"]);
      const start = raiseTopic(conv, "inspector:form");
      expect(start.lines.map((l) => l.key)).toEqual(["convInspectorTopic", "convInspectorQ1"]);
      let out = answer(start.conv, manner);
      expect(out.next.lines[0].key).toBe("convInspectorQ2");
      out = answer(out.conv, manner);
      expect(out.next.lines[0].key).toBe("convInspectorQ3");
      out = answer(out.conv, manner);
      expect(out.mark).toBe(auditMark(DAY));
      expect(out.reaction[0].key).toBe(manner === "wry" ? "convInspectorNoted" : "convInspectorCommended");
      conv = out.conv;
      expect(conv.at).toBe("hub");
      expect(hubTopics(conv).map((t) => t.id)).toEqual(["weather", "goodbye"]);
    }
  });

  it("speaks in the Ministry's register: every line within the rules, none of them cheeky", () => {
    const keys = topics().flatMap((t) => [t.ask.key, ...t.lines.map((l) => l.key), ...t.replies.flatMap((r) => [r.line.key, ...(r.then || []).map((l) => l.key)])]);
    for (const key of new Set(keys)) {
      expect(en(key), key).toBeTruthy();
      expect(lineProblems(en(key)), key).toEqual([]);
    }
    for (const t of topics()) for (const r of t.replies) expect(r.manner).not.toBe("cheeky");
    // Golf words are not needed here, but the Ministry's lines stay clean of the townsfolk's double meanings.
    expect(keys.filter((key) => usesGolfWord(en(key)) && /shaft|stiff|length/i.test(en(key)))).toEqual([]);
  });
});

describe("the layer's topics", () => {
  it("are none for a player who has not taken up the Ministry", () => {
    expect(conversationTopics({ optIn: "declined", ledger: emptyLedger(), permits }, person.key, { day: DAY })).toEqual([]);
    expect(conversationTopics({ optIn: "accepted", ledger: emptyLedger(), permits }, person.key, { day: DAY }).length).toBe(3);
  });
});
