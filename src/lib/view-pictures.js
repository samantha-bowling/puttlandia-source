// The postcards' pictures (Ministry Permits milestone 5; docs/design/m5-pastimes.md 3.8): the picture of each view
// kept on this device, small (480 wide). The save keeps only which views were taken and franked; a picture is far too
// big for it, so pictures never join the save or the account, and signing out or "Delete my data" forgets them.
//
// Two kinds of row, by key: "pouch:<place>:<view>", the card waiting in the pouch to be franked, and
// "rack:<place>:<view>", the best card of that view franked. Franking moves the pouch's picture into the rack when it
// is the better card (or the rack has none). Every call resolves and never throws: with no IndexedDB there are simply
// no pictures, and the rack shows its pencil sketches.
//
// A database of its own (not a second store in the garden postcards' database, as the design first said), so neither
// can ever disturb the other's version.

const DB = "puttlandia_views";
const STORE = "picture";
export const PICTURE_WIDTH = 480;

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

// Every picture on this device: { "<pouch|rack>:<place>:<view>": { tier, day, blob } }.
export function viewPictures() {
  return run("readonly", (store) => store.getAll(), (request) => Object.fromEntries((request.result || []).filter(isRow).map((row) => [row.key, row]))).then((rows) => rows || {});
}

// A card's picture into the pouch (replacing the view's card there).
export function pouchPicture(view, blob, { tier, day }) {
  if (!(blob instanceof Blob)) return Promise.resolve(null);
  return run("readwrite", (store) => store.put({ key: `pouch:${view}`, tier, day, blob }));
}

// Let a pouch card's picture go (a card let go when the pouch was full).
export function dropPouchPicture(view) {
  return run("readwrite", (store) => store.delete(`pouch:${view}`));
}

// Franked: the pouch's picture becomes the rack's if it is the better card (the latest on a tie), and leaves the pouch.
export async function frankPicture(view) {
  const rows = await viewPictures();
  const card = rows[`pouch:${view}`];
  const filed = rows[`rack:${view}`];
  return run("readwrite", (store) => {
    if (card && (!filed || card.tier >= filed.tier)) store.put({ ...card, key: `rack:${view}` });
    store.delete(`pouch:${view}`);
  });
}

// Every view picture on this device, gone (sign-out, another account, "Delete my data").
export function forgetViewPictures() {
  return run("readwrite", (store) => store.clear());
}

// A picture made small for keeping: `PICTURE_WIDTH` wide, as a JPEG. Resolves with a Blob, or the original if it cannot
// be made smaller here.
export async function smallPicture(blob) {
  try {
    if (typeof createImageBitmap !== "function" || !(blob instanceof Blob)) return blob;
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, PICTURE_WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return await new Promise((resolve) => canvas.toBlob((small) => resolve(small || blob), "image/jpeg", 0.85));
  } catch {
    return blob;
  }
}
