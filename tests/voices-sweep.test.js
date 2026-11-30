import { describe, expect, it, vi } from "vitest";
import { KEEPER_GREETINGS, TOWN_PLACES, greetingOn, hasGreeted, markGreeted } from "@/components/game/town-places";
import { lineProblems } from "@/dialogue/voice";
import { scheduleLine, voiceOf } from "@/lib/babble";
import { TRANSLATIONS } from "@/lib/strings";
import { soundFX } from "@/lib/sound";
import { GNOME, GRUMBLE, OWN_VOICES, grumble, voiceFor } from "@/lib/voices";

// The voices sweep (owner, 2026-11-18): keepers' greetings, the gnome's grumble.
const en = TRANSLATIONS.en;

describe("keeper greetings", () => {
  it("every business has three greetings, each a real line that keeps the voice rules", () => {
    expect(Object.keys(KEEPER_GREETINGS).sort()).toEqual(Object.keys(TOWN_PLACES).sort());
    for (const [id, lines] of Object.entries(KEEPER_GREETINGS)) {
      expect(lines.length, id).toBe(3);
      for (const key of lines) {
        expect(typeof en[key], key).toBe("string");
        expect(lineProblems(en[key]), key).toEqual([]);
      }
    }
  });

  it("the day picks the line, the same for everyone, and every line comes round", () => {
    expect(greetingOn("clubhouse", "2026-11-18")).toBe(greetingOn("clubhouse", "2026-11-18"));
    const seen = new Set(["2026-11-18", "2026-11-19", "2026-11-20"].map((day) => greetingOn("garage", day)));
    expect(seen).toEqual(new Set(KEEPER_GREETINGS.garage));
    expect(greetingOn("nowhere", "2026-11-18")).toBeNull();
    expect(greetingOn("booth", "not a day")).toBeNull();
  });

  it("greets once a day on this visit", () => {
    expect(hasGreeted("post", "2026-11-18")).toBe(false);
    markGreeted("post", "2026-11-18");
    expect(hasGreeted("post", "2026-11-18")).toBe(true);
    expect(hasGreeted("post", "2026-11-19")).toBe(false);
    expect(hasGreeted("workshop", "2026-11-18")).toBe(false);
  });

  it("the Clerk's greetings are the Ministry's: no exclamations, nothing cheeky", () => {
    for (const key of KEEPER_GREETINGS.records) expect(en[key], key).not.toMatch(/!/);
  });
});

describe("the gnome's grumble", () => {
  it("is a short, low, prickly voice, said through playVoice", () => {
    const voice = voiceFor(GNOME);
    expect(voice).toEqual(voiceOf(GNOME, { temperament: "prickly", register: "townsfolk", figure: "masculine" }));
    const schedule = scheduleLine(GRUMBLE, voice, { regard: "cool" });
    expect(schedule.syllables.filter((s) => !s.silent).length).toBeGreaterThan(0);
    expect(schedule.sound).toBeLessThan(1.5);
    const play = vi.spyOn(soundFX, "playVoice").mockReturnValue(7);
    expect(grumble()).toBe(7);
    expect(play).toHaveBeenCalledTimes(1);
    play.mockRestore();
  });
});

describe("voices of their own", () => {
  it("the bandstand calls brightly, whatever its key would deal", () => {
    expect(OWN_VOICES["show:bandstand"].temperament).toBe("sunny");
    expect(voiceFor("show:bandstand")).toEqual(voiceOf("show:bandstand", { temperament: "sunny", register: "townsfolk", figure: null }));
  });
});
