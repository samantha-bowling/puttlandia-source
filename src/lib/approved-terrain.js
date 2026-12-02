// Terrain the owner has approved since launch: each becomes a frontier province, after the built-in ones,
// in the order listed here. It is part of the code, not the database, so the world is the same for every
// player on any Base44 plan, or with no database at all (docs/player-data.md).
//
// How a terrain gets here: the owner approves it in the surveyor's office (/surveyor), which shows the
// exact line to add. Paste it at the END of the list (or ask the Base44 agent to), rebuild the hole book
// (`npm run holes:book`, so the province's holes ship pre-made, however far ahead it arrives), make its landmark's
// Census sketch and its Almanack plate (`npm run model:pictures -- sketches`, `npm run almanac:plates -- x-<terrain id>`),
// and publish.
//
// APPEND ONLY. A player's stars are filed under each province, and a province's place on the map comes from
// its position in this list. Never reorder, remove or insert in the middle.
//
//   { assetId: "<Polyfork terrain id>", kit: "<Polyfork kit id, or empty>", title: "<Polyfork's name>", name: "<province name, or empty>",
//     deal: { theme, championship: [word, proceeding], ball: [word, office, pattern] }, releases: "YYYY-MM" }
//
// `deal` is the province kit dealt at approval (src/lib/province-kit.js): its championship's name and its ball,
// stored as positions so they never change. `releases` is the month it arrives, from 00:00 UTC on the 1st;
// until then it is not on the map. One province a month: the surveyor's office gives each approval the first month
// nobody arrives in, built-in provinces included (the province calendar, owner 2026-11-20), so a line may fill a gap
// before a month already queued. That is fine: a province's holes come from its place in this list, and where it
// stands on the map from its month (`frontierRanks` in src/lib/world.js).
// `retune` (optional): a terrain the world already uses may come again only retuned, its knobs set once so it reads
// as somewhere else. Its holes and its map are played on them.
// Approved by the owner, 2026-11-23, with the kits as Polyfork ships them (the 2027 calendar canvas). The two
// retuned lines (The Lost Property, Sweater Weather): the canvas boards and their mockups, owner 2026-11-24.
export const APPROVED_TERRAIN = [
{ assetId: "airport-terrain-0871f3", kit: "airport-43b137", title: "Airport Terrain", name: "Gate Seven", deal: { theme: "sky", championship: [1, 1], ball: [7, 6, 3] }, releases: "2027-05" },
  { assetId: "chronos-hearth-terrain-764465", kit: "chronos-hearth-kit-4827fd", title: "Chronos Hearth Terrain", name: "Last Tuesday", deal: { theme: "general", championship: [5, 3], ball: [3, 6, 0] }, releases: "2027-08" },
  { assetId: "christmas-village-terrain-662c58", kit: "christmas-village-fbc27a", title: "Christmas Village Terrain", name: "Mistletoe Flats", deal: { theme: "frost", championship: [1, 3], ball: [0, 3, 1] }, releases: "2027-12" },
  { assetId: "countryside-railway-terrain-421c5b", kit: "", title: "Countryside Railway Terrain", name: "The Lost Property", deal: { theme: "city", championship: [1, 6], ball: [0, 6, 7] }, releases: "2027-09", retune: { colorway: "chalk-downs", crossing: "viaduct", cutting: 1.6, embankment: 1.2, fields: 0, relief: 1.5, downs: 1.2 } },
  { assetId: "medieval-village-terrain-60051b", kit: "", title: "Medieval Village Terrain", name: "Sweater Weather", deal: { theme: "frost", championship: [7, 7], ball: [6, 9, 1] }, releases: "2027-11", retune: { colorway: "harvest-gold", river: 0, downs: 1.6, lynchets: 1, outcrops: 0.3, relief: 1 } },
];
