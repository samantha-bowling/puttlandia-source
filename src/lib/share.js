// Sending a link (owner, 2026-11-14): on a phone the share sheet opens, with a line that makes the link an
// invitation, so a challenge is two taps (share, pick someone) instead of copy, switch app, pick, paste. Where
// there is no share sheet (most desktops) the link is copied. The answer says what happened, so the caller's
// toast never claims a copy that did not happen.
//
// Returns "shared" (the sheet took it), "cancelled" (the player closed the sheet: say nothing), "copied", or
// "failed" (no sheet and no clipboard, or both refused).
export async function shareLink({ title, text, url }) {
  if (!url) return "failed";
  const nav = typeof navigator === "undefined" ? null : navigator;
  if (prefersShareSheet() && typeof nav?.share === "function") {
    try {
      await nav.share({ title, text, url });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
      // Refused for another reason (not allowed here, too soon after another sheet): copy instead.
    }
  }
  try {
    if (!nav?.clipboard) return "failed";
    // A clipboard that never answers (seen in the wild: a page inside another site's frame, a clipboard another app
    // is holding) would leave the caller waiting for ever, so a copy that has not landed in time counts as refused.
    const answer = await Promise.race([
      nav.clipboard.writeText(url).then(() => "copied"),
      new Promise((resolve) => setTimeout(() => resolve("failed"), CLIPBOARD_WAIT_MS)),
    ]);
    return answer;
  } catch {
    return "failed";
  }
}

// How long a copy may take before it is called refused.
export const CLIPBOARD_WAIT_MS = 2500;

// Touch screens get the sheet. A desktop browser with a share sheet (Safari, Edge) still copies: there a pasted
// link is the habit, and a system sheet over a game page is a surprise.
export function prefersShareSheet() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches;
}
