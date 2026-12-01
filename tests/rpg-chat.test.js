import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { onFact } from "@/lib/facts";
import { hasStory, memoriesOf } from "@/lib/ledger";
import { resetSave } from "@/lib/player-store";
import { townKeepers } from "@/people/registry";
import { accept, handleFact } from "@/rpg/runtime";
import { emptyState, getState, updateState } from "@/rpg/store";
import { FIRST_MARK, SEEN_MARK, chatContext, chattedToday, conversationNow, endChat, hubNow, lastWasCheekWith, raise, reply, startChat } from "@/rpg/conversation/session";
import { choiceQuest } from "@/dialogue/conversation";
import { temperamentOf } from "@/people/temperament";
import { dayKey } from "@/lib/clock";
import { updateSave } from "@/lib/player-store";
import { ChatDocketLine, ChatKey, Notebook, lineText } from "@/rpg/ui/Chat";

// Conversations, the layer's side (Ministry Permits milestone 6, step 6.3): the Chat key, the notebook and what a
// reply records.

const person = townKeepers()[0].key;
const fakeErrands = () => {
  const calls = [];
  return {
    calls,
    talk: (key, options) => {
      calls.push(["talk", key, options?.shot || "two"]);
      return Promise.resolve(true);
    },
    endTalk: () => {
      calls.push(["endTalk"]);
      return true;
    },
  };
};
const play = () => updateState(() => accept(emptyState(), Date.now()));
let facts = [];
let stopFacts = null;

beforeEach(() => {
  resetSave();
  endChat();
  facts = [];
  stopFacts = onFact((fact) => facts.push(fact));
});
afterEach(() => {
  stopFacts?.();
  endChat();
});

describe("a chat", () => {
  it("opens only for a player who took up the Ministry", () => {
    expect(startChat({ personKey: person, lang: "en" })).toBe(false);
    expect(conversationNow()).toBe(null);
    play();
    expect(startChat({ personKey: "nobody:here", lang: "en" })).toBe(false);
  });

  it("walks up, greets, offers topics with Goodbye last, and spends the key's one pulse", async () => {
    play();
    const errands = fakeErrands();
    expect(startChat({ personKey: person, errands, lang: "en" })).toBe(true);
    const session = conversationNow();
    expect(errands.calls[0]).toEqual(["talk", person, "two"]);
    expect(session.lines.length).toBeGreaterThan(0);
    expect(lineText(session.lines[0], "en")).not.toMatch(/^conv/);
    const hub = hubNow(session);
    expect(hub.at(-1).id).toBe("goodbye");
    expect(hub.length).toBeGreaterThan(1);
    expect(hasStory(getState().ledger, SEEN_MARK)).toBe(true);
    await Promise.resolve();
    expect(conversationNow().arrived).toBe(true);
  });

  it("records a reply: the choice, a chat counted once a day, a memory, and the first chat", () => {
    play();
    const errands = fakeErrands();
    startChat({ personKey: person, errands, lang: "en" });
    conversationNow().arrived = true;
    raise("weather");
    const replies = conversationNow().replies;
    expect(replies.length).toBeGreaterThan(1);
    reply(replies[0].id);
    expect(facts.map((fact) => fact.kind)).toEqual(["dialogue.chose", "town.talked"]);
    expect(facts[1].data).toEqual({ person, chat: true });
    expect(facts[0].data.manner).toBe(replies[0].manner);
    const day = new Date().toISOString().slice(0, 10);
    expect(memoriesOf(getState().ledger, person).some((memory) => memory.quest === "conv:weather")).toBe(true);
    expect(chattedToday(getState().ledger, person, day)).toBe(true);
    expect(hasStory(getState().ledger, FIRST_MARK)).toBe(true);
    // No reverse shot after a reply: the camera holds on the person (the owner, 2026-11-30).
    expect(errands.calls.some(([what, , shot]) => what === "talk" && shot === "reverse")).toBe(false);
    // Back at the hub, the topic ticked.
    expect(conversationNow().replies).toBe(null);
    expect(hubNow(conversationNow()).some((topic) => topic.id === "weather")).toBe(false);
    // A second chat the same day does not count again.
    endChat();
    facts = [];
    startChat({ personKey: person, lang: "en" });
    const second = hubNow(conversationNow()).find((topic) => topic.id !== "goodbye");
    raise(second.id);
    reply(conversationNow().replies[0].id);
    expect(facts.map((fact) => fact.kind)).toEqual(["dialogue.chose"]);
  });

  it("ends on Goodbye, giving the camera back", () => {
    play();
    const errands = fakeErrands();
    startChat({ personKey: person, errands, lang: "en" });
    raise("goodbye");
    expect(conversationNow()).toBe(null);
    expect(errands.calls.at(-1)).toEqual(["endTalk"]);
  });
});

