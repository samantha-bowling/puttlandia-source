// A championship's three sections, by name: the key of each one's name in src/lib/strings.js.
export const SECTION_NAME = { moat: "sectionMoat", mill: "sectionMill", guard: "sectionGuard" };

// A shaped hole's sections (src/game/composer.js) are named for what is in them: the province's signature, then
// the beat, then the green, then the lie of the land. Returns the key of the name in src/lib/strings.js.
const camel = (id) => id.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
const PLAIN_BEATS = new Set(["open", "turn"]);
export function pieceName(hole, section) {
  if (!section) return "pieceRun";
  if (section.role === "detour") return "pieceDetour";
  if (section.beat && !PLAIN_BEATS.has(section.beat)) return `piece${camel(section.beat)}`;
  if (section.green) return section.green === "plain" ? "pieceGreen" : `piece${camel(section.green)}`;
  const pads = (hole.pads || []).filter((pad) => section.pads?.includes(pad.id));
  if (pads.some((pad) => pad.slope)) return "pieceClimb";
  if (pads.some((pad) => pad.tilt)) return "pieceSidehill";
  return section.beat === "turn" ? "pieceTurn" : "pieceRun";
}

// Which section a stroke was played from: on a shaped hole, the one owning the pad under the ball; on a
// championship's straight lane, by how far down the lane it was (src/lib/world.js, sectionAt).
export function shotSection(hole, at, sectionAt) {
  if (!hole.sections?.length || !at) return -1;
  if (!hole.pads?.length) return sectionAt(hole.sections, at.z);
  const pad = hole.pads.find((p) => at.x >= p.x - p.w / 2 && at.x <= p.x + p.w / 2 && at.z >= p.z - p.d / 2 && at.z <= p.z + p.d / 2);
  return pad ? hole.sections.findIndex((section) => section.pads?.includes(pad.id)) : -1;
}
