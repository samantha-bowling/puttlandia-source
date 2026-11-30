// The census's cast and how each one looks (m5 4.9; the owner's models, 2026-11-20). Kept apart from the census's rules
// (gnomes.js, which re-exports all of it) and importing nothing, so a script can draw the cast without the app:
// scripts/model-pictures.mjs renders each gnome's picture for its index card from these.

// The cast (m5 4.9). APPEND ONLY: an id is kept in players' saves and is a one-off claim. Names, poses, props and the
// Ministry's notes are strings: `gnomeName_<id>`, `gnomePose_<id>`, `gnomeProp_<id>`, `gnomeNote_<id>`.
export const CAST = Object.freeze([
  "humphrey", "dimity", "old-tuppence", "barrow", "ottoline", "fennimore", "mabel", "cuthbert", "agnes", "percival", "bramble", "dot",
  "ignatius", "winifred", "gussie", "pip", "wendell", "thistle", "morris", "nell", "lumpkin", "barnacle", "clod", "marigold",
]);

// The census's gnomes are the owner's own cast (models/props/gnome.mjs, 2026-11-20): one model, a pose for each cast id,
// in four coats dealt by the cast's order (the stand-in wears the same coat and hat).
export const GNOME_ASSET = "own-gnome";
const COATS = [
  { color: "#4F8F44", cap: "#C8322B" },
  { color: "#2A3F8F", cap: "#F0527A" },
  { color: "#B9772E", cap: "#4F8F44" },
  { color: "#7A4FA8", cap: "#FFC533" },
];
export const coatOf = (id) => COATS[Math.max(0, CAST.indexOf(id)) % COATS.length];
// The stand-in's colours, and the model's own knobs (`model`): this gnome's pose, its coat and hat.
export function gnomeParams(id) {
  const coat = coatOf(id);
  return { ...coat, model: { pose: CAST.includes(id) ? id : CAST[0], coat: coat.color, hat: coat.cap } };
}
