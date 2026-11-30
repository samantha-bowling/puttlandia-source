// The Feedback tab's note about a hole (src/lib/hole-note.js): sent as a letter about that hole.
import { describe, expect, it } from "vitest";
import { MAX_NOTE_CHARS, holeNoteLetter, noteText } from "@/lib/hole-note";
import { cleanLetterText, letterProblem } from "@/lib/save";
import { t } from "@/lib/i18n";

const translate = (key) => t(key, "en");

describe("a note about a hole", () => {
  it("puts the tags first, in the game's words, then the note", () => {
    expect(noteText(["confusing", "fun"], "  the windmill felt off ", translate)).toBe("Fun · Confusing: the windmill felt off");
    expect(noteText(["broken"], "", translate)).toBe("Something broke");
    expect(noteText([], "just a note", translate)).toBe("just a note");
    expect(noteText(["nonsense"], "", translate)).toBe("");
  });

  it("keeps the note to its length", () => {
    expect([...noteText([], "x".repeat(MAX_NOTE_CHARS + 50), translate)]).toHaveLength(MAX_NOTE_CHARS);
  });

  it("is a letter of kind hole filed with the layout, and nothing without words or a hole", () => {
    expect(holeNoteLetter({ tags: ["fun"], note: "lovely", layout: "zigzag" }, translate)).toEqual({ kind: "hole", text: "Fun: lovely", layout: "zigzag" });
    expect(holeNoteLetter({ tags: [], note: "  ", layout: "zigzag" }, translate)).toBeNull();
    expect(holeNoteLetter({ tags: ["fun"], note: "", layout: null }, translate)).toBeNull();
  });

  it("passes the same checks as any letter", () => {
    const letter = holeNoteLetter({ tags: ["unfair", "broken"], note: "the ball went through the wall", layout: "zigzag" }, translate);
    expect(cleanLetterText(letter.text)).toBe(letter.text);
    expect(letterProblem({ letters: [] }, letter)).toBeNull();
  });
});
