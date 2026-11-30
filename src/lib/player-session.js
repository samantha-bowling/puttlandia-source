import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useDeviceReducedMotion } from "@/design/hooks";
import { useAuth } from "@/lib/AuthContext";
import { readsAccount, writesAccount } from "@/lib/data-mode";
import { accountSyncHeld } from "@/lib/account-hold";
import { clearDevice, forgetDevice, forgetProgress } from "@/lib/device-stores";
import { DEFAULT_CAR, chooseCar, getChosenCar } from "@/lib/garage";
import { getDrawer, keepHole } from "@/lib/hole-drawer";
import { getLostBalls, onBallsChange, raiseBallTotal, useLostBalls } from "@/lib/lost-balls";
import { acePhotoRow, acePhotoThumb, blobFromDataUrl, keepAcePhoto, onAcePhoto } from "@/lib/ace-photo";
import {
  ACE_PHOTO_MAX_CHARS,
  answeringAs,
  createProfile,
  deleteAcePhotos,
  deleteEverythingOf,
  deleteProfile,
  fileClosure,
  getProfile,
  newestAcePhoto,
  ownAcePhotos,
  ownProfiles,
  profileFields,
  putAcePhoto,
  readProfile,
  updateProfile,
} from "@/lib/player-data";
import { passportProblem } from "@/lib/passport-check";
import { buildPassport, readPassport } from "@/lib/passport-file";
import { SAVE_KEY, checkStoredNewer, freezeSave, getSave, markOutOfDate, mergeIntoSave, onSaveChange, passportRemoved, refreshSave, replaceSave, saveIsFrozen, timesHandedOn, updateSave, useSave } from "@/lib/player-store";
import { aceNewsId, dayKey, emptySave, hasProgress, isNewerSave, latestAce, mergeSaves, newDeviceId, playerView, withClosing } from "@/lib/save";
import { updateSetting, useSettings } from "@/lib/settings";
import { getWorldProgress, mergeWorldProgress, onWorldChange, saveWorldProgress, useWorldProgress } from "@/lib/world-store";
import { championFinishes, emptyProgress, mergeProgress } from "@/lib/world-progress";

// The player, as every screen sees them: their save on this device (src/lib/player-store.js) and, once they
// sign in, the account copy of it (src/lib/player-data.js), kept in step.
//
// The account copy is private: only its owner (and the app's admin) can read it. No player ever reads
// another player's record, because Base44 shows a record's creator email to whoever can read it. Everything
// social travels in links instead (challenges, built holes), and lands in the receiver's own save.
//
// The device copy is the game. Nothing a screen shows waits for the account, and nothing fails without it:
// when the account cannot be reached, play goes on and the changes are sent next time. The account copy
// exists so a passport survives a cleared browser and follows the player to their other devices.
//
// The account copy is kept in step like this:
//   - When a player is seen signed in (once per page load), their profile is read and merged into the
//     device (`mergeSaves`), and the merged passport is written back. A guest's progress joins an account
//     with nothing on it, and the player is told. When both have progress the guest's is set aside on the
//     device and the player is asked (src/components/game/GuestPrompt.jsx). A device whose passport belongs to
//     someone else's account starts over from this account's copy instead: one person's progress never joins
//     another's.
//   - After every change, a moment later, the profile is read again, merged and written (so two devices
//     playing at once both keep their rounds).
//   - A tab left open while another tab signs out, or in as someone else, no longer knows who is signed in: what it
//     believes is from before. Before it reads the device's passport for the account, and before it writes either
//     one, it looks at what is stored now; if the passport there is no longer its player's, it stands down
//     (`standDown`) and touches neither the device nor any account until the page is loaded again. Without this a
//     waiting save from the old tab merged one player's account into another's passport, and a signed-out device was
//     handed the account back (found by the review of 2026-11-12; planning doc engines-review-plan, section 9).

const PUSH_DELAY_MS = 1500;
const GUEST_KEY = "puttlandia_guest_v1";
// Whose rounds have not reached their account yet, and a copy of those rounds if the device has to move on before
// they do (the session ended, or someone else signed in). The copy joins that account next time they sign in here.
const UNSENT_KEY = "puttlandia_unsent_v1";
const HELD_KEY = "puttlandia_held_v1";
// The account this device last saved to while signed in, and the server's own creation time of the record it saved to:
// { id, at }. Both sides of every comparison are the server's clock, never this device's. A passport stamped for that
// account with no record of it left, or only records made after that one, means it was deleted (Delete my data elsewhere, or the owner
// removing the sign-in), not that it was never made. Cleared whenever the device signs out or changes hands.
const SYNCED_KEY = "puttlandia_synced_v1";
// The guest passport on this device came from outside, by file or link (`restorePassport`). Such a passport can start an
// account but is never merged into one that has progress: a merge can push out what the account holds (its lists are
// kept newest-first and capped, its daily slots keep the lower value), and what a stranger's passport holds cannot be
// told from honest play. It is set aside like any guest progress kept separate, and comes back at sign-out. This key
// is the mark while it is the guest passport in use; set aside, the mark is in that record (`outside`) and this key is
// dropped, and it is written again when the passport comes back. Cleared when the passport becomes a new account's,
// and by "Delete my data".
const RESTORED_KEY = "puttlandia_restored_v1";
const cameFromOutside = () => storeGet(RESTORED_KEY) === "1";
// For the first-time intro's rule (src/lib/intro.js): a device whose passport came from outside is not a new visitor's.
export const passportFromOutside = () => cameFromOutside();
const storedOwner = () => {
  try {
    return JSON.parse(storeGet(SAVE_KEY) || "null")?.owner || "";
  } catch {
    return "";
  }
};
// (Removed directly: `storeSet` writes nothing once the save is frozen, and a mark must not outlast its passport.)
function dropMark() {
  try {
    window.localStorage.removeItem(RESTORED_KEY);
  } catch {
    // Storage unavailable.
  }
}

let account = { status: "loading", userId: "", profileId: "", role: "", guestOffer: null, guestBrought: false, guestAside: false };
const listeners = new Set();
let sessionSeq = 0;
let connectedFor = null;
let lastUser = null;
let lastGuestPolicy = "merge";
let connecting = null;
let pushTimer = 0;
let pushing = null;
let pushAgain = false;
// True while the account's copy is being folded into the device's, so that folding it in is not itself sent.
let holdPushes = false;

function setAccount(patch) {
  account = { ...account, ...patch };
  listeners.forEach((fn) => fn());
  // Each time the passport has reached the account, the picture of the newest ace is put in step too.
  if (patch.status === "synced") queueMicrotask(syncAcePhoto);
}

// --- The picture of the newest ace (src/lib/ace-photo.js, base44/entities/AcePhoto.jsonc; owner, 2026-11-20) --------
//
// The device that took the picture sends a small copy to the account; a device without it fetches that copy and keeps
// it, so the Gazette's front page shows the same picture everywhere the player is signed in. Only after the passport
// itself has reached the account (`synced`), only for this player's own passport, and never from a tab left behind.
// It never holds up the passport: a failure is tried again at the next save.

