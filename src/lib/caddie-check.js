// Asking the caddie about a hole a citizen built (course mode, src/lib/built-course.js): the robot plays it in its
// own worker (src/game/caddie-worker.js) and says whether it can be finished and at what par. Where a browser has
// no workers, it plays on the page, after a beat so the "checking" state is drawn first.
import { rateHole } from "@/game/caddie";

// Long enough for a twelve-piece course on a slow phone (about 3.5 s on a desktop); past this the check has failed.
export const CADDIE_LIMIT_MS = 45000;

export function askCaddie(hole) {
  const inBrowser = typeof window !== "undefined";
  if (!inBrowser || typeof Worker !== "function") {
    return new Promise((resolve) => setTimeout(() => resolve(safeRate(hole)), 30));
  }
  return new Promise((resolve) => {
    let worker;
    try {
      worker = new Worker(new URL("../game/caddie-worker.js", import.meta.url), { type: "module" });
    } catch {
      setTimeout(() => resolve(safeRate(hole)), 30);
      return;
    }
    const finish = (verdict) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(verdict);
    };
    const timer = setTimeout(() => finish({ ok: false, reason: "timeout" }), CADDIE_LIMIT_MS);
    worker.onmessage = (event) => {
      if (event.data?.type === "verdict") finish(event.data.verdict);
    };
    worker.onerror = () => finish({ ok: false, reason: "worker" });
    worker.postMessage({ id: 1, hole });
  });
}

function safeRate(hole) {
  try {
    return rateHole(hole);
  } catch (error) {
    return { ok: false, reason: String(error?.message || error) };
  }
}
