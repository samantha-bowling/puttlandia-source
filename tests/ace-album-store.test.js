import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The ace album as it is really kept (src/lib/ace-photo.js): pictures into IndexedDB, the album tidied and read back
// in one transaction, the Hall's rule carried out, and "Delete my data" forgetting all of it. The rule itself is
// tested in ace-photo.test.js; this is the storage under it, against a small in-memory IndexedDB (below) that keeps
// the parts the album uses: one database, one object store, put, get, getAll over a key range, delete and clear,
// requests that answer later and a transaction that completes once its last request has answered.

function fakeIndexedDB({ refuseBlobs = false } = {}) {
  const stores = new Map(); // database name -> Map(key -> value)
  const later = (fn) => setTimeout(fn, 0);
  class Request {
    constructor() {
      this.result = undefined;
      this.onsuccess = null;
      this.onerror = null;
    }
  }
  function transaction(data) {
    const tx = { oncomplete: null, onerror: null, onabort: null };
    let pending = 0;
    let done = false;
    const settle = () =>
      later(() => {
        if (done || pending) return;
        done = true;
        tx.oncomplete?.();
      });
    const ask = (work) => {
      const request = new Request();
      pending += 1;
      later(() => {
        request.result = work();
        request.onsuccess?.({ target: request });
        pending -= 1;
        settle();
      });
      return request;
    };
    const inRange = (key, range) => !range || (key >= range.lower && key <= range.upper);
    tx.objectStore = () => ({
      put: (value, key) => {
        // As WebKit's private windows do: a Blob anywhere in the value fails the write and the transaction.
        if (refuseBlobs && value && Object.values(value).some((part) => part instanceof Blob)) {
          const request = new Request();
          later(() => {
            request.onerror?.();
            done = true;
            tx.onerror?.();
          });
          return request;
        }
        return ask(() => (data.set(key, value), key));
      },
      get: (key) => ask(() => data.get(key)),
      getAll: (range) => ask(() => [...data.keys()].sort().filter((key) => inRange(key, range)).map((key) => data.get(key))),
      delete: (key) => ask(() => (data.delete(key), undefined)),
      clear: () => ask(() => (data.clear(), undefined)),
    });
    settle(); // a transaction asked nothing still completes
    return tx;
  }
  const indexedDB = {
    open(name) {
      const request = new Request();
      later(() => {
        const fresh = !stores.has(name);
        if (fresh) stores.set(name, new Map());
        const data = stores.get(name);
        request.result = { transaction: () => transaction(data), createObjectStore: () => ({}), close: () => {} };
        if (fresh) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  };
  const IDBKeyRange = { bound: (lower, upper) => ({ lower, upper }) };
  return { indexedDB, IDBKeyRange, stores };
}

const jpeg = (text) => new Blob([text], { type: "image/jpeg" });
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("the ace album, kept in IndexedDB", () => {
  let fake;
  let photo;
  beforeEach(async () => {
    fake = fakeIndexedDB();
    vi.stubGlobal("indexedDB", fake.indexedDB);
    vi.stubGlobal("IDBKeyRange", fake.IDBKeyRange);
    vi.resetModules();
    photo = await import("@/lib/ace-photo");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the newest ace and puts it in the album", async () => {
    const heard = vi.fn();
    photo.onAcePhoto(heard);
    expect(await photo.keepAcePhoto("DAILY-2026-11-20", jpeg("a"), 1000, { small: true })).not.toBeNull();
    expect(heard).toHaveBeenCalledWith("DAILY-2026-11-20");
    expect(await photo.acePhoto("DAILY-2026-11-20")).toBeInstanceOf(Blob);
    await settle();
    const album = await photo.aceAlbum();
    expect(album.map((row) => row.key)).toEqual(["DAILY-2026-11-20"]);
    expect(album[0].blob).toBeInstanceOf(Blob);
  });

  it("lists the album newest first, each ace once", async () => {
    for (const [key, at] of [["A", 1000], ["C", 3000], ["B", 2000], ["C", 3000]]) {
      await photo.keepAcePhoto(key, jpeg(key), at, { small: true });
      await settle();
    }
    expect((await photo.aceAlbum()).map((row) => row.key)).toEqual(["C", "B", "A"]);
  });

  it("takes in a newest ace kept before the album existed", async () => {
    // As an older build left it: only the newest picture, under its own key.
    const data = (fake.stores.get("puttlandia_ace") || fake.stores.set("puttlandia_ace", new Map()).get("puttlandia_ace"));
    data.set("latest", { key: "OLD", blob: jpeg("old"), at: 500 });
    const album = await photo.aceAlbum();
    expect(album).toEqual([expect.objectContaining({ key: "OLD", at: 500, full: true })]);
    // And only once.
    expect((await photo.aceAlbum()).length).toBe(1);
  });

  it("lets a picture go once the Hall is full and no longer holds its ace", async () => {
    await photo.keepAcePhoto("GONE", jpeg("g"), 10, { small: true });
    await settle();
    await photo.keepAcePhoto("H0", jpeg("h"), 1000, { small: true });
    await settle();
    const hall = Array.from({ length: photo.HALL_FULL }, (_, i) => ({ key: `H${i}`, at: 1000 + i }));
    expect((await photo.aceAlbum(hall)).map((row) => row.key)).toEqual(["H0"]);
    // Gone from the store too, not only from the list.
    expect([...fake.stores.get("puttlandia_ace").keys()].filter((key) => key.startsWith("album:"))).toEqual(["album:H0"]);
  });

  it("keeps every picture while the Hall is not known or not full", async () => {
    await photo.keepAcePhoto("A", jpeg("a"), 10, { small: true });
    await settle();
    expect((await photo.aceAlbum([{ key: "B", at: 20 }])).map((row) => row.key)).toEqual(["A"]);
    expect((await photo.aceAlbum(null)).map((row) => row.key)).toEqual(["A"]);
  });

  it("forgets everything, and a picture still on its way is not written after", async () => {
    await photo.keepAcePhoto("A", jpeg("a"), 10, { small: true });
    await settle();
    // Kept, then forgotten before its album row is written.
    const keeping = photo.keepAcePhoto("B", jpeg("b"), 20, { small: true });
    await photo.forgetAcePhoto();
    await keeping;
    await settle();
    expect(await photo.aceAlbum()).toEqual([]);
    expect(await photo.acePhoto("B")).toBeNull();
  });
});

// A private window on an iPhone (WebKit): IndexedDB is there but refuses a Blob. The pictures are kept as their bytes,
// so an ace taken there still reaches the Gazette and the album (owner, 2026-11-29).
describe("the ace album where IndexedDB refuses a Blob", () => {
  let photo;
  beforeEach(async () => {
    const fake = fakeIndexedDB({ refuseBlobs: true });
    vi.stubGlobal("indexedDB", fake.indexedDB);
    vi.stubGlobal("IDBKeyRange", fake.IDBKeyRange);
    vi.resetModules();
    photo = await import("@/lib/ace-photo");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the newest ace, tells the Gazette, and reads it back as a picture", async () => {
    const heard = vi.fn();
    photo.onAcePhoto(heard);
    expect(await photo.keepAcePhoto("WORLD-1", jpeg("ace"), 1000, { small: true })).not.toBeNull();
    expect(heard).toHaveBeenCalledWith("WORLD-1");
    const back = await photo.acePhoto("WORLD-1");
    expect(back).toBeInstanceOf(Blob);
    expect(await back.text()).toBe("ace");
    await settle();
    const album = await photo.aceAlbum();
    expect(album.map((row) => row.key)).toEqual(["WORLD-1"]);
    expect(album[0].blob).toBeInstanceOf(Blob);
  });

  it("keeps a championship's picture the same way", async () => {
    await photo.keepChampionPhoto("poi-1", jpeg("cup"));
    expect(await (await photo.championPhoto("poi-1")).text()).toBe("cup");
  });
});
