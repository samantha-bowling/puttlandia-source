import { base44 } from "@/api/base44Client";
import { isNameParts } from "@/lib/names";
import { sanitizeSave } from "@/lib/save";
import { sanitizeProgress } from "@/lib/world-progress";

// Every read and write of a Base44 entity the game makes. Screens never call `base44.entities` themselves.
//
// The browser talks to the entities directly, as the visitor, and the rules in base44/entities/*.jsonc
// decide what each visitor may see and change. There is no server code on this path (docs/player-data.md):
// it has to keep working on Base44's Free plan, where server functions, server routes and workflows stop.
// So nothing here is trusted because of who wrote it: whatever is read back is cleaned before use, and
// ownership is always the platform's own `created_by_id`, never an id, code or name the browser sends.
//
// No player reads another player's records. Base44 returns each record's creator email to whoever can read
// the record, so every table a player writes is readable by its owner and the app's admin only. Anything
// shared between players travels in a link (src/lib/holes.js, src/routes/play.jsx), not through here.

const entities = () => base44.entities;
const PAGE = 500;

// Who the server is answering as at this moment: a user id, or "" for nobody. Every list above is answered as that
// visitor, whoever the page believes is signed in, so an empty list means "no records" only when this is the player
// asked about (see `connect` in src/lib/player-session.js). The same question the app asks at start (AuthContext.jsx).
// It says who is answering now, not who answered a list a moment ago. (A page with no sign-in token is not asked; a
// page keeps the token it loaded with, so one that believes in a player is asked, and is refused if that has ended.)
export async function answeringAs() {
  if (!base44.auth.hasToken()) return "";
  const me = await base44.auth.me();
  return typeof me?.id === "string" ? me.id : "";
}

