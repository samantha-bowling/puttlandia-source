import { describe, expect, it } from "vitest";
import { activitiesFor, slotsFor } from "@/rpg/mount";
import { emptyMinistry } from "@/lib/ministry-record";
import { picturedSpeaker } from "@/rpg/ui/Scene";
import { ClerkMatterLine, MinistryOfficeLine } from "@/rpg/ui/Invitation";
import { TRANSLATIONS } from "@/lib/strings";

// The Records Office as the Ministry's front door (the owner, 2026-11-23): the town's arrow points a new player at the
// Clerk, the office says the Clerk has a matter, and a scene's narration keeps a photograph beside it.
const DAY = "2026-11-23";
const unasked = () => ({ ...emptyMinistry(), optIn: "unasked" });

describe("the Ministry's front door", () => {
  it("cues the Records Office for the Clerk once the papers are stamped, until the player answers", () => {
    expect(activitiesFor(unasked(), { today: DAY })).toEqual([]);
    expect(activitiesFor(unasked(), { today: DAY, papers: true })).toEqual([{ id: "clerk", place: "records", kind: "letter" }]);
    // The letter, once delivered, waits at the Post Office as well.
    expect(activitiesFor({ ...unasked(), invited: DAY }, { today: DAY, papers: true }).map((a) => a.place)).toEqual(["post", "records"]);
    // A no ends it.
    expect(activitiesFor({ ...emptyMinistry(), optIn: "declined" }, { today: DAY, papers: true })).toEqual([]);
  });

  it("gives the Records Office its line: the Clerk's matter before the answer, the Ministry's after a yes", () => {
    expect(slotsFor(unasked(), [])["place.line.records"]).toBe(ClerkMatterLine);
    expect(slotsFor({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 }, [])["place.line.records"]).toBe(MinistryOfficeLine);
    expect(slotsFor({ ...emptyMinistry(), optIn: "declined" }, [])["place.line.records"]).toBe(null);
    expect(TRANSLATIONS.en.recordsClerkMatter).toBe("The Clerk has a matter for you.");
    expect(TRANSLATIONS.en.recordsMinistryLine).toBeTruthy();
  });

  it("keeps a photograph beside a narrator's line: the last to speak, else the first to speak after it", () => {
    const lines = [{ who: "narrator" }, { who: "clerk" }, { who: "narrator" }, { who: "stranger" }, { who: "narrator" }];
    expect(picturedSpeaker(lines, 0)).toBe("clerk");
    expect(picturedSpeaker(lines, 1)).toBe("clerk");
    expect(picturedSpeaker(lines, 2)).toBe("clerk");
    expect(picturedSpeaker(lines, 3)).toBe("stranger");
    expect(picturedSpeaker(lines, 4)).toBe("stranger");
    expect(picturedSpeaker([{ who: "narrator" }], 0)).toBe(null);
    expect(picturedSpeaker([], 0)).toBe(null);
  });
});
