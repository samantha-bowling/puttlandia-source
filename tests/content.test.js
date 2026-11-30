import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { DETERMINISTIC_EVENTS, REMIX_MODES, SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { coinsForResult } from "@/lib/game-data/economy";
import { strokesText, tf } from "@/lib/i18n";
import { LANGUAGES, TRANSLATIONS } from "@/lib/strings";
import { resultKind, timeUntilNextDaily } from "@/lib/holes";
import { ICON_NAMES } from "@/components/game/icons";

// Pictographs, dingbats and symbols, plus the invisible joiners emoji are assembled with.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}|\u{200D}/u;

describe("words", () => {
  it("contain no emoji, in any language or in the game data", () => {
    const everything = JSON.stringify([
      TRANSLATIONS,
      SEASONAL_THEMES,
      DETERMINISTIC_EVENTS,
      REMIX_MODES,
      OBSTACLE_CATALOG,
      COSMETICS_CATALOG,
      ACHIEVEMENT_RULES,
    ]);
    expect(EMOJI.test(everything)).toBe(false);
  });

  it("ship English and Puttlandian Decree only, and the settings list exactly those", () => {
    // Spanish was removed on 2026-11-08 (docs/remove-spanish.md). A language comes back only as a full,
    // reviewed table in the house voice.
    expect(Object.keys(TRANSLATIONS).sort()).toEqual(["en", "putt"]);
    expect(LANGUAGES.map((language) => language.code).sort()).toEqual(Object.keys(TRANSLATIONS).sort());
  });

  it("never define a key English lacks", () => {
    for (const lang of Object.keys(TRANSLATIONS)) {
      expect(Object.keys(TRANSLATIONS[lang]).filter((key) => !(key in TRANSLATIONS.en))).toEqual([]);
    }
  });

  it("fill placeholders and count strokes", () => {
    expect(tf("hudStroke", "en", { n: 2 })).toBe("Stroke 2");
    expect(strokesText(1, "en")).toBe("1 stroke");
    expect(strokesText(4, "en")).toBe("4 strokes");
    // A language the game does not ship reads as English.
    expect(strokesText(4, "es")).toBe("4 strokes");
  });

  it("draw every icon the game data names", () => {
    const named = [
      ...SEASONAL_THEMES.map((entry) => entry.icon),
      ...Object.values(DETERMINISTIC_EVENTS).map((entry) => entry.icon),
      ...REMIX_MODES.map((entry) => entry.icon),
      ...ACHIEVEMENT_RULES.map((entry) => entry.icon),
    ];
    for (const name of named) expect(ICON_NAMES).toContain(name);
  });
});

describe("results", () => {
  it("are named the way golf names them", () => {
    expect(resultKind(1, 3)).toBe("Ace");
    expect(resultKind(2, 4)).toBe("Eagle");
    expect(resultKind(2, 3)).toBe("Birdie");
    expect(resultKind(3, 3)).toBe("Par");
    expect(resultKind(4, 3)).toBe("Bogey");
    expect(resultKind(5, 3)).toBe("Double");
    expect(resultKind(9, 3)).toBe("Scenic");
    for (const kind of ["Ace", "Eagle", "Birdie", "Par", "Bogey", "Double", "Scenic"]) {
      expect(TRANSLATIONS.en[`result${kind}`]).toBeTruthy();
      expect(TRANSLATIONS.en[`resultSub${kind}`]).toBeTruthy();
    }
  });

  it("pay the same coins the server does", () => {
    expect(coinsForResult(1, 3, 2)).toBe(200);
    expect(coinsForResult(3, 3, 1)).toBe(60);
    expect(coinsForResult(5, 3, 1.5)).toBe(38);
  });

  it("count down to the next daily hole", () => {
    expect(timeUntilNextDaily(new Date(Date.UTC(2026, 10, 6, 17, 48)))).toBe("6 h 12 min");
    expect(timeUntilNextDaily(new Date(Date.UTC(2026, 10, 6, 23, 30)))).toBe("30 min");
  });
});
