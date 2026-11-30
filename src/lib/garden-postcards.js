// The garden's postcards (docs/home.md 4.3): pictures taken in Photo at the cottage, framed as postcards, kept on
// this device and shown in the passport's Postcards. Like the ace photo (src/lib/ace-photo.js) they are a
// convenience, not progress: a picture is far too big for the save, so they never join it or the account, and
// signing out or "Delete my data" forgets them.
//
// How many (owner, 2026-11-11): the latest MAX_RECENT, the oldest going first, and up to MAX_KEPT more the player
// keeps for good, which never go. Keeping one more than that asks which kept one goes back with the recent ones;
// nothing is ever dropped without the player choosing. So a device holds MAX_RECENT + MAX_KEPT at most.
//
// IndexedDB, because a JPEG is a few hundred kilobytes. Every call resolves and never throws: with no IndexedDB
// (a private window, an old browser) there are simply no postcards kept.

const DB = "puttlandia_garden_postcards";
const STORE = "card";

export const MAX_RECENT = 24;
export const MAX_KEPT = 8;

// ---------------------------------------------------------------------------------------------------------------
// The rules, on plain rows ({ id, at, kept }), so they can be checked without a browser
// ---------------------------------------------------------------------------------------------------------------

// Newest first.
export function byNewest(rows) {
  return [...rows].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
}

// The rows to delete once `rows` holds a new one: the recent ones past MAX_RECENT, oldest first. Kept ones stay, and
// so does `spare`: a postcard that has just gone back from kept to recent is never deleted in the same breath (the
// sheet promised it stays), so the recent ones may number one over until the next picture is taken.
export function overflow(rows, spare = null) {
  return byNewest(rows.filter((row) => !row.kept && row.id !== spare)).slice(MAX_RECENT);
}

// Whether one more can be kept for good.
export function roomToKeep(rows) {
  return rows.filter((row) => row.kept).length < MAX_KEPT;
}

// ---------------------------------------------------------------------------------------------------------------
// The store
// ---------------------------------------------------------------------------------------------------------------

function open() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// One transaction: `act(store)` makes its requests; resolves with what `done()` returns (or null on any failure).
function run(mode, act, done = () => true) {
  return open().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        try {
          const tx = db.transaction(STORE, mode);
          const requests = act(tx.objectStore(STORE));
          tx.oncomplete = () => {
            db.close();
            resolve(done(requests));
          };
          tx.onerror = () => {
            db.close();
            resolve(null);
          };
          tx.onabort = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      })
  );
}

const isRow = (row) => row && typeof row.id === "string" && Number.isFinite(row.at) && row.blob instanceof Blob;

// Every postcard kept, newest first: [{ id, at, kept, title, caption, blob }].
export function gardenPostcards() {
  return run("readonly", (store) => store.getAll(), (request) => byNewest((request.result || []).filter(isRow))).then((rows) => rows || []);
}

// Keep a new postcard: `blob` (the framed card) and its words ({ title, caption }). The oldest recent one goes
// when there are more than MAX_RECENT. Resolves with the new row, or null.
export async function keepGardenPostcard(blob, { title = "", caption = "" } = {}, now = Date.now()) {
  if (!(blob instanceof Blob)) return null;
  const row = { id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, at: now, kept: false, title: String(title).slice(0, 120), caption: String(caption).slice(0, 400), blob };
  const rows = await gardenPostcards();
  const drop = overflow([...rows, row]);
  const done = await run("readwrite", (store) => {
    store.put(row);
    for (const old of drop) store.delete(old.id);
  });
  return done ? row : null;
}

// Keep a postcard for good, or let it go back with the recent ones (`kept` false). Keeping one when MAX_KEPT are
// kept needs `instead`: the id of the kept one that goes back. Resolves with "kept", "unkept", "full" (nothing
// changed: ask which goes back) or null.
export async function setPostcardKept(id, kept, instead = null) {
  const rows = await gardenPostcards();
  const row = rows.find((r) => r.id === id);
  if (!row) return null;
  if (!kept) {
    const next = rows.map((r) => (r.id === id ? { ...r, kept: false } : r));
    const drop = overflow(next, id);
    const ok = await run("readwrite", (store) => {
      store.put({ ...row, kept: false });
      for (const old of drop) store.delete(old.id);
    });
    return ok ? "unkept" : null;
  }
  if (row.kept) return "kept";
  const swap = instead ? rows.find((r) => r.id === instead && r.kept) : null;
  if (!roomToKeep(rows) && !swap) return "full";
  const next = rows.map((r) => (r.id === id ? { ...r, kept: true } : swap && r.id === swap.id ? { ...r, kept: false } : r));
  const drop = overflow(next, swap?.id || null);
  const ok = await run("readwrite", (store) => {
    store.put({ ...row, kept: true });
    if (swap) store.put({ ...swap, kept: false });
    for (const old of drop) store.delete(old.id);
  });
  return ok ? "kept" : null;
}

// Every garden postcard on this device, gone (sign-out, another account, "Delete my data").
export function forgetGardenPostcards() {
  return run("readwrite", (store) => store.clear());
}
