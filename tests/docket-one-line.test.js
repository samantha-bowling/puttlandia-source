import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIRST_CHAT_MARK, NUDGE_DAYS, chatDue, chatNudgeDue } from "@/rpg/conversation/nudge";
import { FIRST_MARK } from "@/rpg/conversation/session";
import { emptyLedger, markStory } from "@/lib/ledger";

// Puttington's one Docket line (planning doc rpg-gap-review-2026-11-22, 5; owner, 2026-11-22): while the chat nudge is
// due it is the town's line, and the Docket's step comes back after the first chat.

const opted = (optInAt, ledger = undefined) => ({ optIn: "accepted", optInAt, ...(ledger ? { ledger } : {}) });
const at = (day) => Date.parse(`${day}T09:00:00Z`);

describe("the chat nudge", () => {
  it("is due from the third day with the layer until the first chat", () => {
    expect(chatNudgeDue(opted(at("2026-12-01")), "2026-12-02")).toBe(false);
    expect(chatNudgeDue(opted(at("2026-12-01")), "2026-12-03")).toBe(true);
    // The strip's nudge holds three days (the third to the fifth), then gives the Docket's step back.
    expect(NUDGE_DAYS).toBe(3);
    expect(chatNudgeDue(opted(at("2026-12-01")), "2026-12-05")).toBe(true);
    expect(chatNudgeDue(opted(at("2026-12-01")), "2026-12-06")).toBe(false);
    expect(chatNudgeDue(opted(at("2026-12-01")), "2027-01-20")).toBe(false);
    expect(chatNudgeDue({ optIn: "declined", optInAt: at("2026-12-01") }, "2026-12-05")).toBe(false);
    expect(chatNudgeDue({ optIn: "accepted" }, "2026-12-05")).toBe(false);
  });

  it("ends with the first chat's mark, the same mark the conversation keeps", () => {
    expect(FIRST_CHAT_MARK).toBe(FIRST_MARK);
    const ledger = markStory(emptyLedger(), FIRST_MARK);
    expect(chatNudgeDue(opted(at("2026-12-01"), ledger), "2026-12-05")).toBe(false);
  });

  it("stays on the Docket's own card until the first chat, after the strip has given way", () => {
    expect(chatDue(opted(at("2026-12-01")), "2026-12-02")).toBe(false);
    expect(chatDue(opted(at("2026-12-01")), "2026-12-03")).toBe(true);
    expect(chatDue(opted(at("2026-12-01")), "2027-01-20")).toBe(true);
    expect(chatDue(opted(at("2026-12-01"), markStory(emptyLedger(), FIRST_MARK)), "2027-01-20")).toBe(false);
    expect(chatDue({ optIn: "declined", optInAt: at("2026-12-01") }, "2026-12-05")).toBe(false);
    expect(chatDue(undefined, "2026-12-05")).toBe(false);
  });
});

// {you} reads "the Newcomer" or "the Enumerator", capitalised as in a title: only a chapter title may use it.
describe("{you}", () => {
  it("is used only in chapter titles", () => {
    const lines = readFileSync("src/lib/strings.js", "utf8").split("\n").filter((line) => line.includes("{you}"));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.trim(), line).toMatch(/^chdTitle_[a-z0-9]+:/);
  });
});

// The deal (src/lib/chapters/deal.js, V7): no beat scene the same as the pack before; a first deal also avoids the pack
// two before, and a deal again still changes a scene (the gap review of 2026-11-22).
describe("the frontier chapters' scenes", () => {
  it("never repeat the pack before's, and the three open at launch share none", async () => {
    const { frontierChapters } = await import("@/lib/desk-chapter");
    const chapters = frontierChapters([], { packs: [] });
    expect(chapters.length).toBe(11);
    for (const beat of ["arrive", "meet", "counted"]) {
      chapters.forEach((ch, i) => {
        if (i) expect(ch.pack.chapter.cards[beat], `${ch.province.id} ${beat}`).not.toBe(chapters[i - 1].pack.chapter.cards[beat]);
      });
      expect(new Set(chapters.slice(0, 3).map((ch) => ch.pack.chapter.cards[beat])).size, beat).toBe(3);
    }
  });

  it("can be dealt again: a round changes the scene, and still not to the pack before's", async () => {
    const { frontierChapters, dealFor } = await import("@/lib/desk-chapter");
    const chapters = frontierChapters([], { packs: [] });
    for (const ch of chapters.slice(2)) {
      for (const beat of ["arrive", "meet", "counted"]) {
        const seen = new Set();
        for (let round = 0; round < 24; round++) {
          const { pack } = dealFor({ province: ch.province.id, theme: ch.province.theme, approved: "", district: ch.district, before: ch.before, rounds: { [beat]: round } });
          expect(pack.chapter.cards[beat]).not.toBe(ch.before[ch.before.length - 1].chapter.cards[beat]);
          seen.add(pack.chapter.cards[beat]);
        }
        expect(seen.size, `${ch.province.id} ${beat}`).toBe(2);
      }
    }
  });
});

// The Docket's way for a step that names no place (the release candidate, 2026-11-22): companion care is done in the
// garden (the cottage), the day's round at the Post Office; anything else names its own place or has none.
describe("the Docket's way to a step done somewhere it does not name", () => {
  it("goes to the cottage for companion care, the Post Office for the round, and nowhere for a pastime list", async () => {
    const { wayFor } = await import("@/rpg/ui/Docket");
    const { QUESTS } = await import("@/rpg/quests/data");
    const prologue = QUESTS.find((q) => q.id === "prologue");
    const at = (id) => prologue.steps.findIndex((s) => s.id === id);
    expect(wayFor({ step: at("meet"), cast: {} }, prologue)).toEqual({ building: "cottage" });
    expect(wayFor({ step: at("deliver"), cast: {} }, prologue)).toEqual({ building: "post" });
    const listed = { steps: [{ id: "x", when: { fact: "pastime.finished", pastime: ["deliveries", "deliveries-again"] } }] };
    expect(wayFor({ step: 0, cast: {} }, listed)).toBeNull();
    expect(wayFor({ step: 0, cast: {} }, { steps: [{ id: "y", when: { fact: "town.talked" } }] })).toBeNull();
  });
});
