// A finished round is settled on the save and the world as they are stored, never as the tab last saw them
// (src/lib/round-store.js). Found by the review of 2026-11-11 (planning doc engines-review-plan, section 8): the play
// screen settled on its own copy and stored the answer whole, so a tab that had slept through another tab's write put
// its old copy back. Coins, holes and stars were lost.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { provinceOfHole } from "@/lib/ace";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { runHoleJob } from "@/lib/hole-jobs";
import { worldState } from "@/lib/world";

const NOW = new Date("2026-11-24T12:00:00.000Z");
const date = "2026-11-24";
const SAVE_KEY = "puttlandia_save_v1";
const WORLD_KEY = "puttlandia_world_v1";

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

function storage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}

// A tab: its own copy of the stores, on a device's storage. It hears of another tab's write only when `hear` is
// called; a tab that slept never does.
async function tab(localStorage = storage()) {
  vi.resetModules();
  const listeners = {};
  const win = {
    localStorage,
    sessionStorage: storage(),
    addEventListener: (type, fn) => (listeners[type] || (listeners[type] = [])).push(fn),
    location: { origin: "https://puttlandia.test" },
  };
  globalThis.window = win;
  globalThis.document = { addEventListener() {}, visibilityState: "visible", documentElement: { classList: { toggle() {} } } };
  const store = await import("@/lib/player-store");
  const world = await import("@/lib/world-store");
  const rounds = await import("@/lib/round-store");
  const save = await import("@/lib/save");
  const here = () => (globalThis.window = win);
  // Loaded now, as a tab is when it opens.
  store.getSave();
  world.getWorldProgress();
  return {
    store,
    world,
    save,
    localStorage,
    here,
    hear: (key) => {
      here();
      for (const fn of listeners.storage || []) fn({ key, newValue: localStorage.getItem(key) });
    },
    finish: (mode, hole, strokes = hole.par) => {
      here();
      return rounds.keepRound({ mode, hole, strokes, par: hole.par, seed: hole.seed, obstaclesHit: 0, penalties: 0, practice: false, calendar: getDeterministicCalendar(NOW), province: provinceOfHole({ mode, hole }), extras: [], sections: [] });
    },
    block: () => {
      const stored = save.sanitizeSave(JSON.parse(localStorage.getItem(SAVE_KEY)));
      return stored.devices[stored.device];
    },
    storedWorld: () => JSON.parse(localStorage.getItem(WORLD_KEY)),
  };
}

const quick = (n) => runHoleJob({ kind: "quick", seed: `QUICK-tabs-${n}` });
const firstOpen = () => worldState({}, { now: NOW, extras: [] }).provinces.find((province) => province.state === "open");
const place = (n) => runHoleJob({ kind: "world", poi: `${firstOpen().id}:${n}`, tier: 1, now: NOW.getTime() });