// How close a picture kept on this device must be to its ace (ms) to be that ace's picture: it is kept a second or
// two after the plaque is dated. Further back, it shows an earlier ace of the same hole, taken here, and the newer ace
// happened on another device.
const ACE_PHOTO_SLACK_MS = 60 * 1000;
// After a failure (the service, a refused write), wait this long before trying again, rather than at every save.
const ACE_PHOTO_RETRY_MS = 60 * 1000;
// What has been put in step already ("<user>|<plaque>"), the run under way, and a generation that a picture kept on this
// device moves on, so a run that began before the picture arrived never marks it done.
let acePhotoDone = "";
let acePhotoRun = null;
let acePhotoAgain = false;
let acePhotoGen = 0;
let acePhotoFailedAt = 0;

// Whether the session is still the one a run began in: the same player, still believed in (`lastUser` is cleared the
// moment Delete my data or Close my sign-in begins), still synced, and this tab not left behind.
// ("saving" too: the next ordinary save must not stop a picture part-way. Close my sign-in sets "syncing" first.)
function acePhotoSession(seq, userId) {
  return seq === sessionSeq && account.userId === userId && (account.status === "synced" || account.status === "saving") && lastUser?.id === userId && !leftBehind(userId);
}

export function syncAcePhoto() {
  if (acePhotoRun) {
    acePhotoAgain = true;
    return acePhotoRun;
  }
  if (typeof window === "undefined" || !writesAccount() || !account.userId || account.status !== "synced") return null;
  if (acePhotoFailedAt && Date.now() - acePhotoFailedAt < ACE_PHOTO_RETRY_MS) return null;
  const userId = account.userId;
  const seq = sessionSeq;
  const gen = acePhotoGen;
  const save = getSave();
  const latest = latestAce(save);
  if (!latest || !isMine(save, userId) || !acePhotoSession(seq, userId)) return null;
  const id = `${userId}|${aceNewsId(latest)}`;
  if (acePhotoDone === id) return null;
  const still = () => acePhotoSession(seq, userId);
  const at = latest.at || 0;
  // Nothing more to do for this ace until something changes: done, unless a picture was kept meanwhile.
  const settled = () => {
    acePhotoFailedAt = 0;
    if (still() && gen === acePhotoGen) acePhotoDone = id;
  };
  // Could not be done now (no canvas, an answer not from this player): wait before trying again, as for a failure.
  const later = () => {
    acePhotoFailedAt = Date.now();
  };
  acePhotoRun = (async () => {
    try {
      const local = await acePhotoRow(latest.key);
      const rows = await ownAcePhotos(userId);
      if (!still()) return;
      const remote = newestAcePhoto(rows);
      const remoteIsThis = Boolean(remote && remote.key === latest.key && remote.at === at);
      const remoteIsNewer = Boolean(remote && remote.at > at);
      const localIsThis = Boolean(local && (!at || local.at >= at - ACE_PHOTO_SLACK_MS));
      if (localIsThis && !remoteIsThis && !remoteIsNewer) {
        const image = await acePhotoThumb(local.blob, ACE_PHOTO_MAX_CHARS);
        if (!still()) return;
        if (!image) return later();
        // Asked right before a first row is made (`putAcePhoto` lists afresh): the list is answered as this player, and
        // their passport is still there (not deleted on another device meanwhile).
        const mayCreate = async () => {
          if ((await answersFor(userId)) !== "this" || !still()) return false;
          const profile = account.profileId ? await getProfile(account.profileId).catch(() => null) : null;
          return Boolean(profile) && still();
        };
        let created = false;
        const wrote = await putAcePhoto(userId, { key: latest.key, image, at }, async () => (created = await mayCreate()));
        if (!wrote && !(await ownAcePhotos(userId).catch(() => [])).length) return later();
        // A passport deleted on another device in the moment between the check and the write: the picture goes too.
        if (wrote && created && account.profileId) {
          const gone = await getProfile(account.profileId).then(
            () => false,
            (err) => err?.status === 404
          );
          if (gone) {
            await deleteAcePhotos(userId);
            return;
          }
        }
      } else if (!localIsThis && remoteIsThis) {
        const blob = blobFromDataUrl(remote.image);
        if (!blob) return later();
        if (!still()) return;
        await keepAcePhoto(latest.key, blob, at, { small: true });
        // A browser that cannot keep pictures (no IndexedDB, storage full) keeps nothing: never fetch it again this visit.
        if (!(await acePhotoRow(latest.key))) {
          if (still()) acePhotoDone = id;
          return;
        }
      }
      settled();
    } catch (err) {
      acePhotoFailedAt = Date.now();
      console.warn("[puttlandia] The ace's picture did not reach the account; trying again later.", err);
    } finally {
      acePhotoRun = null;
      if (acePhotoAgain) {
        acePhotoAgain = false;
        queueMicrotask(syncAcePhoto);
      }
    }
  })();
  return acePhotoRun;
}

// A picture kept on this device (the parade's, or one just fetched): look again.
if (typeof window !== "undefined") {
  onAcePhoto(() => {
    acePhotoGen += 1;
    acePhotoDone = "";
    acePhotoFailedAt = 0;
    queueMicrotask(syncAcePhoto);
  });
}

const subscribeAccount = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const SSR_ACCOUNT = Object.freeze({ status: "loading", userId: "", profileId: "", role: "", guestOffer: null, guestBrought: false, guestAside: false });

export function useAccount() {
  return useSyncExternalStore(
    subscribeAccount,
    () => account,
    () => SSR_ACCOUNT
  );
}

export function getAccount() {
  return account;
}

function currentFields() {
  return profileFields({ save: getSave(), world: getWorldProgress(), balls: getLostBalls().total });
}

function foldIn(profile) {
  mergeWorldProgress(profile.world);
  raiseBallTotal(profile.balls);
}

function hasLocalProgress({ save, world, balls }) {
  return (
    hasProgress(save) ||
    Object.keys(save?.challenges || {}).length > 0 ||
    Object.keys(world?.pois || {}).length > 0 ||
    (world?.welcomed || []).length > 0 ||
    (balls || 0) > 0
  );
}

// A save from a newer build has been found (src/lib/player-store.js): nothing more is written, here or to the account,
// until a reload brings in that build. Status "newer" says so; it is never retried.
// This tab has been left behind: another tab changed whose passport this device holds. Everything this tab believes
// about who is signed in is from before, so it stops: nothing in flight carries on, nothing more is read from or
// written to any account, and nothing on the device is cleared or adopted. Loading the page again starts it afresh as
// whoever is signed in now. Rounds played here meanwhile are kept in the passport that is stored (round-store.js).
function standDown() {
  sessionSeq += 1;
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  holdPushes = false;
  // Stays "connected" for the player this tab believes in, so no screen starts the sign-in again from here.
  connectedFor = lastUser?.id || connectedFor;
  setAccount({ status: "elsewhere", profileId: "", guestOffer: null, guestBrought: false, guestAside: false });
  // The page says so and asks to be loaded again (src/components/game/NewerSaveNotice.jsx).
  markOutOfDate();
}

// Looked at when this tab hears of another tab's write, and when it comes back into view (a tab that slept heard
// nothing): if it has been left behind, it stands down at once, before anything is played here.
function standDownIfLeftBehind() {
  if (!readsAccount() || account.status === "elsewhere" || account.status === "loading" || saveIsFrozen()) return;
  if (leftBehind(account.userId || "")) standDown();
}

