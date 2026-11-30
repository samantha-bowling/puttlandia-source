import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WIDE_SCREEN } from "@/design/desk";

// The phone's moving HUD (owner, 2026-11-30): the map while driving or rowing, Puttington and the districts while
// walking. docs/world-map-mobile.md ("Driving and rowing on a phone") and docs/town-views.md ("Walking on a phone").

// True for a while after `on` goes false: `on` itself the moment it comes on, false once it has stayed off for `ms`.
// A walk that stops for a frame at a wall, or a car that brakes at a junction, is still a walk.
export function useSettled(on, ms = 900) {
  const [held, setHeld] = useState(Boolean(on));
  useEffect(() => {
    if (on) {
      setHeld(true);
      return undefined;
    }
    const id = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(id);
  }, [on, ms]);
  return Boolean(on) || held;
}

// The top bar fading back while the player is on the move: `faded` once `moving` has lasted 2 s and the bar has not
// been touched for 3 s; `wake()` (a touch on the bar) brings it back for those 3 s. `enabled` false (a computer, high
// contrast, looking round) never fades.
export function useHudFade(moving, enabled = true) {
  const [faded, setFaded] = useState(false);
  const wokeAt = useRef(0);
  useEffect(() => {
    if (!moving || !enabled) {
      setFaded(false);
      return undefined;
    }
    const since = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const fade = now - since > 2000 && now - wokeAt.current > 3000;
      setFaded((was) => (was === fade ? was : fade));
    }, 250);
    return () => clearInterval(id);
  }, [moving, enabled]);
  const wake = useCallback(() => {
    wokeAt.current = performance.now();
    setFaded(false);
  }, []);
  return { faded: enabled && faded, wake };
}

// A phone held upright: not a computer's window, and not a phone on its side (`flat:` in tailwind.config.js), which keeps
// its own row layout.
const FLAT = "(orientation: landscape) and (max-height: 520px)";
// Kept at module scope, so React subscribes once rather than on every render (adversarial review, 2026-11-30).
const lists = () => (typeof window !== "undefined" && window.matchMedia ? [window.matchMedia(WIDE_SCREEN), window.matchMedia(FLAT)] : []);
function subscribeUpright(listener) {
  const watched = lists();
  watched.forEach((media) => media.addEventListener?.("change", listener));
  return () => watched.forEach((media) => media.removeEventListener?.("change", listener));
}
function uprightNow() {
  const [wide, flat] = lists();
  return Boolean(wide && flat) && !wide.matches && !flat.matches;
}
export function useUprightPhone() {
  return useSyncExternalStore(subscribeUpright, uprightNow, () => false);
}
