// Each province's identity words and signatures, as data (docs/province-lookdev.md, steps 1 and 2). PURE DATA.
// Copied from the province records in the lookdev handbook, section 4, and written here from now on: a look pass
// adds its province's words and signature rows here and records the rest in the handbook.
//
// A signature is { key, district?, map?, hole? }: what the player recognises, and the piece that shows it in each
// view. Every row has a district or a map piece. A province with no look pass yet has no entry.
// Nothing here changes holes: the hole piece describes the hole's scenery; only a course block plays (src/lib/province-courses.js).
export const LOOKS = Object.freeze({
  "pink-beak-atoll": {
    words: ["silly seaside", "pink", "wet"],
    signatures: [
      { key: "flamingo-float", district: "Two giant procedural floats bobbing in the lagoon (follies)", map: "The landmark, Polyfork's flamingo float, in its pond", hole: "flamingo-pool-float in the hole scenery" },
      { key: "lagoon", district: "Lagoon colour #5FD3C6, pale shallows, tide pools, surf and foam", map: "The landmark's pond in the lagoon's colour, with a pink kerb" },
      { key: "beach-huts", district: "Coral, mint and sky huts on the south beach", map: "The same three huts at 0.6 scale round the pond" },
      { key: "lifeguard-tower", district: "Lifeguard Tower on the south-east point", map: "The tower's understudy at 0.6 scale" },
      { key: "parasols-and-ball", district: "Three giant parasols and a beach ball you walk round", map: "Two parasols and the ball round the pond", hole: "Beach parasol and beach ball in the hole scenery" },
      { key: "pink", district: "Candy-pink shore and gate paths (look.path)", map: "Pink kerb", hole: "Theme wall colour #ec4899" },
    ],
  },
});