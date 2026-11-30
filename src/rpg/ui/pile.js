import { WIDE_SCREEN } from "@/design/desk";

// The Post Office's pile: a letter waiting on top brings itself into view as the sheet opens, on a phone, where the
// sheet is one long column. On a computer the Post Office is a desk panel that opens at its top, its heading in view
// (the merged tracks' review, 2026-11-19: it opened scrolled past its heading), so nothing is scrolled there.
export function pileIntoView(element) {
  if (!element || (typeof window !== "undefined" && window.matchMedia?.(WIDE_SCREEN).matches)) return;
  element.scrollIntoView?.({ block: "start", behavior: "auto" });
}