// Whether this tab has been left behind: storage has been found to hold a different passport since this page loaded
// (another tab's doing), and the one there now is not `userId`'s (or, for nobody signed in, belongs to an account).
// Storage is read afresh first, so a tab that slept through the other's write finds out here.
// A passport removed from the device under this tab (another tab's "Delete my data", or the browser's storage cleared)
// leaves any tab behind: it is not put back, on the device or in an account.
function leftBehind(userId) {
  const stored = refreshSave();
  if (!timesHandedOn()) return false;
  if (passportRemoved()) return true;
  return userId ? stored.owner !== userId : Boolean(stored.owner);
}

// Whether a save is the one this tab may write for `userId`: theirs, or (the stricter rule having nothing to go on)
// carrying no owner when no other tab has touched the device, as a passport does whose owner the save cannot hold.
const isMine = (save, userId) => save.owner === userId || (!save.owner && !timesHandedOn());

function stopForNewer() {
  freezeSave();
  setAccount({ status: "newer" });
}

function storeSet(key, value) {
  // Held rounds, the parked guest and the sync markers are copies of the save: none is written while it is frozen, or
  // once the passport has been removed from the device under this tab.
  if (saveIsFrozen() || passportRemoved()) return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable.
  }
}

function storeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function markUnsent() {
  const owner = getSave().owner;
  if (owner && writesAccount()) storeSet(UNSENT_KEY, owner);
}

// Everything is on the account, unless something newer is already waiting to go.
function readSynced() {
  try {
    const raw = JSON.parse(storeGet(SYNCED_KEY) || "null");
    return typeof raw?.id === "string" && (raw.at === null || Number.isFinite(raw.at)) ? raw : null;
  } catch {
    return null;
  }
}

// When the record this device last saved to was made, or null if that is not known (never saved, no date, or the key
// belongs to someone else). Nothing is ever cleared on an unknown.
function lastSyncedTo(userId) {
  const synced = readSynced();
  return synced?.id === userId ? synced.at : null;
}

// A server time as milliseconds. One with no offset is UTC, never the device's own zone.
export function serverTime(text) {
  if (typeof text !== "string" || !text) return NaN;
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(text) ? text : `${text}Z`);
}

// A record made after the one this device last saved to: someone started afresh after a delete, so it holds none of
// this device's passport. A record with no date is never treated as new.
const madeSince = (row, at) => {
  const made = serverTime(row?.created_date);
  return Number.isFinite(made) && made > at;
};

// `row`: the record just saved to.
function noteSent(row) {
  const made = serverTime(row?.created_date);
  if (account.userId) storeSet(SYNCED_KEY, JSON.stringify({ id: account.userId, at: Number.isFinite(made) ? made : null }));
  if (!pushTimer && !pushAgain) storeSet(UNSENT_KEY, null);
}

function holdIfUnsent() {
  const save = getSave();
  if (!save.owner || storeGet(UNSENT_KEY) !== save.owner) return;
  storeSet(HELD_KEY, JSON.stringify({ owner: save.owner, file: buildPassport({ save, world: getWorldProgress(), balls: getLostBalls().total }) }));
  storeSet(UNSENT_KEY, null);
}

function readHeld(userId) {
  try {
    const raw = JSON.parse(storeGet(HELD_KEY) || "null");
    const held = raw?.owner === userId ? readPassport(raw.file) : null;
    if (held && isNewerSave(held.save)) {
      freezeSave();
      return null;
    }
    return held;
  } catch {
    return null;
  }
}

// This account's record is gone: deleted from another device, or removed by the owner. Whatever this device still holds
// of it goes too, rather than being written back, and the player is signed out (GuestPrompt.jsx). A guest's own
// passport is left alone.
function removedOut(userId) {
  // (The passport stored now, read afresh: one that has become someone else's since is not this account's to clear.)
  if (refreshSave().owner === userId) forgetDevice();
  storeSet(HELD_KEY, null);
  storeSet(UNSENT_KEY, null);
  storeSet(SYNCED_KEY, null);
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  connectedFor = null;
  setAccount({ status: "removed", userId: "", profileId: "", guestOffer: null, guestBrought: false, guestAside: false });
}

// This account has asked to be closed: it can no longer be used, and what it held on this device has gone with it.
// A guest's own passport is left alone.
function closedOut(userId) {
  if (refreshSave().owner === userId) forgetDevice();
  if (readHeld(userId)) storeSet(HELD_KEY, null);
  storeSet(UNSENT_KEY, null);
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  storeSet(SYNCED_KEY, null);
  setAccount({ status: "closed", userId: "", profileId: "", guestOffer: null, guestBrought: false, guestAside: false });
}

function readParkedGuest() {
  if (typeof window === "undefined") return null;
  try {
    const text = window.localStorage.getItem(GUEST_KEY);
    if (!text) return null;
    const raw = JSON.parse(text);
    const passport = readPassport(raw);
    if (!passport) return null;
    // A guest set aside by a newer build: left exactly as it is.
    if (isNewerSave(passport.save)) {
      freezeSave();
      return null;
    }
    const dismissedBy = Array.isArray(raw?.dismissedBy)
      ? raw.dismissedBy.filter((id) => typeof id === "string" && id)
      : typeof raw?.dismissedBy === "string" && raw.dismissedBy
        ? [raw.dismissedBy]
        : [];
    // `outside`: it holds a passport restored from a file or a link (see `cameFromOutside`). `toldTo`: the accounts
    // that have been told it is set aside.
    const toldTo = Array.isArray(raw?.toldTo) ? raw.toldTo.filter((id) => typeof id === "string" && id) : [];
    return { ...passport, dismissedBy, outside: raw?.outside === true, toldTo, extras: cleanExtras(raw?.extras) };
  } catch {
    return null;
  }
}

// What a guest has on this device beyond the passport: the chosen car and the holes in the drawer. They do not travel
// with an account, so they are set aside with the guest and put back with them.
function guestExtras() {
  return { car: getChosenCar(), holes: getDrawer() };
}

function cleanExtras(raw) {
  return { car: typeof raw?.car === "string" ? raw.car : "", holes: Array.isArray(raw?.holes) ? raw.holes.filter((row) => typeof row?.code === "string" && /^[A-Za-z0-9_-]{1,2000}$/.test(row.code)) : [] };
}

function putBackExtras({ car, holes }) {
  if (car && getChosenCar() === DEFAULT_CAR) chooseCar(car);
  // Oldest first, so the newest ends up on top of the drawer.
  for (const row of [...holes].reverse()) keepHole(row?.code, row?.hole, Boolean(row?.mine));
}

function writeParkedGuest(passport, dismissedBy = []) {
  if (typeof window === "undefined" || saveIsFrozen()) return;
  try {
    const file = buildPassport({ save: { ...passport.save, owner: "" }, world: passport.world, balls: passport.balls });
    const list = [...new Set((Array.isArray(dismissedBy) ? dismissedBy : [dismissedBy]).filter((id) => typeof id === "string" && id))];
    window.localStorage.setItem(GUEST_KEY, JSON.stringify({ ...file, dismissedBy: list, outside: passport.outside === true, toldTo: passport.toldTo || [], extras: passport.extras || cleanExtras(null) }));
  } catch {
    // Storage unavailable.
  }
}

