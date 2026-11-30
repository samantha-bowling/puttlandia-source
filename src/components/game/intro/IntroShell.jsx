import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Volume2 } from "lucide-react";
import { t } from "@/lib/i18n";

// The first-time intro's frame (src/lib/intro.js, docs/intro.md): the film's cream over the whole screen, and the two
// keys. It is on screen from the tap itself, before the player's own code has arrived, so Skip is there from the first
// frame whatever the connection does; the player (IntroFilm.jsx) draws the film and its cards inside it.
//
// Skip takes the focus as the frame opens (the ring shows for a keyboard only, src/lib/input-modality.js), Escape
// skips too, and Tab stays between the frame's keys while it is up.
// How long Skip takes no pointer after the frame opens.
export const SKIP_GRACE_MS = 400;

export default function IntroShell({ lang, onSkip, onSound = null, children = null }) {
  const frame = useRef(null);
  const skip = useRef(null);
  useEffect(() => {
    skip.current?.focus({ preventScroll: true });
  }, []);
  // The Sound key goes away once it is pressed: the focus goes to Skip rather than nowhere.
  const sounded = Boolean(onSound);
  useEffect(() => {
    if (!sounded && !frame.current?.contains(document.activeElement)) skip.current?.focus({ preventScroll: true });
  }, [sounded]);
  // The page behind is out of reach while the film is up, for a pointer, the Tab key and a screen reader alike. The
  // router may put a new screen there while the film plays (Act II arriving), so whatever joins the page is put out of
  // reach as it arrives.
  useEffect(() => {
    const put = new Set();
    const reach = () => {
      for (const el of document.body.children) {
        if (el === frame.current || el.contains(frame.current) || el.hasAttribute("inert") || ["SCRIPT", "STYLE", "LINK"].includes(el.tagName)) continue;
        el.setAttribute("inert", "");
        put.add(el);
      }
    };
    reach();
    const watcher = typeof MutationObserver === "function" ? new MutationObserver(reach) : null;
    watcher?.observe(document.body, { childList: true });
    return () => {
      watcher?.disconnect();
      for (const el of put) el.removeAttribute("inert");
    };
  }, []);
  // The latest Skip, so the listener below is set once and stays first in line.
  const skipNow = useRef(onSkip);
  skipNow.current = onSkip;
  useEffect(() => {
    // Heard before anything on the screen beneath (the hole's own Escape, the drive card's any-key), and kept from it.
    const onKey = (event) => {
      event.stopPropagation();
      // A key still held from starting the film (Enter on a gold key) must not press Skip, which now has the focus.
      if (event.repeat && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        skipNow.current();
        return;
      }
      if (event.key !== "Tab") return;
      const keys = [...(frame.current?.querySelectorAll("button") || [])];
      if (!keys.length) return;
      const at = keys.indexOf(document.activeElement);
      const next = at < 0 ? 0 : (at + (event.shiftKey ? keys.length - 1 : 1)) % keys.length;
      event.preventDefault();
      keys[next].focus({ preventScroll: true });
    };
    const quiet = (event) => event.stopPropagation();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", quiet, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", quiet, true);
    };
  }, []);
  // The frame can come up by itself (the papers carry on a moment after their last tap), so a tap already on its way to
  // the screen beneath must not land on Skip: Skip takes no pointer for the frame's first moment. Escape always works.
  const opened = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const skipByTap = () => {
    if ((typeof performance !== "undefined" ? performance.now() : Infinity) - opened.current < SKIP_GRACE_MS) return;
    skipNow.current();
  };
  // On the page itself, so no screen's own layout can hold it in.
  return createPortal(
    <div ref={frame} role="dialog" aria-modal="true" aria-label={t("introLabel", lang)} data-testid="intro-film" className="fixed inset-0 z-stack overflow-hidden bg-paper">
      {children}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        {onSound ? (
          <button type="button" onClick={onSound} aria-label={t("introSoundLabel", lang)} data-testid="intro-sound" className="btn btn-secondary pointer-events-auto mb-1 h-12 gap-2 px-4">
            <Volume2 aria-hidden="true" size={20} strokeWidth={2.6} />
            {t("introSound", lang)}
          </button>
        ) : (
          <span />
        )}
        <button ref={skip} type="button" onClick={skipByTap} aria-label={t("introSkipLabel", lang)} data-testid="intro-skip" className="btn btn-secondary pointer-events-auto mb-1 h-12 min-w-[88px] px-5">
          {t("introSkip", lang)}
        </button>
      </div>
    </div>,
    document.body
  );
}
