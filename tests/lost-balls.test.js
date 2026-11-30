import { describe, expect, it } from "vitest";
import { GOLDEN_VALUE, ballFoundLine, sanitizeBalls, withBall } from "@/lib/lost-balls";
import { t } from "@/lib/i18n";

describe("lost balls", () => {
  const today = sanitizeBalls(null, "2026-11-17");

  it("counts a white ball as one and a golden ball as five", () => {
    expect(GOLDEN_VALUE).toBe(5);
    const white = withBall(today, "fondant-hills#0");
    expect(white.total).toBe(1);
    const golden = withBall(white, "fondant-hills#g", true);
    expect(golden.total).toBe(6);
    expect(golden.found).toEqual(["fondant-hills#0", "fondant-hills#g"]);
  });

  it("counts Puttington's golden ball as five", () => {
    expect(withBall(today, "town:2026-11-17", true).total).toBe(5);
  });

  it("never counts the same ball twice", () => {
    const once = withBall(today, "fondant-hills#g", true);
    expect(withBall(once, "fondant-hills#g", true)).toBe(once);
  });

  it("keeps the lifetime total when the day turns over, and forgets the day's finds", () => {
    const found = withBall(today, "fondant-hills#g", true);
    const tomorrow = sanitizeBalls(found, "2026-11-18");
    expect(tomorrow.total).toBe(5);
    expect(tomorrow.found).toEqual([]);
  });

  it("always says a golden ball counts as five, even on the first or last find", () => {
    for (const first of [false, true]) {
      for (const left of [0, 3]) {
        const key = ballFoundLine({ golden: true, first, left });
        expect(t(key, "en")).toMatch(/counts it as five/);
      }
    }
  });

  it("keeps the white ball's lines as they were", () => {
    expect(ballFoundLine({ left: 0 })).toBe("worldBallsAll");
    expect(ballFoundLine({ first: true, left: 4 })).toBe("worldBallFirst");
    expect(ballFoundLine({ left: 4 })).toBe(null);
  });
});
