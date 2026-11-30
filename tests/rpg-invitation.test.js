import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { reportFact } from "@/lib/facts";
import { emptyState, getState, sanitizeState, updateState } from "@/rpg/store";
import { resetSave } from "@/lib/player-store";
import { accept, decline } from "@/rpg/runtime";
import { HOLES_FOR_LETTER, clerkAsks, deliverLetter, letterDue, letterWaiting, papersStamped, startInvitation } from "@/rpg/invitation";
import { slotsFor } from "@/rpg/mount";
import { PostOfficeLetter, RecordsClerk, SettingsMinistry } from "@/rpg/ui/Invitation";
import { TownDocketLine } from "@/rpg/ui/Docket";
import { PostOfficeFold } from "@/rpg/ui/PostFold";
import { t } from "@/lib/i18n";

// The invitation (src/rpg/invitation.js) and where it is offered (src/rpg/mount.js, src/rpg/ui/Invitation.jsx).

beforeEach(() => resetSave());

const TODAY = "2026-11-10";
const due = (over = {}) => letterDue({ state: emptyState(), days: ["2026-11-08", TODAY], holesToday: HOLES_FOR_LETTER, papers: true, today: TODAY, ...over });
const hole = (day) => reportFact("round.finished", { mode: "world", result: "par" }, Date.parse(`${day}T12:00:00Z`));

describe("when the letter is due", () => {
  it("comes after the third hole on a second day of play", () => {
    expect(due()).toBe(true);
    expect(due({ holesToday: HOLES_FOR_LETTER - 1 })).toBe(false);
    // The first day of play, however many holes.
    expect(due({ days: [TODAY], holesToday: 20 })).toBe(false);
    expect(due({ days: [] })).toBe(false);
  });

  it("is only for a player with stamped papers who has not answered", () => {
    expect(due({ papers: false })).toBe(false);
    expect(due({ state: decline(emptyState(), 1) })).toBe(false);
    expect(due({ state: accept(emptyState(), 1) })).toBe(false);
    expect(due({ state: deliverLetter(emptyState(), "2026-11-09") })).toBe(false);
    expect(papersStamped({ citizen: "" })).toBe(false);
    expect(papersStamped({ citizen: "villager-1" })).toBe(true);
  });

  it("arrives once, and waits until it is answered", () => {
    const sent = deliverLetter(emptyState(), TODAY);
    expect(sent.invited).toBe(TODAY);
    expect(deliverLetter(sent, "2026-11-11")).toBe(sent);
    expect(letterWaiting(sent)).toBe(true);
    expect(letterWaiting(accept(sent, 1))).toBe(false);
    expect(letterWaiting(decline(sent, 1))).toBe(false);
    expect(letterWaiting(emptyState())).toBe(false);
  });

  it("is counted from holes finished today, in memory, and delivered to the store", () => {
    const papers = true;
    const stop = startInvitation({ read: () => ({ state: getState(), days: ["2026-11-08", "2026-11-09", TODAY], papers }), update: updateState });
    try {
      hole("2026-11-09");
      hole("2026-11-09");
      hole(TODAY); // a new day starts the count again
      hole(TODAY);
      expect(getState().invited).toBe("");
      hole(TODAY);
      expect(getState().invited).toBe(TODAY);
    } finally {
      stop();
    }
  });

  it("is not counted from anything but holes", () => {
    const stop = startInvitation({ read: () => ({ state: getState(), days: ["2026-11-08", TODAY], papers: true }), update: updateState });
    try {
      for (let i = 0; i < 5; i += 1) reportFact("town.talked", { person: "walker:angler" }, Date.parse(`${TODAY}T12:00:00Z`));
      expect(getState().invited).toBe("");
    } finally {
      stop();
    }
  });
});

describe("declining", () => {
  it("is never final: a player who said no can take it up", () => {
    const no = decline(emptyState(), 1);
    expect(no.optIn).toBe("declined");
    expect(accept(no, 2).optIn).toBe("accepted");
  });

  it("stops the clerk asking", () => {
    expect(clerkAsks(emptyState(), { citizen: "villager-1" })).toBe(true);
    expect(clerkAsks(emptyState(), { citizen: "" })).toBe(false);
    expect(clerkAsks(decline(emptyState(), 1), { citizen: "villager-1" })).toBe(false);
  });
});

describe("the stored day the letter came", () => {
  it("is kept when it is a day, and dropped otherwise", () => {
    expect(sanitizeState({ v: 1, invited: TODAY }).invited).toBe(TODAY);
    expect(sanitizeState({ v: 1, invited: "soon" }).invited).toBe("");
    expect(sanitizeState({ v: 1, invited: 42 }).invited).toBe("");
    expect(emptyState().invited).toBe("");
  });
});

describe("the slots", () => {
  it("hold only what has something to show", () => {
    const fresh = slotsFor(emptyState());
    expect(fresh["post.letters"]).toBe(null);
    expect(fresh["records.clerk"]).toBe(RecordsClerk);
    expect(fresh["settings.ministry"]).toBe(null);

    const sent = slotsFor(deliverLetter(emptyState(), TODAY));
    expect(sent["post.letters"]).toBe(PostOfficeLetter);

    for (const state of [decline(emptyState(), 1), accept(emptyState(), 1)]) {
      const after = slotsFor(state);
      expect(after["post.letters"]).toBe(state.optIn === "accepted" ? PostOfficeFold : null);
      expect(after["records.clerk"]).toBe(null);
      expect(after["settings.ministry"]).toBe(SettingsMinistry);
      expect(after["town.docket"]).toBe(state.optIn === "accepted" ? TownDocketLine : null);
    }
  });

  it("draw the envelope and the clerk in the town's words", () => {
    const envelope = renderToString(createElement(PostOfficeLetter, { lang: "en" }));
    expect(envelope).toContain(t("letterheadName", "en"));
    expect(envelope).toContain(t("inviteOpen", "en"));
    const clerk = renderToString(createElement(RecordsClerk, { lang: "en" }));
    expect(clerk).toContain(t("inviteMatter", "en"));
    expect(clerk).toContain(t("inviteGoOn", "en"));
    expect(clerk).toContain(t("inviteNo", "en"));
  });
});
