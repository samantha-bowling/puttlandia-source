import { useEffect } from "react";

// A line for the speech bubble that is up: an optional layer has someone say something more, in the bubble already over
// their head (Ministry Permits' gifts: the reaction to a present, docs/design/m3a-ground.md 5.2). A shared service, like
// src/lib/scene-hold.js. The town and the districts listen; a line for anyone not speaking now is dropped.

const listeners = new Set();

export function sayInBubble(person, line) {
  if (typeof person !== "string" || !person || typeof line !== "string" || !line) return;
  for (const listener of listeners) listener(person, line);
}

// For a screen with a bubble: `setBubble` is its state setter ({ name, line, person } or null).
export function useBubbleSay(setBubble) {
  useEffect(() => {
    const listener = (person, line) => setBubble((bubble) => (bubble && bubble.person === person ? { ...bubble, line } : bubble));
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, [setBubble]);
}
