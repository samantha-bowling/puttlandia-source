import { describe, expect, it } from "vitest";
import { letterFor } from "@/rpg/promotion";
import { wordsOf } from "@/rpg/ui/Promotion";

// Mobile review R10: a Commission for a title crossed on the way to a higher grade names the grade its seal shows.
const claimedBelow = (n) => (key) => Number(key.split(":")[1]) <= n;

describe("a promotion letter's words and its seal", () => {
  it("names the grade reached when it is past the title's grade", () => {
    const letter = letterFor(11, 9, claimedBelow(9));
    expect(letter).toMatchObject({ kind: "commission", title: 10, grade: 11 });
    const { body } = wordsOf(letter, "en");
    expect(body).toContain("Grade 10");
    expect(body).toContain("Grade 11");
  });
  it("says nothing more when the grade is the title's own", () => {
    const { body } = wordsOf(letterFor(10, 9, claimedBelow(9)), "en");
    expect(body).toContain("Grade 10");
    expect(body).not.toContain("since reached");
  });
});