describe("a round finished in a tab that slept", () => {
  it("is added to what the other tab played, not put in its place", async () => {
    const awake = await tab();
    const asleep = await tab(awake.localStorage);
    for (const n of [1, 2, 3]) awake.finish("quick", quick(n));
    const before = awake.block();
    expect(before.holes).toBe(3);
    expect(before.coins).toBeGreaterThan(0);
    // The sleeping tab never heard of any of it, and still thinks nothing has been played.
    asleep.here();
    expect(asleep.save.playerView(asleep.store.getSave()).holes_played).toBe(0);

    const late = asleep.finish("quick", quick(9));
    const after = asleep.block();
    expect(after.holes).toBe(4);
    expect(after.coins).toBe(before.coins + late.coins);
    expect(after.seq).toBeGreaterThan(before.seq);
    // And the tab itself now shows the whole of it.
    expect(asleep.save.playerView(asleep.store.getSave()).holes_played).toBe(4);
    // What it is told about the save before the round is the stored save, the other tab's day included.
    expect(late.before.days).toEqual([date]);
  });

  it("knows the hole was played today in the other tab, and pays the token", async () => {
    const awake = await tab();
    const asleep = await tab(awake.localStorage);
    const first = awake.finish("quick", quick(1), 1);
    expect(first.result.repeat).toBe(false);
    const again = asleep.finish("quick", quick(1), 1);
    expect(again.result.repeat).toBe(true);
    expect(again.coins).toBe(5);
    // The day's first-hole bonus is paid once between them.
    expect(first.result.bonus).toBeGreaterThan(0);
    expect(again.result.bonus).toBe(0);
  });

  it("keeps the stars the other tab won", async () => {
    const awake = await tab();
    const asleep = await tab(awake.localStorage);
    const a = place(0);
    const b = place(1);
    awake.finish("world", a, 1);
    const won = awake.storedWorld();
    expect(JSON.stringify(won)).toContain(a.world.poiId);

    asleep.finish("world", b, 1);
    const both = JSON.stringify(asleep.storedWorld());
    expect(both).toContain(a.world.poiId);
    expect(both).toContain(b.world.poiId);
    // The tab's own view of the world has both too, and both rounds are in the save.
    expect(JSON.stringify(asleep.world.getWorldProgress())).toContain(a.world.poiId);
    expect(asleep.block().holes).toBe(2);
  });

  it("is the same when the tab did hear: nothing is counted twice", async () => {
    const one = await tab();
    const two = await tab(one.localStorage);
    one.finish("quick", quick(1));
    two.hear(SAVE_KEY);
    two.finish("quick", quick(2));
    one.hear(SAVE_KEY);
    one.finish("quick", quick(3));
    expect(one.block().holes).toBe(3);
    expect(two.block().holes).toBe(3);
  });
});

describe("the same player's world in two tabs", () => {
  it("keeps a star this tab holds and storage has lost, and stores it again", async () => {
    const one = await tab();
    const a = place(0);
    const b = place(1);
    one.finish("world", a, 1);
    one.finish("world", b, 1);
    const full = one.localStorage.getItem(WORLD_KEY);
    // Storage goes back to an older copy with only the first place: another tab wrote its own view over it.
    const two = await tab();
    two.finish("world", a, 1);
    one.localStorage.setItem(WORLD_KEY, two.localStorage.getItem(WORLD_KEY));
    expect(one.localStorage.getItem(WORLD_KEY)).not.toContain(b.world.poiId);

    // The tab finishes a hole that is not on the map: nothing of the round touches the world.
    one.finish("quick", quick(5));
    expect(JSON.parse(one.localStorage.getItem(WORLD_KEY))).toEqual(JSON.parse(full));
  });

  it("folds in a copy (an account's, a passport file's) without dropping what another tab stored", async () => {
    const awake = await tab();
    const asleep = await tab(awake.localStorage);
    const a = place(0);
    awake.finish("world", a, 1);
    // The sleeping tab is handed a copy from elsewhere holding a second place.
    const elsewhere = await tab();
    const b = place(1);
    elsewhere.finish("world", b, 1);
    asleep.here();
    asleep.world.mergeWorldProgress(elsewhere.storedWorld());
    const stored = JSON.stringify(asleep.storedWorld());
    expect(stored).toContain(a.world.poiId);
    expect(stored).toContain(b.world.poiId);
  });
});

