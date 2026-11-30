// Fishing's photographs (Ministry Permits milestone 5; docs/design/m5-pastimes.md 2.8): one picture a species, the
// latest, kept on the device that took it, small (480 wide, as the views). Never among the garden's postcards or the
// views: a database of its own, so none can disturb another's version. The save keeps only the log; a device without
// a fish's picture draws Hazard's pen sketch. Every call resolves and never throws: with no IndexedDB there are simply
// no pictures.

const DB = "puttlandia_fish";
const STORE = "picture";

function open() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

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
          tx.onerror = tx.onabort = () => {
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

const isRow = (row) => row && typeof row.key === "string" && row.blob instanceof Blob;

// Every fish picture on this device: { <fishId>: { key, day, mm, blob } }.
export function fishPictures() {
  return run("readonly", (store) => store.getAll(), (request) => Object.fromEntries((request.result || []).filter(isRow).map((row) => [row.key, row]))).then((rows) => rows || {});
}

// A fish's picture (the latest replaces the last).
export function keepFishPicture(fishId, blob, { day, mm }) {
  if (!(blob instanceof Blob)) return Promise.resolve(null);
  return run("readwrite", (store) => store.put({ key: String(fishId), day, mm, blob }));
}

// Every fish picture on this device, gone (sign-out, another account, "Delete my data").
export function forgetFishPictures() {
  return run("readwrite", (store) => store.clear());
}
