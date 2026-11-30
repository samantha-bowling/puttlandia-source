import { describe, expect, it } from "vitest";
import { foldSummary } from "@/rpg/ui/PostFold";
import { createLead } from "@/rpg/ui/lead-key";
import { slotsFor } from "@/rpg/mount";
import { PostOfficeFold } from "@/rpg/ui/PostFold";
import { emptyMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";

// Mobile review R6 (the owner, 2026-11-20): the Ministry's post in one fold at the Post Office, one gold key at a time.

const NONE = { crown: false, parts: 0, patent: false, round: null, letters: 0, views: 0 };

describe("the fold's summary", () => {
  it("always names the Docket, and counts only what is new", () => {
    expect(foldSummary(NONE)).toEqual({ items: [{ key: "postFoldDocket" }], fresh: 0 });
    const busy = foldSummary({ crown: true, parts: 2, postcards: 1, patent: true, round: "offer", letters: 3, viewAsk: true, views: 4 });
    expect(busy.items.map((item) => item.key)).toEqual(["postFoldCrown", "postFoldParts", "postFoldPostcard", "postFoldPatent", "postFoldRound", "postFoldLetters", "postFoldView", "postFoldViews", "postFoldDocket"]);
    expect(busy.fresh).toBe(1 + 2 + 1 + 1 + 3 + 1 + 1);
  });
  it("names a round under way without counting it new, and one letter as one", () => {
    const out = foldSummary({ ...NONE, round: "out", letters: 1 });
    expect(out.items.map((item) => item.key)).toEqual(["postFoldRoundOut", "postFoldLetter", "postFoldDocket"]);
    expect(out.fresh).toBe(1);
  });
  it("has every word it can say", () => {
    const busy = foldSummary({ crown: true, parts: 1, postcards: 1, patent: true, round: "offer", letters: 2, viewAsk: true, views: 1 });
    for (const key of [...busy.items.map((item) => item.key), "postFoldRoundOut", "postFoldLetter", "postFoldTitle", "postFoldHide", "postFoldJoin", "postFoldNew"]) {
      expect(TRANSLATIONS.en[key], key).toBeTruthy();
    }
  });
});

describe("one gold key at a time", () => {
  it("gives the gold to the first on the pile that wants it, and passes it on when it lets go", () => {
    const lead = createLead();
    let heard = 0;
    lead.subscribe(() => (heard += 1));
    expect(lead.leader()).toBe(null);
    lead.claim("views", 6);
    lead.claim("deliveries", 5);
    expect(lead.leader()).toBe("deliveries");
    lead.claim("patent", -1);
    expect(lead.leader()).toBe("patent");
    lead.release("patent");
    expect(lead.leader()).toBe("deliveries");
    lead.release("deliveries");
    lead.release("views");
    expect(lead.leader()).toBe(null);
    expect(heard).toBe(6);
  });
});

describe("the Post Office's slot", () => {
  it("is the fold for a player who has taken the Ministry up", () => {
    const playing = { ...emptyMinistry(), optIn: "accepted", optInAt: 1 };
    expect(slotsFor(playing)["post.letters"]).toBe(PostOfficeFold);
  });
});
