import { useSyncExternalStore } from "react";

// A hold on the scene behind: while a moment draws a 3D model of its own (a landmark turning on a plinth, say), the
// map and the town pause on their last frame, so two WebGL scenes never draw at once (docs/design/m3a-ground.md 1.2a).
// Anyone may hold; each hold is let go by the function it returns. Scenes read `useSceneHeld()`.

const holds = new Set();
const listeners = new Set();
const tell = () => {
  for (const listener of listeners) listener();
};

export function holdScenes() {
  const token = {};
  holds.add(token);
  tell();
  return () => {
    if (holds.delete(token)) tell();
  };
}

export function scenesHeld() {
  return holds.size > 0;
}

export function useSceneHeld() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    scenesHeld,
    () => false
  );
}

// --- A loading curtain is up ---
// A moment that comes on its own (a Standing step, say) waits until no loading curtain covers the screen
// (src/components/game/LoadingCurtain.jsx raises one while it covers).

const curtains = new Set();
const curtainListeners = new Set();
const tellCurtains = () => {
  for (const listener of curtainListeners) listener();
};

export function raiseCurtain() {
  const token = {};
  curtains.add(token);
  tellCurtains();
  return () => {
    if (curtains.delete(token)) tellCurtains();
  };
}

export function useCurtainUp() {
  return useSyncExternalStore(
    (listener) => {
      curtainListeners.add(listener);
      return () => curtainListeners.delete(listener);
    },
    () => curtains.size > 0,
    () => false
  );
}
