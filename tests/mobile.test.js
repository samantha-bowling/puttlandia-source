import { describe, expect, it } from "vitest";
import { installOffer, isApple } from "@/lib/install";
import { BUZZ } from "@/lib/haptics";
import { CANCEL_PX, MAX_DRAG_PX } from "@/game/putt-input";

describe("the home screen offer", () => {
  const base = { installed: false, dismissed: false, daysPlayed: 2, apple: false, hasPrompt: false, touch: true };
  it("waits for a second day, and never shows once installed or dismissed", () => {
    expect(installOffer({ ...base, daysPlayed: 1 })).toBeNull();
    expect(installOffer({ ...base, installed: true, hasPrompt: true })).toBeNull();
    expect(installOffer({ ...base, dismissed: true, apple: true })).toBeNull();
  });
  it("uses the browser's own prompt where there is one, the two steps on Apple, the menu elsewhere on a phone", () => {
    expect(installOffer({ ...base, hasPrompt: true })).toBe("prompt");
    expect(installOffer({ ...base, apple: true })).toBe("apple");
    expect(installOffer(base)).toBe("menu");
    expect(installOffer({ ...base, touch: false })).toBeNull();
  });
  it("knows an iPad that calls itself a Mac", () => {
    expect(isApple({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" })).toBe(true);
    expect(isApple({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 })).toBe(true);
    expect(isApple({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe(false);
    expect(isApple({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)" })).toBe(false);
  });
});

describe("putting by touch", () => {
  it("cancels within a fingertip of where the finger went down, well short of a real putt", () => {
    expect(CANCEL_PX).toBeGreaterThanOrEqual(24);
    expect(CANCEL_PX).toBeLessThan(MAX_DRAG_PX / 4);
  });
  it("keeps every buzz short", () => {
    for (const pattern of Object.values(BUZZ)) for (const ms of [].concat(pattern)) expect(ms).toBeLessThanOrEqual(60);
  });
});
