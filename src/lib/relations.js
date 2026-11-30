// Relationships, one model for everyone (docs/social-web-2.md). PURE DATA plus small readers. No three.js, no React.
//
// Three parts:
//   RELATION_TRACKS     the steps a relationship moves along: warm and rival. Townsfolk relate to each other on
//                       these steps (the social web, src/people/web.js, works out where each tie is on a day), and
//                       the player relates to them on the same steps (Ministry Permits, in the player's own Ledger).
//   PROVINCE_RELATIONS  long-running relationships between provinces: world truth, the same for everyone. Owned by
//                       the province system. APPEND ONLY, never edited: a story or a save may name an id.
//   STORY_RELATIONS     what the story needs of them (docs/compendium.md, docs/volumes/). APPEND ONLY.
// tests/relations.test.js keeps the province system and the story in step: a story that needs a relation the world
// does not have, or a relation a story uses that goes missing or changes, fails there.
//
// A story resolves a province relation only in the player's own copy of the world (the Ledger, told through the
// lens). The entry here never changes.

export const RELATION_TRACKS = {
  warm: ["stranger", "acquaintance", "friend", "close-friend"],
  rival: ["rival", "old-rival", "grudging-respect"],
};

// What two provinces can be to each other.
export const PROVINCE_RELATION_KINDS = ["rivalry", "friendship", "twinned"];

// Long-running relationships between provinces. `subject` is a key the words will name; `since` the day it began
// in the world's own history; `story` the volume that tells it, if any.
export const PROVINCE_RELATIONS = [
  {
    id: "rel:pink-beak-atoll|windmill-canton",
    a: "pink-beak-atoll",
    b: "windmill-canton",
    kind: "rivalry",
    subject: "duck-race",
    since: "1990-06-28",
    story: "volume-two",
  },
];

// What the story needs. `rel` names a province relation, which must exist with this `kind`.
export const STORY_RELATIONS = [{ id: "v2-duck-race-rivalry", for: "volume-two", rel: "rel:pink-beak-atoll|windmill-canton", kind: "rivalry" }];

// The id of the relation between two provinces, whichever order they are named in.
export function relationId(x, y) {
  return x < y ? `rel:${x}|${y}` : `rel:${y}|${x}`;
}

// Every relation a province is in.
export function relationsOf(provinceId) {
  return PROVINCE_RELATIONS.filter((rel) => rel.a === provinceId || rel.b === provinceId);
}

// The relation between two provinces, or null.
export function relationBetween(x, y) {
  const id = relationId(x, y);
  return PROVINCE_RELATIONS.find((rel) => rel.id === id) || null;
}
