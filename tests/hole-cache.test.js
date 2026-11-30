import { afterEach, describe, expect, it, vi } from "vitest";
import { generateHole, onlyKept, setHoleStore } from "@/game/generator";
import { getDailyHole, getTestPackHole, getWeeklyHoles } from "@/lib/holes";
import { runHoleJob } from "@/lib/hole-jobs";
import { WORKER_LIMIT_MS, WORKER_SILENT_MS, createHoleRequests, createHoleStore, keptHole } from "@/lib/hole-service";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";

// A stand-in for localStorage.
function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (name) => (data.has(name) ? data.get(name) : null),
    setItem: (name, value) => data.set(name, String(value)),
    removeItem: (name) => data.delete(name),
    data,
  };
}

afterEach(() => setHoleStore(null));

describe("kept holes", () => {
  it("come back exactly as they were made, after a trip through storage", () => {
    const storage = fakeStorage();
    const store = createHoleStore(storage, { namespace: "puttlandia_hole:test:" });
    for (let i = 0; i < 12; i++) {
      const made = generateHole(`KEEP-${i}`, { mirror: i % 3 === 0, bounce: i % 4 === 0 ? 1.25 : undefined });
      store.write(`k${i}`, { ...made, theme: undefined });
      const fresh = createHoleStore(storage, { namespace: "puttlandia_hole:test:" }).read(`k${i}`);
      const { theme, ...rest } = made;
      expect(theme).toBeUndefined();
      expect(fresh).toEqual(JSON.parse(JSON.stringify(rest)));
      // Plays the same: every number survives JSON exactly.
      expect(JSON.stringify(fresh)).toBe(JSON.stringify(rest));
    }
  });

  it("ignore anything that is not a hole, or was filed under another key", () => {
    const storage = fakeStorage();
    const store = createHoleStore(storage, { namespace: "puttlandia_hole:test:" });
    store.write("a", { nonsense: true });
    expect(store.read("a")).toBeNull();
    const made = generateHole("KEEP-x");
    store.write("b", made);
    // Tamper with what is stored: a different key inside, then not JSON at all.
    const [name] = [...storage.data.keys()].filter((entry) => entry.startsWith("puttlandia_hole:test:"));
    storage.setItem(name, JSON.stringify({ key: "c", made }));
    expect(createHoleStore(storage, { namespace: "puttlandia_hole:test:" }).read("b")).toBeNull();
    storage.setItem(name, "{not json");
    expect(createHoleStore(storage, { namespace: "puttlandia_hole:test:" }).read("b")).toBeNull();
  });

  it("are let go when a new build makes different holes, and never grow past the limit", () => {
    const storage = fakeStorage({ "puttlandia_hole:old:abc": "{}", "puttlandia_hole_index": "[]", "something_else": "kept" });
    const store = createHoleStore(storage, { namespace: "puttlandia_hole:new:", limit: 5 });
    expect(storage.getItem("puttlandia_hole:old:abc")).toBeNull();
    expect(storage.getItem("something_else")).toBe("kept");
    for (let i = 0; i < 9; i++) store.write(`k${i}`, generateHole(`LIMIT-${i}`));
    expect([...storage.data.keys()].filter((name) => name.startsWith("puttlandia_hole:new:")).length).toBe(5);
    expect(JSON.parse(storage.getItem("puttlandia_hole_index"))).toHaveLength(5);
  });

  it("still work in memory when storage is full or missing", () => {
    const broken = { length: 0, key: () => null, getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    for (const storage of [broken, null]) {
      const store = createHoleStore(storage);
      const made = generateHole("FULL-1");
      store.write("x", made);
      expect(store.read("x")).toEqual(made);
    }
  });
});

describe("making holes ahead", () => {
  it("knows at once whether a job's holes are kept, without making them", () => {
    setHoleStore(createHoleStore(fakeStorage(), { namespace: "puttlandia_hole:test:" }));
    const job = { kind: "testpack", hole: 7 };
    // generateHole keeps its own small cache, so ask for a hole this test file has not made.
    expect(keptHole({ kind: "duel", seed: "never-made-before-1", date: "2026-11-06" }).kept).toBe(false);
    const made = runHoleJob(job);
    expect(keptHole(job)).toEqual({ kept: true, value: made });
    expect(onlyKept(() => 42)).toEqual({ kept: true, value: 42 });
  });

  it("gives the same holes from a job as from the screens' own calls", () => {
    const calendar = getDeterministicCalendar(new Date("2026-11-20T00:00:00Z"));
    expect(runHoleJob({ kind: "daily", date: "2026-11-20" })).toEqual(getDailyHole(calendar));
    expect(runHoleJob({ kind: "weekly", date: "2026-11-20" })).toEqual(getWeeklyHoles(calendar));
    expect(runHoleJob({ kind: "testpack", hole: 3 })).toEqual(getTestPackHole(3));
    expect(runHoleJob({ kind: "world", poi: "no-such-place:0", tier: 1, now: 0 })).toBe(false);
    expect(runHoleJob({ kind: "unknown" })).toBeNull();
  }, 300000); // version 4's holes take longer to make and rate

  it("gives the same daily hole whatever time of the day the job names", () => {
    const morning = getDailyHole(getDeterministicCalendar(new Date("2026-11-21T00:00:01Z")));
    const night = getDailyHole(getDeterministicCalendar(new Date("2026-11-21T23:59:59Z")));
    expect(runHoleJob({ kind: "daily", date: "2026-11-21" })).toEqual(morning);
    expect(night).toEqual(morning);
  }, 300000); // version 4's holes take longer to make and rate
});

// The page's side of the hole worker (planning doc engines-adversarial-review, D1): a slow worker is waited for, and the
// page is only left to make a hole itself once the worker has been stopped, so the two never make the same hole at once.
describe("asking the hole worker", () => {
  afterEach(() => vi.useRealTimers());

  // A stand-in worker: records what it is sent and whether it was stopped; the test speaks for it with `say`.
  function fakeWorker() {
    const worker = { posted: [], stopped: false, postMessage: (message) => worker.posted.push(message), terminate: () => (worker.stopped = true) };
    worker.say = (data) => worker.onmessage?.({ data });
    return worker;
  }
  const outcome = (promise) => {
    const state = { settled: null };
    promise.then(
      () => (state.settled = "kept"),
      (error) => (state.settled = `failed: ${error.message}`)
    );
    return state;
  };

  it("waits for a worker that is running, however slow, and keeps each hole as it arrives", async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const kept = [];
    const requests = createHoleRequests({ start: () => worker, onHole: (key, made) => kept.push([key, made]) });
    const asked = outcome(requests.request({ kind: "daily", date: "2026-11-20" }));
    worker.say({ type: "ready" });
    // Far past the ninety seconds after which the page used to give up and make the hole a second time.
    await vi.advanceTimersByTimeAsync(200000);
    expect(asked.settled).toBe(null);
    expect(worker.stopped).toBe(false);
    worker.say({ type: "hole", key: "k", made: { par: 3 } });
    worker.say({ type: "done", id: worker.posted[0].id });
    await vi.advanceTimersByTimeAsync(0);
    expect(asked.settled).toBe("kept");
    expect(kept).toEqual([["k", { par: 3 }]]);
    expect(requests.broken).toBe(false);
  });

  it("gives up on a worker that never says a word, and stops it before the page is left to make the hole", async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const requests = createHoleRequests({ start: () => worker });
    const asked = outcome(requests.request({ kind: "daily", date: "2026-11-20" }));
    await vi.advanceTimersByTimeAsync(WORKER_SILENT_MS - 1);
    expect(asked.settled).toBe(null);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked.settled).toBe("failed: the hole worker never answered");
    expect(worker.stopped).toBe(true);
    // It is not started again in this visit: the next hole goes straight to the page.
    let started = 0;
    const again = createHoleRequests({ start: () => (started++, fakeWorker()), silentMs: 10 });
    again.request({ kind: "quick", seed: "a" }).catch(() => {});
    await vi.advanceTimersByTimeAsync(10);
    const next = outcome(again.request({ kind: "quick", seed: "b" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(next.settled).toBe("failed: no hole worker");
    expect(started).toBe(1);
  });

  it("stops a running worker that has gone quiet for too long, and fails everything waiting on it together", async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const requests = createHoleRequests({ start: () => worker });
    const first = outcome(requests.request({ kind: "weekly", date: "2026-11-20" }));
    worker.say({ type: "ready" });
    await vi.advanceTimersByTimeAsync(60000);
    const second = outcome(requests.request({ kind: "quick", seed: "b" }));
    // Another job being asked for is not a word from the worker: the wait is not started again.
    await vi.advanceTimersByTimeAsync(WORKER_LIMIT_MS - 60000 - 1);
    expect([first.settled, second.settled, worker.stopped]).toEqual([null, null, false]);
    await vi.advanceTimersByTimeAsync(1);
    expect(first.settled).toBe("failed: the hole worker took too long");
    expect(second.settled).toBe("failed: the hole worker took too long");
    expect(worker.stopped).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  // The limit is on how long the worker is quiet, not on how long a job has been asked for: a job that waited its
  // turn behind slow ones is not late, and a healthy worker is never stopped for it.
  it("never stops a healthy worker because a job waited its turn behind slow ones", async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const requests = createHoleRequests({ start: () => worker });
    const a = outcome(requests.request({ kind: "weekly", date: "2026-11-20" }));
    worker.say({ type: "ready" });
    await vi.advanceTimersByTimeAsync(10000);
    const b = outcome(requests.request({ kind: "daily", date: "2026-11-20" }));
    // The weekly's three holes, each most of the limit apart: a word each time, so the wait starts again.
    for (let n = 0; n < 3; n++) {
      await vi.advanceTimersByTimeAsync(WORKER_LIMIT_MS - 20000);
      worker.say({ type: "hole", key: `a${n}`, made: {} });
    }
    worker.say({ type: "done", id: worker.posted[0].id });
    await vi.advanceTimersByTimeAsync(0);
    expect([a.settled, b.settled, worker.stopped]).toEqual(["kept", null, false]);
    // B has been asked for far longer than the limit, and is only now being made.
    await vi.advanceTimersByTimeAsync(WORKER_LIMIT_MS - 20000);
    expect([b.settled, worker.stopped, requests.broken]).toEqual([null, false, false]);
    worker.say({ type: "done", id: worker.posted[1].id });
    await vi.advanceTimersByTimeAsync(0);
    expect(b.settled).toBe("kept");
    // Nothing is left waiting, so nothing is left ticking.
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(WORKER_LIMIT_MS * 3);
    expect([worker.stopped, requests.broken]).toEqual([false, false]);
  });

  it("fails one job that cannot be sent, alone, and carries on", async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const send = worker.postMessage;
    worker.postMessage = (message) => {
      if (message.job.kind === "bad") throw new Error("could not be cloned");
      send(message);
    };
    const requests = createHoleRequests({ start: () => worker });
    const good = outcome(requests.request({ kind: "quick", seed: "a" }));
    worker.say({ type: "ready" });
    const bad = outcome(requests.request({ kind: "bad" }));
    await vi.advanceTimersByTimeAsync(0);
    expect([bad.settled, good.settled, worker.stopped, requests.broken]).toEqual(["failed: the hole worker could not take the job", null, false, false]);
    worker.say({ type: "done", id: worker.posted[0].id });
    await vi.advanceTimersByTimeAsync(0);
    expect(good.settled).toBe("kept");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("goes to the page when the worker cannot start, stops with an error, or reports a failed job", async () => {
    vi.useFakeTimers();
    for (const start of [() => null, () => { throw new Error("blocked"); }]) {
      const none = outcome(createHoleRequests({ start }).request({ kind: "quick", seed: "a" }));
      await vi.advanceTimersByTimeAsync(0);
      expect(none.settled).toBe("failed: no hole worker");
    }
    const worker = fakeWorker();
    const requests = createHoleRequests({ start: () => worker });
    const asked = outcome(requests.request({ kind: "quick", seed: "a" }));
    worker.onerror();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked.settled).toBe("failed: the hole worker stopped");
    expect(worker.stopped).toBe(true);
    // A job that fails inside a healthy worker fails alone: the worker carries on.
    const healthy = fakeWorker();
    const others = createHoleRequests({ start: () => healthy });
    const bad = outcome(others.request({ kind: "quick", seed: "a" }));
    const good = outcome(others.request({ kind: "quick", seed: "b" }));
    healthy.say({ type: "done", id: healthy.posted[0].id, error: "no such hole" });
    healthy.say({ type: "done", id: healthy.posted[1].id });
    await vi.advanceTimersByTimeAsync(0);
    expect([bad.settled, good.settled, healthy.stopped]).toEqual(["failed: no such hole", "kept", false]);
  });
});