describe("the pieces on screen", () => {
  it("draw nothing for a player who has not taken up the Ministry, and nothing in the server render", () => {
    expect(renderToString(createElement(ChatKey, { person, speaker: "Someone", lang: "en" }))).toBe("");
    expect(renderToString(createElement(Notebook, { lang: "en" }))).toBe("");
    expect(renderToString(createElement(ChatDocketLine, { lang: "en" }))).toBe("");
  });

  it("are filled only with the conversations flag on", () => {
    const mount = readFileSync("src/rpg/mount.js", "utf8");
    const block = mount.slice(mount.indexOf("if (readFlags().ministry.conversations) {"));
    const inside = block.slice(0, block.indexOf("\n  }\n"));
    for (const slot of ["town.bubbleKeys", "town.overlay", "district.overlay"]) {
      const fills = mount.match(new RegExp(`fillSlot\\("${slot.replace(".", "\\.")}", \\{ id: "ministry-chat"`, "g")) || [];
      expect(fills.length, slot).toBe(1);
      expect(inside, slot).toContain(`fillSlot("${slot}", { id: "ministry-chat"`);
    }
  });
});

// Review A3 (2026-11-17): a chat is opened with the person's regard, the day's tags, the place and the cheek history,
// not only the engine when called directly.
describe("what a chat knows when it opens", () => {
  const touchy = townKeepers().find((p) => ["proper", "shy"].includes(temperamentOf(p.key)))?.key;
  const cheekAt = (who, now) =>
    updateState((state) => handleFact(state, { kind: "dialogue.chose", data: { quest: choiceQuest("cheeky", who), choice: "weather:x", manner: "cheeky" } }, { device: "a", now }));

  it("greets coolly someone the player has cooled, and remembers the last reply was cheeky", () => {
    play();
    expect(touchy).toBeTruthy();
    cheekAt(touchy, Date.now());
    expect(lastWasCheekWith(getState().ledger, touchy)).toBe(true);
    expect(chatContext(getState(), touchy, { day: dayKey() }).regard).toBe("cool");
    startChat({ personKey: touchy, lang: "en" });
    expect(conversationNow().conv.lastWasCheek).toBe(true);
    expect(conversationNow().lines[0].key).toMatch(/_cool(_\d+)?$/);
  });

  it("offers the place topic where the place has a name", () => {
    play();
    startChat({ personKey: person, place: "puttington", placeName: "Puttington", lang: "en" });
    expect(hubNow(conversationNow()).some((topic) => topic.id === "place:puttington")).toBe(true);
    endChat();
    startChat({ personKey: person, lang: "en" });
    expect(hubNow(conversationNow()).some((topic) => topic.id.startsWith("place:"))).toBe(false);
  });

  it("greets the player back after a week away", () => {
    play();
    const today = dayKey();
    const weekAgo = new Date(Date.parse(`${today}T12:00:00Z`) - 9 * 86400000).toISOString().slice(0, 10);
    updateSave((save) => ({ ...save, days: [weekAgo] }));
    expect(chatContext(getState(), person, { day: today }).tags.has("back")).toBe(true);
    startChat({ personKey: person, lang: "en" });
    expect(conversationNow().lines[0].key).toMatch(/^convBack_/);
  });

  it("knows a warm or curious reply since the cheeky one ends the run", () => {
    play();
    cheekAt(touchy, Date.now() - 2 * 86400000);
    updateState((state) => handleFact(state, { kind: "dialogue.chose", data: { quest: choiceQuest("warm", touchy), choice: "weather:y", manner: "warm" } }, { device: "a", now: Date.now() }));
    expect(lastWasCheekWith(getState().ledger, touchy)).toBe(false);
  });
});
