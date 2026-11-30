// Development only: a volume forced open for checking it by hand and for the owner's read-through screenshots
// (milestone 8, PR 5). `import.meta.env.DEV` is false in every production build, where `forcedOpen` is always false
// and `forceVolumeOpen` does nothing, so no player can ever open a volume early this way. Nothing here is stored.
//
// A development server is not always a private one: Base44's builder preview is one too (src/lib/flags.js), and its
// player may be signed in to a real account. So (m8 14b) the opener also needs the page to be served from this
// computer (`localhost` or `127.0.0.1`), and forcing a volume holds the account's sync for the rest of the page's life
// (src/lib/account-hold.js): nothing played while forced is pushed to the account.

import { holdAccountSync } from "@/lib/account-hold";

const forced = new Set();
const LOCAL_HOSTS = Object.freeze(["localhost", "127.0.0.1"]);
const dev = () => Boolean(import.meta.env?.DEV) && LOCAL_HOSTS.includes(globalThis.location?.hostname);
// The development console's hooks (window.ministryDrives, ministryRides and the like) are put up only where the volume
// opener may be: a development server on this computer, never Base44's preview with a real account (review of
// 2026-11-25, R10).
export const devConsole = () => dev() && typeof window !== "undefined";

export function forceVolumeOpen(id, on = true) {
  if (!dev() || typeof id !== "string") return false;
  if (on) {
    holdAccountSync("dev-volume");
    forced.add(id);
  } else forced.delete(id);
  return true;
}

export const forcedOpen = (id) => dev() && forced.has(id);
