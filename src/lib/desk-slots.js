// The owner's desk's layer-filled slots (milestone 6, step 6.13; docs/design/m6-companions-conversations-desk.md 7):
// `surveyor.story` here, milestone 7's `surveyor.pack`. A slot the layer fills on the desk is drawn only once the
// desk's admin check has passed and only with the layer on. It gives the desk a report to read, never a power: it
// changes nothing except through the desk's own DeskMark writes and the outbox. PURE.

export const DESK_SLOTS = Object.freeze(["surveyor.story", "surveyor.pack"]);

// Whether the desk may draw a layer-filled slot: the signed-in user is the admin, and the Ministry flag is on.
export function deskSlotOpen(isAdmin, flags) {
  return isAdmin === true && flags?.ministry?.enabled === true;
}