function clearParkedGuest() {
  if (typeof window === "undefined" || saveIsFrozen()) return;
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // Storage unavailable.
  }
}

function parkGuestProgress({ save, world, balls }) {
  const prev = readParkedGuest();
  if (saveIsFrozen()) return;
  const mergedSave = prev ? mergeSaves({ ...prev.save, owner: "" }, { ...save, owner: "" }) : { ...save, owner: "" };
  const mergedWorld = prev ? mergeProgress(prev.world, world) : world;
  const mergedBalls = Math.max(prev?.balls || 0, balls || 0);
  const now = guestExtras();
  const holes = [...now.holes, ...(prev?.extras.holes || []).filter((row) => !now.holes.some((mine) => mine.code === row?.code))];
  // The mark goes with the passport: set aside, it is this record's, and whatever is merged with it shares it.
  const outside = Boolean(prev?.outside) || cameFromOutside();
  writeParkedGuest({ save: mergedSave, world: mergedWorld, balls: mergedBalls, outside, toldTo: prev?.toldTo || [], extras: { car: now.car === DEFAULT_CAR ? prev?.extras.car || now.car : now.car, holes } }, []);
}

// A passport from outside is set aside on this device for the signed-in player, who has not been told yet.
function guestAsideFor(userId) {
  if (!userId) return false;
  const parked = readParkedGuest();
  return Boolean(parked?.outside) && !parked.toldTo.includes(userId);
}

function guestOfferFor(userId) {
  if (!userId) return null;
  const parked = readParkedGuest();
  // A passport that came from outside is never offered to an account: it stays set aside.
  if (!parked || parked.outside || cameFromOutside() || parked.dismissedBy.includes(userId) || !hasLocalProgress(parked)) return null;
  const view = playerView(parked.save);
  return {
    name: parked.save.name,
    holes: view.holes_played,
    balls: parked.balls,
    savedAt: parked.savedAt,
  };
}

function restoreParkedGuest() {
  const parked = readParkedGuest();
  if (!parked || saveIsFrozen()) return;
  // The mark comes back with it, and first: a device that cannot keep the mark leaves the passport set aside.
  if (parked.outside) {
    storeSet(RESTORED_KEY, "1");
    if (!cameFromOutside()) return;
  }
  clearParkedGuest();
  holdPushes = true;
  replaceSave({ ...parked.save, owner: "" });
  saveWorldProgress(parked.world);
  raiseBallTotal(parked.balls);
  holdPushes = false;
  putBackExtras(parked.extras);
}

// Merge parked guest progress into the currently signed-in account when the player chooses to bring it in.
// The parked copy is only consumed once the account has it: if saving fails, or another account signs in
// meanwhile, the copy stays on the device (and returns on sign-out), and false is returned so the choice stays open.
export async function importGuestProgress() {
  const parked = readParkedGuest();
  const userId = account.userId;
  if (!parked || !userId || parked.outside || cameFromOutside()) return false;
  if (leftBehind(userId) || account.status === "elsewhere") {
    standDown();
    return false;
  }
  const seq = sessionSeq;
  holdPushes = true;
  try {
    mergeIntoSave({ ...parked.save, owner: userId });
    foldIn({ world: parked.world, balls: parked.balls });
  } finally {
    holdPushes = false;
  }
  await saveToAccountNow().catch(() => {});
  const stillHere = seq === sessionSeq && account.userId === userId;
  const saved = !writesAccount() || account.status === "synced";
  if (!stillHere || !saved) return false;
  putBackExtras(parked.extras);
  clearParkedGuest();
  setAccount({ guestOffer: null });
  return true;
}

// Keep parked guest progress separate from the currently signed-in account; it returns when signing out.
export function dismissGuestProgress() {
  const parked = readParkedGuest();
  if (!parked) {
    setAccount({ guestOffer: null });
    return;
  }
  writeParkedGuest(parked, [...parked.dismissedBy, account.userId || ""]);
  setAccount({ guestOffer: null });
}

// --- Signing in -----------------------------------------------------------------------------------------

// A guest's passport meets the account they signed in to. An account with nothing on it takes the passport whole;
// one with progress of its own means setting the guest's aside for the player to decide. Returns whether a played
// passport came across.
//
// A passport from outside is judged by its mark and by nothing it holds. The mark is kept with the passport: on the
// device (`RESTORED_KEY`) while it is the guest passport in use, in the set-aside record while it is set aside. As one
// mark for the whole device it was cleared when an empty account took the device's fresh passport, while the restored
// one was still set aside, and that one was then offered like any guest's (found by this change's fourth review). What it holds is the sender's to
// choose: one whose only play was in a device block named `__proto__` lost that block in the merge, looked unplayed
// here, and was taken by an account with progress (found by this change's third review). For the same reason rounds
// of this account's that are held on the device, waiting to join it, count as the account's progress.
function settleGuest(userId, held) {
  const guest = { save: getSave(), world: getWorldProgress(), balls: getLostBalls().total };
  const outside = cameFromOutside();
  const played = outside || hasLocalProgress(guest);
  const waiting = outside ? readHeld(userId) : null;
  if (played && (hasLocalProgress(held) || (waiting && hasLocalProgress(waiting)) || !writesAccount())) {
    parkGuestProgress(guest);
    replaceSave({ ...emptySave(newDeviceId()), owner: userId });
    forgetProgress();
    // The mark has gone with the passport. (Not set aside after all, for want of storage: the device stays marked.)
    if (outside && readParkedGuest()?.outside) dropMark();
    return false;
  }
  // A passport from outside becomes this account's own (an account with nothing on it), and is from outside no longer.
  // The owner is written first: a page that stops between the two leaves a marked passport, never an unmarked one.
  // (And as it is stored, not as this page holds it: a save that storage refused is still nobody's there.)
  replaceSave({ ...guest.save, owner: userId });
  if (outside && storedOwner() === userId) dropMark();
  return played;
}

// The "your restored passport is set aside" note has been shown to this player: not again for them.
export function clearGuestAside() {
  const parked = readParkedGuest();
  const userId = account.userId;
  if (parked?.outside && userId && !parked.toldTo.includes(userId)) writeParkedGuest({ ...parked, toldTo: [...parked.toldTo, userId] }, parked.dismissedBy);
  if (account.guestAside) setAccount({ guestAside: false });
}

// The "it came with you" note has been shown.
export function clearGuestBrought() {
  if (account.guestBrought) setAccount({ guestBrought: false });
}

// Who the server is answering as, set against the player this page believes in: "this" player, "another", or "nobody"
// (which is also what no answer at all comes to). Every list of an account's records is answered as the browser's
// visitor of that moment, and to anyone else the list is empty. So wherever an empty list would mean something
// (an account with nothing on it, an account deleted elsewhere, no record to delete or to close), this is asked
// first, and the empty list is believed only for "this".
async function answersFor(userId) {
  // (Nobody asked about is never "this": a browser with no sign-in answers as nobody too.)
  if (!userId) return "nobody";
  try {
    const visitor = await answeringAs();
    return visitor === userId ? "this" : visitor ? "another" : "nobody";
  } catch {
    return "nobody";
  }
}

