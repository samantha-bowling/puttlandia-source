import { describe, expect, it } from "vitest";
import { shouldNudge } from "@/lib/nudge";

const base = { hasResult: true, signedIn: false, accountsOn: true, holesPlayed: 3, lastDay: null, today: "2026-11-07" };

describe("the sign-in invitation on the result sheet", () => {
  it("is offered to a guest after three holes", () => {
    expect(shouldNudge(base)).toBe(true);
    expect(shouldNudge({ ...base, holesPlayed: 2 })).toBe(false);
  });

  it("never appears while a hole is being played (no result yet)", () => {
    expect(shouldNudge({ ...base, hasResult: false })).toBe(false);
  });

  it("is offered once a day, and again tomorrow", () => {
    expect(shouldNudge({ ...base, lastDay: "2026-11-07" })).toBe(false);
    expect(shouldNudge({ ...base, lastDay: "2026-11-06" })).toBe(true);
  });

  it("is not offered to someone signed in, or when accounts are off", () => {
    expect(shouldNudge({ ...base, signedIn: true })).toBe(false);
    expect(shouldNudge({ ...base, accountsOn: false })).toBe(false);
  });
});