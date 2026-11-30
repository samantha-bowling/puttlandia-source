// The caddie's worker: plays a hole a citizen built in course mode (src/lib/built-course.js) on a background thread,
// so the builder never stops while the robot plays it twenty or forty times. Same code as the page: the robot's
// verdict here is the verdict the page would reach.
import { rateHole } from "@/game/caddie";

self.postMessage({ type: "ready" });

self.onmessage = (event) => {
  const { id, hole } = event.data || {};
  try {
    self.postMessage({ type: "verdict", id, verdict: rateHole(hole) });
  } catch (error) {
    self.postMessage({ type: "verdict", id, verdict: { ok: false, reason: String(error?.message || error) } });
  }
};
