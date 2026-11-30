import { afterEach, describe, expect, it, vi } from "vitest";
import { CLIPBOARD_WAIT_MS, shareLink } from "@/lib/share";

// Sending a challenge (src/lib/share.js): the share sheet on a touch screen, the clipboard elsewhere, and an answer
// that never claims a copy that did not happen.

function stubBrowser({ coarse, share, clipboard }) {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: coarse }) });
  vi.stubGlobal("navigator", { ...(share ? { share } : {}), ...(clipboard ? { clipboard } : {}) });
}
afterEach(() => vi.unstubAllGlobals());

const LINK = { title: "A challenge", text: "Beat my 3", url: "https://puttlandia.base44.app/play?mode=duel&seed=DAILY-2026-11-14&target=3" };

describe("shareLink", () => {
  it("opens the share sheet on a touch screen, with the line and the link", async () => {
    const share = vi.fn().mockResolvedValue();
    const writeText = vi.fn().mockResolvedValue();
    stubBrowser({ coarse: true, share, clipboard: { writeText } });
    expect(await shareLink(LINK)).toBe("shared");
    expect(share).toHaveBeenCalledWith(LINK);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("says nothing when the player closes the sheet", async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error("closed"), { name: "AbortError" }));
    const writeText = vi.fn().mockResolvedValue();
    stubBrowser({ coarse: true, share, clipboard: { writeText } });
    expect(await shareLink(LINK)).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies when the sheet refuses for any other reason", async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error("not allowed"), { name: "NotAllowedError" }));
    const writeText = vi.fn().mockResolvedValue();
    stubBrowser({ coarse: true, share, clipboard: { writeText } });
    expect(await shareLink(LINK)).toBe("copied");
    expect(writeText).toHaveBeenCalledWith(LINK.url);
  });

  it("copies on a desktop, even one with a share sheet", async () => {
    const share = vi.fn().mockResolvedValue();
    const writeText = vi.fn().mockResolvedValue();
    stubBrowser({ coarse: false, share, clipboard: { writeText } });
    expect(await shareLink(LINK)).toBe("copied");
    expect(share).not.toHaveBeenCalled();
  });

  it("fails honestly: a refused clipboard, no clipboard, or no link", async () => {
    stubBrowser({ coarse: false, clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    expect(await shareLink(LINK)).toBe("failed");
    stubBrowser({ coarse: false });
    expect(await shareLink(LINK)).toBe("failed");
    expect(await shareLink({ ...LINK, url: "" })).toBe("failed");
  });

  it("gives up on a clipboard that never answers, rather than waiting for ever", async () => {
    vi.useFakeTimers();
    try {
      stubBrowser({ coarse: false, clipboard: { writeText: vi.fn(() => new Promise(() => {})) } });
      const outcome = shareLink(LINK);
      await vi.advanceTimersByTimeAsync(CLIPBOARD_WAIT_MS + 10);
      expect(await outcome).toBe("failed");
    } finally {
      vi.useRealTimers();
    }
  });
});
