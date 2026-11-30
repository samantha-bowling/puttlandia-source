import { useEffect, useRef } from "react";

// Where the keyboard goes when one of the layer's screens appears (review, 2026-11-13).

// A card that asks something of the player (not modal: the map stays theirs) takes the focus on its main action when it
// appears, gives it back when it goes, and closes on Escape (review, 2026-11-13).
export function useCardFocus(ref, onClose, when = true) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!when) return undefined;
    const before = document.activeElement;
    const node = ref.current;
    const target = node?.querySelector("[data-autofocus]") || node?.querySelector("button");
    target?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === "Escape" && node?.contains(document.activeElement)) close.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (before && typeof before.focus === "function" && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [ref, when]);
}

// A dialog opens on its main action (data-autofocus), as the game's own sheets do.
export function focusMain(event) {
  const target = event.currentTarget?.querySelector?.("[data-autofocus]");
  if (!target) return;
  event.preventDefault();
  target.focus({ preventScroll: true });
}
