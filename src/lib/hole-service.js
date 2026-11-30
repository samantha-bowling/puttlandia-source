// Holes in the browser: made off the main thread, and kept on the device.
//
// Making a hole means the robot plays it twenty-one times: tens of milliseconds on a desktop, up to a second
// or two on a modest phone, and more for a world hole (up to six candidates). Done on the page, the screen
// would stop for that long. So:
//
//   - Most holes are not made here at all: they come ready-made in the HOLE BOOK (src/lib/hole-book.js), made
//     and checked when the game was built. The store looks there first.
//   - Every finished hole is KEPT on this device (localStorage), filed under the generator version and the
//     fingerprint of the holes the code makes (HOLE_FINGERPRINT). A new build that makes different holes files
//     them elsewhere and clears the old ones, so a kept hole is always exactly the hole the code would make.
//   - A hole that is not kept yet is made in the HOLE WORKER (src/game/hole-worker.js) and kept as it arrives.
//   - If the worker cannot help (an old browser, a blocked script, one that never answers), the hole is made on the
//     page as before. A worker that is only slow is waited for.
//
//   const hole = useHoleJob({ kind: "daily", date })    null until ready (src/lib/hole-jobs.js lists the jobs)
//   warmHoles([job, job])                              make holes the player is likely to want next, when idle
import { useEffect, useState } from "react";
import { HOLE_FINGERPRINT, onlyKept, setHoleStore } from "@/game/generator";
import { hashString } from "@/game/rng";
import { GENERATOR_VERSION } from "@/game/version";
import { shownHole } from "@/lib/hole-titles";
import { booksFor, createShelf, loadBooks } from "@/lib/hole-book";
import { runHoleJob } from "@/lib/hole-jobs";

const PREFIX = "puttlandia_hole:";
const INDEX = "puttlandia_hole_index";
const MAX_KEPT = 150;
const NAMESPACE = `${PREFIX}${GENERATOR_VERSION}.${hashString(HOLE_FINGERPRINT).toString(36)}:`;

// A kept hole has to look like a hole before it is used; anything else is ignored and made afresh.
function looksLikeHole(made) {
  return (
    made &&
    typeof made === "object" &&
    typeof made.seed === "string" &&
    Number.isFinite(made.par) &&
    Number.isFinite(made.width) &&
    Number.isFinite(made.length) &&
    made.tee &&
    made.cup &&
    Array.isArray(made.obstacles) &&
    Array.isArray(made.walls) &&
    Array.isArray(made.blocks) &&
    Array.isArray(made.water) &&
    made.rating &&
    typeof made.rating === "object"
  );
}

// The store, over any object shaped like localStorage (tests pass their own). Holes made in this visit are
// also held in memory, so they are there even when storage is full or switched off.
export function createHoleStore(storage, { namespace = NAMESPACE, limit = MAX_KEPT, shelf = null } = {}) {
  const memory = new Map();
  const slot = (key) => `${namespace}${hashString(key).toString(36)}`;
  const index = () => {
    try {
      const list = JSON.parse(storage?.getItem(INDEX) || "[]");
      return Array.isArray(list) ? list.filter((entry) => typeof entry === "string" && entry.startsWith(namespace)) : [];
    } catch {
      return [];
    }
  };
  // Holes kept by an older build are of no use: let them go.
  try {
    const stale = [];
    for (let i = 0; i < (storage?.length || 0); i++) {
      const name = storage.key(i);
      if (name && name.startsWith(PREFIX) && !name.startsWith(namespace)) stale.push(name);
    }
    for (const name of stale) storage.removeItem(name);
  } catch {
    // Storage is not available; memory still works.
  }
  return {
    read(key) {
      // A booked hole first: made and checked when the game was built.
      const booked = shelf?.get(key);
      if (booked) return booked;
      if (memory.has(key)) return memory.get(key);
      try {
        const raw = storage?.getItem(slot(key));
        if (!raw) return null;
        const kept = JSON.parse(raw);
        // The full key is kept beside the hole, so two keys that share a short name are never confused.
        if (kept?.key !== key || !looksLikeHole(kept.made)) return null;
        memory.set(key, kept.made);
        return kept.made;
      } catch {
        return null;
      }
    },
    write(key, made) {
      if (!looksLikeHole(made)) return;
      memory.set(key, made);
      if (memory.size > limit) memory.delete(memory.keys().next().value);
      try {
        const name = slot(key);
        storage.setItem(name, JSON.stringify({ key, made }));
        const list = index().filter((entry) => entry !== name);
        list.push(name);
        while (list.length > limit) storage.removeItem(list.shift());
        storage.setItem(INDEX, JSON.stringify(list));
      } catch {
        // Full or switched off: the hole stays in memory for this visit.
      }
    },
  };
}

