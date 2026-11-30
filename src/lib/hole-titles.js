// Hole titles shown under another name. PURE.
//
// The generator's name lists and the hole book are frozen (AGENTS.md, rule 4): a hole's `title` and `name` stay
// exactly as made, and so do the golden fixtures. A few titles read too close to border control or to the
// Parliament the game retired (owner, 2026-11-18, docs/copy-tone-plan.md), so they are shown under these names
// wherever a hole reaches the screen: `useHoleJob` hands out retitled holes, and saved aces are retitled as
// they are drawn. Scores are filed by seed, never by title, so nothing a player holds changes.
//
// Add a line to rename a title; the old title on the left must be spelled exactly as the generator spells it.

export const RETITLED = Object.freeze({
  "Passport Control": "The Ticket Booth",
  "Customs and Excise": "Lost and Found",
  "Checkpoint Fairway": "The Coat Check",
  "Papers Ready, Please": "Wait Here, Please",
  "Gnome Parliament Courtyard": "The Gnome Committee Rooms",
  "The Queue": "The Line",
  "The Long Queue": "The Long Line",
  "The Roundabout": "The Traffic Circle",
  "The Prize Marrow Judging": "The Prize Pumpkin Judging",
});

// A title as it is shown: the new name for a retired one, the title itself otherwise.
export function shownTitle(title) {
  return (typeof title === "string" && Object.hasOwn(RETITLED, title) && RETITLED[title]) || title;
}

// A hole's `name` ("Passport Control #412") as it is shown: the title part renamed, its number kept.
export function shownName(name) {
  if (typeof name !== "string") return name;
  const match = /^(.*?)( #\d+)?$/.exec(name);
  return `${shownTitle(match[1])}${match[2] || ""}`;
}

// A hole, or a list of holes, ready for the screen. A hole with nothing to rename comes back as the same object.
export function shownHole(hole) {
  if (Array.isArray(hole)) return hole.map(shownHole);
  if (!hole || typeof hole !== "object") return hole;
  const title = shownTitle(hole.title);
  const name = shownName(hole.name);
  return title === hole.title && name === hole.name ? hole : { ...hole, title, name };
}
