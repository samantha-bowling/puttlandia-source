// Back to Settings: a page opened from Settings goes back to the screen Settings was over, with Settings open again,
// and only then (src/lib/settings-return.js).
import { describe, expect, it } from "vitest";
import { SETTINGS_PAGES, afterMove, opensSettings } from "@/lib/settings-return";

const walk = (note, ...paths) => paths.reduce((n, path) => afterMove(n, path), note);
const left = (page, host) => ({ page, host, seen: false });

describe("back to Settings", () => {
  it("covers every page Settings links to", () => {
    expect(SETTINGS_PAGES).toEqual(["/account", "/handbook", "/terms", "/privacy", "/credits"]);
  });

  it("opens Settings again on the screen it was over, once the page has been seen", () => {
    for (const page of SETTINGS_PAGES) {
      for (const host of ["/", "/town", "/world", "/home", "/district/pink-beak-atoll"]) {
        const back = walk(left(page, host), page, host);
        expect(opensSettings(back, host), `${page} from ${host}`).toBe(true);
      }
    }
  });

  it("does not open before the page was reached, or on another screen", () => {
    expect(opensSettings(left("/terms", "/town"), "/town")).toBe(false);
    expect(opensSettings(walk(left("/terms", "/town"), "/terms"), "/world")).toBe(false);
  });

  it("forgets the way back when the player goes somewhere else first", () => {
    // From the Account to the passport, and then home: Settings stays shut.
    expect(walk(left("/account", "/"), "/account", "/passport")).toBeNull();
    expect(opensSettings(walk(left("/account", "/"), "/account", "/passport", "/"), "/")).toBe(false);
  });

  it("has nothing to open without a note", () => {
    expect(afterMove(null, "/terms")).toBeNull();
    expect(opensSettings(null, "/")).toBe(false);
  });
});
