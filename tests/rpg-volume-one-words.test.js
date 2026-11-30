import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { blockedWords, hasEmoji, lineProblems } from "@/dialogue/voice";

// Milestone 4's words that are not quest lines (docs/design/m4-volume-one.md 8 to 10): the letters, Peregrine at home,
// the Census Book's notes, the stamps and the cues. The quest lines are held by tests/rpg-quests.test.js.

const en = TRANSLATIONS.en;
const block = Object.keys(en).filter((key) => /^(appt|pere|promo|stamp(Fondant|Judged|Canton|OnTime|Dairy|SungHome|CensusFiled|EnumeratorRealm)$|census(Lead|Leads|Founding|Continued|Realm|FirstWords|Last|Archive|Next|Cover|PNote_|Chose_|AskFor|FiledStamp))|^(worldCardCensus|docketBlankPages)$/.test(key));

describe("Volume One's other words", () => {
  it("are all there", () => {
    expect(block.length).toBeGreaterThan(100);
    for (const n of [3, 5, 8, 10, 15, 20, 25, 30]) for (const part of ["Title", "Body", "Ps"]) expect(en[`promo${part}${n}`], `promo${part}${n}`).toBeTruthy();
    for (let n = 1; n <= 24; n += 1) expect(en[`promoNotePs${n}`]).toBeTruthy();
  });

  it("keep the voice rules: no emoji, nothing blocked", () => {
    for (const key of block) {
      expect(hasEmoji(en[key]), key).toBe(false);
      expect(blockedWords(en[key]), key).toEqual([]);
    }
  });

  it("fit a speech bubble where someone says them", () => {
    for (const key of block.filter((k) => /^pereHome/.test(k))) expect(lineProblems(en[key]), key).toEqual([]);
  });

  it("never draw the Gate as a border", () => {
    const words = /\b(border|admit|admitted|refused|deport|papers please|visa denied|checkpoint)\b/i;
    for (const key of Object.keys(en).filter((k) => /^(vo1[FWLXID]|appt|pere|promo)/.test(k))) expect(words.test(en[key]), key).toBe(false);
  });
});