async function connect(user, seq, guestPolicy) {
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  if (saveIsFrozen()) {
    setAccount({ status: "newer", userId: user.id, role: user.role || "", profileId: "", guestOffer: null });
    return;
  }

  // Left behind by another tab (a retry from a page that has been open through someone else's sign-in): stand down,
  // and never isolate, adopt or merge the passport that is there now.
  if (leftBehind(user.id)) {
    standDown();
    return;
  }

  // Isolate any previous account's local profile (or park unowned guest progress when asking) before
  // reaching for the network, so another player's data is never shown or played on while offline.
  const local = getSave();
  if (local.owner !== user.id) storeSet(SYNCED_KEY, null);
  if (local.owner && local.owner !== user.id) {
    holdIfUnsent();
    replaceSave({ ...emptySave(newDeviceId()), owner: user.id });
    forgetProgress();
  } else if (!local.owner && guestPolicy !== "ask" && !cameFromOutside()) {
    replaceSave({ ...local, owner: user.id });
  }
  // (A passport from outside waits, as a guest who is asked does, until the account says whether it has progress.)
  // A guest who may be asked stays on screen, untouched, until the account says what it holds: if it cannot be
  // reached, they are still playing their own passport.

  setAccount({ status: "syncing", userId: user.id, role: user.role || "", profileId: "", guestOffer: guestOfferFor(user.id) });

  const rows = await ownProfiles(user.id);
  if (seq !== sessionSeq || account.userId !== user.id) return;
  // The device may have changed hands while the account was being read.
  if (leftBehind(user.id)) {
    standDown();
    return;
  }
  // "No records" is not yet "an account with nothing on it", nor "an account that was deleted". The server answers as
  // whoever the browser is signed in as now, and that may no longer be this player: a try made after another tab
  // signed out is answered as nobody, and one made after another player signed in there is shown none of this
  // account's records. Read as an empty account, that let a guest passport (a restored one among them) become this
  // account's and join its real record later, and let this player's passport be written into the other's account
  // (found by the fifth and sixth reviews of the restore change). So an empty list is believed only once the server
  // says it is answering as this player. Answering as someone else: this page is out of date. As nobody, or not
  // answering: nothing is taken, and the sign-in is tried again later.
  if (!rows.length) {
    const who = await answersFor(user.id);
    if (seq !== sessionSeq || account.userId !== user.id) return;
    if (leftBehind(user.id) || who === "another") {
      standDown();
      return;
    }
    if (who !== "this") throw new Error("The account did not answer as this player.");
  }
  const profiles = rows.map(readProfile);
  if (profiles.some((profile) => profile.save.closing)) {
    closedOut(user.id);
    return;
  }
  if (saveIsFrozen() || profiles.some((profile) => isNewerSave(profile.save))) {
    stopForNewer();
    return;
  }
  const syncedAt = local.owner === user.id ? lastSyncedTo(user.id) : null;
  if (syncedAt !== null && rows.every((row) => madeSince(row, syncedAt))) {
    if (!rows.length) {
      removedOut(user.id);
      return;
    }
    // Deleted, then started afresh somewhere else: this device's copy of the deleted passport does not join it.
    storeSet(HELD_KEY, null);
    storeSet(UNSENT_KEY, null);
    replaceSave({ ...emptySave(newDeviceId()), owner: user.id });
    forgetProgress();
  }

  let remote = emptySave(getSave().device);
  let world = emptyProgress();
  let balls = 0;
  for (const profile of profiles) {
    remote = mergeSaves(remote, profile.save);
    world = mergeProgress(world, profile.world);
    balls = Math.max(balls, profile.balls);
  }
  holdPushes = true;
  const brought = getSave().owner ? false : settleGuest(user.id, { save: remote, world, balls });
  // The account's copy joins the passport this sign-in prepared, and no other: the store hands over the save as it is
  // stored at this moment, and one that has become someone else's is left as it is.
  const prepared = getSave().device;
  let joined = false;
  updateSave((save) => {
    joined = save.device === prepared && (!save.owner || save.owner === user.id);
    return joined ? mergeSaves({ ...save, owner: user.id }, remote) : save;
  });
  if (!joined) {
    holdPushes = false;
    // The store made no change at all when the save it found is a newer build's.
    if (saveIsFrozen()) stopForNewer();
    else standDown();
    return;
  }
  foldIn({ world, balls });
  // Held rounds join an account that is still there. One with no record left has been deleted, and they go with it.
  const held = rows.length ? readHeld(user.id) : null;
  if (!rows.length && readHeld(user.id)) storeSet(HELD_KEY, null);
  if (held) {
    mergeIntoSave({ ...held.save, owner: user.id });
    foldIn(held);
  }
  holdPushes = false;

  if (writesAccount()) markUnsent();
  if (!writesAccount()) {
    setAccount({ status: "synced", profileId: rows[0]?.id || "", guestOffer: guestOfferFor(user.id), guestAside: guestAsideFor(user.id) });
    return;
  }

  // Held by a development tool (src/lib/account-hold.js): the account was read, and is not written back.
  if (accountSyncHeld()) {
    setAccount({ status: "offline", profileId: rows[0]?.id || "" });
    return;
  }
  // Write the merged passport to the oldest profile, and fold the rest into it.
  if (checkStoredNewer()) {
    stopForNewer();
    return;
  }
  const sent = currentFields();
  let primary = rows[0];
  if (primary) await updateProfile(primary.id, sent);
  else primary = await createProfile(sent);
  if (seq !== sessionSeq || account.userId !== user.id) return;
  for (const extra of rows.slice(1)) {
    if (seq !== sessionSeq || account.userId !== user.id) return;
    await deleteProfile(extra.id).catch(() => {});
  }
  if (seq !== sessionSeq || account.userId !== user.id) return;
  // The device may have changed hands while the account was being written: the markers below are the next player's now.
  if (leftBehind(user.id)) {
    standDown();
    return;
  }
  setAccount({ status: "synced", profileId: primary.id, guestOffer: guestOfferFor(user.id), guestBrought: brought, guestAside: guestAsideFor(user.id) });
  if (held) storeSet(HELD_KEY, null);
  noteSent(primary);
  if (JSON.stringify(currentFields()) !== JSON.stringify(sent)) schedulePush();
}