const inBrowser = typeof window !== "undefined" && typeof document !== "undefined";
let browserStore = null;
const shelf = createShelf();
// The books for today and tomorrow, loading from the start. Screens wait for them (a moment, from the game's own
// files) before deciding whether a hole needs making.
let booksReady = Promise.resolve([]);
if (inBrowser) {
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  browserStore = createHoleStore(storage, { shelf });
  setHoleStore(browserStore);
  booksReady = loadBooks(shelf, booksFor(new Date())).catch(() => []);
}

// --- The worker ------------------------------------------------------------------------------------------
//
// A hole that is not kept is made in the worker, and a slow worker is waited for: a shaped hole outside the book can
// take a modest phone a minute or more, and making it a second time on the page (which is what giving up used to do,
// while the worker carried on) froze the slowest phones for longest. The page only makes a hole itself when the
// worker cannot help at all:
//   - it cannot be started (an old browser, a blocked script), or stops with an error;
//   - it never says a word: the worker announces itself as soon as it has loaded ({ type: "ready" }), so one that has
//     said nothing after WORKER_SILENT_MS is not running;
//   - it is alive but has not said a word for WORKER_LIMIT_MS while a job waits on it. It speaks for every hole it
//     finishes, so that is one hole taking longer than any hole does.
// In each case the worker is stopped before anyone is told, so the page and the worker never make the same hole at
// the same time, and it is not started again in this visit.

export const WORKER_SILENT_MS = 15000;
export const WORKER_LIMIT_MS = 300000;

