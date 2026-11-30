import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

const en = TRANSLATIONS.en;

// The companion screens as the Register of Companions (the owner, 2026-11-18: direction A).

describe("the Register's entry number", () => {
  it("is the same for a companion every time, a C and four figures", async () => {
    const { registerNo } = await import("@/rpg/ui/Companion");
    expect(registerNo("cinvntry1")).toBe(registerNo("cinvntry1"));
    for (const id of ["cinvntry1", "c1", "", undefined, "x".repeat(80)]) expect(registerNo(id)).toMatch(/^C-\d{4}$/);
    expect(new Set(["ca", "cb", "cc", "cd", "ce"].map(registerNo)).size).toBeGreaterThan(1);
  });
});

describe("the Register's words", () => {
  it("are all there, plainly written", () => {
    const keys = ["compRegRef", "compRegTitle", "compRegCoat", "compRegLivesAt", "compRegTricks", "compRegEndorsed", "compRegSigned", "compRegStanding", "compDoneStamp", "compAmendTitle", "compBondTrickEndorsed", "compFitFor", "compFitPut", "compFitEarned"];
    for (const key of keys) {
      expect(en[key], key).toBeTruthy();
      expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    }
    expect(en.compRegRef).toContain("{ref}");
  });
});