// Start (or confirm) the account mirror for whoever is signed in. Called by every screen; does its work
// once per player per page load.
export function connectAccount(user, options = {}) {
  const guestPolicy = options.guestPolicy === "ask" ? "ask" : "merge";
  lastGuestPolicy = guestPolicy;
  if (!readsAccount()) {
    if (account.status !== "device") setAccount({ status: "device", userId: "", profileId: "", guestOffer: null });
    return Promise.resolve();
  }
  if (!user) {
    // Signing out clears this device's copy, which may be the only copy of a newer build's progress: leave it for that
    // build to deal with after the reload.
    if (saveIsFrozen()) {
      if (account.status !== "newer") setAccount({ status: "newer", userId: "", profileId: "", guestOffer: null });
      return Promise.resolve();
    }
    // Left behind by another tab that signed in: the passport stored now is that player's, and it is not this tab's
    // to clear. (A page that loads to find an account's passport and nobody signed in does clear it, below.)
    if (account.status === "elsewhere") return Promise.resolve();
    if (leftBehind("")) {
      standDown();
      return Promise.resolve();
    }
    if (connectedFor || account.status !== "guest" || account.userId || getSave().owner) {
      sessionSeq += 1;
      clearTimeout(pushTimer);
      pushTimer = 0;
      pushAgain = false;
      connectedFor = null;
      lastUser = null;
      storeSet(SYNCED_KEY, null);
      if (getSave().owner) {
        holdIfUnsent();
        forgetDevice();
      }
      restoreParkedGuest();
      setAccount({ status: "guest", userId: "", profileId: "", role: "", guestOffer: null });
    }
    return Promise.resolve();
  }
  // A tab that has stood down stays so, whoever it is told is signed in, until the page is loaded again.
  if (account.status === "elsewhere") return Promise.resolve();
  lastUser = user;
  if (connectedFor === user.id) return connecting || Promise.resolve();
  const seq = ++sessionSeq;
  connectedFor = user.id;
  const run = connect(user, seq, guestPolicy)
    .catch((err) => {
      holdPushes = false;
      if (seq !== sessionSeq || account.userId !== user.id) return;
      console.error("[puttlandia] Could not reach the account", err);
      // Try again on the next screen, or when the connection comes back.
      connectedFor = null;
      setAccount({ status: "offline", guestOffer: guestOfferFor(user.id) });
    })
    .finally(() => {
      if (connecting === run) connecting = null;
    });
  connecting = run;
  return run;
}

// --- Keeping the account copy in step ----------------------------------------------------------------

async function pushNow() {
  if (!writesAccount() || !account.userId || account.status === "syncing") return;
  // A development tool has let this page play what a player cannot yet (src/lib/account-hold.js): nothing goes up.
  if (accountSyncHeld()) return;
  if (saveIsFrozen()) {
    if (account.status !== "newer") setAccount({ status: "newer" });
    return;
  }
  // The passport stored now must be this player's. Read afresh: a tab that slept through another tab's sign-out or
  // sign-in still holds the old one in memory. Once a sign-in has finished the passport always carries its owner, so
  // one that does not, or carries another's, was put there by another tab.
  const stored = refreshSave();
  // Reading it afresh may be what finds a newer build's save there.
  if (saveIsFrozen()) {
    if (account.status !== "newer") setAccount({ status: "newer" });
    return;
  }
  if (leftBehind(account.userId)) {
    standDown();
    return;
  }
  if (!isMine(stored, account.userId)) return;
  if (!account.profileId) {
    if (lastUser && lastUser.id === account.userId) return connectAccount(lastUser, { guestPolicy: lastGuestPolicy });
    return;
  }
  if (pushing) {
    pushAgain = true;
    return pushing;
  }
  const seq = sessionSeq;
  const userId = account.userId;
  const profileId = account.profileId;
  const run = (async () => {
    setAccount({ status: "saving" });
    try {
      let row = await getProfile(profileId).catch((err) => (err?.status === 404 ? null : Promise.reject(err)));
      if (seq !== sessionSeq || account.userId !== userId) return;
      if (row) {
        const remote = readProfile(row);
        if (remote.userId && remote.userId !== userId) return;
        if (remote.save.closing) {
          closedOut(userId);
          return;
        }
        if (isNewerSave(remote.save)) {
          stopForNewer();
          return;
        }
        holdPushes = true;
        // The account's copy joins this player's passport only. The store hands over the save as it is stored at this
        // moment; if another tab has changed whose it is while the account was being read, it is left as it is.
        let mine = false;
        updateSave((save) => {
          mine = isMine(save, userId);
          return mine ? mergeSaves(save, remote.save) : save;
        });
        if (!mine) {
          holdPushes = false;
          // The store made no change at all when the save it found is a newer build's.
          if (saveIsFrozen()) stopForNewer();
          else standDown();
          return;
        }
        foldIn(remote);
        holdPushes = false;
        if (seq !== sessionSeq || account.userId !== userId) return;
        if (checkStoredNewer()) {
          stopForNewer();
          return;
        }
        await updateProfile(row.id, currentFields());
        if (seq !== sessionSeq || account.userId !== userId) return;
        // The device may have changed hands while the account was being written: the markers below are the next
        // player's now.
        if (leftBehind(userId)) {
          standDown();
          return;
        }
      } else {
        // This record has gone. If another one from before this device's last save survives, it was folded into
        // that one (two devices signed in at once), so carry on there. Otherwise it was deleted elsewhere, or removed
        // by the owner, and it does not come back from here (owner, 2026-11-09).
        const others = await ownProfiles(userId);
        if (seq !== sessionSeq || account.userId !== userId) return;
        if (others.some((other) => readProfile(other).save.closing)) {
          closedOut(userId);
          return;
        }
        // Not found, and yet in the account's list: the two answers disagree (they were not given to the same
        // visitor, or the service has not caught up). Nothing can be told from that, so wait and keep everything.
        if (others.some((other) => other.id === profileId)) {
          setAccount({ status: "offline" });
          return;
        }
        // "Not found" and an empty list are also what a browser whose sign-in has ended, or has become another
        // player's, is given. Only this player's own answer says the record has gone (see `answersFor`).
        if (!others.length) {
          const who = await answersFor(userId);
          if (seq !== sessionSeq || account.userId !== userId) return;
          if (leftBehind(userId) || who === "another") {
            standDown();
            return;
          }
          if (who !== "this") {
            setAccount({ status: "offline" });
            return;
          }
        }
        const syncedAt = lastSyncedTo(userId);
        if (syncedAt === null) {
          // Not known when this device last saved, so nothing can be told apart safely: wait, and keep everything.
          setAccount({ status: "offline" });
          return;
        }
        const survivor = others.find((other) => other.id !== profileId && !madeSince(other, syncedAt));
        if (!survivor) {
          removedOut(userId);
          return;
        }
        setAccount({ profileId: survivor.id });
        pushAgain = true;
        return;
      }
      if (seq !== sessionSeq || account.userId !== userId) return;
      setAccount({ status: "synced" });
      noteSent(row);
    } catch (err) {
      holdPushes = false;
      if (seq !== sessionSeq || account.userId !== userId) return;
      console.error("[puttlandia] Could not save to the account", err);
      setAccount({ status: "offline" });
    }
  })().finally(() => {
    if (pushing === run) pushing = null;
    if (pushAgain && seq === sessionSeq && account.userId === userId) {
      pushAgain = false;
      schedulePush();
    } else {
      pushAgain = false;
    }
  });
  pushing = run;
  return run;
}

function schedulePush() {
  if (holdPushes || typeof window === "undefined") return;
  // Marked even from a tab that has stood down: a round finished there went into the stored passport, and its player's
  // own tab must know there is something to send.
  markUnsent();
  if (account.status === "elsewhere") return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = 0;
    pushNow();
  }, PUSH_DELAY_MS);
}

