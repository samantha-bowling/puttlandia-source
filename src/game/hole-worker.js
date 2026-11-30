// The hole worker: makes holes on a background thread, so the screen never stops while the robot plays a new
// hole twenty-one times. It runs the very same code as the page (src/lib/hole-jobs.js), so a hole made here
// is the hole the page would have made.
//
// Every hole it finishes is sent to the page as it is made ({ type: "hole", key, made }), where the page keeps
// it (src/lib/hole-service.js). When a job is done the page is told ({ type: "done", id }) and asks for the
// hole again; this time it is already kept, so the answer is immediate. On loading it says { type: "ready" }.
import { setHoleStore } from "@/game/generator";
import { runHoleJob } from "@/lib/hole-jobs";

setHoleStore({
  read: () => null,
  write: (key, made) => self.postMessage({ type: "hole", key, made }),
});

// Say so as soon as this file has loaded: the page waits for a worker that is running, however long a hole takes,
// and gives up on one that never says a word (src/lib/hole-service.js).
self.postMessage({ type: "ready" });

self.onmessage = (event) => {
  const { id, job } = event.data || {};
  try {
    runHoleJob(job);
    self.postMessage({ type: "done", id });
  } catch (error) {
    self.postMessage({ type: "done", id, error: String(error?.message || error) });
  }
};
