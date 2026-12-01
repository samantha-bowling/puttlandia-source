// Which of the owner's companion-wear models (public/models/companion-wear.mjs, `own-companion-wear`) each accessory
// is. PURE: shared by the worn pieces (src/game/companion-wear.js) and the pictures the Home & Garden counter shows
// (src/game/home-preview.js), so the hat on the shelf is the hat on the animal (owner, 2026-11-30). The rival's rosette
// is the show's rosette model (src/lib/rosette.js), not one of these.
export const WEAR_ASSET = "own-companion-wear";
// Batch 2 (2026-11-23): the daisy chain, bow tie, luggage tag and satchel go round the neck like the bandana; the bobble
// hat, sports cap, goggles and party hat are made to the hats' 0.08 m.
export const WEAR_KIND = Object.freeze({ bandana: "bandana", bow: "bow", bell: "bell-collar", hat: "straw-boater", feathered: "little-hat", scarf: "scarf", rosette: "rosette", daisies: "daisy-chain", bowtie: "bow-tie", tag: "luggage-tag", satchel: "satchel", bobble: "bobble-hat", cap: "sports-cap", goggles: "goggles", partyhat: "party-hat" });
export const HATS = Object.freeze(new Set(["straw-boater", "little-hat", "bobble-hat", "sports-cap", "goggles", "party-hat"]));
export const ROUND_NECK = Object.freeze(new Set(["bandana", "bell-collar", "scarf", "daisy-chain", "bow-tie", "luggage-tag", "satchel"]));

// An accessory as the counter shows it on its own: the wear model in the colours it sells in, or null for one with no
// wear model (the rosette). A neck piece keeps the model's own neck size.
export function wearPreview(accessory, colors = []) {
  const kind = WEAR_KIND[accessory];
  if (!kind || kind === "rosette") return null;
  const [main, detail] = colors;
  return { asset: WEAR_ASSET, params: { kind, ...(main ? { main } : {}), ...(detail ? { detail } : {}) } };
}
