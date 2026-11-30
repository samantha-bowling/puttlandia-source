import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// Small hooks the screens share. src/design/README.md says what to use when.

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function onReducedMotionChange(callback) {
  const query = window.matchMedia?.(REDUCED_MOTION);
  query?.addEventListener?.("change", callback);
  return () => query?.removeEventListener?.("change", callback);
}

// Whether the device itself asks for less motion. False on the server and in the first client render, like a setting.
// The 3D reads this through `accessibility.reducedMotion` (usePuttlandiaSession), so most screens never need it.
export function useDeviceReducedMotion() {
  return useSyncExternalStore(
    onReducedMotionChange,
    () => Boolean(window.matchMedia?.(REDUCED_MOTION).matches),
    () => false
  );
}

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

function onFinePointerChange(callback) {
  const query = window.matchMedia?.(FINE_POINTER);
  query?.addEventListener?.("change", callback);
  return () => query?.removeEventListener?.("change", callback);
}

// Whether the player has a mouse or trackpad, and so probably a keyboard: a hint can then mention the arrow keys.
// False on the server and in the first client render, so touch is what is assumed until the browser says otherwise.
export function useFinePointer() {
  return useSyncExternalStore(
    onFinePointerChange,
    () => Boolean(window.matchMedia?.(FINE_POINTER).matches),
    () => false
  );
}

// Keeps the last value on screen while it fades away: `{ value, leaving }`, or null once it has gone.
export function useFadeOut(value, ms) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (value) {
      setShown({ value, leaving: false });
      return undefined;
    }
    setShown((was) => (was ? { ...was, leaving: true } : null));
    const timer = setTimeout(() => setShown(null), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return shown;
}

// Whether the developer's frame-rate readout is on: `?perf=1` on a 3D screen turns it on for the visit, `?perf=0` off.
// Nothing in the game links to it (docs/world-map-mobile.md).
export function usePerfFlag() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      const flag = new URLSearchParams(window.location.search).get("perf");
      if (flag === "1") window.sessionStorage.setItem("puttlandia_perf", "1");
      if (flag === "0") window.sessionStorage.removeItem("puttlandia_perf");
      setOn(window.sessionStorage.getItem("puttlandia_perf") === "1");
    } catch {
      setOn(false);
    }
  }, []);
  return on;
}

// The loading curtain and what sits on the scene: the screen's keys and panels stay hidden while the curtain covers
// the 3D, then fade in as it lifts. Returns { covered, setCovered, veil }: pass setCovered to LoadingCurtain's
// onCovered, and veil into the className of anything that should wait for it.
export function useCurtainVeil() {
  const [covered, setCovered] = useState(true);
  return { covered, setCovered, veil: covered ? "invisible" : "animate-fade-in" };
}

// A ref that always holds the newest value, set after each render: for callbacks and settings the 3D engine reads
// later, without restarting the engine every time a parent re-renders.
export function useLatest(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
