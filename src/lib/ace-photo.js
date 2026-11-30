// The picture taken at the height of a hole-in-one parade, kept on this device for the postcard and the
// Gazette's front page. Only the newest one is kept. It never joins the save (a photo is far too big for a passport),
// but a signed-in player's account keeps a small copy of it in a table of its own (base44/entities/AcePhoto.jsonc,
// owner 2026-11-20), so the Gazette shows it on every device they sign in on; src/lib/player-session.js sends and
// fetches it. A guest's picture stays on the device that took it. Signing out and "Delete my data" forget it with
// everything else on the device.
//
// IndexedDB, because localStorage holds text and a JPEG is a few hundred kilobytes. Every call resolves,
// and never throws: with no IndexedDB (an old browser) there is simply no picture.
//
// Pictures go in as their bytes (`pack`), never as a Blob: WebKit's private windows (Safari's, and Chrome's and every
// other browser's on an iPhone, which are all WebKit) refuse a Blob in IndexedDB and fail the write, so an ace taken
// in one never reached the Gazette (owner, 2026-11-29). An ArrayBuffer is kept everywhere. Rows from before hold a
// Blob, and `unpack` reads both.

const DB = "puttlandia_ace";
const STORE = "photo";
const LATEST = "latest";

function open() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function run(mode, act) {
  return open().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        try {
          const tx = db.transaction(STORE, mode);
          const request = act(tx.objectStore(STORE));
          tx.oncomplete = () => {
            db.close();
            resolve(request?.result ?? null);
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

// A picture as IndexedDB keeps it everywhere: { bytes: ArrayBuffer, type }. Null for anything that is not a Blob.
async function pack(blob) {
  if (!(blob instanceof Blob)) return null;
  try {
    if (typeof blob.arrayBuffer === "function") return { bytes: await blob.arrayBuffer(), type: blob.type || "image/jpeg" };
  } catch {
    // Read as it is, below.
  }
  return blob;
}

// A kept picture back as a Blob: a packed one, or a Blob from an older build. Null for anything else.
function unpack(value) {
  if (value instanceof Blob) return value;
  if (value && value.bytes instanceof ArrayBuffer) return new Blob([value.bytes], { type: typeof value.type === "string" ? value.type : "image/jpeg" });
  return null;
}
const isPicture = (value) => value instanceof Blob || Boolean(value && value.bytes instanceof ArrayBuffer);

// Told whenever a picture is kept, for the Gazette on screen and the account's copy.
const listeners = new Set();
export function onAcePhoto(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function told(key) {
  for (const fn of [...listeners]) {
    try {
      fn(key);
    } catch {
      // One listener never stops the others.
    }
  }
}

// Keep `blob` as the picture of the ace on hole `key` (its seed), replacing any older one. `at`: when it was taken
// (ms); a copy fetched from the account keeps the time of the ace it shows. It goes into the album too (below).
// `small`: the picture is already the account's small copy (fetched from the account), kept as the album's small copy.
export async function keepAcePhoto(key, blob, at = Date.now(), { small = false } = {}) {
  if (!key || !(blob instanceof Blob)) return null;
  const generation = forgotten;
  const packed = await pack(blob);
  // Forgotten while its bytes were read: write nothing.
  if (generation !== forgotten) return null;
  return run("readwrite", (store) => store.put({ key: String(key), blob: packed, at }, LATEST)).then((result) => {
    // Only a picture that was really kept is news: told of one that was not (no IndexedDB here, storage full), the
    // account's sync would fetch it again and again.
    if (result !== null) {
      told(String(key));
      // The album after, never holding up the news or the account's copy: its small copy is a canvas's work.
      keepInAlbum(String(key), blob, at, { small, generation });
    }
    return result;
  });
}

// The picture of the ace on hole `key`, or null (not this device's ace, or none kept).
export function acePhoto(key) {
  return acePhotoRow(key).then((row) => row?.blob || null);
}

// The same, with when it was taken: { blob, at }, or null.
export function acePhotoRow(key) {
  return run("readonly", (store) => store.get(LATEST)).then((row) => {
    const blob = row && row.key === String(key) ? unpack(row.blob) : null;
    return blob ? { blob, at: Number(row.at) || 0 } : null;
  });
}

// --- The account's small copy --------------------------------------------------------------------------

// The size of the account's copy: 16:9 like the Gazette's frame (the 4:3 shot's middle), small enough that a player's
// one row is about 20 KB (src/lib/player-data.js, ACE_PHOTO_MAX_CHARS).
export const ACE_THUMB = { width: 480, height: 270 };

// The account's copy of a picture: a JPEG data URL, or null (no canvas here, or it would not come out small enough).
export async function acePhotoThumb(blob, maxChars = 90000) {
  try {
    if (!(blob instanceof Blob) || typeof document === "undefined" || typeof createImageBitmap !== "function") return null;
    const bitmap = await createImageBitmap(blob);
    const { width: w, height: h } = ACE_THUMB;
    // The widest 16:9 band of the picture, from its middle.
    const cropH = Math.min(bitmap.height, Math.round((bitmap.width * h) / w));
    const cropW = Math.round((cropH * w) / h);
    const sx = Math.round((bitmap.width - cropW) / 2);
    const sy = Math.round((bitmap.height - cropH) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, sx, sy, cropW, cropH, 0, 0, w, h);
    bitmap.close?.();
    for (const quality of [0.62, 0.45, 0.3]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.startsWith("data:image/jpeg;base64,") && url.length <= maxChars) return url;
    }
    return null;
  } catch {
    return null;
  }
}

// A data URL from the account, as a picture to keep on this device; null if it is not a JPEG data URL.
export function blobFromDataUrl(url) {
  try {
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(url || ""));
    if (!match) return null;
    const bytes = atob(match[1]);
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) out[i] = bytes.charCodeAt(i);
    return new Blob([out], { type: "image/jpeg" });
  } catch {
    return null;
  }
}

// Bumped by every forgetting, so an album row still being made for a picture from before it is never written after it.
let forgotten = 0;

export function forgetAcePhoto() {
  forgotten += 1;
  try {
    window.localStorage.removeItem("puttlandia_champion_news");
  } catch {
    // Nothing to forget.
  }
  // The newest ace, the championship and the album alike: the store holds nothing else.
  return run("readwrite", (store) => store.clear());
}

// A championship won: its picture (taken at the height of the champion's celebration) and what the Gazette
// needs to report it, kept the same way and for the same reasons, under a key of its own. Only the newest.
const CHAMPION = "champion";
export async function keepChampionPhoto(key, blob) {
  if (!key || !(blob instanceof Blob)) return null;
  const generation = forgotten;
  const packed = await pack(blob);
  if (generation !== forgotten) return null;
  return run("readwrite", (store) => store.put({ key: String(key), blob: packed, at: Date.now() }, CHAMPION));
}
export function championPhoto(key) {
  return run("readonly", (store) => store.get(CHAMPION)).then((row) => (row && row.key === String(key) ? unpack(row.blob) : null));
}

// The newest championship won on this device, for the Gazette's front page:
// { poiId, championship, province, finish, ball, strokes, par, at }. Text only, in localStorage.
const NEWS_KEY = "puttlandia_champion_news";
export function keepChampionNews(news) {
  try {
    window.localStorage.setItem(NEWS_KEY, JSON.stringify({ ...news, at: Date.now() }));
  } catch {
    // No front page, then; the championship is won all the same.
  }
}
export function championNews(now = Date.now(), days = 7) {
  try {
    const news = JSON.parse(window.localStorage.getItem(NEWS_KEY) || "null");
    if (!news || typeof news !== "object" || typeof news.poiId !== "string" || !(news.at > 0)) return null;
    return now - news.at < days * 86400000 ? news : null;
  } catch {
    return null;
  }
}


// --- The album: every ace's picture, for the Postcards page ------------------------------------------------------
//
// How many (owner, 2026-11-23, option A of the mockup "Ace photos on the Postcards page"): a small copy (ACE_THUMB,
// the account's size) of every ace still in the Hall of Aces (the save's `aces`, at most 60), and the full picture
// for the newest ALBUM_FULL of them. Under 5 MB when the Hall is full. Nothing is chosen or pinned: the album follows
// the Hall. On the device only, in the same store as the newest ace (one row a hole, under "album:<key>"), so signing
// out and "Delete my data" forget it with the rest. Never in the save or the account: the account keeps the newest
// ace's small copy, as before.
//
// A row is let go only when it is surely no longer wanted (adversarial review, 2026-11-23): the Hall lets a plaque go
// only once it is full (src/lib/save.js, MAX_ACES), so a row missing from the Hall is dropped only when the Hall is
// full and the row is older than the Hall's oldest plaque; a Hall read early, out of date or mid-sign-in drops nothing.
// However seldom the Postcards page is opened, the album never holds more than ALBUM_MAX rows (oldest go first).

export const ALBUM_FULL = 12;
export const HALL_FULL = 60; // src/lib/save.js MAX_ACES
export const ALBUM_MAX = 90;
const ALBUM = "album:";

// What to do with the album's rows ({ key, at, full, thumb }: `full` and `thumb` whether each picture is there), given
// the Hall's aces ([{ key, at? }] or null when not known). Returns the keys to `drop` and to `shrink` (past the newest
// `keep`, with a small copy to fall back on: the full picture goes; a row with no small copy keeps its full picture).
export function albumPlan(rows, hall = null, keep = ALBUM_FULL) {
  const known = Array.isArray(hall) && hall.length >= HALL_FULL;
  const keys = new Set((Array.isArray(hall) ? hall : []).map((ace) => String(ace?.key ?? ace)));
  const oldest = known ? Math.min(...hall.map((ace) => Number(ace?.at) || 0).filter((n) => n > 0)) : 0;
  const newest = [...rows].sort((a, b) => (b.at || 0) - (a.at || 0) || (a.key < b.key ? -1 : 1));
  const drop = new Set();
  if (known && Number.isFinite(oldest)) for (const row of newest) if (!keys.has(row.key) && (row.at || 0) < oldest) drop.add(row.key);
  // The cap, however the Hall stands: the oldest rows past ALBUM_MAX.
  newest.filter((row) => !drop.has(row.key)).slice(ALBUM_MAX).forEach((row) => drop.add(row.key));
  const stay = newest.filter((row) => !drop.has(row.key));
  const shrink = stay.slice(keep).filter((row) => row.full && row.thumb).map((row) => row.key);
  return { drop: [...drop], shrink };
}

// The small copy of a picture as a Blob, or null where it cannot be made (no canvas).
async function smallCopy(blob) {
  const url = await acePhotoThumb(blob);
  return url ? blobFromDataUrl(url) : null;
}

const asPlan = (row) => ({ key: row.key, at: Number(row.at) || 0, full: isPicture(row.full), thumb: isPicture(row.thumb) });
const isRow = (row) => row && typeof row.key === "string" && (isPicture(row.full) || isPicture(row.thumb));

// The album tidied and read in ONE transaction, so another tab's picture can never be overwritten with an older copy:
// `add` (a row to put first, or null), the newest ace's picture taken in if it has no row yet, the plan carried out.
// Resolves to the rows left, or null where nothing could be done.
function tidy({ add = null, hall = null, generation = null } = {}) {
  return new Promise((resolve) => {
    open().then((db) => {
      if (!db) return resolve(null);
      let rows = null;
      try {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        tx.oncomplete = () => {
          db.close();
          resolve(rows);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          resolve(null);
        };
        // Forgotten while this was on its way: write nothing.
        if (generation !== null && generation !== forgotten) return;
        if (add) store.put(add, ALBUM + add.key);
        const latest = store.get(LATEST);
        latest.onsuccess = () => {
          const all = store.getAll(IDBKeyRange.bound(ALBUM, `${ALBUM}\uffff`));
          all.onsuccess = () => {
            const found = (all.result || []).filter(isRow);
            // The newest ace from before the album (or fetched from the account): taken in once.
            const now = latest.result;
            if (now && isPicture(now.blob) && typeof now.key === "string" && !found.some((row) => row.key === now.key)) {
              const row = { key: now.key, at: Number(now.at) || 0, full: now.blob, thumb: null };
              store.put(row, ALBUM + row.key);
              found.push(row);
            }
            const plan = albumPlan(found.map(asPlan), hall);
            const gone = new Set(plan.drop);
            const shrunk = new Set(plan.shrink);
            for (const key of gone) store.delete(ALBUM + key);
            rows = found
              .filter((row) => !gone.has(row.key))
              .map((row) => {
                if (!shrunk.has(row.key)) return row;
                const small = { ...row, full: null };
                store.put(small, ALBUM + row.key);
                return small;
              });
          };
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
  });
}

// Into the album: the picture and its small copy (a picture already small is kept as the small copy alone).
async function keepInAlbum(key, blob, at, { small = false, generation = forgotten } = {}) {
  try {
    const thumb = await pack(small ? blob : await smallCopy(blob));
    const full = small ? null : await pack(blob);
    await tidy({ add: { key, at: Number(at) || Date.now(), full, thumb }, generation });
  } catch {
    // The album is a convenience: the newest ace is kept all the same.
  }
}

// The album for the Postcards page, newest first: [{ key, at, blob, full }], `blob` the full picture where it is kept,
// else the small copy. `hall`: the Hall's aces (the save's `aces`, [{ key, at }]). Resolves to [] where pictures
// cannot be kept.
export async function aceAlbum(hall = null) {
  try {
    if (typeof indexedDB === "undefined") return [];
    const rows = (await tidy({ hall })) || [];
    return rows
      .map((row) => ({ key: row.key, at: Number(row.at) || 0, blob: unpack(row.full) || unpack(row.thumb), full: isPicture(row.full) }))
      .sort((a, b) => b.at - a.at || (a.key < b.key ? -1 : 1));
  } catch {
    return [];
  }
}