function parse(json) {
  if (typeof json !== "string" || !json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// --- A player's profile: the account copy of their passport ----------------------------------------------

// The profile rows this player owns, oldest first. There should be one; the game cannot stop a second from
// being made (two devices signing in at the same moment), so whoever finds several merges them into the
// oldest and removes the rest.
export function ownProfiles(userId) {
  return entities().PlayerProfile.filter({ created_by_id: userId }, "created_date", 10);
}

// What a profile row holds, cleaned.
export function readProfile(row) {
  return {
    id: row?.id || "",
    userId: row?.created_by_id || "",
    name: isNameParts(row?.name_parts) ? row.name_parts : null,
    save: sanitizeSave(parse(row?.save_json)),
    world: sanitizeProgress(parse(row?.world_json)),
    balls: Math.max(0, Math.min(1e7, Math.floor(Number(row?.balls) || 0))),
  };
}

export function profileFields({ save, world, balls }) {
  return {
    name_parts: save.name ? [...save.name] : [],
    save_json: JSON.stringify(save),
    world_json: JSON.stringify(world),
    balls,
    save_version: save.v,
  };
}

export const getProfile = (id) => entities().PlayerProfile.get(id);
export const createProfile = (fields) => entities().PlayerProfile.create(fields);
export const updateProfile = (id, fields) => entities().PlayerProfile.update(id, fields);
export const deleteProfile = (id) => entities().PlayerProfile.delete(id);

// --- The picture of a player's newest ace: a small copy, so it follows them (base44/entities/AcePhoto.jsonc) ----------

// The longest picture kept: a 480x270 JPEG is about 20 KB, so a third again in base64 with room to spare.
export const ACE_PHOTO_MAX_CHARS = 90000;
const ACE_PHOTO_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
// The same shape as a plaque's key (`SEED` in src/lib/save.js).
const ACE_KEY = /^[A-Za-z0-9:_@.-]{1,100}$/;

// This player's picture rows, newest first. There should be one; a second (two devices at once) is removed on the next
// write.
export function ownAcePhotos(userId) {
  return entities().AcePhoto.filter({ created_by_id: userId }, "-updated_date", 50);
}

// What a picture row holds, cleaned: null unless it is a JPEG data URL of a sane size for a plaque's key.
export function readAcePhotoRow(row) {
  const key = typeof row?.ace_key === "string" ? row.ace_key : "";
  const image = typeof row?.image === "string" ? row.image : "";
  if (!ACE_KEY.test(key) || image.length > ACE_PHOTO_MAX_CHARS || !ACE_PHOTO_URL.test(image)) return null;
  return { id: row.id || "", userId: row.created_by_id || "", key, image, at: Math.max(0, Math.floor(Number(row.taken_at) || 0)) };
}

// The picture row to trust among a player's: the one showing the newest ace (two devices creating at once can leave two).
export function newestAcePhoto(rows) {
  let best = null;
  for (const row of rows || []) {
    const clean = readAcePhotoRow(row);
    if (clean && (!best || clean.at > best.at)) best = clean;
  }
  return best;
}

// Keep `image` as this player's one picture: the rows are listed afresh, the one showing the newest ace is written, any
// others removed. A row showing a newer ace than this one (another device's, sent meanwhile) is never written over.
// `mayCreate()` is asked right before a first row is made: an empty list is also what a browser that has become someone
// else's is given, and a passport deleted meanwhile must not get a picture back. Returns whether it wrote.
export async function putAcePhoto(userId, { key, image, at }, mayCreate = async () => true) {
  if (!ACE_KEY.test(key) || typeof image !== "string" || image.length > ACE_PHOTO_MAX_CHARS || !ACE_PHOTO_URL.test(image)) return false;
  const takenAt = Math.max(0, Math.floor(Number(at) || 0));
  const rows = await ownAcePhotos(userId);
  const newest = newestAcePhoto(rows);
  if (newest && newest.at > takenAt) return false;
  const keep = rows.find((row) => row.id === newest?.id) || rows[0];
  const fields = { ace_key: key, image, taken_at: takenAt };
  if (!keep && !(await mayCreate())) return false;
  await Promise.all(rows.filter((row) => row !== keep).map((row) => entities().AcePhoto.delete(row.id)));
  if (keep) await entities().AcePhoto.update(keep.id, fields);
  else await entities().AcePhoto.create(fields);
  return true;
}

// Whether an error says the table itself is not there (the code published before the entity was deployed): a 404 and
// nothing else. Any other failure stops the delete, so it is never reported done with a picture left behind.
const tableMissing = (err) => err?.status === 404;

// Every picture row of this player's. A table that is not there (not yet deployed) has nothing to delete; any other
// failure is passed on, so a delete is never reported done with a picture left behind.
export async function deleteAcePhotos(userId) {
  let photos;
  try {
    photos = await ownAcePhotos(userId);
  } catch (err) {
    if (tableMissing(err)) return;
    throw err;
  }
  await Promise.all(photos.map((row) => entities().AcePhoto.delete(row.id)));
}

// --- Deleting a player's data ------------------------------------------------------------------------

// The player's account copy of their passport. The Base44 account itself can only be removed by the app's
// owner, in the dashboard.
export async function deleteEverythingOf(userId) {
  // The picture first: a failure there leaves the passport in place, so trying again starts from the same state.
  await deleteAcePhotos(userId);
  const profiles = await ownProfiles(userId);
  // A request to close the sign-in stays: it is the only way the owner hears of it, and it holds no passport.
  await Promise.all(profiles.filter((row) => !readProfile(row).save.closing).map((row) => deleteProfile(row.id)));
  // Once more, for a picture another signed-in device sent while the passport was being deleted.
  await deleteAcePhotos(userId);
}

// A closing sign-in: the player's one remaining record, emptied and carrying the request. Written to the row in a
// single step, so there is never a moment with the request filed and the passport still on it.
export async function fileClosure(userId, fields) {
  await deleteAcePhotos(userId);
  const [first, ...rest] = await ownProfiles(userId);
  await Promise.all(rest.map((row) => deleteProfile(row.id)));
  if (first) await updateProfile(first.id, fields);
  else await createProfile(fields);
}

// --- Terrain and the surveyor's office ---------------------------------------------------------------

// The owner's terrain worklist: what has been asked about, and what was decided. Admin only: the rules
// return nothing to anyone else. Approved terrain reaches players through the code (src/lib/approved-terrain.js).
export const allTerrainCandidates = () => entities().TerrainCandidate.list("-created_date", PAGE);
export const createTerrainCandidate = (row) => entities().TerrainCandidate.create(row);
export const updateTerrainCandidate = (id, patch) => entities().TerrainCandidate.update(id, patch);
export const getTerrainCandidate = (id) => entities().TerrainCandidate.get(id);

// The owner's Province Builder drafts (admin only; src/lib/province-drafts.js shapes them).
export const allProvinceDrafts = () => entities().ProvinceDraft.list("-updated_date", 50);
export const createProvinceDraft = (fields) => entities().ProvinceDraft.create(fields);
export const updateProvinceDraft = (id, fields) => entities().ProvinceDraft.update(id, fields);
export const deleteProvinceDraft = (id) => entities().ProvinceDraft.delete(id);

// The owner's marks on the desk (base44/entities/DeskMark.jsonc). Admin only, like the terrain worklist.
export async function allDeskMarks(max = 5000) {
  const out = [];
  for (let skip = 0; skip < max; skip += PAGE) {
    const rows = await entities().DeskMark.list("-updated_date", PAGE, skip);
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}
export const createDeskMark = (row) => entities().DeskMark.create(row);
export const updateDeskMark = (id, patch) => entities().DeskMark.update(id, patch);

// Admin only: every profile, for the hole report and the letters.
export async function allProfiles(max = 5000) {
  const out = [];
  for (let skip = 0; skip < max; skip += PAGE) {
    const rows = await entities().PlayerProfile.list("created_date", PAGE, skip);
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}
// --- Guests' letters to the Ministry, during the beta only (src/lib/guest-letters.js) -------------------------------

// Anyone may add a row until the beta ends; only the app's admin may read one (base44/entities/GuestLetter.jsonc).
export const createGuestLetter = (row) => entities().GuestLetter.create(row);

// Admin only: every guest letter, newest first, for the desk.
export async function allGuestLetters(max = 2000) {
  const out = [];
  for (let skip = 0; skip < max; skip += PAGE) {
    const rows = await entities().GuestLetter.list("-created_date", PAGE, skip);
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}
