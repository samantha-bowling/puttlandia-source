import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import MinistryLetter from "@/components/game/town/MinistryLetter";
import { browserName } from "@/lib/last-hole";
import { MAX_LETTERS, MAX_LETTERS_A_DAY, MAX_LETTER_CHARS, cleanLetterText, emptySave, letterProblem, mergeSaves, sanitizeSave, withLetter } from "@/lib/save";
import { TRANSLATIONS } from "@/lib/strings";
import { voiceProblems } from "@/dialogue/voice";

const AT = Date.UTC(2026, 10, 8, 12);
const letter = (id, over = {}) => ({ id, kind: "idea", text: `Letter ${id}`, day: "2026-11-08", at: AT, ...over });

describe("letters to the Ministry in the save", () => {
  it("starts empty and is kept through sanitizing", () => {
    expect(emptySave("d").letters).toEqual([]);
    expect(sanitizeSave({ letters: [letter("a")] }, "d").letters).toEqual([letter("a")]);
  });

  it("drops anything that is not a letter", () => {
    const raw = [letter("ok"), letter("no kind", { kind: "rant" }), letter("bad id!"), letter("noday", { day: "soon" }), letter("blank", { text: "   " }), "nope", null];
    expect(sanitizeSave({ letters: raw }, "d").letters.map((row) => row.id)).toEqual(["ok"]);
    expect(sanitizeSave({ letters: "nope" }, "d").letters).toEqual([]);
  });

  it("keeps words to one plain line, with no emoji, and bounded", () => {
    expect(cleanLetterText("Dear  Ministry,\n\nPROVINCES\n- add \u{1F600} this‍\u0007!")).toBe("Dear Ministry, PROVINCES - add this !");
    expect([...cleanLetterText("x".repeat(MAX_LETTER_CHARS * 3))]).toHaveLength(MAX_LETTER_CHARS);
    expect(cleanLetterText(42)).toBe("");
  });

  it("carries context only on a bug, a layout only on a hole, and nothing personal", () => {
    const context = { screen: "play:daily", version: 3, graphics: "auto", browser: "Chrome 131 on Android", email: "a@b.c", agent: "Mozilla/5.0" };
    const [bug] = sanitizeSave({ letters: [letter("b", { kind: "bug", context, layout: "dogleg@3" })] }, "d").letters;
    expect(bug.context).toEqual({ screen: "play:daily", version: 3, graphics: "auto", browser: "Chrome 131 on Android" });
    expect(bug.layout).toBeUndefined();
    const [hole] = sanitizeSave({ letters: [letter("h", { kind: "hole", context, layout: "dogleg@3" })] }, "d").letters;
    expect(hole.layout).toBe("dogleg@3");
    expect(hole.context).toBeUndefined();
    expect(sanitizeSave({ letters: [letter("x", { kind: "bug", context: { browser: "<script>" } })] }, "d").letters[0].context).toBeUndefined();
  });

  it("merges by id, in either order, and twice changes nothing", () => {
    const a = { ...emptySave("a"), letters: [letter("one"), letter("both")] };
    const b = { ...emptySave("b"), letters: [letter("two", { at: AT + 5 }), letter("both", { text: "Another copy" })] };
    const ab = mergeSaves(a, b);
    const ba = mergeSaves(b, a);
    expect(ab.letters).toEqual(ba.letters);
    expect(ab.letters.map((row) => row.id).sort()).toEqual(["both", "one", "two"]);
    expect(ab.letters[0].id).toBe("two");
    expect(mergeSaves(ab, ab).letters).toEqual(ab.letters);
    expect(mergeSaves(ab, b).letters).toEqual(ab.letters);
  });

  it("is bounded, keeping the newest", () => {
    const many = Array.from({ length: MAX_LETTERS + 15 }, (_, i) => letter(`l${i}`, { at: AT + i }));
    const kept = sanitizeSave({ letters: many }, "d").letters;
    expect(kept).toHaveLength(MAX_LETTERS);
    expect(kept[0].id).toBe(`l${MAX_LETTERS + 14}`);
    expect(JSON.stringify(sanitizeSave({ letters: many.map((row) => ({ ...row, text: "y".repeat(5000) })) }, "d").letters).length).toBeLessThan(13000);
  });

  it("posts a letter, says why it cannot, and allows only a few a day", () => {
    let save = emptySave("d");
    expect(letterProblem(save, { kind: "bug", text: "  " }, AT)).toBe("empty");
    expect(letterProblem(save, { kind: "shout", text: "x" }, AT)).toBe("kind");
    expect(withLetter(save, { kind: "bug", text: "" }, AT)).toBe(save);
    for (let i = 0; i < MAX_LETTERS_A_DAY; i++) save = withLetter(save, { kind: "idea", text: `No. ${i}` }, AT + i, `id${i}`);
    expect(save.letters).toHaveLength(MAX_LETTERS_A_DAY);
    expect(save.letters[0]).toEqual({ id: "id2", kind: "idea", text: "No. 2", day: "2026-11-08", at: AT + 2 });
    expect(letterProblem(save, { kind: "idea", text: "One more" }, AT)).toBe("today");
    expect(letterProblem(save, { kind: "idea", text: "Tomorrow" }, AT + 86400000)).toBe(null);
  });
});

describe("the Post Office's form", () => {
  const render = (signedIn) => renderToStaticMarkup(createElement(MinistryLetter, { save: emptySave("d"), settings: {}, signedIn, onSignIn: () => {}, onDone: () => {}, lang: "en" }));

  // Guests may post during the beta only: until midnight Pacific at the start of December 1, 2026 (src/lib/guest-letters.js).
  it("gives a guest the form during the beta, saying it is open only until November 30", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T23:00:00-08:00"));
    try {
      const html = render(false);
      expect(html).toContain("<textarea");
      expect(html).toContain("Guests may post until November 30. From December 1, the Ministry takes letters from signed-in citizens only.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("tells a guest to sign in from December 1, rather than taking a letter nobody will read", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T00:00:00-08:00"));
    try {
      const html = render(false);
      expect(html).toContain("The Ministry takes letters from signed-in citizens only. Sign in to post yours.");
      expect(html).not.toContain("<textarea");
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives a signed-in player the form", () => {
    const html = render(true);
    expect(html).toContain("<textarea");
    expect(html).toContain("Post it");
  });

  it("says its reply within the voice rules, promising no answer", () => {
    expect(voiceProblems({ key: "keeper:post", quips: ["letterKeeperReply"] }, (key) => TRANSLATIONS.en[key])).toEqual([]);
    expect(TRANSLATIONS.en.letterStamp.toUpperCase()).toBe("RECEIVED BY THE MINISTRY");
  });

  it("names a browser without telling one person from another", () => {
    expect(browserName("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.6778.81 Mobile Safari/537.36")).toBe("Chrome 131 on Android");
    expect(browserName("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1")).toBe("Safari 17 on iOS");
    expect(browserName("")).toBe("Unknown");
  });
});
