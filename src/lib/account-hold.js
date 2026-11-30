// Holding the account's copy still (docs/design/m8-volume-two.md 14b): while held, nothing on this page writes the
// signed-in player's account (src/lib/player-session.js: no push of the save, and a sign-in reads the account but does
// not write it back). Held by a development tool that lets this page play what a player cannot yet (a volume forced
// open, src/rpg/dev-volumes.js), so nothing played that way reaches the account. Once held, held for the rest of the
// page's life: what was played is still in the save. Nothing here is stored; a reload lets go.

const reasons = new Set();

export function holdAccountSync(reason) {
  if (typeof reason === "string" && reason) reasons.add(reason);
}

export const accountSyncHeld = () => reasons.size > 0;
