import { fromLinkCode, toLinkCode } from "@/lib/link-code";
import { sanitizeSave } from "@/lib/save";
import { sanitizeProgress } from "@/lib/world-progress";
import { dayKey } from "@/lib/clock";

// The passport as something a player can keep: a small file, or the same thing squeezed into a link.
// It is every player's backup and the only one a guest has: browsers clear storage, phones get replaced.
// Restoring is `restorePassport` (src/lib/player-session.js): only a device with nobody signed in and nothing played
// takes one, and only one the game could have saved (src/lib/passport-check.js).
//
// A transfer link carries the passport after the `#` of the address. Browsers do not send that part of an
// address to any server, so the passport goes from one device to another without passing through ours.
// Anything read back is untrusted: it is checked like a save from anywhere else.

export const PASSPORT_KIND = "puttlandia-passport";
export const PASSPORT_VERSION = 1;
// A transfer link: /account#restore=<passport>. The part after # never reaches a server. Links made before the
// account had its own screen say /passport#restore=..., and the passport sends those to the Account (one place for
// both routes, so neither route file imports the other).
export const RESTORE_HASH = /^#restore=([A-Za-z0-9_-]+)$/;
// Longer links are cut short by chat apps and are miserable to copy; the file always works.
export const MAX_LINK_CHARS = 9000;
const MAX_FILE_CHARS = 1_000_000;

export function buildPassport({ save, world, balls }, now = Date.now()) {
  return {
    kind: PASSPORT_KIND,
    v: PASSPORT_VERSION,
    saved_at: new Date(now).toISOString(),
    save: sanitizeSave(save),
    world: sanitizeProgress(world),
    balls: Math.max(0, Math.min(1e7, Math.floor(Number(balls) || 0))),
  };
}

// A passport from whatever was read (a file, a link). Null if it is not one.
function withoutClosing({ closing: _closing, ...save }) {
  return save;
}

export function readPassport(raw) {
  let data = raw;
  if (typeof raw === "string") {
    if (raw.length > MAX_FILE_CHARS) return null;
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object" || data.kind !== PASSPORT_KIND) return null;
  return {
    savedAt: typeof data.saved_at === "string" ? data.saved_at.slice(0, 40) : "",
    // A request to close a sign-in is only ever made from the player's own Account screen, never by a file or link.
    save: withoutClosing(sanitizeSave(data.save)),
    world: sanitizeProgress(data.world),
    balls: Math.max(0, Math.min(1e7, Math.floor(Number(data.balls) || 0))),
  };
}

export function passportFileName(now = Date.now()) {
  return `puttlandia-passport-${dayKey(now)}.json`;
}

// The passport as the text after `#restore=` in a link, or null when it is too long for a link (or the
// browser cannot compress).
// A link leaves out the holes each device finished on other days (`played`; docs/economy.md, decision 42): nothing
// reads them, and they cost a link its room. The lists for the day the passport was made go along, so deleting the
// game's data and restoring the link does not make today's holes new again; if they do not fit, the link goes without
// them and still works; failing that, it goes without the ghost ball's rounds too. A file keeps every list.
export async function passportToLinkCode(passport) {
  if (!passport?.save?.devices) return toLinkCode(passport, MAX_LINK_CHARS);
  const day = String(passport.saved_at || "").slice(0, 10);
  const without = (keep) => {
    const devices = {};
    for (const [id, block] of Object.entries(passport.save.devices)) devices[id] = keep(block) ? block : { ...block, played: { day: "", keys: [] } };
    return { ...passport, save: { ...passport.save, devices } };
  };
  const lean = without(() => false);
  return (
    (await toLinkCode(without((block) => block?.played?.day === day), MAX_LINK_CHARS)) ??
    (await toLinkCode(lean, MAX_LINK_CHARS)) ??
    // Last, the ghost ball's rounds (src/lib/ghosts.js) stay behind: a ghost is a nicety, and a link that works without
    // them is better than none. A file keeps them.
    toLinkCode({ ...lean, save: { ...lean.save, ghosts: {} } }, MAX_LINK_CHARS)
  );
}

export async function passportFromLinkCode(code) {
  const data = await fromLinkCode(code, MAX_LINK_CHARS * 2);
  return data ? readPassport(data) : null;
}
