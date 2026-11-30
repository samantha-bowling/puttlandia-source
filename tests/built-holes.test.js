// A hole a citizen built travels inside its link, and its title is the one piece of typed text one player can put on
// another's screen (docs/player-data.md, section 9; planning doc engines-adversarial-review, section 3). Whatever arrives
// is cleaned the same way on the way out and on the way in.
import { describe, expect, it } from "vitest";
import { hasEmoji } from "@/dialogue/voice";
import { builtHoleToHole, cleanBuiltHole, holeFromLinkCode, holeToLinkCode } from "@/lib/holes";

describe("a built hole's title", () => {
  // Exact strings, not "has no emoji by our own rule": the rule itself once let skin tones through.
  it("carries no emoji, like everything else in the game", () => {
    const cases = [
      ["FREE COINS \u{1F4B0}\u{1F4B0}", "FREE COINS"],
      ["Flag \u{1F1EC}\u{1F1E7} Day", "Flag Day"],
      ["Thumbs \u{1F44D}\u{1F3FD} up", "Thumbs up"],
      ["\u{1F3FB}\u{1F3FC}\u{1F3FD}\u{1F3FE}\u{1F3FF} Tones", "Tones"],
      ["Family \u{1F468}\u200D\u{1F469}\u200D\u{1F467}", "Family"],
      ["Keycap 1\uFE0F\u20E3", "Keycap 1"],
      ["Heart \u2764\uFE0F", "Heart"],
      ["Wales \u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F} Open", "Wales Open"],
      ["Gnome \u{1F9D9} Gauntlet", "Gnome Gauntlet"],
    ];
    for (const [typed, clean] of cases) {
      const { title } = cleanBuiltHole({ title: typed });
      expect(title, typed).toBe(clean);
      expect(hasEmoji(title), typed).toBe(false);
    }
  });

  // A link is untrusted: it can carry the two halves of an emoji with a control character between them, which join
  // into the emoji if the control is taken out first. However many times it is cleaned, it is the same title.
  it("cannot be handed an emoji in pieces", () => {
    const pieces = "FREE COINS \ud83d\u0001\ud83d\u0001\udcb0\udcb0";
    const once = cleanBuiltHole({ title: pieces });
    expect(once.title).toBe("FREE COINS");
    expect(cleanBuiltHole(once)).toEqual(once);
    expect(builtHoleToHole(once).seed).toBe(builtHoleToHole({ title: pieces }).seed);
    for (const typed of ["\ud83d\udcb0", "a\ud83db", "a\udcb0b", "\ud83d\u200B\udcb0", "\ud83d<\udcb0", "\ud83d \udcb0"]) {
      const first = cleanBuiltHole({ title: typed });
      expect(hasEmoji(first.title), JSON.stringify(typed)).toBe(false);
      expect(first.title, JSON.stringify(typed)).not.toMatch(/[\ud800-\udfff]/);
      expect(cleanBuiltHole(first), JSON.stringify(typed)).toEqual(first);
    }
  });

  it("holds nothing invisible, and nothing that turns the words round", () => {
    expect(cleanBuiltHole({ title: "\u200B\u200B\u200B" }).title).toBe("Untitled hole");
    expect(cleanBuiltHole({ title: "\u202Eelbuort\u202C" }).title).toBe("elbuort");
    expect(cleanBuiltHole({ title: "Tab\there\nand\u0085there" }).title).toBe("Tab here and there");
    expect(cleanBuiltHole({ title: "Soft\u00ADhyphen \uFEFFmark" }).title).toBe("Softhyphen mark");
  });

  it("is only ever words: anything else typed in its place is no title", () => {
    for (const title of [null, undefined, {}, [], ["a", "b"], { toString: () => "sneaky" }, true, () => "x"]) expect(cleanBuiltHole({ title }).title, String(title)).toBe("Untitled hole");
    expect(cleanBuiltHole({ title: 18 }).title).toBe("18");
  });

  it("is still itself when it had no emoji, and has a name when nothing is left", () => {
    expect(cleanBuiltHole({ title: "Regret Boulevard" }).title).toBe("Regret Boulevard");
    expect(cleanBuiltHole({ title: "  Café du Putt,  No. 9!  " }).title).toBe("Café du Putt, No. 9!");
    expect(cleanBuiltHole({ title: "\u{1F600}\u{1F600}\u{1F600}" }).title).toBe("Untitled hole");
    expect(cleanBuiltHole({ title: "<b>Wild</b>" }).title).toBe("bWild/b");
    expect(cleanBuiltHole({}).title).toBe("Untitled hole");
  });

  it("is cut to forty whole characters, never through the middle of one", () => {
    const long = `${"a".repeat(39)}\u{1D518}\u{1D518}`;
    const { title } = cleanBuiltHole({ title: long });
    expect([...title]).toHaveLength(40);
    expect(title.endsWith("\u{1D518}")).toBe(true);
    expect(cleanBuiltHole({ title: "x".repeat(200) }).title).toHaveLength(40);
    // An accent typed as its own mark is joined to its letter first, so the cut does not take it off.
    const accented = `${"a".repeat(39)}e\u0301`;
    expect(cleanBuiltHole({ title: accented }).title).toBe(`${"a".repeat(39)}\u00E9`);
    // Cut, then tidied: the same title however many times it is cleaned.
    const spaced = `${"a".repeat(39)} b`;
    expect(cleanBuiltHole({ title: spaced }).title).toBe("a".repeat(39));
    expect(cleanBuiltHole(cleanBuiltHole({ title: spaced }))).toEqual(cleanBuiltHole({ title: spaced }));
  });

  it("comes out of a link exactly as it went in, so the hole keeps one seed however it arrives", async () => {
    const typed = { title: "Gnome \u{1F9D9} Gauntlet", par: 3, obstacles: [] };
    const sent = builtHoleToHole(typed);
    expect(sent.title).toBe("Gnome Gauntlet");
    const arrived = builtHoleToHole(await holeFromLinkCode(await holeToLinkCode(typed)));
    expect(arrived).toEqual(sent);
    // Cleaning twice changes nothing.
    expect(cleanBuiltHole(cleanBuiltHole(typed))).toEqual(cleanBuiltHole(typed));
  });
});