function retryIfOffline() {
  // (A tab that has stood down is "elsewhere", not "offline", and stays so.)
  if (account.status !== "offline" || !account.userId) return;
  if (account.profileId) pushNow();
  else if (lastUser) connectAccount(lastUser, { guestPolicy: lastGuestPolicy });
}

if (typeof window !== "undefined") {
  onSaveChange(schedulePush);
  onWorldChange(schedulePush);
  onBallsChange(schedulePush);
  // A phone may put the page away for good: send what is waiting now, and retry when returning if offline.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = 0;
      pushNow();
    } else if (document.visibilityState === "visible") {
      standDownIfLeftBehind();
      retryIfOffline();
    }
  });
  window.addEventListener("online", retryIfOffline);
  // (A null key is the whole store being cleared.)
  window.addEventListener("storage", (event) => {
    if (event.key === SAVE_KEY || event.key === null) standDownIfLeftBehind();
  });
  // A page brought back from the browser's back-forward cache is shown without a visibility change.
  window.addEventListener("pageshow", standDownIfLeftBehind);
}

// Write the passport now (before signing out, after restoring a file).
export function saveToAccountNow() {
  clearTimeout(pushTimer);
  pushTimer = 0;
  return pushNow();
}

// Why a passport cannot be restored on this page as things stand, or "" when one can be. A restore is only ever
// accepted on a device with nobody signed in and nothing played (owner, 2026-11-12; docs/player-data.md, "Restore"):
// a passport is something one player can send another, and whatever it holds would be merged, for good, into whatever
// is there. With nothing there, there is nothing for it to harm; and an account never takes one directly.
//   "elsewhere"     this tab has been left behind and must not write
//   "wait"          the page does not yet know who is signed in (it is still asking, or could not ask): the passport on
//                   the device may be an ended sign-in's, about to be cleared
//   "signed-in"     someone is signed in, or signing in: their passport is their account's
//   "has-progress"  the device's own passport has been played on (the same test a sign-in uses for a guest's progress),
//                   has already had one restored into it (the device's mark), or has a guest passport set aside on it
//   "newer"         the save here is from a newer build: nothing is written until the page is reloaded
export function restoreBlocked() {
  if (account.status === "elsewhere" || leftBehind(account.userId || "")) {
    standDown();
    return "elsewhere";
  }
  if (saveIsFrozen()) return "newer";
  if (account.userId) return "signed-in";
  // Only a page that knows nobody is signed in (or a game that keeps no accounts): not one still asking, nor one about to sign out of an account that
  // was closed or removed (its set-aside guest passport has not come back yet).
  if (account.status !== "guest" && account.status !== "device") return "wait";
  // The mark and the set-aside passport are asked first, and from storage: what the passport holds, and what this
  // tab last saw of the world and the lost balls, are not to be relied on. (The set-aside clause was once taken out
  // as unreachable. It is reached by a guest tab that slept through another tab's sign-in and woke after that account
  // was found removed. No guard on this door goes because no test reaches it.)
  if (cameFromOutside() || readParkedGuest() || hasLocalProgress({ save: getSave(), world: getWorldProgress(), balls: getLostBalls().total })) return "has-progress";
  return "";
}

// A passport from outside (a saved file, a transfer link) becomes this device's: the save, the map's stars, the
// lost-ball total. Returns "restored"; one of `restoreBlocked`'s reasons; "refused" when the passport could not have
// come from the game (src/lib/passport-check.js) or has no play in it (one that had none would leave the device looking
// untouched: more could be restored on top of it, and a sign-in would take it for nothing and merge it unasked); or
// "newer" when it is from a newer build and nothing of it was taken (the reload notice says why).
//
// It brings its progress and nothing about whose it was: never its owner (a merge takes an owner from either side, so
// a guest who restored a file saved on a signed-in device became that account's on paper, and was cleared at the next
// screen as an ended sign-in), and never its letters, which belong to the account that wrote them. (A request to
// close a sign-in never travels in a passport either: src/lib/passport-file.js leaves it out.) The device is marked
// (`RESTORED_KEY`): what was restored can start an account, and is never merged into one that has progress.
export function restorePassport(passport) {
  const blocked = restoreBlocked();
  if (blocked) return blocked;
  if (passportProblem(passport) || !hasLocalProgress(passport)) return "refused";
  // Marked first: a device that could not keep the mark takes nothing.
  storeSet(RESTORED_KEY, "1");
  if (!cameFromOutside()) return "refused";
  // Asked once more of the save as it is stored at the moment of writing: another tab may have signed in since.
  let crossed = false;
  mergeIntoSave({ ...passport.save, owner: "", letters: [] }, (save) => (crossed = Boolean(save.owner)));
  if (saveIsFrozen() || crossed) {
    // Nothing of it was taken, so the device is not marked.
    dropMark();
    return crossed ? "signed-in" : "newer";
  }
  mergeWorldProgress(passport.world);
  raiseBallTotal(passport.balls);
  return "restored";
}

// --- Leaving -----------------------------------------------------------------------------------------

// Sign-out, delete and another account signing in forget what the player has done on this device: the save,
// progress on the map, lost balls, what the townsfolk have said, the newest ace's picture. "Delete my data" also
// leaves nothing of the game on the device (owner's decision, docs/player-data.md). Which store does what is
// one register: src/lib/device-stores.js.

// Sign out: send what is waiting, then leave a fresh guest passport (or restore preserved guest progress) on
// this device. The signed-in player's progress stays on their account. If the account could not take what is
// waiting, nothing is touched and `{ unsaved: true }` comes back, so the player can stay; `force` signs out anyway.
export async function signOut(logout, { force = false } = {}) {
  // A tab left behind signs nobody out: the passport stored now is someone else's, and so is the sign-in.
  if (account.status === "elsewhere" || leftBehind(account.userId || lastUser?.id || "")) {
    standDown();
    return { unsaved: false, elsewhere: true };
  }
  clearTimeout(pushTimer);
  pushTimer = 0;
  await saveToAccountNow().catch(() => {});
  // A save that was already under way leaves anything newer waiting behind it.
  if (pushTimer) await saveToAccountNow().catch(() => {});
  // The newest ace's picture goes up before this device forgets it, if it can (never holds up signing out for long:
  // one try, then on).
  // (A run still going after that bails at its next step: signing out moves the session on below.)
  const signingOut = account.userId || lastUser?.id || "";
  if (account.status === "synced") {
    acePhotoFailedAt = 0;
    acePhotoDone = "";
    const run = syncAcePhoto() || acePhotoRun;
    let timer = 0;
    if (run) await Promise.race([run.catch(() => {}), new Promise((resolve) => (timer = setTimeout(resolve, 4000)))]);
    clearTimeout(timer);
  }
  // Another tab may have signed someone else in while this one was saving: then this tab signs nobody out and clears
  // nothing, as at the start.
  if (signingOut && leftBehind(signingOut)) {
    standDown();
    return { unsaved: false, elsewhere: true };
  }
  // A newer build's save is on this device or the account: sign out, but leave everything here for that build.
  if (checkStoredNewer()) {
    sessionSeq += 1;
    lastUser = null;
    connectedFor = null;
    setAccount({ status: "newer", userId: "", profileId: "", role: "", guestOffer: null });
    logout();
    return { unsaved: false };
  }
  const owned = Boolean(getSave().owner);
  const unsent = storeGet(UNSENT_KEY) === getSave().owner;
  if (owned && unsent && writesAccount() && account.status !== "synced" && !force) return { unsaved: true };
  storeSet(UNSENT_KEY, null);
  storeSet(SYNCED_KEY, null);
  sessionSeq += 1;
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  lastUser = null;
  connectedFor = null;
  if (owned) forgetDevice();
  restoreParkedGuest();
  setAccount({ status: "guest", userId: "", profileId: "", role: "", guestOffer: null });
  logout();
  return { unsaved: false };
}

