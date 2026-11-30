import { describe, expect, it } from "vitest";
import { BEAT_IDS, GREEN_IDS, SIGNATURE_IDS } from "@/game/beats";
import { HEROES } from "@/game/heroes";
import { pieceName } from "@/components/game/play/sections";
import { TRANSLATIONS } from "@/lib/strings";

// Every section a shaped hole can be dealt has words for its name: the fly-over card once showed the raw key
// "pieceTurntable" for a hero's section (storyboard of 2026-11-27, DAILY-2026-11-29).
describe("a shaped hole's section names", () => {
  const en = TRANSLATIONS.en;
  const named = (section) => en[pieceName({ pads: [] }, section)];
  it("cover every beat, green, signature and hero", () => {
    const missing = [];
    for (const beat of [...BEAT_IDS, ...SIGNATURE_IDS, ...HEROES.map((h) => h.id), "detour", "climb", "turn"]) if (!named({ beat })) missing.push(`beat ${beat}`);
    for (const green of GREEN_IDS) if (!named({ beat: "open", green })) missing.push(`green ${green}`);
    expect(missing).toEqual([]);
  });
});
