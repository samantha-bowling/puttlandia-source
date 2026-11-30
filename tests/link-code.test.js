import { describe, expect, it } from "vitest";
import { fromLinkCode, toLinkCode } from "@/lib/link-code";

describe("link codes", () => {
  it("round-trips a value", async () => {
    const value = { title: "Windy Lane", walls: [1, 2, 3], par: 3 };
    const code = await toLinkCode(value, 2000);
    expect(typeof code).toBe("string");
    expect(await fromLinkCode(code, 2000)).toEqual(value);
  });

  it("refuses a short code that swells past the limit, without keeping it whole (review G6)", async () => {
    // 200,000 spaces squeeze to a few hundred characters; the limit for a 2,000-character code is 40,000.
    const code = await toLinkCode({ pad: " ".repeat(200000) }, 2000);
    expect(typeof code).toBe("string");
    expect(code.length).toBeLessThan(2000);
    expect(await fromLinkCode(code, 2000)).toBe(null);
  });

  it("refuses what is not a code", async () => {
    expect(await fromLinkCode("not a code!", 2000)).toBe(null);
    expect(await fromLinkCode("", 2000)).toBe(null);
    expect(await fromLinkCode("A".repeat(2001), 2000)).toBe(null);
  });
});