// Delete the player's data: everything on this device, and for a signed-in player their account copy. Their Base44 account itself is removed by the app's owner, in the dashboard.
export async function deleteMyData(logout) {
  // A tab left behind deletes nothing: neither the account it remembers nor the passport that is on the device now.
  // It says so (the screen reports a failure, and the page asks to be loaded again), never that it was done.
  if (account.status === "elsewhere" || leftBehind(account.userId || lastUser?.id || "")) {
    standDown();
    throw new Error("This page is out of date");
  }
  // The account's copy is deleted as whoever the server is answering as, and to anyone but this player the account
  // looks as if it had none. A page that believes in a player asks first, before anything is touched: saying "deleted"
  // with the record still there would be untrue of a player's data.
  //
  // A page that believes in nobody deletes nothing from any account, whatever passport is on the device. That is a
  // page not yet told who is signed in (still asking, or the question at start failed): the screen there offers a
  // guest's delete, "from this device", and the account's copy used to go with it, unasked, on the stored passport's
  // word alone. The device is cleared, as the screen says. (And the browser signed out if the passport there was an
  // account's, as before: the screen does not say that, and signing in again brings the account's copy back.)
  const believed = account.userId || lastUser?.id || "";
  const owner = getSave().owner;
  if (believed && writesAccount()) {
    const who = await answersFor(believed);
    if (who === "another" || leftBehind(believed)) {
      standDown();
      throw new Error("This page is out of date");
    }
    if (who !== "this") throw new Error("The account did not answer as this player");
  }
  sessionSeq += 1;
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  lastUser = null;
  connectedFor = null;
  if (connecting) await connecting.catch(() => {});
  if (pushing) await pushing.catch(() => {});
  while (acePhotoRun) await acePhotoRun.catch(() => {});
  if (believed && writesAccount()) await deleteEverythingOf(believed);
  forgetDevice();
  clearDevice();
  setAccount({ status: "guest", userId: "", profileId: "", role: "", guestOffer: null });
  if (believed || owner) logout();
}

// Close the sign-in: the passport is deleted now, as "Delete my data" does, and one empty record stays behind carrying
// the request, because that is the only thing a player can write that the owner's desk can read. The owner removes
// the sign-in in the Base44 dashboard, and then the record, from the desk (docs/owners-desk.md).
export async function closeMySignIn(logout) {
  const userId = account.userId || lastUser?.id;
  if (!userId || !writesAccount()) throw new Error("Not signed in");
  // A tab left behind closes nothing.
  if (account.status === "elsewhere" || leftBehind(userId)) {
    standDown();
    throw new Error("This page is out of date");
  }
  // The request is filed as whoever the server is answering as: from a page that believed in one player while the
  // browser had become another's, it was filed in the other's account, and closed it. Asked before anything changes.
  const who = await answersFor(userId);
  if (who === "another" || leftBehind(userId)) {
    standDown();
    throw new Error("This page is out of date");
  }
  if (who !== "this") throw new Error("The account did not answer as this player");
  sessionSeq += 1;
  clearTimeout(pushTimer);
  pushTimer = 0;
  pushAgain = false;
  // Nothing else may write while the request is filed, not even a retry when the connection comes back.
  setAccount({ status: "syncing" });
  if (connecting) await connecting.catch(() => {});
  if (pushing) await pushing.catch(() => {});
  while (acePhotoRun) await acePhotoRun.catch(() => {});
  try {
    const save = withClosing({ ...emptySave(newDeviceId()), owner: userId });
    await fileClosure(userId, profileFields({ save, world: emptyProgress(), balls: 0 }));
  } catch (err) {
    // Nothing on this device has been touched: pick the account up again so play goes on.
    connectedFor = null;
    if (lastUser) connectAccount(lastUser, { guestPolicy: lastGuestPolicy });
    else setAccount({ status: "offline" });
    throw err;
  }
  lastUser = null;
  connectedFor = null;
  forgetDevice();
  clearDevice();
  setAccount({ status: "guest", userId: "", profileId: "", role: "", guestOffer: null });
  logout();
}

// An outage while asking who is signed in is not the same as nobody being signed in (src/lib/AuthContext.jsx):
// treating it so would wipe a signed-in player's device.
export const authUnknown = (auth) => auth?.authError?.type === "unknown";

// --- The hook every screen uses ----------------------------------------------------------------------

export function usePuttlandiaSession() {
  const settings = useSettings();
  const save = useSave();
  const sync = useAccount();
  const auth = useAuth();

  useEffect(() => {
    if (!auth.isLoadingAuth && !authUnknown(auth)) connectAccount(auth.user, { guestPolicy: "ask" });
  }, [auth.isLoadingAuth, auth.user, auth.authError]);

  // Never expose a previous account's local save on the frame before connectAccount isolates it.
  const rawWorld = useWorldProgress();
  const staleOwner = Boolean(save.owner && !auth.isLoadingAuth && !authUnknown(auth) && auth.user?.id !== save.owner);
  const activeSave = useMemo(() => (staleOwner ? emptySave(save.device) : save), [staleOwner, save]);
  const activeWorld = useMemo(() => (staleOwner ? emptyProgress() : rawWorld), [staleOwner, rawWorld]);

  // The save with the names the screens have always used (`holes_played`, `current_streak`...).
  const champions = useMemo(() => championFinishes(activeWorld), [activeWorld]);
  // The lost balls returned, for the lost-and-found pieces (src/economy/prizes.js); none for a save not this player's.
  const ballsTotal = useLostBalls().total;
  const heldBalls = staleOwner ? 0 : ballsTotal;
  const profile = useMemo(() => playerView(activeSave, dayKey(), champions, heldBalls), [activeSave, champions, heldBalls]);

  // The names the 3D engine uses for the comfort settings. Motion is stilled by Calm camera or by the device's own
  // reduced-motion setting, whichever asks.
  const deviceCalm = useDeviceReducedMotion();
  const accessibility = useMemo(
    () => ({ colorblind: settings.shapeLabels, reducedMotion: settings.calmCamera || deviceCalm, highContrast: settings.highContrast }),
    [settings.shapeLabels, settings.calmCamera, settings.highContrast, deviceCalm]
  );

  return {
    profile,
    save: activeSave,
    device: activeSave.device,
    account: sync,
    signedIn: Boolean(auth.user),
    user: auth.user,
    isLoadingAuth: auth.isLoadingAuth,
    navigateToLogin: auth.navigateToLogin,
    logout: auth.logout,
    settings,
    updateSetting,
    lang: settings.lang,
    accessibility,
  };
}