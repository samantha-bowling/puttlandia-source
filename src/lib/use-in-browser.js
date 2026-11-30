import { useEffect, useState } from "react";

// A value worked out in the player's browser, after the page has appeared. Null on the server and in the
// first render.
//
// Generating a hole (src/lib/holes.js) means play-testing it with the robot caddie: 20 to 60 ms of work, more
// for the weekly three. Done during the server render, every page view would spend that on Base44's servers,
// within a time limit nobody publishes per plan. Done here, the server only sends the page, and the holes cost
// the player's device a moment instead. Every screen that shows a generated hole uses this.
export function useInBrowser(compute, deps) {
  const [value, setValue] = useState(null);
  useEffect(() => {
    setValue(compute());
    // `compute` is a fresh closure every render; `deps` says when its answer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