describe("a tab left open while the device passed to someone else", () => {
  // Another tab signs out and in as someone else: storage now holds a different passport and that player's world.
  async function handedOver(stale) {
    const other = await tab();
    const theirs = place(1);
    other.finish("world", theirs, 1);
    stale.localStorage.setItem(SAVE_KEY, other.localStorage.getItem(SAVE_KEY));
    stale.localStorage.setItem(WORLD_KEY, other.localStorage.getItem(WORLD_KEY));
    return { other, theirs };
  }

  it("takes the stored world, and never carries the last player's stars into the next one's", async () => {
    const stale = await tab();
    const mine = place(0);
    stale.finish("world", mine, 1);
    expect(JSON.stringify(stale.storedWorld())).toContain(mine.world.poiId);
    const { other, theirs } = await handedOver(stale);

    // A round on the map, so the world is written: with the two merged, the last player's place would be in it.
    const next = place(2);
    stale.finish("world", next, 1);
    const world = JSON.stringify(stale.storedWorld());
    expect(world).toContain(theirs.world.poiId);
    expect(world).toContain(next.world.poiId);
    expect(world).not.toContain(mine.world.poiId);
    expect(JSON.stringify(stale.world.getWorldProgress())).not.toContain(mine.world.poiId);
    // The round went to the passport that is stored now.
    expect(stale.store.getSave().device).toBe(other.store.getSave().device);
    expect(stale.block().holes).toBe(2);
  });

  it("starts from an empty world when the other tab deleted the player's data", async () => {
    const stale = await tab();
    const mine = place(0);
    stale.finish("world", mine, 1);
    // Delete my data in another tab: every key gone, then a fresh guest plays one hole off the map.
    const guest = await tab();
    guest.finish("quick", quick(1));
    stale.localStorage.removeItem(WORLD_KEY);
    stale.localStorage.setItem(SAVE_KEY, guest.localStorage.getItem(SAVE_KEY));

    const next = place(2);
    stale.finish("world", next, 1);
    const world = JSON.stringify(stale.storedWorld());
    expect(world).toContain(next.world.poiId);
    expect(world).not.toContain(mine.world.poiId);
  });

  it("is not set off by a guest signing in: the same device keeps its stars", async () => {
    const one = await tab();
    const a = place(0);
    one.finish("world", a, 1);
    // Signing in gives the save an owner and leaves its device id alone.
    one.here();
    one.store.updateSave((save) => ({ ...save, owner: "sam" }));
    // Storage has fallen behind (a write that failed): the tab's own stars are all there is.
    one.localStorage.setItem(WORLD_KEY, JSON.stringify({}));
    one.finish("quick", quick(2));
    expect(JSON.stringify(one.world.getWorldProgress())).toContain(a.world.poiId);
    expect(JSON.stringify(one.storedWorld())).toContain(a.world.poiId);
  });
});

describe("a tab older than the save it finds", () => {
  it("shows the round and writes nothing, the world's stars included", async () => {
    const old = await tab();
    old.finish("quick", quick(1));
    const newer = { ...JSON.parse(old.localStorage.getItem(SAVE_KEY)), format: old.save.SAVE_FORMAT + 1, from_the_future: true };
    old.localStorage.setItem(SAVE_KEY, JSON.stringify(newer));
    const world = old.localStorage.getItem(WORLD_KEY);
    const out = old.finish("world", place(0), 1);
    expect(out.result.kind).toBeTruthy();
    expect(JSON.parse(old.localStorage.getItem(SAVE_KEY))).toEqual(newer);
    expect(old.localStorage.getItem(WORLD_KEY)).toBe(world);
  });
});

describe("the play screen", () => {
  // A tripwire, not a proof: it catches the spelling the bug had, and a play screen that goes round `keepRound`.
  it("keeps a round only through round-store, and never stores a whole save of its own", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("src/routes/play.jsx", "utf8");
    expect(source).toContain("keepRound(");
    expect(source).not.toMatch(/settleRound\(/);
    expect(source).not.toMatch(/saveWorldProgress\(/);
    // An update that ignores the save it is given is the bug: every update takes the save as its argument.
    expect(source).not.toMatch(/updateSave\(\(\)\s*=>/);
  });
});

describe("what the result sheet counts up from (src/lib/tally.js)", () => {
  it("gives the streak and the map's stars as they stood before the round", async () => {
    const one = await tab();
    const first = one.finish("world", place(0));
    expect(first.from.streak).toBe(0);
    expect(first.result.streak).toBe(1);
    expect(first.from.stars).toBe(0);
    expect(first.result.world.total).toBeGreaterThan(0);
    // A second hole the same day: the streak stands, and the stars count on from the first.
    const second = one.finish("world", place(1));
    expect(second.from.streak).toBe(1);
    expect(second.result.streak).toBe(1);
    expect(second.from.stars).toBe(first.result.world.total);
  });
});
