import { BETA_ENDS } from "@/lib/beta";
import { dayKey } from "@/lib/clock";
import { createGuestLetter } from "@/lib/player-data";
import { LETTER_KINDS, MAX_LETTERS, MAX_LETTERS_A_DAY, cleanLetter, cleanLetterText, newDeviceId } from "@/lib/save";

// Letters to the Ministry from guests, for the beta only (owner, 2026-11-16; planning doc feedback-loop, section 3).
//
// A signed-in player's letter lives in their own save and reaches the desk with the account copy. A guest has no
// account copy, so during the beta a guest's letter is posted on its own, as one row of `GuestLetter`
// (base44/entities/GuestLetter.jsonc): anyone may add a row, only the app's admin may read, change or remove one. The
// row holds the letter (cleaned exactly as a save's letter is) and a random code made in this browser, so the desk
// counts one guest once. No name, no email, no account, nothing from the save.
//
// The beta ends at midnight, Pacific time, at the start of 1 December 2026. From then on:
//   - the game stops offering it (`guestLettersOpen`): a guest is asked to sign in to post, as before the beta;
//   - the desk drops any row the platform dated from then on (`readGuestLetter`), whatever the browser claimed;
//   - tests/free-plan.test.js fails until `GuestLetter.create` is closed to everyone but admins, so the mailbox
//     cannot be left open by forgetting.
// The server cannot count letters on the Free plan, so the daily allowance below is this browser's own. Someone who
// writes to the table by hand can still post more until the mailbox is closed: rows only the owner sees.

// The end of the beta (src/lib/beta.js): the stamp and guests' letters end together.
export const GUEST_LETTERS_UNTIL = BETA_ENDS;
export const guestLettersOpen = (now = Date.now()) => now < GUEST_LETTERS_UNTIL;

const KEY = "puttlandia_guest_letters_v1";
export const GUEST_SENDER = /^g[a-z0-9]{12}$/;
const DAYS_KEPT = 10;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const freshSender = () => `g${newDeviceId().toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(12, "0").slice(0, 12)}`;

// This browser's record: { sender, days } where `days` is the day of each letter posted, newest last.
export function cleanGuestRecord(raw) {
  const sender = isObject(raw) && typeof raw.sender === "string" && GUEST_SENDER.test(raw.sender) ? raw.sender : "";
  const days = isObject(raw) && Array.isArray(raw.days) ? raw.days.filter((day) => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)).slice(-DAYS_KEPT) : [];
  return { sender, days };
}

function readRecord() {
  try {
    return cleanGuestRecord(JSON.parse(window.localStorage.getItem(KEY) || "null"));
  } catch {
    return cleanGuestRecord(null);
  }
}

function writeRecord(record) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    // Not kept: the allowance starts again, which the desk's own cap below still bounds.
  }
}

export const guestRecord = () => (typeof window === "undefined" ? cleanGuestRecord(null) : readRecord());

// Why a guest's letter cannot be posted, or null: "closed" (the beta is over), "kind", "empty" or "today".
export function guestLetterProblem({ kind, text }, record, now = Date.now()) {
  if (!guestLettersOpen(now)) return "closed";
  if (!LETTER_KINDS.includes(kind)) return "kind";
  if (!cleanLetterText(text)) return "empty";
  const today = dayKey(now);
  return record.days.filter((day) => day === today).length >= MAX_LETTERS_A_DAY ? "today" : null;
}

// The row to post: { letter_json, sender }, or null. The letter is cleaned exactly as a save's letter is.
export function guestLetterRow(letter, sender, now = Date.now(), id = newDeviceId().slice(0, 32)) {
  if (!GUEST_SENDER.test(sender || "")) return null;
  const clean = cleanLetter({ ...letter, id, day: dayKey(now), at: now });
  return clean ? { letter_json: JSON.stringify(clean), sender } : null;
}

// Post a guest's letter. Resolves true when the Ministry has it; false when it was refused or could not be sent (the
// allowance is only spent on a letter that arrived).
export async function postGuestLetter(letter, now = Date.now()) {
  const record = guestRecord();
  if (guestLetterProblem(letter, record, now)) return false;
  const sender = record.sender || freshSender();
  const row = guestLetterRow(letter, sender, now);
  if (!row) return false;
  try {
    await createGuestLetter(row);
  } catch {
    return false;
  }
  writeRecord(cleanGuestRecord({ sender, days: [...record.days, dayKey(now)] }));
  return true;
}

// --- On the owner's desk ------------------------------------------------------------------------------

// A time the platform wrote, as milliseconds. Base44 writes UTC with no offset ("2026-11-16T23:20:00.123456"), which
// a browser would read as its own zone: eight hours late in Puttington's, enough to date a letter tomorrow and hide it
// from the desk until then. So no offset means UTC (as serverTime in src/lib/player-session.js), and anything past
// milliseconds is dropped, which some browsers will not read.
export function platformTime(text) {
  if (typeof text !== "string" || !text) return NaN;
  const trimmed = text.trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/i.test(trimmed) ? trimmed : `${trimmed}Z`);
}

// One row, as a letter the desk can read, or null. Its day and time are the platform's own (`created_date`), never what
// the browser sent, and a row the platform dated after the beta is dropped. The letter's id is the row's.
export function readGuestLetter(row) {
  if (!isObject(row) || typeof row.id !== "string") return null;
  const at = platformTime(row.created_date);
  if (!Number.isFinite(at) || at >= GUEST_LETTERS_UNTIL) return null;
  if (typeof row.sender !== "string" || !GUEST_SENDER.test(row.sender)) return null;
  let raw = null;
  try {
    raw = JSON.parse(typeof row.letter_json === "string" ? row.letter_json : "null");
  } catch {
    return null;
  }
  const letter = cleanLetter({ ...(isObject(raw) ? raw : {}), id: `guest-${row.id}`.slice(0, 64), day: dayKey(at), at });
  return letter ? { ...letter, guest: true, sender: row.sender } : null;
}

// Every guest letter worth reading, newest first: no more from one browser than a signed-in player could send (three a
// day, twenty in all), whatever was written to the table by hand.
export function guestLetters(rows) {
  const letters = (Array.isArray(rows) ? rows : []).map(readGuestLetter).filter(Boolean).sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1));
  const perDay = new Map();
  const perSender = new Map();
  const out = [];
  for (const letter of [...letters].reverse()) {
    const day = `${letter.sender}:${letter.day}`;
    if ((perDay.get(day) || 0) >= MAX_LETTERS_A_DAY || (perSender.get(letter.sender) || 0) >= MAX_LETTERS) continue;
    perDay.set(day, (perDay.get(day) || 0) + 1);
    perSender.set(letter.sender, (perSender.get(letter.sender) || 0) + 1);
    out.push(letter);
  }
  return out.reverse();
}