// The requests to one worker. `start()` returns something shaped like a Worker (postMessage, terminate, and
// onmessage / onerror to be set here), or throws; `onHole(key, made)` keeps each hole as it arrives. Tests pass their
// own worker; the game passes the real one below.
export function createHoleRequests({ start, onHole, silentMs = WORKER_SILENT_MS, limitMs = WORKER_LIMIT_MS }) {
  let worker = null;
  let broken = false;
  let heard = false;
  let silence = null;
  let watchdog = null;
  let nextId = 1;
  const waiting = new Map();

  // The watchdog: the longest a running worker may go without a word while anything waits on it. It says something
  // for every hole it finishes and every job it ends, so a quiet spell this long is one hole that will not come.
  // Counted from the worker's last word, never from when a job was asked for: a job queued behind others (holes made
  // ahead, then the one the screen wants) is not late because it waited its turn.
  function watch(restart) {
    if (!waiting.size) {
      clearTimeout(watchdog);
      watchdog = null;
      return;
    }
    if (watchdog && !restart) return;
    clearTimeout(watchdog);
    watchdog = setTimeout(() => giveUp("the hole worker took too long"), limitMs);
  }

  function giveUp(reason) {
    broken = true;
    clearTimeout(silence);
    clearTimeout(watchdog);
    silence = null;
    watchdog = null;
    try {
      worker?.terminate();
    } catch {
      // Already gone.
    }
    worker = null;
    const failed = [...waiting.values()];
    waiting.clear();
    for (const entry of failed) entry.reject(new Error(reason));
  }

  function get() {
    if (worker || broken) return worker;
    try {
      worker = start();
    } catch {
      worker = null;
    }
    if (!worker) {
      broken = true;
      return null;
    }
    worker.onmessage = (event) => {
      const message = event?.data || {};
      // Anything it says shows it is running.
      heard = true;
      clearTimeout(silence);
      silence = null;
      if (message.type === "hole") onHole?.(message.key, message.made);
      else if (message.type === "done") {
        const entry = waiting.get(message.id);
        if (entry) {
          waiting.delete(message.id);
          if (message.error) entry.reject(new Error(message.error));
          else entry.resolve();
        }
      }
      watch(true);
    };
    worker.onerror = () => giveUp("the hole worker stopped");
    silence = setTimeout(() => {
      if (!heard) giveUp("the hole worker never answered");
    }, silentMs);
    return worker;
  }

  return {
    // Make the holes a job needs in the worker. Resolves when they are kept; rejects if the worker cannot help, and
    // the caller then makes them on the page.
    request(job) {
      const thread = get();
      if (!thread) return Promise.reject(new Error("no hole worker"));
      return new Promise((resolve, reject) => {
        const id = nextId++;
        try {
          thread.postMessage({ id, job });
        } catch {
          // This job could not be sent (it is not plain data). It fails alone; the worker is as it was.
          reject(new Error("the hole worker could not take the job"));
          return;
        }
        waiting.set(id, { resolve, reject });
        watch(false);
      });
    },
    get broken() {
      return broken;
    },
  };
}

const requests = createHoleRequests({
  start: () => (inBrowser && typeof Worker === "function" ? new Worker(new URL("../game/hole-worker.js", import.meta.url), { type: "module" }) : null),
  onHole: (key, made) => browserStore?.write(key, made),
});

// Make the holes a job needs in the worker. Resolves when they are kept; rejects if the worker cannot help, and
// the caller then makes them on the page.
export function requestHoles(job) {
  return requests.request(job);
}

// The hole a job describes, if it is kept already: no waiting, no work.
export function keptHole(job) {
  return onlyKept(() => runHoleJob(job));
}

// The hole (or holes) a job describes: null until ready. Kept holes come at once; others are made in the
// worker, or on the page if the worker cannot help.
export function useHoleJob(job) {
  const jobKey = job ? JSON.stringify(job) : null;
  const [state, setState] = useState({ key: null, value: null });
  useEffect(() => {
    if (!jobKey) return undefined;
    const request = JSON.parse(jobKey);
    let active = true;
    booksReady
      .then(() => {
        if (!active) return null;
        const kept = keptHole(request);
        if (kept.kept) {
          setState({ key: jobKey, value: shownHole(kept.value) });
          return "kept";
        }
        return requestHoles(request);
      })
      .catch(() => null)
      .then((outcome) => {
        if (!active || outcome === "kept") return;
        // Kept by now, unless the worker could not help: then this is where the hole is made.
        setState({ key: jobKey, value: shownHole(runHoleJob(request)) });
      });
    return () => {
      active = false;
    };
  }, [jobKey]);
  return state.key === jobKey ? state.value : null;
}

// Holes the player is likely to want next, made in the worker one after another while the page is idle and
// visible. Holes already kept are skipped. Returns a function that cancels whatever has not started.
export function warmHoles(jobs, { delay = 1500 } = {}) {
  if (!inBrowser || !jobs?.length) return () => {};
  let cancelled = false;
  const timer = setTimeout(async () => {
    for (const job of jobs) {
      if (cancelled) return;
      if (document.visibilityState !== "visible") return;
      await booksReady;
      if (keptHole(job).kept) continue;
      await new Promise((resolve) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(resolve, { timeout: 3000 }) : setTimeout(resolve, 200)));
      if (cancelled) return;
      try {
        await requestHoles(job);
      } catch {
        return;
      }
    }
  }, delay);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}
